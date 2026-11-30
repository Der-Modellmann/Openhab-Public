# openHAB 5 examples: MQTT, Tasmota, WLED and energy automation

Practical file-based smart home examples from an openHAB configuration: connect devices, explore rules and adapt one integration at a time.

**[Start here: choose an example](guides/README.md)** · [Projektwebsite / Website](https://der-modellmann.github.io/Openhab-Public/) · [Deutsch](#deutsch)

## Pick a useful starting point

| I want to… | Start here |
| --- | --- |
| Learn with virtual Items, a small UI and simple rules | [Tutorial collection](guides/README.md) |
| Switch a Tasmota relay and read its actual state | [Minimal MQTT + Tasmota tutorial](guides/mqtt-tasmota.md) |
| Control WLED colour and brightness | [Minimal WLED tutorial](guides/wled.md) |
| Explore SMA, solar forecasting or cellar ventilation | [Example map with source files and dependencies](guides/README.md) |
| Set up the Google TV dashboard | [Dashboard setup guide](html/google-tv-dashboard/README.md) |

The collection now includes twelve tutorials in German, from a first virtual Item to MQTT sensors, Astro, JavaScript and persistence. They are documentation examples; a full runtime test in a separate openHAB installation has not been performed. The larger configuration contains installation-specific dependencies; start with one device and check its states before enabling rules.

## About this configuration

This public reference includes Things, Items, DSL rules, JavaScript automation, sitemaps and helper scripts for MQTT, Tasmota, Chromecast, WLED, SMA, solar forecasting, heating, sensors and cameras.

MIT-licensed configuration; openHAB and third-party components retain their own licenses. Private values have been replaced with placeholders. Supply your own addresses and credentials locally.

## Before you copy

- Install the bindings required by the selected example.
- Keep Thing UIDs and Item channel links consistent.
- Review dependencies and placeholders in `services/`, `things/` and helper scripts.
- Keep credentials out of commits.

Questions or improvements? [Open an issue](https://github.com/Der-Modellmann/Openhab-Public/issues) with the example path, openHAB version and relevant logs. German and English are welcome.

## Configuration Overview

The counts below are based on the active configuration files in this
repository. Files ending in `.disabled` are not included.

### Things

There are **104 Thing definitions** in **74 `.things` files**: 14 bridges and
90 Thing entities.

| Binding | Count | Typical use |
| --- | ---: | --- |
| MQTT | 57 | sensors, switches, thermostats, cameras and custom MQTT devices |
| Chromecast | 14 | media players and audio sinks |
| iCalendar | 12 | calendars and event sources |
| Exec | 5 | local scripts and command integrations |
| IP Camera | 3 | camera streams and snapshots |
| Modbus | 2 | meters and energy devices |
| GPS Tracker | 2 | generic resident presence tracking |
| WLED | 1 | addressable lighting |
| Synology Surveillance Station | 1 | network video recorder |
| Telegram | 1 | notification bot |
| System Info | 1 | host and system metrics |
| SolarForecast | 1 | solar forecast data |
| HTTP | 1 | HTTP-based data source |
| Homematic | 1 | Homematic device integration |
| Roborock | 1 | robot vacuum |
| OpenWeatherMap | 1 | weather data |

### Items

There are **2,169 Item definitions** in **93 `.items` files**.

| Item type | Count | Category |
| --- | ---: | --- |
| String | 836 | text, states, metadata and raw payloads |
| Number | 520 | temperatures, energy, counters and measurements |
| Switch | 462 | commands, alarms, modes and enable/disable states |
| DateTime | 150 | timestamps, schedules and calendar values |
| Group | 116 | logical groups for navigation and aggregation |
| Dimmer | 35 | brightness, level and percentage control |
| Image | 17 | images, snapshots and camera data |
| Location | 12 | generic location values |
| Player | 10 | media playback control |
| Color | 5 | RGB and color lighting |
| Contact | 4 | open/closed contacts and doors |
| Rollershutter | 2 | blinds and shutter control |

### Rules and Automations

The repository contains **108 DSL rules** in **37 `.rules` files**, plus
JavaScript automation modules in `automation/js/` and helper scripts in
`scripts/`.

| Area | Included functionality |
| --- | --- |
| Heating and climate | thermostat control, heating cycles, frost protection, humidity and ventilation |
| Presence and security | generic presence states, geofencing, alarms, doorbells and smoke detectors |
| Energy and solar | energy KPIs, meters, battery logic, solar forecasts and availability checks |
| Lighting | sunrise/sunset lighting, dimming, outdoor lights, WLED and UV-light schedules |
| Media and voice | Chromecast control, text-to-speech, dashboard feeds and notifications |
| Cameras and devices | camera status, image recognition, printer, Synology and device maintenance |
| Calendar and schedules | calendar checks, reminders, timers and scheduled resets |
| Weather and sensors | plausibility filters, rolling averages, absolute humidity and weather alarms |
| Robot and garden | mower UI, robot-vacuum room actions, water and garden automations |
| System maintenance | firmware updates, availability monitoring, watchdogs and startup/reset logic |

The configuration also includes 13 JavaScript automation modules and 10 helper
scripts. All credentials and runtime values must be supplied locally by the
person installing the example.

## Deutsch

**[Hier anfangen: Beispiele und Dateiverweise](guides/README.md)** · [Tasmota über MQTT](guides/mqtt-tasmota.md) · [WLED steuern](guides/wled.md)

Dies ist eine bereinigte und wiederverwendbare **openHAB-5-Konfiguration** fuer
Smart Home, Hausautomation und DIY-IoT. Sie enthaelt Things, Items, DSL-Regeln,
JavaScript-Automationen, Sitemaps und Beispiele fuer MQTT, Tasmota, Chromecast,
WLED, SMA-Energiemonitoring, Solarprognosen, Heizung, Sensoren und Kameras.

Die oeffentliche Kopie enthaelt keine privaten Namen, Ortsangaben, Adressen,
Passwoerter, Tokens oder Laufzeitdaten. Vor der Verwendung muessen alle
Platzhalter lokal durch eigene Werte ersetzt werden. Die [deutsche und
englische Projektseite](https://der-modellmann.github.io/Openhab-Public/) bietet
einen schnellen Einstieg.
