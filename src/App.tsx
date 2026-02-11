import { useState, useCallback, useEffect } from 'react';
import { checkPlatformSupport } from './lib/platform';
import { useBluetooth } from './hooks/useBluetooth';
import { detectFileType, fileToPreviewCanvas, fileToEscposData } from './lib/fileProcessor';
import { buildPrintPayload } from './lib/escpos';
import type { PaperWidth } from './lib/escpos';
import type { FileType } from './lib/fileProcessor';
import { IOSBlocker } from './components/IOSBlocker';
import { PrinterSelector } from './components/PrinterSelector';
import { FileUploader } from './components/FileUploader';
import { PrintPreview } from './components/PrintPreview';
import { PrintOptions } from './components/PrintOptions';
import { StatusMessage } from './components/StatusMessage';
import type { StatusType } from './components/StatusMessage';

interface AppStatus {
  type: StatusType;
  message: string;
}

export default function App() {
  const platformCheck = checkPlatformSupport();
  const bluetooth = useBluetooth();

  const [file, setFile] = useState<File | null>(null);
  const [fileType, setFileType] = useState<FileType | null>(null);
  const [previewCanvas, setPreviewCanvas] = useState<HTMLCanvasElement | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [paperWidth, setPaperWidth] = useState<PaperWidth>(58);
  const [feedAndCut, setFeedAndCut] = useState(true);
  const [printing, setPrinting] = useState(false);
  const [status, setStatus] = useState<AppStatus | null>(null);

  // Show bluetooth errors
  useEffect(() => {
    if (bluetooth.error) {
      setStatus({ type: 'error', message: bluetooth.error });
    }
  }, [bluetooth.error]);

  // Regenerate preview when paper width changes
  useEffect(() => {
    if (file && fileType) {
      generatePreview(file, fileType);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paperWidth]);

  const generatePreview = useCallback(
    async (f: File, ft: FileType) => {
      setPreviewLoading(true);
      setStatus(null);
      try {
        const canvas = await fileToPreviewCanvas(f, ft, paperWidth);
        setPreviewCanvas(canvas);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to generate preview';
        setStatus({ type: 'error', message: msg });
        setPreviewCanvas(null);
      } finally {
        setPreviewLoading(false);
      }
    },
    [paperWidth]
  );

  const handleFileSelect = useCallback(
    async (selectedFile: File) => {
      const detected = detectFileType(selectedFile);
      if (!detected) {
        setStatus({
          type: 'error',
          message: 'Unsupported file type. Please use TXT, PDF, PNG, JPG, or other image formats.',
        });
        return;
      }

      setFile(selectedFile);
      setFileType(detected);
      setStatus(null);
      generatePreview(selectedFile, detected);
    },
    [generatePreview]
  );

  const handlePrint = useCallback(async () => {
    if (!file || !fileType) return;

    setPrinting(true);
    setStatus({ type: 'info', message: 'Preparing print data...' });

    try {
      const escposData = await fileToEscposData(file, fileType, paperWidth);
      const payload = buildPrintPayload(escposData, feedAndCut);

      setStatus({ type: 'info', message: `Sending ${(payload.length / 1024).toFixed(1)}KB to printer...` });

      await bluetooth.sendData(payload);

      setStatus({ type: 'success', message: 'Print job sent successfully!' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Print failed';
      setStatus({ type: 'error', message: msg });
    } finally {
      setPrinting(false);
    }
  }, [file, fileType, paperWidth, feedAndCut, bluetooth]);

  const dismissStatus = useCallback(() => setStatus(null), []);

  // Platform not supported
  if (!platformCheck.supported) {
    return <IOSBlocker reason={platformCheck.reason!} />;
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>SEIBEN BLUETOOTH PRINT</h1>
        <p className="subtitle">Thermal Printer via Bluetooth</p>
      </header>

      <main className="app-main">
        {status && (
          <StatusMessage
            type={status.type}
            message={status.message}
            onDismiss={dismissStatus}
          />
        )}

        <PrinterSelector
          connected={bluetooth.connected}
          connecting={bluetooth.connecting}
          deviceName={bluetooth.deviceName}
          onScan={bluetooth.scan}
          onDisconnect={bluetooth.disconnect}
        />

        <FileUploader
          disabled={!bluetooth.connected}
          onFileSelect={handleFileSelect}
          fileName={file?.name ?? null}
          fileType={fileType}
        />

        <PrintOptions
          paperWidth={paperWidth}
          onPaperWidthChange={setPaperWidth}
          feedAndCut={feedAndCut}
          onFeedAndCutChange={setFeedAndCut}
        />

        <PrintPreview canvas={previewCanvas} loading={previewLoading} />

        {file && bluetooth.connected && (
          <div className="section print-action">
            <button
              className="btn btn-print"
              onClick={handlePrint}
              disabled={printing || previewLoading}
            >
              {printing ? (
                <>
                  <span className="spinner" />
                  Printing...
                </>
              ) : (
                <>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="6,9 6,2 18,2 18,9" />
                    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                    <rect x="6" y="14" width="12" height="8" />
                  </svg>
                  {' '}Print
                </>
              )}
            </button>
          </div>
        )}
      </main>

      <footer className="app-footer">
        <p>Android Only &middot; Chrome &middot; BLE Thermal Printers</p>
      </footer>
    </div>
  );
}
