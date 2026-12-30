---
layout: post
title: "[영상처리] Canny 에지 검출"
date: 2026-02-02 21:29:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Edge Detection
  - Canny
excerpt: "Canny가 정한 기준에서 에지의 검출과 위치 오차를 유도하고, 잡음의 gradient 분포로 임계값을 계산했다. NumPy로 구현한 결과는 cv2.Canny와 모든 화소에서 같다."
math: true
---

## 소개

`cv2.Canny`는 임계값 두 개를 입력받는다. 많이 쓰는 (100, 200)을 표준편차가 15인 잡음이 있는 사진에 적용하면 아래 두 번째 그림처럼 잡음이 에지로 검출된다. Gaussian filter를 먼저 적용하면 반대로 대부분의 에지가 없어진다.

{% include plot.html src="canny/hook" w=736 h=215 mw=350 mh=400 alt="잡음이 있는 고양이 사진과 세 가지 Canny 결과. 임계값 100과 200을 바로 적용하면 화면 전체에 짧은 선이 생기고, 흐리게 한 뒤 적용하면 몸의 윤곽 일부만 남는다. 계산한 임계값을 쓰면 눈과 코, 얼굴 윤곽이 남는다" text="잡음이 있는 사진의 Canny 에지. 세 번째는 \(\sigma=1.4\)로 흐리게 한 뒤 (100, 200)을 적용했고, 네 번째는 이 글에서 유도한 식으로 임계값을 정했다." %}

적절한 임계값은 잡음의 크기와 $$\sigma$$로 계산할 수 있다. 이 글에서는 Canny의 각 단계를 유도하고 `cv2.Canny`와 같은 결과를 내는 코드를 만든다. 확인한 내용은 다음과 같다.

1. 1차원에서는 $$\sigma$$를 늘리면 검출은 쉬워지고 위치 오차는 커진다. 2차원의 직선 에지에서는 위치 오차가 $$\sigma$$와 관계없이 $$0.61\,\sigma_n/A$$픽셀이다.
2. 잡음의 gradient 크기는 Rayleigh 분포를 따른다. 화소가 $$N$$개인 영상의 높은 임계값은 $$s\sqrt{2\ln N}$$으로 정할 수 있다.
3. 밝기 차이가 잡음의 표준편차의 두 배인 에지는 임계값이 하나이면 약 16픽셀마다 끊어진다. 절반인 임계값을 함께 쓰면 약 8,600픽셀마다 끊어진다.
4. `cv2.Canny`에는 Gaussian filter가 들어 있지 않다. 기본 설정에서는 대각선 에지의 값이 1.41배로 계산된다.

## 검출과 위치의 기준

Canny는 1986년 논문에서 에지 검출 필터의 기준을 세 가지로 정했다. 잡음과 에지를 잘 구분할 것, 검출한 위치가 실제 위치에 가까울 것, 에지 하나에 한 번만 응답할 것이다.

먼저 1차원에서 밝기 차이가 $$A$$인 에지에 필터 $$h$$를 적용한다. 잡음의 표준편차가 $$\sigma_n$$이면 에지의 응답과 잡음의 비는 다음과 같다.

$$\mathrm{SNR}=\frac{A\left\vert\int_{-\infty}^0h(x)\,dx\right\vert}{\sigma_n\sqrt{\int h^2dx}}$$

위치는 응답이 최대인 점이다. 에지 근처에서 응답은 $$R(x)\approx R(0)+\frac12R''(0)x^2$$이고 $$R''(0)=Ah'(0)$$이다. 여기에 잡음의 기울기 $$m$$이 더해지면 최대인 점은 $$x=-m/R''(0)$$으로 옮겨진다. $$m$$의 표준편차가 $$\sigma_n\sqrt{\int h'^2dx}$$이므로 위치 오차의 표준편차는 다음과 같다.

$$\sigma_x=\frac{\sigma_n\sqrt{\int h'^2dx}}{A\,\vert h'(0)\vert}$$

필터의 폭을 $$w$$배로 늘리면 SNR과 $$\sigma_x$$가 모두 $$\sqrt w$$배가 된다. 검출이 쉬워지는 만큼 위치가 부정확해지고, 둘의 비는 필터의 모양으로만 정해진다. Canny는 이 비가 큰 필터를 수치 계산으로 찾았고, 실제로는 계산이 간단한 Gaussian의 미분을 사용했다. 비가 약 20% 작아지는 대신 가로와 세로로 나누어 계산할 수 있다.

$$h=g'$$을 넣어 계산하면 다음 값이 나온다.

$$\mathrm{SNR}=1.06\sqrt\sigma\,\frac{A}{\sigma_n},\qquad\sigma_x=1.15\sqrt\sigma\,\frac{\sigma_n}{A}$$

영상에서는 에지와 평행한 방향으로도 Gaussian을 적용한다. 이때 잡음의 분산에 $$\int g^2dy=1/(2\sqrt\pi\,\sigma)$$이 곱해진다. SNR은 [미분 필터](/영상처리/2026/01/31/Derivative-Filters/)에서 구한 $$2\sigma A/\sigma_n$$이 되고, 위치 오차에서는 $$\sigma$$가 약분된다.

$$\sigma_x=\sqrt{\frac38}\,\frac{\sigma_n}{A}\approx0.61\,\frac{\sigma_n}{A}$$

직선 에지에서는 $$\sigma$$를 늘려도 위치 오차가 커지지 않는다. $$\sigma$$를 제한하는 것은 곡선과 이웃한 에지이다. 앞 글에서 구한 것처럼 반지름이 $$R$$인 곡선에서는 $$\sigma^2/(2R)$$만큼 옮겨진다.

길이가 $$L$$픽셀인 직선의 위치를 평균으로 구하면 결과가 달라진다. 에지와 평행한 방향의 잡음은 이미 평균되므로 1차원의 식에서 $$\sigma_n$$을 $$\sigma_n/\sqrt L$$로 바꾼 값이 된다.

$$\sigma_x=1.15\sqrt{\frac{\sigma}{L}}\,\frac{\sigma_n}{A}$$

이 경우에는 $$\sigma$$가 작을수록 정확하다.

{% include plot.html src="canny/noise" w=736 h=310 mw=350 mh=580 alt="잡음과 에지에서 구한 gradient 크기의 분포, 그리고 σ에 따른 위치 오차. 두 분포는 유도한 식과 일치하고, 한 행에서 구한 위치 오차는 σ가 2 이상이면 거의 일정하며 100행 평균의 오차는 σ가 커지면 늘어난다" text="gradient 크기의 분포와 위치 오차. 분포의 세로선은 화소가 320×320개일 때의 두 임계값이다. 위치 오차는 \(A/\sigma_n=10\)인 에지에서 구했다." %}

$$\sigma=1$$의 위치 오차가 식보다 큰 것은 세 픽셀의 값으로 꼭짓점을 구했기 때문이다. $$\sigma$$가 작으면 세 값의 잡음이 거의 독립이어서 오차가 커진다.

## 극대가 아닌 값 제거

에지 근처에서는 gradient가 여러 픽셀에 걸쳐 크다. Canny는 각 화소를 gradient 방향의 앞뒤 값과 비교해 극대인 화소만 남긴다. Non-maximum suppression(NMS)이라고 한다.

OpenCV는 방향을 가로, 세로, 두 대각선으로 나누고 이웃한 화소와 바로 비교한다. 경계는 22.5도와 67.5도이다. scikit-image는 이웃한 두 화소를 보간한 값과 비교한다. 어느 방법이나 대각선 에지에서는 행마다 두 화소가 남는다. 대각선 이웃까지의 거리는 $$\sqrt2$$이고 45도로 놓인 화소의 줄은 $$\sqrt2/2$$ 간격이므로, 두 줄이 비교 범위 안에 들어가기 때문이다. 화소의 수로 에지의 길이를 재면 대각선은 최대 1.41배로 계산된다.

픽셀보다 정확한 위치가 필요하면 극대와 앞뒤의 값으로 꼭짓점을 구한다. 직선 에지에서 gradient의 단면은 Gaussian이므로 [Gaussian Filter](/영상처리/2026/01/27/Gaussian-Filter/)의 heatmap과 같은 식을 쓸 수 있다. 위의 위치 오차도 이 방법으로 구했다. 45도에 가까운 에지에서는 두 줄의 화소에서 구한 위치가 번갈아 좌우로 벗어날 수 있다. Grompone von Gioi와 Randall은 2017년에 이 문제를 분석하고 가로나 세로 방향으로만 비교하는 방법을 제안했다.

{% include plot.html src="canny/steps" w=736 h=215 mw=350 mh=400 alt="고양이 눈 주위의 gradient 크기, 극대만 남긴 결과, 높은 임계값만 적용한 결과, 두 임계값을 적용한 결과. 임계값이 하나이면 선이 자주 끊어지고 둘이면 이어진다" text="표준편차가 10인 잡음을 더한 사진의 단계별 결과. \(\sigma=1.4\)이다." %}

## 잡음의 분포와 임계값

잡음만 있는 곳에서 가로와 세로 미분은 평균이 0이고 표준편차가 같은 정규분포를 따른다. 표준편차는 앞 글에서 구한 $$s=\sigma_n/(\sqrt{8\pi}\,\sigma^2)$$이다. 두 필터를 곱해 적분하면 0이므로 두 값은 서로 독립이다. 독립인 두 정규분포로 만든 크기 $$M$$은 Rayleigh 분포를 따른다.

$$P(M>T)=\int_T^\infty\frac{r}{s^2}\,e^{-\frac{r^2}{2s^2}}dr=e^{-\frac{T^2}{2s^2}}$$

화소가 $$N$$개이면 잡음 때문에 임계값을 넘는 화소는 평균 $$Ne^{-T^2/(2s^2)}$$개이다. 이 값을 1로 놓으면 임계값이 나온다.

$$T=s\sqrt{2\ln N}$$

$$N=320^2$$이면 $$4.80s$$, $$N=2048^2$$이면 $$5.52s$$이다. 영상이 40배 커져도 15%만 늘어난다. NMS는 이 계산에 거의 영향을 주지 않는다. 임계값이 $$4s$$이면 넘은 화소의 97%가 극대여서 그대로 남는다.

검출할 수 있는 가장 작은 밝기 차이도 구할 수 있다. 에지의 응답이 $$T$$보다 커야 하므로 $$2\sigma A/\sigma_n>\sqrt{2\ln N}$$이다.

$$A>\frac{\sigma_n\sqrt{2\ln N}}{2\sigma}$$

$$\sigma_n=10$$, $$\sigma=1.4$$, $$N=320^2$$이면 17이다. 이보다 밝기 차이가 작은 에지를 찾으려면 $$\sigma$$를 늘려야 한다.

## 두 개의 임계값

에지의 응답도 잡음 때문에 변한다. $$\kappa=2\sigma A/\sigma_n$$이라고 하면 에지에서 $$M/s$$의 평균은 $$\kappa$$보다 조금 크고 표준편차는 1에 가깝다. 극대를 고르면서 $$3/(4\kappa)$$, 에지와 평행한 방향의 잡음 때문에 $$1/(2\kappa)$$이 더해진다.

임계값이 하나이면 응답이 임계값 아래로 내려가는 곳마다 에지가 끊어진다. 에지를 따라 거리가 $$d$$만큼 떨어진 두 값의 상관계수는 $$e^{-d^2/(4\sigma^2)}$$이다. Rice의 식에 따르면 이런 신호가 평균보다 표준편차의 $$z$$배만큼 낮은 값을 아래로 지나는 횟수는 1픽셀에 다음과 같다.

$$\begin{aligned}\nu&=\frac{1}{2\pi}\cdot\frac{1}{\sqrt2\,\sigma}\,e^{-z^2/2}\\[4pt]z&=\kappa+\frac{5}{4\kappa}-\frac Ts\end{aligned}$$

$$\sigma_n=10$$, $$\sigma=1.4$$인 에지를 200만 픽셀 길이로 만들어 100픽셀마다 끊어진 횟수를 세었다. 높은 임계값은 $$4.80s$$이다.

| 밝기 차이 | 15 | 20 | 25 |
|---|---|---|---|
| $$\kappa$$ | 4.0 | 5.4 | 6.7 |
| 식 ($$4.80s$$) | 7.2 | 5.9 | 0.93 |
| 측정 ($$4.80s$$) | 7.1 | 6.3 | 0.90 |
| 측정 ($$2.40s$$) | 0.78 | 0.012 | 0.00005 |

$$\kappa$$는 픽셀에서 실제로 구한 값이다. 에지가 있는 픽셀에 양쪽 밝기가 섞이므로 식보다 4% 작다.

낮은 임계값만 쓰면 에지는 이어지지만 잡음도 5.6%의 화소에서 임계값을 넘는다. Canny는 두 임계값을 함께 사용했다. 높은 임계값을 넘은 화소에서 시작해 낮은 임계값을 넘은 화소를 따라간다. Hysteresis라고 한다. 잡음은 높은 임계값을 넘은 화소와 이어질 때만 남는다. Canny는 높은 값과 낮은 값의 비를 2~3으로 권했다.

## 임계값을 정하는 방법 비교

512×512 영상에 밝기 차이가 10~60인 원과 사각형을 24개씩 그리고 잡음을 더했다. 실제 경계에서 1.5픽셀 안에 있는 화소를 맞은 것으로 보고 영상 4장에서 평균했다. 숫자는 precision/recall(%)이다. 첫 행은 영상을 그대로 넣었고 나머지는 $$\sigma=1.4$$를 사용했다.

| 잡음의 표준편차 | 2 | 10 | 20 |
|---|---|---|---|
| (100, 200), 흐림 없음 | 99/55 | 92/68 | 7/97 |
| (50, 100) | 99/59 | 99/62 | 97/64 |
| 밝기의 중앙값 | 99/28 | 99/30 | 99/40 |
| $$T$$ 하나 | 98/100 | 99/87 | 99/52 |
| $$T$$와 $$T/2$$ | 97/100 | 97/96 | 95/70 |

세 번째 행은 밝기의 중앙값에 0.67과 1.33을 곱해 임계값으로 쓰는 방법이다. 밝기의 중앙값은 gradient와 관계가 없으므로 어두운 영상과 밝은 영상에서 결과가 달라진다. 마지막 두 행은 잡음의 표준편차를 영상에서 추정해 $$T=s\sqrt{2\ln N}$$으로 계산했다. 잡음이 달라져도 precision이 95% 이상이다. 잡음이 20이면 $$\sigma=1.4$$로 검출할 수 있는 밝기 차이가 36 이상이어서 recall이 낮아진다.

## 구현

`cv2.Canny`의 계산을 NumPy로 옮겼다. 경계는 가장자리의 값을 반복해 채우고 임계값은 Sobel의 출력에 바로 적용한다.

```python
import cv2
import numpy as np
from scipy import ndimage
from skimage import data

def canny(x, low, high):
    p = np.pad(x, 1, mode="edge")
    dx = cv2.Sobel(p, cv2.CV_32F, 1, 0)[1:-1, 1:-1]
    dy = cv2.Sobel(p, cv2.CV_32F, 0, 1)[1:-1, 1:-1]
    m = dx ** 2 + dy ** 2
    q = np.pad(m, 1)
    H, W = m.shape

    def shift(i, j):
        return q[1 + i:1 + i + H, 1 + j:1 + j + W]

    t = np.sqrt(2) - 1
    ax, ay = np.abs(dx), np.abs(dy)
    side = ay < ax * t
    up = ay > ax * (t + 2)
    same = np.signbit(dx) == np.signbit(dy)
    a = np.select([side, up, same],
                  [shift(0, -1), shift(-1, 0), shift(-1, -1)], shift(-1, 1))
    b = np.select([side, up, same],
                  [shift(0, 1), shift(1, 0), shift(1, 1)], shift(1, -1))
    peak = (m > a) & np.where(side | up, m >= b, m > b)
    weak = peak & (m > low ** 2)
    label, _ = ndimage.label(weak, np.ones((3, 3)))
    strong = np.unique(label[weak & (m > high ** 2)])
    return np.isin(label, strong[strong > 0])

x = data.camera()
for pair in ((50, 100), (100, 200)):
    mine = canny(x, *pair)
    ref = cv2.Canny(x, *pair, L2gradient=True) > 0
    print(pair, "edge pixels", ref.sum(), "different", (mine != ref).sum())
```

```
(50, 100) edge pixels 31539 different 0
(100, 200) edge pixels 13026 different 0
```

두 결과가 모든 화소에서 같다. 다음은 잡음의 크기로 임계값을 정하는 함수이다. 잡음은 [Wavelet 변환](/영상처리/2026/01/25/Wavelet-Transform/)에서 사용한 대각선 성분의 중앙값으로 추정한다. Gaussian을 미분한 값은 실수이므로 64를 곱해 16비트 정수로 바꾸고 `cv2.Canny`에 `dx`, `dy`로 넣는다.

```python
def gradient(x, sigma):
    r = int(np.ceil(4 * sigma))
    n = np.arange(-r, r + 1)
    g = np.exp(-n ** 2 / (2 * sigma ** 2))
    g /= g.sum()
    d = n * g
    d /= np.sum(n * d)
    x = x.astype(np.float32)
    dx = cv2.sepFilter2D(x, cv2.CV_32F, d, g)
    dy = cv2.sepFilter2D(x, cv2.CV_32F, g, d)
    return dx, dy

def noise_std(x):
    x = x.astype(np.float32)
    diag = x[::2, ::2] - x[1::2, ::2] - x[::2, 1::2] + x[1::2, 1::2]
    return np.median(np.abs(diag)) / 2 / 0.6745

def detect(x, sigma=1.4, scale=64):
    s = noise_std(x) / (np.sqrt(8 * np.pi) * sigma ** 2)
    high = s * np.sqrt(2 * np.log(x.size))
    dx, dy = gradient(x, sigma)
    dx = np.round(scale * dx).astype(np.int16)
    dy = np.round(scale * dy).astype(np.int16)
    t = scale * high
    return cv2.Canny(dx, dy, t / 2, t, L2gradient=True) > 0, high
```

반지름이 120이고 밝기 차이가 40인 원에 적용한다. `found`는 원둘레 360도 중 검출한 비율이고 `false`는 원에서 2픽셀 이상 떨어진 화소의 수이다.

```python
y, x = np.mgrid[:512, :512] - 255.5
r = np.hypot(x, y)
degree = np.degrees(np.arctan2(y, x)).astype(int) % 360
clean = 100 + 40 * np.clip(120.5 - r, 0, 1)
ring = np.abs(r - 120) < 2

def score(edge):
    found = len(np.unique(degree[edge & ring])) / 360
    return f"found {found:.2f}, false {(edge & ~ring).sum()}"

rng = np.random.default_rng(0)
for noise in (2, 10, 20):
    img = clean + rng.normal(0, noise, clean.shape)
    img = np.clip(np.round(img), 0, 255).astype(np.uint8)
    edge, high = detect(img)
    print(f"noise {noise}: high {high:.2f}, {score(edge)}")
    print("  fixed (100, 200):", score(cv2.Canny(img, 100, 200) > 0))
```

```
noise 2: high 1.13, found 1.00, false 0
  fixed (100, 200): found 1.00, false 0
noise 10: high 4.90, found 1.00, false 44
  fixed (100, 200): found 1.00, false 125
noise 20: high 10.18, found 1.00, false 26
  fixed (100, 200): found 1.00, false 66379
```

잡음 때문에 높은 임계값을 넘는 화소는 영상마다 평균 1개로 정했다. 그 화소에서 낮은 임계값을 넘은 화소로 이어지므로 `false`는 수십 개가 된다.

## 모델을 만들 때 주의할 점

`cv2.Canny`를 쓸 때는 다음 세 가지를 확인해야 한다. 첫째, Gaussian filter가 들어 있지 않다. 위의 코드가 Gaussian 없이 같은 결과를 내는 것으로 확인할 수 있다. 둘째, 임계값은 배율이 8인 Sobel의 출력에 적용된다. 200은 픽셀당 밝기 변화 25에 해당한다. 셋째, `L2gradient`의 기본값이 `False`여서 크기를 $$\vert d_x\vert+\vert d_y\vert$$로 계산한다. 이 값은 방향이 $$\theta$$일 때 실제 크기의 $$\vert\cos\theta\vert+\vert\sin\theta\vert$$배이고, 45도에서 1.41배이다.

{% include plot.html src="canny/norm" w=736 h=275 mw=350 mh=150 alt="밝기 차이가 같은 막대 24개와 두 설정의 결과. L1로 계산하면 45도 근처의 막대만 검출되고 L2로 계산하면 모든 막대가 검출된다" text="밝기 차이가 모두 50인 막대. 방향의 영향만 보기 위해 두 임계값을 같은 값으로 놓았다." %}

8비트 영상에 `cv2.GaussianBlur`를 적용하고 `cv2.Canny`에 넣으면 중간 결과가 정수로 반올림된다. $$\sigma=1.4$$이고 잡음의 표준편차가 2일 때 Sobel 출력의 표준편차는 실수로 계산하면 1.37, 8비트로 계산하면 1.69였다. 잡음이 작은 영상에서는 `dx`, `dy`를 직접 넣는 편이 정확하다.

영상의 크기를 바꾸면 임계값도 바꾸어야 한다. $$k$$배로 늘리면 에지의 폭이 $$k$$배가 되고 픽셀당 변화는 줄어든다. 고양이 사진을 늘리고 (100, 200)을 적용했다. 길이는 에지 화소의 수를 $$k$$로 나눈 값이다.

| 배율 | 1 | 1.5 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| 에지의 길이 | 3400 | 2955 | 2288 | 1475 | 812 |

이 차이는 Canny 에지를 모델의 입력으로 쓸 때 중요하다. ControlNet 논문의 첫 판을 보면 임계값을 무작위로 바꾸며 학습 데이터를 만들었다. 학습할 때 임계값과 해상도를 고정하면 추론할 때도 같은 값을 써야 비슷한 양의 에지가 들어간다.

에지를 예측하는 모델은 대부분 두꺼운 선을 출력한다. HED는 에지가 아닌 화소가 90%여서 loss에 가중치를 주어 학습했고, 평가할 때는 출력에 NMS를 적용해 가는 선으로 만들었다. 같은 모델이라도 NMS와 임계값의 처리 방법이 다르면 점수를 비교할 수 없다.

직선의 위치나 간격을 재는 검사에서는 $$\sigma$$를 두 단계로 나누는 것이 좋다. 에지를 찾을 때는 $$\sigma$$를 키워 SNR을 높이고, 찾은 위치 근처에서는 작은 $$\sigma$$로 다시 구해 직선에 맞춘다. $$A/\sigma_n=10$$이고 길이가 100픽셀이면 $$\sigma=4$$의 오차는 0.025픽셀, $$\sigma=1.5$$의 오차는 0.015픽셀이었다.

## 정리

Canny의 네 단계는 모두 잡음과 에지의 비 $$\kappa=2\sigma A/\sigma_n$$으로 설명할 수 있다. $$\sigma$$는 이 비를 키우고, 높은 임계값은 화소의 수로 정해지며, 낮은 임계값은 에지가 끊어지는 횟수를 줄인다. 임계값을 고정하면 잡음, 해상도, 방향에 따라 결과가 달라진다.

다음 글에서는 픽셀 사이의 값을 구하는 보간과 영상의 크기를 바꿀 때 생기는 오차를 다룬다.

## 참고 문헌

- J. Canny, A Computational Approach to Edge Detection, IEEE Transactions on Pattern Analysis and Machine Intelligence 8(6), 679-698, 1986
- S. O. Rice, Mathematical Analysis of Random Noise, Bell System Technical Journal 24(1), 46-156, 1945
- R. Grompone von Gioi, G. Randall, A Sub-Pixel Edge Detector: an Implementation of the Canny/Devernay Algorithm, Image Processing On Line 7, 347-372, 2017
- S. Xie, Z. Tu, Holistically-Nested Edge Detection, ICCV, 2015, [arXiv 1504.06375](https://arxiv.org/abs/1504.06375)
- L. Zhang, A. Rao, M. Agrawala, Adding Conditional Control to Text-to-Image Diffusion Models, ICCV, 2023, [arXiv 2302.05543](https://arxiv.org/abs/2302.05543)
