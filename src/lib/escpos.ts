// ESC/POS command constants
const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

// ESC/POS commands
export const ESCPOS = {
  INIT: new Uint8Array([ESC, 0x40]),
  LF: new Uint8Array([LF]),
  ALIGN_CENTER: new Uint8Array([ESC, 0x61, 0x01]),
  ALIGN_LEFT: new Uint8Array([ESC, 0x61, 0x00]),
  BOLD_ON: new Uint8Array([ESC, 0x45, 0x01]),
  BOLD_OFF: new Uint8Array([ESC, 0x45, 0x00]),
  FEED_AND_CUT: new Uint8Array([GS, 0x56, 0x41, 0x03]),
  FEED_LINES: (n: number) => new Uint8Array([ESC, 0x64, n]),
} as const;

export type PaperWidth = 58 | 80;

function getPrintWidth(paperWidth: PaperWidth): number {
  return paperWidth === 58 ? 384 : 576;
}

/**
 * Convert an ImageData (or canvas bitmap) to ESC/POS raster bit-image data.
 * Uses GS v 0 command for raster bit image.
 */
export function imageToEscposRaster(
  imageData: ImageData,
  paperWidth: PaperWidth
): Uint8Array {
  const printWidth = getPrintWidth(paperWidth);

  // Scale image to fit print width
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;

  const scale = printWidth / imageData.width;
  canvas.width = printWidth;
  canvas.height = Math.ceil(imageData.height * scale);

  // Create temporary canvas with original image
  const tmpCanvas = document.createElement('canvas');
  tmpCanvas.width = imageData.width;
  tmpCanvas.height = imageData.height;
  const tmpCtx = tmpCanvas.getContext('2d')!;
  tmpCtx.putImageData(imageData, 0, 0);

  // Draw scaled
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(tmpCanvas, 0, 0, canvas.width, canvas.height);

  const scaledData = ctx.getImageData(0, 0, canvas.width, canvas.height);

  return rasterEncode(scaledData, printWidth);
}

/**
 * Convert a canvas element to ESC/POS raster data
 */
export function canvasToEscposRaster(
  canvas: HTMLCanvasElement,
  paperWidth: PaperWidth
): Uint8Array {
  const printWidth = getPrintWidth(paperWidth);

  const scaledCanvas = document.createElement('canvas');
  const ctx = scaledCanvas.getContext('2d')!;

  const scale = printWidth / canvas.width;
  scaledCanvas.width = printWidth;
  scaledCanvas.height = Math.ceil(canvas.height * scale);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, scaledCanvas.width, scaledCanvas.height);
  ctx.drawImage(canvas, 0, 0, scaledCanvas.width, scaledCanvas.height);

  const imageData = ctx.getImageData(0, 0, scaledCanvas.width, scaledCanvas.height);

  return rasterEncode(imageData, printWidth);
}

/**
 * Core raster encoding: converts ImageData to ESC/POS GS v 0 raster format.
 */
function rasterEncode(imageData: ImageData, printWidth: number): Uint8Array {
  const { data, width, height } = imageData;
  const bytesPerLine = Math.ceil(printWidth / 8);
  const chunks: Uint8Array[] = [];

  // Process in bands to avoid memory issues with large images
  const BAND_HEIGHT = 256;

  for (let bandStart = 0; bandStart < height; bandStart += BAND_HEIGHT) {
    const bandEnd = Math.min(bandStart + BAND_HEIGHT, height);
    const bandHeight = bandEnd - bandStart;

    // GS v 0 - raster bit image
    // Format: GS v 0 m xL xH yL yH [data]
    const header = new Uint8Array([
      GS,
      0x76,
      0x30,
      0x00, // m = 0 (normal)
      bytesPerLine & 0xff,
      (bytesPerLine >> 8) & 0xff,
      bandHeight & 0xff,
      (bandHeight >> 8) & 0xff,
    ]);

    const bandData = new Uint8Array(bytesPerLine * bandHeight);

    for (let y = 0; y < bandHeight; y++) {
      const srcY = bandStart + y;
      for (let x = 0; x < printWidth; x++) {
        const srcX = Math.min(x, width - 1);
        const pixelIndex = (srcY * width + srcX) * 4;
        const r = data[pixelIndex];
        const g = data[pixelIndex + 1];
        const b = data[pixelIndex + 2];

        // Convert to grayscale and threshold
        const gray = 0.299 * r + 0.587 * g + 0.114 * b;
        if (gray < 128) {
          // Dark pixel = print (bit = 1)
          const byteIndex = y * bytesPerLine + Math.floor(x / 8);
          const bitIndex = 7 - (x % 8);
          bandData[byteIndex] |= 1 << bitIndex;
        }
      }
    }

    chunks.push(header);
    chunks.push(bandData);
  }

  return concatUint8Arrays(chunks);
}

/**
 * Convert plain text to ESC/POS commands
 */
export function textToEscpos(text: string, paperWidth: PaperWidth): Uint8Array {
  const encoder = new TextEncoder();
  const charsPerLine = paperWidth === 58 ? 32 : 48;
  const lines = text.split('\n');
  const chunks: Uint8Array[] = [ESCPOS.INIT];

  for (const line of lines) {
    // Word wrap long lines
    if (line.length <= charsPerLine) {
      chunks.push(encoder.encode(line));
      chunks.push(ESCPOS.LF);
    } else {
      let remaining = line;
      while (remaining.length > 0) {
        chunks.push(encoder.encode(remaining.substring(0, charsPerLine)));
        chunks.push(ESCPOS.LF);
        remaining = remaining.substring(charsPerLine);
      }
    }
  }

  return concatUint8Arrays(chunks);
}

/**
 * Build the final print payload with init, data, feed, and cut
 */
export function buildPrintPayload(
  data: Uint8Array,
  feedAndCut: boolean
): Uint8Array {
  const chunks: Uint8Array[] = [ESCPOS.INIT, data];

  if (feedAndCut) {
    chunks.push(ESCPOS.FEED_LINES(4));
    chunks.push(ESCPOS.FEED_AND_CUT);
  } else {
    chunks.push(ESCPOS.FEED_LINES(4));
  }

  return concatUint8Arrays(chunks);
}

function concatUint8Arrays(arrays: Uint8Array[]): Uint8Array {
  const totalLength = arrays.reduce((sum, arr) => sum + arr.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const arr of arrays) {
    result.set(arr, offset);
    offset += arr.length;
  }
  return result;
}
