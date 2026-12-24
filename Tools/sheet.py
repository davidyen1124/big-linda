"""contact sheet: uv run --with pillow python Tools/sheet.py out.jpg cols cellw file…"""
import sys, os
from PIL import Image, ImageDraw
out, cols, cw, files = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
I = [Image.open(f).convert('RGB') for f in files]; I = [i.resize((cw, round(i.height * cw / i.width)), Image.LANCZOS) for i in I]; ch = max(i.height for i in I) + 16
S = Image.new('RGB', (cols * cw, ch * (-(-len(I) // cols))), (24, 24, 24)); d = ImageDraw.Draw(S)
for k, i in enumerate(I): x, y = k % cols * cw, k // cols * ch; S.paste(i, (x, y + 16)); d.text((x + 4, y + 2), os.path.basename(files[k])[:cw // 6], fill=(255, 255, 0))
S.save(out, quality=88)
