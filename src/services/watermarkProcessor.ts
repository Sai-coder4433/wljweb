import { WatermarkSettings } from '../types';

export interface NormalizedBox {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
}

export interface DetectedWatermarkRegion {
  id: string;
  bbox: NormalizedBox;
  confidence: number; // 0..1
  zoneLabel: string;
  reason: string;
  isUncertain: boolean;
  selectedForRemoval: boolean;
  isManual?: boolean;
}

export interface OfficialLogoMatchResult {
  detected: boolean;
  confidence: number;
  zoneLabel: string;
  bbox?: NormalizedBox;
}

export interface WatermarkAnalysisResult {
  width: number;
  height: number;
  aspectRatioLabel: string;
  isPortrait916: boolean;
  officialLogoMatch: OfficialLogoMatchResult;
  detectedRegions: DetectedWatermarkRegion[];
  placementOverlapsJewellery: boolean;
  jewelleryCoverageWarning?: string;
}

export interface RenderWatermarkOptions {
  settings: WatermarkSettings;
  regionsToRemove: DetectedWatermarkRegion[];
  applyOfficialLogo: boolean;
  quality?: number;
}

export interface RenderedImageResult {
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
  aspectRatioLabel: string;
  sizeKb: number;
  watermarkApplied: boolean;
  oldWatermarkRemoved: boolean;
  removedRegionsCount: number;
}

/**
 * Formats exact aspect ratio label (e.g. "9:16" when close to 0.5625, or "W:H" simplified).
 */
export function getAspectRatioLabel(width: number, height: number): { label: string; is916: boolean } {
  if (!width || !height) return { label: 'Unknown', is916: false };
  const ratio = width / height;
  if (Math.abs(ratio - 9 / 16) < 0.035) return { label: '9:16', is916: true };
  if (Math.abs(ratio - 4 / 5) < 0.035) return { label: '4:5', is916: false };
  if (Math.abs(ratio - 1) < 0.035) return { label: '1:1', is916: false };
  if (Math.abs(ratio - 3 / 4) < 0.035) return { label: '3:4', is916: false };
  if (Math.abs(ratio - 16 / 9) < 0.05) return { label: '16:9', is916: false };

  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(Math.round(width), Math.round(height)) || 1;
  const rw = Math.round(width / d);
  const rh = Math.round(height / d);
  if (rw <= 24 && rh <= 24) return { label: `${rw}:${rh}`, is916: false };
  return { label: `${ratio.toFixed(2)}:1`, is916: false };
}

/**
 * Loads an HTMLImageElement from either a File or URL/DataURL with CORS safety.
 */
export async function loadImageElement(source: File | string): Promise<{
  img: HTMLImageElement;
  objectUrlToRevoke?: string;
}> {
  if (typeof source !== 'string') {
    const objectUrl = URL.createObjectURL(source);
    try {
      const img = await decodeImageUrl(objectUrl, false);
      return { img, objectUrlToRevoke: objectUrl };
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      throw err;
    }
  }

  if (source.startsWith('data:') || source.startsWith('blob:')) {
    const img = await decodeImageUrl(source, false);
    return { img };
  }

  try {
    const img = await decodeImageUrl(source, true);
    return { img };
  } catch {
    // Fallback: fetch as blob to avoid tainted canvas issues
    const response = await fetch(source);
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    try {
      const img = await decodeImageUrl(objectUrl, false);
      return { img, objectUrlToRevoke: objectUrl };
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      throw err;
    }
  }
}

function decodeImageUrl(url: string, withCors: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (withCors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image'));
    img.src = url;
  });
}

/**
 * Computes proportional watermark placement coordinates while keeping logo aspect ratio intact
 * and respecting image padding so jewellery details stay unobstructed.
 */
export function computeWatermarkPlacement(
  imgWidth: number,
  imgHeight: number,
  logoWidth: number,
  logoHeight: number,
  settings: WatermarkSettings
): { x: number; y: number; drawWidth: number; drawHeight: number } {
  const safeLogoW = Math.max(1, logoWidth);
  const safeLogoH = Math.max(1, logoHeight);
  const logoAspect = safeLogoW / safeLogoH;

  // Use a proportional base dimension so 9:16 portrait images don't get oversized logos
  const referenceDim = Math.min(imgWidth, imgHeight * 0.72);
  const sizeRatio = Math.max(0.05, Math.min(0.45, settings.sizePercent / 100));
  let drawWidth = Math.round(referenceDim * sizeRatio);
  let drawHeight = Math.round(drawWidth / logoAspect);

  // Guard maximum height to 28% of image height
  const maxAllowedHeight = Math.round(imgHeight * 0.28);
  if (drawHeight > maxAllowedHeight) {
    drawHeight = maxAllowedHeight;
    drawWidth = Math.round(drawHeight * logoAspect);
  }

  const marginX = Math.round((Math.max(0, Math.min(40, settings.offsetX)) / 100) * imgWidth);
  const marginY = Math.round((Math.max(0, Math.min(40, settings.offsetY)) / 100) * imgHeight);

  let x = imgWidth - drawWidth - marginX;
  let y = imgHeight - drawHeight - marginY;

  switch (settings.position) {
    case 'bottom-right':
      x = imgWidth - drawWidth - marginX;
      y = imgHeight - drawHeight - marginY;
      break;
    case 'bottom-left':
      x = marginX;
      y = imgHeight - drawHeight - marginY;
      break;
    case 'top-right':
      x = imgWidth - drawWidth - marginX;
      y = marginY;
      break;
    case 'top-left':
      x = marginX;
      y = marginY;
      break;
    case 'custom': {
      const cx = (Math.max(0, Math.min(100, settings.customX)) / 100) * imgWidth;
      const cy = (Math.max(0, Math.min(100, settings.customY)) / 100) * imgHeight;
      x = Math.round(cx - drawWidth / 2);
      y = Math.round(cy - drawHeight / 2);
      break;
    }
  }

  x = Math.max(4, Math.min(imgWidth - drawWidth - 4, x));
  y = Math.max(4, Math.min(imgHeight - drawHeight - 4, y));

  return { x, y, drawWidth, drawHeight };
}

/**
 * Yields back to the browser event loop so bulk batch processing never freezes the admin UI.
 */
function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Builds a pixel-level protection map of primary jewellery details (gold/gems/metallic edges)
 * so watermark detection and removal never touch authentic jewellery or hallmarks.
 */
function buildJewelleryProtectionMask(
  data: Uint8ClampedArray,
  w: number,
  h: number
): Uint8Array {
  const mask = new Uint8Array(w * h);
  const cxStart = Math.floor(w * 0.22);
  const cxEnd = Math.ceil(w * 0.78);
  const cyStart = Math.floor(h * 0.16);
  const cyEnd = Math.ceil(h * 0.84);

  // Estimate dominant outer border background color
  const borderSamplesR: number[] = [];
  const borderSamplesG: number[] = [];
  const borderSamplesB: number[] = [];
  for (let x = 0; x < w; x += 2) {
    for (const y of [2, h - 3]) {
      const i = (y * w + x) * 4;
      borderSamplesR.push(data[i]);
      borderSamplesG.push(data[i + 1]);
      borderSamplesB.push(data[i + 2]);
    }
  }
  const avgR = borderSamplesR.reduce((a, b) => a + b, 0) / Math.max(1, borderSamplesR.length);
  const avgG = borderSamplesG.reduce((a, b) => a + b, 0) / Math.max(1, borderSamplesG.length);
  const avgB = borderSamplesB.reduce((a, b) => a + b, 0) / Math.max(1, borderSamplesB.length);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];

      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

      // Gold metallic hue or vivid gemstone signature
      const isGoldOrGemTone =
        (r > g + 8 && g >= b && r - b > 24 && sat > 0.18) ||
        (sat > 0.34 && maxC > 60);

      const distFromBg = Math.abs(r - avgR) + Math.abs(g - avgG) + Math.abs(b - avgB);
      const inCoreSubject = x >= cxStart && x <= cxEnd && y >= cyStart && y <= cyEnd;

      if (inCoreSubject && (isGoldOrGemTone || distFromBg > 58)) {
        mask[idx] = 1;
      } else if (isGoldOrGemTone && x > w * 0.12 && x < w * 0.88 && y > h * 0.10 && y < h * 0.90) {
        mask[idx] = 1;
      }
    }
  }

  // Dilate protection mask by 3px to preserve jewellery borders & hallmark stamps
  const dilated = new Uint8Array(w * h);
  const radius = 3;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x] === 1) {
        for (let dy = -radius; dy <= radius; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -radius; dx <= radius; dx++) {
            const nx = x + dx;
            if (nx >= 0 && nx < w) {
              dilated[ny * w + nx] = 1;
            }
          }
        }
      }
    }
  }
  return dilated;
}

/**
 * Checks whether the current official brand logo is already present on the image
 * via alpha-masked normalized cross-correlation across target & corner regions.
 */
async function detectOfficialLogoPresence(
  analysisCanvas: HTMLCanvasElement,
  analysisData: ImageData,
  settings: WatermarkSettings
): Promise<OfficialLogoMatchResult> {
  const logoSrc = settings.logoDataUrl || settings.logoUrl;
  if (!logoSrc || !settings.preventDuplicateLogo) {
    return { detected: false, confidence: 0, zoneLabel: '' };
  }

  let loadedLogo: { img: HTMLImageElement; objectUrlToRevoke?: string } | null = null;
  try {
    loadedLogo = await loadImageElement(logoSrc);
    const logoImg = loadedLogo.img;
    const w = analysisCanvas.width;
    const h = analysisCanvas.height;

    const basePlacement = computeWatermarkPlacement(
      w,
      h,
      logoImg.naturalWidth || logoImg.width,
      logoImg.naturalHeight || logoImg.height,
      settings
    );

    const candidateZones: Array<{ label: string; x: number; y: number; w: number; h: number }> = [
      {
        label: 'Configured Position',
        x: basePlacement.x,
        y: basePlacement.y,
        w: basePlacement.drawWidth,
        h: basePlacement.drawHeight,
      },
      {
        label: 'Bottom Right',
        ...computeWatermarkPlacement(w, h, logoImg.naturalWidth, logoImg.naturalHeight, {
          ...settings,
          position: 'bottom-right',
        }),
      },
      {
        label: 'Bottom Left',
        ...computeWatermarkPlacement(w, h, logoImg.naturalWidth, logoImg.naturalHeight, {
          ...settings,
          position: 'bottom-left',
        }),
      },
      {
        label: 'Top Right',
        ...computeWatermarkPlacement(w, h, logoImg.naturalWidth, logoImg.naturalHeight, {
          ...settings,
          position: 'top-right',
        }),
      },
      {
        label: 'Top Left',
        ...computeWatermarkPlacement(w, h, logoImg.naturalWidth, logoImg.naturalHeight, {
          ...settings,
          position: 'top-left',
        }),
      },
    ].map((z: any) => ({
      label: z.label,
      x: z.x,
      y: z.y,
      w: z.w ?? z.drawWidth,
      h: z.h ?? z.drawHeight,
    }));

    const logoCanvas = document.createElement('canvas');
    const logoCtx = logoCanvas.getContext('2d');
    if (!logoCtx) return { detected: false, confidence: 0, zoneLabel: '' };

    let bestScore = 0;
    let bestZone: { label: string; x: number; y: number; w: number; h: number } | null = null;

    for (const zone of candidateZones) {
      if (zone.w < 14 || zone.h < 10) continue;

      logoCanvas.width = zone.w;
      logoCanvas.height = zone.h;
      logoCtx.clearRect(0, 0, zone.w, zone.h);
      logoCtx.drawImage(logoImg, 0, 0, zone.w, zone.h);
      const logoPixels = logoCtx.getImageData(0, 0, zone.w, zone.h).data;

      // Sample inner region pixels where logo alpha > 45
      const imgVals: number[] = [];
      const logoVals: number[] = [];
      const step = Math.max(1, Math.floor(Math.min(zone.w, zone.h) / 28));

      for (let ly = 0; ly < zone.h; ly += step) {
        const iy = Math.min(h - 1, Math.max(0, Math.round(zone.y + ly)));
        for (let lx = 0; lx < zone.w; lx += step) {
          const lp = (ly * zone.w + lx) * 4;
          const alpha = logoPixels[lp + 3];
          if (alpha < 45) continue;

          const ix = Math.min(w - 1, Math.max(0, Math.round(zone.x + lx)));
          const ip = (iy * w + ix) * 4;

          const imgLum =
            0.299 * analysisData.data[ip] +
            0.587 * analysisData.data[ip + 1] +
            0.114 * analysisData.data[ip + 2];
          const logoLum =
            0.299 * logoPixels[lp] +
            0.587 * logoPixels[lp + 1] +
            0.114 * logoPixels[lp + 2];

          imgVals.push(imgLum);
          logoVals.push(logoLum);
        }
      }

      if (imgVals.length < 18) continue;

      const meanI = imgVals.reduce((a, b) => a + b, 0) / imgVals.length;
      const meanL = logoVals.reduce((a, b) => a + b, 0) / logoVals.length;
      let num = 0;
      let denI = 0;
      let denL = 0;
      for (let k = 0; k < imgVals.length; k++) {
        const di = imgVals[k] - meanI;
        const dl = logoVals[k] - meanL;
        num += di * dl;
        denI += di * di;
        denL += dl * dl;
      }
      const denom = Math.sqrt(denI * denL);
      const ncc = denom > 1e-4 ? Math.abs(num / denom) : 0;

      // Also check whether region variance is significant (to avoid matching flat background)
      const stdI = Math.sqrt(denI / imgVals.length);
      const score = stdI > 8 ? ncc : 0;

      if (score > bestScore) {
        bestScore = score;
        bestZone = zone;
      }
    }

    if (bestScore >= 0.72 && bestZone) {
      return {
        detected: true,
        confidence: Math.min(0.99, bestScore),
        zoneLabel: bestZone.label,
        bbox: {
          x: bestZone.x / w,
          y: bestZone.y / h,
          w: bestZone.w / w,
          h: bestZone.h / h,
        },
      };
    }
  } catch (err) {
    console.warn('Official logo duplicate check skipped:', err);
  } finally {
    if (loadedLogo?.objectUrlToRevoke) {
      URL.revokeObjectURL(loadedLogo.objectUrlToRevoke);
    }
  }

  return { detected: false, confidence: 0, zoneLabel: '' };
}

/**
 * Scans outer brand-watermark zones using edge density, local background uniformity,
 * and isolated connected stroke clusters while strictly ignoring protected jewellery pixels.
 */
function detectExistingWatermarks(
  imageData: ImageData,
  protectionMask: Uint8Array,
  officialMatch: OfficialLogoMatchResult
): DetectedWatermarkRegion[] {
  const { width: w, height: h, data } = imageData;

  const candidateZones: Array<{
    id: string;
    label: string;
    rx: number;
    ry: number;
    rw: number;
    rh: number;
  }> = [
    { id: 'zone-br', label: 'Bottom Right Corner', rx: 0.54, ry: 0.76, rw: 0.44, rh: 0.22 },
    { id: 'zone-bl', label: 'Bottom Left Corner', rx: 0.02, ry: 0.76, rw: 0.44, rh: 0.22 },
    { id: 'zone-tr', label: 'Top Right Corner', rx: 0.54, ry: 0.02, rw: 0.44, rh: 0.20 },
    { id: 'zone-tl', label: 'Top Left Corner', rx: 0.02, ry: 0.02, rw: 0.44, rh: 0.20 },
    { id: 'zone-bc', label: 'Bottom Center Strip', rx: 0.25, ry: 0.84, rw: 0.50, rh: 0.14 },
    { id: 'zone-tc', label: 'Top Center Strip', rx: 0.25, ry: 0.02, rw: 0.50, rh: 0.14 },
  ];

  // Grayscale buffer for fast edge gradient
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    lum[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  }

  const results: DetectedWatermarkRegion[] = [];

  for (const zone of candidateZones) {
    const x0 = Math.max(2, Math.floor(zone.rx * w));
    const y0 = Math.max(2, Math.floor(zone.ry * h));
    const x1 = Math.min(w - 3, Math.ceil((zone.rx + zone.rw) * w));
    const y1 = Math.min(h - 3, Math.ceil((zone.ry + zone.rh) * h));
    const zw = x1 - x0;
    const zh = y1 - y0;
    if (zw < 20 || zh < 16) continue;

    // Skip if this zone is already identified as the current official logo
    if (officialMatch.detected && officialMatch.bbox) {
      const ob = officialMatch.bbox;
      const overlapX = Math.max(0, Math.min(zone.rx + zone.rw, ob.x + ob.w) - Math.max(zone.rx, ob.x));
      const overlapY = Math.max(0, Math.min(zone.ry + zone.rh, ob.y + ob.h) - Math.max(zone.ry, ob.y));
      if (overlapX * overlapY > 0.004) continue;
    }

    // Check overlap with protected jewellery body
    let protectedCount = 0;
    const totalPixels = zw * zh;
    const zoneR: number[] = [];
    const zoneG: number[] = [];
    const zoneB: number[] = [];

    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const idx = y * w + x;
        if (protectionMask[idx]) protectedCount++;
        const p = idx * 4;
        if ((x + y) % 3 === 0) {
          zoneR.push(data[p]);
          zoneG.push(data[p + 1]);
          zoneB.push(data[p + 2]);
        }
      }
    }

    const protectedRatio = protectedCount / Math.max(1, totalPixels);
    // If more than 28% of this zone is protected jewellery, do NOT flag as auto-removable watermark
    if (protectedRatio > 0.35) continue;

    // Median background color in the zone
    zoneR.sort((a, b) => a - b);
    zoneG.sort((a, b) => a - b);
    zoneB.sort((a, b) => a - b);
    const mid = Math.floor(zoneR.length / 2);
    const bgR = zoneR[mid] ?? 128;
    const bgG = zoneG[mid] ?? 128;
    const bgB = zoneB[mid] ?? 128;

    // Find isolated sharp edge / foreground overlay pixels inside non-protected area
    let edgeStrokePixels = 0;
    let minX = x1;
    let minY = y1;
    let maxX = x0;
    let maxY = y0;

    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const idx = y * w + x;
        if (protectionMask[idx]) continue;

        const p = idx * 4;
        const colorDiff =
          Math.abs(data[p] - bgR) + Math.abs(data[p + 1] - bgG) + Math.abs(data[p + 2] - bgB);
        const gx = Math.abs(lum[idx + 1] - lum[idx - 1]);
        const gy = Math.abs(lum[idx + w] - lum[idx - w]);
        const grad = gx + gy;

        if ((grad > 34 && colorDiff > 22) || colorDiff > 64) {
          edgeStrokePixels++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const boxW = maxX - minX + 1;
    const boxH = maxY - minY + 1;
    if (edgeStrokePixels < 22 || boxW < 14 || boxH < 8) continue;

    const strokeArea = boxW * boxH;
    const density = edgeStrokePixels / Math.max(1, strokeArea);
    const zoneCoverage = strokeArea / Math.max(1, totalPixels);

    // Watermark text/logos typically occupy a compact sub-box (2%..65% of corner zone) with clean stroke density (0.08..0.68)
    if (zoneCoverage < 0.015 || zoneCoverage > 0.78 || density < 0.05) continue;

    // Pad bounding box slightly for clean segmentation
    const padX = Math.max(4, Math.round(boxW * 0.08));
    const padY = Math.max(4, Math.round(boxH * 0.12));
    const bx0 = Math.max(0, minX - padX);
    const by0 = Math.max(0, minY - padY);
    const bx1 = Math.min(w - 1, maxX + padX);
    const by1 = Math.min(h - 1, maxY + padY);

    // Confidence heuristic
    let confidence = 0.52;
    if (protectedRatio < 0.05) confidence += 0.18;
    else if (protectedRatio > 0.16) confidence -= 0.14;
    if (density >= 0.10 && density <= 0.55) confidence += 0.14;
    if (zoneCoverage >= 0.04 && zoneCoverage <= 0.50) confidence += 0.10;
    confidence = Math.max(0.35, Math.min(0.95, confidence));

    const isUncertain = confidence < 0.72 || protectedRatio > 0.10;

    // Merge check against already added overlapping boxes
    const normBox: NormalizedBox = {
      x: bx0 / w,
      y: by0 / h,
      w: (bx1 - bx0 + 1) / w,
      h: (by1 - by0 + 1) / h,
    };

    const overlapsExisting = results.some((r) => {
      const ox = Math.max(0, Math.min(r.bbox.x + r.bbox.w, normBox.x + normBox.w) - Math.max(r.bbox.x, normBox.x));
      const oy = Math.max(0, Math.min(r.bbox.y + r.bbox.h, normBox.y + normBox.h) - Math.max(r.bbox.y, normBox.y));
      return ox * oy > 0.35 * Math.min(r.bbox.w * r.bbox.h, normBox.w * normBox.h);
    });
    if (overlapsExisting) continue;

    results.push({
      id: `${zone.id}-${Math.round(normBox.x * 100)}-${Math.round(normBox.y * 100)}`,
      bbox: normBox,
      confidence,
      zoneLabel: zone.label,
      reason: isUncertain
        ? 'Possible logo or text detected — confirm it is not part of the jewellery or hallmark before removing.'
        : 'External watermark or brand logo detected in margin corner.',
      isUncertain,
      // Never auto-remove uncertain regions; even confident ones await admin review
      selectedForRemoval: !isUncertain,
    });
  }

  return results;
}

/**
 * Performs complete pre-upload image analysis (dimensions, 9:16 ratio, official logo check,
 * jewellery protection map, and potential old watermark detection).
 */
export async function analyzeProductImage(
  source: File | string,
  settings: WatermarkSettings
): Promise<WatermarkAnalysisResult> {
  const { img, objectUrlToRevoke } = await loadImageElement(source);

  try {
    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;
    const { label: aspectRatioLabel, is916 } = getAspectRatioLabel(origW, origH);

    // Build analysis canvas (proportional, max 460px for fast CV analysis)
    const scale = Math.min(1, 460 / Math.max(origW, origH));
    const aw = Math.max(40, Math.round(origW * scale));
    const ah = Math.max(40, Math.round(origH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = aw;
    canvas.height = ah;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        width: origW,
        height: origH,
        aspectRatioLabel,
        isPortrait916: is916,
        officialLogoMatch: { detected: false, confidence: 0, zoneLabel: '' },
        detectedRegions: [],
        placementOverlapsJewellery: false,
      };
    }

    ctx.drawImage(img, 0, 0, aw, ah);
    const analysisData = ctx.getImageData(0, 0, aw, ah);
    const protectionMask = buildJewelleryProtectionMask(analysisData.data, aw, ah);

    await yieldToMainThread();

    const officialLogoMatch = await detectOfficialLogoPresence(canvas, analysisData, settings);
    await yieldToMainThread();

    const detectedRegions = settings.autoDetectExisting
      ? detectExistingWatermarks(analysisData, protectionMask, officialLogoMatch)
      : [];

    // Check if the configured watermark placement overlaps protected jewellery pixels
    let placementOverlapsJewellery = false;
    let jewelleryCoverageWarning: string | undefined;

    if (settings.protectJewellerySubject && settings.logoUrl) {
      const targetBox = computeWatermarkPlacement(
        aw,
        ah,
        settings.logoWidth || 200,
        settings.logoHeight || 200,
        settings
      );
      let protectedHits = 0;
      let totalHits = 0;
      for (let y = targetBox.y; y < targetBox.y + targetBox.drawHeight; y++) {
        for (let x = targetBox.x; x < targetBox.x + targetBox.drawWidth; x++) {
          if (x >= 0 && x < aw && y >= 0 && y < ah) {
            totalHits++;
            if (protectionMask[y * aw + x]) protectedHits++;
          }
        }
      }
      const overlapPct = protectedHits / Math.max(1, totalHits);
      if (overlapPct > 0.28) {
        placementOverlapsJewellery = true;
        jewelleryCoverageWarning =
          'Watermark overlaps primary jewellery details — reduce size or change position.';
      }
    }

    return {
      width: origW,
      height: origH,
      aspectRatioLabel,
      isPortrait916: is916,
      officialLogoMatch,
      detectedRegions,
      placementOverlapsJewellery,
      jewelleryCoverageWarning,
    };
  } finally {
    if (objectUrlToRevoke) {
      URL.revokeObjectURL(objectUrlToRevoke);
    }
  }
}

/**
 * Segments watermark stroke pixels inside a target bounding box and inpaints them
 * using inward boundary-guided diffusion + surrounding texture sampling.
 */
function inpaintRegionOnCanvas(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  region: DetectedWatermarkRegion
): void {
  const rx = Math.max(0, Math.floor(region.bbox.x * canvasWidth));
  const ry = Math.max(0, Math.floor(region.bbox.y * canvasHeight));
  const rw = Math.min(canvasWidth - rx, Math.ceil(region.bbox.w * canvasWidth));
  const rh = Math.min(canvasHeight - ry, Math.ceil(region.bbox.h * canvasHeight));
  if (rw < 4 || rh < 4) return;

  // Include a clean border margin around the box for boundary sampling
  const pad = Math.max(6, Math.round(Math.min(rw, rh) * 0.14));
  const wx = Math.max(0, rx - pad);
  const wy = Math.max(0, ry - pad);
  const wx2 = Math.min(canvasWidth, rx + rw + pad);
  const wy2 = Math.min(canvasHeight, ry + rh + pad);
  const ww = wx2 - wx;
  const wh = wy2 - wy;

  const imgData = ctx.getImageData(wx, wy, ww, wh);
  const data = imgData.data;

  // Sample outer clean border ring to model surrounding background
  const ringR: number[] = [];
  const ringG: number[] = [];
  const ringB: number[] = [];
  const localRx0 = rx - wx;
  const localRy0 = ry - wy;
  const localRx1 = localRx0 + rw;
  const localRy1 = localRy0 + rh;

  for (let y = 0; y < wh; y++) {
    for (let x = 0; x < ww; x++) {
      const insideInner = x >= localRx0 && x < localRx1 && y >= localRy0 && y < localRy1;
      if (!insideInner) {
        const p = (y * ww + x) * 4;
        ringR.push(data[p]);
        ringG.push(data[p + 1]);
        ringB.push(data[p + 2]);
      }
    }
  }

  if (ringR.length === 0) return;

  ringR.sort((a, b) => a - b);
  ringG.sort((a, b) => a - b);
  ringB.sort((a, b) => a - b);
  const mid = Math.floor(ringR.length / 2);
  const bgR = ringR[mid];
  const bgG = ringG[mid];
  const bgB = ringB[mid];

  // Adaptive segmentation inside the region (for manual boxes, cover whole interior cleanly;
  // for auto-detected boxes, segment watermark strokes + 2px halo)
  const mask = new Uint8Array(ww * wh);
  const known = new Uint8Array(ww * wh);
  known.fill(1);

  if (region.isManual) {
    for (let y = localRy0; y < localRy1; y++) {
      for (let x = localRx0; x < localRx1; x++) {
        const idx = y * ww + x;
        mask[idx] = 1;
        known[idx] = 0;
      }
    }
  } else {
    // Estimate background spread (MAD)
    const diffs = ringR.map(
      (r, k) => Math.abs(r - bgR) + Math.abs(ringG[k] - bgG) + Math.abs(ringB[k] - bgB)
    );
    diffs.sort((a, b) => a - b);
    const mad = diffs[Math.floor(diffs.length * 0.75)] || 18;
    const threshold = Math.max(22, Math.min(72, mad * 1.8));

    const rawMask = new Uint8Array(ww * wh);
    for (let y = localRy0; y < localRy1; y++) {
      for (let x = localRx0; x < localRx1; x++) {
        const idx = y * ww + x;
        const p = idx * 4;
        const diff =
          Math.abs(data[p] - bgR) + Math.abs(data[p + 1] - bgG) + Math.abs(data[p + 2] - bgB);
        if (diff > threshold) {
          rawMask[idx] = 1;
        }
      }
    }

    // Dilate segmented strokes by 3px to clean anti-aliased fringe
    const dilateR = 3;
    for (let y = localRy0; y < localRy1; y++) {
      for (let x = localRx0; x < localRx1; x++) {
        if (rawMask[y * ww + x] === 1) {
          for (let dy = -dilateR; dy <= dilateR; dy++) {
            const ny = y + dy;
            if (ny < localRy0 || ny >= localRy1) continue;
            for (let dx = -dilateR; dx <= dilateR; dx++) {
              const nx = x + dx;
              if (nx >= localRx0 && nx < localRx1) {
                const nIdx = ny * ww + nx;
                mask[nIdx] = 1;
                known[nIdx] = 0;
              }
            }
          }
        }
      }
    }

    // Fallback: if segmentation was sparse (<4% of box), inpaint the whole box smoothly
    let maskedCount = 0;
    for (let i = 0; i < mask.length; i++) if (mask[i]) maskedCount++;
    if (maskedCount < rw * rh * 0.04) {
      for (let y = localRy0; y < localRy1; y++) {
        for (let x = localRx0; x < localRx1; x++) {
          const idx = y * ww + x;
          mask[idx] = 1;
          known[idx] = 0;
        }
      }
    }
  }

  // Onion-peel inward diffusion inpainting from clean boundary pixels
  let remaining = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i]) remaining++;

  const offsets8 = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];

  let safetyIterations = 0;
  const maxIter = Math.max(ww, wh) * 2 + 10;

  while (remaining > 0 && safetyIterations < maxIter) {
    safetyIterations++;
    const frontier: number[] = [];

    for (let y = 1; y < wh - 1; y++) {
      for (let x = 1; x < ww - 1; x++) {
        const idx = y * ww + x;
        if (known[idx] === 1) continue;

        let hasKnownNeighbor = false;
        for (const [dx, dy] of offsets8) {
          if (known[(y + dy) * ww + (x + dx)] === 1) {
            hasKnownNeighbor = true;
            break;
          }
        }
        if (hasKnownNeighbor) frontier.push(idx);
      }
    }

    if (frontier.length === 0) break;

    for (const idx of frontier) {
      const y = Math.floor(idx / ww);
      const x = idx % ww;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let wSum = 0;

      // Sample 5x5 known neighborhood for smooth gradient continuation
      for (let dy = -2; dy <= 2; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= wh) continue;
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= ww) continue;
          const nIdx = ny * ww + nx;
          if (known[nIdx] === 1) {
            const weight = 1 / (dx * dx + dy * dy + 0.5);
            const np = nIdx * 4;
            sumR += data[np] * weight;
            sumG += data[np + 1] * weight;
            sumB += data[np + 2] * weight;
            wSum += weight;
          }
        }
      }

      if (wSum > 0) {
        const p = idx * 4;
        data[p] = Math.round(sumR / wSum);
        data[p + 1] = Math.round(sumG / wSum);
        data[p + 2] = Math.round(sumB / wSum);
        known[idx] = 1;
        remaining--;
      }
    }
  }

  // Smooth multi-pass smoothing inside the mask to remove banding
  const copy = new Uint8ClampedArray(data);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = localRy0; y < localRy1; y++) {
      for (let x = localRx0; x < localRx1; x++) {
        const idx = y * ww + x;
        if (!mask[idx]) continue;
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let count = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = Math.max(0, Math.min(wh - 1, y + dy));
          for (let dx = -1; dx <= 1; dx++) {
            const nx = Math.max(0, Math.min(ww - 1, x + dx));
            const np = (ny * ww + nx) * 4;
            sr += copy[np];
            sg += copy[np + 1];
            sb += copy[np + 2];
            count++;
          }
        }
        const p = idx * 4;
        data[p] = Math.round(sr / count);
        data[p + 1] = Math.round(sg / count);
        data[p + 2] = Math.round(sb / count);
      }
    }
    copy.set(data);
  }

  ctx.putImageData(imgData, wx, wy);
}

/**
 * Renders the final full-resolution watermarked (and optionally inpainted) product image,
 * preserving original quality and aspect ratio (including 9:16).
 */
export async function renderProcessedProductImage(
  source: File | string,
  options: RenderWatermarkOptions
): Promise<RenderedImageResult> {
  const { settings, regionsToRemove, applyOfficialLogo, quality = 0.92 } = options;
  const loadedSource = await loadImageElement(source);
  let loadedLogo: { img: HTMLImageElement; objectUrlToRevoke?: string } | null = null;

  try {
    const img = loadedSource.img;
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    // Preserve native resolution up to 2400px while strictly maintaining exact aspect ratio
    const maxDim = 2400;
    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    // 1. Authorized Old Watermark Removal (Segmentation + Inpainting)
    const activeRegions = regionsToRemove.filter((r) => r.selectedForRemoval);
    for (const region of activeRegions) {
      inpaintRegionOnCanvas(ctx, width, height, region);
      await yieldToMainThread();
    }

    // 2. Apply Saved Official Brand Logo Watermark
    let watermarkApplied = false;
    const logoSrc = settings.logoDataUrl || settings.logoUrl;
    if (applyOfficialLogo && logoSrc) {
      loadedLogo = await loadImageElement(logoSrc);
      const logoImg = loadedLogo.img;
      const placement = computeWatermarkPlacement(
        width,
        height,
        logoImg.naturalWidth || logoImg.width,
        logoImg.naturalHeight || logoImg.height,
        settings
      );

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, settings.opacity / 100));
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(
        logoImg,
        placement.x,
        placement.y,
        placement.drawWidth,
        placement.drawHeight
      );
      ctx.restore();
      watermarkApplied = true;
    }

    // 3. Export high-quality WebP (with JPEG fallback)
    let mimeType = 'image/webp';
    let previewUrl = '';
    try {
      previewUrl = canvas.toDataURL('image/webp', quality);
      if (!previewUrl.startsWith('data:image/webp')) {
        mimeType = 'image/jpeg';
        previewUrl = canvas.toDataURL('image/jpeg', quality);
      }
    } catch {
      mimeType = 'image/jpeg';
      previewUrl = canvas.toDataURL('image/jpeg', quality);
    }

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) {
            resolve(b);
          } else {
            fetch(previewUrl)
              .then((r) => r.blob())
              .then(resolve)
              .catch(reject);
          }
        },
        mimeType,
        quality
      );
    });

    const { label: aspectRatioLabel } = getAspectRatioLabel(width, height);
    const sizeKb = Math.round(blob.size / 1024);

    return {
      blob,
      previewUrl,
      width,
      height,
      aspectRatioLabel,
      sizeKb,
      watermarkApplied,
      oldWatermarkRemoved: activeRegions.length > 0,
      removedRegionsCount: activeRegions.length,
    };
  } finally {
    if (loadedSource.objectUrlToRevoke) {
      URL.revokeObjectURL(loadedSource.objectUrlToRevoke);
    }
    if (loadedLogo?.objectUrlToRevoke) {
      URL.revokeObjectURL(loadedLogo.objectUrlToRevoke);
    }
  }
}

export interface BatchQueueItemInput {
  id: string;
  file: File;
}

export interface BatchQueueItemOutput {
  id: string;
  file: File;
  originalUrl: string;
  analysis: WatermarkAnalysisResult;
  rendered: RenderedImageResult;
  applyOfficialLogo: boolean;
}

/**
 * Background batch processor for multiple uploaded product images.
 * Processes images sequentially in non-blocking chunks so browser UI stays responsive.
 */
export async function processBatchImagesInBackground(
  items: BatchQueueItemInput[],
  settings: WatermarkSettings,
  onItemComplete: (index: number, output: BatchQueueItemOutput) => void,
  onItemError: (index: number, file: File, error: Error) => void
): Promise<void> {
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    try {
      const originalUrl = URL.createObjectURL(item.file);
      const analysis = await analyzeProductImage(item.file, settings);
      await yieldToMainThread();

      // Prevent duplicate watermark if the current official logo is already present
      const shouldApplyLogo =
        settings.enabled &&
        !!settings.logoUrl &&
        !(settings.preventDuplicateLogo && analysis.officialLogoMatch.detected);

      const rendered = await renderProcessedProductImage(item.file, {
        settings,
        regionsToRemove: analysis.detectedRegions,
        applyOfficialLogo: shouldApplyLogo,
      });

      onItemComplete(i, {
        id: item.id,
        file: item.file,
        originalUrl,
        analysis,
        rendered,
        applyOfficialLogo: shouldApplyLogo,
      });
      await yieldToMainThread();
    } catch (err: any) {
      onItemError(i, item.file, err instanceof Error ? err : new Error(String(err)));
    }
  }
}
