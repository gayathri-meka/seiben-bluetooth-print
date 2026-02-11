import { useEffect, useRef } from 'react';

interface PrintPreviewProps {
  canvas: HTMLCanvasElement | null;
  loading: boolean;
}

export function PrintPreview({ canvas, loading }: PrintPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !canvas) return;

    // Clear previous
    container.innerHTML = '';

    // Clone the canvas for display
    const displayCanvas = document.createElement('canvas');
    displayCanvas.width = canvas.width;
    displayCanvas.height = canvas.height;
    const ctx = displayCanvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(canvas, 0, 0);
    }
    displayCanvas.className = 'preview-canvas';
    container.appendChild(displayCanvas);
  }, [canvas]);

  if (!canvas && !loading) return null;

  return (
    <div className="section print-preview">
      <h2>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        {' '}Print Preview
      </h2>
      {loading ? (
        <div className="preview-loading">
          <span className="spinner" />
          <p>Generating preview...</p>
        </div>
      ) : (
        <div className="preview-container" ref={containerRef} />
      )}
    </div>
  );
}
