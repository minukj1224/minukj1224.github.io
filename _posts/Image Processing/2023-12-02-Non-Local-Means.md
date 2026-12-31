---
layout: post
title: "[영상처리] Non-local Means"
date: 2023-12-02 20:30:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Non-local Means
  - Denoising
excerpt: "화소 하나 대신 작은 영역을 비교할 때 판단이 얼마나 정확해지는지 계산하고, 원본 없이 오차를 추정하는 SURE를 유도해 필터의 세기를 정했다. Non-local means의 가중치와 self-attention의 관계도 정리했다."
math: true
redirect_from:
  - /영상처리/2026/02/22/Non-Local-Means/
---

## 소개

[Bilateral filter](/영상처리/2023/10/22/Edge-Preserving-Filters/)는 화소 하나의 값으로 두 위치가 비슷한지 판단한다. 잡음이 크면 화소 하나의 값은 믿기 어렵고, 낮은 에지가 잡음과 함께 흐려진다. Non-local means는 화소 주변의 작은 영역(patch)을 통째로 비교한다. 표준편차가 20인 잡음을 더한 고양이 사진에 두 필터를 적용했다.

{% include plot.html src="nlm/hook" w=736 h=215 mw=350 mh=400 alt="잡음이 있는 고양이 사진에 bilateral filter와 non-local means를 적용한 결과. bilateral filter의 결과에는 털에 얼룩이 남아 있고, non-local means의 결과는 털이 매끄럽고 눈의 윤곽이 또렷하다" text="PSNR은 앞의 세 장이 순서대로 22.5, 32.1, 33.4dB이다." %}

이 글에서는 여러 화소를 비교하면 판단이 얼마나 정확해지는지 계산하고, 원본 없이 필터의 세기를 정하는 방법을 유도한다. 확인한 내용은 다음과 같다.

1. 잡음의 표준편차만큼 다른 두 곳을 화소 하나로 구분하면 42%를 틀리고, 7×7 화소로 구분하면 5%를 틀린다.
2. 화소 $$n$$개를 비교하면 잡음이 $$1/(1+nh^2/2\sigma^2)$$배로 줄어든다. $$n=1$$이면 bilateral filter와 같은 식이다.
3. 잡음의 표준편차를 알면 원본 없이 평균 제곱 오차를 추정할 수 있다. 이 값으로 고른 $$h$$는 여섯 가지 경우 중 다섯에서 원본과 비교해 고른 $$h$$와 같았다.
4. Non-local means의 가중치는 softmax로 쓸 수 있다. 여기서 key의 크기에 대한 항을 빼면 self-attention의 식이 되고, 밝은 영역에 가중치가 몰린다.

## 작은 영역의 거리

위치 $$i$$를 중심으로 하는 화소 $$n$$개를 patch $$P_i$$라고 한다. 두 patch의 거리는 화소마다 값의 차이를 제곱해 평균한 값이다.

$$d_{ij}^2=\frac1n\sum_{m=1}^n\left(y_{i+m}-y_{j+m}\right)^2$$

원본의 차이를 $$\Delta_m$$이라고 하면 관측한 값의 차이는 $$\Delta_m$$에 두 화소의 잡음의 차이를 더한 값이다. 잡음이 독립이고 분산이 $$\sigma^2$$이면 차이의 분산은 $$2\sigma^2$$이다.

$$\mathrm E[d_{ij}^2]=\frac1n\sum_m\Delta_m^2+2\sigma^2$$

원본이 완전히 같아도 거리의 평균은 0이 아니라 $$2\sigma^2$$이다. 거리가 이 값을 중심으로 얼마나 흔들리는지가 중요하다. 원본이 같으면 $$nd^2/2\sigma^2$$은 표준정규분포를 따르는 값 $$n$$개의 제곱을 더한 것이고 분산이 $$2n$$이므로, 표준편차는 다음과 같다.

$$\mathrm{std}(d_{ij}^2)=2\sigma^2\sqrt{\frac2n}$$

원본이 같은 patch와 모든 화소가 $$\sigma$$만큼 다른 patch를 하나씩 놓고, 다른 쪽의 거리가 더 작게 나오는 비율을 측정했다.

| 화소의 수 $$n$$ | 1 | 9 | 25 | 49 | 121 |
|---|---|---|---|---|---|
| 표준편차 / $$\sigma^2$$ | 2.83 | 0.94 | 0.57 | 0.40 | 0.26 |
| 틀린 비율 | 0.42 | 0.25 | 0.13 | 0.05 | 0.01 |

{% include plot.html src="nlm/dist" w=736 h=290 mw=350 mh=540 alt="원본이 같은 두 영역과 다른 두 영역의 거리 분포. 화소 하나로 비교하면 두 분포가 거의 겹치고, 7×7 화소로 비교하면 중심이 2와 3으로 나뉜다" text="원본이 같을 때와 모든 화소가 \(\sigma\)만큼 다를 때의 거리 분포. 화소 하나로는 두 분포가 거의 같다." %}

화소 하나로 비교하면 거의 무작위로 고르는 것과 같다. 화소를 많이 비교할수록 정확해지지만 patch가 커질수록 모양이 같은 patch를 찾기 어려워진다. 잡음이 작으면 3×3이나 5×5, 크면 7×7 이상을 쓴다.

## Non-local means

Buades 등이 2005년에 제안한 방법으로, patch의 거리로 가중치를 정하고 중심 화소를 평균한다.

$$\begin{aligned}\hat x_i&=\frac{\sum_jw_{ij}\,y_j}{\sum_jw_{ij}}\\[4pt]w_{ij}&=\exp\left(-\frac{\max(d_{ij}^2-2\sigma^2,\,0)}{h^2}\right)\end{aligned}$$

거리에서 $$2\sigma^2$$을 빼는 것은 앞에서 구한 평균을 보정하기 위해서이다. $$j$$는 보통 21×21 정도의 탐색 범위 안에서 움직인다. $$h$$는 가중치가 줄어드는 정도를 정한다.

밝기가 일정한 부분에서 남는 잡음을 구한다. 계산을 간단히 하기 위해 가중치를 $$e^{-d^2/h^2}$$으로 놓는다. 중심 patch의 잡음을 $$c_m$$, 다른 patch의 잡음을 $$e_m$$이라고 하면 가중치는 화소마다 나누어진다.

$$\begin{aligned}&\exp\left(-\sum_m\frac{(e_m-c_m)^2}{nh^2}\right)\\[4pt]&=\prod_m\exp\left(-\frac{(e_m-c_m)^2}{nh^2}\right)\end{aligned}$$

평균에 들어가는 값은 patch의 중심 화소 하나이므로, 나머지 화소에 대한 항은 분자와 분모에서 약분된다. 남은 식은 $$2\sigma_r^2=nh^2$$인 bilateral filter와 같다. [Bilateral filter에서 구한 식](/영상처리/2023/10/22/Edge-Preserving-Filters/)에 넣으면 남는 잡음의 비율이 나온다.

$$\frac1{1+\sigma_r^2/\sigma^2}=\frac1{1+nh^2/2\sigma^2}$$

$$h=0.6\sigma$$로 놓고 잡음만 있는 영상에서 확인했다.

| 화소의 수 $$n$$ | 1 | 9 | 49 |
|---|---|---|---|
| 식 | 0.85 | 0.38 | 0.10 |
| 측정 | 0.85 | 0.38 | 0.11 |

화소 하나를 비교하면 중심 화소에 큰 잡음이 있을 때 비슷하게 큰 잡음이 있는 화소가 선택된다. 49개를 비교하면 중심 화소가 거리에서 차지하는 비중이 1/49이므로 이 문제가 줄어든다.

## 평균한 영역의 수

비슷한 patch가 얼마나 있는지는 위치마다 다르다. 가중치가 잡음과 관계없다고 보면 출력에 남는 분산은 $$\sigma^2\sum w^2/(\sum w)^2$$이므로, 평균에 쓰인 patch의 수를 다음과 같이 정의할 수 있다.

$$N_{e}=\frac{\left(\sum_jw_{ij}\right)^2}{\sum_jw_{ij}^2}$$

{% include plot.html src="nlm/neff" w=736 h=215 mw=350 mh=400 alt="잡음이 있는 고양이 사진과 non-local means의 결과, 화소마다 평균한 영역의 수, 남은 오차. 벽과 털에서는 많은 영역을 평균했고, 몸의 윤곽과 눈, 책상의 물건 주위에서는 적은 영역만 평균했다. 오차는 윤곽과 머리의 털에서 크다" text="평균한 영역의 수는 로그 눈금이고 밝을수록 많다. 남은 오차는 원본과의 차이이고 밝을수록 크다." %}

탐색 범위에 있는 441개 중 $$N_e$$의 중앙값은 242이다. 윤곽을 따라 3보다 작은 화소가 0.6% 있고, 이 화소들의 RMS 오차는 16.8로 입력 잡음의 20과 비슷하다. $$N_e$$가 100보다 큰 화소의 오차는 4.5이다. 비슷한 patch를 찾지 못한 곳에는 잡음이 그대로 남는다.

파라미터를 PSNR이 가장 높은 값으로 맞추고 여러 방법을 비교했다. 단위는 dB이다.

| 잡음 $$\sigma$$ | 입력 | Bilateral | NLM | BM3D |
|---|---|---|---|---|
| 고양이, 10 | 28.3 | 36.0 | 36.7 | 38.3 |
| 고양이, 20 | 22.5 | 32.1 | 33.4 | 35.0 |
| 고양이, 30 | 19.1 | 29.9 | 31.5 | 33.0 |
| 나무, 10 | 28.1 | 39.0 | 40.1 | 41.3 |
| 나무, 20 | 22.1 | 34.8 | 36.5 | 37.6 |
| 나무, 30 | 18.8 | 33.0 | 34.6 | 35.6 |

BM3D도 비슷한 patch를 모은다. Non-local means는 모은 patch의 평균만 남기지만, BM3D는 patch를 쌓아 3차원 배열로 만들고 변환한 뒤 작은 계수만 0으로 바꾼다. Patch 사이에 잡음보다 큰 차이가 있으면 그 계수가 남으므로 원본의 차이도 보존된다. 두 번째 단계에서는 첫 결과를 원본 대신 써서 [Wiener filter](/영상처리/2023/09/22/Wiener-Filter/)를 적용한다.

## 원본 없이 h 정하기

$$h$$가 작으면 잡음이 남고 크면 무늬가 없어진다. 원본이 있으면 평균 제곱 오차(MSE)가 가장 작은 값을 고르면 되지만 실제로는 원본이 없다. 잡음이 Gaussian이고 $$\sigma$$를 알면 관측한 영상만으로 MSE를 추정할 수 있다.

필터를 $$f$$, 화소의 수를 $$N$$, 잡음을 $$e=y-x$$라고 하고 오차를 전개한다.

$$\begin{aligned}\mathrm E\Vert f(y)-x\Vert^2&=\mathrm E\Vert f(y)-y+e\Vert^2\\[4pt]&=\mathrm E\Vert f(y)-y\Vert^2-N\sigma^2\\[4pt]&\quad+2\,\mathrm E[e^\top f(y)]\end{aligned}$$

$$\mathrm E[e^\top y]=N\sigma^2$$을 사용했다. 모르는 값은 마지막 항뿐이다. 정규분포의 밀도 $$\varphi$$는 $$e\,\varphi(e)=-\sigma^2\varphi'(e)$$를 만족하므로 부분적분으로 $$e$$를 없앨 수 있다.

$$\begin{aligned}\mathrm E[e_if_i]&=\int e_i\,f_i\,\varphi(e_i)\,de_i\\[4pt]&=-\sigma^2\int f_i\,\varphi'(e_i)\,de_i\\[4pt]&=\sigma^2\int\frac{\partial f_i}{\partial y_i}\,\varphi(e_i)\,de_i\end{aligned}$$

정리하면 다음과 같다. Stein이 1981년에 발표한 식이고 SURE(Stein's unbiased risk estimate)라고 부른다.

$$\mathrm{SURE}=\frac{\Vert f(y)-y\Vert^2}N-\sigma^2+\frac{2\sigma^2}N\sum_i\frac{\partial f_i}{\partial y_i}$$

원본 $$x$$가 없다. 마지막 항은 출력이 같은 위치의 입력에 얼마나 의존하는지를 나타낸다. $$f(y)=y$$이면 첫 항이 0이고 마지막 항이 $$2\sigma^2$$이어서 $$\sigma^2$$이 되고, 실제 오차와 같다. 입력을 많이 바꾸면 첫 항이 커지고 적게 바꾸면 마지막 항이 커진다.

미분의 합은 필터를 두 번 실행해서 추정할 수 있다. Ramani 등이 2008년에 사용한 방법이다. 성분이 무작위로 1이나 -1인 영상 $$b$$와 작은 수 $$t$$를 사용한다.

$$\sum_i\frac{\partial f_i}{\partial y_i}\approx\frac{b^\top\left[f(y+tb)-f(y)\right]}t$$

오른쪽은 $$\sum_{i,j}b_ib_j\,\partial f_i/\partial y_j$$에 가깝고, $$b_ib_j$$의 평균은 $$i=j$$일 때 1, 아니면 0이다. 필터의 내부를 몰라도 되므로 다른 방법이나 학습한 모델에도 적용할 수 있다.

{% include plot.html src="nlm/sure" w=736 h=290 mw=350 mh=540 alt="고양이와 나무 사진에서 h에 따른 실제 MSE와 SURE. 두 사진 모두 SURE의 점이 실제 MSE의 곡선 위에 거의 겹치고 최소가 되는 위치도 같다" text="\(\sigma=20\)일 때 \(h\)에 따른 MSE. SURE는 원본을 쓰지 않고 계산한 값이다." %}

두 사진에서 $$\sigma$$를 10, 20, 30으로 바꾸고 $$h$$를 $$0.1\sigma$$ 간격으로 비교했다. 여섯 경우 중 다섯에서 SURE와 실제 MSE가 같은 $$h$$를 골랐다. 나머지 하나는 $$0.6\sigma$$와 $$0.7\sigma$$로 달랐지만 MSE의 차이는 0.03이었다.

## Self-attention과의 관계

탐색 범위를 영상 전체로 넓히고 가중치를 $$e^{-d^2/h^2}$$으로 놓는다. Patch를 벡터로 쓰고 제곱을 전개하면 지수는 다음과 같다.

$$-\frac{\Vert P_i-P_j\Vert^2}{nh^2}=q_i^\top q_j-\frac{\Vert q_j\Vert^2}2-\frac{\Vert q_i\Vert^2}2$$

$$q_i=\sqrt{2/n}\,P_i/h$$이다. 마지막 항은 $$j$$와 관계없어서 정규화할 때 없어진다.

$$\hat x_i=\sum_j\mathrm{softmax}_j\left(q_i^\top q_j-\frac{\Vert q_j\Vert^2}2\right)y_j$$

Self-attention의 $$\mathrm{softmax}_j(q_i^\top k_j/\sqrt D)$$와 비교하면 query와 key를 학습한 행렬로 구한다는 점 외에 $$\Vert q_j\Vert^2/2$$가 없다는 점이 다르다. 이 항이 없으면 크기가 큰 key가 모든 query에서 높은 점수를 받는다. 고양이 사진의 48×48 영역에서 이 항을 빼고 계산하면 PSNR이 31.0dB에서 10.2dB로 낮아지고, 평균 밝기가 112에서 184로 올라갔다. 밝은 patch의 크기가 커서 가중치가 밝은 곳에 몰리기 때문이다. 모델에서는 LayerNorm이나 cosine similarity가 크기의 차이를 줄인다.

$$D$$는 query와 key의 차원이다. $$\sqrt D$$로 나누는 이유도 patch의 거리를 $$n$$으로 나누는 이유와 같다. 성분이 독립이고 분산이 1이면 내적의 분산은 $$D$$이다. 차원이 커질수록 점수의 차이가 커져 softmax가 한 곳에 몰리므로 크기를 맞춘다.

Wang 등은 2018년에 이 관계를 이용해 non-local block을 제안했다. Feature의 모든 위치를 가중 평균하는 연산을 정의하고, self-attention이 그 특수한 경우라고 설명한다.

## 구현

위치마다 patch를 비교하면 patch의 크기만큼 계산이 늘어난다. 영상을 한 방향으로 옮겨 차이를 제곱하고 평균 필터를 적용하면 모든 위치의 거리를 한 번에 구할 수 있고, 계산량은 patch의 크기와 관계가 없다. [Bilateral Filter와 Guided Filter](/영상처리/2023/10/22/Edge-Preserving-Filters/)의 코드에 평균 필터를 한 줄 더한 것과 같다.

```python
import cv2
import numpy as np
from skimage import data

rng = np.random.default_rng(0)

def nlm(y, h, sigma=0, r=3, s=10):
    H, W = y.shape
    p = np.pad(y, r + s, mode="reflect")
    k = 2 * r + 1
    c = p[s:s + H + 2 * r, s:s + W + 2 * r]
    num, den = np.zeros((H, W)), np.zeros((H, W))
    for i in range(-s, s + 1):
        for j in range(-s, s + 1):
            q = p[s + i:s + i + H + 2 * r, s + j:s + j + W + 2 * r]
            d = cv2.boxFilter((c - q) ** 2, -1, (k, k))[r:r + H, r:r + W]
            w = np.exp(-np.maximum(d - 2 * sigma ** 2, 0) / h ** 2)
            num += w * q[r:r + H, r:r + W]
            den += w
    return num / den

def sure(y, sigma, f, t=0.1):
    b = rng.choice([-1.0, 1.0], y.shape)
    out = f(y)
    div = np.mean(b * (f(y + t * b) - out)) / t
    return out, np.mean((out - y) ** 2) + sigma ** 2 * (2 * div - 1)

x = data.camera().astype(float)
y = x + rng.normal(0, 20, x.shape)
for k in (0.4, 0.6, 0.8, 1.0):
    out, estimate = sure(y, 20, lambda z: nlm(z, k * 20, 20))
    print(f"h {k} sigma: SURE {estimate:.1f}, "
          f"MSE {np.mean((out - x) ** 2):.1f}")

y8 = np.clip(np.round(y), 0, 255).astype(np.uint8)
a = cv2.fastNlMeansDenoising(y8, None, 20, 7, 21)
b = nlm(y8.astype(float), 20)
print(f"OpenCV: mean difference {np.abs(a - b).mean():.2f}")
```

```
h 0.4 sigma: SURE 80.9, MSE 81.4
h 0.6 sigma: SURE 69.2, MSE 68.8
h 0.8 sigma: SURE 74.0, MSE 72.3
h 1.0 sigma: SURE 80.8, MSE 79.8
OpenCV: mean difference 0.26
```

SURE가 가장 작은 $$h$$와 MSE가 가장 작은 $$h$$가 같다. OpenCV의 결과는 $$2\sigma^2$$을 빼지 않은 식과 반올림 정도의 차이만 있다.

다음은 같은 계산을 softmax로 바꾼 것이다.

```python
def softmax(z):
    z = np.exp(z - z.max(1, keepdims=True))
    return z / z.sum(1, keepdims=True)

z = y[100:140, 200:240]
P = np.lib.stride_tricks.sliding_window_view(
    np.pad(z, 3, mode="reflect"), (7, 7)).reshape(-1, 49)
v, h = z.ravel(), 16.0
d = np.mean((P[:, None] - P[None]) ** 2, -1)
w = np.exp(-d / h ** 2)
direct = w @ v / w.sum(1)

q = P * np.sqrt(2 / 49) / h
bias = np.sum(q ** 2, 1) / 2
print(f"difference {np.abs(softmax(q @ q.T - bias) @ v - direct).max():.1e}")
print(f"mean {direct.mean():.0f}, "
      f"without bias {(softmax(q @ q.T) @ v).mean():.0f}")
```

```
difference 9.7e-13
mean 53, without bias 158
```

## 모델을 만들 때 주의할 점

라이브러리마다 $$h$$의 의미가 다르다. `cv2.fastNlMeansDenoising`은 $$2\sigma^2$$을 빼지 않고, `skimage.restoration.denoise_nl_means`는 `sigma`를 넣었을 때만 뺀다. $$\sigma=20$$인 고양이 사진에서 PSNR이 가장 높은 $$h$$는 OpenCV에서 $$1.0\sigma$$, skimage에서 `sigma`를 넣지 않으면 $$0.9\sigma$$, 넣으면 $$0.6\sigma$$였다. 한 라이브러리에서 정한 값을 다른 곳에 그대로 쓰면 안 된다.

이웃한 화소의 잡음이 비슷하면 결과가 크게 나빠진다. 앞의 계산은 모두 화소마다 잡음이 독립이라고 가정했다. 표준편차를 20으로 유지하고 이웃 화소의 상관계수를 0.58로 만들면 $$h=0.6\sigma$$의 PSNR이 33.4dB에서 30.4dB로 낮아졌다. [영상 잡음 모델](/영상처리/2023/09/10/Noise-Model/)에서 측정한 스마트폰 사진의 상관계수와 비슷한 값이다. 잡음이 만든 얼룩이 patch 안에서 무늬처럼 보이고, 거리의 표준편차도 식보다 커진다. 카메라가 처리한 사진보다 raw 영상에 적용하는 것이 좋다.

SURE는 $$\sigma$$를 정확히 알아야 한다. $$\sigma=20$$인 영상에서 $$\sigma$$를 16으로 잘못 넣으면 $$h=0.3\sigma$$를 골라 MSE가 29.7에서 42.7로 커졌고, 24로 넣으면 $$1.0\sigma$$를 골라 35.6이 되었다. 잡음이 Gaussian이 아니거나 화소마다 독립이 아니면 식 자체가 맞지 않는다. 조건이 맞으면 loss로도 쓸 수 있다. Soltanayev와 Chun은 2018년에 원본 대신 SURE를 loss로 써서 잡음 제거 모델을 학습하고, 원본으로 학습한 모델에 가까운 결과를 보고했다. 이때 미분의 합도 위와 같이 무작위 영상으로 추정한다.

모든 위치를 비교하는 연산은 해상도에 민감하다. 64×64 feature에는 위치가 4,096개 있고 가중치는 1,678만 개이다. 해상도가 두 배가 되면 가중치는 16배가 된다. Non-local means가 탐색 범위를 21×21로 제한하는 것처럼, 높은 해상도에서는 가까운 위치만 비교하거나 key와 value의 해상도를 줄인다.

잡음 제거를 detection이나 anomaly detection의 전처리로 쓸 때는 $$N_e$$가 작은 화소를 확인해 볼 만하다. 주변에 비슷한 영역이 없는 곳이므로 작은 결함이 여기에 포함되는 경우가 많다. 이런 곳은 non-local means가 거의 바꾸지 않아 결함이 남지만 잡음도 함께 남는다.

## 정리

Non-local means는 여러 화소를 함께 비교해서 잡음이 큰 영상에서도 비슷한 위치를 찾는다. 비교하는 화소가 $$n$$배가 되면 거리의 표준편차가 $$1/\sqrt n$$배가 되고, 중심 화소의 잡음이 결과에 남는 문제도 줄어든다. 비슷한 영역이 없는 곳에서는 효과가 없다. 필터의 세기는 SURE로 원본 없이 정할 수 있다.

## 참고 문헌

- A. Buades, B. Coll, J.-M. Morel, A Non-local Algorithm for Image Denoising, CVPR, 60-65, 2005
- K. Dabov, A. Foi, V. Katkovnik, K. Egiazarian, Image Denoising by Sparse 3-D Transform-Domain Collaborative Filtering, IEEE Transactions on Image Processing 16(8), 2080-2095, 2007
- C. M. Stein, Estimation of the Mean of a Multivariate Normal Distribution, The Annals of Statistics 9(6), 1135-1151, 1981
- S. Ramani, T. Blu, M. Unser, Monte-Carlo SURE: A Black-Box Optimization of Regularization Parameters for General Denoising Algorithms, IEEE Transactions on Image Processing 17(9), 1540-1554, 2008
- X. Wang, R. Girshick, A. Gupta, K. He, Non-local Neural Networks, CVPR, 2018, [arXiv 1711.07971](https://arxiv.org/abs/1711.07971)
- S. Soltanayev, S. Y. Chun, Training Deep Learning Based Denoisers without Ground Truth Data, NeurIPS, 2018, [arXiv 1803.01314](https://arxiv.org/abs/1803.01314)
