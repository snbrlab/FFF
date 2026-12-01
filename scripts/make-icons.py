"""앱 아이콘 생성: 메인 로고(작은 집)와 같은 그림. python3 scripts/make-icons.py
- src/app/icon.png (512, 파비콘·검색 탭), src/app/apple-icon.png (180, iOS 홈 화면), public/icon-192.png · icon-512.png (manifest)
- 4배로 그린 뒤 줄여서 가장자리를 매끈하게. "3F" 글자는 Cloudsofa 남김체로 그린다(폰트 파일 자체는 저장소에 넣지 않음: src/app/fonts, git 제외).
"""
from PIL import Image, ImageDraw, ImageFont
import os

ROOT = os.path.join(os.path.dirname(__file__), "..")
FONT = os.path.join(ROOT, "src/app/fonts/Cloudsofa_namgim-Regular.ttf")
BLUSH, BRICK, INK, WHITE = (241, 215, 200), (192, 95, 88), (62, 59, 47), (255, 255, 255)
BRICK_DARK = tuple(int(c * .7) for c in BRICK)
GROUND = tuple(int(b * .45 + o * .55) for b, o in zip(BLUSH, (156, 154, 107)))  # 올리브 55%

def draw(size: int, house: float = 0.80, maskable: bool = False) -> Image.Image:
    """house: 집 높이가 캔버스에서 차지하는 비율. maskable 은 안드로이드가 둥글게(지름 80%) 잘라도 안 잘리게 작게"""
    K = 4                                   # 슈퍼샘플링 배율
    N = size * K
    img = Image.new("RGB", (N, N), BLUSH)
    d = ImageDraw.Draw(img)
    # 로고 좌표(가로 148, 세로 6~170)를 캔버스 안에 배치. 일반: 위 8% 띄우고 아래는 마당 / maskable: 정중앙
    s = N * house / 164
    ox = N * 0.5 - 80 * s
    oy = N * 0.5 - 88 * s if maskable else N * 0.08 - 6 * s
    P = lambda x, y: (ox + x * s, oy + y * s)
    R = lambda x0, y0, x1, y1: [P(x0, y0), P(x1, y1)]

    d.rectangle([0, P(0, 170)[1], N, N], fill=GROUND)                       # 마당
    d.rectangle(R(108, 12, 120, 44), fill=BRICK_DARK)                        # 굴뚝
    d.polygon([P(80, 6), P(154, 58), P(6, 58)], fill=BRICK)                  # 지붕
    d.rectangle(R(18, 58, 142, 170), fill=WHITE, outline=INK, width=int(3 * s))  # 벽
    d.rectangle(R(70, 158, 90, 170), fill=INK)                               # 문
    d.pieslice([P(70, 148), P(90, 168)], 180, 360, fill=INK)
    d.rectangle(R(70, 158, 90, 170), fill=INK)
    # 벽 안 글줄(로고의 Friend of a / Friend is a / Friend 를 선으로): 작은 크기에서도 "글이 적힌 집"으로 보이게
    for y, w in [(88, 78), (110, 78), (132, 44)]:
        d.rounded_rectangle(R(80 - w / 2, y - 3.5, 80 + w / 2, y + 3.5), radius=3.5 * s, fill=INK)
    f = ImageFont.truetype(FONT, int(36 * s))
    d.text(P(80, 50), "3F", font=f, fill=WHITE, anchor="ms")                 # 지붕 안 3F
    return img.resize((size, size), Image.LANCZOS)

for size, path, kw in [
    (512, "src/app/icon.png", {}), (180, "src/app/apple-icon.png", {}),
    (192, "public/icon-192.png", {}), (512, "public/icon-512.png", {}),
    (512, "public/icon-maskable-512.png", {"house": 0.62, "maskable": True}),
]:
    draw(size, **kw).save(os.path.join(ROOT, path), optimize=True)
    print("만듦", path, size)
