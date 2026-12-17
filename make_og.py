#!/usr/bin/env python3
"""선교팀 앱 메이커 — 카톡/페이스북 링크 미리보기 이미지(og:image) 생성"""
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
REG = '/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf'

img = Image.new('RGB', (W, H), '#2f6b5e')
d = ImageDraw.Draw(img)

# 세로 그라데이션
top = (47, 107, 94)
bot = (58, 107, 82)
for y in range(H):
    t = y / (H - 1)
    c = tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3))
    d.line([(0, y), (W, y)], fill=c)

# 따뜻한 빛무리
glow = Image.new('L', (W, H), 0)
gd = ImageDraw.Draw(glow)
gd.ellipse([W - 470, -260, W + 200, 330], fill=90)
glow = glow.filter(__import__('PIL.ImageFilter', fromlist=['GaussianBlur']).GaussianBlur(120))
warm = Image.new('RGB', (W, H), (255, 226, 176))
img = Image.composite(warm, img, glow.point(lambda v: int(v * 0.55)))
d = ImageDraw.Draw(img)

f_big = ImageFont.truetype(REG, 92)
f_sub = ImageFont.truetype(REG, 44)
f_desc = ImageFont.truetype(REG, 30)
f_chip = ImageFont.truetype(REG, 26)
f_credit = ImageFont.truetype(REG, 26)

# 반투명 도형은 RGBA 오버레이에 그린 뒤 합성 (RGB에는 알파가 없다)
badge = '무료 · 서버비 없음 · 회원가입 없음'
bw = 26 + d.textlength(badge, font=f_chip) + 26
chips = ['현지 회화 · 발음 듣기', '일정 · 구글 지도', '준비물 · 에티켓']
chips_w = [d.textlength(c, font=f_chip) + 44 for c in chips]

ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
od = ImageDraw.Draw(ov)
od.rounded_rectangle([72, 62, 72 + bw, 112], 25, fill=(255, 255, 255, 40), outline=(255, 255, 255, 80), width=2)
x = 72
for c, w in zip(chips, chips_w):
    od.rounded_rectangle([x, 424, x + w, 476], 16, fill=(255, 255, 255, 44), outline=(255, 255, 255, 70), width=1)
    x += w + 12
od.line([(72, 540), (W - 72, 540)], fill=(255, 255, 255, 60), width=1)
img = Image.alpha_composite(img.convert('RGBA'), ov).convert('RGB')
d = ImageDraw.Draw(img)
d.text((85, 74), badge, font=f_chip, fill=(240, 248, 244))

# 제목
d.text((70, 150), '선교팀 앱 메이커', font=f_big, fill=(255, 255, 255),
       stroke_width=1, stroke_fill=(255, 255, 255))
d.text((72, 272), '우리 팀만의 아웃리치 앱을 3분 만에', font=f_sub, fill=(246, 239, 228))
d.text((72, 338), '서버비·회원가입 없이, 링크 하나로 팀원들과 공유하세요', font=f_desc, fill=(214, 232, 224))

# 기능 칩 글자
x = 72
for c, w in zip(chips, chips_w):
    d.text((x + 22, 436), c, font=f_chip, fill=(240, 248, 244))
    x += w + 12

# 크레딧
d.text((72, 556), '제작 · 나눔   맑은물속교회', font=f_credit, fill=(226, 240, 233))

img.save('/workspace/work_gh_mission_builder/og-image.png', optimize=True)
print('saved')
