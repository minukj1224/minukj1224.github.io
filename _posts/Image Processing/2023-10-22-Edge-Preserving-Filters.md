---
layout: post
title: "[영상처리] Bilateral Filter와 Guided Filter"
date: 2023-10-22 17:22:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Bilateral Filter
  - Guided Filter
excerpt: "두 필터가 잡음을 줄이는 비율이 같은 식으로 정해지는 것을 유도했다. Bilateral filter가 에지를 가파르게 만드는 조건과 guided filter가 에지의 높이를 줄이는 정도를 계산하고, 사진을 guide로 써서 작은 mask를 키웠다."
math: true
redirect_from:
  - /영상처리/2026/02/19/Edge-Preserving-Filters/
---

## 소개

Gaussian filter로 잡음을 줄이면 에지도 함께 흐려진다. 가중치가 거리만으로 정해져서 에지 건너편의 화소도 평균에 들어가기 때문이다. 고양이 사진에 표준편차가 10인 잡음을 더하고 두 필터를 적용했다. 거리에 따른 가중치는 두 필터가 같다.

{% include plot.html src="edge-preserving/hook" w=736 h=215 mw=350 mh=400 alt="잡음이 있는 고양이 사진에 Gaussian filter와 bilateral filter를 적용한 결과. Gaussian filter의 결과는 눈과 얼굴의 윤곽이 흐리고, bilateral filter의 결과는 윤곽이 남아 있으면서 털의 잡음이 없어졌다" text="거리에 대한 표준편차는 모두 3픽셀이다. PSNR은 앞의 세 장이 순서대로 28.1, 27.7, 34.4dB이다." %}

Bilateral filter는 값의 차이가 큰 화소의 가중치를 줄여 에지를 남긴다. Guided filter는 같은 목적을 다른 방법으로 이룬다. 이 글에서는 두 필터가 잡음을 줄이는 정도와 에지를 남기는 정도를 식으로 구해 비교한다. 확인한 내용은 다음과 같다.

1. 잡음만 있는 부분에서 bilateral filter는 잡음을 $$1/(1+\sigma_r^2/\sigma_n^2)$$배로 줄인다. Guided filter도 $$\epsilon=\sigma_r^2$$으로 놓으면 같은 식이 된다.
2. Bilateral filter는 기울기가 $$0.71\,\sigma_r/\sigma_s$$보다 큰 에지를 더 가파르게 만든다. 세부를 키운 사진에서 윤곽을 따라 어두운 선이 생기는 원인이다.
3. 높이가 100인 에지 바로 옆에서 RMS 오차는 bilateral filter가 2.3, guided filter가 17.7이었다. Guided filter는 빠르고 기울기의 방향을 잘 보존하지만 에지의 높이를 줄인다.
4. 1/8 크기의 mask를 키울 때 사진을 guide로 사용하면 IoU가 0.79에서 0.87로 높아졌다.

## Bilateral filter

위치 $$i$$의 출력은 주변 화소 $$y_j$$의 가중 평균이다.

$$\begin{aligned}\hat x_i&=\frac{\sum_jw_{ij}\,y_j}{\sum_jw_{ij}}\\[4pt]w_{ij}&=G_{ij}\,e^{-(y_i-y_j)^2/2\sigma_r^2}\\[4pt]G_{ij}&=e^{-\vert i-j\vert^2/2\sigma_s^2}\end{aligned}$$

$$\sigma_s$$는 거리에 대한 표준편차이고 $$\sigma_r$$은 값의 차이에 대한 표준편차이다. 높이가 $$h$$인 에지의 건너편 화소는 가중치가 $$e^{-h^2/2\sigma_r^2}$$배로 줄어든다. $$\sigma_s=3$$일 때 에지 양쪽 화소의 차이가 필터를 적용한 뒤에 남는 비율은 다음과 같다. Gaussian filter에서는 0.13이다.

| $$h/\sigma_r$$ | 0.4 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| 남은 비율 | 0.17 | 0.37 | 0.81 | 0.98 | 1.00 |

에지를 거의 그대로 남기려면 높이가 $$\sigma_r$$의 3배는 되어야 한다.

같은 식을 loss에서도 얻을 수 있다. 위치 $$i$$의 출력을 $$v$$라고 하고 다음 값을 최소로 한다.

$$\begin{aligned}E(v)&=\sum_jG_{ij}\,\rho(v-y_j)\\[4pt]\rho(d)&=\sigma_r^2\left(1-e^{-d^2/2\sigma_r^2}\right)\end{aligned}$$

$$\rho$$는 차이가 작을 때 $$d^2/2$$와 같고, 차이가 커지면 $$\sigma_r^2$$에서 더 커지지 않는다. 에지 건너편의 화소가 아무리 달라도 loss에 주는 영향이 일정하다. $$E$$를 미분해 0으로 놓으면 다음과 같다.

$$\begin{aligned}\sum_jG_{ij}\,e^{-(v-y_j)^2/2\sigma_r^2}(v-y_j)&=0\\[4pt]\frac{\sum_jG_{ij}\,e^{-(v-y_j)^2/2\sigma_r^2}\,y_j}{\sum_jG_{ij}\,e^{-(v-y_j)^2/2\sigma_r^2}}&=v\end{aligned}$$

왼쪽에도 $$v$$가 있어 한 번에 풀 수 없다. $$v=y_i$$를 왼쪽에 넣고 한 번 계산한 값이 bilateral filter이다. 이 계산을 반복하면 $$E$$가 계속 줄어든다. Durand와 Dorsey는 2002년에 이 관계를 robust 통계의 W-estimator로 설명했다.

## 남는 잡음의 크기

밝기가 일정한 부분에 표준편차가 $$\sigma_n$$인 잡음만 있다고 하자. 중심 화소의 잡음이 $$c$$이고 창이 충분히 넓으면, 출력에 남는 잡음은 정규분포에 값의 가중치를 곱해 구한 평균이다. 두 지수를 $$n$$에 대해 정리한다.

$$\begin{aligned}&\frac{n^2}{\sigma_n^2}+\frac{(n-c)^2}{\sigma_r^2}\\[4pt]&=\left(\frac1{\sigma_n^2}+\frac1{\sigma_r^2}\right)\left(n-\frac{c}{1+\sigma_r^2/\sigma_n^2}\right)^2+\cdots\end{aligned}$$

나머지는 $$n$$과 관계없는 값이다. 가중치를 곱한 분포도 정규분포이고 평균은 $$c/(1+\sigma_r^2/\sigma_n^2)$$이다. 창을 아무리 넓혀도 이 값은 줄어들지 않는다. 중심 화소에 큰 잡음이 있으면 비슷하게 큰 잡음이 있는 화소들이 높은 가중치를 받기 때문이다.

$$\sigma_r=2\sigma_n$$이면 1/5, $$3\sigma_n$$이면 1/10이 남는다. 잡음을 1/10로 줄이려면 $$\sigma_r=3\sigma_n$$이 필요하고, 앞의 표에 따르면 높이가 $$3\sigma_r=9\sigma_n$$인 에지까지 98%가 남는다. $$\sigma_n=10$$이면 높이가 90보다 낮은 에지는 잡음과 함께 흐려진다. 화소 하나의 값만 비교해서는 낮은 에지와 잡음을 구분할 수 없다.

{% include plot.html src="edge-preserving/theory" w=736 h=290 mw=350 mh=540 alt="필터를 적용한 뒤 남은 잡음의 비율과 곡률에 곱해지는 값. 측정한 bilateral filter와 guided filter의 점이 모두 식의 곡선 위에 있다. 곡률에 곱해지는 값은 s가 0.71보다 크면 음수가 된다" text="잡음만 있는 영상에서 측정한 비율과 식, 그리고 다음 절에서 구하는 \((1-2s^2)/(1+s^2)^2\)." %}

## 에지가 가팔라지는 조건

잡음이 없고 값이 천천히 변하는 곳을 계산한다. 중심에서 $$t$$만큼 떨어진 곳의 차이를 $$at+bt^2/2$$로 놓는다. $$a$$는 기울기이고 $$b$$는 곡률이다. 차이를 제곱하면 $$a^2t^2+abt^3+\cdots$$이므로 가중치는 다음과 같다.

$$\begin{aligned}w(t)&\approx e^{-t^2/2\tau^2}\left(1-\frac{ab\,t^3}{2\sigma_r^2}\right)\\[4pt]\frac1{\tau^2}&=\frac1{\sigma_s^2}+\frac{a^2}{\sigma_r^2}\end{aligned}$$

표준편차가 $$\tau$$인 Gaussian에서 $$t^2$$의 평균은 $$\tau^2$$이고 $$t^4$$의 평균은 $$3\tau^4$$이다. 출력과 입력의 차이를 $$\Delta$$, $$s=a\sigma_s/\sigma_r$$라고 하면 다음과 같다.

$$\begin{aligned}\Delta&\approx\frac{b\tau^2}2-\frac{3a^2b\,\tau^4}{2\sigma_r^2}\\[4pt]&=\frac{b\sigma_s^2}2\cdot\frac{1-2s^2}{(1+s^2)^2}\end{aligned}$$

기울기가 0이면 Gaussian filter와 같은 $$b\sigma_s^2/2$$이다. 에지의 아래쪽은 올라가고 위쪽은 내려가 에지가 완만해진다. $$s$$가 $$1/\sqrt2$$보다 크면 부호가 바뀐다. 에지의 아래쪽은 더 내려가고 위쪽은 더 올라가 에지가 가팔라진다. $$\sigma_s=3$$, $$\sigma_r=25$$이면 기울기가 픽셀당 5.9보다 큰 곳이 해당한다. 필터를 반복하면 완만하게 변하던 부분이 계단 모양으로 바뀐다. Buades 등은 2006년에 이 현상을 staircasing effect라고 부르고 편미분방정식으로 설명했다.

이 성질은 세부를 키울 때 드러난다. 필터의 출력을 $$q$$라고 하면 $$x-q$$가 세부이고, $$x+4(x-q)$$는 세부를 키운 영상이다. $$q$$의 에지가 $$x$$보다 가파르면 $$x-q$$의 기울기는 반대 방향이 된다.

{% include plot.html src="edge-preserving/detail" w=736 h=250 mw=350 mh=440 alt="세부를 키운 고양이 머리의 윤곽. bilateral filter를 쓴 결과에는 밝은 털과 어두운 배경 사이에 어두운 선이 하나 더 생겼고, guided filter를 쓴 결과에는 없다. 한 줄의 값에서 bilateral filter의 결과는 에지 중간에서 내려갔다가 다시 올라간다" text="고양이 머리의 왼쪽 윤곽에서 세부를 키운 결과와 가로 한 줄의 값. bilateral filter는 \(\sigma_s=4\), \(\sigma_r=30\)이고 guided filter는 \(\epsilon=30^2\)이다." %}

원본은 44, 54, 89, 135로 계속 커지는데 bilateral filter로 키운 값은 81, 101, 128, 81로 중간에서 내려간다. 고양이 사진에서 기울기가 4보다 큰 화소 중 방향이 반대로 바뀐 비율은 bilateral filter가 1.3%, guided filter가 0.4%였다.

## Guided filter

Guided filter는 guide 영상 $$I$$와 입력 $$p$$를 받는다. 창 $$\omega_k$$ 안에서 출력이 guide의 1차식 $$q_i=a_kI_i+b_k$$라고 가정한다. 그러면 출력의 기울기가 guide의 기울기에 $$a_k$$를 곱한 값이므로 guide에 에지가 있는 곳에만 출력의 에지가 생긴다. 계수는 다음 값을 최소로 해서 구한다.

$$E(a_k,b_k)=\sum_{i\in\omega_k}\left[(a_kI_i+b_k-p_i)^2+\epsilon a_k^2\right]$$

창 안에서 $$I$$의 평균을 $$\mu_k$$, 분산을 $$\sigma_k^2$$, $$p$$의 평균을 $$\bar p_k$$라고 한다. $$b_k$$로 미분하면 $$b_k=\bar p_k-a_k\mu_k$$이다. $$a_k$$로 미분한 식에 넣고 정리한다.

$$\begin{aligned}\sum_{i\in\omega_k}\left[I_i(a_kI_i+b_k-p_i)+\epsilon a_k\right]&=0\\[4pt]a_k(\sigma_k^2+\epsilon)-\mathrm{Cov}_k(I,p)&=0\\[4pt]a_k&=\frac{\mathrm{Cov}_k(I,p)}{\sigma_k^2+\epsilon}\end{aligned}$$

입력을 그대로 guide로 쓰면 공분산이 분산과 같다.

$$a_k=\frac{\sigma_k^2}{\sigma_k^2+\epsilon},\qquad q_i=a_kI_i+(1-a_k)\mu_k$$

[Wiener filter](/영상처리/2023/09/22/Wiener-Filter/)에서 흐림이 없을 때의 $$S_x/(S_x+S_n)$$과 같은 형태이다. 창의 분산이 $$\epsilon$$보다 훨씬 크면 원래 값을 남기고, 훨씬 작으면 평균으로 바꾼다. 잡음만 있는 부분에서는 $$\sigma_k^2=\sigma_n^2$$이므로 잡음이 $$1/(1+\epsilon/\sigma_n^2)$$배가 된다. $$\epsilon=\sigma_r^2$$이면 bilateral filter와 같은 비율이고, 위의 그림에서도 두 필터의 측정값이 겹친다.

한 화소는 창 $$\vert\omega\vert$$개에 들어가므로 계수를 평균해 $$q_i=\bar a_iI_i+\bar b_i$$로 출력한다. 필요한 계산은 평균 필터뿐이다. 평균 필터는 누적합을 쓰면 창의 크기와 관계없이 화소당 계산량이 일정하다. 1024×1024 영상을 CPU 스레드 하나로 처리한 시간(ms)은 다음과 같다.

| 반지름 | 4 | 8 | 16 | 32 |
|---|---|---|---|---|
| Bilateral | 14 | 65 | 337 | 1,904 |
| Guided | 18 | 19 | 20 | 23 |

출력을 입력의 가중 평균으로 쓸 수도 있다. $$b_k$$를 넣으면 $$q_i$$는 $$a_k(I_i-\mu_k)+\bar p_k$$를 평균한 값이고, 이를 $$p_j$$로 미분하면 가중치가 나온다.

$$W_{ij}=\frac1{\vert\omega\vert^2}\sum_{k:\,i,j\in\omega_k}\left[1+\frac{(I_i-\mu_k)(I_j-\mu_k)}{\sigma_k^2+\epsilon}\right]$$

높이가 $$h$$인 에지가 창을 절반으로 나누면 $$I-\mu_k=\pm h/2$$이고 $$\sigma_k^2=h^2/4$$이다. 괄호 안은 같은 쪽이면 $$1+1/(1+4\epsilon/h^2)$$, 건너편이면 $$1-1/(1+4\epsilon/h^2)$$이다. $$h^2$$이 $$4\epsilon$$보다 훨씬 크면 2와 0에 가까워져 건너편의 화소를 사용하지 않는다.

## 두 필터의 차이

높이가 100인 에지에 표준편차가 10인 잡음을 더하고 $$\sigma_r=\sqrt\epsilon=30$$으로 두 필터를 적용했다.

{% include plot.html src="edge-preserving/edge" w=736 h=290 mw=350 mh=540 alt="잡음이 있는 계단 에지에 두 필터를 적용한 결과. bilateral filter의 평균은 원본의 계단과 거의 같고 guided filter의 평균은 에지에서 16픽셀 안쪽까지 휘어 있다. RMS 오차는 에지에서 guided filter가 17.7로 가장 크고 bilateral filter는 2.3이다" text="4,000줄에서 구한 출력의 평균과 RMS 오차. guided filter의 반지름은 8, bilateral filter의 \(\sigma_s\)는 5이다." %}

에지에서 먼 곳의 오차는 1.1과 1.2로 비슷하다. 에지 바로 옆에서는 크게 다르다. Bilateral filter는 같은 쪽의 화소만 평균하므로 오차가 2.3이다. Guided filter는 창에 에지가 들어가면 $$\sigma_k^2$$이 2,500까지 커지고 $$a_k$$가 $$2500/3400=0.74$$가 된다. 1에 가까워서 잡음이 남고, 1보다 작아서 에지의 높이도 100에서 67로 줄어든다. 영향은 반지름의 두 배인 16픽셀까지 이어진다.

사진 두 장에서 PSNR(dB)이 가장 높은 값으로 파라미터를 맞추어 비교했다.

| 잡음 $$\sigma_n$$ | 입력 | Gaussian | Bilateral | Guided |
|---|---|---|---|---|
| 고양이, 5 | 34.2 | 38.1 | 39.9 | 39.8 |
| 고양이, 10 | 28.1 | 34.7 | 36.0 | 35.8 |
| 고양이, 20 | 22.1 | 31.5 | 32.1 | 31.7 |
| 나무, 5 | 34.1 | 38.3 | 43.2 | 42.8 |
| 나무, 10 | 28.1 | 35.6 | 39.0 | 38.3 |
| 나무, 20 | 22.1 | 33.6 | 34.8 | 34.3 |

두 필터 모두 잡음이 커질수록 Gaussian filter와의 차이가 줄어든다. $$\sigma_n=20$$이면 $$\sigma_r$$을 60 이상으로 놓아야 하고, 사진에 있는 대부분의 에지가 $$3\sigma_r=180$$보다 낮다.

## 작은 mask를 사진에 맞추어 키우기

Guide와 입력은 서로 다른 영상이어도 된다. Segmentation 모델은 입력보다 작은 출력을 bilinear 보간으로 키우는 경우가 많다. 나무 사진의 mask를 1/8로 줄였다가 다시 키우고, 사진을 guide로 해서 guided filter를 적용했다.

{% include plot.html src="edge-preserving/mask" w=736 h=215 mw=350 mh=400 alt="나무 사진과 1/8 크기에서 키운 mask, guided filter를 적용한 mask, 원래 mask. bilinear로 키운 mask는 윤곽이 둥글고, guided filter를 적용하면 가지의 뾰족한 모양이 나타난다" text="반지름은 16, \(\epsilon=5^2\)이다. IoU는 bilinear가 0.79, guided filter가 0.87이다." %}

1/16로 줄인 mask에서는 IoU가 0.73에서 0.86으로 높아졌다. 원래 mask는 사진의 밝기에 임계값을 적용해 만들었으므로 guide와 mask가 잘 맞는 경우이다.

$$a_k$$의 분자가 공분산이라는 점에서 이 방법이 맞는 경우와 맞지 않는 경우를 알 수 있다. Mask가 일정한 곳에서는 공분산이 0이어서 사진의 무늬가 mask로 옮겨지지 않는다. 물체와 배경의 밝기가 비슷하면 mask의 경계에서도 공분산이 0에 가깝고, 평균 필터로 흐리게 한 것과 같은 결과가 된다. 밝기가 비슷해도 색이 다르면 guide를 3채널로 쓴다. 이때 $$\sigma_k^2$$은 3×3 공분산 행렬이 된다. 줄이는 과정에서 이미 없어진 얇은 구조는 되돌아오지 않는다. 획의 두께가 몇 픽셀인 글자 사진의 mask를 1/4로 줄였다가 키우면 IoU가 bilinear 0.33, guided filter 0.30으로 둘 다 낮았다.

## 구현

식 그대로 계산한 bilateral filter를 OpenCV와 비교하고, 잡음이 남는 비율을 확인한다.

```python
import cv2
import numpy as np
from skimage import data

rng = np.random.default_rng(0)

def bilateral(y, r, sigma_r, sigma_s):
    H, W = y.shape
    p = np.pad(y, r, mode="reflect")
    num, den = np.zeros((H, W)), np.zeros((H, W))
    for i in range(-r, r + 1):
        for j in range(-r, r + 1):
            if i * i + j * j > r * r:
                continue
            q = p[r + i:r + i + H, r + j:r + j + W]
            w = np.exp(-(i * i + j * j) / (2 * sigma_s ** 2)
                       - (q - y) ** 2 / (2 * sigma_r ** 2))
            num += w * q
            den += w
    return num / den

def guided(I, p, r, eps):
    def mean(z):
        return cv2.boxFilter(z, -1, (2 * r + 1, 2 * r + 1),
                             borderType=cv2.BORDER_REFLECT)
    mI, mp = mean(I), mean(p)
    a = (mean(I * p) - mI * mp) / (mean(I * I) - mI ** 2 + eps)
    b = mp - a * mI
    return mean(a) * I + mean(b)

x = data.camera().astype(float)
y = x + rng.normal(0, 10, x.shape)
ours = bilateral(y, 9, 30, 3)
theirs = cv2.bilateralFilter(y.astype(np.float32), 19, 30, 3)
print(f"max difference {np.abs(ours - theirs).max():.3f}")

flat = 128 + rng.normal(0, 10, (400, 400))
c = np.s_[40:-40, 40:-40]
for k in (1, 2, 3):
    b = bilateral(flat, 30, k * 10, 10)[c].std() / 10
    g = guided(flat, flat, 16, (k * 10) ** 2)[c].std() / 10
    print(f"k {k}: bilateral {b:.3f}, guided {g:.3f}, "
          f"formula {1 / (1 + k * k):.3f}")
```

```
max difference 0.000
k 1: bilateral 0.506, guided 0.503, formula 0.500
k 2: bilateral 0.205, guided 0.203, formula 0.200
k 3: bilateral 0.106, guided 0.103, formula 0.100
```

다음은 mask를 키우는 코드이다. 동전 사진에서 밝은 화소를 mask로 사용했다.

```python
x = data.coins()[:288, :384].astype(float)
mask = (x > 120).astype(float)

def iou(a, b):
    a, b = a > 0.5, b > 0.5
    return (a & b).sum() / (a | b).sum()

for s in (4, 8, 16):
    small = mask.reshape(288 // s, s, 384 // s, s).mean((1, 3))
    up = cv2.resize(small, (384, 288), interpolation=cv2.INTER_LINEAR)
    fine = guided(x, up, s, 5.0 ** 2)
    print(f"1/{s}: bilinear {iou(up, mask):.3f}, "
          f"guided {iou(fine, mask):.3f}")
```

```
1/4: bilinear 0.895, guided 0.915
1/8: bilinear 0.854, guided 0.914
1/16: bilinear 0.733, guided 0.885
```

## 모델을 만들 때 주의할 점

`cv2.bilateralFilter`의 `sigmaColor`는 영상의 값과 같은 단위이다. 0~1로 정규화한 영상에 75 같은 값을 넣으면 가장 큰 차이의 가중치도 0.9999여서 Gaussian filter와 결과가 같아진다. 컬러 영상에서는 세 채널의 차이를 제곱해 더하지 않고 절댓값을 더한다. 세 채널이 모두 30씩 다르면 거리가 52가 아니라 90이므로, 회색조에서 정한 `sigmaColor`를 그대로 쓰면 필터가 약해진다. `d`를 0으로 두면 반지름은 `sigmaSpace`의 1.5배로 정해진다. Guided filter의 $$\epsilon$$은 값의 제곱과 같은 단위여서, 0~1 영상의 $$0.1^2$$은 0~255 영상에서 $$25.5^2$$에 해당한다.

학습 데이터를 bilateral filter로 정리할 때는 작은 구조가 없어지는지 확인해야 한다. 밝기 차이가 $$h$$이고 두께가 1픽셀인 선에서 $$\sigma_s=3$$, $$\sigma_r=25$$로 계산하면 다음 비율만 남는다.

| $$h$$ | 25 | 50 | 75 |
|---|---|---|---|
| 1픽셀 두께의 선 | 0.20 | 0.53 | 0.93 |
| 점 하나 | 0.03 | 0.12 | 0.62 |

같은 높이의 넓은 에지보다 더 많이 줄어든다. 긁힌 자국이나 작은 이물을 찾는 anomaly detection에서는 결함이 먼저 없어질 수 있다. 기울기가 완만한 배경이 계단 모양으로 바뀌면 원래 없던 에지가 검출되기도 한다.

이 필터들은 segmentation 결과를 다듬는 데도 쓰인다. Krähenbühl과 Koltun이 2011년에 제안한 fully connected CRF는 위치와 색의 차이에 대한 Gaussian을 곱한 bilateral kernel로 화소 쌍을 연결한다. Wu 등은 2018년에 guided filter를 네트워크의 layer로 만들어, 작은 출력과 큰 guide에서 큰 출력을 구하도록 end-to-end로 학습했다. Guided filter는 나눗셈과 평균만 사용하므로 gradient를 그대로 계산할 수 있다. 분산이 0에 가까운 창에서는 분모가 $$\epsilon$$에 가까워지므로 $$\epsilon$$이 너무 작으면 gradient가 커진다.

후처리의 효과를 평가할 때는 정답 mask의 정밀도도 확인해야 한다. 정답의 경계가 몇 픽셀씩 어긋나 있으면 경계를 사진에 정확히 맞춘 결과의 IoU가 오히려 낮아질 수 있다.

## 정리

Bilateral filter와 guided filter는 잡음만 있는 부분에서 같은 비율로 잡음을 줄인다. 에지에서는 bilateral filter가 높이를 잘 유지하지만 기울기를 바꾸고, guided filter는 기울기의 방향을 유지하지만 높이를 줄인다. 어느 쪽을 쓰든 남길 수 있는 에지의 높이는 잡음의 크기에 비례한다.

이 한계는 화소 하나의 값으로 비슷한 정도를 판단하는 데서 생긴다. 화소 주변의 작은 영역을 통째로 비교하면 판단이 더 정확해진다.

## 참고 문헌

- C. Tomasi, R. Manduchi, Bilateral Filtering for Gray and Color Images, ICCV, 839-846, 1998
- F. Durand, J. Dorsey, Fast Bilateral Filtering for the Display of High-Dynamic-Range Images, SIGGRAPH, 2002
- A. Buades, B. Coll, J.-M. Morel, The Staircasing Effect in Neighborhood Filters and Its Solution, IEEE Transactions on Image Processing 15(6), 1499-1505, 2006
- K. He, J. Sun, X. Tang, Guided Image Filtering, IEEE Transactions on Pattern Analysis and Machine Intelligence 35(6), 1397-1409, 2013
- P. Krähenbühl, V. Koltun, Efficient Inference in Fully Connected CRFs with Gaussian Edge Potentials, NeurIPS, 2011, [arXiv 1210.5644](https://arxiv.org/abs/1210.5644)
- H. Wu, S. Zheng, J. Zhang, K. Huang, Fast End-to-End Trainable Guided Filter, CVPR, 2018, [arXiv 1803.05619](https://arxiv.org/abs/1803.05619)
