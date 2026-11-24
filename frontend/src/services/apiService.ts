const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export interface ParticipantRegisterPayload {
  gender_declaration: string;
  age_group: string;
}

export interface ParticipantResponse {
  id: string;
  participant_code: string;
  gender_declaration: string;
  age_group: string;
  created_at: string;
}

export interface SessionCreatePayload {
  participant_id: string;
  consent_given: boolean;
  screen_width: number;
  screen_height: number;
  device_type?: string;
  browser_info?: string;
}

export interface SessionResponse {
  id: string;
  participant_id: string;
  consent_given: boolean;
  screen_width: number;
  screen_height: number;
  calibration_score?: number | null;
  calibration_quality?: string | null;
  status: string;
  created_at: string;
}

export interface VideoTrialItem {
  trial_id: string;
  video_id: string;
  title: string;
  sector: string;
  filename: string;
  duration_seconds: number;
  presentation_order: number;
}

export interface GazeSampleItem {
  timestamp_ms: number;
  video_timestamp_ms: number;
  gaze_x_px: number;
  gaze_y_px: number;
  gaze_x_normalized: number;
  gaze_y_normalized: number;
  gaze_confidence: number;
  face_detected: boolean;
  left_eye_open_prob: number;
  right_eye_open_prob: number;
  blink_event: boolean;
  relative_pupil_index: number;
  tab_visibility_state: string;
}

export interface SurveySubmitPayload {
  trial_id: string;
  attention_rating: number;
  liking_rating: number;
  familiarity: string;
  technical_issues?: string;
}

export const apiService = {
  async registerParticipant(data: ParticipantRegisterPayload): Promise<ParticipantResponse> {
    const res = await fetch(`${API_BASE}/api/experiment/participant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Katılımcı kaydı başarısız oldu.');
    return res.json();
  },

  async createSession(data: SessionCreatePayload): Promise<SessionResponse> {
    const res = await fetch(`${API_BASE}/api/experiment/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Oturum oluşturulamadı.');
    return res.json();
  },

  async updateCalibration(
    sessionId: string,
    score: number,
    quality: string
  ): Promise<SessionResponse> {
    const res = await fetch(`${API_BASE}/api/experiment/session/${sessionId}/calibration`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        calibration_score: score,
        calibration_quality: quality,
      }),
    });
    if (!res.ok) throw new Error('Kalibrasyon sonucu güncellenemedi.');
    return res.json();
  },

  async getActiveVideos(sessionId: string): Promise<VideoTrialItem[]> {
    const res = await fetch(`${API_BASE}/api/experiment/videos/active?session_id=${sessionId}`);
    if (!res.ok) throw new Error('Video listesi alınamadı.');
    return res.json();
  },

  async sendGazeBatch(trialId: string, samples: GazeSampleItem[]): Promise<void> {
    if (samples.length === 0) return;
    try {
      await fetch(`${API_BASE}/api/experiment/gaze/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trial_id: trialId,
          samples,
        }),
      });
    } catch (e) {
      console.warn('Gaze batch sending failed:', e);
    }
  },

  async submitSurvey(data: SurveySubmitPayload): Promise<any> {
    const res = await fetch(`${API_BASE}/api/experiment/survey`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Anket kaydedilemedi.');
    return res.json();
  },

  async logQualityEvent(
    sessionId: string,
    trialId: string | null,
    eventType: string,
    details?: string
  ): Promise<void> {
    try {
      await fetch(`${API_BASE}/api/experiment/quality-event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: sessionId,
          trial_id: trialId,
          event_type: eventType,
          timestamp_ms: Date.now(),
          details: details || '',
        }),
      });
    } catch (e) {
      console.warn('Quality event logging failed:', e);
    }
  },

  async completeSession(sessionId: string): Promise<any> {
    const res = await fetch(`${API_BASE}/api/experiment/session/${sessionId}/complete`, {
      method: 'POST',
    });
    if (!res.ok) throw new Error('Oturum tamamlama başarısız.');
    return res.json();
  },
};
