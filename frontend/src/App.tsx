import { Activity, ShieldCheck, Eye } from 'lucide-react'

function App() {
  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col items-center justify-center p-6">
      <div className="max-w-xl w-full bg-slate-800 border border-slate-700 rounded-2xl p-8 shadow-xl text-center space-y-6">
        <div className="inline-flex p-4 bg-indigo-500/10 text-indigo-400 rounded-full mb-2">
          <Eye className="w-12 h-12" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Webcam Eye-Tracking Platformu
        </h1>
        <p className="text-slate-400 text-sm leading-relaxed">
          Nöropazarlama video dikkat araştırması için güvenli, akademik ve yerel eye-tracking sistemi.
        </p>

        <div className="grid grid-cols-2 gap-4 pt-4 text-left">
          <div className="bg-slate-700/50 p-4 rounded-xl border border-slate-600/50">
            <div className="flex items-center gap-2 text-indigo-400 font-semibold mb-1">
              <ShieldCheck className="w-5 h-5" />
              <span>Etik & Gizlilik</span>
            </div>
            <p className="text-xs text-slate-400">Ham video kaydedilmez, sadece anonim sayısal koordinatlar işlenir.</p>
          </div>

          <div className="bg-slate-700/50 p-4 rounded-xl border border-slate-600/50">
            <div className="flex items-center gap-2 text-emerald-400 font-semibold mb-1">
              <Activity className="w-5 h-5" />
              <span>Sistem Durumu</span>
            </div>
            <p className="text-xs text-slate-400">Faz 1 kurulumu aktif: Frontend + Tailwind + Backend iskeleti hazır.</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default App
