---
layout: post
title: "[영상처리] Wiener Filter와 Deblurring"
date: 2023-09-22 21:03:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Wiener Filter
  - Deblurring
excerpt: "흐린 사진을 흐림의 응답으로 나누면 잡음만 남는 이유를 계산하고, 평균 제곱 오차가 가장 작은 Wiener filter를 유도했다. 복원할 수 있는 주파수의 한계, 경사 하강법과의 관계, PSF 오차의 영향도 계산했다."
math: true
redirect_from:
  - /영상처리/2026/02/15/Wiener-Filter/
---

## 소개

초점이 맞지 않거나 카메라가 흔들리면 사진이 흐려진다. 흐림은 합성곱으로 쓸 수 있고, [합성곱 정리](/영상처리/2023/02/18/Convolution-Theorem/)에 따르면 주파수 영역에서 곱셈이 된다. 곱한 값으로 나누면 원래 영상이 나올 것 같지만 실제로는 그렇지 않다. 고양이 사진을 표준편차가 2픽셀인 Gaussian으로 흐리게 하고 표준편차가 1인 잡음을 더한 뒤 두 방법으로 되돌렸다.

{% include plot.html src="wiener/hook" w=736 h=215 mw=350 mh=400 alt="흐린 고양이 사진과 역필터로 복원한 결과, Wiener filter로 복원한 결과, 원본. 역필터의 결과에는 잡음 무늬만 있고 고양이가 보이지 않는다. Wiener filter의 결과는 눈과 코의 윤곽이 흐린 사진보다 또렷하지만 수염은 원본보다 희미하다" text="흐린 사진의 PSNR은 28.9dB, 역필터는 4.8dB, Wiener filter는 32.9dB이다." %}

역필터는 흐림의 응답으로 나눈 결과이다. 흐림을 정확히 알고 있고 잡음이 8비트 값으로 1밖에 되지 않는데도 원본의 형태가 남지 않는다. Wiener filter는 주파수마다 신호와 잡음의 크기를 비교해 나누는 정도를 정한다. 이 글에서는 Wiener filter를 유도하고 흐린 사진을 어디까지 복원할 수 있는지 계산한다. 확인한 내용은 다음과 같다.

1. 역필터는 잡음을 흐림의 응답의 역수만큼 키운다. 위의 흐림에서는 0.2 cycles/pixel에서 24배, 0.5 cycles/pixel에서 3.7×10<sup>8</sup>배이다.
2. Wiener filter로 복원한 영상의 PSNR은 식으로 계산할 수 있다. 사진 두 장과 흐림 두 종류에서 계산한 값과 실제 값의 차이는 0.1dB 이하였다.
3. Gaussian 흐림에서는 잡음을 1/17로 줄여도 복원할 수 있는 주파수가 약 1.5배만 높아진다.
4. 경사 하강법으로 되돌릴 때 반복을 일찍 멈추면 Wiener filter와 같은 PSNR이 나온다. 계속 반복하면 흐린 사진보다 나빠진다.
5. 흐림을 실제보다 크게 잡으면 같은 만큼 작게 잡았을 때보다 결과가 나쁘다.

## 흐림과 역필터

원본을 $$x$$, 흐림의 kernel을 $$h$$, 잡음을 $$n$$이라고 하면 관측한 영상은 $$y=h*x+n$$이다. $$h$$는 점 하나를 찍었을 때 나타나는 모양이어서 PSF(point spread function)라고 부른다. 푸리에 변환을 대문자로 쓰고 양변을 $$H$$로 나누면 역필터가 된다.

$$\begin{aligned}Y&=HX+N\\[4pt]\frac YH&=X+\frac NH\end{aligned}$$

신호는 정확히 돌아오지만 잡음은 $$1/\vert H\vert$$배가 된다. 표준편차가 $$\sigma_h$$인 Gaussian의 응답은 $$H=e^{-2\pi^2\sigma_h^2(u^2+v^2)}$$이고, $$\sigma_h=2$$일 때의 값은 다음과 같다.

| $$u$$ | 0.1 | 0.2 | 0.3 | 0.5 |
|---|---|---|---|---|
| $$H$$ | 0.45 | 0.042 | 0.00082 | 2.7×10<sup>-9</sup> |
| $$1/H$$ | 2.2 | 24 | 1,220 | 3.7×10<sup>8</sup> |

표준편차가 1이던 잡음은 0.3 cycles/pixel에서 이미 1,000을 넘어 0에서 255 사이의 영상을 덮는다.

카메라가 가로로 $$L$$픽셀만큼 일정한 속도로 움직이면 PSF는 길이가 $$L$$인 평균 필터이다. [푸리에 급수](/영상처리/2023/01/12/Fourier-Series/)에서 구한 등비수열의 합과 같은 방법으로 응답을 구할 수 있다.

$$H(u)=\frac1L\sum_{k=-(L-1)/2}^{(L-1)/2}e^{-2\pi iuk}=\frac{\sin\pi Lu}{L\sin\pi u}$$

$$u=1/L,2/L,\ldots$$에서 $$H=0$$이다. 이 주파수의 성분은 관측한 영상에 전혀 남지 않으므로 나눗셈을 할 수도 없다.

## Wiener filter의 유도

주파수마다 $$W$$를 곱해 $$\hat X=WY$$로 복원한다고 하자. 원본과 잡음의 평균이 0이고 서로 상관이 없다고 가정하고, 파워 스펙트럼을 $$S_x=\mathrm E\vert X\vert^2$$, $$S_n=\mathrm E\vert N\vert^2$$이라고 한다. 한 주파수의 평균 제곱 오차는 다음과 같다.

$$\begin{aligned}e&=\mathrm E\vert X-WY\vert^2\\[4pt]&=\mathrm E\vert(1-WH)X-WN\vert^2\\[4pt]&=\vert1-WH\vert^2S_x+\vert W\vert^2S_n\end{aligned}$$

첫째 항은 덜 복원된 신호이고 둘째 항은 필터를 통과한 잡음이다. $$W$$를 크게 하면 첫째 항이 줄고 둘째 항이 커진다. $$D=\vert H\vert^2S_x+S_n$$으로 놓고 완전제곱으로 정리한다.

$$\begin{aligned}e&=D\vert W\vert^2-2\,\mathrm{Re}(WH)S_x+S_x\\[4pt]&=D\left\vert W-\frac{H^*S_x}D\right\vert^2+S_x-\frac{\vert H\vert^2S_x^2}D\\[4pt]&=D\left\vert W-\frac{H^*S_x}D\right\vert^2+\frac{S_xS_n}D\end{aligned}$$

첫째 항이 0일 때 오차가 가장 작다. 이때의 $$W$$가 Wiener filter이다. Wiener가 시계열의 잡음을 줄이고 값을 예측하는 방법으로 1949년에 책으로 발표했다.

$$W=\frac{H^*S_x}{\vert H\vert^2S_x+S_n}=\frac1H\cdot\frac{\vert H\vert^2}{\vert H\vert^2+S_n/S_x}$$

오른쪽 형태를 보면 역필터에 0과 1 사이의 값을 곱한 것이다. $$\vert H\vert^2S_x$$가 $$S_n$$보다 훨씬 큰 주파수에서는 $$1/H$$에 가깝고, 훨씬 작은 주파수에서는 0에 가깝다. $$H=0$$이어도 분모가 0이 되지 않는다. 흐림이 없으면 $$H=1$$이고, 잡음만 줄이는 필터 $$S_x/(S_x+S_n)$$이 된다.

남은 항 $$S_xS_n/D$$는 선형 필터로 얻을 수 있는 가장 작은 오차이다. Parseval 정리에 따라 모든 주파수에서 평균하면 화소당 평균 제곱 오차가 된다.

$$\mathrm{MSE}=\int_{-1/2}^{1/2}\int_{-1/2}^{1/2}\frac{S_xS_n}{\vert H\vert^2S_x+S_n}\,du\,dv$$

원본의 스펙트럼을 넣어 계산한 PSNR(dB)과 실제로 복원한 영상의 PSNR을 비교했다. 잡음의 표준편차는 1이고, 흔들림의 길이는 9픽셀이다.

| | 흐린 사진 | 식 | 실제 |
|---|---|---|---|
| 고양이, Gaussian | 28.91 | 33.38 | 33.43 |
| 고양이, 흔들림 | 29.19 | 37.53 | 37.43 |
| 나무, Gaussian | 34.66 | 36.54 | 36.54 |
| 나무, 흔들림 | 35.70 | 38.90 | 38.91 |

차이는 0.1dB 이하이다. PSF와 잡음, 스펙트럼을 알면 복원하기 전에 결과의 PSNR을 예측할 수 있다.

## 원본의 스펙트럼을 모를 때

실제로는 $$S_x$$를 알 수 없다. 가장 간단한 방법은 $$S_n/S_x$$를 상수 $$K$$로 놓는 것이다. 이 식은 다음 loss를 최소로 하는 해와 같다.

$$\sum(y-h*x)^2+K\sum x^2$$

주파수 영역에서 $$X^*$$로 미분하면 $$-H^*(Y-HX)+KX=0$$이고, 정리하면 $$X=H^*Y/(\vert H\vert^2+K)$$이다. $$K$$는 원본의 크기에 거는 weight decay와 같은 역할을 한다.

두 번째 방법은 사진의 스펙트럼이 주파수의 거듭제곱에 반비례하는 성질을 사용한다. [2차원 푸리에 변환](/영상처리/2023/02/15/2D-Fourier-Transform/)에서 확인한 것처럼 $$S_x\approx C/\rho^p$$이다. 이 글의 사진에서 0.01~0.4 cycles/pixel에 맞춘 $$p$$는 고양이가 3.2, 나무가 2.6이다. 맞춘 구간과 경계 처리가 달라 그 글의 3.0, 2.3과 조금 다르다. 같은 실험을 두 방법으로 복원한 PSNR(dB)은 다음과 같다. 상수 $$K$$는 원본과 비교해 가장 좋은 값을 골랐다.

| | 상수 $$K$$ | $$C/\rho^p$$ | 원본의 $$S_x$$ |
|---|---|---|---|
| 고양이, Gaussian | 32.8 | 32.9 | 33.4 |
| 고양이, 흔들림 | 33.3 | 35.7 | 37.4 |
| 나무, Gaussian | 36.3 | 36.3 | 36.5 |
| 나무, 흔들림 | 37.4 | 38.4 | 38.9 |

Gaussian 흐림에서는 상수로 충분하다. $$H$$가 빠르게 작아지므로 필터가 $$1/H$$에서 0으로 바뀌는 구간이 좁고, 그 구간의 $$S_n/S_x$$만 맞으면 된다. 고양이 사진에서 신호와 잡음이 같아지는 주파수는 0.187 cycles/pixel이고, 이때 $$S_n/S_x$$는 0.0039이다. 가장 좋은 상수는 0.0040이었다.

흔들림에서는 $$H$$가 1/9, 2/9, 3/9, 4/9에서 0이 되므로 바뀌는 구간이 여러 번 나온다. $$S_n/S_x$$는 1/9에서 0.0007, 4/9에서 0.061로 83배 차이가 나서 하나의 상수로는 맞출 수 없다.

## 복원할 수 있는 주파수

$$\vert H\vert^2S_x=S_n$$이 되는 주파수보다 높은 곳에서는 Wiener filter가 신호의 절반도 되돌리지 못한다. 이 주파수를 복원의 한계로 볼 수 있다. Gaussian 흐림과 $$C/\rho^p$$를 넣고 로그를 취하면 다음과 같다.

$$4\pi^2\sigma_h^2u^2+p\ln u=\ln\frac C{\sigma_n^2}$$

$$\sigma_n$$은 잡음의 표준편차이다. 왼쪽은 $$u^2$$에 비례해 커지는데 잡음은 오른쪽에 로그로 들어간다. 잡음을 많이 줄여도 한계는 조금만 높아진다. 고양이 사진에서 계산한 한계(cycles/pixel)는 다음과 같다.

| 잡음 $$\sigma_n$$ | 5 | 1 | 0.29 |
|---|---|---|---|
| $$\sigma_h=1$$ | 0.217 | 0.314 | 0.382 |
| $$\sigma_h=2$$ | 0.142 | 0.187 | 0.218 |
| $$\sigma_h=4$$ | 0.087 | 0.108 | 0.122 |

0.29는 값을 8비트 정수로 반올림할 때 생기는 오차의 표준편차 $$1/\sqrt{12}$$이다. 센서 잡음이 전혀 없어도 8비트로 저장한 사진은 이 한계보다 높은 주파수를 되돌리기 어렵다. 반대로 흐림이 절반이 되면 한계가 1.5~1.8배 높아진다. 잡음을 줄이는 것보다 흐림 자체를 줄이는 편이 효과가 크다.

## 경사 하강법으로 되돌리는 방법

흐림을 되돌리는 다른 방법은 $$\frac12\sum(y-h*x)^2$$를 경사 하강법으로 줄이는 것이다. 0에서 시작하고 learning rate를 1로 하면 주파수마다 다음 식을 반복한다.

$$\begin{aligned}X_{k+1}&=X_k+H^*(Y-HX_k)\\[4pt]&=(1-\vert H\vert^2)X_k+H^*Y\end{aligned}$$

$$k$$번 반복한 결과는 등비수열의 합이다.

$$\begin{aligned}X_k&=H^*Y\sum_{j=0}^{k-1}(1-\vert H\vert^2)^j\\[4pt]&=\frac{1-(1-\vert H\vert^2)^k}H\,Y\end{aligned}$$

역필터에 $$1-(1-\vert H\vert^2)^k$$를 곱한 것과 같다. $$\vert H\vert^2$$가 작으면 이 값은 $$1-e^{-k\vert H\vert^2}$$이고, $$\vert H\vert^2=\ln2/k$$에서 절반이 된다. 상수 $$K$$를 쓰는 Wiener filter는 $$\vert H\vert^2=K$$에서 절반이 되므로, $$k$$번 반복하는 것은 $$K\approx0.69/k$$를 쓰는 것과 비슷하다.

{% include plot.html src="wiener/gain" w=736 h=290 mw=350 mh=540 alt="잡음에 따른 Wiener filter의 응답과 반복 횟수에 따른 PSNR. 응답은 낮은 주파수에서 1/H를 따라가다가 잡음이 클수록 낮은 주파수에서 줄어든다. 경사 하강법의 PSNR은 170번 부근에서 Wiener filter와 같아지고 그 뒤로 계속 낮아진다" text="잡음의 표준편차에 따른 Wiener filter의 응답과, 경사 하강법의 반복 횟수에 따른 PSNR. 고양이 사진이고 \(\sigma_h=2\)이다." %}

PSNR은 173번 반복했을 때 32.85dB로 가장 높고, $$C/\rho^p$$를 쓴 Wiener filter의 32.86dB와 거의 같다. 173번을 $$K$$로 바꾸면 0.0040으로, 위에서 구한 가장 좋은 상수와 같다. 10,000번 반복하면 23.8dB로 흐린 사진의 28.9dB보다 낮다. $$\sum(y-h*x)^2$$는 반복할수록 계속 줄어들지만, 어느 시점부터는 잡음을 맞추는 데 쓰인다.

## PSF와 경계의 오차

PSF를 잘못 알고 있을 때의 결과를 계산했다. 실제 $$\sigma_h$$는 2이고 흐린 고양이 사진의 PSNR은 28.9dB이다.

| 계산에 쓴 $$\sigma_h$$ | 1.4 | 1.8 | 2 | 2.2 | 2.6 | 3 |
|---|---|---|---|---|---|---|
| PSNR (dB) | 30.8 | 32.4 | 32.9 | 32.3 | 28.2 | 24.1 |

0.6만큼 작게 잡으면 흐린 사진보다 낫지만 0.6만큼 크게 잡으면 흐린 사진보다 나쁘다. 신호가 잡음보다 큰 주파수에서는 $$W\approx1/\hat H$$이므로, 계산에 쓴 표준편차가 $$\hat\sigma$$이면 신호는 원본의 다음 배가 된다.

$$\frac H{\hat H}=e^{2\pi^2(\hat\sigma^2-\sigma_h^2)u^2}$$

0.15 cycles/pixel에서 $$\hat\sigma=1.4$$이면 0.40배, $$\hat\sigma=2.6$$이면 3.4배이다. 작게 잡으면 오차는 원래 신호의 크기를 넘지 않지만 크게 잡으면 지수로 커진다. 9픽셀 흔들림에서도 길이를 8로 잡으면 31.6dB, 10으로 잡으면 30.2dB, 11로 잡으면 25.0dB이다. PSF를 정확히 모를 때는 작은 쪽을 고르는 것이 안전하다.

영상의 경계에서도 모델이 맞지 않는다. 실제 흐림은 화면 밖의 화소를 사용하지만 DFT는 영상이 주기적으로 반복된다고 가정한다. 왼쪽 끝과 오른쪽 끝의 밝기가 다르면 그 차이가 에지로 취급되어 물결무늬가 된다.

{% include plot.html src="wiener/border" w=736 h=215 mw=350 mh=400 alt="9픽셀 흔들린 고양이 사진을 복원한 결과. 그대로 계산하면 영상 전체에 세로 줄무늬가 생기고, 대칭으로 이어 붙이면 줄무늬가 거의 없다. 길이를 11로 잘못 잡으면 윤곽을 따라 물결무늬가 생긴다" text="화면 밖까지 흐리게 한 뒤 잘라 낸 사진을 복원한 결과. PSNR은 순서대로 31.5, 19.1, 34.2, 26.1dB이다." %}

영상을 좌우와 위아래로 뒤집어 이어 붙이면 경계의 밝기가 이어진다. 계산할 영상은 네 배가 되지만 세로 줄무늬가 거의 없어지고 PSNR이 15dB 높아졌다. 마지막 그림은 이어 붙인 영상에서 길이를 11로 잡은 결과이다.

## 구현

원본 없이 $$C$$를 정하기 위해 관측한 영상의 분산을 사용한다. $$y$$의 분산은 $$\iint\vert H\vert^2C/\rho^p\,du\,dv+\sigma_n^2$$이므로 $$C$$를 구할 수 있다. $$p$$는 2.5로 놓았다.

```python
import cv2
import numpy as np
from skimage import data

rng = np.random.default_rng(0)

def response(psf, shape):
    k = np.zeros(shape)
    h, w = psf.shape
    k[:h, :w] = psf
    return np.fft.fft2(np.roll(k, (-(h // 2), -(w // 2)), (0, 1)))

def wiener(y, psf, sigma, p=2.5):
    h, w = y.shape
    e = np.pad(y, ((0, h), (0, w)), mode="symmetric")
    H = response(psf, e.shape)
    v = np.fft.fftfreq(2 * h)[:, None]
    u = np.fft.fftfreq(2 * w)[None]
    shape = np.maximum(np.hypot(u, v), 1 / max(e.shape)) ** -p
    mean = e.mean()
    C = (e.var() - sigma ** 2) / np.mean(np.abs(H) ** 2 * shape)
    W = np.conj(H) / (np.abs(H) ** 2 + sigma ** 2 / (C * shape))
    x = np.fft.ifft2(W * np.fft.fft2(e - mean)).real + mean
    return np.clip(x[:h, :w], 0, 255)

def psnr(a, b):
    d = (a - b)[8:-8, 8:-8]
    return 10 * np.log10(255 ** 2 / np.mean(d ** 2))

x = data.camera().astype(float)
g = cv2.getGaussianKernel(17, 2)
line = np.ones((1, 9)) / 9
for name, psf in (("gaussian", g @ g.T), ("motion", line)):
    for sigma in (1, 5):
        y = cv2.filter2D(x, -1, psf) + rng.normal(0, sigma, x.shape)
        y = np.clip(np.round(y), 0, 255)
        z = wiener(y, psf, sigma)
        print(f"{name}, sigma {sigma}: {psnr(y, x):.1f} -> {psnr(z, x):.1f}")
```

```
gaussian, sigma 1: 25.8 -> 28.8
gaussian, sigma 5: 25.2 -> 27.3
motion, sigma 1: 24.8 -> 31.2
motion, sigma 5: 24.4 -> 27.4
```

다음은 흐린 영상과 원본의 쌍에서 15×15 필터를 최소제곱으로 구한 결과이다. 스펙트럼이나 PSF를 알려 주지 않았다. 학습한 필터의 응답을 Wiener filter의 식과 비교한다. 식의 $$p$$와 $$C$$는 원본의 스펙트럼에 맞춘 값이다.

```python
y = cv2.filter2D(x, -1, g @ g.T) + rng.normal(0, 1, x.shape)
r, n = 7, 15
A = np.lib.stride_tricks.sliding_window_view(y, (n, n)).reshape(-1, n * n)
t = x[r:-r, r:-r].ravel()
A, t = A - t.mean(), t - t.mean()
w = np.linalg.solve(A.T @ A, A.T @ t).reshape(n, n)
learned = np.abs(np.fft.fft2(w, (500, 500)))

S = np.abs(np.fft.fft2(x - x.mean())) ** 2 / x.size
f = np.fft.fftfreq(512)
ring = np.round(np.hypot(f[:, None], f[None]) * 512).astype(int)
S = np.bincount(ring.ravel(), S.ravel()) / np.bincount(ring.ravel())
k = np.arange(26, 154)
slope, c = np.polyfit(np.log(k / 512), np.log(S[k]), 1)
for u in (0.05, 0.1, 0.15, 0.2):
    H = np.exp(-2 * np.pi ** 2 * 4 * u ** 2)
    formula = H / (H ** 2 + 1 / np.exp(c) / u ** slope)
    print(f"u {u}: learned {learned[0, round(u * 500)]:.2f}, "
          f"formula {formula:.2f}")
```

```
u 0.05: learned 1.21, formula 1.22
u 0.1: learned 2.23, formula 2.20
u 0.15: learned 5.73, formula 5.72
u 0.2: learned 9.73, formula 10.67
```

필터는 0.15 cycles/pixel까지 식과 거의 같다. 0.2에서는 신호가 잡음과 비슷해지고 15×15 크기로 급한 변화를 나타내기 어려워 차이가 난다.

## 모델을 만들 때 주의할 점

위의 결과처럼 L2 loss로 학습한 선형 필터는 Wiener filter에 가까워진다. 유도에서 최소로 한 값이 바로 L2 loss의 기댓값이기 때문이다. 학습한 필터에는 학습 데이터의 PSF, 잡음, 스펙트럼이 모두 들어 있다. 테스트 영상의 흐림이 학습할 때보다 작으면 PSF를 크게 잡은 것과 같아서 물결무늬가 생긴다. SNR이 낮은 주파수를 0에 가깝게 줄이는 성질도 같아서, L2 loss로 학습한 복원 모델의 결과는 원본보다 흐리다.

흐린 학습 영상은 선형 밝기에서 만들어야 한다. 노출 중에 더해지는 것은 sRGB 값이 아니라 빛의 양이다. 고양이 사진을 선형 밝기에서 21픽셀 흔들리게 한 뒤 sRGB 값에서 복원하면 25.2dB이고, 선형 밝기로 바꾸어 복원하면 29.8dB이다. GoPro 데이터셋은 240fps로 찍은 영상에서 연속한 7~13장을 평균해 흐린 영상을 만든다. 이때 감마 2.2로 선형 밝기에 가깝게 바꾼 뒤 평균하고 다시 되돌린다.

원본을 먼저 자르고 흐리게 하면 경계의 화소가 padding으로 만든 값과 섞여 실제 사진과 달라진다. 큰 영상을 흐리게 한 뒤 잘라야 한다.

주파수 영역의 나눗셈은 모델 안에도 넣을 수 있다. Dong 등은 2020년에 convolution으로 구한 feature마다 Wiener filter를 적용하고, 그 결과에서 multi-scale 네트워크로 영상을 복원했다. 신호와 잡음의 비를 feature마다 따로 추정하므로 앞에서 상수 $$K$$로 맞추지 못한 주파수별 차이를 다룰 수 있다. 하나의 모델로 0~5%의 잡음을 처리한다.

복원한 영상에서 글자나 결함을 판독할 때는 한계 주파수를 먼저 계산해 보는 것이 좋다. 한계보다 높은 주파수의 무늬는 관측한 영상에 정보가 거의 없다. 모델이 이 구간을 또렷하게 그렸다면 학습 데이터에서 추정한 값이다.

라이브러리의 함수도 확인이 필요하다. `skimage.restoration.wiener`는 기본 설정에서 결과를 -1과 1 사이로 자른다. 0~255 영상을 그대로 넣으면 값이 모두 이 범위로 잘리므로 255로 나누어 넣거나 `clip=False`로 두어야 한다. $$K$$는 상수가 아니라 `balance`에 Laplacian 응답의 제곱을 곱한 값이다. 주파수가 높을수록 강하게 줄이는 형태이고, Hunt가 1973년에 제안한 constrained least squares 필터와 같다. `scipy.signal.wiener`는 이름이 같지만 PSF를 받지 않는다. 주변 창의 평균과 분산으로 잡음을 줄이는 함수이다.

## 정리

흐린 영상을 되돌리는 일은 주파수마다 나눗셈을 어디까지 할지 정하는 문제이다. Wiener filter는 $$\vert H\vert^2S_x$$와 $$S_n$$의 비로 이 정도를 정하고, 경사 하강법에서는 반복 횟수가 같은 역할을 한다. 복원의 한계는 대부분 PSF의 크기로 정해지고 잡음은 로그로만 영향을 준다.

Wiener filter는 영상의 모든 위치에 같은 필터를 적용한다. 에지와 평평한 곳을 구분하지 않으므로 잡음을 줄이는 만큼 에지도 흐려진다.

## 참고 문헌

- N. Wiener, Extrapolation, Interpolation, and Smoothing of Stationary Time Series, MIT Press, 1949
- B. R. Hunt, The Application of Constrained Least Squares Estimation to Image Restoration by Digital Computer, IEEE Transactions on Computers C-22(9), 805-812, 1973
- S. Nah, T. H. Kim, K. M. Lee, Deep Multi-scale Convolutional Neural Network for Dynamic Scene Deblurring, CVPR, 2017, [arXiv 1612.02177](https://arxiv.org/abs/1612.02177)
- J. Dong, S. Roth, B. Schiele, Deep Wiener Deconvolution: Wiener Meets Deep Learning for Image Deblurring, NeurIPS, 2020, [arXiv 2103.09962](https://arxiv.org/abs/2103.09962)
