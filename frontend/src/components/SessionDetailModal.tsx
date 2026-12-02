import React from 'react';
import { X, Monitor, Activity, AlertTriangle, History } from 'lucide-react';

interface SessionDetailModalProps {
  detail: any;
  onClose: () => void;
}

export const SessionDetailModal: React.FC<SessionDetailModalProps> = ({ detail, onClose }) => {
  if (!detail) return null;

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-slate-900 border border-slate-700 max-w-5xl w-full max-h-[90vh] overflow-y-auto rounded-2xl p-6 space-y-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <span className="font-mono text-indigo-400">{detail.participant_code}</span>
              <span>Oturum Detayı</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Cinsiyet: {detail.gender_declaration} • Yaş: {detail.age_group} • Kalibrasyon: %{detail.calibration_score ?? 0} ({detail.calibration_quality || '-'})
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Cihaz ve Ekran Bilgisi */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="bg-slate-800/70 border border-slate-700/60 p-3 rounded-xl flex items-center gap-2.5">
            <Monitor className="w-4 h-4 text-indigo-400 flex-shrink-0" />
            <div>
              <div className="text-slate-400">Ekran & Cihaz</div>
              <div className="text-white font-semibold">
                {detail.screen_width}x{detail.screen_height} ({detail.device_type || 'desktop'})
              </div>
            </div>
          </div>
          <div className="bg-slate-800/70 border border-slate-700/60 p-3 rounded-xl">
            <div className="text-slate-400">Durum / Kalite</div>
            <div className="text-white font-semibold mt-0.5">
              {detail.status} / {detail.quality_status}
            </div>
          </div>
          <div className="bg-slate-800/70 border border-slate-700/60 p-3 rounded-xl">
            <div className="text-slate-400">Deneme & Kalite Olayları</div>
            <div className="text-white font-semibold mt-0.5">
              {detail.trials?.length || 0} video • {detail.quality_events?.length || 0} olay
            </div>
          </div>
        </div>

        {/* Deneme (Trial) Tablosu */}
        <div className="space-y-2">
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-indigo-400" />
            <span>Video Denemeleri & Anket Yanıtları</span>
          </h4>
          <div className="overflow-x-auto border border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-800/80 text-slate-400 uppercase">
                <tr>
                  <th className="py-2.5 px-3">Sıra</th>
                  <th className="py-2.5 px-3">Video (Sektör)</th>
                  <th className="py-2.5 px-3">Geçerli Oran</th>
                  <th className="py-2.5 px-3">Fiksasyon</th>
                  <th className="py-2.5 px-3">Sakkad / Kırpma</th>
                  <th className="py-2.5 px-3">Anket (Dikkat / Beğeni)</th>
                  <th className="py-2.5 px-3">Durum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {(detail.trials || []).map((t: any) => (
                  <tr key={t.trial_id} className="hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-mono text-slate-400">#{t.presentation_order}</td>
                    <td className="py-2.5 px-3 text-white font-medium">
                      {t.video_title} <span className="text-slate-400">({t.sector})</span>
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      %{Math.round((t.valid_samples_ratio || 0) * 100)}
                    </td>
                    <td className="py-2.5 px-3">
                      {t.derived_features
                        ? `${t.derived_features.total_fixations_count} adet (~${t.derived_features.avg_fixation_duration_ms} ms)`
                        : '-'}
                    </td>
                    <td className="py-2.5 px-3">
                      {t.derived_features
                        ? `${t.derived_features.total_saccades_count} sakkad • ${t.derived_features.blink_count} kırpma`
                        : '-'}
                    </td>
                    <td className="py-2.5 px-3">
                      {t.survey_response
                        ? `Dikkat: ${t.survey_response.attention_rating}/5 (${t.survey_response.attention_category}) • Beğeni: ${t.survey_response.liking_rating}/5`
                        : 'Yanıt yok'}
                    </td>
                    <td className="py-2.5 px-3">
                      {t.is_valid ? (
                        <span className="text-emerald-400 font-semibold">Geçerli</span>
                      ) : (
                        <span className="text-rose-400 font-semibold" title={t.exclusion_reason || ''}>
                          Düşük Kalite
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Kalite Olayları */}
        {detail.quality_events && detail.quality_events.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-bold text-amber-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              <span>Kalite Olayları ({detail.quality_events.length})</span>
            </h4>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {detail.quality_events.map((qe: any) => (
                <div key={qe.id} className="bg-amber-500/10 border border-amber-500/20 px-3 py-2 rounded-lg text-xs text-amber-200 flex justify-between">
                  <span className="font-mono">{qe.event_type}</span>
                  <span>{qe.details}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Kalite Durumu Değişiklik Geçmişi (Audit Log) */}
        <div className="space-y-2">
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-400" />
            <span>Kalite Durumu Değişiklik Geçmişi ({detail.audit_logs?.length || 0})</span>
          </h4>
          {detail.audit_logs && detail.audit_logs.length > 0 ? (
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {detail.audit_logs.map((log: any) => (
                <div key={log.id} className="bg-slate-800/70 border border-slate-700/60 px-3 py-2 rounded-lg text-xs flex flex-wrap justify-between gap-2">
                  <span className="text-slate-200">
                    <strong>{log.admin_username}</strong>: <span className="text-slate-400">{log.old_status}</span> → <span className="text-indigo-300 font-semibold">{log.new_status}</span>
                    {log.notes ? ` (${log.notes})` : ''}
                  </span>
                  <span className="text-slate-400 font-mono">
                    {new Date(log.changed_at).toLocaleString('tr-TR')}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">Henüz manuel kalite değişikliği yapılmamış.</p>
          )}
        </div>
      </div>
    </div>
  );
};
