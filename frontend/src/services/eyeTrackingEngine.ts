import { FilesetResolver, FaceLandmarker } from '@mediapipe/tasks-vision';
import { extractEyeFeatures } from './eyeFeatureExtractor';
import { CalibrationModel } from './calibrationModel';
import type { EyeFeatureExtractionResult, GazePrediction } from '../types/eyetracking';

export class EyeTrackingEngine {
  private faceLandmarker: FaceLandmarker | null = null;
  private calibrationModel: CalibrationModel = new CalibrationModel();
  private isInitialized: boolean = false;
  private baselinePupilRatio: number = 0.28;

  public async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
      );

      this.faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numFaces: 2, // Birden fazla yüz denetimi için 2 aranır
        minFaceDetectionConfidence: 0.5,
        minFacePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
        outputFaceBlendshapes: true,
      });

      this.isInitialized = true;
    } catch (err) {
      console.warn('GPU delegate veya online model başarısız oldu, CPU ile tekrar deneniyor...', err);
      // Fallback
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
      );
      this.faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numFaces: 2,
      });
      this.isInitialized = true;
    }
  }

  public getModel(): CalibrationModel {
    return this.calibrationModel;
  }

  public setBaselinePupilRatio(ratio: number): void {
    if (ratio > 0) this.baselinePupilRatio = ratio;
  }

  private lightingCanvas: HTMLCanvasElement | null = null;

  private measureLightingSufficient(videoElement: HTMLVideoElement): boolean {
    if (typeof document === 'undefined' || videoElement.videoWidth === 0 || videoElement.videoHeight === 0) {
      return true;
    }
    if (!this.lightingCanvas) {
      this.lightingCanvas = document.createElement('canvas');
      this.lightingCanvas.width = 32;
      this.lightingCanvas.height = 24;
    }
    const ctx = this.lightingCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return true;
    ctx.drawImage(videoElement, 0, 0, 32, 24);
    const data = ctx.getImageData(0, 0, 32, 24).data;
    let totalLuminance = 0;
    const pixelCount = data.length / 4;
    for (let i = 0; i < data.length; i += 4) {
      totalLuminance += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    const avgLuminance = totalLuminance / pixelCount;
    return avgLuminance >= 45;
  }

  /**
   * Video elementinden gerçek zamanlı yüz ve göz özniteliklerini çıkarır
   */
  public processVideoFrame(
    videoElement: HTMLVideoElement,
    timestampMs: number
  ): EyeFeatureExtractionResult {
    if (!this.faceLandmarker || !videoElement || videoElement.readyState < 2) {
      return extractEyeFeatures([], this.baselinePupilRatio, true);
    }

    try {
      const lightingSufficient = this.measureLightingSufficient(videoElement);
      const results = this.faceLandmarker.detectForVideo(videoElement, timestampMs);
      return extractEyeFeatures(results.faceLandmarks, this.baselinePupilRatio, lightingSufficient);
    } catch (err) {
      return extractEyeFeatures([], this.baselinePupilRatio, true);
    }
  }

  /**
   * Bakış Koordinatı Tahmini
   */
  public predictGaze(
    features: EyeFeatureExtractionResult,
    screenWidth: number,
    screenHeight: number,
    timestampMs: number
  ): GazePrediction {
    const coords = this.calibrationModel.predict(features.featuresVector, screenWidth, screenHeight);
    
    // Güven skoru hesaplama
    let confidence = 0.90;
    if (!features.faceDetected) confidence = 0.0;
    else if (features.multipleFaces) confidence = 0.3;
    else if (!features.isCentered) confidence = 0.6;
    else if (features.blinkEvent) confidence = 0.4;

    return {
      xPx: coords.xPx,
      yPx: coords.yPx,
      xNormalized: coords.xNorm,
      yNormalized: coords.yNorm,
      confidence,
      relativePupilIndex: features.relativePupilIndex,
      blinkEvent: features.blinkEvent,
      leftEyeOpen: features.leftEyeOpenProb,
      rightEyeOpen: features.rightEyeOpenProb,
      timestamp: timestampMs,
    };
  }
}

export const eyeTrackingEngine = new EyeTrackingEngine();
