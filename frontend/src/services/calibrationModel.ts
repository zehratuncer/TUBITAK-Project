import type { CalibrationSample, CalibrationTarget } from '../types/eyetracking';

/**
 * Kişiye Özel Ridge Regresyon Modeli
 * 9 noktalı kalibrasyon sırasında toplanan özellik vektörlerinden
 * ekran X ve Y piksel koordinatlarını tahmin eder.
 */
export class CalibrationModel {
  private weightsX: number[] = [];
  private weightsY: number[] = [];
  private featureMeans: number[] = [];
  private featureStds: number[] = [];
  private isTrained: boolean = false;
  // Standardize edilmiş özellikler (varyans=1, toplam ~250) için hafif Ridge cezası;
  // bias terimi (indeks 0) cezalandırılmaz, böylece kenarlara bakış merkeze çekilmez.
  private ridgeLambda: number = 1.0;

  public static generateNinePoints(screenWidth: number, screenHeight: number): CalibrationTarget[] {
    const marginX = screenWidth * 0.08;
    const marginY = screenHeight * 0.08;
    const xCoords = [marginX, screenWidth / 2, screenWidth - marginX];
    const yCoords = [marginY, screenHeight / 2, screenHeight - marginY];

    const targets: CalibrationTarget[] = [];
    let id = 1;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        targets.push({
          id: id++,
          xPx: Math.round(xCoords[c]),
          yPx: Math.round(yCoords[r]),
          xNormalized: Number((xCoords[c] / screenWidth).toFixed(4)),
          yNormalized: Number((yCoords[r] / screenHeight).toFixed(4)),
        });
      }
    }
    return targets;
  }

  /**
   * Normal Denklem Çözücü: w = (X^T * X + lambda * I)^(-1) * X^T * Y
   */
  public train(samples: CalibrationSample[]): { accuracy: number; quality: 'iyi' | 'orta' | 'yetersiz' } {
    if (samples.length < 9) {
      return { accuracy: 0, quality: 'yetersiz' };
    }

    const n = samples.length;
    const m = samples[0].features.length;

    // Özellik ölçekleme (Z-score standardizasyonu, indeks 0 bias terimi hariç)
    // İris oranları (~0.001 varyans) ile kafa açısı (~100 varyans) arasındaki ölçek farkını giderir.
    this.featureMeans = new Array(m).fill(0);
    this.featureStds = new Array(m).fill(1);
    for (let j = 1; j < m; j++) {
      let mean = 0;
      for (let k = 0; k < n; k++) mean += samples[k].features[j];
      mean /= n;
      let variance = 0;
      for (let k = 0; k < n; k++) {
        const diff = samples[k].features[j] - mean;
        variance += diff * diff;
      }
      const std = Math.sqrt(variance / n);
      this.featureMeans[j] = mean;
      this.featureStds[j] = std > 1e-6 ? std : 1.0;
    }

    const standardize = (feat: number[]): number[] =>
      feat.map((val, j) => (j === 0 ? 1.0 : (val - this.featureMeans[j]) / this.featureStds[j]));

    // X Matrisi (n x m) — standardize edilmiş özellikler ve normalize hedefler (0..1)
    const X: number[][] = samples.map(s => standardize(s.features));
    const Y_x: number[] = samples.map(s => s.target.xNormalized);
    const Y_y: number[] = samples.map(s => s.target.yNormalized);

    // X^T * X (m x m) — bias terimine (i === 0) Ridge cezası uygulanmaz
    const XtX: number[][] = Array.from({ length: m }, () => new Array(m).fill(0));
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < m; j++) {
        let sum = 0;
        for (let k = 0; k < n; k++) {
          sum += X[k][i] * X[k][j];
        }
        const penalty = i === j && i > 0 ? this.ridgeLambda : 0;
        XtX[i][j] = sum + penalty;
      }
    }

    // X^T * Y (m x 1)
    const XtY_x: number[] = new Array(m).fill(0);
    const XtY_y: number[] = new Array(m).fill(0);
    for (let i = 0; i < m; i++) {
      let sumX = 0;
      let sumY = 0;
      for (let k = 0; k < n; k++) {
        sumX += X[k][i] * Y_x[k];
        sumY += X[k][i] * Y_y[k];
      }
      XtY_x[i] = sumX;
      XtY_y[i] = sumY;
    }

    // Gauss-Jordan eliminasyonu ile tersini al ve ağırlıkları bul
    this.weightsX = this.solveLinearSystem(XtX, XtY_x);
    this.weightsY = this.solveLinearSystem(XtX, XtY_y);
    this.isTrained = true;

    // Doğruluk (Accuracy) Değerlendirmesi
    const screenW = typeof window !== 'undefined' ? window.innerWidth : 1920;
    const screenH = typeof window !== 'undefined' ? window.innerHeight : 1080;
    let totalErrorPx = 0;
    for (const sample of samples) {
      const pred = this.predict(sample.features, screenW, screenH);
      const err = Math.hypot(pred.xPx - sample.target.xPx, pred.yPx - sample.target.yPx);
      totalErrorPx += err;
    }

    const avgErrorPx = totalErrorPx / samples.length;
    // Ortalama 100px hata %85 doğruluk skoru kabul edilir
    const score = Math.max(0, Math.min(100, Math.round(100 - (avgErrorPx / 12))));

    let quality: 'iyi' | 'orta' | 'yetersiz' = 'yetersiz';
    if (score >= 80) {
      quality = 'iyi';
    } else if (score >= 65) {
      quality = 'orta';
    }

    return { accuracy: score, quality };
  }

  public predict(features: number[], screenWidth: number, screenHeight: number): { xPx: number; yPx: number; xNorm: number; yNorm: number } {
    if (!this.isTrained || this.weightsX.length === 0) {
      return {
        xPx: screenWidth / 2,
        yPx: screenHeight / 2,
        xNorm: 0.5,
        yNorm: 0.5
      };
    }

    let normX = 0;
    let normY = 0;
    for (let i = 0; i < features.length; i++) {
      const scaledVal =
        i === 0
          ? 1.0
          : (features[i] - (this.featureMeans[i] || 0)) / (this.featureStds[i] || 1.0);
      normX += (this.weightsX[i] || 0) * scaledVal;
      normY += (this.weightsY[i] || 0) * scaledVal;
    }

    // Ekran sınırlarına klampleme (0..1)
    const clampedNormX = Math.max(0, Math.min(1, normX));
    const clampedNormY = Math.max(0, Math.min(1, normY));

    return {
      xPx: Math.round(clampedNormX * screenWidth),
      yPx: Math.round(clampedNormY * screenHeight),
      xNorm: Number(clampedNormX.toFixed(4)),
      yNorm: Number(clampedNormY.toFixed(4))
    };
  }

  private solveLinearSystem(A: number[][], b: number[]): number[] {
    const n = A.length;
    const M: number[][] = A.map((row, i) => [...row, b[i]]);

    for (let i = 0; i < n; i++) {
      let maxEl = Math.abs(M[i][i]);
      let maxRow = i;
      for (let k = i + 1; k < n; k++) {
        if (Math.abs(M[k][i]) > maxEl) {
          maxEl = Math.abs(M[k][i]);
          maxRow = k;
        }
      }

      for (let k = i; k < n + 1; k++) {
        const tmp = M[maxRow][k];
        M[maxRow][k] = M[i][k];
        M[i][k] = tmp;
      }

      const diag = M[i][i] || 1e-7;
      for (let k = i; k < n + 1; k++) {
        M[i][k] /= diag;
      }

      for (let k = 0; k < n; k++) {
        if (k !== i) {
          const factor = M[k][i];
          for (let j = i; j < n + 1; j++) {
            M[k][j] -= factor * M[i][j];
          }
        }
      }
    }

    return M.map(row => row[n]);
  }
}
