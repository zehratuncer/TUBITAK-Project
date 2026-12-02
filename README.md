# 🎯 Webcam Tabanlı Eye-Tracking & Nöropazarlama Araştırma Platformu

Bu proje; akademik nöropazarlama araştırmalarında kadın ve erkek katılımcıların reklam videolarına yönelik görsel dikkat örüntülerini standart webcam donanımı aracılığıyla ölçen, veri analizi ve makine öğrenimi modelleri içeren, yerelde çalışan tam kapsamlı bir araştırma yazılımıdır.

---

## 📑 İçindekiler
1. [Bilimsel Amaç ve Araştırma Kapsamı](#-bilimsel-amaç-ve-araştırma-kapsamı)
2. [Sistem Mimarisi ve Teknoloji Yığını](#-sistem-mimarisi-ve-teknoloji-yığını)
3. [Bilimsel ve Etik Sınırlılıklar](#-bilimsel-ve-etik-sınırlılıklar)
4. [Kurulum ve Windows'ta Tek Tıkla Çalıştırma](#-kurulum-ve-windowsta-tek-tıkla-çalıştırma)
5. [Katılımcı Akışı ve Protokol](#-katılımcı-akışı-ve-protokol)
6. [Araştırmacı Yönetim Paneli](#-araştırmacı-yönetim-paneli)
7. [Veri Şeması ve CSV Sözlüğü](#-veri-şeması-ve-csv-sözlüğü)
8. [Veri Analizi ve Makine Öğrenimi Modülü](#-veri-analizi-ve-makine-öğrenimi-modülü)
9. [Sentetik Veri Üretimi ve Testler](#-sentetik-veri-üretimi-ve-testler)
10. [Sorun Giderme (Troubleshooting)](#-sorun-giderme-troubleshooting)

---

## 🔬 Bilimsel Amaç ve Araştırma Kapsamı

Nöropazarlama araştırmasında 18-45 yaş aralığında 64 gönüllü katılımcının 9 reklam videosunu (kozmetik, teknoloji, gıda-içecek sektörleri) izlerken sergilediği görsel dikkat örüntülerini ölçmek:
- **Kalibrasyon:** 9 noktalı (3x3 grid) polinom/ridge regresyon tabanlı kişiye özel bakış kalibrasyonu.
- **Göz Hareketi Algoritmaları:** 
  - **I-DT (Identification by Dispersion-Threshold):** Fiksasyon tespiti (eşik: min 100 ms, 65 px dağılım).
  - **Sakkad Analizi:** Ardışık fiksasyonlar arası mesafe, süre ve anlık hız ($px/s$).
  - **Göz Kırpma (Blink):** EAR (Eye Aspect Ratio) ile göz açıklığı takibi.
  - **Göreli Pupil İndeksi:** Normalleştirilmiş iris-pupil oranı ($relative\_pupil\_index$).

---

## 🏛 Sistem Mimarisi ve Teknoloji Yığını

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons.
- **Göz Takip & Computer Vision:** MediaPipe Face Mesh / Face Landmarker (WebAssembly/WebGL).
- **Backend API:** Python FastAPI, SQLAlchemy, SQLite, Pydantic, Passlib/Bcrypt, JWT.
- **Veri Analizi & ML:** pandas, numpy, scikit-learn (`GroupKFold`, `GridSearchCV`, `RandomForest`, `SVM`), scipy (`stats.shapiro`, `stats.levene`, `stats.ttest_ind`), statsmodels (`ANOVA`, `MANOVA`).
- **Görselleştirme:** Isı Haritası (Canvas tabanlı dinamik heatmap), Recharts.

---

## ⚖️ Bilimsel ve Etik Sınırlılıklar

> [!IMPORTANT]
> 1. **Tanı veya Duygu Tespiti Yapılmaz:** Sistem tanı, biyometrik kimlik doğrulama veya duygu tespiti amacıyla kullanılamaz.
> 2. **Cinsiyet Kamera Görüntüsünden Tahmin Edilmez:** Katılımcı cinsiyet bilgisini onam formunda kendi öz-beyanıyla (kadın, erkek, belirtmek istemiyorum, diğer) seçer.
> 3. **Ham Video Kaydedilmez:** Katılımcının webcam video görüntüsü hiçbir koşulda sunucuya gönderilmez veya kaydedilmez; yalnızca tarayıcıda işlenen sayısal öznitelikler saklanır.
> 4. **Milimetrik Pupil Ölçümü Yapılamaz:** Webcam çözünürlüğü ve ışık koşulları nedeniyle pupil çapı milimetre cinsinden ölçülemez; **normalize edilmiş göreli pupil indeksi** kullanılır.
> 5. **Öz-Bildirim ile Göz Takip Ayrımı:** Katılımcının video sonrası mikro anketteki dikkat puanı öz-bildirimdir; göz hareketlerinden türetilen metriklerle birbirinin yerine geçmez.

---

## 🚀 Kurulum ve Windows'ta Tek Tıkla Çalıştırma

### Gereksinimler
- Windows 10/11
- Python 3.10+
- Node.js 18+

### Adım 1: Bağımlılıkların Kurulması
```powershell
# Backend bağımlılıkları
pip install -r backend/requirements.txt

# Frontend bağımlılıkları
cd frontend
npm install
cd ..
```

### Adım 2: Tek Komutla Başlatma
Hazırlanan betiklerden birini çalıştırın:
- **Batch Betiği:** Çift tıklayın veya çalıştırın:
  ```cmd
  run_app.bat
  ```
- **PowerShell Betiği:**
  ```powershell
  .\run_app.ps1
  ```

Sistem servisleri:
- **Katılımcı Deney Arayüzü:** [http://localhost:5173](http://localhost:5173)
- **Araştırmacı Yönetim Paneli:** [http://localhost:5173/admin/login](http://localhost:5173/admin/login)
  - *Varsayılan Kullanıcı:* `admin`
  - *Varsayılan Parola:* `admin123` (İlk girişte zorunlu şifre değişikliği istenir)
- **FastAPI OpenAPI Belgeleri:** [http://localhost:8000/docs](http://localhost:8000/docs)

---

## 👥 Katılımcı Akışı ve Protokol

1. **Bilgilendirilmiş Onam ve Demografi:** Araştırma amacı, veri gizliliği, gönüllülük esası ve cinsiyet/yaş beyanı.
2. **Teknik Hazırlık:** Kamera izni, ortam aydınlatması kontrolü, tek yüz ve yüz ortalama denetimi.
3. **9 Noktalı Kalibrasyon:** Ekranda beliren noktalara odaklanma, kalite skoru hesaplama (%80 eşiği).
4. **Reklam İzleme Protokolü:** 9 reklamın rastgele sırada tam ekranda izlenmesi. Katılımcıya imleç/heatmap gösterilmez.
5. **Mikro Anket:** Her reklam sonrası 5'li Likert dikkat, beğeni, aşinalık ve teknik sorun soruları.
6. **Tamamlama ve Teşekkür:** Anonim katılımcı kimliği (`P-XXXXX`) ve veri silme talep bilgilendirmesi.

---

## 📊 Veri Şeması ve CSV Sözlüğü

Yönetim panelinden tek tıkla dışa aktarılabilen CSV dosyaları:

| CSV Dosyası | Açıklama |
|---|---|
| `participant_sessions.csv` | Katılımcı demografisi, oturum durumu, kalibrasyon skoru, cihaz ve tarayıcı bilgisi. |
| `trial_level_features.csv` | Deneme düzeyinde fiksasyon sayıları, ortalama süreler, sakkad hızları, pupil ve entropi. |
| `gaze_samples.csv` | Zaman damgalı ham bakış koordinatları ($px$ ve normalize), EAR, güvenilirlik skorları. |
| `fixations.csv` | I-DT algoritmasıyla tespit edilen fiksasyonların başlangıç, bitiş, süre ve koordinatları. |
| `saccades.csv` | Ardışık fiksasyonlar arası sakkad mesafeleri ($px$), süreleri ve tahmini hızları ($px/s$). |
| `survey_responses.csv` | Her reklam sonrası Likert dikkat puanı, beğeni puanı ve aşinalık yanıtları. |
| `quality_report.csv` | Düşük güvenilirlik, sekme değiştirme (`tab_hidden`) ve yüz kaybı olay kayıtları. |

---

## 📈 Veri Analizi ve Makine Öğrenimi Modülü (`analysis/`)

Analiz pipeline'ı doğrudan terminalden veya admin panelinden tetiklenebilir:

```powershell
python -m analysis.run_analysis
```

### Öne Çıkan Özellikler:
- **Auditable Quality Filter:** Kalibrasyon skoru < %80 veya geçerli örnek oranı < %70 olan denemeler filtrelenir ve dışlama nedenleri raporlanır.
- **İstatistiksel Çıkarımlar:**
  - Shapiro-Wilk normallik ve Levene varyans homojenliği testleri.
  - Kadın ve erkek grupları karşılaştırmalı Student's / Welch's t-testleri.
  - Cohen's d etki büyüklüğü ($d \ge 0.8$ büyük, $\ge 0.5$ orta, $\ge 0.2$ küçük).
  - ANOVA (Sektör x Cinsiyet etkileşimi) ve MANOVA analizleri.
- **Makine Öğrenimi ile Dikkat Sınıflandırması:**
  - Katılımcı bazlı bölünme (`GroupKFold`) ile veri sızıntısı önlenir.
  - Random Forest ve SVM modelleri (`GridSearchCV` ile parametre taraması).
  - Doğruluk, Macro F1 ve Confusion Matrix üretimi.
- **Rapor Çıktısı:** `analysis/reports/analysis_report.html` konumunda self-contained görsel rapor.

---

## 🧪 Sentetik Veri Üretimi ve Testler

Fiziksel kameraya veya katılımcıya ihtiyaç duymadan sistemi test etmek için 64 katılımcılık sentetik veri üretici:

```powershell
python scripts/generate_mock_data.py
```

### Otomatik Testleri Çalıştırma:
```powershell
python -m pytest -p no:pytest_ethereum backend/tests/ -v
```

---

## 🛠 Sorun Giderme (Troubleshooting)

- **Kamera Açılmıyor / İzin Hatası:** Tarayıcınızın kamera iznini localhost için verdiğinden ve başka bir uygulamanın kamerayı kullanmadığından emin olun.
- **Kalibrasyon Skoru Düşük Çıkıyor:** Yeterli ortam aydınlatması sağlayın, ekrana yaklaşık 50-60 cm mesafede ve göz hizasında oturun.
- **Veritabanını Sıfırlamak:** `data/eyetracking.db` (ve varsa `data/eyetracking.db-wal`, `data/eyetracking.db-shm`) dosyalarını silip uygulamayı yeniden başlattığınızda şema, varsayılan yönetici ve `data/videos/` klasöründeki videolar otomatik yeniden oluşturulur.
