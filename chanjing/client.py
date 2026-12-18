"""Chanjing OpenAPI v1: fixed HTTPS origin and in-memory access-token cache."""
from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable

BASE_URL = "https://open-api.chanjing.cc/open/v1"


class ChanjingError(RuntimeError):
    def __init__(self, details: dict[str, Any]):
        self.details = details
        super().__init__("Chanjing request did not pass validation")


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def expiry_delay(value: int, wall_time: float) -> float:
    """The live API returned an epoch-second expiry; support TTL seconds too."""
    if type(value) is not int or value <= 0:
        raise ValueError("Invalid expiry")
    delay = value - wall_time if value >= 1_000_000_000 else float(value)
    if delay <= 0:
        raise ValueError("Expired token")
    return delay - min(60.0, delay / 10.0)


class Client:
    def __init__(self, log: Callable[[dict], None]):
        self.app_id = os.environ.get("CHANJING_APP_ID")
        self._secret = os.environ.get("CHANJING_SECRET_KEY")
        if not self.app_id or not self._secret:
            raise ChanjingError({"error": "missing server credentials"})
        self._token = None
        self._refresh_at = 0.0
        self._known_secrets = {self._secret}
        self.log = log
        self._opener = urllib.request.build_opener(NoRedirect())

    def redact(self, value: Any) -> Any:
        if isinstance(value, dict):
            return {k: self.redact(v) for k, v in value.items() if k not in {"secret_key", "access_token"}}
        if isinstance(value, list):
            return [self.redact(v) for v in value]
        if isinstance(value, str):
            for secret in self._known_secrets:
                if secret:
                    value = value.replace(secret, "[REDACTED]")
            return value
        return value

    def _request(self, path, method="GET", body=None, query=None, authenticated=True):
        if not path.startswith("/") or path.startswith("//") or "?" in path or "#" in path:
            raise ValueError("Invalid API path")
        headers = {"Accept": "application/json"}
        if authenticated:
            headers["access_token"] = self.access_token()
        if body is not None:
            headers["Content-Type"] = "application/json"
        url = BASE_URL + path + ("?" + urllib.parse.urlencode(query) if query else "")
        req = urllib.request.Request(url, method=method, headers=headers,
            data=json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None)
        start = time.monotonic()
        http = None
        try:
            try:
                response = self._opener.open(req, timeout=30)
            except urllib.error.HTTPError as exc:
                response = exc
            with response:
                http = response.code
                raw = response.read(4 * 1024 * 1024 + 1)
            if len(raw) > 4 * 1024 * 1024:
                raise ValueError("Response exceeds size limit")
            payload = json.loads(raw)
            if not isinstance(payload, dict):
                raise ValueError("Invalid response envelope")
        except (OSError, ValueError, UnicodeError) as exc:
            record = {"path": path, "http": http, "elapsed_s": round(time.monotonic()-start, 3),
                      "error": type(exc).__name__}
            self.log(record)
            raise ChanjingError(record) from None
        data = payload.get("data")
        # Protect even unsuccessful responses that include a token.
        if path == "/access_token" and isinstance(data, dict):
            if isinstance(data.get("access_token"), str) and data["access_token"]:
                self._known_secrets.add(data["access_token"])
        record = {"path": path, "http": http, "code": payload.get("code"),
                  "trace_id": payload.get("trace_id"), "msg": payload.get("msg"),
                  "elapsed_s": round(time.monotonic()-start, 3)}
        if isinstance(data, dict):
            for field in ("task_id", "status", "queue_status", "queue_desc", "errMsg", "errReason"):
                if field in data:
                    record[field] = data[field]
            if path == "/video" and "msg" in data:
                record["video_msg"] = data["msg"]
        if path == "/audio_task_state" and isinstance(data, dict):
            for key in ("status", "errMsg", "errReason"):
                record[key] = data.get(key)
        if path == "/video" and isinstance(data, dict):
            for key in ("queue_status", "queue_desc"):
                record[key] = data.get(key)
            record["video_msg"] = data.get("msg")
        if path == "/create_video" and isinstance(data, str):
            record["task_id"] = data
        if path == "/access_token" and isinstance(data, dict):
            record["expire_in"] = data.get("expire_in")
        record = self.redact(record)
        self.log(record)
        if type(payload.get("code")) is not int or payload["code"] != 0 or http != 200:
            raise ChanjingError(record)
        return data, record

    def access_token(self) -> str:
        if self._token and time.monotonic() < self._refresh_at:
            return self._token
        start = time.monotonic()
        data, record = self._request("/access_token", "POST", {
            "app_id": self.app_id, "secret_key": self._secret
        }, authenticated=False)
        if not isinstance(data, dict):
            raise ChanjingError({**record, "error": "invalid token data"})
        token, ttl = data.get("access_token"), data.get("expire_in")
        if not isinstance(token, str) or not token or type(ttl) is not int or ttl <= 0:
            raise ChanjingError({**record, "error": "invalid access_token or expiry"})
        try:
            delay = expiry_delay(ttl, time.time())
        except ValueError:
            raise ChanjingError({**record, "error": "invalid or expired token expiry"}) from None
        self._token = token
        self._refresh_at = start + delay
        return token

    def common_audio(self):
        return self._request("/list_common_audio", query={"page": 1, "size": 20})

    def create_audio(self, audio_man: str, text: str):
        return self._request("/create_audio_task", "POST", {
            "audio_man": audio_man, "speed": 1,
            "text": {"text": text, "plain_text": text},
        })

    def audio_state(self, task_id: str):
        return self._request("/audio_task_state", "POST", {"task_id": task_id})

    def common_people(self):
        return self._request("/list_common_dp", query={"page": 1, "size": 20})

    def create_video(self, person_id: str, figure: dict, audio_url: str):
        return self._request("/create_video", "POST", {
            "person": {"id": person_id, "figure_type": figure["type"],
                       "width": figure["width"], "height": figure["height"]},
            "audio": {"type": "audio", "wav_url": audio_url, "volume": 100},
            "screen_width": figure["width"], "screen_height": figure["height"],
        })

    def video_state(self, task_id: str):
        return self._request("/video", query={"id": task_id})
