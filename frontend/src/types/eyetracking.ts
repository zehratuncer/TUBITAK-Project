/**
 * Eye-Tracking ve Yüz İşaret Noktaları Tipleri
 */

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
}

export interface EyeFeatureExtractionResult {
  faceDetected: boolean;
  multipleFaces: boolean;
  isCentered: boolean;
  lightingSufficient: boolean;
  leftEyeOpenProb: number;
  rightEyeOpenProb: number;
  blinkEvent: boolean;
  relativePupilIndex: number | null;
  leftIrisCenter: { x: number; y: number };
  rightIrisCenter: { x: number; y: number };
  headPose: {
    pitch: number;
    yaw: number;
    roll: number;
  };
  featuresVector: number[]; // Regresyon modeli girdisi
}

export interface CalibrationTarget {
  id: number;
  xNormalized: number;
  yNormalized: number;
  xPx: number;
  yPx: number;
}

export interface CalibrationSample {
  target: CalibrationTarget;
  features: number[];
}

export interface GazePrediction {
  xPx: number;
  yPx: number;
  xNormalized: number;
  yNormalized: number;
  confidence: number;
  relativePupilIndex: number | null;
  blinkEvent: boolean;
  leftEyeOpen: number;
  rightEyeOpen: number;
  timestamp: number;
}

export interface FixationData {
  startTimeMs: number;
  endTimeMs: number;
  durationMs: number;
  xPx: number;
  yPx: number;
  xNormalized: number;
  yNormalized: number;
  dispersion: number;
}

export interface SaccadeData {
  startTimeMs: number;
  endTimeMs: number;
  durationMs: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  distancePx: number;
  distanceNormalized: number;
  estimatedVelocity: number;
}
