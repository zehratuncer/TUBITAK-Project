import type { FixationData, SaccadeData } from '../types/eyetracking';

export interface RawGazePoint {
  timestampMs: number;
  xPx: number;
  yPx: number;
  confidence: number;
}

/**
 * I-DT (Identification by Dispersion-Threshold) Fiksasyon Algoritması
 * Akademik standart: Minimum fiksasyon penceresi 100 ms, maksimum dağılım eşiği ~50-80 px.
 */
export function detectFixationsIDT(
  points: RawGazePoint[],
  screenWidth: number = 1920,
  screenHeight: number = 1080,
  minDurationMs: number = 100,
  dispersionThresholdPx: number = 65
): FixationData[] {
  const fixations: FixationData[] = [];
  if (points.length === 0) return fixations;

  // Güvenilir noktaları filtrele
  const validPoints = points.filter(p => p.confidence >= 0.5);
  if (validPoints.length === 0) return fixations;

  let windowStartIdx = 0;

  while (windowStartIdx < validPoints.length) {
    let windowEndIdx = windowStartIdx;
    
    // Pencereyi minDurationMs sağlayana kadar genişlet
    while (
      windowEndIdx < validPoints.length &&
      validPoints[windowEndIdx].timestampMs - validPoints[windowStartIdx].timestampMs < minDurationMs
    ) {
      windowEndIdx++;
    }

    if (windowEndIdx >= validPoints.length) {
      break;
    }

    // Dağılımı hesapla: [max(x) - min(x)] + [max(y) - min(y)]
    let windowPoints = validPoints.slice(windowStartIdx, windowEndIdx + 1);
    let minX = Math.min(...windowPoints.map(p => p.xPx));
    let maxX = Math.max(...windowPoints.map(p => p.xPx));
    let minY = Math.min(...windowPoints.map(p => p.yPx));
    let maxY = Math.max(...windowPoints.map(p => p.yPx));
    let dispersion = (maxX - minX) + (maxY - minY);

    if (dispersion <= dispersionThresholdPx) {
      // Dağılım eşiği altındaysa, fiksasyon devam ettiği sürece sonraki noktaları ekle
      while (windowEndIdx + 1 < validPoints.length) {
        const nextPt = validPoints[windowEndIdx + 1];
        const newMinX = Math.min(minX, nextPt.xPx);
        const newMaxX = Math.max(maxX, nextPt.xPx);
        const newMinY = Math.min(minY, nextPt.yPx);
        const newMaxY = Math.max(maxY, nextPt.yPx);
        const newDispersion = (newMaxX - newMinX) + (newMaxY - newMinY);

        if (newDispersion <= dispersionThresholdPx) {
          minX = newMinX;
          maxX = newMaxX;
          minY = newMinY;
          maxY = newMaxY;
          dispersion = newDispersion;
          windowEndIdx++;
        } else {
          break;
        }
      }

      // Fiksasyonu kaydet
      const currentFixationPoints = validPoints.slice(windowStartIdx, windowEndIdx + 1);
      const avgX = currentFixationPoints.reduce((acc, p) => acc + p.xPx, 0) / currentFixationPoints.length;
      const avgY = currentFixationPoints.reduce((acc, p) => acc + p.yPx, 0) / currentFixationPoints.length;
      const startTime = validPoints[windowStartIdx].timestampMs;
      const endTime = validPoints[windowEndIdx].timestampMs;

      fixations.push({
        startTimeMs: Math.round(startTime),
        endTimeMs: Math.round(endTime),
        durationMs: Math.round(endTime - startTime),
        xPx: Math.round(avgX),
        yPx: Math.round(avgY),
        xNormalized: Number((avgX / screenWidth).toFixed(4)),
        yNormalized: Number((avgY / screenHeight).toFixed(4)),
        dispersion: Math.round(dispersion)
      });

      windowStartIdx = windowEndIdx + 1;
    } else {
      windowStartIdx++;
    }
  }

  return fixations;
}

/**
 * Ardışık Fiksasyonlardan Sakkadları Hesaplar
 */
export function calculateSaccades(
  fixations: FixationData[],
  screenWidth: number = 1920,
  screenHeight: number = 1080
): SaccadeData[] {
  const saccades: SaccadeData[] = [];
  if (fixations.length < 2) return saccades;

  const screenDiagonal = Math.hypot(screenWidth, screenHeight);

  for (let i = 0; i < fixations.length - 1; i++) {
    const f1 = fixations[i];
    const f2 = fixations[i + 1];

    const startTime = f1.endTimeMs;
    const endTime = f2.startTimeMs;
    const durationMs = Math.max(10, endTime - startTime); // En az 10ms

    const dx = f2.xPx - f1.xPx;
    const dy = f2.yPx - f1.yPx;
    const distancePx = Math.hypot(dx, dy);
    const distanceNormalized = Number((distancePx / screenDiagonal).toFixed(4));
    
    // Tahmini açısal/piksel hız (px / saniye)
    const velocity = (distancePx / (durationMs / 1000));

    saccades.push({
      startTimeMs: startTime,
      endTimeMs: endTime,
      durationMs,
      startX: f1.xPx,
      startY: f1.yPx,
      endX: f2.xPx,
      endY: f2.yPx,
      distancePx: Math.round(distancePx),
      distanceNormalized,
      estimatedVelocity: Math.round(velocity)
    });
  }

  return saccades;
}
