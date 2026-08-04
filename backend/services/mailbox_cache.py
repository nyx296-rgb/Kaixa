import asyncio
import time
from typing import Dict, Any, Optional
from collections import OrderedDict

_mailbox_cache: OrderedDict[str, Dict[str, Any]] = OrderedDict()
_lock = asyncio.Lock()
MAX_CACHE_ENTRIES = 50
CACHE_TTL_SECONDS = 3600  # 1 hour

async def set_mailbox(mailbox_id: str, data: Dict[str, Any]):
    """Store mailbox data in in-memory cache with TTL eviction."""
    async with _lock:
        if mailbox_id in _mailbox_cache:
            _mailbox_cache.move_to_end(mailbox_id)
        _mailbox_cache[mailbox_id] = {**data, "_cached_at": time.time()}
        # Evict oldest entries if over limit
        while len(_mailbox_cache) > MAX_CACHE_ENTRIES:
            _mailbox_cache.popitem(last=False)

async def get_mailbox(mailbox_id: str) -> Optional[Dict[str, Any]]:
    """Retrieve cached mailbox data, or None if not cached or expired."""
    async with _lock:
        entry = _mailbox_cache.get(mailbox_id)
        if entry is None:
            return None
        # Check TTL
        if time.time() - entry.get("_cached_at", 0) > CACHE_TTL_SECONDS:
            _mailbox_cache.pop(mailbox_id, None)
            return None
        _mailbox_cache.move_to_end(mailbox_id)
        return {k: v for k, v in entry.items() if k != "_cached_at"}

async def clear_cache():
    """Clear all cached mailbox data."""
    async with _lock:
        _mailbox_cache.clear()
