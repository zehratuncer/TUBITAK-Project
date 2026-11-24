# Webcam Tabanlı Eye-Tracking Yazılımı - Antigravity IDE İstemi

Sen kıdemli bir full-stack geliştirici, bilgisayarlı görü mühendisi ve araştırma yazılımı mimarısısın. Aşağıdaki akademik deney için çalışır, yerelde kurulabilir, güvenli ve kullanıcı dostu bir webcam tabanlı eye-tracking uygulaması geliştir.

## Amaç

Nöropazarlama araştırmasında kadın ve erkek katılımcıların reklam videolarına yönelik görsel dikkat örüntülerini webcam ile ölçmek. Deneyde 18-45 yaş aralığında 64 gönüllü bulunacak; her katılımcı 9 reklam videosunu rastgele sırada izleyecek. Her reklam 15-30 saniye sürer. Sistem, kalibrasyon sonrasında bakış tahmini verilerini, fiksasyonları, sakkadları, göz kırpmayı ve mümkün olduğunda göreli pupil ölçümünü kaydetmelidir. Her reklamın ardından katılımcının dikkat ve beğeni düzeyini ölçen kısa bir anket gösterilmelidir.

## Önemli bilimsel ve etik sınırlar

- Bu uygulama tanı, duygu tespiti veya biyometrik kimlik doğrulama yapmayacak.
- Cinsiyet webcam görüntüsünden tahmin edilmeyecek. Katılımcı, onam formunda cinsiyet bilgisini kendi beyanıyla seçer. Seçenekler: kadın, erkek, belirtmek istemiyorum, diğer.
- Pupil genişliği milimetre cinsinden webcam ile güvenilir biçimde ölçülemez. Bu nedenle uygulama bunu **göreli pupil indeksi / normalize edilmiş iris-pupil oranı** olarak kaydetmeli ve arayüzde açıkça tahmini metrik olduğunu belirtmelidir.
- Ham video görüntüsü kaydedilmemeli veya sunucuya gönderilmemeli. Tarayıcıda işlenen yalnızca anonimleştirilmiş sayısal ölçümler kaydedilmeli.
- Katılımcı deneyden istediği anda çıkabilmeli ve verilerinin silinmesini isteyebilmelidir.
- Deney başlamadan önce açık rıza/onam ekranı zorunlu olmalı.
- Katılımcıya otomatik oluşturulan rastgele bir kimlik atanmalı; ad, e-posta, telefon, IP gibi doğrudan kişisel veri toplanmamalı.
- Araştırmacı ekranına erişim parola ile korunmalı; varsayılan parola ilk kurulumda değiştirilmeye zorlanmalı.

## Teknoloji tercihleri

- Frontend: React + TypeScript + Vite.
- Stil: Tailwind CSS.
- Eye tracking / yüz işaret noktaları: MediaPipe Face Landmarker veya MediaPipe Face Mesh. Bakış noktası tahmini için kalibrasyon tabanlı bir regresyon modeli uygula. Uygun ve sürdürülebilir ise WebGazer.js kullanılabilir; ancak bağımlılığın çalışmaması hâlinde MediaPipe tabanlı kendi kalibrasyon yaklaşımı ile devam et.
- Backend: Python FastAPI.
- Veri tabanı: Yerel SQLite.
- Veri analizi: Python, pandas, numpy, scikit-learn, scipy, statsmodels.
- Görselleştirme: Plotly veya Recharts; heatmap için canvas tabanlı çözüm veya heatmap.js.
- Proje Windows üzerinde tek komutla çalıştırılabilmeli. README içinde eksiksiz kurulum yönergesi bulunmalı.

## Uygulamanın modülleri

### 1. Araştırmacı yönetim paneli

- Parolalı giriş ekranı.
- Reklam video yönetimi: video ekleme, başlık, sektör, süre, aktif/pasif durumu.
- Dokuz video için başlangıç örnek yapılandırması oluştur.
- Sektör alanı: kozmetik/kişisel bakım, teknoloji, gıda-içecek ve diğer.
- Katılımcı oturumlarının listesi: anonim ID, tarih, tamamlanma durumu, kalibrasyon skoru, geçerli/geçersiz kayıt durumu.
- Bir oturumu ayrıntılı görüntüleme.
- Filtreleme: tarih, cinsiyet beyanı, video, sektör, veri kalitesi.
- Toplu veya tekil CSV dışa aktarma.
- Veri silme ve katılımcı kaydını geri döndürülemez biçimde kaldırma işlemi için onay penceresi.
- Araştırmacı paneli yalnızca yerel ağa veya localhost'a hizmet verecek şekilde varsayılan ayarlarla güvenli tasarlansın.

### 2. Katılımcı akışı

Aşağıdaki adımları sırayla uygula.

#### a) Karşılama ve onam

- Çalışmanın amacı, tahmini süre (en fazla 12 dakika), webcam kullanım gerekçesi, ham görüntü kaydedilmediği, anonim veri işleme, gönüllü katılım ve dilediği an ayrılma hakkı açık Türkçe ile anlatılsın.
- “Onaylıyorum ve devam etmek istiyorum” kutusu seçilmeden ilerleme kapalı olsun.
- Katılımcı cinsiyet beyanı ve yaş aralığı alınsın. Doğum tarihi, isim vb. isteme.
- Yaş aralığı varsayılan seçenekleri: 18-20, 21-24, 25-30, 31-45.
- Onam metnini araştırmacının yönetim panelinden düzenleyebileceği bir ayar alanı oluştur.

#### b) Teknik hazırlık

- Webcam izni istenir.
- Kamera görüntüsü katılımcıya önizleme olarak gösterilir; görüntü kaydedilmediği özellikle belirtilir.
- Yüz algılanmıyorsa, birden fazla yüz algılanıyorsa, ışık yetersizse veya yüz kadrajın dışındaysa anlaşılır yönlendirmeler göster.
- “Kamera hazır” denetim listesi: tek yüz algılandı, yeterli ışık, yüz ortalanmış, gözler görünür.

#### c) Dokuz noktalı kalibrasyon

- Tam ekran ya da sabit deney alanında 3x3 düzeninde dokuz hedef nokta göster.
- Her nokta için hedef 1-1,5 saniye görünmeli ve yeterli geçerli örnek toplanana kadar ilerlememeli.
- Kalibrasyon sırasında yüz landmark özellikleri ve ekrandaki gerçek hedef koordinatları kaydedilerek kişiye özel bakış regresyon modeli eğitilsin.
- Kalibrasyon sonunda doğruluk değeri hesaplanmalı. Hata yüksekse veya kalite %80'in altındaysa otomatik yeniden kalibrasyon önerilmeli.
- Kalibrasyon sonucu; “iyi”, “orta”, “yetersiz” olarak sade bir dille gösterilsin.
- Kalibrasyon kalite skoru oturum verisine kaydedilsin.
- Pencere boyutu, ekran çözünürlüğü, cihaz türü ve tarayıcı bilgisi de kaydedilsin.

#### d) Reklam izleme protokolü

- Her katılımcıya aktif reklam videoları rastgele sırada sunulsun.
- Rastgele sıra, katılımcı oturumunda sabit kalsın.
- Video tam izleme alanında oynatılsın; hız değiştirme, ileri/geri sarma ve sekme değiştirme engellensin veya olay olarak kaydedilsin.
- Video oynarken bakış verisi zaman damgasıyla örneklensin.
- Her veri kaydında şunlar yer alsın:

```text
session_id
participant_id
trial_id
video_id
sector
timestamp_ms
video_timestamp_ms
gaze_x_px
gaze_y_px
gaze_x_normalized
gaze_y_normalized
gaze_confidence
face_detected
left_eye_open_probability
right_eye_open_probability
blink_event
relative_pupil_index
screen_width
screen_height
calibration_quality
tab_visibility_state
```

- Video oynatılırken katılımcıya bakış imleci veya heatmap gösterilmesin; bu deneysel yanlılık yaratır.
- Sekme odağını kaybederse, webcam bağlantısı koparsa ya da yüz algısı belirli süre boyunca kaybolursa kayıt “kalite olayı” olarak işaretlensin. Uygun olduğunda deney duraklatılsın ve katılımcıya devam etmeden önce yönlendirme sunulsun.

#### e) Video sonrası mikro anket

Her reklamın hemen ardından aşağıdaki sorular beşli Likert ölçeğiyle sorulsun:

- “Bu reklama ne kadar dikkat verdiniz?” 1=Hiç, 5=Çok yüksek
- “Reklamı ne kadar beğendiniz?” 1=Hiç, 5=Çok
- “Reklamı daha önce görmüş müydünüz?” Evet/Hayır/Emin değilim
- “Bu reklamı izlerken teknik bir sorun yaşadınız mı?” Evet/Hayır

Bu cevaplar video oturumuna bağlanmalı. Dikkat sınıflandırması için hedef etiket ilk aşamada bu öz-bildirimden türetilsin:

- 1-2 = düşük dikkat
- 3 = orta dikkat
- 4-5 = yüksek dikkat

Ayrıca sayısal dikkat puanını ham biçimde sakla. Göz hareketinden türetilen metrik ile bu öz-bildirim ayrı tutulmalı; birbirinin yerine geçmemeli.

#### f) Tamamlama ekranı

- Katılımcıya teşekkür mesajı göster.
- Oturumun anonim ID'sini isteğe bağlı olarak göster.
- Araştırmacı iletişim bilgisi için düzenlenebilir alan bulunsun.
- “Verilerimin silinmesini talep etmek istiyorum” bilgisi gösterilsin; bunun için anonim ID kullanılabilsin.

### 3. Eye-tracking ölçüm ve işleme mantığı

- Bakış koordinatları ekran koordinatına dönüştürülsün.
- Düşük güvenliğe sahip örnekler işaretlensin; doğrudan silinmesin.
- Varsayılan geçerlilik eşiği yapılandırılabilir olsun.
- Fiksasyon tespiti için I-DT veya I-VT algoritması uygula. Varsayılan olarak:
  - Minimum fiksasyon süresi: 100 ms
  - Dağılım eşiği: ekran köşegenine göre normalize edilmiş, yapılandırılabilir değer
- Sakkadları ardışık fiksasyonlar arasındaki geçişlerden üret.
- Sakkad metrikleri: başlangıç/bitiş zamanı, süre, piksel mesafesi, normalize mesafe, tahmini hız.
- Göz kırpma olayı: göz açıklığı sinyali belirli eşik altında kaldığında, kısa ve geçici kapanma olarak işaretlensin.
- “Relative pupil index” için her oturumda kalibrasyon veya deney öncesi başlangıç değeri oluştur; video boyunca bu değere göre normalize edilmiş değişimi kaydet.
- Aşağıdaki video-oturum düzeyi öznitelikleri otomatik hesapla:
  - geçerli örnek oranı
  - toplam fiksasyon sayısı
  - ortalama/medyan fiksasyon süresi
  - toplam fiksasyon süresi
  - ortalama sakkad hızı
  - toplam sakkad sayısı
  - ortalama relative pupil index
  - relative pupil index değişkenliği
  - göz kırpma sayısı ve dakika başına göz kırpma
  - ekran merkezi yakınındaki bakış oranı
  - bakış dağılımı / entropy
  - heatmap yoğunluk özeti
  - video izlenme tamamlama oranı
  - kalite olayları
- Ölçüm yapılmadığında veya veri kalitesi düşük olduğunda uydurma değer üretme. Eksik/kalitesiz veriyi açıkça işaretle.

### 4. Heatmap ve sonuç ekranları

- Araştırmacı panelinde her video için ayrı heatmap üret.
- Isı haritaları ekran koordinatına göre oluşturulsun; video çözünürlüğü veya deney alanı ile hizalı gösterilsin.
- Filtreler: tüm katılımcılar, kadın beyanı, erkek beyanı, diğer/belirtmek istemiyorum, sektör, video, tarih aralığı.
- Grup karşılaştırmalı görünüm oluştur: kadın ve erkek gruplarının heatmap'lerini yan yana göster; kayıt sayısını mutlaka göster.
- Katılımcı sayısı yetersizse istatistiksel yorum yapma; yalnızca “yetersiz örneklem” uyarısı göster.
- Heatmap PNG olarak dışa aktarılabilsin.
- Her video için temel özet kartları: katılımcı sayısı, geçerli veri oranı, ortalama fiksasyon süresi, fiksasyon sayısı, ortalama pupil indeksi, göz kırpma sayısı.

### 5. Veri şeması ve dışa aktarma

SQLite içinde en az şu tabloları tasarla:

- `participants`: anonim katılımcı meta verisi
- `sessions`: oturum, onam, kalibrasyon ve cihaz verisi
- `videos`: reklam tanımları
- `trials`: bir katılımcı-video eşleşmesi
- `gaze_samples`: zaman serisi ham ölçümler
- `fixations`
- `saccades`
- `survey_responses`
- `quality_events`
- `derived_features`
- `admin_users`

Araştırmacı için aşağıdaki CSV dosyalarını üretebil:

- `participant_sessions.csv`
- `trial_level_features.csv`
- `gaze_samples.csv`
- `fixations.csv`
- `saccades.csv`
- `survey_responses.csv`
- `quality_report.csv`

CSV sütun adları İngilizce, kullanıcı arayüzü Türkçe olsun. CSV'de doğrudan kişisel veri bulunmasın. Her dışa aktarmaya README biçiminde bir `data_dictionary.csv` veya `README_data.md` eşlik etsin.

### 6. Veri kalitesi ve geçerlilik kuralları

- Kalibrasyon doğruluğu %80'in altında ise oturumu “yeniden kalibrasyon gerekli” olarak işaretle.
- Geçerli bakış örnek oranı %70'in altında ise trial “düşük kalite” olarak işaretlensin.
- Birden fazla yüz, video dışına çıkma, sekme değişimi ve kamera kaybı kalite olaylarına kaydedilsin.
- Araştırmacı “veri geçerli”, “inceleme gerekli”, “geçersiz” statüsünü elle güncelleyebilsin; değişiklik geçmişi kaydedilsin.
- Veri filtreleme kuralları yönetim panelinden görünür ve değiştirilebilir olmalı.
- Hiçbir veri kalitesi kararını sessizce uygulama; her dışlama nedenini denetlenebilir biçimde sakla.

### 7. Analiz modülü

Backend veya ayrı bir `analysis` klasörü içinde tekrar çalıştırılabilir Python analiz betikleri oluştur:

- Veri temizleme ve kalite filtresi
- Tanımlayıcı istatistikler
- Shapiro-Wilk normallik testi
- Levene varyans homojenliği testi
- Kadın/erkek grupları için bağımsız örneklem t-testi
- Uygun durumda ANOVA ve MANOVA
- Cohen's d etki büyüklüğü
- p-değeri, güven aralığı ve örneklem sayısını raporlayan tablo
- Random Forest ve SVM ile dikkat düzeyi sınıflandırması
- Eğitim/test ayrımı katılımcı bazlı olmalı. Aynı katılımcının farklı video kayıtları hem eğitim hem test kümesinde yer almamalı; bunun için `GroupKFold` veya `GroupShuffleSplit` kullan.
- Sınıf dağılımı, doğruluk, precision, recall, macro F1, confusion matrix ve cross-validation sonuçlarını üret.
- Varsayılan sınıflandırma hedefi: video sonrası öz-bildirime dayalı düşük/orta/yüksek dikkat.
- Grup/cinsiyet bilgisini model girdisi olarak varsayılan biçimde kullanma; deneysel olarak eklenmesi gerekiyorsa bunu ayrı ve açık biçimde etiketlenmiş bir seçenek yap.
- Analiz sonuçlarını HTML ve CSV raporu olarak üret.
- Model performansı %70'in altındaysa bunu “başarısız” olarak değil, “hedefin altında; veri kalitesi, etiket yapısı ve hiperparametreler gözden geçirilmeli” biçiminde raporla.
- `GridSearchCV` ile Random Forest ve SVM için makul hiperparametre taraması yap. XGBoost zorunlu değildir; bağımlılık sorunlarını azaltmak için önce scikit-learn çözümleri kullan.

### 8. Arayüz tasarımı

- Tüm katılımcı ekranları Türkçe, sade, erişilebilir ve kaygı yaratmayan bir dilde olsun.
- Büyük yazı, yüksek kontrast, klavye erişilebilirliği ve açık durum mesajları kullan.
- Deney ekranında gereksiz dikkat dağıtıcı öğe bulunmasın.
- Responsive tasarla ancak resmi veri toplama için masaüstü/laptop önerisi göster.
- Mobil cihazlarda çalışmayı engellemek yerine “ölçüm kalitesi daha düşük olabilir” uyarısı ver; araştırmacı ayarından mobil kullanımını kapatabilsin.
- Koyu mod zorunlu değil; temiz, akademik ve profesyonel bir görünüm kullan.

### 9. Geliştirme kalitesi

- Kod modüler, tip güvenli ve yorumları yerinde olmalı.
- API için OpenAPI/FastAPI dokümantasyonu etkinleştir.
- Frontend ve backend için hata yönetimi yap.
- Kamera izni verilmediğinde, desteklenmeyen tarayıcıda veya model yüklenemediğinde anlaşılır hata mesajları göster.
- Unit testler ekle: fiksasyon hesaplama, sakkad hesaplama, veri kalitesi sınıflandırma, CSV dışa aktarma ve anonim ID üretimi.
- Örnek/sahte veri üreten script ekle; gerçek kamera olmadan demo arayüzü test edilebilsin.
- `.env.example` oluştur; gizli anahtarları repoya koyma.
- `README.md` içinde şunları açıkla:
  - Mimari
  - Kurulum
  - Windows'ta çalıştırma
  - Geliştirme ve üretim komutları
  - Video ekleme
  - Veri şeması
  - CSV sözlüğü
  - Veri güvenliği
  - Webcam tabanlı ölçümün bilimsel sınırlılıkları
  - Deney öncesi pilot test önerileri
  - Sorun giderme

### 10. Beklenen teslim

Önce proje klasör yapısını oluştur. Ardından çalışan frontend, backend, SQLite şeması, demo verisi, testler ve ayrıntılı README'yi üret. Her önemli adımda kodu çalıştırıp hataları düzelt. Uygulama tamamlandığında:

1. Çalıştırma komutlarını ver.
2. Örnek bir katılımcı akışını doğrula.
3. Yönetim panelinden örnek CSV dışa aktarımını doğrula.
4. Analiz betiklerini demo veriyle çalıştır ve örnek rapor üret.
5. Eksik veya webcam kaynaklı tahmini özellikleri net biçimde belgele.

Kodda hızlı prototip yerine araştırma kullanımına uygun denetlenebilirlik, veri kalitesi, etik ve tekrar üretilebilirlik öncelikli olsun.
