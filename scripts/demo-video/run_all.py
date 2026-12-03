"""One-command orchestrator for Canto v2 hybrid real + Apple motion-graphics demo pipeline."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import capture_chapters  # noqa: E402
import compose_final  # noqa: E402
import load_cloudmusic_assets  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Canto Demo Video v2 Production Pipeline")
    parser.add_argument("--skip-fetch", action="store_true", help="Reuse cached D:\\CloudMusic tracks & extracted covers.")
    parser.add_argument("--compose-only", action="store_true", help="Skip capture and only compose final video.")
    parser.add_argument(
        "--chapter",
        nargs="*",
        help="Re-record specific chapter(s) (e.g. --chapter ch01 ch04) then re-compose.",
    )
    args = parser.parse_args()

    if not args.compose_only:
        if not args.skip_fetch:
            load_cloudmusic_assets.main()
        capture_chapters.capture_chapters(args.chapter if args.chapter else None)

    compose_final.compose_final()


if __name__ == "__main__":
    main()
