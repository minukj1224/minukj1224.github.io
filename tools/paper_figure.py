#!/usr/bin/env python3
"""논문 PDF에서 아키텍처 그림을 잘라 블로그 글에 붙인다. (필요: pip install pymupdf pillow)

  paper_figure.py find paper.pdf               그림 설명과 쪽 번호를 모두 보여 준다
  paper_figure.py view paper.pdf 4 view.png    4쪽을 눈금(pt)과 함께 그린다. 여기서 자를 상자(x0,y0,x1,y1)를 고른다
  paper_figure.py cut paper.pdf 4 55,60,556,292 PFT "PFT 전체 구조" "Figure 2" [--thumb 55,60,400,170]
        저장소 폴더에서 실행한다. 파일 세 개가 생긴다.
          assets/img/figures/PFT.webp      글 머리에서 제목 옆에 나오는 그림
          assets/img/figures/PFT-s.webp    목록에 나오는 2:1 그림 (--thumb 상자, 없으면 전체)
          _data/figures/PFT.yml            그림 설명, 논문의 그림 번호, 크기

- 이름(PFT)은 글 파일 이름에서 날짜를 뺀 것과 똑같이 쓴다. 빈칸은 _로 바꾼다.
- 상자는 여백을 넉넉히 잡아도 된다. 흰 여백은 자동으로 잘린다. 그림 설명 글(Figure 2. ...)은 상자에 넣지 않는다.
- 어떤 그림을 고르나: 전체 구조(architecture, framework, overview, pipeline)가 먼저다. 구조 그림이 없는 논문은 제안 방법을 나타내는 그림을 쓴다. 성능 비교 그래프나 결과 사진은 쓰지 않는다.
- 전체 구조 그림이 작은 칸에서 알아보기 어려울 만큼 복잡하면 --thumb로 핵심 부분만 고른다. 상자나 글자가 중간에 잘리지 않게 한다.
- 자른 뒤에는 그림 두 개를 직접 열어 본다. 옆 단의 글이나 그림 설명이 들어갔으면 상자를 고쳐 다시 자른다.
- 출처(논문 링크와 그림 번호)는 글 화면에 자동으로 나온다. 글의 front matter에는 아무것도 쓰지 않는다.
"""
import io, os, re, sys
import pymupdf
from PIL import Image, ImageChops, ImageDraw

TW, TH, TP = 880, 440, 26          # 목록 그림의 크기와 안쪽 여백
box = lambda s: pymupdf.Rect(*map(float, s.split(',')))

def trim(im):
    d = ImageChops.difference(im, Image.new('RGB', im.size, 'white')).convert('L').point(lambda v: 255 * (v > 12))
    return im.crop(d.getbbox())

def render(page, r, width):
    z = min(12, width / r.width)
    p = page.get_pixmap(matrix=pymupdf.Matrix(z, z), clip=r, alpha=False)
    return Image.open(io.BytesIO(p.tobytes('png'))).convert('RGB')

def scale(im, w, h):
    k = min(w / im.width, h / im.height)
    return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)

def save(im, path, q):
    """글자가 또렷하도록 무손실로 저장하고, 너무 크면 손실 압축을 쓴다."""
    a, b = io.BytesIO(), io.BytesIO()
    im.save(a, 'webp', lossless=True, quality=90, method=6); im.save(b, 'webp', quality=q, method=6)
    d = a.getvalue() if a.tell() < 1.4 * b.tell() else b.getvalue()
    open(path, 'wb').write(d)
    return len(d) // 1024

def put(im, th, slug, text, fig='', note=''):
    assert re.fullmatch(r'[A-Za-z0-9_-]+', slug), '이름에는 영문자, 숫자, -, _만 쓴다'
    assert os.path.exists('_config.yml'), '블로그 저장소 폴더에서 실행한다'
    os.makedirs('assets/img/figures', exist_ok=True); os.makedirs('_data/figures', exist_ok=True)
    im = trim(im); im = scale(im, min(1800, im.width), 1400) if im.width > 1800 or im.height > 1400 else im
    a = save(im, f'assets/img/figures/{slug}.webp', 90)
    t = scale(trim(th), TW - 2 * TP, TH - 2 * TP); s = Image.new('RGB', (TW, TH), 'white'); s.paste(t, ((TW - t.width) // 2, (TH - t.height) // 2))
    b = save(s, f'assets/img/figures/{slug}-s.webp', 84)
    y = f'text: "{text}"\n' + (f'from: {fig}\n' if fig else '') + (f'note: "{note}"\n' if note else '') + f'width: {im.width}\nheight: {im.height}\n'
    open(f'_data/figures/{slug}.yml', 'w').write(y)
    print(f'{slug}: {im.width}x{im.height} ({im.width / im.height:.2f}), {a} KB, 목록 {b} KB')

def cut(pdf, n, r, slug, text, fig, thumb=None):
    page = pymupdf.open(pdf)[int(n) - 1]
    put(render(page, box(r), 2400), render(page, box(thumb or r), 2000), slug, text, fig)

def find(pdf):
    for n, page in enumerate(pymupdf.open(pdf), 1):
        for x0, y0, x1, y1, t, *_ in page.get_text('blocks'):
            t = ' '.join(t.split())
            if re.match(r'(Figure|Fig\.|Table 1\b)\s*\w+', t): print(f'{n}쪽 {x0:.0f},{y0:.0f},{x1:.0f},{y1:.0f}  {t[:170]}')

def view(pdf, n, out):
    page = pymupdf.open(pdf)[int(n) - 1]
    im = render(page, page.rect, page.rect.width * 1.8); d, k = ImageDraw.Draw(im), im.width / page.rect.width
    for v in range(0, int(max(page.rect.width, page.rect.height)), 50):
        d.line([(v * k, 0), (v * k, im.height)], fill=(255, 120, 120)); d.text((v * k + 2, 2), str(v), fill='red')
        d.line([(0, v * k), (im.width, v * k)], fill=(120, 160, 255)); d.text((2, v * k + 1), str(v), fill='blue')
    im.save(out)

if __name__ == '__main__':
    a = sys.argv[1:]
    th = a.pop(a.index('--thumb') + 1) if '--thumb' in a else None
    a = [x for x in a if x != '--thumb']
    if a[:1] == ['find'] and len(a) == 2: find(a[1])
    elif a[:1] == ['view'] and len(a) == 4: view(*a[1:])
    elif a[:1] == ['cut'] and len(a) == 7: cut(*a[1:], thumb=th)
    else: sys.exit(__doc__)
