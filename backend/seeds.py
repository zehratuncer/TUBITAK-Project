from pathlib import Path
from sqlalchemy.orm import Session
from backend.models import AdminUser, Video
from backend.auth import get_password_hash
import os

VIDEO_DIR = Path(__file__).resolve().parent.parent / "data" / "videos"
ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".webm", ".mov"}


def _infer_sector(filename: str) -> str:
    lower = filename.lower()
    if any(k in lower for k in ("kozmetik", "cosmetic", "makyaj", "parfum")):
        return "Kozmetik"
    if any(k in lower for k in ("kahve", "coffee", "gida", "food", "cikolata")):
        return "Gıda & İçecek"
    if any(k in lower for k in ("otomativ", "otomotiv", "araba", "auto")):
        return "Otomotiv"
    if any(k in lower for k in ("kulaklik", "saat", "robot", "tech", "supurge")):
        return "Teknoloji"
    return "Genel"


def sync_data_videos(db: Session) -> int:
    """Register any video files in data/videos that are not yet in the database."""
    VIDEO_DIR.mkdir(parents=True, exist_ok=True)
    existing_filenames = {v.filename for v in db.query(Video).all()}
    max_order = db.query(Video).count()
    added = 0

    for file in sorted(VIDEO_DIR.iterdir()):
        if not file.is_file() or file.suffix.lower() not in ALLOWED_VIDEO_EXTENSIONS:
            continue
        if file.name in existing_filenames:
            continue

        title = file.stem.replace("_", " ").replace("-", " ").title()
        max_order += 1
        db.add(
            Video(
                title=title,
                sector=_infer_sector(file.name),
                filename=file.name,
                duration_seconds=20,
                is_active=True,
                order_index=max_order,
            )
        )
        added += 1

    if added > 0:
        db.commit()
    return added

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
    sync_data_videos(db)
