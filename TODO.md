# Webcam Tabanlı Eye-Tracking Projesi - Geliştirme Yol Haritası (TODO)

Bu belge, `ANTIGRAVITY_EYE_TRACKING_PROMPT.md` dosyasındaki bilimsel, teknik, etik ve akademik gereksinimlere dayalı olarak hazırlanmış kapsamlı geliştirme adımlarını içerir.

---

## 📌 Faz 1: Proje Temeli, Mimari Tasarım ve Ortam Kurulumu
- [x] **1.1. Dizin Yapısının Kurulması**
  - [x] `backend/`: FastAPI uygulaması, veritabanı modelleri, analiz motoru.
  - [x] `frontend/`: React + TypeScript + Vite + Tailwind CSS uygulaması.
  - [x] `analysis/`: İstatistiksel ve makine öğrenimi modelleri için betikler.
  - [x] `scripts/`: Sentetik/demo veri üretimi ve tek komutla başlatma (run scriptleri).
  - [x] `data/`: SQLite veritabanı ve video depolama alanı.
- [x] **1.2. Backend Bağımlılıkları ve Yapılandırma**
  - [x] `requirements.txt` oluşturulması (`fastapi`, `uvicorn`, `sqlalchemy`, `pydantic`, `pandas`, `numpy`, `scipy`, `statsmodels`, `scikit-learn`, `pytest`).
  - [x] `.env.example` dosyasının hazırlanması (araştırmacı şifresi, gizli anahtarlar, portlar).
- [x] **1.3. Frontend Kurulumu ve UI Kütüphaneleri**
  - [x] Vite + React (TS) projesinin başlatılması.
  - [x] Tailwind CSS yapılandırması.
  - [x] İkonlar (Lucide-React) ve grafik kütüphanesi (Recharts / Plotly / Heatmap bileşenleri) entegrasyonu.
  - [x] MediaPipe kütüphanelerinin (`@mediapipe/tasks-vision` veya `@mediapipe/face_mesh`) eklenmesi.

---

## 📌 Faz 2: Veritabanı Şeması ve Backend Çekirdeği
- [x] **2.1. SQLite Veritabanı Modelleri (`backend/models/`)**
  - [x] `admin_users`: Parolalı giriş ve oturum yönetimi (güvenli hashleme).
  - [x] `participants`: Anonim katılımcı kimliği (`participant_id`), cinsiyet beyanı, yaş aralığı.
  - [x] `sessions`: Cihaz çözünürlüğü, tarayıcı bilgisi, onam durumu, kalibrasyon skoru, genel durum.
  - [x] `videos`: Başlık, sektör, dosya yolu/URL, süre, aktif/pasif durumu (9 başlangıç videosu).
  - [x] `trials`: Katılımcı-video eşleşmesi, gösterim sırası, tamamlanma durumu.
  - [x] `gaze_samples`: Zaman serisi ham ölçümleri (zaman damgası, bakış koordinatları, güvenilirlik, göz açıklığı vb.).
  - [x] `fixations`: Başlangıç/bitiş süresi, merkez x-y koordinatları, süre.
  - [x] `saccades`: Başlangıç/bitiş koordinatları, süre, mesafe, tahmini hız.
  - [x] `survey_responses`: Video sonrası 5'li Likert ölçekli mikro anket yanıtları.
  - [x] `quality_events`: Yüz kaybı, sekme değiştirme, düşük güvenilirlik logları.
  - [x] `derived_features`: Deneme düzeyinde türetilmiş öznitelikler (entropi, ortalama süreler vb.).
- [x] **2.2. FastAPI Uç Noktaları (REST API)**
  - [x] **Yönetici/Auth:** Giriş yapma, parola değiştirme, sistem ayarları.
  - [x] **Deney Yönetimi:** Aktif videoları çekme, katılımcı oturumu başlatma, oturum tamamlama.
  - [x] **Veri Kaydı:** Gaze sample toplu kaydı (batching), anket yanıtı kaydı, kalite olayı loglama.
  - [x] **Araştırmacı Raporları:** Oturum listesi, deneme detayları, veri kalitesi güncelleme, veri silme (GDPR/etik uyumlu).

---

## 📌 Faz 3: Eye-Tracking Motoru ve Algoritmik Çözümler
- [ ] **3.1. MediaPipe Entegrasyonu ve Landmark Tespiti**
  - [ ] Webcam video akışından göz ve iris landmark'larının gerçek zamanlı çıkarılması.
  - [ ] Göz açıklığı oranı (Eye Aspect Ratio - EAR) ile göz kırpma (blink) tespiti.
  - [ ] İris ve pupil göreli oranının hesaplanması (`relative_pupil_index`).
- [ ] **3.2. Kalibrasyon ve Regresyon Modeli**
  - [ ] 9 noktalı (3x3 grid) kalibrasyon ekranı.
  - [ ] Hedef noktada bekleme (1-1.5 sn) ve geçerli örneklerin toplanması.
  - [ ] Kişiye özel bakış regresyon modelinin (Ridge/Polynomial Regresyon) eğitilmesi.
  - [ ] Doğruluk testi ve kalite skorunun (%80 eşiği) hesaplanması; gerekirse otomatik tekrar önerisi.
- [ ] **3.3. Fiksasyon ve Sakkad Algoritmaları (I-DT / I-VT)**
  - [ ] I-DT (Dispersion-Threshold) fiksasyon tespit algoritmasının yazılması (min 100 ms).
  - [ ] Ardışık fiksasyonlar arası sakkad geçişlerinin, genlik ve hız metriklerinin türetilmesi.
  - [ ] Koordinatların ekran çözünürlüğüne göre normalize edilmesi.

---

## 📌 Faz 4: Katılımcı Arayüzü ve Deney Akışı (Frontend)
- [ ] **4.1. Onam ve Demografi Ekranı**
  - [ ] Bilgilendirilmiş onam metni ve onay kutusu (ilerleme kilidi).
  - [ ] Cinsiyet beyanı (kadın, erkek, belirtmek istemiyorum, diğer) ve yaş aralığı seçimi.
  - [ ] Rastgele anonim katılımcı kimliği (`participant_id`) üretimi.
- [ ] **4.2. Teknik Hazırlık ve Kamera Doğrulama**
  - [ ] Webcam izin denetimi.
  - [ ] Gerçek zamanlı konumlandırma yönlendirmeleri (yüz ortalama, tek yüz kontrolü, ışık durumu).
  - [ ] Denetim listesi tamamlanmadan kalibrasyona geçişin engellenmesi.
- [ ] **4.3. Kalibrasyon Deneyimi**
  - [ ] Dikkat dağıtmayan, animasyonlu 9 noktalı kalibrasyon adımı.
  - [ ] Kalite geri bildirimi ("İyi", "Orta", "Yetersiz").
- [ ] **4.4. Reklam İzleme Protokolü**
  - [ ] 9 reklam videosunun rastgele sırada (Latin Square / Random Permutation) oynatılması.
  - [ ] Tam ekran izleme alanı; sarma ve kontrollerin gizlenmesi.
  - [ ] Tarafsızlık ilkesi: Katılımcıya kesinlikle bakış imleci veya ısı haritası gösterilmemesi.
  - [ ] Sekme odağı kaybı (`visibilitychange`) ve yüz kaybı tespiti; gerektiğinde deney duraklatma.
- [ ] **4.5. Video Sonrası Mikro Anket**
  - [ ] 5'li Likert ölçeğinde dikkat ve beğeni soruları.
  - [ ] Reklam aşinalığı (Evet/Hayır/Emin değilim) ve teknik aksaklık sorusu.
- [ ] **4.6. Tamamlama ve Teşekkür Ekranı**
  - [ ] Anonim ID gösterimi ve araştırmacı iletişim bilgileri.
  - [ ] "Verilerimin silinmesini talep etmek istiyorum" bilgilendirmesi.

---

## 📌 Faz 5: Araştırmacı Yönetim Paneli
- [ ] **5.1. Kimlik Doğrulama ve Güvenlik**
  - [ ] Parolalı giriş ve ilk girişte zorunlu şifre değişimi.
  - [ ] Yalnızca `localhost`/yerel ağ erişimi kısıtlaması.
- [ ] **5.2. Video ve Deney Yönetimi**
  - [ ] Video yükleme/ekleme (başlık, sektör, süre, aktif/pasif).
  - [ ] Onam metni ve deney ayarlarının düzenlenebilmesi.
- [ ] **5.3. Katılımcı ve Oturum İnceleme**
  - [ ] Oturum listesi, filtreleme (cinsiyet beyanı, sektör, veri kalitesi).
  - [ ] Kalite durumu güncelleme ("Veri Geçerli", "İnceleme Gerekli", "Geçersiz").
  - [ ] Onay pencereli güvenli veri silme özelliği.
- [ ] **5.4. Isı Haritası (Heatmap) ve Görselleştirme**
  - [ ] Video üzerine binen dinamik koordinatlı fiksasyon ısı haritaları.
  - [ ] Kadın ve erkek katılımcı gruplarını yan yana karşılaştırma ekranı.
  - [ ] Isı haritalarını PNG olarak dışa aktarma.
  - [ ] Temel özet metrik kartları (fiksasyon süresi, pupil indeksi, göz kırpma sayısı vb.).
- [ ] **5.5. CSV Dışa Aktarma Modülü**
  - [ ] 7 temel CSV dosyasının üretilmesi (`participant_sessions`, `trial_level_features`, `gaze_samples`, `fixations`, `saccades`, `survey_responses`, `quality_report`).
  - [ ] `README_data.md` ve `data_dictionary.csv` dokümantasyonunun otomatik eklenmesi.

---

## 📌 Faz 6: Veri Analizi ve Makine Öğrenimi Modülü (`analysis/`)
- [ ] **6.1. Veri Temizleme ve Kalite Filtreleme Pipeline'ı**
  - [ ] Kalibrasyon < %80 ve geçerli örnek < %70 olan kayıtların filtrelenmesi.
- [ ] **6.2. İstatistiksel Çıkarım Betikleri**
  - [ ] Shapiro-Wilk normallik ve Levene varyans homojenliği testleri.
  - [ ] Bağımsız örneklem t-testi, tek yönlü/iki yönlü ANOVA ve MANOVA.
  - [ ] Cohen's d etki büyüklüğü hesaplamaları, p-değerleri ve güven aralıkları.
- [ ] **6.3. Makine Öğrenimi ile Dikkat Sınıflandırması**
  - [ ] Öz-bildirim dikkat puanından hedef etiket oluşturma (Düşük: 1-2, Orta: 3, Yüksek: 4-5).
  - [ ] Veri sızıntısını önlemek için katılımcı bazlı bölünme (`GroupKFold` / `GroupShuffleSplit`).
  - [ ] Random Forest ve SVM modelleri (`GridSearchCV` ile hiperparametre optimizasyonu).
  - [ ] Metriklerin üretilmesi: Doğruluk, Macro F1, Confusion Matrix, Sınıflandırma Raporu.
- [ ] **6.4. Raporlama**
  - [ ] Analiz sonuçlarını içeren otomatik HTML ve CSV rapor çıktıları üretimi.

---

## 📌 Faz 7: Testler, Demo Veri ve Dokümantasyon
- [ ] **7.1. Sentetik / Demo Veri Üreteci (`scripts/generate_mock_data.py`)**
  - [ ] Gerçek kameraya ihtiyaç duymadan 64 katılımcılık gerçekçi göz izleme ve anket verisi üretimi.
  - [ ] Tüm arayüz ve analiz modüllerinin doğrulanabilmesi.
- [ ] **7.2. Otomatik Testler (Birim ve Entegrasyon Testleri)**
  - [ ] I-DT fiksasyon algoritması doğrulaması.
  - [ ] Sakkad hesaplamaları ve metrik doğrulaması.
  - [ ] Veri kalite filtrelerinin testi.
  - [ ] CSV dışa aktarma çıktılarının doğruluğu.
- [ ] **7.3. Dokümantasyon ve Çalıştırma Betikleri**
  - [ ] `run_app.bat` / PowerShell başlatma betikleri (Windows tek tıkla çalıştırma).
  - [ ] Kapsamlı `README.md` (Kurulum, Mimari, Bilimsel Sınırlılıklar, Sorun Giderme).
