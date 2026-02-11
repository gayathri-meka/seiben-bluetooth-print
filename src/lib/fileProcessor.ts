import type { PaperWidth } from './escpos';
import { canvasToEscposRaster, textToEscpos } from './escpos';

export type FileType = 'text' | 'image' | 'pdf';

export function detectFileType(file: File): FileType | null {
  const { type, name } = file;

  if (type === 'text/plain' || name.endsWith('.txt')) return 'text';
  if (type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (type.startsWith('image/') || /\.(png|jpe?g|gif|bmp|webp)$/i.test(name)) return 'image';

  return null;
}

export async function fileToPreviewCanvas(
  file: File,
  fileType: FileType,
  paperWidth: PaperWidth
): Promise<HTMLCanvasElement> {
  switch (fileType) {
    case 'text':
      return textToCanvas(file, paperWidth);
    case 'image':
      return imageToCanvas(file, paperWidth);
    case 'pdf':
      return pdfToCanvas(file, paperWidth);
  }
}

export async function fileToEscposData(
  file: File,
  fileType: FileType,
  paperWidth: PaperWidth
): Promise<Uint8Array> {
  if (fileType === 'text') {
    const text = await file.text();
    return textToEscpos(text, paperWidth);
  }

  // For images and PDFs, render to canvas then convert to raster
  const canvas = await fileToPreviewCanvas(file, fileType, paperWidth);
  return canvasToEscposRaster(canvas, paperWidth);
}

async function textToCanvas(
  file: File,
  paperWidth: PaperWidth
): Promise<HTMLCanvasElement> {
  const text = await file.text();
  const printWidth = paperWidth === 58 ? 384 : 576;
  const fontSize = paperWidth === 58 ? 12 : 14;
  const charsPerLine = paperWidth === 58 ? 32 : 48;
  const lineHeight = fontSize * 1.4;
  const padding = 10;

  // Calculate lines with word wrap
  const rawLines = text.split('\n');
  const wrappedLines: string[] = [];
  for (const line of rawLines) {
    if (line.length === 0) {
      wrappedLines.push('');
      continue;
    }
    let remaining = line;
    while (remaining.length > 0) {
      wrappedLines.push(remaining.substring(0, charsPerLine));
      remaining = remaining.substring(charsPerLine);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = printWidth;
  canvas.height = Math.max(
    wrappedLines.length * lineHeight + padding * 2,
    100
  );

  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000000';
  ctx.font = `${fontSize}px monospace`;
  ctx.textBaseline = 'top';

  for (let i = 0; i < wrappedLines.length; i++) {
    ctx.fillText(wrappedLines[i], padding, padding + i * lineHeight);
  }

  return canvas;
}

async function imageToCanvas(
  file: File,
  paperWidth: PaperWidth
): Promise<HTMLCanvasElement> {
  const printWidth = paperWidth === 58 ? 384 : 576;

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = printWidth / img.width;
      const canvas = document.createElement('canvas');
      canvas.width = printWidth;
      canvas.height = Math.ceil(img.height * scale);

      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      URL.revokeObjectURL(img.src);
      resolve(canvas);
    };
    img.onerror = () => {
      URL.revokeObjectURL(img.src);
      reject(new Error('Failed to load image'));
    };
    img.src = URL.createObjectURL(file);
  });
}

async function pdfToCanvas(
  file: File,
  paperWidth: PaperWidth
): Promise<HTMLCanvasElement> {
  const printWidth = paperWidth === 58 ? 384 : 576;

  // Dynamic import of pdfjs-dist
  const pdfjsLib = await import('pdfjs-dist');

  // Set worker source
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.mjs',
    import.meta.url
  ).toString();

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  // Render all pages to canvases, then stitch them together
  const pageCanvases: HTMLCanvasElement[] = [];
  let totalHeight = 0;

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 1 });
    const scale = printWidth / viewport.width;
    const scaledViewport = page.getViewport({ scale });

    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = printWidth;
    pageCanvas.height = Math.ceil(scaledViewport.height);

    const ctx = pageCanvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);

    await page.render({
      canvasContext: ctx,
      viewport: scaledViewport,
    }).promise;

    pageCanvases.push(pageCanvas);
    totalHeight += pageCanvas.height;
  }

  // Stitch all pages into one canvas
  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = printWidth;
  finalCanvas.height = totalHeight;

  const ctx = finalCanvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, finalCanvas.width, finalCanvas.height);

  let yOffset = 0;
  for (const pc of pageCanvases) {
    ctx.drawImage(pc, 0, yOffset);
    yOffset += pc.height;
  }

  return finalCanvas;
}
