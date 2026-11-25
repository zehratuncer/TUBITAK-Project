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

    # Önceki sürümlerde eklenen, dosyası olmayan örnek video kayıtlarını sil.
    # Gerçek videolar araştırmacı tarafından yönetim panelinden tanımlanır.
    placeholder_filenames = {
        "ad_cosmetic_1.mp4", "ad_cosmetic_2.mp4", "ad_cosmetic_3.mp4",
        "ad_tech_1.mp4", "ad_tech_2.mp4", "ad_tech_3.mp4",
        "ad_food_1.mp4", "ad_food_2.mp4", "ad_food_3.mp4",
    }
    db.query(Video).filter(Video.filename.in_(placeholder_filenames)).delete(
        synchronize_session=False
    )

    db.commit()
