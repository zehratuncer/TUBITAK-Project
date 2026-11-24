import React, { useState } from 'react';
import { HelpCircle, Send, Check } from 'lucide-react';
import type { SurveySubmitPayload, VideoTrialItem } from '../services/apiService';

interface SurveyScreenProps {
  currentTrial: VideoTrialItem;
  trialIndex: number;
  totalTrials: number;
  onSubmit: (payload: SurveySubmitPayload) => Promise<void>;
}

export const SurveyScreen: React.FC<SurveyScreenProps> = ({
  currentTrial,
  trialIndex,
  totalTrials,
  onSubmit,
}) => {
  const [attentionRating, setAttentionRating] = useState<number>(3);
  const [likingRating, setLikingRating] = useState<number>(3);
  const [familiarity, setFamiliarity] = useState<string>('hayir');
  const [technicalIssues, setTechnicalIssues] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSubmit({
        trial_id: currentTrial.trial_id,
        attention_rating: attentionRating,
        liking_rating: likingRating,
        familiarity,
        technical_issues: technicalIssues.trim() || undefined,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl w-full mx-auto bg-slate-800/95 backdrop-blur border border-slate-700/80 rounded-2xl p-8 shadow-2xl space-y-6">
      <div className="flex items-center justify-between border-b border-slate-700 pb-4">
        <div>
          <span className="text-xs font-mono text-indigo-400 uppercase tracking-wider">
            Mikro Değerlendirme Anketi ({trialIndex + 1} / {totalTrials})
          </span>
          <h2 className="text-xl font-bold text-white mt-1">{currentTrial.title}</h2>
        </div>
        <div className="p-3 bg-indigo-500/10 text-indigo-400 rounded-xl">
          <HelpCircle className="w-6 h-6" />
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Soru 1: Dikkat Derecelendirmesi (5'li Likert) */}
        <div className="bg-slate-900/40 p-4 rounded-xl border border-slate-700/50 space-y-3">
          <label className="block text-sm font-medium text-slate-200">
            1. Bu reklam videosu dikkatinizi ne derecede çekti?
          </label>
          <div className="flex justify-between items-center gap-2 pt-1">
            {[1, 2, 3, 4, 5].map((val) => (
              <button
                type="button"
                key={val}
                onClick={() => setAttentionRating(val)}
                className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition cursor-pointer flex flex-col items-center gap-1 ${
                  attentionRating === val
                    ? 'bg-indigo-600 text-white ring-2 ring-indigo-400'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                }`}
              >
                <span>{val}</span>
                <span className="text-[10px] font-normal opacity-80">
                  {val === 1 ? 'Çok Az' : val === 5 ? 'Çok Fazla' : ''}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Soru 2: Beğeni Derecelendirmesi (5'li Likert) */}
        <div className="bg-slate-900/40 p-4 rounded-xl border border-slate-700/50 space-y-3">
          <label className="block text-sm font-medium text-slate-200">
            2. Reklam içeriğini genel olarak ne kadar beğendiniz?
          </label>
          <div className="flex justify-between items-center gap-2 pt-1">
            {[1, 2, 3, 4, 5].map((val) => (
              <button
                type="button"
                key={val}
                onClick={() => setLikingRating(val)}
                className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition cursor-pointer flex flex-col items-center gap-1 ${
                  likingRating === val
                    ? 'bg-indigo-600 text-white ring-2 ring-indigo-400'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                }`}
              >
                <span>{val}</span>
                <span className="text-[10px] font-normal opacity-80">
                  {val === 1 ? 'Beğenmedim' : val === 5 ? 'Çok Beğendim' : ''}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Soru 3: Reklam Aşinalığı */}
        <div className="bg-slate-900/40 p-4 rounded-xl border border-slate-700/50 space-y-3">
          <label className="block text-sm font-medium text-slate-200">
            3. Bu reklamı daha önce herhangi bir mecrada (TV, sosyal medya vb.) görmüş müydünüz?
          </label>
          <div className="grid grid-cols-3 gap-3">
            {[
              { id: 'evet', label: 'Evet' },
              { id: 'hayir', label: 'Hayır' },
              { id: 'emin_degilim', label: 'Emin Değilim' },
            ].map((opt) => (
              <button
                type="button"
                key={opt.id}
                onClick={() => setFamiliarity(opt.id)}
                className={`py-2 px-3 rounded-lg text-sm font-medium transition cursor-pointer flex items-center justify-center gap-1.5 ${
                  familiarity === opt.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                }`}
              >
                {familiarity === opt.id && <Check className="w-4 h-4" />}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Soru 4: Teknik Sorun Geri Bildirimi */}
        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-400">
            İzleme sırasında donma, ses veya görüntü aksaklığı yaşadınız mı? (Opsiyonel)
          </label>
          <input
            type="text"
            value={technicalIssues}
            onChange={(e) => setTechnicalIssues(e.target.value)}
            placeholder="Örn: 5. saniyede hafif takılma oldu veya Yok"
            className="w-full bg-slate-900/60 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 px-6 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-medium transition shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span>{loading ? 'Kaydediliyor...' : trialIndex + 1 === totalTrials ? 'Sonucu Tamamla' : 'Sonraki Reklama Geç'}</span>
        </button>
      </form>
    </div>
  );
};
