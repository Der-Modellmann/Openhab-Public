#!/usr/bin/env python3
"""
Exchange an EmbeddedSetup oauth_token for a long-lived Google master token.

Usage:
  python google_master_token_from_embedded_oauth.py \
    --email=user1@example.invalid \
    --oauth-token='oauth2_4/...' \
    --android-id=0123456789abcdef
"""

from __future__ import annotations

import argparse
import json
import sys

import gpsoauth


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--email", required=True, help="Google account email address")
    parser.add_argument(
        "--oauth-token",
        required=True,
        help="Short-lived oauth_token cookie value from accounts.google.com/EmbeddedSetup",
    )
    parser.add_argument(
        "--android-id",
        default="0123456789abcdef",
        help="Android ID to use for token exchange",
    )
    args = parser.parse_args()

    response = gpsoauth.exchange_token(args.email, args.oauth_token, args.android_id)
    payload = {
        "ok": "Token" in response,
        "android_id": args.android_id,
        "response": response,
        "master_token": response.get("Token", ""),
    }
    print(json.dumps(payload, ensure_ascii=False, indent=2))
    return 0 if payload["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
