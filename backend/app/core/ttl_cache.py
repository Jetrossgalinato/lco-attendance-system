"""Simple process-local TTL cache for admin aggregates."""

from __future__ import annotations

import time
from threading import Lock
from typing import Any, TypeVar

T = TypeVar("T")

DEFAULT_TTL_SECONDS = 60.0

_lock = Lock()
_store: dict[str, tuple[float, Any]] = {}


def cache_get(key: str) -> Any | None:
    now = time.monotonic()
    with _lock:
        entry = _store.get(key)
        if entry is None:
            return None
        expires_at, value = entry
        if expires_at <= now:
            del _store[key]
            return None
        return value


def cache_set(key: str, value: Any, ttl_seconds: float = DEFAULT_TTL_SECONDS) -> None:
    with _lock:
        _store[key] = (time.monotonic() + ttl_seconds, value)


def cache_invalidate_prefix(prefix: str) -> None:
    with _lock:
        for key in [existing for existing in _store if existing.startswith(prefix)]:
            del _store[key]


def invalidate_admin_caches() -> None:
    cache_invalidate_prefix("admin:dashboard")
    cache_invalidate_prefix("admin:activity:")
    cache_invalidate_prefix("admin:attendance-employees")
    cache_invalidate_prefix("admin:currently-out")
    cache_invalidate_prefix("admin:members")
