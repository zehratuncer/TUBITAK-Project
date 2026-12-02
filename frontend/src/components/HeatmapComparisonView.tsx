import React, { useEffect, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';
import { apiService } from '../services/apiService';

interface HeatmapComparisonViewProps {
  video: any;
  femaleData: any | null;
  maleData: any | null;
}

function drawThermalCanvas(canvas: HTMLCanvasElement | null, points: { x: number; y: number }[]) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  if (!points || points.length === 0) return;

  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const offCtx = off.getContext('2d', { willReadFrequently: true });
  if (!offCtx) return;

  const unitAlpha = Math.max(0.03, Math.min(0.28, 12 / Math.max(points.length, 1)));
  points.forEach((pt) => {
    const px = Math.max(0, Math.min(1, pt.x)) * width;
    const py = Math.max(0, Math.min(1, pt.y)) * height;
    const grad = offCtx.createRadialGradient(px, py, 2, px, py, 36);
    grad.addColorStop(0, `rgba(0,0,0,${unitAlpha})`);
    grad.addColorStop(0.5, `rgba(0,0,0,${unitAlpha * 0.45})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    offCtx.fillStyle = grad;
    offCtx.beginPath();
    offCtx.arc(px, py, 36, 0, 2 * Math.PI);
    offCtx.fill();
  });

  const imgData = offCtx.getImageData(0, 0, width, height);
  const d = imgData.data;
  let maxA = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > maxA) maxA = d[i];
  if (maxA === 0) return;

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a === 0) continue;
    const t = Math.min(1, a / maxA);
    let r = 0, g = 0, b = 0;
    if (t < 0.25) {
      g = Math.round(180 * (t / 0.25));
      b = 255;
    } else if (t < 0.5) {
      const k = (t - 0.25) / 0.25;
      g = Math.round(180 + 75 * k);
      b = Math.round(255 * (1 - k));
    } else if (t < 0.75) {
      r = Math.round(255 * ((t - 0.5) / 0.25));
      g = 255;
    } else {
      r = 255;
      g = Math.round(255 * (1 - (t - 0.75) / 0.25));
    }
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
    d[i + 3] = Math.round(Math.min(200, 30 + t * 170));
  }
  ctx.putImageData(imgData, 0, 0);
}

export const HeatmapComparisonView: React.FC<HeatmapComparisonViewProps> = ({
  video,
  femaleData,
  maleData,
}) => {
  const femaleCanvasRef = useRef<HTMLCanvasElement>(null);
  const maleCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    drawThermalCanvas(femaleCanvasRef.current, femaleData?.points || []);
  }, [femaleData]);

  useEffect(() => {
    drawThermalCanvas(maleCanvasRef.current, maleData?.points || []);
  }, [maleData]);

  const panels = [
    { label: 'Kadın Katılımcılar', data: femaleData, ref: femaleCanvasRef, accent: 'text-pink-400' },
    { label: 'Erkek Katılımcılar', data: maleData, ref: maleCanvasRef, accent: 'text-sky-400' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {panels.map((panel) => {
        const count = panel.data?.participant_count ?? 0;
        const insufficient = panel.data?.insufficient_sample ?? count < 3;
        return (
          <div key={panel.label} className="bg-slate-900/70 border border-slate-700 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className={`text-sm font-bold ${panel.accent}`}>{panel.label}</h3>
              <span className="text-xs font-mono text-slate-300 bg-slate-800 px-2.5 py-1 rounded-lg">
                n = {count} katılımcı ({panel.data?.sample_count ?? 0} örnek)
              </span>
            </div>

            {insufficient && (
              <div className="px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>Yetersiz örneklem (n &lt; 3) — istatistiksel karşılaştırma yorumu yapılmamalıdır.</span>
              </div>
            )}

            <div className="relative bg-black rounded-xl overflow-hidden border border-slate-700 aspect-video">
              {video && (
                <video
                  src={apiService.getVideoUrl(video.filename)}
                  muted
                  playsInline
                  className="w-full h-full object-contain opacity-80"
                />
              )}
              <canvas
                ref={panel.ref}
                width={640}
                height={360}
                className="absolute inset-0 w-full h-full pointer-events-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className="bg-slate-800/70 p-2 rounded-lg">
                <div className="text-slate-400">Geçerli Oran</div>
                <div className="text-white font-bold">%{Math.round((panel.data?.valid_sample_ratio ?? 0) * 100)}</div>
              </div>
              <div className="bg-slate-800/70 p-2 rounded-lg">
                <div className="text-slate-400">Ort. Fiksasyon</div>
                <div className="text-white font-bold">{panel.data?.avg_fixation_duration_ms ?? 0} ms</div>
              </div>
              <div className="bg-slate-800/70 p-2 rounded-lg">
                <div className="text-slate-400">Fiksasyon / Kırpma</div>
                <div className="text-white font-bold">
                  {panel.data?.total_fixations_count ?? 0} / {panel.data?.total_blink_count ?? 0}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
