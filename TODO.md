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
- [x] **3.1. MediaPipe Entegrasyonu ve Landmark Tespiti**
  - [x] Webcam video akışından göz ve iris landmark'larının gerçek zamanlı çıkarılması.
  - [x] Göz açıklığı oranı (Eye Aspect Ratio - EAR) ile göz kırpma (blink) tespiti.
  - [x] İris ve pupil göreli oranının hesaplanması (`relative_pupil_index`).
- [x] **3.2. Kalibrasyon ve Regresyon Modeli**
  - [x] 9 noktalı (3x3 grid) kalibrasyon ekranı.
  - [x] Hedef noktada bekleme (1-1.5 sn) ve geçerli örneklerin toplanması.
  - [x] Kişiye özel bakış regresyon modelinin (Ridge/Polynomial Regresyon) eğitilmesi.
  - [x] Doğruluk testi ve kalite skorunun (%80 eşiği) hesaplanması; gerekirse otomatik tekrar önerisi.
- [x] **3.3. Fiksasyon ve Sakkad Algoritmaları (I-DT / I-VT)**
  - [x] I-DT (Dispersion-Threshold) fiksasyon tespit algoritmasının yazılması (min 100 ms).
  - [x] Ardışık fiksasyonlar arası sakkad geçişlerinin, genlik ve hız metriklerinin türetilmesi.
  - [x] Koordinatların ekran çözünürlüğüne göre normalize edilmesi.

---

## 📌 Faz 4: Katılımcı Arayüzü ve Deney Akışı (Frontend)
- [x] **4.1. Onam ve Demografi Ekranı**
  - [x] Bilgilendirilmiş onam metni ve onay kutusu (ilerleme kilidi).
  - [x] Cinsiyet beyanı (kadın, erkek, belirtmek istemiyorum, diğer) ve yaş aralığı seçimi.
  - [x] Rastgele anonim katılımcı kimliği (`participant_id`) üretimi.
- [x] **4.2. Teknik Hazırlık ve Kamera Doğrulama**
  - [x] Webcam izin denetimi.
  - [x] Gerçek zamanlı konumlandırma yönlendirmeleri (yüz ortalama, tek yüz kontrolü, ışık durumu).
  - [x] Denetim listesi tamamlanmadan kalibrasyona geçişin engellenmesi.
- [x] **4.3. Kalibrasyon Deneyimi**
  - [x] Dikkat dağıtmayan, animasyonlu 9 noktalı kalibrasyon adımı.
  - [x] Kalite geri bildirimi ("İyi", "Orta", "Yetersiz").
- [x] **4.4. Reklam İzleme Protokolü**
  - [x] 9 reklam videosunun rastgele sırada (Latin Square / Random Permutation) oynatılması.
  - [x] Tam ekran izleme alanı; sarma ve kontrollerin gizlenmesi.
  - [x] Tarafsızlık ilkesi: Katılımcıya kesinlikle bakış imleci veya ısı haritası gösterilmemesi.
  - [x] Sekme odağı kaybı (`visibilitychange`) ve yüz kaybı tespiti; gerektiğinde deney duraklatma.
- [x] **4.5. Video Sonrası Mikro Anket**
  - [x] 5'li Likert ölçeğinde dikkat ve beğeni soruları.
  - [x] Reklam aşinalığı (Evet/Hayır/Emin değilim) ve teknik aksaklık sorusu.
- [x] **4.6. Tamamlama ve Teşekkür Ekranı**
  - [x] Anonim ID gösterimi ve araştırmacı iletişim bilgileri.
  - [x] "Verilerimin silinmesini talep etmek istiyorum" bilgilendirmesi.

---

## 📌 Faz 5: Araştırmacı Yönetim Paneli
- [x] **5.1. Kimlik Doğrulama ve Güvenlik**
  - [x] Parolalı giriş ve ilk girişte zorunlu şifre değişimi.
  - [x] Yalnızca `localhost`/yerel ağ erişimi kısıtlaması.
- [x] **5.2. Video ve Deney Yönetimi**
  - [x] Video yükleme/ekleme (başlık, sektör, süre, aktif/pasif).
  - [x] Onam metni ve deney ayarlarının düzenlenebilmesi.
- [x] **5.3. Katılımcı ve Oturum İnceleme**
  - [x] Oturum listesi, filtreleme (cinsiyet beyanı, sektör, veri kalitesi).
  - [x] Kalite durumu güncelleme ("Veri Geçerli", "İnceleme Gerekli", "Geçersiz").
  - [x] Onay pencereli güvenli veri silme özelliği.
- [x] **5.4. Isı Haritası (Heatmap) ve Görselleştirme**
  - [x] Video üzerine binen dinamik koordinatlı fiksasyon ısı haritaları.
  - [x] Kadın ve erkek katılımcı gruplarını yan yana karşılaştırma ekranı.
  - [x] Isı haritalarını PNG olarak dışa aktarma.
  - [x] Temel özet metrik kartları (fiksasyon süresi, pupil indeksi, göz kırpma sayısı vb.).
- [x] **5.5. CSV Dışa Aktarma Modülü**
  - [x] 7 temel CSV dosyasının üretilmesi (`participant_sessions`, `trial_level_features`, `gaze_samples`, `fixations`, `saccades`, `survey_responses`, `quality_report`).
  - [x] `README_data.md` ve `data_dictionary.csv` dokümantasyonunun otomatik eklenmesi.

---

## 📌 Faz 6: Veri Analizi ve Makine Öğrenimi Modülü (`analysis/`)
- [x] **6.1. Veri Temizleme ve Kalite Filtreleme Pipeline'ı**
  - [x] Kalibrasyon < %80 ve geçerli örnek < %70 olan kayıtların filtrelenmesi.
- [x] **6.2. İstatistiksel Çıkarım Betikleri**
  - [x] Shapiro-Wilk normallik ve Levene varyans homojenliği testleri.
  - [x] Bağımsız örneklem t-testi, tek yönlü/iki yönlü ANOVA ve MANOVA.
  - [x] Cohen's d etki büyüklüğü hesaplamaları, p-değerleri ve güven aralıkları.
- [x] **6.3. Makine Öğrenimi ile Dikkat Sınıflandırması**
  - [x] Öz-bildirim dikkat puanından hedef etiket oluşturma (Düşük: 1-2, Orta: 3, Yüksek: 4-5).
  - [x] Veri sızıntısını önlemek için katılımcı bazlı bölünme (`GroupKFold` / `GroupShuffleSplit`).
  - [x] Random Forest ve SVM modelleri (`GridSearchCV` ile hiperparametre optimizasyonu).
  - [x] Metriklerin üretilmesi: Doğruluk, Macro F1, Confusion Matrix, Sınıflandırma Raporu.
- [x] **6.4. Raporlama**
  - [x] Analiz sonuçlarını içeren otomatik HTML ve CSV rapor çıktıları üretimi.

---

## 📌 Faz 7: Testler, Demo Veri ve Dokümantasyon
- [x] **7.1. Sentetik / Demo Veri Üreteci (`scripts/generate_mock_data.py`)**
  - [x] Gerçek kameraya ihtiyaç duymadan 64 katılımcılık gerçekçi göz izleme ve anket verisi üretimi.
  - [x] Tüm arayüz ve analiz modüllerinin doğrulanabilmesi.
- [x] **7.2. Otomatik Testler (Birim ve Entegrasyon Testleri)**
  - [x] I-DT fiksasyon algoritması doğrulaması.
  - [x] Sakkad hesaplamaları ve metrik doğrulaması.
  - [x] Veri kalite filtrelerinin testi.
  - [x] CSV dışa aktarma çıktılarının doğruluğu.
- [x] **7.3. Dokümantasyon ve Çalıştırma Betikleri**
  - [x] `run_app.bat` / PowerShell başlatma betikleri (Windows tek tıkla çalıştırma).
  - [x] Kapsamlı `README.md` (Kurulum, Mimari, Bilimsel Sınırlılıklar, Sorun Giderme).

---

## 🔧 Fixlenecek Yeni Görevler

> Bu görevler, gerçek reklam videoları eklenmeden ve katılımcı verisi toplamaya başlanmadan önce tamamlanmalıdır.

- [x] **F1 - Gerçek deney verisinden metrik üretimi**
  - [x] Her video denemesi tamamlandığında kaydedilen ham bakış örneklerinden fiksasyon ve sakkadları hesapla.
  - [x] `valid_samples_ratio`, kalite olayları ve tüm `derived_features` alanlarını gerçek oturum için kaydet.
  - [x] Kalite eşiği altında kalan denemeleri açıklanabilir dışlama nedenleriyle işaretle.

- [x] **F2 - CSV dışa aktarma düzeltmeleri**
  - [x] `trial_level_features.csv` alan adlarını `DerivedFeature` veri modeliyle eşleştir.
  - [x] Yönetici yetkilendirmesiyle CSV indirmeyi `fetch` ve Blob kullanarak çalışır hale getir.
  - [x] Heatmap ve CSV sorgularındaki sessiz kayıt sınırlarını kaldır veya sayfalama/eksiksiz dışa aktarma uygula.

- [ ] **F3 - Gerçek reklam videolarının eklenmesi ve sunulması**
  - [x] Öğretmen ve araştırma ekibi tarafından hazırlanacak reklam videolarını `data/videos/` klasörüne ekle.
  - [x] Backend'in video klasörünü güvenli statik kaynak olarak sunmasını sağla.
  - [x] Video ekleme paneline mevcut dosyayı seçme, dosya türü ve süre doğrulaması ekle.
  - [ ] Her videonun 15-30 saniye, oynatılabilir ve doğru sektörle eşleştiğini pilot testte doğrula.

- [x] **F4 - Bilimsel ölçüm ve kalibrasyon doğruluğu**
  - [x] Kalibrasyon değerlendirmesinde sabit 1920x1080 yerine katılımcının gerçek ekran çözünürlüğünü kullan.
  - [x] Göreli pupil indeksini göz açıklığından ayır; güvenilir bir iris/pupil oranı elde edilemiyorsa metriği devre dışı bırak ve raporda sınırlılığı belirt.
  - [x] Işık yeterliliği ve çoklu yüz kontrollerini gerçek ölçümlere dayandır.

- [x] **F5 - Deney protokolü ve güvenlik uyumu**
  - [x] Yaş grubu seçeneklerini yalnızca 18-45 aralığıyla sınırla.
  - [x] İlk girişte parola değişimini yalnızca uyarı değil, panel erişimi için zorunlu kıl.
  - [x] Tam API uçtan uca testinin takılma nedenini düzelt; katılımcı kaydı, veri kaydı, anket, tamamlanma ve yönetici dışa aktarımı tek akışta test et.

- [ ] **F6 - Gerçek video ve pilot test öncesi kabul kontrolü**
  - [ ] Boş/eksik video dosyasında demo zamanlayıcısına geçmek yerine deneyi başlatmayı engelle ve açık hata mesajı göster.
  - [ ] En az 3-5 gönüllü ile pilot çalışma yap; kalibrasyon, video oynatma, veri kaydı, CSV ve analiz raporunu uçtan uca doğrula.
  - [ ] Pilot verisini gerçek araştırma veri setinden ayrı tut ve resmî veri toplamadan önce temizle.

---

## 🔍 Denetim Bulguları (Prompt / README / TODO Uyumluluk Eksikleri)

> Aşağıdaki maddeler `ANTIGRAVITY_EYE_TRACKING_PROMPT.md`, `README.md` ve mevcut kod tabanının karşılaştırılması sonucu tespit edilmiştir.

- [ ] **A1 - Deney Protokolü & Video Uyumluluğu**
  - [ ] `experiment_router.py` içinde videoların katılımcıya **rastgele sırada** (oturum boyunca sabit kalacak şekilde) sunulmasını geri etkinleştir (şu an `order_index` ile sabit sırada oynatılıyor; Prompt & README rastgele sıra ister).
  - [ ] `data/videos/kulaklik_Reklami.mp4` şu an 10 saniye; 15-30 saniye protokol standardına uyacak şekilde güncelle veya protokol dokümanında süreyi netleştir.
  - [ ] Kalibrasyon ekranında (`CalibrationScreen.tsx`) her nokta için yalnızca 1.5 sn beklemek yerine yeterli geçerli yüz/bakış örneği toplanana kadar ilerlememe kontrolü ekle.

- [ ] **A2 - Araştırmacı Yönetim Paneli Eksikleri (Faz 5'te `[x]` işaretli olup kısmen eksik kalanlar)**
  - [ ] **Oturum Detay Görüntüleme:** Oturum listesinde bir satıra tıklandığında denemeleri, kalite olaylarını ve anket yanıtlarını gösteren detay modalı/ekranı ekle.
  - [ ] **Gelişmiş Filtreleme:** Oturum listesine tarih aralığı, video ve sektör filtreleri; ısı haritasına tarih aralığı ve `diğer / belirtmek istemiyorum` filtreleri ekle.
  - [ ] **Yan Yana Isı Haritası Karşılaştırması:** Kadın ve erkek gruplarının ısı haritalarını yan yana göster; her grup için katılımcı sayısını, geçerli veri oranını, fiksasyon süresi/sayısını, göz kırpma sayısını ve yetersiz örneklem uyarısını ekle.
  - [ ] **Video Aktif/Pasif ve Düzenleme:** Yönetim panelinden mevcut videoları aktif/pasif yapma, başlık/sektör/süre düzenleme ve silme kontrolleri ekle.
  - [ ] **Dinamik Deney & Sistem Ayarları:** Onam metni, araştırmacı iletişim bilgisi (`CompletionScreen.tsx`), kalite eşikleri (`%80` / `%70`) ve mobil cihaz izin ayarını yönetim panelinden düzenlenebilir hale getir.
  - [ ] **Kalite Durumu Değişiklik Geçmişi (Audit Log):** Araştırmacının oturum kalite statüsünü değiştirdiğinde kim/ne zaman/neden değiştirdiğini veritabanında kayıt altına al.
  - [ ] **Analiz & ML Sekmesi:** Hazır olan `/api/admin/analysis/run`, `/report/html` ve `/report/csv/{type}` uç noktalarını `AdminDashboard.tsx` arayüzüne bağla (`README.md` admin panelinden tetiklenebildiğini belirtiyor).

- [ ] **A3 - Katılımcı Arayüzü & Yönlendirme Eksikleri**
  - [ ] **Mobil Cihaz Uyarısı:** Mobil tarayıcı algılandığında `"ölçüm kalitesi daha düşük olabilir"` uyarısı ve masaüstü/laptop önerisi göster (ayarlardan mobil erişimi kapatma seçeneğiyle).
  - [ ] **`/admin/login` Rota Desteği:** `README.md` ve `run_app.bat` içinde verilen `http://localhost:5173/admin/login` adresine doğrudan gidildiğinde yönetici giriş ekranının açılmasını sağla.

- [ ] **A4 - Test İzolasyonu & Dokümantasyon Tutarsızlıkları**
  - [ ] `backend/tests/test_api.py` testlerini canlı `data/eyetracking.db` yerine izole geçici bir SQLite test veritabanında çalıştır (şu an test çalıştırıldığında gerçek DB'ye sahte katılımcı ekliyor).
  - [ ] `README.md` (satır 161) içindeki hatalı `backend/eye_tracking.db` yolunu gerçek yol olan `data/eyetracking.db` olarak düzelt.

