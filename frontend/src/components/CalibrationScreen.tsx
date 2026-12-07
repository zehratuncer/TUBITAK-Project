import React, { useEffect, useRef, useState } from 'react';
import { Target, CheckCircle2, AlertOctagon, RotateCcw, ArrowRight } from 'lucide-react';
import { EyeTrackingEngine } from '../services/eyeTrackingEngine';
import { CalibrationModel } from '../services/calibrationModel';
import type { CalibrationSample, CalibrationTarget } from '../types/eyetracking';

interface CalibrationScreenProps {
  engine: EyeTrackingEngine;
  videoStream: MediaStream;
  onCalibrationComplete: (score: number, quality: string) => void;
}

export const CalibrationScreen: React.FC<CalibrationScreenProps> = ({
  engine,
  videoStream,
  onCalibrationComplete,
}) => {
  const hiddenVideoRef = useRef<HTMLVideoElement>(null);
  const [targets, setTargets] = useState<CalibrationTarget[]>([]);
  const [currentTargetIndex, setCurrentTargetIndex] = useState(0);
  const [progress, setProgress] = useState(0); // 0 - 100
  const [isWaitingForSamples, setIsWaitingForSamples] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [result, setResult] = useState<{ accuracy: number; quality: 'iyi' | 'orta' | 'yetersiz' } | null>(null);

  const samplesCollectedRef = useRef<CalibrationSample[]>([]);
  const isCollectingRef = useRef(false);

  // Video elementini stream ile bağla
  useEffect(() => {
    if (hiddenVideoRef.current && videoStream) {
      hiddenVideoRef.current.srcObject = videoStream;
      hiddenVideoRef.current.play().catch(() => {});
    }
  }, [videoStream]);

  // Ekran çözünürlüğüne göre 9 noktayı üret
  useEffect(() => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const pts = CalibrationModel.generateNinePoints(width, height);
    setTargets(pts);
  }, []);

  // Nokta döngüsü (her noktada en az 1.5 sn VE yeterli geçerli örnek toplanana kadar bekler)
  useEffect(() => {
    if (targets.length === 0 || isFinished) return;

    const targetDurationMs = 1500; // Her noktada minimum 1.5 sn bekleme
    const minValidSamplesPerPoint = 10; // Her noktada minimum geçerli örnek sayısı
    const maxWaitMs = 5000; // Yüz geçici kaybolsa bile sonsuz takılmayı önleyen üst sınır
    const startTime = performance.now();
    let validSamplesForThisPoint = 0;
    isCollectingRef.current = true;
    setIsWaitingForSamples(false);

    const interval = setInterval(() => {
      const elapsed = performance.now() - startTime;

      // Veri topla (özellik vektörü çıkar)
      if (hiddenVideoRef.current && hiddenVideoRef.current.readyState >= 2) {
        const feat = engine.processVideoFrame(hiddenVideoRef.current, performance.now());
        if (feat.faceDetected && !feat.multipleFaces) {
          samplesCollectedRef.current.push({
            target: targets[currentTargetIndex],
            features: feat.featuresVector,
          });
          validSamplesForThisPoint += 1;
        }
      }

      const timePct = Math.min(1, elapsed / targetDurationMs);
      const samplePct = Math.min(1, validSamplesForThisPoint / minValidSamplesPerPoint);
      setProgress(Math.round(Math.min(timePct, samplePct) * 100));

      const hasEnoughSamples = validSamplesForThisPoint >= minValidSamplesPerPoint;
      const shouldWait = elapsed >= targetDurationMs && !hasEnoughSamples && elapsed < maxWaitMs;
      setIsWaitingForSamples(shouldWait);

      if ((elapsed >= targetDurationMs && hasEnoughSamples) || elapsed >= maxWaitMs) {
        clearInterval(interval);
        setIsWaitingForSamples(false);
        if (currentTargetIndex + 1 < targets.length) {
          setCurrentTargetIndex((prev) => prev + 1);
          setProgress(0);
        } else {
          // Tüm 9 nokta tamamlandı, modeli eğit
          isCollectingRef.current = false;
          trainAndEvaluate();
        }
      }
    }, 50);

    return () => clearInterval(interval);
  }, [currentTargetIndex, targets, isFinished, engine]);

  const trainAndEvaluate = () => {
    const model = engine.getModel();
    const trainRes = model.train(samplesCollectedRef.current);
    setResult(trainRes);
    setIsFinished(true);
  };

  const handleRetry = () => {
    samplesCollectedRef.current = [];
    setCurrentTargetIndex(0);
    setProgress(0);
    setIsFinished(false);
    setResult(null);
  };

  const currentTarget = targets[currentTargetIndex];

  return (
    <div className="fixed inset-0 bg-slate-950 select-none overflow-hidden flex flex-col justify-between p-6 z-50">
      {/* Arka planda çalışan gizli video */}
      <video ref={hiddenVideoRef} className="hidden" muted playsInline />

      {/* Üst Bilgi Barı */}
      <div className="flex justify-between items-center text-slate-400 text-sm max-w-4xl mx-auto w-full">
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-indigo-400" />
          <span className="font-medium text-slate-200">
            Kişiselleştirilmiş Bakış Kalibrasyonu (9 Nokta)
          </span>
        </div>
        {!isFinished && (
          <div className="flex items-center gap-3">
            {isWaitingForSamples && (
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs">
                Yeterli göz örneği bekleniyor — lütfen hedef noktaya bakın
              </span>
            )}
            <div className="font-mono text-indigo-300">
              Nokta {currentTargetIndex + 1} / {targets.length}
            </div>
          </div>
        )}
      </div>

      {/* Kalibrasyon Alanı */}
      {!isFinished && currentTarget && (
        <div
          className="absolute transform -translate-x-1/2 -translate-y-1/2 transition-all duration-300 pointer-events-none"
          style={{ left: `${currentTarget.xPx}px`, top: `${currentTarget.yPx}px` }}
        >
          <div className="relative flex items-center justify-center">
            {/* Dış Animasyonlu Halka */}
            <div
              className="absolute w-16 h-16 rounded-full border-2 border-indigo-400 opacity-60 animate-ping"
              style={{ animationDuration: '1.2s' }}
            />
            {/* İlerleme Dairesi */}
            <div className="w-12 h-12 rounded-full border-2 border-indigo-500/40 flex items-center justify-center bg-slate-900/90 shadow-lg shadow-indigo-500/20">
              {/* Merkez Kırmızı/Mavi Hedef Nokta */}
              <div
                className="rounded-full bg-rose-500 transition-all duration-75"
                style={{
                  width: `${Math.max(6, 18 - (progress / 100) * 12)}px`,
                  height: `${Math.max(6, 18 - (progress / 100) * 12)}px`,
                }}
              />
            </div>
          </div>
          <div className="text-[10px] text-center text-slate-400 font-mono mt-2">
            Buraya Odaklanın ({progress}%)
          </div>
        </div>
      )}

      {/* Sonuç Özeti ve İlerleme Onayı */}
      {isFinished && result && (
        <div className="m-auto max-w-md w-full bg-slate-900/95 border border-slate-700 p-8 rounded-2xl shadow-2xl text-center space-y-6">
          <div className="inline-flex p-4 rounded-full bg-indigo-500/10 text-indigo-400">
            {result.quality === 'yetersiz' ? (
              <AlertOctagon className="w-12 h-12 text-rose-400" />
            ) : (
              <CheckCircle2 className="w-12 h-12 text-emerald-400" />
            )}
          </div>

          <div>
            <h3 className="text-2xl font-bold text-white mb-2">Kalibrasyon Tamamlandı</h3>
            <p className="text-sm text-slate-400">
              Doğruluk Skoru:{' '}
              <span className="font-semibold text-white">%{result.accuracy.toFixed(1)}</span> (Kalite:{' '}
              <span
                className={`font-semibold uppercase ${
                  result.quality === 'iyi'
                    ? 'text-emerald-400'
                    : result.quality === 'orta'
                    ? 'text-amber-400'
                    : 'text-rose-400'
                }`}
              >
                {result.quality}
              </span>
              )
            </p>
          </div>

          {result.quality === 'yetersiz' ? (
            <div className="text-xs text-rose-300 bg-rose-500/10 p-3 rounded-lg border border-rose-500/20 text-left">
              Kalibrasyon doğruluğu %60 eşiğinin altında kaldı. Yüz hareketini en aza indirerek ve ekrana dik
              bakarak kalibrasyonu tekrarlamanız önerilir.
            </div>
          ) : (
            <div className="text-xs text-emerald-300 bg-emerald-500/10 p-3 rounded-lg border border-emerald-500/20 text-left">
              Kalibrasyon başarılı! Deney boyunca ekrana doğal bir mesafeden bakmaya devam edebilirsiniz.
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={handleRetry}
              className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-medium flex items-center justify-center gap-2 border border-slate-600 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Tekrar Dene</span>
            </button>
            <button
              onClick={() => onCalibrationComplete(result.accuracy, result.quality)}
              className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-medium flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 cursor-pointer"
            >
              <span>Devam Et</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Alt Bilgi */}
      <div className="text-center text-xs text-slate-500">
        Lütfen başınızı sabit tutarak gözlerinizle ekrandaki hareketli hedefi takip edin.
      </div>
    </div>
  );
};
