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
  relative_pupil_index: number | null;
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

  // --- Admin API ---
  async adminLogin(username: string, password: string): Promise<{ access_token: string; must_change_password: boolean }> {
    const res = await fetch(`${API_BASE}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) throw new Error('Kullanıcı adı veya şifre hatalı.');
    return res.json();
  },

  async adminChangePassword(token: string, oldPassword: string, newPassword: string): Promise<any> {
    const res = await fetch(`${API_BASE}/api/admin/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
    });
    if (!res.ok) {
      let errMsg = 'Şifre değiştirilemedi.';
      try {
        const data = await res.json();
        if (data.detail) errMsg = data.detail;
      } catch (_) { }
      throw new Error(errMsg);
    }
    return res.json();
  },

  async getPublicSettings(): Promise<{
    consent_text: string;
    researcher_contact: string;
    min_calibration_score: number;
    min_valid_sample_ratio: number;
    allow_mobile_devices: boolean;
  }> {
    const res = await fetch(`${API_BASE}/api/experiment/settings`);
    if (!res.ok) throw new Error('Deney ayarları alınamadı.');
    return res.json();
  },

  async getAdminSessions(
    token: string,
    filters?: {
      gender?: string;
      quality?: string;
      status?: string;
      date_from?: string;
      date_to?: string;
      video_id?: string;
      sector?: string;
    }
  ): Promise<any[]> {
    const params = new URLSearchParams();
    if (filters?.gender) params.append('gender', filters.gender);
    if (filters?.quality) params.append('quality', filters.quality);
    if (filters?.status) params.append('status', filters.status);
    if (filters?.date_from) params.append('date_from', filters.date_from);
    if (filters?.date_to) params.append('date_to', filters.date_to);
    if (filters?.video_id) params.append('video_id', filters.video_id);
    if (filters?.sector) params.append('sector', filters.sector);

    const res = await fetch(`${API_BASE}/api/admin/sessions?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(await readApiError(res, 'Oturum listesi alınamadı.'));
    return res.json();
  },

  async getSessionDetail(token: string, sessionId: string): Promise<any> {
    const res = await fetch(`${API_BASE}/api/admin/session/${sessionId}/detail`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(await readApiError(res, 'Oturum detayları alınamadı.'));
    return res.json();
  },

  async updateSessionQuality(token: string, sessionId: string, qualityStatus: string, qualityNotes?: string): Promise<any> {
    const res = await fetch(`${API_BASE}/api/admin/session/${sessionId}/quality`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ quality_status: qualityStatus, quality_notes: qualityNotes }),
    });
    if (!res.ok) throw new Error('Kalite güncellenemedi.');
    return res.json();
  },

  async deleteSession(token: string, sessionId: string): Promise<any> {
    const res = await fetch(`${API_BASE}/api/admin/session/${sessionId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('Oturum silinemedi.');
    return res.json();
  },

  async deleteAllSessions(token: string): Promise<{ deleted_sessions: number; message: string }> {
    const res = await fetch(`${API_BASE}/api/admin/sessions`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(await readApiError(res, 'Tüm katılımcı verileri silinemedi.'));
    return res.json();
  },

  async getAdminVideos(token: string): Promise<any[]> {
    const res = await fetch(`${API_BASE}/api/admin/videos`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('Videolar alınamadı.');
    return res.json();
  },

  async getAvailableVideoFiles(token: string): Promise<{ filename: string; size_bytes: number; duration_seconds: number }[]> {
    const res = await fetch(`${API_BASE}/api/admin/video-files`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(await readApiError(res, 'Video dosyaları alınamadı.'));
    return res.json();
  },

  async addAdminVideo(token: string, video: { title: string; sector: string; filename: string; duration_seconds: number }): Promise<any> {
    const res = await fetch(`${API_BASE}/api/admin/videos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(video),
    });
    if (!res.ok) throw new Error(await readApiError(res, 'Video eklenemedi.'));
    return res.json();
  },

  async syncAdminVideos(token: string): Promise<{
    added: number;
    updated: number;
    deactivated: number;
    total_active: number;
    message: string;
    videos: any[];
  }> {
    const res = await fetch(`${API_BASE}/api/admin/videos/sync`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(await readApiError(res, 'Videolar eşitlenemedi.'));
    return res.json();
  },

  async uploadAdminVideo(token: string, file: File): Promise<{ filename: string; size_bytes: number; duration_seconds: number }> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_BASE}/api/admin/videos/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    if (!res.ok) throw new Error(await readApiError(res, 'Video yüklenemedi.'));
    return res.json();
  },

  async updateAdminVideo(
    token: string,
    videoId: string,
    payload: { title?: string; sector?: string; duration_seconds?: number; is_active?: boolean; order_index?: number }
  ): Promise<any> {
    const res = await fetch(`${API_BASE}/api/admin/videos/${videoId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(await readApiError(res, 'Video güncellenemedi.'));
    return res.json();
  },

  async deleteAdminVideo(token: string, videoId: string): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/api/admin/videos/${videoId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(await readApiError(res, 'Video silinemedi.'));
    return res.json();
  },

  async getAdminSettings(token: string): Promise<{
    consent_text: string;
    researcher_contact: string;
    min_calibration_score: number;
    min_valid_sample_ratio: number;
    allow_mobile_devices: boolean;
  }> {
    const res = await fetch(`${API_BASE}/api/admin/settings`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(await readApiError(res, 'Ayarlar alınamadı.'));
    return res.json();
  },

  async updateAdminSettings(
    token: string,
    payload: {
      consent_text?: string;
      researcher_contact?: string;
      min_calibration_score?: number;
      min_valid_sample_ratio?: number;
      allow_mobile_devices?: boolean;
    }
  ): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/api/admin/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(await readApiError(res, 'Ayarlar kaydedilemedi.'));
    return res.json();
  },

  getVideoUrl(filename: string): string {
    return `${API_BASE}/data/videos/${encodeURIComponent(filename)}`;
  },

  async getHeatmapData(
    token: string,
    videoId: string,
    gender?: string,
    dateFrom?: string,
    dateTo?: string
  ): Promise<any> {
    const params = new URLSearchParams({ video_id: videoId });
    if (gender && gender !== 'all') params.append('gender', gender);
    if (dateFrom) params.append('date_from', dateFrom);
    if (dateTo) params.append('date_to', dateTo);
    const res = await fetch(`${API_BASE}/api/admin/heatmap-data?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(await readApiError(res, 'Isı haritası verisi alınamadı.'));
    return res.json();
  },

  async runAnalysis(token: string, includeGenderMl: boolean = false): Promise<any> {
    const res = await fetch(`${API_BASE}/api/admin/analysis/run?include_gender_ml=${includeGenderMl}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(await readApiError(res, 'Analiz çalıştırılamadı.'));
    return res.json();
  },

  async getAnalysisHtmlReport(token: string): Promise<string> {
    const res = await fetch(`${API_BASE}/api/admin/analysis/report/html`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(await readApiError(res, 'HTML raporu alınamadı.'));
    return res.text();
  },

  async downloadAnalysisCsv(token: string, reportType: string): Promise<Blob> {
    const res = await fetch(`${API_BASE}/api/admin/analysis/report/csv/${reportType}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(await readApiError(res, 'Analiz CSV dosyası indirilemedi.'));
    return res.blob();
  },

  async downloadExportCsv(token: string, reportType: string): Promise<Blob> {
    const res = await fetch(`${API_BASE}/api/admin/export/${reportType}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('CSV dosyası indirilemedi.');
    return res.blob();
  },
};

async function readApiError(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    return body.detail || fallback;
  } catch {
    return fallback;
  }
}
