import type { NormalizedLandmark, EyeFeatureExtractionResult } from '../types/eyetracking';

/**
 * MediaPipe Face Landmarker İndeksleri:
 * Sol Göz Çevresi: 362, 385, 387, 263, 373, 380
 * Sağ Göz Çevresi: 33, 160, 158, 133, 153, 144
 * Sol İris: 474, 475, 476, 477 (Merkez ~468)
 * Sağ İris: 469, 470, 471, 472 (Merkez ~473)
 */

function distance2D(p1: NormalizedLandmark, p2: NormalizedLandmark): number {
  return Math.hypot(p1.x - p2.x, p1.y - p2.y);
}

/**
 * Göz Açıklık Oranı (Eye Aspect Ratio - EAR)
 */
export function calculateEAR(eyeLandmarks: NormalizedLandmark[]): number {
  if (eyeLandmarks.length < 6) return 1.0;
  // p0: köşe, p3: diğer köşe, p1 & p5 dikey, p2 & p4 dikey
  const v1 = distance2D(eyeLandmarks[1], eyeLandmarks[5]);
  const v2 = distance2D(eyeLandmarks[2], eyeLandmarks[4]);
  const h = distance2D(eyeLandmarks[0], eyeLandmarks[3]);
  if (h === 0) return 0;
  return (v1 + v2) / (2.0 * h);
}

/**
 * 478 Yüz Landmark'ından Göz ve Bakış Özniteliklerini Çıkarır
 */
export function extractEyeFeatures(
  landmarks: NormalizedLandmark[][],
  _baselinePupilRatio: number = 0.28,
  lightingSufficient: boolean = true
): EyeFeatureExtractionResult {
  if (!landmarks || landmarks.length === 0) {
    return {
      faceDetected: false,
      multipleFaces: false,
      isCentered: false,
      lightingSufficient,
      leftEyeOpenProb: 0,
      rightEyeOpenProb: 0,
      blinkEvent: true,
      relativePupilIndex: null,
      leftIrisCenter: { x: 0.5, y: 0.5 },
      rightIrisCenter: { x: 0.5, y: 0.5 },
      headPose: { pitch: 0, yaw: 0, roll: 0 },
      featuresVector: []
    };
  }

  const multipleFaces = landmarks.length > 1;
  const face = landmarks[0];

  // Burun ucu (1), sol köşe (454), sağ köşe (234), üst (10), çene (152)
  const nose = face[1] || { x: 0.5, y: 0.5, z: 0 };
  const isCentered = nose.x >= 0.35 && nose.x <= 0.65 && nose.y >= 0.30 && nose.y <= 0.70;

  // Sol göz indeksleri
  const leftEyeIndices = [362, 385, 387, 263, 373, 380];
  const rightEyeIndices = [33, 160, 158, 133, 153, 144];

  const leftEyePts = leftEyeIndices.map(i => face[i] || { x: 0, y: 0, z: 0 });
  const rightEyePts = rightEyeIndices.map(i => face[i] || { x: 0, y: 0, z: 0 });

  const leftEAR = calculateEAR(leftEyePts);
  const rightEAR = calculateEAR(rightEyePts);

  // EAR Eşiği (Genellikle 0.20 altı kapalı kabul edilir)
  const leftOpen = Math.min(1.0, Math.max(0.0, (leftEAR - 0.15) / 0.18));
  const rightOpen = Math.min(1.0, Math.max(0.0, (rightEAR - 0.15) / 0.18));
  const isBlink = leftEAR < 0.19 || rightEAR < 0.19;

  // İris merkezleri (MediaPipe Refinement aktif olduğunda 468 sol, 473 sağ)
  const leftIris = face[468] || face[473] || leftEyePts[0];
  const rightIris = face[473] || face[468] || rightEyePts[0];

  // Göz köşelerine göre normalize edilmiş iris pozisyonu
  const leftEyeWidth = distance2D(leftEyePts[0], leftEyePts[3]) || 0.05;
  const rightEyeWidth = distance2D(rightEyePts[0], rightEyePts[3]) || 0.05;

  const leftIrisRelX = (leftIris.x - leftEyePts[0].x) / leftEyeWidth;
  const leftIrisRelY = (leftIris.y - leftEyePts[1].y) / (leftEyeWidth * 0.5);
  const rightIrisRelX = (rightIris.x - rightEyePts[0].x) / rightEyeWidth;
  const rightIrisRelY = (rightIris.y - rightEyePts[1].y) / (rightEyeWidth * 0.5);

  // Standart RGB webcam ve MediaPipe FaceLandmarker ile güvenilir pupil çapı ölçülemediği için
  // gözbebeği metriği göz açıklığı (EAR) ile karıştırılmadan devre dışı bırakılır (null).
  const relativePupilIndex: number | null = null;

  // Kafa poz tahminleri (Yaw, Pitch, Roll yaklaşımları)
  const leftCheek = face[454] || { x: 0.8, y: 0.5, z: 0 };
  const rightCheek = face[234] || { x: 0.2, y: 0.5, z: 0 };
  const yaw = (nose.x - (leftCheek.x + rightCheek.x) / 2) * 100;
  const pitch = (nose.y - (face[10]?.y || 0.2)) * 100;
  const roll = Math.atan2(rightEyePts[0].y - leftEyePts[3].y, rightEyePts[0].x - leftEyePts[3].x) * (180 / Math.PI);

  // Regresyon modeli için zengin özellik vektörü
  const featuresVector = [
    1.0, // bias terimi
    leftIrisRelX,
    leftIrisRelY,
    rightIrisRelX,
    rightIrisRelY,
    (leftIrisRelX + rightIrisRelX) / 2,
    (leftIrisRelY + rightIrisRelY) / 2,
    yaw,
    pitch,
    roll,
    leftIrisRelX * leftIrisRelX,
    leftIrisRelY * leftIrisRelY
  ];

  return {
    faceDetected: true,
    multipleFaces,
    isCentered,
    lightingSufficient,
    leftEyeOpenProb: Number(leftOpen.toFixed(2)),
    rightEyeOpenProb: Number(rightOpen.toFixed(2)),
    blinkEvent: isBlink,
    relativePupilIndex,
    leftIrisCenter: { x: leftIris.x, y: leftIris.y },
    rightIrisCenter: { x: rightIris.x, y: rightIris.y },
    headPose: {
      pitch: Number(pitch.toFixed(1)),
      yaw: Number(yaw.toFixed(1)),
      roll: Number(roll.toFixed(1))
    },
    featuresVector
  };
}
