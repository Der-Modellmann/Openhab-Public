#!/usr/bin/env python3
"""
Google Nest Hub timer poller for openHAB.

This script polls the local Google Home timer endpoint and prints one compact
JSON payload to stdout so the openHAB Exec binding can pick it up.
"""

from __future__ import annotations

import argparse
import json
import os
import ssl
import sys
import unicodedata
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


DEFAULT_CONFIG_PATH = "/etc/openhab/services/google_hub_kueche_timers.json"


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def iso_now() -> str:
    return utc_now().isoformat()


def normalize_name(value: str) -> str:
    text = unicodedata.normalize("NFKD", str(value or ""))
    return "".join(ch for ch in text if not unicodedata.combining(ch)).lower().strip()


def load_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default

    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def save_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")


def build_result(config: dict[str, Any], ok: bool, timers: list[dict[str, Any]], error: str = "") -> dict[str, Any]:
    return {
        "ok": ok,
        "device": config.get("device_name") or config.get("device_ip") or "Google Hub",
        "deviceIp": config.get("device_ip", ""),
        "fetchedAt": iso_now(),
        "timerCount": len(timers),
        "timers": timers[: int(config.get("max_timers", 5) or 5)],
        "error": error,
    }


def load_config(path: Path) -> dict[str, Any]:
    config = load_json(path, {})
    if not isinstance(config, dict):
        raise RuntimeError(f"Konfiguration in {path} ist kein JSON-Objekt.")

    config.setdefault("device_name", "Kueche Display")
    config.setdefault("device_ip", "192.0.2.10")
    config.setdefault("max_timers", 5)
    config.setdefault("poll_timeout_seconds", 8)
    config.setdefault("local_auth_token", "")
    config.setdefault("google_master_token", "")
    config.setdefault("google_username", "")
    config.setdefault("google_password", "")
    config.setdefault("android_id", "")
    config.setdefault("vendor_path", "/etc/openhab/scripts/google_hub_timer_vendor")
    config.setdefault("token_cache_file", "/etc/openhab/misc/google_hub_kueche_timers_token_cache.json")
    config.setdefault("auth_retry_cooldown_seconds", 1800)
    return config


def load_vendor_path(config: dict[str, Any]) -> None:
    vendor_path = str(config.get("vendor_path") or "").strip()
    if vendor_path and os.path.isdir(vendor_path) and vendor_path not in sys.path:
        sys.path.insert(0, vendor_path)


def load_cached_token(config: dict[str, Any]) -> str:
    token = str(config.get("local_auth_token") or "").strip()
    if token:
        return token

    cache_path = Path(str(config.get("token_cache_file") or "").strip())
    if not cache_path:
        return ""

    cached = load_json(cache_path, {})
    if isinstance(cached, dict):
        return str(cached.get("local_auth_token") or "").strip()
    return ""


def save_cached_token(config: dict[str, Any], local_auth_token: str, android_id: str = "") -> None:
    cache_path_raw = str(config.get("token_cache_file") or "").strip()
    if not cache_path_raw:
        return

    payload = {
        "updated_at": iso_now(),
        "local_auth_token": local_auth_token,
        "android_id": android_id,
        "last_auth_error": "",
        "last_auth_attempt_at": iso_now(),
    }
    save_json(Path(cache_path_raw), payload)


def cache_path_from_config(config: dict[str, Any]) -> Path | None:
    cache_path_raw = str(config.get("token_cache_file") or "").strip()
    if not cache_path_raw:
        return None
    return Path(cache_path_raw)


def load_cache_payload(config: dict[str, Any]) -> dict[str, Any]:
    cache_path = cache_path_from_config(config)
    if not cache_path:
        return {}

    cached = load_json(cache_path, {})
    if isinstance(cached, dict):
        return cached
    return {}


def save_auth_failure(config: dict[str, Any], error: str) -> None:
    cache_path = cache_path_from_config(config)
    if not cache_path:
        return

    payload = load_cache_payload(config)
    payload["updated_at"] = iso_now()
    payload["last_auth_attempt_at"] = iso_now()
    payload["last_auth_error"] = str(error or "").strip()
    save_json(cache_path, payload)


def parse_iso_datetime(value: Any) -> datetime | None:
    text = str(value or "").strip()
    if not text:
        return None
    try:
        return datetime.fromisoformat(text)
    except Exception:
        return None


def recent_auth_failure(config: dict[str, Any]) -> str:
    cooldown_seconds = int(config.get("auth_retry_cooldown_seconds") or 0)
    if cooldown_seconds <= 0:
        return ""

    payload = load_cache_payload(config)
    last_error = str(payload.get("last_auth_error") or "").strip()
    if not last_error:
        return ""

    attempted_at = parse_iso_datetime(payload.get("last_auth_attempt_at"))
    if not attempted_at:
        return ""

    age_seconds = (utc_now() - attempted_at.astimezone(timezone.utc)).total_seconds()
    if age_seconds < cooldown_seconds:
        remaining = max(1, int(round(cooldown_seconds - age_seconds)))
        return f"{last_error} (naechster Versuch in ca. {remaining}s)"
    return ""


def has_refresh_credentials(config: dict[str, Any]) -> bool:
    return bool(
        str(config.get("google_master_token") or "").strip()
        or (
            str(config.get("google_username") or "").strip()
            and str(config.get("google_password") or "").strip()
        )
    )


def refresh_local_token(config: dict[str, Any]) -> str:
    load_vendor_path(config)

    try:
        from glocaltokens.client import GLocalAuthenticationTokens  # type: ignore
    except Exception as exc:  # pragma: no cover - depends on target host
        raise RuntimeError(
            "glocaltokens ist nicht verfuegbar. Installiere es auf dem openHAB-Host "
            "z.B. mit 'python3 -m pip install --target /etc/openhab/scripts/google_hub_timer_vendor glocaltokens'."
        ) from exc

    google_username = str(config.get("google_username") or "").strip() or None
    google_password = str(config.get("google_password") or "").strip() or None
    google_master_token = str(config.get("google_master_token") or "").strip() or None

    # glocaltokens still checks for a non-empty password even if a valid
    # master token is already supplied. A harmless placeholder keeps the
    # library on the master-token path instead of failing early.
    if google_master_token and not google_password:
        google_password = "-"

    client = GLocalAuthenticationTokens(
        username=google_username,
        password=google_password,
        master_token=google_master_token,
        android_id=str(config.get("android_id") or "").strip() or None,
        verbose=False,
    )

    try:
        devices = client.get_google_devices_json()
    except Exception as exc:
        save_auth_failure(config, f"Google-Authentifizierung fehlgeschlagen: {exc}")
        raise
    if isinstance(devices, str):
        try:
            devices = json.loads(devices)
        except Exception as exc:
            error = f"Google-Geraeteliste ist kein gueltiges JSON: {exc}"
            save_auth_failure(config, error)
            raise RuntimeError(error) from exc
    if not isinstance(devices, list):
        error = "Google-Token konnte erzeugt werden, aber die Geraeteliste ist ungueltig."
        save_auth_failure(config, error)
        raise RuntimeError(error)

    wanted_ip = str(config.get("device_ip") or "").strip()
    wanted_name = normalize_name(str(config.get("device_name") or ""))

    for device in devices:
        if not isinstance(device, dict):
            continue

        network = device.get("network_device") or {}
        found_ip = str(network.get("ip") or "").strip()
        found_name = normalize_name(str(device.get("device_name") or ""))

        if wanted_ip and found_ip == wanted_ip or (wanted_name and found_name == wanted_name):
            local_auth_token = str(device.get("local_auth_token") or "").strip()
            if not local_auth_token:
                break
            android_id = str(client.get_android_id() or "")
            save_cached_token(config, local_auth_token, android_id)
            return local_auth_token

    error = (
        f"Kein passendes Google-Home-Geraet fuer {config.get('device_name')} / {config.get('device_ip')} gefunden."
    )
    save_auth_failure(config, error)
    raise RuntimeError(error)


def fetch_timer_payload(device_ip: str, local_auth_token: str, timeout_seconds: int) -> dict[str, Any]:
    url = f"https://{device_ip}:8443/setup/assistant/alarms"
    request = urllib.request.Request(url)
    request.add_header("cast-local-authorization-token", local_auth_token)
    request.add_header("Accept", "application/json")

    context = ssl.create_default_context()
    context.check_hostname = False
    context.verify_mode = ssl.CERT_NONE

    with urllib.request.urlopen(request, timeout=timeout_seconds, context=context) as response:
        raw = response.read().decode("utf-8")
        return json.loads(raw)


def status_label(raw_status: Any) -> str:
    try:
        code = int(raw_status)
    except Exception:
        return "unknown"

    if code == 1:
        return "running"
    if code == 3:
        return "ringing"
    if code == 2:
        return "alarm-ringing"
    return str(code)


def timer_label(timer: dict[str, Any], index: int) -> str:
    candidates = [
        timer.get("label"),
        timer.get("name"),
        timer.get("title"),
        timer.get("assistant_query"),
        timer.get("query"),
        timer.get("display_name"),
    ]
    for candidate in candidates:
        text = str(candidate or "").strip()
        if text:
            return text
    return f"Timer {index}"


def normalize_timers(payload: dict[str, Any], max_timers: int) -> list[dict[str, Any]]:
    timers_raw = payload.get("timer") or []
    if not isinstance(timers_raw, list):
        return []

    timers: list[dict[str, Any]] = []
    now_ms = int(utc_now().timestamp() * 1000)

    for index, timer in enumerate(timers_raw, start=1):
        if not isinstance(timer, dict):
            continue

        fire_time = timer.get("fire_time")
        timer_id = str(timer.get("id") or "").strip()
        if fire_time in (None, "") or not timer_id:
            continue

        try:
            fire_time_ms = int(fire_time)
        except Exception:
            continue

        remaining_seconds = max(0, int(round((fire_time_ms - now_ms) / 1000.0)))
        fire_time_iso = datetime.fromtimestamp(fire_time_ms / 1000.0, tz=timezone.utc).isoformat()

        timers.append(
            {
                "id": timer_id,
                "label": timer_label(timer, index),
                "fireTime": fire_time_iso,
                "remainingSeconds": remaining_seconds,
                "originalDurationMs": int(timer.get("original_duration") or 0),
                "status": status_label(timer.get("status")),
                "active": True,
            }
        )

    timers.sort(key=lambda entry: (entry["fireTime"], entry["label"]))
    return timers[:max_timers]


def run(config_path: Path) -> dict[str, Any]:
    config = load_config(config_path)
    token = load_cached_token(config)
    timeout_seconds = int(config.get("poll_timeout_seconds") or 8)

    if not token and has_refresh_credentials(config):
        recent_error = recent_auth_failure(config)
        if recent_error:
            return build_result(config, ok=False, timers=[], error=recent_error)
        token = refresh_local_token(config)

    if not token:
        return build_result(
            config,
            ok=False,
            timers=[],
            error=(
                "Google Hub Token fehlt. Setze local_auth_token oder hinterlege "
                "google_master_token bzw. google_username/google_password in "
                f"{config_path}."
            ),
        )

    try:
        payload = fetch_timer_payload(str(config.get("device_ip") or "").strip(), token, timeout_seconds)
        timers = normalize_timers(payload, int(config.get("max_timers") or 5))
        return build_result(config, ok=True, timers=timers, error="")
    except urllib.error.HTTPError as exc:
        if exc.code == 401 and has_refresh_credentials(config):
            token = refresh_local_token(config)
            payload = fetch_timer_payload(str(config.get("device_ip") or "").strip(), token, timeout_seconds)
            timers = normalize_timers(payload, int(config.get("max_timers") or 5))
            return build_result(config, ok=True, timers=timers, error="")

        return build_result(config, ok=False, timers=[], error=f"HTTP {exc.code} beim Abfragen des Nest Hub.")
    except Exception as exc:
        return build_result(config, ok=False, timers=[], error=str(exc))


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", default=DEFAULT_CONFIG_PATH)
    args = parser.parse_args()

    result = run(Path(args.config))
    print(json.dumps(result, ensure_ascii=False, separators=(",", ":")))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
