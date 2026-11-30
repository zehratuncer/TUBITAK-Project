import React, { useEffect, useRef, useState, useCallback } from 'react';
import { EyeTrackingEngine } from '../services/eyeTrackingEngine';
import { apiService, type VideoTrialItem, type GazeSampleItem } from '../services/apiService';
import { AlertTriangle, Maximize2 } from 'lucide-react';

interface VideoViewerProps {
  currentTrial: VideoTrialItem;
  trialIndex: number;
  totalTrials: number;
  engine: EyeTrackingEngine;
  videoStream: MediaStream;
  sessionId: string;
  onVideoEnded: () => void;
}

export const VideoViewerScreen: React.FC<VideoViewerProps> = ({
  currentTrial,
  trialIndex,
  totalTrials,
  engine,
  videoStream,
  sessionId,
  onVideoEnded,
}) => {
  const videoPlayerRef = useRef<HTMLVideoElement>(null);
  const hiddenCamRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [isPausedForQuality, setIsPausedForQuality] = useState(false);
  const [qualityReason, setQualityReason] = useState<string>('');
  const [hasStartedPlaying, setHasStartedPlaying] = useState(false);

  // Bakış bufferı (her 500ms'de bir backend'e batch gönderilir)
  const gazeBufferRef = useRef<GazeSampleItem[]>([]);
  const isTabVisibleRef = useRef<string>('visible');
  const animFrameRef = useRef<number | null>(null);

  // Stream'i gizli kamera video elementine bağla
  useEffect(() => {
    const camEl = hiddenCamRef.current;
    if (camEl && videoStream) {
      camEl.srcObject = videoStream;
      camEl.play().catch(() => {});
    }
    return () => {
      if (camEl) {
        camEl.pause();
        camEl.srcObject = null;
      }
    };
  }, [videoStream]);

  // Sekme değişikliği tespiti (visibilitychange)
  useEffect(() => {
    const handleVisibilityChange = () => {
      const state = document.visibilityState;
      isTabVisibleRef.current = state;
      if (state === 'hidden') {
        apiService.logQualityEvent(
          sessionId,
          currentTrial.trial_id,
          'tab_hidden',
          'Katılımcı tarayıcı sekmesini değiştirdi veya simge durumuna küçülttü.'
        );
        if (videoPlayerRef.current && !videoPlayerRef.current.paused) {
          videoPlayerRef.current.pause();
          setIsPausedForQuality(true);
          setQualityReason('Deney sekmesinden ayrıldınız. Lütfen odaklanarak devam edin.');
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [sessionId, currentTrial.trial_id]);

  // Buffer'ı backend'e boşaltma aralığı
  const flushGazeBuffer = useCallback(async () => {
    if (gazeBufferRef.current.length > 0) {
      const toSend = [...gazeBufferRef.current];
      gazeBufferRef.current = [];
      await apiService.sendGazeBatch(currentTrial.trial_id, toSend);
    }
  }, [currentTrial.trial_id]);

  useEffect(() => {
    const interval = setInterval(() => {
      flushGazeBuffer();
    }, 500);

    return () => {
      clearInterval(interval);
      flushGazeBuffer();
    };
  }, [flushGazeBuffer]);

  // Gerçek zamanlı Eye-Tracking Loop (Tarafsızlık ilkesi: Kullanıcıya bakış imleci GÖSTERİLMEZ)
  useEffect(() => {
    let isRunning = true;
    let consecutiveFaceLostFrames = 0;

    const loop = () => {
      if (!isRunning) return;

      if (
        hiddenCamRef.current &&
        hiddenCamRef.current.readyState >= 2 &&
        videoPlayerRef.current &&
        !videoPlayerRef.current.paused
      ) {
        const now = performance.now();
        const videoTimeMs = Math.round(videoPlayerRef.current.currentTime * 1000);

        const feat = engine.processVideoFrame(hiddenCamRef.current, now);

        if (!feat.faceDetected) {
          consecutiveFaceLostFrames++;
          if (consecutiveFaceLostFrames > 30 && !isPausedForQuality) {
            // ~1 sn boyunca yüz yoksa videoyu durdur ve kalite uyarısı ver
            apiService.logQualityEvent(
              sessionId,
              currentTrial.trial_id,
              'face_lost',
              'Kamera görüş alanında yüz tespit edilemedi.'
            );
            videoPlayerRef.current.pause();
            setIsPausedForQuality(true);
            setQualityReason('Kamera görüş alanında yüzünüz tespit edilemedi. Lütfen ekrana bakın.');
          }
        } else {
          consecutiveFaceLostFrames = 0;
        }

        const gaze = engine.predictGaze(
          feat,
          window.innerWidth,
          window.innerHeight,
          now
        );

        gazeBufferRef.current.push({
          timestamp_ms: Math.round(now),
          video_timestamp_ms: videoTimeMs,
          gaze_x_px: gaze.xPx,
          gaze_y_px: gaze.yPx,
          gaze_x_normalized: gaze.xNormalized,
          gaze_y_normalized: gaze.yNormalized,
          gaze_confidence: gaze.confidence,
          face_detected: feat.faceDetected,
          left_eye_open_prob: feat.leftEyeOpenProb,
          right_eye_open_prob: feat.rightEyeOpenProb,
          blink_event: feat.blinkEvent,
          relative_pupil_index: gaze.relativePupilIndex,
          tab_visibility_state: isTabVisibleRef.current,
        });
      }

      animFrameRef.current = requestAnimationFrame(loop);
    };

    animFrameRef.current = requestAnimationFrame(loop);

    return () => {
      isRunning = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [engine, sessionId, currentTrial.trial_id, isPausedForQuality]);

  const handleStartWatch = () => {
    if (containerRef.current?.requestFullscreen) {
      containerRef.current.requestFullscreen().catch(() => {});
    }
    setHasStartedPlaying(true);
    setIsPausedForQuality(false);
  };

  useEffect(() => {
    if (hasStartedPlaying && !isPausedForQuality && videoPlayerRef.current) {
      videoPlayerRef.current.play().catch(() => {});
    }
  }, [hasStartedPlaying, isPausedForQuality, currentTrial.filename]);

  const handleResumeAfterQualityPause = () => {
    setIsPausedForQuality(false);
    if (videoPlayerRef.current) {
      videoPlayerRef.current.play().catch(() => {});
    }
  };

  const handleEnded = async () => {
    await flushGazeBuffer();
    onVideoEnded();
  };

  const videoSrc = apiService.getVideoUrl(currentTrial.filename);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 bg-black flex flex-col items-center justify-center select-none overflow-hidden z-50 cursor-none"
    >
      <video ref={hiddenCamRef} className="hidden" muted playsInline />

      {!hasStartedPlaying ? (
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 p-8 rounded-2xl text-center space-y-6 cursor-default">
          <div className="w-14 h-14 bg-indigo-500/10 text-indigo-400 rounded-2xl mx-auto flex items-center justify-center">
            <Maximize2 className="w-7 h-7" />
          </div>
          <div>
            <span className="text-xs font-mono text-indigo-400 uppercase tracking-widest">
              Video {trialIndex + 1} / {totalTrials}
            </span>
            <h2 className="text-2xl font-bold text-white mt-1">{currentTrial.title}</h2>
            <p className="text-xs text-slate-400 mt-2">
              Sektör: {currentTrial.sector} • Süre: ~{currentTrial.duration_seconds} sn
            </p>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed bg-slate-800/60 p-3 rounded-lg border border-slate-700/50">
            En doğru ölçüm için lütfen videoyu tam ekranda, doğal bir şekilde izleyiniz.
          </p>
          <button
            onClick={handleStartWatch}
            className="w-full py-3.5 px-6 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-medium transition shadow-lg shadow-indigo-600/30 cursor-pointer"
          >
            Tam Ekranda Başlat
          </button>
        </div>
      ) : (
        <div className="relative w-full h-full flex items-center justify-center">
          {/* Kontrolsüz, sarmasız video player */}
          <video
            ref={videoPlayerRef}
            src={videoSrc}
            autoPlay
            onEnded={handleEnded}
            onError={() => {
              setIsPausedForQuality(true);
              setQualityReason('Reklam videosu yüklenemedi. Lütfen araştırmacıya haber verin; bu deneme devam ettirilemez.');
            }}
            playsInline
            className="w-full h-full object-contain pointer-events-none"
          />

          {/* Kalite/Odak Duraklatma Modalı */}
          {isPausedForQuality && (
            <div className="absolute inset-0 bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center cursor-default">
              <div className="max-w-md w-full bg-slate-900 border border-slate-700 p-6 rounded-2xl space-y-4">
                <AlertTriangle className="w-12 h-12 text-amber-400 mx-auto" />
                <h3 className="text-xl font-bold text-white">İzleme Geçici Olarak Duraklatıldı</h3>
                <p className="text-sm text-slate-300">{qualityReason}</p>
                <button
                  onClick={handleResumeAfterQualityPause}
                  className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-xl transition cursor-pointer"
                >
                  Kameraya Hizalanıp Devam Et
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
