import { useState, useMemo, useEffect } from 'react';
import { EyeTrackingEngine } from './services/eyeTrackingEngine';
import {
  apiService,
  type ParticipantResponse,
  type SessionResponse,
  type VideoTrialItem,
  type SurveySubmitPayload,
} from './services/apiService';
import { ConsentScreen } from './components/ConsentScreen';
import { CameraCheckScreen } from './components/CameraCheckScreen';
import { CalibrationScreen } from './components/CalibrationScreen';
import { VideoViewerScreen } from './components/VideoViewerScreen';
import { SurveyScreen } from './components/SurveyScreen';
import { CompletionScreen } from './components/CompletionScreen';
import { AdminDashboard } from './components/AdminDashboard';
import { Shield } from 'lucide-react';

type ExperimentStep =
  | 'consent'
  | 'camera_check'
  | 'calibration'
  | 'video_watch'
  | 'survey'
  | 'completed'
  | 'admin';

function App() {
  const engine = useMemo(() => new EyeTrackingEngine(), []);

  const [step, setStep] = useState<ExperimentStep>(() =>
    window.location.pathname.startsWith('/admin') ? 'admin' : 'consent'
  );
  const [publicSettings, setPublicSettings] = useState<{
    consent_text: string;
    researcher_contact: string;
    allow_mobile_devices: boolean;
  } | null>(null);
  const [participant, setParticipant] = useState<ParticipantResponse | null>(null);
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [videoStream, setVideoStream] = useState<MediaStream | null>(null);

  useEffect(() => {
    apiService
      .getPublicSettings()
      .then((s) => setPublicSettings(s))
      .catch(() => {});
  }, [step]);

  const navigateStep = (next: ExperimentStep) => {
    setStep(next);
    if (next === 'admin') {
      window.history.replaceState({}, '', '/admin/login');
    } else if (window.location.pathname.startsWith('/admin')) {
      window.history.replaceState({}, '', '/');
    }
  };

  // Video denemeleri listesi
  const [trials, setTrials] = useState<VideoTrialItem[]>([]);
  const [currentTrialIdx, setCurrentTrialIdx] = useState<number>(0);

  // 1. Katılımcı kaydı ve Onam
  const handleRegisterParticipant = async (gender: string, ageGroup: string) => {
    return await apiService.registerParticipant({
      gender_declaration: gender,
      age_group: ageGroup,
    });
  };

  const handleConsentComplete = async (data: {
    participant: ParticipantResponse;
    consent: boolean;
  }) => {
    setParticipant(data.participant);

    // Oturum oluştur
    const newSession = await apiService.createSession({
      participant_id: data.participant.id,
      consent_given: data.consent,
      screen_width: window.innerWidth,
      screen_height: window.innerHeight,
      device_type: navigator.userAgent.includes('Mobile') ? 'mobile' : 'desktop',
      browser_info: navigator.userAgent,
    });
    setSession(newSession);

    // Kamera kontrol adımına geç
    setStep('camera_check');
  };

  // 2. Kamera ve Yüz Hizalama Kontrolü Tamamlandı
  const handleCameraReady = (stream: MediaStream) => {
    setVideoStream(stream);
    setStep('calibration');
  };

  // 3. Kalibrasyon Tamamlandı
  const handleCalibrationComplete = async (score: number, quality: string) => {
    if (!session) return;

    await apiService.updateCalibration(session.id, score, quality);

    // Aktif videoları çek (rastgele permütasyonlu)
    const activeTrials = await apiService.getActiveVideos(session.id);
    setTrials(activeTrials);
    setCurrentTrialIdx(0);

    setStep('video_watch');
  };

  const stopCameraStream = () => {
    if (videoStream) {
      videoStream.getTracks().forEach((t) => t.stop());
      setVideoStream(null);
    }
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  };

  // 4. Video Oynatımı Bitti -> Mikro Anket
  const handleVideoEnded = () => {
    // Son video da bittiyse kamerayı hemen kapat
    if (currentTrialIdx + 1 >= trials.length) {
      stopCameraStream();
    }
    setStep('survey');
  };

  // 5. Mikro Anket Gönderildi -> Sıradaki Video veya Deney Sonu
  const handleSurveySubmit = async (payload: SurveySubmitPayload) => {
    await apiService.submitSurvey(payload);

    if (currentTrialIdx + 1 < trials.length) {
      setCurrentTrialIdx((prev) => prev + 1);
      setStep('video_watch');
    } else {
      // Tüm videolar tamamlandı -> kamerayı kesin olarak kapat
      stopCameraStream();
      if (session) {
        await apiService.completeSession(session.id);
      }
      setStep('completed');
    }
  };

  // 6. Sıfırdan Yeni Oturum Başlatma
  const handleRestart = () => {
    stopCameraStream();
    setParticipant(null);
    setSession(null);
    setTrials([]);
    setCurrentTrialIdx(0);
    setStep('consent');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 relative">
      {/* Araştırmacı Yönetim Paneli Hızlı Geçiş Butonu */}
      {step !== 'video_watch' && step !== 'calibration' && (
        <div className="absolute top-4 right-4 z-40">
          <button
            onClick={() => navigateStep(step === 'admin' ? 'consent' : 'admin')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/80 rounded-xl text-xs font-medium transition cursor-pointer backdrop-blur"
          >
            <Shield className="w-3.5 h-3.5 text-indigo-400" />
            <span>{step === 'admin' ? 'Katılımcı Ekranı' : 'Yönetici Paneli'}</span>
          </button>
        </div>
      )}

      {step === 'admin' && (
        <AdminDashboard onBackToExperiment={() => navigateStep('consent')} />
      )}

      {step === 'consent' && (
        <ConsentScreen
          onComplete={handleConsentComplete}
          onRegister={handleRegisterParticipant}
          customConsentText={publicSettings?.consent_text}
          allowMobileDevices={publicSettings?.allow_mobile_devices ?? true}
        />
      )}

      {step === 'camera_check' && (
        <CameraCheckScreen engine={engine} onReady={handleCameraReady} />
      )}

      {step === 'calibration' && videoStream && (
        <CalibrationScreen
          engine={engine}
          videoStream={videoStream}
          onCalibrationComplete={handleCalibrationComplete}
        />
      )}

      {step === 'video_watch' && videoStream && session && trials.length > 0 && (
        <VideoViewerScreen
          key={trials[currentTrialIdx].trial_id}
          currentTrial={trials[currentTrialIdx]}
          trialIndex={currentTrialIdx}
          totalTrials={trials.length}
          engine={engine}
          videoStream={videoStream}
          sessionId={session.id}
          onVideoEnded={handleVideoEnded}
        />
      )}

      {step === 'survey' && trials.length > 0 && (
        <SurveyScreen
          currentTrial={trials[currentTrialIdx]}
          trialIndex={currentTrialIdx}
          totalTrials={trials.length}
          onSubmit={handleSurveySubmit}
        />
      )}

      {step === 'completed' && (
        <CompletionScreen
          participant={participant}
          onRestart={handleRestart}
          researcherContact={publicSettings?.researcher_contact}
        />
      )}
    </div>
  );
}

export default App;
