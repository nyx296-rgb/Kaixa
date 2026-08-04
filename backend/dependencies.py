# dependencies.py
# Shared FastAPI dependencies to avoid circular imports

import os
import time
from typing import Optional

from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

security = HTTPBearer(auto_error=False)

# Read directly from env to avoid circular import with main.py
_SECRET_KEY = os.getenv("JWT_SECRET")
_ALGORITHM = "HS256"


async def require_auth(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Require valid JWT token for TUS endpoints."""
    import jwt
    from db import queries

    if not credentials:
        raise HTTPException(status_code=401, detail="Não autenticado")

    if not _SECRET_KEY:
        raise HTTPException(status_code=500, detail="JWT_SECRET not configured")

    try:
        payload = jwt.decode(
            credentials.credentials, _SECRET_KEY,
            algorithms=[_ALGORITHM],
            issuer="kaixa",
            audience="kaixa-api",
        )
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=401, detail="Token inválido")
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")

    user = await queries.get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=401, detail="Usuário não encontrado")

    if user.get("expires_at") and user["expires_at"] < int(time.time()):
        raise HTTPException(status_code=403, detail="Conta expirada. Contate o administrador.")

    return user
