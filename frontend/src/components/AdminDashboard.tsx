import React, { useEffect, useState, useRef } from 'react';
import {
  LayoutDashboard,
  Users,
  Video,
  Download,
  Flame,
  KeyRound,
  LogOut,
  Trash2,
  CheckCircle,
  AlertTriangle,
  Plus,
  RefreshCw,
  Eye,
  BarChart3,
  Sliders,
  Columns2,
  Power,
} from 'lucide-react';
import { apiService } from '../services/apiService';
import { SessionDetailModal } from './SessionDetailModal';
import { AnalysisTab } from './AnalysisTab';
import { SettingsTab } from './SettingsTab';
import { HeatmapComparisonView } from './HeatmapComparisonView';

interface AdminDashboardProps {
  onBackToExperiment: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onBackToExperiment }) => {
  const [token, setToken] = useState<string | null>(localStorage.getItem('admin_token'));
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [mustChangePw, setMustChangePw] = useState<boolean>(false);

  // Şifre değiştirme alanları
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwMsg, setPwMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Tab yönetimi
  const [currentTab, setCurrentTab] = useState<'sessions' | 'videos' | 'heatmap' | 'analysis' | 'export' | 'settings' | 'security'>('sessions');

  // Oturumlar
  const [sessions, setSessions] = useState<any[]>([]);
  const [filterGender, setFilterGender] = useState<string>('');
  const [filterQuality, setFilterQuality] = useState<string>('');
  const [filterDateFrom, setFilterDateFrom] = useState<string>('');
  const [filterDateTo, setFilterDateTo] = useState<string>('');
  const [filterVideoId, setFilterVideoId] = useState<string>('');
  const [filterSector, setFilterSector] = useState<string>('');
  const [selectedSessionDetail, setSelectedSessionDetail] = useState<any | null>(null);
  const [loadingSessions, setLoadingSessions] = useState<boolean>(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  // Videolar
  const [videos, setVideos] = useState<any[]>([]);
  const [availableVideoFiles, setAvailableVideoFiles] = useState<{ filename: string; size_bytes: number; duration_seconds: number }[]>([]);
  const [newVidTitle, setNewVidTitle] = useState('');
  const [newVidSector, setNewVidSector] = useState('Otomotiv');
  const [newVidFilename, setNewVidFilename] = useState('');
  const [newVidDuration, setNewVidDuration] = useState(20);
  const [showAddVidModal, setShowAddVidModal] = useState(false);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [isSyncingVideos, setIsSyncingVideos] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  // Isı Haritası
  const [selectedHeatmapVid, setSelectedHeatmapVid] = useState<string>('');
  const [heatmapGender, setHeatmapGender] = useState<string>('all');
  const [heatmapDateFrom, setHeatmapDateFrom] = useState<string>('');
  const [heatmapDateTo, setHeatmapDateTo] = useState<string>('');
  const [heatmapCompareMode, setHeatmapCompareMode] = useState<boolean>(false);
  const [femaleHeatmapData, setFemaleHeatmapData] = useState<any | null>(null);
  const [maleHeatmapData, setMaleHeatmapData] = useState<any | null>(null);
  const [heatmapData, setHeatmapData] = useState<any | null>(null);
  const [heatmapMode, setHeatmapMode] = useState<'all' | 'sync'>('sync');
  const [heatmapVideoTimeMs, setHeatmapVideoTimeMs] = useState<number>(0);
  const [loadingHeatmap, setLoadingHeatmap] = useState<boolean>(false);
  const [heatmapError, setHeatmapError] = useState<string | null>(null);
  const [heatmapReloadKey, setHeatmapReloadKey] = useState<number>(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heatmapVideoRef = useRef<HTMLVideoElement>(null);

  // Login handler
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoginError(null);
      const res = await apiService.adminLogin(username, password);
      localStorage.setItem('admin_token', res.access_token);
      setToken(res.access_token);
      setMustChangePw(res.must_change_password);
      if (res.must_change_password) {
        setCurrentTab('security');
      }
    } catch (err: any) {
      setLoginError(err?.message || 'Giriş başarısız.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    setToken(null);
    setSessions([]);
    setVideos([]);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    try {
      setPwMsg(null);
      await apiService.adminChangePassword(token, oldPw, newPw);
      setPwMsg({ type: 'ok', text: 'Şifreniz başarıyla güncellendi!' });
      setMustChangePw(false);
      setOldPw('');
      setNewPw('');
    } catch (err: any) {
      setPwMsg({ type: 'err', text: err?.message || 'Şifre güncellenemedi.' });
    }
  };

  const handleAuthOrApiError = (err: any, fallbackMsg: string) => {
    const msg = err?.message || fallbackMsg;
    if (msg.includes('yetkilendirme jetonu') || msg.includes('Yetkisiz')) {
      handleLogout();
      setLoginError('Oturum süresi doldu veya backend yeniden başlatıldı. Lütfen tekrar giriş yapın.');
    } else {
      setDashboardError(msg);
    }
  };

  // Oturumları yükle
  const loadSessions = async () => {
    if (!token) return;
    try {
      setLoadingSessions(true);
      setDashboardError(null);
      const data = await apiService.getAdminSessions(token, {
        gender: filterGender || undefined,
        quality: filterQuality || undefined,
        date_from: filterDateFrom || undefined,
        date_to: filterDateTo || undefined,
        video_id: filterVideoId || undefined,
        sector: filterSector || undefined,
      });
      setSessions(data);
    } catch (err) {
      console.error(err);
      handleAuthOrApiError(err, 'Oturum verileri yüklenemedi. Backend servisinin çalıştığından emin olun.');
    } finally {
      setLoadingSessions(false);
    }
  };

  // Videoları yükle
  const loadVideos = async () => {
    if (!token) return;
    try {
      const data = await apiService.getAdminVideos(token);
      setVideos(data);
      if (data.length > 0 && !selectedHeatmapVid) {
        setSelectedHeatmapVid(data[0].id);
      }
    } catch (err) {
      console.error(err);
      handleAuthOrApiError(err, 'Video listesi yüklenemedi.');
    }
  };

  const loadAvailableVideoFiles = async () => {
    if (!token) return;
    try {
      setAvailableVideoFiles(await apiService.getAvailableVideoFiles(token));
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (token) {
      loadSessions();
      loadVideos();
      loadAvailableVideoFiles();
    }
  }, [token, filterGender, filterQuality, filterDateFrom, filterDateTo, filterVideoId, filterSector]);

  // Seçili video yoksa veya silindiyse ilk videoyu otomatik seç
  useEffect(() => {
    if (videos.length > 0 && !videos.some((v) => v.id === selectedHeatmapVid)) {
      setSelectedHeatmapVid(videos[0].id);
    }
  }, [videos, selectedHeatmapVid]);

  // Isı Haritası Verisini Yükleme
  useEffect(() => {
    if (!token || !selectedHeatmapVid || currentTab !== 'heatmap') return;

    let active = true;
    async function fetchHeatmap() {
      setLoadingHeatmap(true);
      setHeatmapError(null);
      try {
        if (heatmapCompareMode) {
          const [fRes, mRes] = await Promise.all([
            apiService.getHeatmapData(token!, selectedHeatmapVid, 'kadin', heatmapDateFrom || undefined, heatmapDateTo || undefined),
            apiService.getHeatmapData(token!, selectedHeatmapVid, 'erkek', heatmapDateFrom || undefined, heatmapDateTo || undefined),
          ]);
          if (active) {
            setFemaleHeatmapData(fRes);
            setMaleHeatmapData(mRes);
          }
        } else {
          const res = await apiService.getHeatmapData(
            token!,
            selectedHeatmapVid,
            heatmapGender,
            heatmapDateFrom || undefined,
            heatmapDateTo || undefined
          );
          if (active) {
            setHeatmapData(res);
          }
        }
      } catch (err: any) {
        if (active) {
          const msg = err?.message || 'Isı haritası verisi yüklenemedi.';
          if (msg.includes('yetkilendirme jetonu')) {
            handleLogout();
            setLoginError('Oturum süresi doldu. Lütfen tekrar giriş yapın.');
          } else {
            setHeatmapError(msg);
          }
        }
      } finally {
        if (active) setLoadingHeatmap(false);
      }
    }

    fetchHeatmap();
    return () => {
      active = false;
    };
  }, [token, selectedHeatmapVid, heatmapGender, heatmapDateFrom, heatmapDateTo, heatmapCompareMode, currentTab, heatmapReloadKey]);

  // Canvas üzerine yoğunluk-normalize termal ısı haritası + kırmızı odak noktaları çizimi
  const renderHeatmapCanvas = (
    points: { x: number; y: number; video_timestamp_ms?: number }[],
    focusSpots: { x: number; y: number; label: string }[] = []
  ) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    if (points && points.length > 0) {
      // 1. Offscreen gri-tonlu yoğunluk haritası (alpha biriktirme)
      const offscreen = document.createElement('canvas');
      offscreen.width = width;
      offscreen.height = height;
      const offCtx = offscreen.getContext('2d', { willReadFrequently: true });
      if (!offCtx) return;

      const radius = 44;
      const unitAlpha = Math.max(0.03, Math.min(0.28, 12 / Math.max(points.length, 1)));

      points.forEach((pt) => {
        const px = Math.max(0, Math.min(1, pt.x)) * width;
        const py = Math.max(0, Math.min(1, pt.y)) * height;

        const grad = offCtx.createRadialGradient(px, py, 2, px, py, radius);
        grad.addColorStop(0, `rgba(0, 0, 0, ${unitAlpha})`);
        grad.addColorStop(0.5, `rgba(0, 0, 0, ${unitAlpha * 0.45})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        offCtx.fillStyle = grad;
        offCtx.beginPath();
        offCtx.arc(px, py, radius, 0, 2 * Math.PI);
        offCtx.fill();
      });

      // 2. Pik yoğunluğu bul ve termal renk paletine eşle
      const imgData = offCtx.getImageData(0, 0, width, height);
      const data = imgData.data;

      let maxAlpha = 0;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] > maxAlpha) maxAlpha = data[i];
      }

      if (maxAlpha > 0) {
        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a === 0) continue;

          const t = Math.min(1, a / maxAlpha);
          let r = 0, g = 0, b = 0;

          if (t < 0.25) {
            const k = t / 0.25;
            r = 0;
            g = Math.round(180 * k);
            b = 255;
          } else if (t < 0.5) {
            const k = (t - 0.25) / 0.25;
            r = 0;
            g = Math.round(180 + 75 * k);
            b = Math.round(255 * (1 - k));
          } else if (t < 0.75) {
            const k = (t - 0.5) / 0.25;
            r = Math.round(255 * k);
            g = 255;
            b = 0;
          } else {
            const k = (t - 0.75) / 0.25;
            r = 255;
            g = Math.round(255 * (1 - k));
            b = 0;
          }

          data[i] = r;
          data[i + 1] = g;
          data[i + 2] = b;
          data[i + 3] = Math.round(Math.min(200, 30 + t * 170));
        }
        ctx.putImageData(imgData, 0, 0);
      }
    }

    // 3. En yoğun odak noktalarına belirgin kırmızı hedef/nokta işaretleri çiz
    focusSpots.forEach((spot) => {
      const cx = Math.max(24, Math.min(width - 24, spot.x * width));
      const cy = Math.max(24, Math.min(height - 24, spot.y * height));

      // Dış kırmızı hale
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, 2 * Math.PI);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.95)';
      ctx.stroke();

      // İç parlak kırmızı nokta + beyaz çerçeve
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, 2 * Math.PI);
      ctx.fillStyle = '#ef4444';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      // Etiket kutusu
      if (spot.label) {
        ctx.font = 'bold 12px ui-sans-serif, system-ui, sans-serif';
        const textWidth = ctx.measureText(spot.label).width;
        const padX = 8;
        const boxW = textWidth + padX * 2;
        const boxH = 22;
        const boxX = cx + 28 + boxW > width ? cx - 28 - boxW : cx + 28;
        const boxY = Math.max(8, Math.min(height - boxH - 8, cy - boxH / 2));

        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fef2f2';
        ctx.fillText(spot.label, boxX + padX, boxY + 15);
      }
      ctx.restore();
    });
  };

  // Video oynatılırken 60fps akıcı zaman senkronizasyonu
  useEffect(() => {
    if (currentTab !== 'heatmap' || heatmapMode !== 'sync') return;
    let rafId: number;
    const tick = () => {
      const vid = heatmapVideoRef.current;
      if (vid && !vid.paused) {
        setHeatmapVideoTimeMs(Math.round(vid.currentTime * 1000));
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [currentTab, heatmapMode, selectedHeatmapVid]);

  // Veri, sekme veya video zamanı değiştikçe canvas'ı yeniden çiz
  useEffect(() => {
    if (currentTab !== 'heatmap') return;
    const allPoints: { x: number; y: number; video_timestamp_ms?: number }[] = heatmapData?.points || [];
    const secondFocusList: {
      second: number;
      focus_x: number;
      focus_y: number;
      sample_count: number;
      concentration_pct: number;
    }[] = heatmapData?.second_by_second_focus || [];

    if (heatmapMode === 'sync') {
      const currentSec = Math.floor(heatmapVideoTimeMs / 1000);
      const visiblePoints = allPoints.filter(
        (pt) =>
          typeof pt.video_timestamp_ms === 'number' &&
          Math.abs(pt.video_timestamp_ms - heatmapVideoTimeMs) <= 650
      );
      const secFocus = secondFocusList.find((item) => item.second === currentSec);
      const spots = secFocus
        ? [
            {
              x: secFocus.focus_x,
              y: secFocus.focus_y,
              label: `${String(currentSec).padStart(2, '0')} sn • En Yoğun Odak (%${secFocus.concentration_pct})`,
            },
          ]
        : [];
      renderHeatmapCanvas(visiblePoints, spots);
    } else {
      // Tüm video modunda en yoğun 3 odak noktasını kırmızı nokta ile işaretle
      const topSpots = [...secondFocusList]
        .sort((a, b) => b.sample_count * b.concentration_pct - a.sample_count * a.concentration_pct)
        .slice(0, 3)
        .map((item, idx) => ({
          x: item.focus_x,
          y: item.focus_y,
          label: `#${idx + 1} Odak (${item.second}. sn • %${item.concentration_pct})`,
        }));
      renderHeatmapCanvas(allPoints, topSpots);
    }
  }, [heatmapData, currentTab, heatmapMode, heatmapVideoTimeMs]);

  const handleDownloadHeatmap = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = canvas.width;
    exportCanvas.height = canvas.height;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return;

    // Arka plan: mevcut video karesi veya koyu zemin
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
    if (heatmapVideoRef.current && heatmapVideoRef.current.readyState >= 2) {
      try {
        ctx.drawImage(heatmapVideoRef.current, 0, 0, exportCanvas.width, exportCanvas.height);
      } catch {
        // Cross-origin veya video karesi hazır değilse koyu zeminle devam et
      }
    }
    ctx.drawImage(canvas, 0, 0);

    const link = document.createElement('a');
    link.download = `heatmap-${selectedHeatmapVid}-${heatmapGender}.png`;
    link.href = exportCanvas.toDataURL('image/png');
    link.click();
  };

  const handleUpdateQuality = async (sessionId: string, newQuality: string) => {
    if (!token) return;
    try {
      await apiService.updateSessionQuality(token, sessionId, newQuality);
      loadSessions();
    } catch (err: any) {
      alert(err?.message || 'Güncellenemedi');
    }
  };

  const handleDeleteSession = async (sessionId: string, participantCode: string) => {
    if (!token) return;
    if (confirm(`${participantCode} kodlu katılımcının tüm verileri kalıcı olarak silinecektir. Onaylıyor musunuz?`)) {
      try {
        await apiService.deleteSession(token, sessionId);
        loadSessions();
      } catch (err: any) {
        alert(err?.message || 'Silinemedi');
      }
    }
  };

  const handleOpenSessionDetail = async (sessionId: string) => {
    if (!token) return;
    try {
      const detail = await apiService.getSessionDetail(token, sessionId);
      setSelectedSessionDetail(detail);
    } catch (err: any) {
      alert(err?.message || 'Oturum detayı yüklenemedi.');
    }
  };

  const handleToggleVideoActive = async (video: any) => {
    if (!token) return;
    try {
      await apiService.updateAdminVideo(token, video.id, { is_active: !video.is_active });
      await loadVideos();
    } catch (err: any) {
      alert(err?.message || 'Video durumu güncellenemedi.');
    }
  };

  const handleDeleteVideo = async (video: any) => {
    if (!token) return;
    if (!confirm(`"${video.title}" videosu deney listesinden kaldırılacak (kayıtlı deneme varsa pasife alınacak). Onaylıyor musunuz?`)) {
      return;
    }
    try {
      const res = await apiService.deleteAdminVideo(token, video.id);
      await loadVideos();
      setSyncMessage(res.message);
    } catch (err: any) {
      alert(err?.message || 'Video silinemedi.');
    }
  };

  const handleDeleteAllSessions = async () => {
    if (!token || sessions.length === 0) return;
    const confirmed = confirm(
      `DİKKAT: Listedeki tüm katılımcılar (${sessions.length} oturum) ve ilişkili tüm göz takibi, fiksasyon, sakkad ve anket verileri kalıcı olarak silinecektir.\n\nVideolar ve yönetici hesabınız korunacaktır. Onaylıyor musunuz?`
    );
    if (!confirmed) return;
    try {
      const res = await apiService.deleteAllSessions(token);
      setSessions([]);
      setHeatmapData(null);
      alert(res.message);
    } catch (err: any) {
      alert(err?.message || 'Tüm katılımcılar silinemedi.');
    }
  };

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    try {
      await apiService.addAdminVideo(token, {
        title: newVidTitle,
        sector: newVidSector,
        filename: newVidFilename,
        duration_seconds: Number(newVidDuration),
      });
      setShowAddVidModal(false);
      setNewVidTitle('');
      setNewVidFilename('');
      loadVideos();
      loadAvailableVideoFiles();
    } catch (err: any) {
      alert(err?.message || 'Video eklenemedi');
    }
  };

  const handleSyncVideos = async () => {
    if (!token) return;
    setIsSyncingVideos(true);
    setSyncMessage(null);
    try {
      const res = await apiService.syncAdminVideos(token);
      if (Array.isArray(res.videos)) {
        setVideos(res.videos);
      } else {
        await loadVideos();
      }
      await loadAvailableVideoFiles();
      setSyncMessage(res.message);
    } catch (err: any) {
      const msg = err?.message || 'Videolar eşitlenemedi';
      if (msg.includes('yetkilendirme jetonu')) {
        handleLogout();
        setLoginError('Oturum süresi doldu. Lütfen tekrar giriş yapın.');
      } else {
        setSyncMessage(`Hata: ${msg}`);
      }
    } finally {
      setIsSyncingVideos(false);
    }
  };

  const handleUploadVideoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setIsUploadingVideo(true);
    try {
      const uploaded = await apiService.uploadAdminVideo(token, file);
      await loadAvailableVideoFiles();
      setNewVidFilename(uploaded.filename);
      if (uploaded.duration_seconds) {
        setNewVidDuration(uploaded.duration_seconds);
      }
      if (!newVidTitle.trim()) {
        setNewVidTitle(uploaded.filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
      }
    } catch (err: any) {
      alert(err?.message || 'Video yüklenemedi');
    } finally {
      setIsUploadingVideo(false);
    }
  };

  // 1. Giriş Yapılmamışsa Login Formu
  if (!token) {
    return (
      <div className="max-w-md w-full mx-auto bg-slate-800/95 border border-slate-700/80 rounded-2xl p-8 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="p-3 bg-indigo-500/10 text-indigo-400 rounded-2xl inline-flex">
            <KeyRound className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-white">Araştırmacı Yönetim Paneli</h2>
          <p className="text-xs text-slate-400">Veri inceleme, ısı haritaları ve dışa aktarım</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
              Kullanıcı Adı
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:ring-2 focus:ring-indigo-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
              Parola
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Varsayılan: admin123"
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:ring-2 focus:ring-indigo-500"
              required
            />
          </div>

          {loginError && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-xl transition cursor-pointer"
          >
            Yönetici Girişi
          </button>
        </form>

        <div className="border-t border-slate-700 pt-4 text-center">
          <button
            onClick={onBackToExperiment}
            className="text-xs text-indigo-400 hover:underline cursor-pointer"
          >
            ← Katılımcı Deney Arayüzüne Geri Dön
          </button>
        </div>
      </div>
    );
  }

  // 2. Giriş Yapılmış Yönetim Arayüzü
  return (
    <div className="max-w-7xl w-full mx-auto space-y-6">
      {/* Üst Bar */}
      <header className="bg-slate-800/90 border border-slate-700 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-500/10 text-indigo-400 rounded-xl">
            <LayoutDashboard className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">Araştırmacı Yönetim & Analiz Paneli</h1>
            <p className="text-xs text-slate-400">Akademik Eye-Tracking Veri Yönetimi</p>
          </div>
        </div>

        {mustChangePw && (
          <div className="bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs px-3 py-1.5 rounded-lg flex items-center gap-2 animate-pulse">
            <AlertTriangle className="w-4 h-4" />
            <span>İlk giriş: Lütfen güvenliğiniz için şifrenizi güncelleyin!</span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            onClick={onBackToExperiment}
            className="px-3.5 py-2 bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs rounded-xl font-medium transition cursor-pointer"
          >
            Katılımcı Ekranı
          </button>
          <button
            onClick={handleLogout}
            className="px-3.5 py-2 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 text-xs rounded-xl font-medium transition flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Çıkış Yap</span>
          </button>
        </div>
      </header>

      {/* Genel API / Bağlantı Hatası Bildirimi */}
      {dashboardError && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-200 px-4 py-3 rounded-xl text-xs flex items-center justify-between gap-3">
          <span>{dashboardError}</span>
          <button
            onClick={() => {
              loadSessions();
              loadVideos();
            }}
            className="px-3 py-1 bg-rose-500/20 hover:bg-rose-500/30 rounded-lg font-semibold cursor-pointer"
          >
            Tekrar Dene
          </button>
        </div>
      )}

      {/* Sekme Menüsü */}
      <nav className="flex flex-wrap gap-2 border-b border-slate-700 pb-3">
        {[
          { id: 'sessions', label: 'Katılımcı Oturumları', icon: Users },
          { id: 'videos', label: 'Video & Deney Yönetimi', icon: Video },
          { id: 'heatmap', label: 'Isı Haritası Görselleştirme', icon: Flame },
          { id: 'analysis', label: 'Analiz & ML', icon: BarChart3 },
          { id: 'export', label: 'CSV Veri İndirme', icon: Download },
          { id: 'settings', label: 'Deney Ayarları', icon: Sliders },
          { id: 'security', label: 'Güvenlik & Şifre', icon: KeyRound },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = currentTab === tab.id;
          const locked = mustChangePw && tab.id !== 'security';
          return (
            <button
              key={tab.id}
              disabled={locked}
              onClick={() => {
                if (!locked) setCurrentTab(tab.id as any);
              }}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                locked
                  ? 'opacity-40 cursor-not-allowed bg-slate-800/50 text-slate-500'
                  : active
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* SEKME 1: KATILIMCI OTURUMLARI */}
      {currentTab === 'sessions' && (
        <div className="bg-slate-800/95 border border-slate-700 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-400" />
              <span>Oturum Listesi ({sessions.length})</span>
            </h2>

            {/* Filtreler */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterGender}
                onChange={(e) => setFilterGender(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                <option value="">Tüm Cinsiyetler</option>
                <option value="kadin">Kadın</option>
                <option value="erkek">Erkek</option>
                <option value="diger">Diğer</option>
                <option value="belirtmek_istemiyorum">Belirtmek İstemiyorum</option>
              </select>

              <select
                value={filterQuality}
                onChange={(e) => setFilterQuality(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                <option value="">Tüm Kaliteler</option>
                <option value="gecerli">Geçerli</option>
                <option value="inceleme_gerekli">İnceleme Gerekli</option>
                <option value="gecersiz">Geçersiz</option>
              </select>

              <select
                value={filterSector}
                onChange={(e) => setFilterSector(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                <option value="">Tüm Sektörler</option>
                {Array.from(new Set(videos.map((v) => v.sector))).map((sec) => (
                  <option key={sec} value={sec}>{sec}</option>
                ))}
              </select>

              <select
                value={filterVideoId}
                onChange={(e) => setFilterVideoId(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                <option value="">Tüm Videolar</option>
                {videos.map((v) => (
                  <option key={v.id} value={v.id}>{v.title}</option>
                ))}
              </select>

              <input
                type="date"
                value={filterDateFrom}
                onChange={(e) => setFilterDateFrom(e.target.value)}
                title="Başlangıç Tarihi"
                className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
              />
              <input
                type="date"
                value={filterDateTo}
                onChange={(e) => setFilterDateTo(e.target.value)}
                title="Bitiş Tarihi"
                className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
              />

              <button
                onClick={loadSessions}
                className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-slate-300 transition cursor-pointer"
                title="Yenile"
              >
                <RefreshCw className={`w-4 h-4 ${loadingSessions ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                onClick={handleDeleteAllSessions}
                disabled={sessions.length === 0}
                className="px-3 py-1.5 bg-rose-600/20 hover:bg-rose-600/35 disabled:opacity-40 disabled:cursor-not-allowed text-rose-300 border border-rose-500/30 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                title="Tüm katılımcı ve oturum verilerini sil"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Tüm Katılımcıları Sil</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-700 text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-3">Katılımcı Kodu</th>
                  <th className="py-3 px-3">Cinsiyet</th>
                  <th className="py-3 px-3">Yaş</th>
                  <th className="py-3 px-3">Kalibrasyon</th>
                  <th className="py-3 px-3">Durum</th>
                  <th className="py-3 px-3">Kalite Etiketi</th>
                  <th className="py-3 px-3">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/60 text-slate-200">
                {sessions.map((s) => (
                  <tr key={s.session_id} className="hover:bg-slate-750/50 transition">
                    <td className="py-3 px-3 font-mono font-bold text-indigo-300">
                      {s.participant_code}
                    </td>
                    <td className="py-3 px-3 capitalize">{s.gender_declaration}</td>
                    <td className="py-3 px-3">{s.age_group}</td>
                    <td className="py-3 px-3 font-semibold">
                      %{s.calibration_score ? s.calibration_score.toFixed(1) : '-'} (
                      <span className="capitalize">{s.calibration_quality || '-'}</span>)
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          s.status === 'completed'
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : 'bg-amber-500/10 text-amber-400'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={s.quality_status}
                        onChange={(e) => handleUpdateQuality(s.session_id, e.target.value)}
                        className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[11px] text-white"
                      >
                        <option value="gecerli">Veri Geçerli</option>
                        <option value="inceleme_gerekli">İnceleme Gerekli</option>
                        <option value="gecersiz">Geçersiz</option>
                      </select>
                    </td>
                    <td className="py-3 px-3 flex items-center gap-1.5">
                      <button
                        onClick={() => handleOpenSessionDetail(s.session_id)}
                        className="p-1.5 text-indigo-400 hover:bg-indigo-500/10 rounded-lg transition cursor-pointer"
                        title="Oturum Detayı"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteSession(s.session_id, s.participant_code)}
                        className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded-lg transition cursor-pointer"
                        title="Veriyi Sil"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {sessions.length === 0 && !loadingSessions && (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-slate-400">
                      Henüz kayıtlı oturum bulunamadı.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SEKME 2: VİDEO YÖNETİMİ */}
      {currentTab === 'videos' && (
        <div className="bg-slate-800/95 border border-slate-700 rounded-2xl p-6 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Video className="w-5 h-5 text-indigo-400" />
              <span>Deney Videoları ({videos.length})</span>
            </h2>
            <div className="flex items-center gap-2">
              <button
                onClick={handleSyncVideos}
                disabled={isSyncingVideos}
                className="px-3.5 py-2 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncingVideos ? 'animate-spin' : ''}`} />
                <span>{isSyncingVideos ? 'Eşitleniyor...' : 'Klasörü Eşitle'}</span>
              </button>
              <button
                onClick={() => setShowAddVidModal(true)}
                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Yeni Video Ekle</span>
              </button>
            </div>
          </div>

          {syncMessage && (
            <div className="px-4 py-2.5 rounded-xl text-xs bg-indigo-500/10 border border-indigo-500/30 text-indigo-200">
              {syncMessage}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {videos.map((v) => (
              <div
                key={v.id}
                className={`bg-slate-900/60 border p-4 rounded-xl space-y-2.5 ${
                  v.is_active ? 'border-slate-700/60' : 'border-slate-800 opacity-60'
                }`}
              >
                <div className="flex justify-between items-start gap-2">
                  <span className="text-[10px] uppercase font-mono px-2 py-0.5 bg-indigo-500/10 text-indigo-400 rounded">
                    {v.sector}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[10px] px-2 py-0.5 rounded font-semibold ${v.is_active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-700 text-slate-400'}`}>
                      {v.is_active ? 'Aktif' : 'Pasif'}
                    </span>
                    <span className="text-xs text-slate-400">~{v.duration_seconds} sn</span>
                  </div>
                </div>
                <h3 className="text-sm font-bold text-white">{v.title}</h3>
                <p className="text-xs font-mono text-slate-400 truncate">{v.filename}</p>
                <div className="flex items-center gap-2 pt-1 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleToggleVideoActive(v)}
                    className="flex-1 py-1.5 px-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{v.is_active ? 'Pasif Yap' : 'Aktif Yap'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteVideo(v)}
                    className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg cursor-pointer"
                    title="Videoyu Kaldır"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Video Ekleme Modalı */}
          {showAddVidModal && (
            <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
              <div className="bg-slate-800 border border-slate-700 max-w-md w-full p-6 rounded-2xl space-y-4">
                <h3 className="text-base font-bold text-white">Yeni Reklam Videosu Tanımla</h3>
                <form onSubmit={handleAddVideo} className="space-y-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Reklam Başlığı</label>
                    <input
                      type="text"
                      value={newVidTitle}
                      onChange={(e) => setNewVidTitle(e.target.value)}
                      placeholder="Örn: Otomobil Güvenlik Reklamı"
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Sektör</label>
                    <input
                      type="text"
                      value={newVidSector}
                      onChange={(e) => setNewVidSector(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Bilgisayardan Video Yükle (MP4, WebM, MOV)</label>
                    <input
                      type="file"
                      accept=".mp4,.webm,.mov,video/mp4,video/webm,video/quicktime"
                      onChange={handleUploadVideoFile}
                      disabled={isUploadingVideo}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-300 text-xs file:mr-3 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-500"
                    />
                    {isUploadingVideo && (
                      <p className="mt-1 text-xs text-indigo-300">Video yükleniyor...</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Dosya Adı</label>
                    <select
                      value={newVidFilename}
                      onChange={(e) => {
                        const fname = e.target.value;
                        setNewVidFilename(fname);
                        const match = availableVideoFiles.find((f) => f.filename === fname);
                        if (match?.duration_seconds) {
                          setNewVidDuration(match.duration_seconds);
                        }
                        if (fname && !newVidTitle.trim()) {
                          setNewVidTitle(fname.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
                        }
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs"
                      required
                    >
                      <option value="">data/videos içinden bir video seçin</option>
                      {availableVideoFiles.map((file) => (
                        <option key={file.filename} value={file.filename}>
                          {file.filename} ({file.duration_seconds} sn)
                        </option>
                      ))}
                    </select>
                    {availableVideoFiles.length === 0 && (
                      <p className="mt-1 text-xs text-amber-300">Önce video dosyasını data/videos klasörüne koyun.</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Süre (saniye)</label>
                    <input
                      type="number"
                      value={newVidDuration}
                      onChange={(e) => setNewVidDuration(Number(e.target.value))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs"
                      required
                    />
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAddVidModal(false)}
                      className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-xs font-semibold text-slate-200 cursor-pointer"
                    >
                      İptal
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-xs font-semibold text-white cursor-pointer"
                    >
                      Kaydet
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SEKME 3: ISI HARİTASI GÖRSELLEŞTİRME */}
      {currentTab === 'heatmap' && (
        <div className="bg-slate-800/95 border border-slate-700 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Flame className="w-5 h-5 text-indigo-400" />
              <span>Fiksasyon Isı Haritası & Demografik Karşılaştırma</span>
            </h2>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={selectedHeatmapVid}
                onChange={(e) => {
                  setSelectedHeatmapVid(e.target.value);
                  setHeatmapVideoTimeMs(0);
                }}
                className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
              >
                {videos.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.title} ({v.sector})
                  </option>
                ))}
              </select>

              <select
                value={heatmapGender}
                onChange={(e) => setHeatmapGender(e.target.value)}
                disabled={heatmapCompareMode}
                className="bg-slate-900 border border-slate-700 disabled:opacity-40 rounded-lg px-3 py-1.5 text-xs text-white"
              >
                <option value="all">Tüm Katılımcılar</option>
                <option value="kadin">Kadın Katılımcılar</option>
                <option value="erkek">Erkek Katılımcılar</option>
                <option value="diger">Diğer</option>
                <option value="belirtmek_istemiyorum">Belirtmek İstemiyorum</option>
              </select>

              <input
                type="date"
                value={heatmapDateFrom}
                onChange={(e) => setHeatmapDateFrom(e.target.value)}
                title="Başlangıç Tarihi"
                className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
              />
              <input
                type="date"
                value={heatmapDateTo}
                onChange={(e) => setHeatmapDateTo(e.target.value)}
                title="Bitiş Tarihi"
                className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
              />

              <button
                type="button"
                onClick={() => setHeatmapCompareMode((v) => !v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer border transition ${
                  heatmapCompareMode
                    ? 'bg-pink-600/25 border-pink-500/50 text-pink-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span>Kadın / Erkek Yan Yana</span>
              </button>

              <div className="flex bg-slate-900 border border-slate-700 rounded-lg p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setHeatmapMode('sync')}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                    heatmapMode === 'sync' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Canlı Odak (Saniye Saniye)
                </button>
                <button
                  type="button"
                  onClick={() => setHeatmapMode('all')}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                    heatmapMode === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Tüm Video
                </button>
              </div>

              <button
                type="button"
                onClick={() => setHeatmapReloadKey((k) => k + 1)}
                disabled={loadingHeatmap}
                className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingHeatmap ? 'animate-spin' : ''}`} />
                <span>Yenile</span>
              </button>

              <button
                onClick={handleDownloadHeatmap}
                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>PNG İndir</span>
              </button>
            </div>
          </div>

          {heatmapError && (
            <div className="px-4 py-2.5 rounded-xl text-xs bg-rose-500/10 border border-rose-500/30 text-rose-200">
              {heatmapError}
            </div>
          )}

          {/* Metrik Özet Kartları (Tekli Görünümde) */}
          {!heatmapCompareMode && (
            <>
              {heatmapData?.insufficient_sample && (
                <div className="px-4 py-2.5 rounded-xl text-xs bg-amber-500/10 border border-amber-500/30 text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  <span>
                    Yetersiz örneklem (n = {heatmapData?.participant_count ?? 0} katılımcı). İstatistiksel grup yorumu için en az 3 katılımcı önerilir.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-700/60">
                  <span className="text-[11px] text-slate-400">Katılımcı Sayısı</span>
                  <div className="text-xl font-bold text-white mt-1">{heatmapData?.participant_count ?? 0}</div>
                </div>
                <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-700/60">
                  <span className="text-[11px] text-slate-400">Geçerli Veri Oranı</span>
                  <div className="text-xl font-bold text-emerald-400 mt-1">
                    %{Math.round((heatmapData?.valid_sample_ratio ?? 0) * 100)}
                  </div>
                </div>
                <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-700/60">
                  <span className="text-[11px] text-slate-400">Ort. Fiksasyon</span>
                  <div className="text-xl font-bold text-indigo-400 mt-1">
                    {heatmapData?.avg_fixation_duration_ms ?? 0} ms
                  </div>
                </div>
                <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-700/60">
                  <span className="text-[11px] text-slate-400">Toplam Fiksasyon</span>
                  <div className="text-xl font-bold text-sky-400 mt-1">
                    {heatmapData?.total_fixations_count ?? 0}
                  </div>
                </div>
                <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-700/60">
                  <span className="text-[11px] text-slate-400">Göz Kırpma</span>
                  <div className="text-xl font-bold text-amber-400 mt-1">
                    {heatmapData?.total_blink_count ?? 0}
                  </div>
                </div>
                <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-700/60">
                  <span className="text-[11px] text-slate-400">Bakış Örneği</span>
                  <div className="text-xl font-bold text-slate-200 mt-1">
                    {heatmapData?.sample_count ?? 0}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Yan Yana Karşılaştırma veya Tekli Video Üzeri Isı Haritası */}
          {heatmapCompareMode ? (
            <HeatmapComparisonView
              video={videos.find((v) => v.id === selectedHeatmapVid)}
              femaleData={femaleHeatmapData}
              maleData={maleHeatmapData}
            />
          ) : (() => {
            const activeVideo = videos.find((v) => v.id === selectedHeatmapVid);
            return (
              <div className="space-y-3">
                <div className="relative bg-slate-950 rounded-2xl overflow-hidden border border-slate-700 flex justify-center items-center aspect-video max-w-4xl mx-auto">
                  {activeVideo ? (
                    <video
                      key={activeVideo.filename}
                      ref={heatmapVideoRef}
                      src={apiService.getVideoUrl(activeVideo.filename)}
                      crossOrigin="anonymous"
                      controls
                      muted
                      playsInline
                      onTimeUpdate={(e) => setHeatmapVideoTimeMs(Math.round(e.currentTarget.currentTime * 1000))}
                      className="w-full h-full object-contain bg-black"
                    />
                  ) : (
                    <div className="text-xs text-slate-500">Önce bir video seçin.</div>
                  )}

                  <canvas
                    ref={canvasRef}
                    width={960}
                    height={540}
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  />

                  {!loadingHeatmap && (heatmapData?.sample_count ?? 0) === 0 && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="bg-slate-900/85 border border-slate-700 px-4 py-2.5 rounded-xl text-xs text-slate-300">
                        Bu video ve filtre için henüz bakış verisi bulunmuyor.
                      </div>
                    </div>
                  )}
                </div>

                {/* Termal Renk Skalası */}
                <div className="max-w-4xl mx-auto flex items-center justify-between text-[11px] text-slate-400 px-1">
                  <span>Düşük Bakış Yoğunluğu</span>
                  <div
                    className="flex-1 mx-3 h-2.5 rounded-full border border-slate-700"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(0,0,255,0.5) 0%, rgba(0,220,255,0.75) 25%, rgba(0,255,0,0.8) 50%, rgba(255,255,0,0.9) 75%, rgba(255,0,0,0.95) 100%)',
                    }}
                  />
                  <span>Yüksek Bakış Yoğunluğu (Kırmızı Nokta = En Yoğun Odak)</span>
                </div>

                {/* Saniye Saniye Odak Zaman Çizelgesi */}
                {Array.isArray(heatmapData?.second_by_second_focus) && heatmapData.second_by_second_focus.length > 0 && (
                  <div className="max-w-4xl mx-auto bg-slate-900/70 border border-slate-700/70 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200">
                        Saniye Saniye En Yoğun Odak Noktaları (tıklayarak o saniyeye atlayın)
                      </span>
                      <span className="text-rose-400 font-mono">
                        Şu an: {Math.floor(heatmapVideoTimeMs / 1000)}. sn
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {heatmapData.second_by_second_focus.map((item: any) => {
                        const isCurrent = heatmapMode === 'sync' && Math.floor(heatmapVideoTimeMs / 1000) === item.second;
                        return (
                          <button
                            key={item.second}
                            type="button"
                            onClick={() => {
                              setHeatmapMode('sync');
                              if (heatmapVideoRef.current) {
                                heatmapVideoRef.current.currentTime = item.second + 0.1;
                              }
                              setHeatmapVideoTimeMs(item.second * 1000 + 100);
                            }}
                            className={`px-2 py-1 rounded-lg text-[11px] font-mono transition cursor-pointer border ${
                              isCurrent
                                ? 'bg-rose-600 text-white border-rose-400 shadow-sm shadow-rose-500/40'
                                : 'bg-slate-800 text-slate-300 border-slate-700 hover:border-rose-500/60 hover:text-white'
                            }`}
                            title={`${item.second}. saniye — ${item.sample_count} örnek, odak yoğunluğu %${item.concentration_pct}`}
                          >
                            {item.second}s <span className="text-[10px] opacity-75">(%{item.concentration_pct})</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* SEKME 4: ANALİZ & ML */}
      {currentTab === 'analysis' && token && <AnalysisTab token={token} />}

      {/* SEKME 5: DENEY AYARLARI */}
      {currentTab === 'settings' && token && <SettingsTab token={token} />}

      {/* Oturum Detay Modalı */}
      <SessionDetailModal
        detail={selectedSessionDetail}
        onClose={() => setSelectedSessionDetail(null)}
      />

      {/* SEKME 4: CSV İNDİRME */}
      {currentTab === 'export' && (
        <div className="bg-slate-800/95 border border-slate-700 rounded-2xl p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Download className="w-5 h-5 text-indigo-400" />
              <span>Akademik CSV Veri İhraç Modülü</span>
            </h2>
            <p className="text-xs text-slate-400">
              İstatistiksel analiz (SPSS, R, Python) için 7 temel araştırma CSV dosyasını ve veri sözlüğünü indirin.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {[
              {
                id: 'participant_sessions',
                title: 'participant_sessions.csv',
                desc: 'Katılımcı demografisi, cihaz bilgileri, kalibrasyon skorları ve oturum durumları.',
              },
              {
                id: 'trial_level_features',
                title: 'trial_level_features.csv',
                desc: 'Deneme düzeyinde fiksasyon süresi, sakkad hızı, kırpma sayısı ve pupil değişim metrikleri.',
              },
              {
                id: 'gaze_samples',
                title: 'gaze_samples.csv',
                desc: 'Zaman serisi ham bakış koordinatları (X, Y), güven skoru ve göz açıklığı.',
              },
              {
                id: 'fixations',
                title: 'fixations.csv',
                desc: 'I-DT algoritmasıyla hesaplanmış fiksasyon merkezleri, başlangıç/bitiş ve süreleri.',
              },
              {
                id: 'saccades',
                title: 'saccades.csv',
                desc: 'Fiksasyonlar arası hızlı göz hareketleri (genlik, mesafe ve hız).',
              },
              {
                id: 'survey_responses',
                title: 'survey_responses.csv',
                desc: '5’li Likert ölçeğinde dikkat ve beğeni puanları, aşinalık ve mikro anket yanıtları.',
              },
              {
                id: 'quality_report',
                title: 'quality_report.csv',
                desc: 'Yüz kaybı ve sekme odağı bozulmalarına ilişkin kalite olay günlükleri.',
              },
              {
                id: 'data_dictionary',
                title: 'data_dictionary.csv',
                desc: 'Tüm tablolara ve değişkenlere ait açıklamalar ve veri tipleri kılavuzu.',
              },
            ].map((item) => (
              <div
                key={item.id}
                className="bg-slate-900/50 border border-slate-700/60 p-4 rounded-xl flex items-center justify-between gap-4"
              >
                <div>
                  <h3 className="text-sm font-bold font-mono text-indigo-300">{item.title}</h3>
                  <p className="text-xs text-slate-400 mt-1">{item.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const blob = await apiService.downloadExportCsv(token, item.id);
                      const url = window.URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${item.id}.csv`;
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                      window.URL.revokeObjectURL(url);
                    } catch (err) {
                      alert(err instanceof Error ? err.message : 'CSV indirilirken hata oluştu.');
                    }
                  }}
                  className="px-3.5 py-2 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition flex-shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>İndir</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SEKME 5: GÜVENLİK VE ŞİFRE */}
      {currentTab === 'security' && (
        <div className="max-w-md bg-slate-800/95 border border-slate-700 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-indigo-400" />
            <span>Yönetici Şifre Değiştirme</span>
          </h2>

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Mevcut Şifre</label>
              <input
                type="password"
                value={oldPw}
                onChange={(e) => setOldPw(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Yeni Şifre (En az 6 karakter)</label>
              <input
                type="password"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs"
                required
              />
            </div>

            {pwMsg && (
              <div
                className={`p-3 rounded-lg text-xs flex items-center gap-2 ${
                  pwMsg.type === 'ok'
                    ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300'
                    : 'bg-rose-500/10 border border-rose-500/20 text-rose-300'
                }`}
              >
                {pwMsg.type === 'ok' ? (
                  <CheckCircle className="w-4 h-4" />
                ) : (
                  <AlertTriangle className="w-4 h-4" />
                )}
                <span>{pwMsg.text}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-xl text-xs cursor-pointer transition"
            >
              Şifreyi Güncelle
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
