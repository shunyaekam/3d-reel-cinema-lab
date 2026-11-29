#!/usr/bin/env python3
"""One-command scaffolder for the PS2 / Y2K 3D Cinema Reel Factory.

Usage:
    python3 scaffold_reel.py "/Users/shunyaekam/Documents/My Topic" [--title "My Topic"]
"""
import argparse
import shutil
import sys
from pathlib import Path

TEMPLATE_DIR = Path(__file__).resolve().parent.parent / "resources" / "template"


def main():
    parser = argparse.ArgumentParser(description="Scaffold a new PS2 / Y2K 3D Instagram Reel project.")
    parser.add_argument("project_dir", help="Target project folder (e.g. '/Users/shunyaekam/Documents/Black Holes')")
    parser.add_argument("--title", default=None, help="Optional HTML title override")
    args = parser.parse_args()

    project_dir = Path(args.project_dir).expanduser().resolve()
    prod_dir = project_dir / "Production"
    if prod_dir.exists():
        print(f"ERROR: {prod_dir} already exists. Refusing to overwrite.", file=sys.stderr)
        sys.exit(1)

    if not TEMPLATE_DIR.exists():
        print(f"ERROR: Template directory missing at {TEMPLATE_DIR}", file=sys.stderr)
        sys.exit(1)

    prod_dir.mkdir(parents=True, exist_ok=True)

    # Copy reusable Assets (Fonts, Textures, Sound, local Three.js Lib)
    shutil.copytree(TEMPLATE_DIR / "Assets", prod_dir / "Assets")

    # Copy immutable core engine modules (never need rewriting between videos!)
    for fname in ["index.html", "stage.mjs", "postfx.mjs", "ui.mjs", "render.mjs", "narrate_edge.py", "make_sheet.py"]:
        shutil.copy2(TEMPLATE_DIR / fname, prod_dir / fname)

    # Copy example starter templates for the 4 per-topic files
    for src_name, dst_name in [
        ("Narration.example.txt", "Narration.txt"),
        ("timing.example.py", "timing.py"),
        ("world.example.mjs", "world.mjs"),
        ("film.example.mjs", "film.mjs"),
    ]:
        shutil.copy2(TEMPLATE_DIR / src_name, prod_dir / dst_name)

    title = args.title or project_dir.name
    html_path = prod_dir / "index.html"
    html_path.write_text(
        html_path.read_text(encoding="utf-8").replace(
            "P vs NP — PS2 / Brat Halftone 3D Pipeline",
            f"{title} — PS2 / Brat Halftone 3D Pipeline",
        ),
        encoding="utf-8",
    )

    print(f"Scaffolded ready-to-build reel project at: {prod_dir}")
    print("Only 4 per-topic files need customizing:")
    print(f"  1. {prod_dir / 'Narration.txt'}")
    print(f"  2. {prod_dir / 'timing.py'}   (update PHRASES cues + SFX choreography)")
    print(f"  3. {prod_dir / 'world.mjs'}   (build 3-4 realistic 3D scenes, annotations, focusObject)")
    print(f"  4. {prod_dir / 'film.mjs'}    (wire zones[], bridge times, joltTimes, sweepBlur)")


if __name__ == "__main__":
    main()
