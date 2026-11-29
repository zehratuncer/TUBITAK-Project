from pathlib import Path
import struct
from sqlalchemy.orm import Session
from backend.models import AdminUser, Trial, Video
from backend.auth import get_password_hash
import os

VIDEO_DIR = Path(__file__).resolve().parent.parent / "data" / "videos"
ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".webm", ".mov"}


def _infer_sector(filename: str) -> str:
    lower = filename.lower()
    if any(k in lower for k in ("kozmetik", "cosmetic", "makyaj", "parfum", "parfüm")):
        return "Kozmetik"
    if any(k in lower for k in ("kahve", "coffee", "gida", "gıda", "food", "cikolata", "çikolata")):
        return "Gıda & İçecek"
    if any(k in lower for k in ("otomativ", "otomotiv", "araba", "auto")):
        return "Otomotiv"
    if any(k in lower for k in ("spor", "ayakkabi", "ayakkabı", "sneaker", "giyim", "moda")):
        return "Spor & Giyim"
    if any(k in lower for k in ("turizm", "seyahat", "tatil", "otel", "travel", "resort")):
        return "Turizm & Seyahat"
    if any(k in lower for k in ("kulaklik", "kulaklık", "saat", "robot", "tech", "supurge", "süpürge")):
        return "Teknoloji"
    return "Genel"


def get_video_duration_seconds(file_path: Path, default: float = 20.0) -> float:
    """Extract duration in seconds from MP4/MOV mvhd atom without external dependencies."""
    try:
        data = file_path.read_bytes()
        idx = data.find(b"mvhd")
        if idx == -1 or idx + 28 > len(data):
            return default
        version = data[idx + 4]
        if version == 0:
            timescale, duration = struct.unpack(">II", data[idx + 16:idx + 24])
        elif version == 1 and idx + 36 <= len(data):
            timescale, duration = struct.unpack(">IQ", data[idx + 24:idx + 36])
        else:
            return default
        if timescale > 0 and duration > 0:
            return round(duration / timescale, 1)
    except Exception:
        pass
    return default


def sync_data_videos(db: Session) -> dict:
    """Sync video files in data/videos with the database (add new, update duration/sector, deactivate missing)."""
    VIDEO_DIR.mkdir(parents=True, exist_ok=True)
    disk_files = [
        f for f in sorted(VIDEO_DIR.iterdir(), key=lambda p: p.name.lower())
        if f.is_file() and f.suffix.lower() in ALLOWED_VIDEO_EXTENSIONS
    ]
    disk_filenames = {f.name for f in disk_files}

    existing_by_name = {v.filename: v for v in db.query(Video).all()}
    added = 0
    updated = 0
    deactivated = 0

    for order_idx, file in enumerate(disk_files, start=1):
        duration = get_video_duration_seconds(file)
        inferred_sector = _infer_sector(file.name)
        inferred_title = file.stem.replace("_", " ").replace("-", " ").title()

        existing = existing_by_name.get(file.name)
        if existing is None:
            db.add(
                Video(
                    title=inferred_title,
                    sector=inferred_sector,
                    filename=file.name,
                    duration_seconds=duration,
                    is_active=True,
                    order_index=order_idx,
                )
            )
            added += 1
        else:
            changed = False
            if abs((existing.duration_seconds or 0) - duration) > 0.1:
                existing.duration_seconds = duration
                changed = True
            if existing.sector == "Genel" and inferred_sector != "Genel":
                existing.sector = inferred_sector
                changed = True
            if not existing.is_active:
                existing.is_active = True
                changed = True
            if existing.order_index != order_idx:
                existing.order_index = order_idx
                changed = True
            if changed:
                updated += 1

    # Deactivate or remove DB records whose files are no longer on disk
    for filename, video in existing_by_name.items():
        if filename not in disk_filenames:
            has_trials = db.query(Trial).filter(Trial.video_id == video.id).first() is not None
            if has_trials:
                if video.is_active:
                    video.is_active = False
                    deactivated += 1
            else:
                db.delete(video)
                deactivated += 1

    db.commit()
    total_active = db.query(Video).filter(Video.is_active == True).count()
    return {
        "added": added,
        "updated": updated,
        "deactivated": deactivated,
        "total_active": total_active,
    }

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
