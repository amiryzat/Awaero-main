"""Offline access for one Mac. Keep credentials outside the public project."""
import hashlib
import hmac
import os
import secrets
import threading
import time
from pathlib import Path

HOME = Path.home() / ".awaero"
LIFETIME = 90 * 86400


def script_headers():
    # Mac-only automation reads a separate key, never the user's password.
    return {"Authorization": "Bearer " + (HOME / "automation.key").read_text().strip()}


def _secret(path, size):
    if not path.exists():
        with path.open("x") as f:
            os.fchmod(f.fileno(), 0o600)
            f.write(secrets.token_urlsafe(size) + "\n")
    value = path.read_text().strip()
    if len(value) < 12:
        raise ValueError(f"{path} needs at least 12 characters")
    return value


class Access:
    def __init__(self, home=HOME):
        home.mkdir(mode=0o700, exist_ok=True)
        self.password = _secret(home / "password.txt", 12).encode()
        self.automation = _secret(home / "automation.key", 32)
        self.server_id = hashlib.sha256(self.automation.encode()).hexdigest()[:32]
        self.sessions = home / "sessions"
        self.sessions.mkdir(mode=0o700, exist_ok=True)
        self.lock = threading.Lock()
        self.failures = []
        for path in self.sessions.glob("*.session"):
            if path.stat().st_mtime + LIFETIME <= time.time():
                path.unlink(missing_ok=True)

    def _path(self, token):
        name = hmac.digest(self.password, token.encode(), "sha256").hex()
        return self.sessions / (name + ".session")

    def valid(self, token):
        if not token or not token.isascii():
            return False
        if secrets.compare_digest(token, self.automation):
            return True
        try:
            return self._path(token).stat().st_mtime + LIFETIME > time.time()
        except FileNotFoundError:
            return False

    def logout(self, token):
        self._path(token).unlink(missing_ok=True)

    def login(self, password):
        with self.lock:
            now = time.monotonic()
            self.failures = [t for t in self.failures if now - t < 60]
            if len(self.failures) >= 5:
                return 429, None
            if not isinstance(password, str) or not secrets.compare_digest(password.encode("utf8", "replace"), self.password):
                self.failures.append(now)
                return 401, None
            self.failures.clear()
            token = secrets.token_urlsafe(32)
            self._path(token).touch(mode=0o600, exist_ok=False)
            return 200, token
