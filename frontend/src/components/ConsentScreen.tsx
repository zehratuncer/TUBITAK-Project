import React, { useState } from 'react';
import { ShieldCheck, FileText, UserCheck, AlertCircle } from 'lucide-react';
import type { ParticipantResponse } from '../services/apiService';

interface ConsentProps {
  onComplete: (data: { participant: ParticipantResponse; consent: boolean }) => void;
  onRegister: (gender: string, ageGroup: string) => Promise<ParticipantResponse>;
  customConsentText?: string;
  allowMobileDevices?: boolean;
}

export const ConsentScreen: React.FC<ConsentProps> = ({
  onComplete,
  onRegister,
  customConsentText,
  allowMobileDevices = true,
}) => {
  const [consentGiven, setConsentGiven] = useState(false);
  const [gender, setGender] = useState('belirtmek_istemiyor');
  const [ageGroup, setAgeGroup] = useState('21-24');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isMobileDevice =
    typeof window !== 'undefined' &&
    (window.innerWidth < 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent));
  const isBlockedOnMobile = isMobileDevice && !allowMobileDevices;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBlockedOnMobile) {
      setError('Bu çalışma için mobil cihaz erişimi kapalıdır. Lütfen masaüstü veya dizüstü bilgisayar kullanınız.');
      return;
    }
    if (!consentGiven) {
      setError('Lütfen devam etmek için aydınlatılmış onam metnini onaylayınız.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const participant = await onRegister(gender, ageGroup);
      onComplete({ participant, consent: true });
    } catch (err: any) {
      setError(err?.message || 'Katılımcı kaydı oluşturulamadı. Lütfen tekrar deneyiniz.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl w-full mx-auto bg-slate-800/95 backdrop-blur border border-slate-700/80 rounded-2xl p-8 shadow-2xl space-y-6">
      <div className="flex items-center gap-3 border-b border-slate-700 pb-4">
        <div className="p-3 bg-indigo-500/10 text-indigo-400 rounded-xl">
          <ShieldCheck className="w-8 h-8" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Akademik Araştırma Bilgilendirilmiş Onam Formu</h1>
          <p className="text-slate-400 text-sm">
            Webcam Tabanlı Bakış ve Nöropazarlama Video Dikkat Analizi Araştırması
          </p>
        </div>
      </div>

      {isMobileDevice && (
        <div
          className={`p-4 rounded-xl border text-xs flex items-start gap-2.5 ${
            isBlockedOnMobile
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
          }`}
        >
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <div>
            <strong>Mobil Cihaz Uyarısı:</strong>{' '}
            {isBlockedOnMobile
              ? 'Araştırmacı ayarları gereği mobil cihazlardan katılım kapalıdır. Lütfen masaüstü veya dizüstü bilgisayar kullanınız.'
              : 'Mobil cihazlarda göz takibi ölçüm kalitesi daha düşük olabilir. En doğru sonuç için masaüstü veya dizüstü bilgisayar önerilir.'}
          </div>
        </div>
      )}

      <div className="space-y-4 text-sm text-slate-300 leading-relaxed bg-slate-900/60 p-5 rounded-xl border border-slate-800 max-h-64 overflow-y-auto">
        <div className="flex items-start gap-2 text-indigo-300 font-semibold mb-1">
          <FileText className="w-4 h-4 mt-0.5" />
          <span>Araştırmanın Amacı ve Veri Güvenliği Taahhüdü</span>
        </div>
        {customConsentText ? (
          <p className="whitespace-pre-line">{customConsentText}</p>
        ) : (
          <>
            <p>
              Bu araştırma, video reklam içeriklerinin izlenmesi sırasında kullanıcıların görsel dikkat dağılımlarını
              incelemeyi amaçlayan akademik bir çalışmadır.
            </p>
            <p className="text-emerald-400 font-medium">
              🔒 Gizlilik ve Biyometrik Veri Koruma İlkesi:
            </p>
            <p>
              Web kameranız yalnızca tarayıcınız içerisinde anlık olarak göz bebeklerinin ve yüz işaret noktalarının konumunu
              hesaplamak için kullanılır. <strong>Hiçbir koşulda ham video veya fotoğraf kaydı sunucuya gönderilmez veya diske kaydedilmez.</strong>
              Tüm yüz tespiti yerel olarak cihazınızda gerçekleştirilir; yalnızca anonim sayısal koordinatlar kaydedilir.
            </p>
            <p>
              Katılım tamamen gönüllülük esasına dayalıdır. İstediğiniz aşamada pencereyi kapatarak deneyi sonlandırabilirsiniz.
              Size tahsis edilecek anonim kod (örneğin <code>P-XXXXX</code>) ile dilediğiniz an verilerinizin tamamen silinmesini talep edebilirsiniz.
            </p>
          </>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Demografik Seçimler */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-900/40 p-4 rounded-xl border border-slate-700/50">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Cinsiyet Beyanı (Demografik Dağılım)
            </label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            >
              <option value="kadin">Kadın</option>
              <option value="erkek">Erkek</option>
              <option value="diger">Diğer</option>
              <option value="belirtmek_istemiyor">Belirtmek İstemiyorum</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Yaş Grubu
            </label>
            <select
              value={ageGroup}
              onChange={(e) => setAgeGroup(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            >
              <option value="18-24">18 - 24</option>
              <option value="25-34">25 - 34</option>
              <option value="35-45">35 - 45</option>
            </select>
          </div>
        </div>

        {/* Onay Kutusu */}
        <div className="flex items-start gap-3 p-4 bg-indigo-950/30 border border-indigo-800/40 rounded-xl">
          <input
            id="consent-checkbox"
            type="checkbox"
            checked={consentGiven}
            onChange={(e) => setConsentGiven(e.target.checked)}
            className="mt-1 h-5 w-5 rounded border-slate-600 bg-slate-800 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
          />
          <label htmlFor="consent-checkbox" className="text-sm text-slate-200 cursor-pointer leading-relaxed">
            Yukarıdaki bilgilendirilmiş onam formunu okudum, anladım. Kamera görüntümün yerel olarak işleneceğini,
            video kaydının alınmayacağını ve verilerimin anonim araştırma amaçlı kullanılmasını <strong>onaylıyorum</strong>.
          </label>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl text-sm">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={!consentGiven || loading}
          className={`w-full py-3.5 px-6 rounded-xl font-medium flex items-center justify-center gap-2 transition duration-200 ${
            consentGiven && !loading
              ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 cursor-pointer'
              : 'bg-slate-700 text-slate-400 cursor-not-allowed opacity-60'
          }`}
        >
          <UserCheck className="w-5 h-5" />
          <span>{loading ? 'Oturum Hazırlanıyor...' : 'Onam Ver ve Teknik Kontrole İlerle'}</span>
        </button>
      </form>
    </div>
  );
};
