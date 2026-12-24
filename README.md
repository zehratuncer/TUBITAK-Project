# Webcam Tabanlı Eye-Tracking & Nöropazarlama Araştırma Platformu

Akademik nöropazarlama araştırmalarında katılımcıların reklam videolarına yönelik görsel dikkat örüntülerini standart bir webcam aracılığıyla ölçen, istatistiksel analiz ve makine öğrenimi modülleri içeren, **tamamen yerelde (offline) çalışabilen** tam kapsamlı bir araştırma yazılımıdır.

> [!NOTE]
> **Veri Gizliliği ve Açık Kaynak Notu:** Bu depoda hiçbir gerçek katılımcı verisi, veritabanı kaydı, analiz raporu veya reklam videosu yer almaz. Kendi deneyinizi yürütmek için reklam videolarınızı `data/videos/` klasörüne ekleyebilir veya yönetim panelinden yükleyebilirsiniz.

---

## İçindekiler

1. [Bilimsel Amaç ve Özellikler](#bilimsel-amaç-ve-özellikler)
2. [Bilimsel ve Etik Sınırlılıklar](#bilimsel-ve-etik-sınırlılıklar)
3. [Proje Yapısı](#proje-yapısı)
4. [Teknoloji Yığını](#teknoloji-yığını)
5. [Kurulum ve Çalıştırma](#kurulum-ve-çalıştırma)
6. [Reklam Videolarının Eklenmesi](#reklam-videolarının-eklenmesi)
7. [Katılımcı Akışı ve Protokol](#katılımcı-akışı-ve-protokol)
8. [Araştırmacı Yönetim Paneli](#araştırmacı-yönetim-paneli)
9. [Veri Şeması ve CSV Dışa Aktarım](#veri-şeması-ve-csv-dışa-aktarım)
10. [Veri Analizi ve Makine Öğrenimi Modülü](#veri-analizi-ve-makine-öğrenimi-modülü)
11. [Sentetik Veri Üretimi ve Testler](#sentetik-veri-üretimi-ve-testler)
12. [Sorun Giderme](#sorun-giderme)

---

## Bilimsel Amaç ve Özellikler

Platform, gönüllü katılımcıların farklı sektörlere ait reklam videolarını izlerken sergiledikleri görsel dikkat örüntülerini ölçmek ve analiz etmek üzere tasarlanmıştır:

- **Çevrimdışı (Offline) Yüz ve Göz Takibi:** MediaPipe Face Landmarker modeli (`face_landmarker.task`) ve WASM dosyaları proje içinde yerel olarak paketlenmiştir (`frontend/public/mediapipe/`); deney esnasında internet bağlantısı gerekmez.
- **9 Noktalı Kalibrasyon:** 3×3 ızgara üzerinde polinom/ridge regresyon tabanlı kişiye özel bakış tahmini kalibrasyonu (varsayılan kalite eşiği **%60**, yönetim panelinden yapılandırılabilir).
- **Göz Hareketi Algoritmaları:**
  - **I-DT (Identification by Dispersion-Threshold):** Fiksasyon tespiti (min. 100 ms, 65 px dağılım eşiği).
  - **Sakkad Analizi:** Ardışık fiksasyonlar arası mesafe, süre ve anlık hız ($px/s$).
  - **Göz Kırpma (Blink):** EAR (Eye Aspect Ratio) tabanlı göz açıklığı takibi ve dakikadaki kırpma sayısı.
  - **Göreli Pupil İndeksi:** Normalleştirilmiş iris-pupil oranı (`relative_pupil_index`).
  - **Uzamsal Dağılım:** Bakış entropisi (`gaze_entropy`) ve ekran merkez odaklanma oranı.

---

## Bilimsel ve Etik Sınırlılıklar

> [!IMPORTANT]
> 1. **Tanı veya Duygu Tespiti Yapılmaz:** Sistem tıbbi tanı, biyometrik kimlik doğrulama veya duygu analizi amacıyla kullanılamaz.
> 2. **Cinsiyet Kameradan Tahmin Edilmez:** Cinsiyet bilgisi yalnızca katılımcının onam formundaki kendi öz-beyanıyla (*kadın, erkek, belirtmek istemiyorum, diğer*) alınır.
> 3. **Ham Video Kaydedilmez:** Katılımcının webcam görüntüsü hiçbir koşulda sunucuya gönderilmez veya diske kaydedilmez; yalnızca tarayıcıda gerçek zamanlı işlenen anonim sayısal ölçümler saklanır.
> 4. **Milimetrik Pupil Ölçümü Yapılamaz:** Standart webcam çözünürlüğü ve ortam ışığı değişkenliği nedeniyle pupil çapı milimetre cinsinden ölçülmez; bunun yerine **normalleştirilmiş göreli pupil indeksi** hesaplanır.
> 5. **Öz-Bildirim ve Göz Takip Ayrımı:** Video sonrası mikro anketteki dikkat puanı öz-bildirimdir; göz hareketlerinden türetilen objektif metriklerle birbirinin yerine geçmez.

---

## Proje Yapısı

```text
TUBITAK-Project/
├── backend/                 # FastAPI REST API, SQLAlchemy modelleri, göz metrik algoritmaları ve testler
│   ├── algorithms/          # I-DT fiksasyon, sakkad ve deneme işleme motoru
│   ├── routers/             # auth, experiment, admin ve analysis uç noktaları
│   └── tests/               # Pytest birim ve entegrasyon testleri
├── frontend/                # React + TypeScript + Vite + Tailwind CSS arayüzü
│   ├── public/mediapipe/    # Offline MediaPipe WASM ve face_landmarker.task dosyaları
│   └── src/
│       ├── components/      # Katılımcı deney ekranları ve Araştırmacı Yönetim Paneli
│       └── services/        # Eye-tracking motoru, kalibrasyon modeli, fiksasyon dedektörü, API istemcisi
├── analysis/                # Veri temizleme, istatistiksel testler, ML sınıflandırma ve HTML/CSV raporlayıcı
├── scripts/                 # Sentetik/demo veri üretici (generate_mock_data.py)
├── data/                    # Yerel SQLite veritabanı ve reklam videoları (.gitignore ile korunur)
│   └── videos/              # Deneyde gösterilecek reklam videoları (.mp4, .webm, .mov)
├── .env.example             # Örnek ortam değişkenleri şablonu
├── run_app.bat              # Windows Batch tek tıkla başlatıcı
└── run_app.ps1              # Windows PowerShell başlatıcı
```

---

## Teknoloji Yığını

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, Lucide Icons, Recharts, Canvas tabanlı Isı Haritası (Heatmap).
- **Bilgisayarlı Görü & Göz Takibi:** `@mediapipe/tasks-vision` (MediaPipe Face Landmarker — yerel WASM/WebGL).
- **Backend:** Python FastAPI, SQLAlchemy 2, SQLite (WAL modu), Pydantic v2, Passlib/Bcrypt, JWT (`python-jose`).
- **Veri Analizi & Makine Öğrenimi:** `pandas`, `numpy`, `scipy`, `statsmodels`, `scikit-learn` (`GroupKFold`, `GridSearchCV`, Random Forest, SVM).

---

## Kurulum ve Çalıştırma

### Gereksinimler
- Windows 10/11 (veya Linux/macOS üzerinde manuel çalıştırma)
- Python 3.10+
- Node.js 18+

### 1. Depoyu Klonlayın ve Ortam Dosyasını Hazırlayın
```powershell
git clone https://github.com/zehratuncer/TUBITAK-Project.git
cd TUBITAK-Project
copy .env.example .env
```
> **Güvenlik:** Üretim veya gerçek deney ortamında `.env` dosyasındaki `SECRET_KEY` ve varsayılan yönetici bilgilerini mutlaka güncelleyin. `.env` dosyası `.gitignore` içindedir ve GitHub'a gönderilmez.

### 2. Bağımlılıkları Kurun
```powershell
# Backend bağımlılıkları
pip install -r backend/requirements.txt

# Frontend bağımlılıkları
cd frontend
npm install
cd ..
```

### 3. Uygulamayı Başlatın

**Windows'ta Tek Komutla:**
- Batch betiği ile: `run_app.bat` dosyasına çift tıklayın veya terminalde `run_app.bat` çalıştırın.
- PowerShell ile:
  ```powershell
  .\run_app.ps1
  ```

**Manuel Başlatma (Tüm İşletim Sistemleri):**
```powershell
# Terminal 1 — Backend (Port 8000)
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload

# Terminal 2 — Frontend (Port 5173)
cd frontend
npm run dev
```

### Erişim Adresleri
- **Katılımcı Deney Arayüzü:** http://localhost:5173
- **Araştırmacı Yönetim Paneli:** http://localhost:5173/admin/login
  - *Varsayılan Kullanıcı:* `admin`
  - *Varsayılan Parola:* `admin123` *(İlk girişte zorunlu şifre değişikliği istenir)*
- **FastAPI OpenAPI / Swagger Belgeleri:** http://localhost:8000/docs

---

## Reklam Videolarının Eklenmesi

Projede telif ve gizlilik nedeniyle örnek reklam videoları bulunmaz. Deneyde kullanılacak videoları iki yöntemden biriyle ekleyebilirsiniz:

1. **Yönetim Panelinden Yükleme:** `http://localhost:5173/admin/login` adresinden giriş yapıp **Videolar** sekmesinden `.mp4`, `.webm` veya `.mov` dosyalarınızı doğrudan yükleyin.
2. **Klasöre Kopyalama:** Video dosyalarınızı `data/videos/` klasörüne yerleştirin. Backend başlatıldığında veya yönetim panelindeki **Videoları Eşitle (Sync)** butonuna tıklandığında dosyalar otomatik olarak taranır; süre ve dosya adından sektör bilgisi çıkarılarak veritabanına eklenir.

---

## Katılımcı Akışı ve Protokol

1. **Bilgilendirilmiş Onam ve Demografi:** Araştırma amacı, veri gizliliği, gönüllülük esası, onay kilidi ile cinsiyet beyanı ve yaş aralığı seçimi.
2. **Teknik Hazırlık ve Kamera Kontrolü:** Webcam izni, ortam aydınlatması ölçümü, tek yüz ve yüz ortalama doğrulaması.
3. **9 Noktalı Kalibrasyon:** Ekrandaki hedeflere odaklanma, regresyon modeli eğitimi ve doğruluk skoru hesaplama (varsayılan eşik: %60; gerekirse tekrar kalibrasyon).
4. **Reklam İzleme Protokolü:** Aktif reklam videolarının rastgele sırada tam ekranda izlenmesi. Tarafsızlık gereği katılımcıya bakış imleci veya ısı haritası gösterilmez; sekme değişikliği (`visibilitychange`) ve yüz kaybı kalite olayı olarak kaydedilir.
5. **Video Sonrası Mikro Anket:** Her video sonrası 5'li Likert ölçeğinde dikkat, beğeni, aşinalık ve teknik sorun soruları.
6. **Tamamlama:** Anonim katılımcı kodu (`P-XXXXX`) ve veri silme talep bilgilendirmesi.

---

## Araştırmacı Yönetim Paneli

JWT korumalı yönetim paneli 7 sekmeden oluşur:

- **Oturumlar:** Tarih, cinsiyet ve kalite durumuna göre filtreleme; oturum ve deneme detaylarını inceleme; kalite etiketi güncelleme; tekil veya toplu kalıcı silme.
- **Videolar:** Video yükleme, `data/videos/` senkronizasyonu, başlık/sektör/süre düzenleme ve aktif/pasif yönetimi.
- **Isı Haritası (Heatmap):** Video üzerinde birikimli veya zaman çizelgesiyle senkronize bakış yoğunluğu haritası, tarih/cinsiyet filtreleri ve kadın–erkek yan yana karşılaştırma görünümü.
- **Analiz & ML:** Tek tıkla istatistiksel analiz ve ML pipeline çalıştırma, HTML raporu görüntüleme ve istatistiksel CSV tablolarını indirme.
- **Dışa Aktarım (CSV):** Ham ve türetilmiş deney verilerini ayrı CSV dosyaları ve veri sözlüğü olarak indirme.
- **Ayarlar:** Onam metnini düzenleme; minimum kalibrasyon skoru (%) ve minimum geçerli örnek oranı (%) kalite eşiklerini dinamik olarak güncelleme.
- **Güvenlik:** İlk kurulumda zorunlu parola değiştirme ve yönetici parolası güncelleme.

---

## Veri Şeması ve CSV Dışa Aktarım

Yönetim panelindeki **Dışa Aktarım** sekmesinden aşağıdaki CSV dosyaları indirilebilir:

| CSV Dosyası | Açıklama |
|---|---|
| `participant_sessions.csv` | Anonim katılımcı kodu, demografi, oturum durumu, kalibrasyon skoru, cihaz ve tarayıcı bilgisi. |
| `trial_level_features.csv` | Deneme bazında fiksasyon sayıları, ortalama süreler, sakkad hızları, pupil indeksi ve bakış entropisi. |
| `gaze_samples.csv` | Zaman damgalı ham bakış koordinatları (`px` ve normalize), EAR ve güvenilirlik skorları. |
| `fixations.csv` | I-DT algoritmasıyla tespit edilen fiksasyonların başlangıç, bitiş, süre ve koordinatları. |
| `saccades.csv` | Ardışık fiksasyonlar arası sakkad mesafeleri (`px`), süreleri ve tahmini hızları (`px/s`). |
| `survey_responses.csv` | Her reklam sonrası Likert dikkat, beğeni, aşinalık puanları ve teknik sorun bildirimi. |
| `quality_report.csv` | Düşük güvenilirlik, sekme değiştirme (`tab_hidden`) ve yüz kaybı olay kayıtları. |
| `data_dictionary.csv` | Dışa aktarılan tablolar ve sütun açıklamalarını içeren veri sözlüğü. |

---

## Veri Analizi ve Makine Öğrenimi Modülü

Analiz pipeline'ı yönetim panelinden veya komut satırından çalıştırılabilir:

```powershell
python -m analysis.run_analysis
```

İsteğe bağlı parametreler:
```powershell
# Harici CSV dosyasından analiz çalıştırma
python -m analysis.run_analysis --csv path/to/data.csv --output analysis/reports

# Cinsiyet bilgisini ML modeline deneysel olarak dahil etme
python -m analysis.run_analysis --include-gender-ml
```

### Pipeline Adımları
- **Denetlenebilir Kalite Filtresi:** Kalibrasyon skoru < %60 veya geçerli örnek oranı < %70 (veya Ayarlar'da tanımlı özel eşikler) olan kayıtlar dışlanır ve dışlama gerekçeleri denetim günlüğüne yazılır.
- **İstatistiksel Testler:** Shapiro-Wilk normallik, Levene varyans homojenliği, Student's / Welch's t-testi, Cohen's $d$ etki büyüklüğü, ANOVA (Sektör × Cinsiyet), MANOVA ve anket tercih analizleri.
- **Makine Öğrenimi:** Katılımcı bazlı bölünme (`GroupKFold`) ile veri sızıntısını önleyen, `GridSearchCV` destekli Random Forest ve SVM dikkat sınıflandırıcıları (Doğruluk, Macro F1, Confusion Matrix).
- **Rapor Çıktıları:** `analysis/reports/analysis_report.html` ve ilgili istatistik/ML CSV dosyaları (otomatik olarak `.gitignore` ile gizlenir).

---

## Sentetik Veri Üretimi ve Testler

Fiziksel kamera veya gerçek katılımcı olmadan sistemi ve analiz modülünü test etmek için 64 katılımcılık sentetik veri üretebilirsiniz:

```powershell
python scripts/generate_mock_data.py
```

Otomatik backend ve analiz testlerini çalıştırmak için (testler geçici izole bir SQLite veritabanı kullanır, canlı veritabanına dokunmaz):

```powershell
python -m pytest backend/tests/ -v
```

Frontend derleme ve lint kontrolü:
```powershell
cd frontend
npm run lint
npm run build
```

---

## Sorun Giderme

- **Kamera Açılmıyor / İzin Hatası:** Tarayıcının `localhost` için kamera izni verdiğinden ve kameranın başka bir uygulama tarafından kullanılmadığından emin olun.
- **Kalibrasyon Skoru Düşük Çıkıyor:** Yüzünüzün homojen aydınlatıldığından emin olun; ekrana yaklaşık 50–60 cm mesafede, göz hizasında ve başınızı sabit tutarak kalibrasyon yapın.
- **Veritabanını Sıfırlamak:** `data/eyetracking.db` (ve varsa `data/eyetracking.db-wal`, `data/eyetracking.db-shm`) dosyalarını silip backend'i yeniden başlattığınızda şema, varsayılan yönetici ve `data/videos/` klasöründeki videolar otomatik yeniden oluşturulur.
