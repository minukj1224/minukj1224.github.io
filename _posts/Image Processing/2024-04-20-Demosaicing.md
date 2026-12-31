---
layout: post
title: "[영상처리] Demosaicing"
date: 2024-04-20 15:41:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Color and Tone
  - Demosaicing
  - Bayer Pattern
  - Interpolation
excerpt: "색을 하나씩만 재는 센서의 값에서 RGB 영상을 만드는 demosaicing을 정리했다. 센서의 값을 밝기와 두 색 성분으로 나누는 식을 유도하고, 색이 잘못 나오는 이유를 주파수로 설명했다. 화이트 밸런스와 감마의 순서, 보간이 바꾸는 잡음도 사진 24장으로 계산했다."
math: true
---

## 소개

대부분의 카메라 센서는 화소마다 색을 하나만 잰다. Bayer 배열에서는 2×2 칸에 빨강 하나, 초록 둘, 파랑 하나가 놓인다. 사진 파일에 있는 RGB 세 값 중 둘은 주변에서 추정한 값이고, 추정하는 과정을 demosaicing이라고 한다.

{% include plot.html src="demosaicing/hook" w=736 h=215 mw=350 mh=400 alt="등대 사진의 흰 울타리 부분. 센서의 값은 초록색이 강한 격자로 보인다. 쌍선형 보간의 결과는 울타리에 주황색과 파란색 무늬가 생기고 흐리다. Hamilton–Adams 방법의 결과는 원본과 거의 같다" text="Kodak 사진 19번의 울타리이다. 흰 울타리에 없던 주황색과 파란색이 생겼다." %}

Kodak 사진 24장에서 화소마다 색 하나만 남기고 다시 RGB를 만들었다. 값은 원본과의 PSNR(dB)이다.

| 방법 | 24장 평균 | 19번 |
|:--|--:|--:|
| 쌍선형 보간 | 30.3 | 28.1 |
| OpenCV `_EA` | 30.3 | 28.3 |
| OpenCV `_VNG` | 35.3 | 31.4 |
| Malvar 5×5 | 35.8 | 33.7 |
| Hamilton–Adams | 37.2 | 37.5 |
| 최소제곱 9×9 | 39.0 | 37.7 |

1. 센서의 값은 밝기 하나와 색 두 개가 서로 다른 주파수에 놓인 신호이다. 세밀한 무늬의 밝기가 색의 자리까지 오면 없던 색이 생긴다.
2. 화이트 밸런스와 감마를 보간하기 전에 적용하면 결과가 좋아졌다. Hamilton–Adams 방법에서 5.4 dB와 3.9 dB 차이가 났다.
3. 보간을 거친 잡음은 이웃끼리 비슷해지고 낮은 주파수의 전력이 두 배에서 네 배가 된다. 흰 잡음으로 학습한 DRUNet은 같은 세기의 이 잡음에서 2.2 dB 낮은 결과를 냈다.

## 밝기와 두 색 성분

RGGB 배열에서 빨강은 행과 열이 모두 짝수인 곳, 파랑은 모두 홀수인 곳에 있다. $$(-1)^x$$는 짝수에서 1, 홀수에서 -1이므로 각 색의 위치를 식으로 쓸 수 있다.

$$\begin{gathered}M_R=\frac{(1+(-1)^x)(1+(-1)^y)}4\\[4pt]M_B=\frac{(1-(-1)^x)(1-(-1)^y)}4\\[4pt]M_G=\frac{1-(-1)^{x+y}}2\end{gathered}$$

센서의 값은 $$f=RM_R+GM_G+BM_B$$이다. 전개해서 같은 항끼리 모으면 다음과 같다.

$$\begin{gathered}f=L+(-1)^{x+y}C_1+\bigl((-1)^x+(-1)^y\bigr)C_2\\[4pt]L=\frac{R+2G+B}4\\[4pt]C_1=\frac{R-2G+B}4,\quad C_2=\frac{R-B}4\end{gathered}$$

$$(-1)^x=e^{i\pi x}$$이므로 이 값을 곱하면 스펙트럼이 가로로 $$\pi$$만큼 옮겨진다. 밝기 $$L$$은 원래 자리에 있고, $$C_1$$은 $$(\pi,\pi)$$에, $$C_2$$는 $$(\pi,0)$$과 $$(0,\pi)$$에 놓인다. 근사가 아니라 항등식이고, 사진에 적용해도 오차가 0이었다.

{% include plot.html src="demosaicing/spec" w=736 h=340 mw=350 mh=210 alt="앵무새 사진의 밝기와 센서 값의 스펙트럼. 밝기는 가운데에 모여 있다. 센서의 값에는 네 모서리와 네 변의 가운데에 밝은 부분이 더 있다" text="Kodak 23번 사진의 스펙트럼이다. 모서리에 있는 것이 C₁, 변의 가운데에 있는 것이 C₂이다." %}

Demosaicing은 겹쳐 놓은 세 신호를 분리하는 일이다. 사진은 낮은 주파수에 에너지가 모여 있어 대부분 분리된다. 울타리처럼 촘촘한 세로 무늬는 $$(\pi,0)$$ 근처에 밝기 성분이 있어서 $$C_2$$와 겹친다. 분리하는 쪽에서는 이 성분을 빨강과 파랑의 차이로 읽고, 주황색과 파란색이 나온다.

## 쌍선형 보간

가장 단순한 방법은 색마다 따로 이웃의 평균을 구하는 것이다. 빨강이 있는 자리의 초록은 상하좌우 네 값의 평균이다. 가로 주파수가 $$\omega$$인 회색 줄무늬를 넣으면 위와 아래의 값은 가운데와 같고 좌우의 평균은 $$\cos\omega$$배가 되므로, 초록의 이득은 다음과 같다.

$$H(\omega)=\frac{1+\cos\omega}2$$

$$\omega=\pi/2$$에서 절반으로 줄어든다. 초록이 실제로 측정된 자리에서는 이득이 1이다. 한 칸씩 이득이 달라지므로 흐려질 뿐 아니라 격자무늬도 생긴다.

## 채널 사이의 상관

쌍선형 보간은 다른 색의 값을 쓰지 않는다. 그런데 사진의 세 채널은 세부가 거의 같다. Kodak 사진에서 라플라시안의 상관을 구하면 중앙값이 R과 G 사이에서 0.98, B와 G 사이에서 0.98이었다. 옆 화소와의 차이는 R과 G에서 평균 7.5인데 $$R-G$$에서는 1.7이다. 색의 차이가 색 자체보다 훨씬 완만하다.

이 성질로 초록을 다시 추정할 수 있다. 빨강이 있는 화소를 0번, 좌우의 화소를 $$\pm1$$, $$\pm2$$번이라고 하고 $$D=G-R$$이 완만하다고 가정한다.

$$\begin{aligned}G_0&=R_0+D_0\\[4pt]&\approx R_0+\frac{D_{-1}+D_1}2\\[4pt]&=\frac{G_{-1}+G_1}2+R_0-\frac{R_{-1}+R_1}2\end{aligned}$$

$$\pm1$$번에는 빨강이 없으므로 양옆의 평균을 넣는다. $$R_1\approx(R_0+R_2)/2$$, $$R_{-1}\approx(R_{-2}+R_0)/2$$이다.

$$G_0\approx\frac{G_{-1}+G_1}2+\frac{2R_0-R_{-2}-R_2}4$$

두 번째 항은 빨강의 이계 미분이다. Hamilton과 Adams가 1997년 특허에 쓴 식이고, 세로 방향도 같은 모양이다. 회색 줄무늬에서의 이득은 $$\cos2\omega=2\cos^2\omega-1$$을 써서 정리된다.

$$\begin{aligned}H(\omega)&=\cos\omega+\frac{1-\cos2\omega}2\\[4pt]&=1+\cos\omega-\cos^2\omega\end{aligned}$$

$$\omega=\pi/2$$에서 정확히 1이고, 그 사이에서는 최대 1.25까지 커진다.

{% include plot.html src="demosaicing/resp" w=736 h=290 mw=350 mh=320 alt="회색 줄무늬의 가로 주파수에 따른 초록 필터의 이득. 쌍선형은 1에서 0까지 계속 줄어든다. Hamilton–Adams의 가로 방향은 π/2까지 1보다 크고 π에서 -1이 된다. Malvar는 그 중간이다" text="세로 방향 추정을 쓰면 가로 주파수에서 이득이 항상 1이다." %}

$$\omega$$가 $$\pi$$에 가까우면 이득이 음수가 되어 밝고 어두운 자리가 뒤바뀐다. 이때 세로 방향의 추정을 쓰면 위아래의 값이 가운데와 같으므로 이득이 1이다. 그래서 두 방향의 변화량을 비교해 작은 쪽을 고른다. 가로의 변화량은 다음과 같다.

$$\Delta_h=\vert G_{-1}-G_1\vert+\vert2R_0-R_{-2}-R_2\vert$$

초록을 모두 채운 다음에는 $$R-G$$와 $$B-G$$를 쌍선형으로 보간하고 $$G$$를 더한다. 색 자체가 아니라 완만한 차이를 보간하는 것이다.

## Malvar의 5×5 필터

Malvar 등이 2004년에 발표한 방법은 방향을 고르지 않는다. 쌍선형 보간의 결과에 다른 색의 라플라시안을 상수배해서 더하고, 선형 필터 하나로 끝난다. 빨강 자리의 초록을 구하는 필터는 다음과 같다.

$$\frac18\begin{bmatrix}0&0&-1&0&0\\0&0&2&0&0\\-1&2&4&2&-1\\0&0&2&0&0\\0&0&-1&0&0\end{bmatrix}$$

이 필터는 Hamilton–Adams의 가로 추정과 세로 추정을 평균한 것과 같다. 가로 추정의 계수가 $$[-1,2,2,2,-1]/4$$이므로 두 방향을 더해 반으로 나누면 가운데가 $$4/8$$, 이웃이 $$2/8$$, 두 칸 떨어진 곳이 $$-1/8$$이 된다. 직접 계산해도 차이가 0이었다.

논문은 라플라시안에 곱하는 상수를 1/2, 5/8, 3/4로 정했다. 차례대로 초록, 초록 자리의 빨강, 파랑 자리의 빨강에 쓴다. Kodak 24장에서 최소제곱으로 구해 보면 0.50, 0.59, 0.76으로 거의 같다.

모양을 정하지 않고 필터의 계수 전체를 최소제곱으로 구할 수도 있다. 위치 네 가지와 색마다 필터를 하나씩 두고, 12장으로 구해 나머지 12장에 적용하는 과정을 두 번 했다. 24장 평균은 3×3에서 31.7 dB, 5×5에서 37.3 dB, 7×7에서 38.5 dB, 9×9에서 39.0 dB였다. 방향을 고르지 않아도 창이 크면 Hamilton–Adams보다 좋은 결과가 나왔다. 창이 넓으면 $$C_1$$과 $$C_2$$의 자리를 더 좁게 떼어 낼 수 있기 때문으로 보인다.

## OpenCV의 함수

OpenCV는 `cv2.demosaicing`과 `cv2.cvtColor`로 세 가지를 제공한다. `_EA`는 이름과 달리 쌍선형과 차이가 거의 없었다. 채널별로 보면 초록은 33.2에서 33.3 dB로 조금 올랐고 빨강과 파랑은 쌍선형과 같은 값이다. 방향을 초록에만 쓰고 색의 차이는 이용하지 않는 결과이다.

배열의 이름도 헷갈리기 쉽다. OpenCV의 `BayerBG`는 왼쪽 위 네 칸이 아니라 두 번째 행의 둘째와 셋째 칸의 색이다. 왼쪽 위가 RGGB인 배열에는 `COLOR_BayerBG2BGR`을 써야 한다. `BayerRG`를 쓰면 빨강과 파랑이 바뀌고 19번 사진에서 17.7 dB가 나왔다. 같은 값을 가리키는 `COLOR_BayerRGGB2BGR`을 쓰면 헷갈리지 않는다.

다음 코드는 Hamilton–Adams 방법을 고양이 사진에 적용해 OpenCV와 비교한다.

```python
import cv2
import numpy as np
from scipy.ndimage import convolve

img = cv2.imread('cat.webp').astype(float)
h, w = img.shape[:2]
y, x = np.mgrid[:h, :w]
red = (y % 2 == 0) & (x % 2 == 0)
blue = (y % 2 == 1) & (x % 2 == 1)
green = ~(red | blue)
raw = np.where(red, img[:, :, 2], np.where(blue, img[:, :, 0], img[:, :, 1]))

conv = lambda a, k: convolve(a, np.asarray(k, float), mode='mirror')

def demosaic(raw):
    k = np.array([[-1, 2, 2, 2, -1]]) / 4
    d1, d2 = np.array([[0, 1, 0, -1, 0]]), np.array([[-1, 0, 2, 0, -1]])
    gh, gv = conv(raw, k), conv(raw, k.T)
    dh = abs(conv(raw, d1)) + abs(conv(raw, d2))
    dv = abs(conv(raw, d1.T)) + abs(conv(raw, d2.T))
    g = np.where(dh < dv, gh, np.where(dv < dh, gv, (gh + gv) / 2))
    g = np.where(green, raw, g)
    s = np.array([[1, 2, 1], [2, 4, 2], [1, 2, 1]]) / 4
    r = g + conv((raw - g) * red, s)
    b = g + conv((raw - g) * blue, s)
    return np.dstack([b, g, r])

def psnr(a):
    e = np.clip(a, 0, 255)[8:-8, 8:-8] - img[8:-8, 8:-8]
    return 10 * np.log10(255 ** 2 / np.mean(e ** 2))

print('직접 구현', round(psnr(demosaic(raw)), 2))
raw8 = np.uint8(raw)
for name in ('BG2BGR', 'BG2BGR_VNG', 'BG2BGR_EA', 'RG2BGR'):
    out = cv2.cvtColor(raw8, getattr(cv2, 'COLOR_Bayer' + name))
    print(name, round(psnr(out.astype(float)), 2))
```

```
직접 구현 50.15
BG2BGR 40.59
BG2BGR_VNG 46.1
BG2BGR_EA 40.83
RG2BGR 19.81
```

## 없애지 못하는 색

회색 동심원 무늬로 확인하면 한계가 보인다. 가운데에서 멀어질수록 주파수가 높아지고 네 변의 가운데에서 $$\pi$$가 된다.

{% include plot.html src="demosaicing/zone" w=736 h=215 mw=350 mh=400 alt="회색 동심원 무늬에 세 가지 방법을 적용한 결과. 모두 네 변의 가운데에 주황색과 파란색, 네 모서리에 자주색과 녹색의 동심원이 나타난다. Hamilton–Adams는 변의 가운데에 나타나는 색이 가장 좁다" text="원본에는 색이 없다. 나타난 색은 모두 보간에서 생긴 것이다." %}

색이 나타난 곳은 $$C_1$$과 $$C_2$$의 자리이다. 모서리의 색은 어떤 방법으로도 없앨 수 없다. 가로와 세로의 주파수가 모두 $$\pi$$에 가까운 회색 무늬는 다음과 같이 쓸 수 있다.

$$\cos((\pi-\varepsilon)x+\pi y)=(-1)^{x+y}\cos(\varepsilon x)$$

이 값은 밝기가 일정하고 $$C_1=\cos(\varepsilon x)$$인 장면, 곧 색이 천천히 변하는 장면의 센서 값과 정확히 같다. 센서의 값이 같으므로 구별할 정보가 없다.

변의 가운데는 다르다. $$C_2$$는 $$(\pi,0)$$과 $$(0,\pi)$$ 두 곳에 같은 크기로 들어간다. 한쪽에만 성분이 있으면 색이 아니라 밝기의 무늬라고 판단할 수 있다. Hamilton–Adams가 방향을 비교해서 이 부분의 색을 줄인 것과 같은 원리이다. Dubois의 주파수 영역 방법은 두 곳의 $$C_2$$ 중에서 밝기와 덜 겹치는 쪽을 고른다.

센서 앞에 두는 광학 저역 통과 필터는 이 주파수를 미리 줄이는 부품이다.

## 화이트 밸런스와 감마의 순서

지금까지는 완성된 사진에서 화소를 골라냈다. 실제 센서의 값은 두 가지가 다르다.

첫째, 채널마다 감도가 다르다. 회색 물체를 찍어도 빨강과 파랑의 값이 초록보다 작다. 센서의 감도를 (0.5, 1, 0.6)으로 두고 보간하기 전과 후에 화이트 밸런스를 적용해 비교했다.

| 방법 | 먼저 (dB) | 나중 (dB) |
|:--|--:|--:|
| 쌍선형 | 30.3 | 30.3 |
| Malvar | 35.8 | 33.0 |
| Hamilton–Adams | 37.2 | 31.8 |

쌍선형 보간은 채널을 따로 처리하므로 순서와 관계가 없다. 나머지는 $$R-G$$가 완만하다는 가정을 쓴다. 빨강이 절반으로 기록되면 세부의 크기도 절반이라 차이에 세부가 남는다. 화이트 밸런스를 먼저 해야 가정이 맞는다.

둘째, 센서의 값은 빛의 양에 비례한다. 사진 파일의 값은 [감마](/영상처리/2024/04/03/Gamma-and-Color-Space/)를 거친 것이다. Kodak 사진을 빛의 양으로 바꾼 뒤에 보간하고 다시 sRGB로 바꾸면 Malvar는 31.6 dB, Hamilton–Adams는 33.3 dB로 떨어졌다. 한 물체 위에서 명암이 바뀔 때 일정한 것은 $$R$$과 $$G$$의 차이가 아니라 비율이다. 비율은 로그를 취하면 차이가 되고, 감마는 로그와 비슷한 곡선이다.

감마는 화소마다 따로 적용하는 함수이므로 보간하기 전에 센서의 값에 바로 적용해도 된다. 그러면 처음의 실험과 같은 계산이 되어 37.2 dB가 나온다. 완성된 사진으로 만든 벤치마크의 PSNR은 이 순서를 전제로 한 값이다. 잡음이 많은 어두운 영역에서는 감마의 기울기가 커서 잡음도 함께 커지므로 따로 확인해야 한다.

## 보간을 거친 잡음

센서의 잡음은 화소마다 독립이지만 보간한 다음에는 아니다. 쌍선형 보간으로 채운 초록은 네 값의 평균이라 분산이 1/4이고, 바로 옆의 측정된 값과는 잡음의 일부를 공유한다. 표준편차 $$s$$의 잡음에서 두 화소의 상관은 다음과 같다.

$$\frac{s^2/4}{s\cdot s/2}=\frac12$$

낮은 주파수에서는 더 간단하게 계산된다. 색 하나가 전체 화소의 $$\rho$$만큼을 차지하면, 그 자리에만 있는 잡음의 전력은 평균 $$\rho s^2$$이다. 일정한 값을 그대로 유지하는 보간 필터의 계수는 합이 $$1/\rho$$이므로 주파수 0 근처의 전력은 다음과 같다.

$$\rho s^2\cdot\frac1{\rho^2}=\frac{s^2}\rho$$

빨강과 파랑은 $$\rho=1/4$$이라 4배, 초록은 $$\rho=1/2$$이라 2배이다. 흰 잡음을 넣고 주파수가 $$\pi/4$$보다 낮은 부분의 전력을 재면 쌍선형에서 3.5배와 1.9배, Hamilton–Adams에서 3.6배와 2.1배였다. 높은 주파수의 전력은 반대로 절반 이하로 줄었다.

잡음 제거 방법은 대개 흰 잡음을 가정하므로 이 차이가 결과에 나타난다. 256×256으로 자른 사진 8장에 표준편차 15의 잡음을 더해 비교했다.

| 순서 | PSNR (dB) |
|:--|--:|
| 보간만 | 24.3 |
| 보간 → BM3D (15) | 27.5 |
| 보간 → BM3D (22.5) | 29.4 |
| 보간 → BM3D (30) | 29.3 |
| 네 면으로 나눠 BM3D → 보간 | 27.8 |

괄호 안은 BM3D에 알려 준 잡음의 표준편차이다. 실제 값인 15를 넣으면 낮은 주파수의 잡음이 남고, 1.5배로 키우면 1.9 dB 좋아진다. Jin 등도 여러 방법을 비교해 demosaicing을 먼저 하고 잡음의 세기를 1.5배로 넣는 순서를 권했다. 진폭으로 보면 낮은 주파수의 잡음이 빨강과 파랑에서 2배, 초록에서 1.4배이므로 그 사이의 값이다.

신경망도 같은 영향을 받는다. 초록 채널에 표준편차가 같은 흰 잡음과 보간을 거친 잡음을 넣고 DRUNet으로 지우면 31.7 dB와 29.5 dB였다. 흰 잡음을 더해 만든 데이터로 학습한 모델을 실제 사진에 쓰면 이만큼의 차이가 있을 수 있다. 실제 카메라의 잡음을 흉내 내려면 센서의 값에 잡음을 더한 다음 화이트 밸런스와 demosaicing을 거쳐야 한다.

## 정리

- 센서의 값은 밝기와 색 두 성분이 주파수에서 나뉘어 놓인 신호이고, 겹치는 부분에서 없던 색이 생긴다.
- 다른 채널의 이계 미분을 더하면 쌍선형보다 5 dB 넘게 좋아진다. 세 채널의 세부가 거의 같기 때문이다.
- 화이트 밸런스를 먼저 적용하고, 가능하면 감마를 거친 값에서 보간한다.
- 보간한 잡음은 흰 잡음이 아니다. 잡음 제거에 넣는 세기를 키우거나, 학습 데이터를 센서의 값부터 만들어야 한다.

## 참고 문헌

- B. E. Bayer, Color Imaging Array, US Patent 3,971,065, 1976
- J. F. Hamilton Jr., J. E. Adams Jr., Adaptive Color Plan Interpolation in Single Sensor Color Electronic Camera, US Patent 5,629,734, 1997
- H. S. Malvar, L. He, R. Cutler, High-Quality Linear Interpolation for Demosaicing of Bayer-Patterned Color Images, IEEE ICASSP, vol. 3, 485-488, 2004
- E. Dubois, Frequency-Domain Methods for Demosaicking of Bayer-Sampled Color Images, IEEE Signal Processing Letters 12, 847-850, 2005
- Q. Jin, G. Facciolo, J.-M. Morel, A Review of an Old Dilemma: Demosaicking First, or Denoising First?, CVPR Workshops, 2020
- K. Zhang, Y. Li, W. Zuo, L. Zhang, L. Van Gool, R. Timofte, Plug-and-Play Image Restoration with Deep Denoiser Prior, IEEE Transactions on Pattern Analysis and Machine Intelligence 44(10), 6360-6376, 2022
