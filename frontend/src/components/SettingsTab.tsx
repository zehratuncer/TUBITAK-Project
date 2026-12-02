import React, { useEffect, useState } from 'react';
import { Sliders, Save, CheckCircle2 } from 'lucide-react';
import { apiService } from '../services/apiService';

interface SettingsTabProps {
  token: string;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({ token }) => {
  const [consentText, setConsentText] = useState('');
  const [researcherContact, setResearcherContact] = useState('');
  const [minCalibrationScore, setMinCalibrationScore] = useState(80);
  const [minValidSampleRatio, setMinValidSampleRatio] = useState(70);
  const [allowMobileDevices, setAllowMobileDevices] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    apiService
      .getAdminSettings(token)
      .then((s) => {
        setConsentText(s.consent_text);
        setResearcherContact(s.researcher_contact);
        setMinCalibrationScore(s.min_calibration_score);
        setMinValidSampleRatio(Math.round(s.min_valid_sample_ratio * 100));
        setAllowMobileDevices(s.allow_mobile_devices);
      })
      .catch(() => {});
  }, [token]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await apiService.updateAdminSettings(token, {
        consent_text: consentText,
        researcher_contact: researcherContact,
        min_calibration_score: Number(minCalibrationScore),
        min_valid_sample_ratio: Number(minValidSampleRatio) / 100,
        allow_mobile_devices: allowMobileDevices,
      });
      setMsg(res.message);
    } catch (err: any) {
      setMsg(`Hata: ${err?.message || 'Kaydedilemedi'}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="bg-slate-800/95 border border-slate-700 rounded-2xl p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Sliders className="w-5 h-5 text-indigo-400" />
            <span>Deney Protokolü, Onam & Veri Kalitesi Ayarları</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Katılımcı onam metnini, iletişim bilgisini, kalite eşiklerini ve mobil erişim politikasını buradan yönetebilirsiniz.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Kaydediliyor...' : 'Ayarları Kaydet'}</span>
        </button>
      </div>

      {msg && (
        <div className="p-3 bg-indigo-500/10 border border-indigo-500/30 text-indigo-200 rounded-xl text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      <div className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">Bilgilendirilmiş Onam Metni</label>
          <textarea
            rows={4}
            value={consentText}
            onChange={(e) => setConsentText(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-xs text-white leading-relaxed"
            required
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Araştırmacı İletişim Bilgisi</label>
            <input
              type="text"
              value={researcherContact}
              onChange={(e) => setResearcherContact(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Min. Kalibrasyon Eşiği (%)</label>
            <input
              type="number"
              min={50}
              max={100}
              value={minCalibrationScore}
              onChange={(e) => setMinCalibrationScore(Number(e.target.value))}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Min. Geçerli Örnek Oranı (%)</label>
            <input
              type="number"
              min={30}
              max={100}
              value={minValidSampleRatio}
              onChange={(e) => setMinValidSampleRatio(Number(e.target.value))}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-xs text-slate-300 bg-slate-900/70 border border-slate-700/70 p-3.5 rounded-xl cursor-pointer">
          <input
            type="checkbox"
            checked={allowMobileDevices}
            onChange={(e) => setAllowMobileDevices(e.target.checked)}
            className="accent-indigo-500 w-4 h-4"
          />
          <span>
            Mobil cihazlardan katılıma izin ver (işaretli değilse mobil katılımcılar masaüstü/laptop kullanmaları için engellenir; işaretliyse kalite uyarısı ile devam edebilirler)
          </span>
        </label>
      </div>
    </form>
  );
};
