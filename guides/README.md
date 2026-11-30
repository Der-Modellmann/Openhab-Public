# Start here / Hier anfangen

Choose one small part of this configuration first. The complete repository models a particular home; copying it wholesale introduces unrelated devices and dependencies.

## Two small tutorials / Zwei kleine Anleitungen

| Goal / Ziel | Start |
| --- | --- |
| Switch a Tasmota relay through MQTT / Tasmota über MQTT schalten | [MQTT + Tasmota](mqtt-tasmota.md) |
| Control WLED colour and brightness / WLED-Farbe und Helligkeit steuern | [WLED](wled.md) |

These are reduced documentation examples derived from the repository. They have been checked against the linked binding documentation, but have **not been tested on hardware as part of this documentation update**. Validate them in your own installation before extending them.

## Explore the existing configuration / Vorhandene Konfiguration erkunden

| Use case | Files | What to adapt |
| --- | --- | --- |
| MQTT/Tasmota device with diagnostics | [Thing](../things/UpSonoff1.things), [Items](../items/UpSonoff1.items) | Broker UID, device topics, transformations and Item groups; the tutorial above deliberately omits these extra dependencies. |
| WLED segments | [Thing](../things/WLED_Werkstatt_Stufe_RGB.things), [Items](../items/WLED_Werkstattstufe_RGB.items) | Device address, segment numbers and channels supported by your installed binding. |
| Solar forecasting | [Thing](../things/forecastsolar.things), [Items](../items/forecastsolar.items), [rules](../rules/forecastsolar.rules) | Local installation details, binding configuration and referenced Items. |
| SMA / Modbus | [Things](../things/SMA.things), [Items](../items/sma.items), [rules](../rules/sma.rules) | Device-specific registers, addresses, units and dependencies. Review write channels before enabling any controls. |
| Cellar ventilation recommendation | [JavaScript](../automation/js/keller_lueftung_text.js) | Four sensor Item names, output Item, local REST access and update timestamps. |
| Google TV dashboard | [Existing setup guide](../html/google-tv-dashboard/README.md) | Follow the component's own instructions and local service requirements. |

## Adapt one example

1. Read its Things, Items and rules together. Search referenced Item names before copying a rule.
2. Install the required bindings; JavaScript files also need the appropriate scripting add-on.
3. Replace example addresses and credentials locally. Keep existing UIDs consistent across Things and Items.
4. Add one device and check its Thing status, Item state and logs.
5. Enable dependent rules only after the input states are correct.

The cellar recommendation, for example, expects temperature values in Celsius, humidity values in percent and sensor updates within 15 minutes. Its assumed wall temperature is an estimate, not a measured surface temperature.

## Questions and improvements

[Open an issue](https://github.com/Der-Modellmann/Openhab-Public/issues) with the example path, openHAB/binding version, expected result and relevant log excerpt. Remove credentials and private details. German and English reports are welcome.

[Back to the project overview](../README.md)
