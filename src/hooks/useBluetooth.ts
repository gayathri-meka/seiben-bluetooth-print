import { useState, useCallback, useRef, useEffect } from 'react';

// Common BLE service/characteristic UUIDs for thermal printers
const PRINTER_SERVICE_UUIDS = [
  '000018f0-0000-1000-8000-00805f9b34fb', // Common thermal printer service
  '49535343-fe7d-4ae5-8fa9-9fafd205e455', // Microchip BLE
  '0000ff00-0000-1000-8000-00805f9b34fb', // Generic printer
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2', // Serial Port Profile
];

const PRINTER_CHAR_UUIDS = [
  '00002af1-0000-1000-8000-00805f9b34fb', // Write characteristic
  '49535343-8841-43f4-a8d4-ecbe34729bb3', // Microchip write
  '0000ff02-0000-1000-8000-00805f9b34fb', // Generic write
  'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f', // Serial write
];

export interface BluetoothState {
  device: BluetoothDevice | null;
  connected: boolean;
  connecting: boolean;
  error: string | null;
  deviceName: string | null;
}

export interface UseBluetoothReturn extends BluetoothState {
  scan: () => Promise<void>;
  disconnect: () => void;
  sendData: (data: Uint8Array) => Promise<void>;
}

// Max BLE write chunk size (most printers accept 20-512 bytes)
const CHUNK_SIZE = 200;
const CHUNK_DELAY_MS = 30;

export function useBluetooth(): UseBluetoothReturn {
  const [state, setState] = useState<BluetoothState>({
    device: null,
    connected: false,
    connecting: false,
    error: null,
    deviceName: null,
  });

  const characteristicRef = useRef<BluetoothRemoteGATTCharacteristic | null>(null);
  const serverRef = useRef<BluetoothRemoteGATTServer | null>(null);
  const deviceRef = useRef<BluetoothDevice | null>(null);

  const handleDisconnect = useCallback(() => {
    characteristicRef.current = null;
    serverRef.current = null;
    setState((prev) => ({
      ...prev,
      connected: false,
      error: 'Printer disconnected',
    }));
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (deviceRef.current) {
        deviceRef.current.removeEventListener(
          'gattserverdisconnected',
          handleDisconnect
        );
      }
    };
  }, [handleDisconnect]);

  const findWriteCharacteristic = async (
    server: BluetoothRemoteGATTServer
  ): Promise<BluetoothRemoteGATTCharacteristic> => {
    // Try known service UUIDs first
    for (const serviceUUID of PRINTER_SERVICE_UUIDS) {
      try {
        const service = await server.getPrimaryService(serviceUUID);

        // Try known characteristic UUIDs
        for (const charUUID of PRINTER_CHAR_UUIDS) {
          try {
            const char = await service.getCharacteristic(charUUID);
            if (
              char.properties.write ||
              char.properties.writeWithoutResponse
            ) {
              return char;
            }
          } catch {
            // Try next characteristic
          }
        }

        // If none of the known chars worked, enumerate all
        try {
          const chars = await service.getCharacteristics();
          for (const char of chars) {
            if (
              char.properties.write ||
              char.properties.writeWithoutResponse
            ) {
              return char;
            }
          }
        } catch {
          // Try next service
        }
      } catch {
        // Try next service
      }
    }

    // Last resort: try to discover all services
    try {
      const services = await server.getPrimaryServices();
      for (const service of services) {
        try {
          const chars = await service.getCharacteristics();
          for (const char of chars) {
            if (
              char.properties.write ||
              char.properties.writeWithoutResponse
            ) {
              return char;
            }
          }
        } catch {
          // Continue
        }
      }
    } catch {
      // Fall through to error
    }

    throw new Error(
      'No writable characteristic found. This printer may not be compatible.'
    );
  };

  const scan = useCallback(async () => {
    setState((prev) => ({ ...prev, connecting: true, error: null }));

    try {
      const device = await navigator.bluetooth.requestDevice({
        filters: [
          { services: PRINTER_SERVICE_UUIDS.slice(0, 1) },
          { namePrefix: 'MPT' },
          { namePrefix: 'RPP' },
          { namePrefix: 'BlueTooth Printer' },
          { namePrefix: 'Printer' },
          { namePrefix: 'POS' },
          { namePrefix: 'ZJ' },
          { namePrefix: 'DP' },
          { namePrefix: 'TP' },
          { namePrefix: 'MTP' },
          { namePrefix: 'GP' },
          { namePrefix: 'Xprinter' },
          { namePrefix: 'GOOJPRT' },
          { namePrefix: 'HM' },
          { namePrefix: 'MHT' },
        ],
        optionalServices: PRINTER_SERVICE_UUIDS,
      });

      // Clean up previous device
      if (deviceRef.current) {
        deviceRef.current.removeEventListener(
          'gattserverdisconnected',
          handleDisconnect
        );
      }

      device.addEventListener('gattserverdisconnected', handleDisconnect);
      deviceRef.current = device;

      if (!device.gatt) {
        throw new Error('Bluetooth GATT not available on this device');
      }

      const server = await device.gatt.connect();
      serverRef.current = server;

      const characteristic = await findWriteCharacteristic(server);
      characteristicRef.current = characteristic;

      setState({
        device,
        connected: true,
        connecting: false,
        error: null,
        deviceName: device.name || 'Unknown Printer',
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to connect';
      // Don't show error if user just cancelled the picker
      if (message.includes('cancelled') || message.includes('canceled')) {
        setState((prev) => ({ ...prev, connecting: false }));
        return;
      }
      setState((prev) => ({
        ...prev,
        connecting: false,
        error: message,
      }));
    }
  }, [handleDisconnect]);

  const disconnect = useCallback(() => {
    if (serverRef.current?.connected) {
      serverRef.current.disconnect();
    }
    if (deviceRef.current) {
      deviceRef.current.removeEventListener(
        'gattserverdisconnected',
        handleDisconnect
      );
    }
    characteristicRef.current = null;
    serverRef.current = null;
    deviceRef.current = null;
    setState({
      device: null,
      connected: false,
      connecting: false,
      error: null,
      deviceName: null,
    });
  }, [handleDisconnect]);

  const reconnect = async (): Promise<void> => {
    const device = deviceRef.current;
    if (!device?.gatt) {
      throw new Error('No device to reconnect');
    }

    const server = await device.gatt.connect();
    serverRef.current = server;
    const characteristic = await findWriteCharacteristic(server);
    characteristicRef.current = characteristic;

    setState((prev) => ({
      ...prev,
      connected: true,
      error: null,
    }));
  };

  const sendData = useCallback(
    async (data: Uint8Array) => {
      let characteristic = characteristicRef.current;

      // Try to reconnect if disconnected
      if (!characteristic || !serverRef.current?.connected) {
        try {
          await reconnect();
          characteristic = characteristicRef.current;
        } catch {
          throw new Error(
            'Printer is disconnected. Please reconnect and try again.'
          );
        }
      }

      if (!characteristic) {
        throw new Error('No printer connected');
      }

      // Send data in chunks
      for (let offset = 0; offset < data.length; offset += CHUNK_SIZE) {
        const chunk = data.slice(offset, offset + CHUNK_SIZE);

        try {
          if (characteristic.properties.writeWithoutResponse) {
            await characteristic.writeValueWithoutResponse(chunk);
          } else {
            await characteristic.writeValueWithResponse(chunk);
          }
        } catch (err) {
          // On write failure, try reconnect once
          if (offset > 0) {
            throw new Error(
              `Print failed at ${Math.round((offset / data.length) * 100)}%. Please try again.`
            );
          }
          try {
            await reconnect();
            characteristic = characteristicRef.current!;
            if (characteristic.properties.writeWithoutResponse) {
              await characteristic.writeValueWithoutResponse(chunk);
            } else {
              await characteristic.writeValueWithResponse(chunk);
            }
          } catch {
            throw err;
          }
        }

        // Small delay between chunks to prevent buffer overflow
        if (offset + CHUNK_SIZE < data.length) {
          await new Promise((r) => setTimeout(r, CHUNK_DELAY_MS));
        }
      }
    },
    []
  );

  return {
    ...state,
    scan,
    disconnect,
    sendData,
  };
}
