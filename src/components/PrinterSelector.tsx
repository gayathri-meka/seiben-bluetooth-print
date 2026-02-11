interface PrinterSelectorProps {
  connected: boolean;
  connecting: boolean;
  deviceName: string | null;
  onScan: () => void;
  onDisconnect: () => void;
}

export function PrinterSelector({
  connected,
  connecting,
  deviceName,
  onScan,
  onDisconnect,
}: PrinterSelectorProps) {
  return (
    <div className="section printer-selector">
      <h2>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6.5 6.5c1.5-2.5 5.5-2.5 7 0s1.5 5-1 7l-2 2-2-2c-2.5-2-3.5-4.5-2-7z" />
          <path d="M8.5 8.5l7 7" />
          <path d="M13.5 6.5c1.5-2.5 5.5-2.5 7 0" />
        </svg>
        {' '}Bluetooth Printer
      </h2>

      {connected ? (
        <div className="printer-connected">
          <div className="printer-status">
            <span className="status-dot connected" />
            <span className="printer-name">{deviceName}</span>
          </div>
          <button className="btn btn-outline" onClick={onDisconnect}>
            Disconnect
          </button>
        </div>
      ) : (
        <button
          className="btn btn-primary"
          onClick={onScan}
          disabled={connecting}
        >
          {connecting ? (
            <>
              <span className="spinner" />
              Connecting...
            </>
          ) : (
            'Select Printer'
          )}
        </button>
      )}
    </div>
  );
}
