#!/usr/bin/env python3
"""
Build a simple local dashboard feed for the TV dashboard.

This keeps the browser completely away from openHAB REST auth and instead
generates one static JSON file directly on the Pi.
"""

from __future__ import annotations

import json
import re
import subprocess
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo


BASE_DIR = Path(__file__).resolve().parent
FEED_PATH = BASE_DIR / "openhab-dashboard-feed.json"
TIMER_SCRIPT = "/etc/openhab/scripts/google_hub_kueche_timers.py"
TIMER_CONFIG = "/etc/openhab/services/google_hub_kueche_timers.json"
OWM_THINGS_PATH = Path("/etc/openhab/things/OpenWaetherMap.things")
ICAL_THINGS_PATH = Path("/etc/openhab/things/iCal.things")
LOCAL_TZ = ZoneInfo("Europe/Berlin")
TIMER_SLOT_COUNT = 5


def iso_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def read_existing_items() -> dict[str, str]:
    if not FEED_PATH.exists():
        return {}
    try:
        payload = json.loads(FEED_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {}
    items = payload.get("items", {})
    if isinstance(items, dict):
        return {str(key): str(value) for key, value in items.items()}
    return {}


def write_feed(items: dict[str, str]) -> None:
    payload = {
        "updatedAt": iso_now(),
        "items": items,
    }
    FEED_PATH.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def fetch_json(url: str) -> dict:
    request = urllib.request.Request(url, headers={"User-Agent": "google-tv-dashboard/1.0"})
    with urllib.request.urlopen(request, timeout=20) as response:
        return json.loads(response.read().decode("utf-8"))


def fetch_text(url: str) -> str:
    request = urllib.request.Request(url, headers={"User-Agent": "google-tv-dashboard/1.0"})
    with urllib.request.urlopen(request, timeout=20) as response:
        return response.read().decode("utf-8", errors="replace")


def parse_openweather_config() -> dict[str, str]:
    text = OWM_THINGS_PATH.read_text(encoding="utf-8", errors="replace")
    apikey_match = re.search(r'apikey="([^"]+)"', text)
    location_match = re.search(r'location="([^"]+),([^"]+)"', text)
    if not apikey_match or not location_match:
        raise RuntimeError("OpenWeatherMap-Konfiguration nicht gefunden.")
    return {
        "apikey": apikey_match.group(1).strip(),
        "lat": location_match.group(1).strip(),
        "lon": location_match.group(2).strip(),
    }


def from_unix(value: object) -> datetime | None:
    try:
        return datetime.fromtimestamp(int(value), tz=LOCAL_TZ)
    except Exception:
        return None


def iso_local(date: datetime | None) -> str:
    if not date:
        return ""
    return date.isoformat()


def weather_description(source: dict) -> str:
    weather = source.get("weather") or []
    if isinstance(weather, list) and weather:
        first = weather[0] or {}
        return str(first.get("description") or "").strip()
    return ""


def number_str(value: object, digits: int = 1) -> str:
    try:
        number = float(value)
    except Exception:
        return ""
    return f"{number:.{digits}f}"


def build_weather_items() -> dict[str, str]:
    config = parse_openweather_config()
    url = (
        "https://api.openweathermap.org/data/3.0/onecall"
        f"?lat={config['lat']}&lon={config['lon']}"
        f"&appid={config['apikey']}&units=metric&lang=de"
    )
    payload = fetch_json(url)

    current = payload.get("current", {}) or {}
    hourly = list(payload.get("hourly", []) or [])
    daily = list(payload.get("daily", []) or [])

    forecast3h = hourly[3] if len(hourly) > 3 else (hourly[0] if hourly else {})
    today = daily[0] if daily else {}
    tomorrow = daily[1] if len(daily) > 1 else {}
    day2 = daily[2] if len(daily) > 2 else {}
    day3 = daily[3] if len(daily) > 3 else {}

    items = {
        "Weather_Forecast3h_Temp": number_str(forecast3h.get("temp")),
        "WS3500OutTempSmoothed": number_str(current.get("temp")),
        "WS3500OutTempFiltered": number_str(current.get("temp")),
        "WS3500OutTemp": number_str(current.get("temp")),
        "Weather_Forecast3h_AppTemp": number_str(forecast3h.get("feels_like")),
        "Weather_Today_ApparentDay": number_str((today.get("feels_like") or {}).get("day")),
        "Weather_Today_DayTemp": number_str((today.get("temp") or {}).get("day")),
        "Weather_Forecast3h_Cond": weather_description(forecast3h),
        "Weather_Forecast3h_Time": iso_local(from_unix(forecast3h.get("dt"))),
        "Weather_Today_Condition": weather_description(today),
        "Weather_Today_WindSpeed": number_str(current.get("wind_speed")),
        "WS3500WindSpd": number_str(current.get("wind_speed")),
        "Weather_Today_Sunrise": iso_local(from_unix(today.get("sunrise"))),
        "Weather_Today_Sunset": iso_local(from_unix(today.get("sunset"))),
        "Sonnenuntergang": iso_local(from_unix(today.get("sunset"))),
        "Weather_Today_UV": number_str(today.get("uvi")),
        "Weather_Today_Humidity": str(today.get("humidity") or current.get("humidity") or ""),
        "WS3500OutHum": str(today.get("humidity") or current.get("humidity") or ""),
        "Weather_Today_Time": iso_local(from_unix(today.get("dt"))),
        "Weather_Today_MaxTemp": number_str((today.get("temp") or {}).get("max")),
        "Weather_Today_MinTemp": number_str((today.get("temp") or {}).get("min")),
        "Weather_Tomorrow_Time": iso_local(from_unix(tomorrow.get("dt"))),
        "Weather_Tomorrow_Condition": weather_description(tomorrow),
        "Weather_Tomorrow_MaxTemp": number_str((tomorrow.get("temp") or {}).get("max")),
        "Weather_Tomorrow_MinTemp": number_str((tomorrow.get("temp") or {}).get("min")),
        "Weather_Day2_Time": iso_local(from_unix(day2.get("dt"))),
        "Weather_Day2_Condition": weather_description(day2),
        "Weather_Day2_MaxTemp": number_str((day2.get("temp") or {}).get("max")),
        "Weather_Day2_MinTemp": number_str((day2.get("temp") or {}).get("min")),
        "Weather_Day3_Time": iso_local(from_unix(day3.get("dt"))),
        "Weather_Day3_Condition": weather_description(day3),
        "Weather_Day3_MaxTemp": number_str((day3.get("temp") or {}).get("max")),
        "Weather_Day3_MinTemp": number_str((day3.get("temp") or {}).get("min")),
    }
    return items


def unfold_ics_lines(text: str) -> list[str]:
    lines: list[str] = []
    for raw in text.replace("\r\n", "\n").replace("\r", "\n").split("\n"):
        if not raw:
            lines.append("")
            continue
        if raw.startswith(" ") and lines:
            lines[-1] += raw[1:]
        else:
            lines.append(raw)
    return lines


def parse_ics_datetime(raw: str, is_date: bool, tzid: str | None) -> tuple[datetime, bool] | tuple[None, bool]:
    value = raw.strip()
    if not value:
        return None, is_date
    if is_date:
        dt = datetime.strptime(value, "%Y%m%d").replace(tzinfo=LOCAL_TZ)
        return dt, True
    if value.endswith("Z"):
        dt = datetime.strptime(value, "%Y%m%dT%H%M%SZ").replace(tzinfo=timezone.utc).astimezone(LOCAL_TZ)
        return dt, False
    zone = LOCAL_TZ
    if tzid:
        try:
            zone = ZoneInfo(tzid)
        except Exception:
            zone = LOCAL_TZ
    dt = datetime.strptime(value, "%Y%m%dT%H%M%S").replace(tzinfo=zone)
    return dt.astimezone(LOCAL_TZ), False


def parse_ics_events(text: str) -> list[dict]:
    lines = unfold_ics_lines(text)
    events: list[dict] = []
    current: dict | None = None
    for line in lines:
        if line == "BEGIN:VEVENT":
            current = {}
            continue
        if line == "END:VEVENT":
            if current and current.get("summary") and current.get("start"):
                events.append(current)
            current = None
            continue
        if current is None or ":" not in line:
            continue
        key_part, value = line.split(":", 1)
        parts = key_part.split(";")
        key = parts[0]
        params = {}
        for part in parts[1:]:
            if "=" in part:
                p_key, p_value = part.split("=", 1)
                params[p_key] = p_value
        if key == "SUMMARY":
            current["summary"] = value.strip()
        elif key == "STATUS":
            current["status"] = value.strip().upper()
        elif key in ("DTSTART", "DTEND"):
            parsed, is_all_day = parse_ics_datetime(
                value,
                params.get("VALUE") == "DATE",
                params.get("TZID"),
            )
            if parsed:
                current["start" if key == "DTSTART" else "end"] = parsed
                if key == "DTSTART":
                    current["all_day"] = is_all_day
    return events


def filter_upcoming_events(events: list[dict], limit: int = 10) -> list[dict]:
    now = datetime.now(LOCAL_TZ)
    result = []
    for event in events:
        if str(event.get("status") or "").upper() == "CANCELLED":
            continue
        start = event.get("start")
        end = event.get("end") or start
        if not start:
            continue
        if end and end < now:
            continue
        result.append(event)
    result.sort(key=lambda event: event["start"])
    return result[:limit]


def parse_calendar_urls() -> dict[str, str]:
    text = ICAL_THINGS_PATH.read_text(encoding="utf-8", errors="replace")
    wanted = {
        "gb": "resident_a_calendar",
        "blue": "deadbeef",
        "orange": "resident_b_calendar_public",
        "green": "familygreen_public",
    }
    result: dict[str, str] = {}
    for prefix, thing_id in wanted.items():
        match = re.search(rf'calendar:{re.escape(thing_id)}.*?\[\s*url="([^"]+)"', text)
        if match:
            result[prefix] = match.group(1).strip()
    return result


def build_calendar_items() -> dict[str, str]:
    urls = parse_calendar_urls()
    items: dict[str, str] = {}
    for prefix in ("gb", "blue", "orange", "green"):
        events: list[dict] = []
        url = urls.get(prefix, "")
        if url:
            events = filter_upcoming_events(parse_ics_events(fetch_text(url)))
        for index in range(10):
            base = f"{prefix}_upcoming_{index + 1}_"
            event = events[index] if index < len(events) else None
            if not event:
                items[base + "title"] = ""
                items[base + "begin"] = ""
                items[base + "end"] = ""
                continue
            items[base + "title"] = str(event.get("summary") or "")
            items[base + "begin"] = iso_local(event.get("start"))
            items[base + "end"] = iso_local(event.get("end"))
    return items


def build_timer_items() -> dict[str, str]:
    result = subprocess.run(
        ["python3", TIMER_SCRIPT, "--config", TIMER_CONFIG],
        check=True,
        capture_output=True,
        text=True,
        timeout=25,
    )
    payload = json.loads(result.stdout.strip() or "{}")
    timers = list(payload.get("timers", []) or [])

    items: dict[str, str] = {
        "NestHubKueche_TimerActive": "ON" if timers else "OFF",
        "NestHubKueche_TimerCount": str(len(timers)),
        "NestHubKueche_TimerSummary": " | ".join(str(timer.get("label") or "Timer") for timer in timers),
        "NestHubKueche_TimerLastSync": str(payload.get("fetchedAt") or ""),
    }

    for index in range(1, TIMER_SLOT_COUNT + 1):
        prefix = f"NestHubKueche_Timer{index}_"
        timer = timers[index - 1] if index - 1 < len(timers) else None
        if not timer:
            items[prefix + "Id"] = ""
            items[prefix + "Label"] = ""
            items[prefix + "FireTime"] = ""
            items[prefix + "RemainingSeconds"] = "0"
            items[prefix + "Status"] = ""
            items[prefix + "Active"] = "OFF"
            continue

        items[prefix + "Id"] = str(timer.get("id") or "")
        items[prefix + "Label"] = str(timer.get("label") or f"Timer {index}")
        items[prefix + "FireTime"] = str(timer.get("fireTime") or "")
        items[prefix + "RemainingSeconds"] = str(int(round(float(timer.get("remainingSeconds") or 0))))
        items[prefix + "Status"] = str(timer.get("status") or "")
        items[prefix + "Active"] = "ON" if timer.get("active") else "OFF"

    return items


def main() -> int:
    items = read_existing_items()

    try:
        items.update(build_weather_items())
    except Exception as exc:
        items["Weather_Forecast3h_Cond"] = items.get("Weather_Forecast3h_Cond", "")
        items["Weather_Today_Condition"] = items.get("Weather_Today_Condition", "")
        items["Weather_Feed_Error"] = str(exc)

    try:
        items.update(build_timer_items())
    except Exception as exc:
        items["NestHubKueche_TimerActive"] = "OFF"
        items["NestHubKueche_TimerCount"] = "0"
        items["NestHubKueche_TimerSummary"] = ""
        items["NestHubKueche_TimerError"] = str(exc)

    try:
        items.update(build_calendar_items())
    except Exception as exc:
        items["Calendar_Feed_Error"] = str(exc)

    write_feed(items)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
