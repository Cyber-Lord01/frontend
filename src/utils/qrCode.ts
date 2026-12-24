import { Image, Platform } from 'react-native';

// Use qrcode's pure-JS core directly so Metro never tries to bundle Node-only fs/canvas adapters.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const QRCodeCore = require('qrcode/lib/core/qrcode') as {
  create: (
    text: string,
    options?: { errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H' }
  ) => {
    modules: {
      size: number;
      data: Uint8Array;
      get: (row: number, col: number) => number;
    };
  };
};

export interface QrMatrix {
  size: number;
  data: Uint8Array;
}

const DEFAULT_TREND_URL = 'https://trend.org.ng';

/**
 * Normalizes legacy share URLs (e.g. trend.app or placeholder pin.it) to https://trend.org.ng.
 */
export function normalizeShareUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || /pin\.it/i.test(trimmed)) {
    return DEFAULT_TREND_URL;
  }
  return trimmed.replace(/^https?:\/\/(www\.)?trend\.app(\/|$)/i, `${DEFAULT_TREND_URL}$2`);
}

/**
 * Generates a High-Error-Correction (H = 30% recovery) QR matrix so a centered logo badge
 * remains reliably scannable on all phone cameras.
 */
export function buildQrMatrix(value: string): QrMatrix {
  const safeValue = value && value.trim().length > 0 ? value.trim() : DEFAULT_TREND_URL;
  const qr = QRCodeCore.create(safeValue, { errorCorrectionLevel: 'H' });
  return {
    size: qr.modules.size,
    data: qr.modules.data,
  };
}

function isInCenterLogoWindow(row: number, col: number, size: number): boolean {
  // Keep cutout ~21% of matrix width (well inside Error Correction Level H's 30% capacity).
  const logoSpan = Math.max(5, Math.floor(size * 0.21));
  const half = Math.floor(logoSpan / 2);
  const center = Math.floor(size / 2);
  return (
    row >= center - half &&
    row <= center + half &&
    col >= center - half &&
    col <= center + half
  );
}

/**
 * Builds a single crisp SVG path string for all dark QR modules outside the center logo badge.
 */
export function buildQrSvgPath(matrix: QrMatrix, quietZone = 2): string {
  const { size, data } = matrix;
  const parts: string[] = [];

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (isInCenterLogoWindow(row, col, size)) continue;
      if (data[row * size + col]) {
        const x = col + quietZone;
        const y = row + quietZone;
        parts.push(`M${x} ${y}h1v1h-1z`);
      }
    }
  }

  return parts.join('');
}

function resolveAssetUri(assetModule: number): string | null {
  try {
    const resolved = Image.resolveAssetSource(assetModule);
    if (resolved?.uri) return resolved.uri;
  } catch {
    // ignore
  }
  return null;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Renders a high-resolution, share-ready TREND QR code card PNG on Web using an offscreen canvas.
 */
export async function renderQrCardToPngBlob(options: {
  url: string;
  title: string;
  logoAsset?: number;
}): Promise<Blob | null> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return null;
  }

  const normalizedUrl = normalizeShareUrl(options.url);
  const matrix = buildQrMatrix(normalizedUrl);

  const width = 760;
  const height = 920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Background card
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Subtle top brand header
  ctx.fillStyle = '#000814';
  ctx.font = '700 28px "DM Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TREND', width / 2, 68);

  // QR frame box
  const qrBoxSize = 580;
  const qrBoxX = (width - qrBoxSize) / 2;
  const qrBoxY = 104;

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = 'rgba(20, 27, 52, 0.10)';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 32);
  ctx.fill();
  ctx.stroke();

  // Draw QR modules
  const quietZone = 2;
  const totalCells = matrix.size + quietZone * 2;
  const innerPad = 34;
  const drawArea = qrBoxSize - innerPad * 2;
  const cellSize = drawArea / totalCells;
  const originX = qrBoxX + innerPad;
  const originY = qrBoxY + innerPad;

  ctx.fillStyle = '#000814';
  for (let row = 0; row < matrix.size; row++) {
    for (let col = 0; col < matrix.size; col++) {
      if (isInCenterLogoWindow(row, col, matrix.size)) continue;
      if (matrix.data[row * matrix.size + col]) {
        const x = originX + (col + quietZone) * cellSize;
        const y = originY + (row + quietZone) * cellSize;
        ctx.fillRect(x, y, Math.ceil(cellSize), Math.ceil(cellSize));
      }
    }
  }

  // Centered white badge + TREND logo
  const badgeSize = 112;
  const badgeX = qrBoxX + (qrBoxSize - badgeSize) / 2;
  const badgeY = qrBoxY + (qrBoxSize - badgeSize) / 2;
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, badgeX, badgeY, badgeSize, badgeSize, 24);
  ctx.fill();

  const logoPad = 10;
  const logoDrawSize = badgeSize - logoPad * 2;
  const logoUri = options.logoAsset ? resolveAssetUri(options.logoAsset) : null;

  let logoDrawn = false;
  if (logoUri && typeof window !== 'undefined') {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new window.Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = logoUri;
      });
      ctx.save();
      drawRoundedRect(ctx, badgeX + logoPad, badgeY + logoPad, logoDrawSize, logoDrawSize, 16);
      ctx.clip();
      ctx.drawImage(img, badgeX + logoPad, badgeY + logoPad, logoDrawSize, logoDrawSize);
      ctx.restore();
      logoDrawn = true;
    } catch {
      logoDrawn = false;
    }
  }

  if (!logoDrawn) {
    ctx.fillStyle = '#000814';
    drawRoundedRect(ctx, badgeX + logoPad, badgeY + logoPad, logoDrawSize, logoDrawSize, 16);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 42px "DM Sans", -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('T', width / 2, badgeY + badgeSize / 2 + 2);
    ctx.textBaseline = 'alphabetic';
  }

  // Salon / entity title
  const safeTitle = (options.title || 'TREND').trim();
  const displayTitle = safeTitle.length > 34 ? `${safeTitle.slice(0, 33)}…` : safeTitle;
  ctx.fillStyle = '#000814';
  ctx.font = '600 32px "DM Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(displayTitle, width / 2, 756);

  // Normalized URL
  const displayUrl = normalizedUrl.length > 46 ? `${normalizedUrl.slice(0, 45)}…` : normalizedUrl;
  ctx.fillStyle = '#6B7280';
  ctx.font = '400 22px "DM Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(displayUrl, width / 2, 800);

  // Scan helper subtitle
  ctx.fillStyle = '#9CA3AF';
  ctx.font = '400 20px "DM Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('Scan to view & book on TREND', width / 2, 852);

  return await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export function slugifyFilename(title: string): string {
  const slug = (title || 'trend-qr')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${slug || 'trend'}-qr.png`;
}
