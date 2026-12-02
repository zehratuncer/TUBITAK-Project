import React from 'react';
import { Award, ShieldCheck, Mail, RotateCcw } from 'lucide-react';
import type { ParticipantResponse } from '../services/apiService';

interface CompletionProps {
  participant: ParticipantResponse | null;
  onRestart: () => void;
  researcherContact?: string;
}

export const CompletionScreen: React.FC<CompletionProps> = ({
  participant,
  onRestart,
  researcherContact,
}) => {
  return (
    <div className="max-w-2xl w-full mx-auto bg-slate-800/95 backdrop-blur border border-slate-700/80 rounded-2xl p-8 shadow-2xl space-y-6 text-center">
      <div className="w-16 h-16 bg-emerald-500/10 text-emerald-400 rounded-2xl mx-auto flex items-center justify-center">
        <Award className="w-8 h-8" />
      </div>

      <div>
        <h2 className="text-3xl font-bold text-white">Katılımınız İçin Teşekkür Ederiz!</h2>
        <p className="text-slate-400 text-sm mt-2">
          Görsel dikkat ve nöropazarlama araştırmamıza değerli katkılarınız kaydedildi.
        </p>
      </div>

      {/* Anonim Kod Kartı */}
      <div className="bg-slate-900/60 border border-slate-700/60 p-5 rounded-xl space-y-2">
        <div className="text-xs uppercase tracking-wider text-slate-400 font-medium">
          Anonim Katılımcı Kimlik Kodunuz
        </div>
        <div className="text-2xl font-mono font-bold text-indigo-400 tracking-wider">
          {participant?.participant_code || 'P-XXXXX'}
        </div>
        <p className="text-xs text-slate-400">
          Bu kod hiçbir kişisel bilginizle eşleştirilmez; tamamen anonimdir.
        </p>
      </div>

      {/* Etik Haklar ve GDPR/KVKK Bilgilendirmesi */}
      <div className="bg-slate-900/40 border border-slate-800 p-4 rounded-xl text-left space-y-3">
        <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider">
          <ShieldCheck className="w-4 h-4" />
          <span>Veri Haklarınız ve İletişim</span>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          Akademik etik kurallar ve veri koruma ilkeleri gereğince, dilediğiniz zaman yukarıdaki anonim
          katılımcı kodunuzu belirterek verilerinizin analiz havuzundan tamamen silinmesini talep edebilirsiniz.
        </p>
        <div className="flex items-center gap-2 text-xs text-indigo-300">
          <Mail className="w-4 h-4" />
          <span>
            Araştırmacı İletişim: <strong>{researcherContact || 'zehratuncer1635@gmail.com'}</strong>
          </span>
        </div>
      </div>

      <div className="pt-2">
        <button
          onClick={onRestart}
          className="inline-flex items-center gap-2 px-6 py-3 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-xl font-medium transition cursor-pointer text-sm"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Yeni Oturum Başlat</span>
        </button>
      </div>
    </div>
  );
};
