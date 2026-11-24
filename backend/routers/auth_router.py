from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.models import AdminUser
from backend.schemas import AdminLogin, PasswordChangeRequest, Token
from backend.auth import verify_password, get_password_hash, create_access_token, decode_token

router = APIRouter(prefix="/api/admin", tags=["Admin Auth"])
security = HTTPBearer()

def get_current_admin(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
) -> AdminUser:
    token = credentials.credentials
    payload = decode_token(token)
    if not payload or "sub" not in payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Geçersiz veya süresi dolmuş yetkilendirme jetonu.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    username = payload["sub"]
    admin = db.query(AdminUser).filter(AdminUser.username == username).first()
    if not admin or not admin.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Yetkisiz kullanıcı veya hesap devre dışı.",
        )
    return admin

@router.post("/login", response_model=Token)
def login(form_data: AdminLogin, db: Session = Depends(get_db)):
    admin = db.query(AdminUser).filter(AdminUser.username == form_data.username).first()
    if not admin or not verify_password(form_data.password, admin.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Kullanıcı adı veya şifre hatalı."
        )
    access_token = create_access_token(data={"sub": admin.username})
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "must_change_password": admin.must_change_password
    }

@router.post("/change-password")
def change_password(
    data: PasswordChangeRequest,
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    if not verify_password(data.old_password, current_admin.hashed_password):
        raise HTTPException(status_code=400, detail="Mevcut şifre hatalı.")
    if len(data.new_password) < 6:
        raise HTTPException(status_code=400, detail="Yeni şifre en az 6 karakter olmalıdır.")
    current_admin.hashed_password = get_password_hash(data.new_password)
    current_admin.must_change_password = False
    db.commit()
    return {"message": "Şifre başarıyla güncellendi."}

@router.get("/me")
def get_current_admin_info(current_admin: AdminUser = Depends(get_current_admin)):
    return {
        "username": current_admin.username,
        "must_change_password": current_admin.must_change_password
    }
