"""Build a 6x4 contact sheet from rendered verification stills."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw


def main():
    stills_dir = Path(sys.argv[1])
    out_path = Path(sys.argv[2]) if len(sys.argv) > 2 else stills_dir.parent / "Contact Sheet.jpg"
    times = json.loads((stills_dir / "times.json").read_text())
    cols, rows, tw, th, pad = 6, 4, 270, 480, 12
    sheet = Image.new("RGB", (cols * (tw + pad) + pad, rows * (th + 26 + pad) + pad), (12, 15, 18))
    draw = ImageDraw.Draw(sheet)
    for i, t in enumerate(times):
        im = Image.open(stills_dir / f"{i:02d}.jpg").resize((tw, th), Image.Resampling.LANCZOS)
        c, r = i % cols, i // cols
        x, y = pad + c * (tw + pad), pad + r * (th + 26 + pad)
        sheet.paste(im, (x, y))
        draw.text((x + 4, y + th + 4), f"#{i:02d}  {t:05.2f}s", fill=(235, 225, 205))
    sheet.save(out_path, quality=92)
    print(f"Saved contact sheet -> {out_path}")


if __name__ == "__main__":
    main()
