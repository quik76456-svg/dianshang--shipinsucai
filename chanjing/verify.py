"""Single-run server-side smoke test. Never automatically retry a paid submission."""
from __future__ import annotations

import json
import math
import os
from pathlib import Path
import re
import sys
import time
import urllib.parse
import urllib.request

from .client import Client, ChanjingError

ROOT = Path(__file__).resolve().parent.parent
STATE = ROOT / ".chanjing-acceptance.json"
LOG = ROOT / ".chanjing-acceptance.jsonl"
TEXT = "这是一条蝉镜开放平台接入验收语音。"

def load_config():
    p = ROOT / ".env.local"
    if p.exists():
        if p.is_symlink() or not p.is_file() or p.stat().st_mode & 0o077:
            raise ChanjingError({"error": "server config must be a private regular file (0600)"})
        for line in p.read_text(encoding="utf-8").splitlines():
            if line and not line.startswith("#"):
                key, sep, value = line.partition("=")
                if sep and key in ("CHANJING_APP_ID", "CHANJING_SECRET_KEY"):
                    os.environ.setdefault(key, value)
    if not all(os.environ.get(key) for key in ("CHANJING_APP_ID", "CHANJING_SECRET_KEY")):
        raise ChanjingError({"error": "missing server credentials"})

def save_state(state):
    tmp = STATE.with_suffix(".tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False, indent=2)
    tmp.replace(STATE)

def log(record):
    line = json.dumps(record, ensure_ascii=False)
    fd = os.open(LOG, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600)
    with os.fdopen(fd, "a", encoding="utf-8") as f:
        f.write(line + "\n")
    print(line, flush=True)

def require(condition, error, **details):
    if not condition:
        raise ChanjingError({"error": error, **details})

def named(item):
    name = item.get("name")
    return isinstance(name, str) and bool(re.search(r"[\u3400-\u9fffA-Za-z]", name)) and len(name.strip()) > 1 and bool(item.get("id"))

def select_voice(items):
    candidates = [item for item in items if named(item)]
    require(candidates, "no named public voice")
    def score(x):
        lang = str(x.get("lang", "")).lower()
        name = x["name"]
        return (int(any(a in lang for a in ("zh", "汉语", "中文", "普通话", "chinese", "mandarin"))),
                int(bool(re.search(r"[\u3400-\u9fff]", name))),
                int(any(a in name for a in ("自然", "讲解", "清晰", "知性", "播报", "标准", "成熟"))),
                name)
    return max(candidates, key=score)

def select_person(items, voice):
    candidates = [(p, f) for p in items if named(p) for f in p.get("figures", [])
                  if isinstance(f.get("type"), str) and f["type"]
                  and all(type(f.get(k)) is int and f[k] > 0 for k in ("width", "height"))]
    require(candidates, "no named digital person with valid figure")
    def score(pair):
        p, f = pair
        return (int(bool(voice.get("gender")) and p.get("gender") == voice.get("gender")),
                int(f["height"] > f["width"]),
                int(bool(re.search(r"[\u3400-\u9fff]", p["name"]))),
                int(any(a in p["name"] for a in ("商务", "职场", "讲解", "主播"))),
                -abs(f["width"]/f["height"]-9/16), p["name"], f["type"])
    return max(candidates, key=score)

def poll(fetch, task_id, classify, first, cap, total):
    deadline = time.monotonic() + total
    delay = first
    last = {}
    while True:
        remain = deadline - time.monotonic()
        if remain <= 0:
            raise ChanjingError({"error": "polling timeout", "task_id": task_id, **last})
        time.sleep(min(delay, remain))
        if time.monotonic() >= deadline:
            raise ChanjingError({"error": "polling timeout", "task_id": task_id, **last})
        data, receipt = fetch(task_id)
        require(isinstance(data, dict), "invalid task response", **receipt)
        last = {**receipt, "task_id": task_id}
        if classify(data, last):
            return data
        delay = min(cap, delay * 2)

def audio_ready(data, last):
    err_msg, err_reason = data.get("errMsg"), data.get("errReason")
    require(not err_msg and not err_reason, "TTS failed", **{**last, "errMsg": err_msg, "errReason": err_reason})
    return data.get("status") == 9 and bool((data.get("full") or {}).get("url"))

def video_ready(data, last):
    status = data.get("queue_status")
    extra = {"queue_status": status, "msg": data.get("msg"), "queue_desc": data.get("queue_desc")}
    require(status not in ("failed", "other"), "video task stopped", **{**last, **extra})
    require(status in ("queued", "processing", "completed"), "unrecognized video queue status", **{**last, **extra})
    return status == "completed" and bool(data.get("video_url"))

class HttpsOnlyRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if urllib.parse.urlparse(newurl).scheme != "https":
            raise ChanjingError({"error": "insecure media redirect"})
        return super().redirect_request(req, fp, code, msg, headers, newurl)

def verify_media(url, label):
    require(isinstance(url, str) and urllib.parse.urlparse(url).scheme == "https", "insecure media URL", media=label)
    opener = urllib.request.build_opener(HttpsOnlyRedirect())
    start = time.monotonic()
    try:
        with opener.open(urllib.request.Request(url, headers={"Accept-Encoding": "identity"}), timeout=45) as r:
            length = r.headers.get("Content-Length")
            count = 0
            while True:
                block = r.read(65536)
                if not block:
                    break
                count += len(block)
                require(count <= 256 * 1024 * 1024, "media exceeds verification size limit", media=label)
            record = {"media": label, "http": r.code,
                      "content_length": int(length) if length is not None else None,
                      "received_bytes": count, "elapsed_s": round(time.monotonic()-start, 3)}
    except (OSError, ValueError) as exc:
        raise ChanjingError({"error": "media request failed", "media": label, "error_type": type(exc).__name__}) from None
    log(record)
    require(record["http"] == 200 and record["content_length"] == count and count >= 1024,
            "media verification failed", **record)
    return record

CLIENT = None

def main():
    global CLIENT
    load_config()
    # Atomic exclusive lock: an interrupted submission is never replayed unknowingly.
    try:
        fd = os.open(STATE, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    except FileExistsError:
        raise ChanjingError({"error": "previous acceptance state exists; inspect it before any manual new run"}) from None
    os.close(fd)
    state = {"stage": "starting"}
    save_state(state)
    client = Client(log)
    CLIENT = client
    client.access_token()
    data, receipt = client.common_audio()
    voice = select_voice(data["list"])
    state.update(voice={k: voice.get(k) for k in ("id", "name", "gender", "lang")}, stage="audio_submit_pending")
    save_state(state)
    log({"selection": "voice", **state["voice"]})
    data, receipt = client.create_audio(voice["id"], TEXT)
    task_id = data.get("task_id") if isinstance(data, dict) else None
    require(isinstance(task_id, str) and task_id, "missing audio task id", **receipt)
    state.update(audio_task_id=task_id, stage="audio_polling")
    save_state(state)
    audio = poll(client.audio_state, task_id, audio_ready, 3, 10, 300)
    audio_url, duration = audio["full"]["url"], audio["full"].get("duration")
    require(isinstance(duration, (int, float)) and not isinstance(duration, bool) and math.isfinite(duration) and duration>0,
            "invalid audio duration")
    state.update(audio_url=audio_url, audio_duration=duration, stage="audio_complete")
    save_state(state)
    data, receipt = client.common_people()
    person, figure = select_person(data["list"], voice)
    state.update(person={"id": person["id"], "name": person["name"],
                          **{k: figure[k] for k in ("type","width","height")}}, stage="video_submit_pending")
    save_state(state)
    log({"selection": "person", **state["person"]})
    task_id, receipt = client.create_video(person["id"], figure, audio_url)
    require(isinstance(task_id, str) and task_id, "missing video task id", **receipt)
    state.update(video_task_id=task_id, stage="video_polling")
    save_state(state)
    video = poll(client.video_state, task_id, video_ready, 5, 15, 1200)
    vu, vd = video["video_url"], video.get("duration")
    require(isinstance(vd, (int,float)) and not isinstance(vd,bool) and math.isfinite(vd) and vd>0, "invalid video duration")
    state.update(video_url=vu, video_duration=vd, stage="media_verification")
    save_state(state)
    state["audio_access"] = verify_media(audio_url, "audio")
    state["video_access"] = verify_media(vu, "video")
    state["duration_delta_s"] = round(abs(vd-duration), 3)
    require(state["duration_delta_s"] <= 2, "audio/video duration mismatch", audio_duration=duration, video_duration=vd)
    state.update(stage="passed", warning="音频与视频 URL 非永久存储，请尽快转存。")
    save_state(state)
    print(json.dumps(client.redact(state), ensure_ascii=False, indent=2), flush=True)

if __name__ == "__main__":
    try:
        main()
    except ChanjingError as exc:
        # API envelopes are redacted by Client before being recorded.
        details = CLIENT.redact(exc.details) if CLIENT is not None else exc.details.copy()
        secret = os.environ.get("CHANJING_SECRET_KEY")
        message = json.dumps(details, ensure_ascii=False)
        if secret:
            message = message.replace(secret, "[REDACTED]")
        print(message, file=sys.stderr, flush=True)
        sys.exit(1)
    except Exception as exc:
        # Do not display exceptions that could contain sensitive request data.
        print(json.dumps({"error": type(exc).__name__, "message":"unexpected failure; inspect saved stage safely"}), file=sys.stderr)
        sys.exit(1)
