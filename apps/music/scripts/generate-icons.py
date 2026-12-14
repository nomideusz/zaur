#!/usr/bin/env python3
"""Regenerate Music's duotone bird with the shared Zaur icon generator."""
from pathlib import Path
from runpy import run_path


if __name__ == "__main__":
    script = Path(__file__).resolve().parents[2] / "mail2" / "scripts" / "zaur-bird.py"
    bird = run_path(str(script))
    bird["music_icons"](*bird["trace"]())
