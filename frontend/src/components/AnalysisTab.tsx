import React, { useState } from 'react';
import { BarChart3, Play, FileText, Download, AlertTriangle } from 'lucide-react';
import { apiService } from '../services/apiService';

interface AnalysisTabProps {
  token: string;
}

export const AnalysisTab: React.FC<AnalysisTabProps> = ({ token }) => {
  const [includeGenderMl, setIncludeGenderMl] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleRunAnalysis = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await apiService.runAnalysis(token, includeGenderMl);
      setResult(res);
    } catch (err: any) {
      setError(err?.message || 'Analiz çalıştırılırken hata oluştu.');
    } finally {
      setRunning(false);
    }
  };

  const handleOpenHtmlReport = async () => {
    try {
      const html = await apiService.getAnalysisHtmlReport(token);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch (err: any) {
      setError(err?.message || 'HTML raporu açılamadı.');
    }
  };

  const handleDownloadCsv = async (type: string) => {
    try {
      const blob = await apiService.downloadAnalysisCsv(token, type);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `analysis_${type}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err?.message || 'Analiz CSV indirilemedi.');
    }
  };

  return (
    <div className="bg-slate-800/95 border border-slate-700 rounded-2xl p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-indigo-400" />
            <span>İstatistiksel Analiz & Makine Öğrenimi Pipeline</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Shapiro-Wilk, Levene, t-testi, ANOVA/MANOVA, Cohen&apos;s d ve GroupKFold Random Forest / SVM dikkat sınıflandırmasını çalıştırın.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-300 bg-slate-900 border border-slate-700 px-3 py-2 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={includeGenderMl}
              onChange={(e) => setIncludeGenderMl(e.target.checked)}
              className="accent-indigo-500"
            />
            <span>Deneysel: ML girdisine cinsiyet ekle</span>
          </label>

          <button
            type="button"
            onClick={handleRunAnalysis}
            disabled={running}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>{running ? 'Analiz Çalışıyor...' : 'Analizi Çalıştır'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-rose-500/10 border border-rose-500/30 text-rose-200 rounded-xl text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div
          className={`p-4 rounded-xl text-xs space-y-2 border ${
            result.status === 'tamamlandi'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
          }`}
        >
          <div className="font-bold text-sm">
            {result.status === 'tamamlandi'
              ? 'Analiz başarıyla tamamlandı!'
              : 'Analiz tamamlandı ancak geçerli veri eşiği altında kayıt kaldı'}
          </div>
          {result.message && <p className="leading-relaxed">{result.message}</p>}
          {result.status === 'filtrelendi_bos' && (
            <p className="text-[11px] text-amber-300/90">
              İpucu: Dışlama detaylarını görmek için aşağıdaki <strong>Raporu Aç</strong> butonuna tıklayabilir veya <strong>Deney Ayarları</strong> sekmesinden minimum kalibrasyon eşiğini güncelleyebilirsiniz.
            </p>
          )}
          {result.status === 'tamamlandi' &&
            Array.isArray(result.statistics?.survey_preferences?.by_sector) &&
            result.statistics.survey_preferences.by_sector.length > 0 && (
              <div className="bg-slate-900/80 border border-slate-700 rounded-xl p-3 space-y-2">
                <div className="text-xs font-bold text-white">
                  Sektör Bazlı Beğeni Anketi Özeti (Kadın vs Erkek, 1–5 Likert)
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead className="text-slate-400 border-b border-slate-700">
                      <tr>
                        <th className="py-1.5 pr-3">Sektör</th>
                        <th className="py-1.5 pr-3">Kadın Beğeni</th>
                        <th className="py-1.5 pr-3">Erkek Beğeni</th>
                        <th className="py-1.5 pr-3">Daha Çok Beğenen</th>
                        <th className="py-1.5">p Değeri</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-200">
                      {result.statistics.survey_preferences.by_sector.map((row: any) => (
                        <tr key={row.name}>
                          <td className="py-1.5 pr-3 font-semibold">{row.name}</td>
                          <td className="py-1.5 pr-3">
                            {row.mean_liking_kadin !== null ? `${row.mean_liking_kadin}/5 (n=${row.n_kadin})` : '-'}
                          </td>
                          <td className="py-1.5 pr-3">
                            {row.mean_liking_erkek !== null ? `${row.mean_liking_erkek}/5 (n=${row.n_erkek})` : '-'}
                          </td>
                          <td className="py-1.5 pr-3 font-bold text-indigo-300">{row.higher_liking_group}</td>
                          <td className="py-1.5 font-mono">{row.p_value !== null ? row.p_value : 'n<2'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          <pre className="bg-slate-950/70 p-3 rounded-lg overflow-x-auto text-[11px] text-slate-300 max-h-56">
            {JSON.stringify(result, null, 2)}
          </pre>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-900/60 border border-slate-700/60 p-4 rounded-xl flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white">Kapsamlı HTML Analiz Raporu</h3>
            <p className="text-xs text-slate-400 mt-1">Tüm tablolar, p-değerleri, Cohen&apos;s d ve ML değerlendirme özeti.</p>
          </div>
          <button
            type="button"
            onClick={handleOpenHtmlReport}
            className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer flex-shrink-0"
          >
            <FileText className="w-4 h-4" />
            <span>Raporu Aç</span>
          </button>
        </div>

        <div className="bg-slate-900/60 border border-slate-700/60 p-4 rounded-xl space-y-2">
          <h3 className="text-sm font-bold text-white">Analiz CSV Çıktıları</h3>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'descriptives', label: 'Tanımlayıcılar' },
              { id: 'ttests', label: 'Cinsiyet t-Testleri' },
              { id: 'assumptions', label: 'Normallik / Levene' },
              { id: 'survey_preferences', label: 'Beğeni / Sektör' },
              { id: 'ml_evaluation', label: 'ML Performans' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleDownloadCsv(item.id)}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-slate-700 rounded-lg text-xs flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
