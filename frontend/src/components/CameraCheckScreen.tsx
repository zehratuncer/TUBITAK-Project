import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, XCircle, AlertTriangle, Play, RefreshCw } from 'lucide-react';
import { EyeTrackingEngine } from '../services/eyeTrackingEngine';
import type { EyeFeatureExtractionResult } from '../types/eyetracking';

interface CameraCheckProps {
  engine: EyeTrackingEngine;
  onReady: (stream: MediaStream) => void;
}

export const CameraCheckScreen: React.FC<CameraCheckProps> = ({ engine, onReady }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [engineReady, setEngineReady] = useState(false);

  // Doğrulama durumları
  const [singleFace, setSingleFace] = useState(false);
  const [isCentered, setIsCentered] = useState(false);
  const [lightingOk, setLightingOk] = useState(false);
  const [eyesDetected, setEyesDetected] = useState(false);

  // Animasyon döngüsü
  const animFrameRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;

    async function setupCamera() {
      try {
        setErrorMsg(null);
        await engine.initialize();
        if (active) setEngineReady(true);

        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            facingMode: 'user',
          },
          audio: false,
        });

        if (!active) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }

        setStream(mediaStream);
        setHasPermission(true);

        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          videoRef.current.play().catch(() => {});
        }
      } catch (err: any) {
        console.error('Kamera erişim hatası:', err);
        if (active) {
          setHasPermission(false);
          setErrorMsg(
            'Kameraya erişilemedi. Lütfen tarayıcı izinlerinizden kamera iznini onaylayın ve başka bir uygulamanın kamerayı kullanmadığından emin olun.'
          );
        }
      }
    }

    setupCamera();

    return () => {
      active = false;
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [engine]);

  // Canlı landmark denetleme döngüsü
  useEffect(() => {
    if (!hasPermission || !engineReady || !videoRef.current) return;

    let isRunning = true;

    const processLoop = () => {
      if (!isRunning) return;

      if (videoRef.current && videoRef.current.readyState >= 2) {
        const timestamp = performance.now();
        const features: EyeFeatureExtractionResult = engine.processVideoFrame(
          videoRef.current,
          timestamp
        );

        setSingleFace(features.faceDetected && !features.multipleFaces);
        setIsCentered(features.isCentered);
        setLightingOk(features.lightingSufficient);
        setEyesDetected(features.leftEyeOpenProb > 0.1 || features.rightEyeOpenProb > 0.1);
      }

      animFrameRef.current = requestAnimationFrame(processLoop);
    };

    animFrameRef.current = requestAnimationFrame(processLoop);

    return () => {
      isRunning = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [hasPermission, engineReady, engine]);

  const allPassed = singleFace && isCentered && lightingOk && eyesDetected;

  const handleProceed = () => {
    if (stream && allPassed) {
      onReady(stream);
    }
  };

  return (
    <div className="max-w-4xl w-full mx-auto bg-slate-800/95 backdrop-blur border border-slate-700/80 rounded-2xl p-8 shadow-2xl space-y-6">
      <div className="flex items-center gap-3 border-b border-slate-700 pb-4">
        <div className="p-3 bg-indigo-500/10 text-indigo-400 rounded-xl">
          <Camera className="w-8 h-8" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-white">Teknik Hazırlık ve Kamera Doğrulama</h2>
          <p className="text-slate-400 text-sm">
            Hassas bakış takibi için ortam ışığını, yüz konumunu ve kamera hizalamasını doğrulayın.
          </p>
        </div>
      </div>

      {errorMsg ? (
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl space-y-3">
          <div className="flex items-center gap-2 font-semibold">
            <XCircle className="w-5 h-5 text-rose-400" />
            <span>Kamera Bağlantı Sorunu</span>
          </div>
          <p className="text-sm">{errorMsg}</p>
          <button
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-sm font-medium transition cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Sayfayı Yenile ve Tekrar Dene</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Kamera Önizleme */}
          <div className="lg:col-span-7 relative bg-slate-950 rounded-2xl overflow-hidden border border-slate-700/80 aspect-video flex items-center justify-center">
            <video
              ref={videoRef}
              muted
              playsInline
              className="w-full h-full object-cover transform -scale-x-100"
            />
            {/* Merkezleme Kılavuz Çerçevesi */}
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div
                className={`w-52 h-64 border-2 rounded-3xl transition-colors duration-300 ${
                  isCentered && singleFace
                    ? 'border-emerald-500/80 bg-emerald-500/5'
                    : 'border-dashed border-amber-400/70 bg-amber-400/5'
                }`}
              />
            </div>
            {!engineReady && (
              <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center gap-2 text-indigo-400">
                <RefreshCw className="w-8 h-8 animate-spin" />
                <span className="text-sm font-medium text-slate-300">Yapay Zeka Modeli Yükleniyor...</span>
              </div>
            )}
          </div>

          {/* Kontrol Listesi */}
          <div className="lg:col-span-5 space-y-4">
            <h3 className="text-xs uppercase tracking-wider text-slate-400 font-semibold mb-2">
              Hazırlık Kontrol Listesi
            </h3>

            <div className="space-y-2.5">
              <CheckItem
                label="Tek Yüz Algılandı"
                detail="Kamera açısında yalnızca bir kişi olmalıdır."
                passed={singleFace}
              />
              <CheckItem
                label="Yüz Kılavuza Ortalandı"
                detail="Yüzünüzü ekrandaki oval çerçeveye hizalayın."
                passed={isCentered}
              />
              <CheckItem
                label="Yeterli ve Dengeli Işık"
                detail="Yüzünüzün çok karanlık veya aşırı parlamadığından emin olun."
                passed={lightingOk}
              />
              <CheckItem
                label="Gözler ve İrisler Açıkça Görülüyor"
                detail="Gözler doğrudan ekrana bakacak konumda olmalıdır."
                passed={eyesDetected}
              />
            </div>

            <div className="pt-4">
              <button
                onClick={handleProceed}
                disabled={!allPassed}
                className={`w-full py-3.5 px-6 rounded-xl font-medium flex items-center justify-center gap-2 transition duration-200 ${
                  allPassed
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 cursor-pointer'
                    : 'bg-slate-700 text-slate-400 cursor-not-allowed opacity-60'
                }`}
              >
                <Play className="w-5 h-5" />
                <span>{allPassed ? 'Kalibrasyona Başla' : 'Lütfen Tüm Kriterleri Sağlayın'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const CheckItem: React.FC<{ label: string; detail: string; passed: boolean }> = ({
  label,
  detail,
  passed,
}) => {
  return (
    <div
      className={`p-3 rounded-xl border transition-all duration-200 flex items-start gap-3 ${
        passed
          ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-200'
          : 'bg-slate-900/40 border-slate-700/60 text-slate-400'
      }`}
    >
      {passed ? (
        <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
      ) : (
        <AlertTriangle className="w-5 h-5 text-amber-400/70 flex-shrink-0 mt-0.5" />
      )}
      <div>
        <div className={`text-sm font-semibold ${passed ? 'text-emerald-300' : 'text-slate-300'}`}>
          {label}
        </div>
        <div className="text-xs text-slate-400">{detail}</div>
      </div>
    </div>
  );
};
