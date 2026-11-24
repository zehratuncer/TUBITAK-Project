from sqlalchemy.orm import Session
from backend.models import AdminUser, Video
from backend.auth import get_password_hash
import os

def init_db_seeds(db: Session):
    # 1. Admin kullanıcısı (ilk kurulum)
    admin = db.query(AdminUser).first()
    if not admin:
        default_user = os.getenv("DEFAULT_ADMIN_USERNAME", "admin")
        default_pass = os.getenv("DEFAULT_ADMIN_PASSWORD", "admin123")
        admin = AdminUser(
            username=default_user,
            hashed_password=get_password_hash(default_pass),
            is_active=True,
            must_change_password=True
        )
        db.add(admin)
    else:
        # Eğer admin kullanıcısının varsayılan şifresi 'admin' kalmışsa 'admin123' ile normalize et
        from backend.auth import verify_password
        if verify_password("admin", admin.hashed_password):
            admin.hashed_password = get_password_hash("admin123")
            admin.must_change_password = True

    # 2. Deney için 9 başlangıç reklam videosu
    video_count = db.query(Video).count()
    if video_count == 0:
        seed_videos = [
            # Kozmetik / Kişisel Bakım (3 video)
            {"title": "Nemlendirici Krem Reklamı", "sector": "kozmetik", "filename": "ad_cosmetic_1.mp4", "duration_seconds": 20.0, "order_index": 1},
            {"title": "Doğal Şampuan Reklamı", "sector": "kozmetik", "filename": "ad_cosmetic_2.mp4", "duration_seconds": 25.0, "order_index": 2},
            {"title": "Güneş Kremi Tanıtımı", "sector": "kozmetik", "filename": "ad_cosmetic_3.mp4", "duration_seconds": 18.0, "order_index": 3},
            # Teknoloji (3 video)
            {"title": "Akıllı Telefon Lansmanı", "sector": "teknoloji", "filename": "ad_tech_1.mp4", "duration_seconds": 30.0, "order_index": 4},
            {"title": "Kablosuz Kulaklık Reklamı", "sector": "teknoloji", "filename": "ad_tech_2.mp4", "duration_seconds": 22.0, "order_index": 5},
            {"title": "Akıllı Saat Tanıtımı", "sector": "teknoloji", "filename": "ad_tech_3.mp4", "duration_seconds": 25.0, "order_index": 6},
            # Gıda-İçecek (3 video)
            {"title": "Soğuk Kahve Reklamı", "sector": "gida-icecek", "filename": "ad_food_1.mp4", "duration_seconds": 20.0, "order_index": 7},
            {"title": "Doğal Meyve Suyu Tanıtımı", "sector": "gida-icecek", "filename": "ad_food_2.mp4", "duration_seconds": 15.0, "order_index": 8},
            {"title": "Çıtır Atıştırmalık Reklamı", "sector": "gida-icecek", "filename": "ad_food_3.mp4", "duration_seconds": 24.0, "order_index": 9},
        ]
        for vid in seed_videos:
            db.add(Video(**vid))

    db.commit()
