# Public openHAB Example

This repository is a sanitized public copy of a real openHAB setup.

The configuration in this repository is provided under the MIT License. This
does not replace or relicense openHAB itself or third-party components; their
original licenses continue to apply.

What was removed or replaced:
- passwords, tokens, API keys, usernames, email addresses, MAC addresses and other secrets
- personal names, calendar names and device labels that identified residents
- location names, addresses, postal codes, GPS coordinates and private network details
- runtime data, auth caches, debug dumps, generated feeds, backups and vendored dependencies

Before using this setup yourself:
- replace placeholder values in `services/` and `things/`
- restore your own credentials locally instead of committing them
- review `html/` helper scripts before enabling any external sync jobs
