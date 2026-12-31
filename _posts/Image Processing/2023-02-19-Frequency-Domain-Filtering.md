---
layout: post
title: "[영상처리] 주파수 영역 필터링"
date: 2023-02-19 16:12:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Frequency Analysis
  - Image Filtering
excerpt: "주파수 응답을 먼저 정하고 필터를 만드는 방법과 이때 생기는 ringing의 크기를 유도했다. 인쇄물을 스캔한 영상의 망점을 지우고, Real-ESRGAN의 sinc filter가 만드는 overshoot도 계산했다."
math: true
redirect_from:
  - /영상처리/2026/01/20/Frequency-Domain-Filtering/
---

## 소개

인쇄물은 밝고 어두운 정도를 점의 크기로 표현한다. 그래서 인쇄물을 스캔하면 점의 무늬인 망점이 영상에 남는다. 아래 그림의 왼쪽은 고양이 사진을 4.51픽셀 간격의 망점으로 바꾼 것이다. 1인치에 점이 133줄인 인쇄물을 600 dpi로 스캔하면 점의 간격이 이 값이 된다.

{% include plot.html src="freq-filter/halftone" w=736 h=215 mw=350 mh=400 alt="고양이 사진의 망점 영상, 격자 모양으로 밝은 점이 있는 스펙트럼, Gaussian filter로 망점을 지운 결과와 이 글에서 설계한 필터로 지운 결과" text="망점 영상과 스펙트럼, 두 필터의 결과. Gaussian filter의 결과에는 망점이 조금 남아 있고 털의 무늬가 흐리다." %}

스펙트럼에서 격자 모양으로 놓인 밝은 점이 망점의 주파수이다. 이 부분을 0으로 만들면 망점이 없어진다. 문제는 어떤 모양으로 지울 것인가이다. Gaussian filter의 결과는 원본과 비교한 PSNR이 30.5 dB이고, 이 글에서 정한 필터는 32.2 dB이다. 확인한 내용은 다음과 같다.

1. 기준보다 높은 주파수를 모두 0으로 만들면 에지 주변에 물결이 생긴다. 원래 값을 벗어나는 크기는 직선 에지에서 8.9%, 선에서 최대 17.9%, 작은 원에서 최대 40.3%이다.
2. kernel에 음수가 없는 필터는 $$1-H(2u)\le4(1-H(u))$$를 만족한다. 어떤 주파수를 10%만 줄이면 그 두 배인 주파수는 최대 40%까지만 줄일 수 있다.
3. 이상적 필터를 작은 kernel로 자르면 overshoot가 없어지기도 하고 더 커지기도 한다. Real-ESRGAN이 열화를 만들 때 쓰는 sinc filter에서는 0%에서 26%까지 나왔다.
4. 망점을 지울 때는 약간의 ringing을 허용하더라도 통과 대역이 평평한 필터가 더 정확했다.

## 주파수 응답

[합성곱 정리](/영상처리/2023/02/18/Convolution-Theorem/)에 따르면 필터는 주파수마다 $$H(u,v)$$를 곱하는 계산이다. 이 글에서는 순서를 바꾸어 $$H$$를 먼저 정한다. 방향에 따라 달라지지 않게 하려면 $$H$$를 $$\rho=\sqrt{u^2+v^2}$$의 함수로 놓는다. $$H$$가 실수이고 원점에 대칭이면 kernel도 실수이고 대칭이어서 에지의 위치가 옮겨지지 않는다.

| 필터 | 주파수 응답 | 용도 |
|---|---|---|
| Low-pass | 낮은 주파수만 통과 | 잡음 제거, 축소 전 처리 |
| High-pass | 1에서 low-pass를 뺌 | 에지, 선명화 |
| Band-pass | 두 low-pass의 차이 | 일정한 크기의 무늬 |
| Notch | 한 주파수의 주변만 제거 | 주기적인 잡음 |

분산이 $$\sigma^2$$인 백색 잡음은 모든 주파수에서 크기가 같으므로 필터를 지나면 분산이 $$\iint H^2\,du\,dv$$배가 된다. $$\rho\le c$$만 통과시키면 $$\pi c^2$$배이다. $$c=0.15$$이면 0.071배이고 표준편차로는 0.27배이다.

## 이상적 Low-pass Filter

$$\rho\le c$$에서 1이고 나머지에서 0인 필터를 이상적 low-pass filter라고 한다. kernel은 $$H$$의 역변환이다. 극좌표로 쓰고 각도부터 적분하면 Bessel 함수 $$J_0$$이 나온다.

$$\begin{aligned}h(r)&=\int_0^c\!\int_0^{2\pi}e^{i2\pi\rho r\cos\theta}\,\rho\,d\theta\,d\rho\\[4pt]&=2\pi\int_0^cJ_0(2\pi\rho r)\,\rho\,d\rho=\frac{c\,J_1(2\pi cr)}{r}\end{aligned}$$

마지막 적분에는 $$\frac{d}{dz}[zJ_1(z)]=zJ_0(z)$$를 사용했다. 가운데 값은 $$\pi c^2$$이고 $$r=0.61/c$$에서 처음 0이 된 뒤 음수와 양수가 번갈아 나온다. 크기는 $$r^{-3/2}$$으로 천천히 감소한다.

{% include plot.html src="freq-filter/kernel" w=736 h=300 mw=350 mh=560 alt="이상적 필터, 2차 Butterworth filter, Gaussian filter의 주파수 응답과 kernel. 이상적 필터의 kernel은 멀리까지 물결이 이어진다" text="\(c=0.1\)인 필터의 주파수 응답과 kernel. Butterworth와 Gaussian은 \(\rho=c\)에서 1/2이 되도록 맞추었다." %}

kernel에 음수가 있으면 출력이 입력의 범위를 벗어난다. 벗어나는 크기는 물체의 모양에 따라 다르다. 값이 1이고 반지름이 $$a$$인 원의 중심에서는 원 안의 kernel을 모두 더한 값이 나온다. $$J_0$$의 미분은 $$-J_1$$이다.

$$\begin{aligned}\int_0^ah(r)\,2\pi r\,dr&=2\pi c\int_0^aJ_1(2\pi cr)\,dr\\[4pt]&=1-J_0(2\pi ca)\end{aligned}$$

$$J_0$$의 최솟값은 $$-0.403$$이다. $$a=0.61/c$$인 원에서는 중심값이 1.403이 되어 40.3% 벗어난다.

직선 에지나 곧은 선은 한 방향으로만 변하므로 1차원 문제가 된다. [2차원 푸리에 변환](/영상처리/2023/02/15/2D-Fourier-Transform/)에서 본 것처럼 스펙트럼이 원점을 지나는 직선 위에만 있고, 이 직선 위에서 필터는 $$\vert u\vert\le c$$만 통과시키는 1차원 필터이다. 직선 에지에서는 [푸리에 급수](/영상처리/2023/01/12/Fourier-Series/)에서 구한 Gibbs 현상과 같이 8.9% 벗어난다. 위치는 에지에서 $$1/(2c)$$ 떨어진 곳이다. 폭이 $$w$$인 선의 가운데 값은 두 에지의 응답을 더해 $$\frac2\pi\mathrm{Si}(\pi cw)$$이고, $$w=1/c$$에서 최댓값 1.179가 된다. $$\mathrm{Si}$$는 $$\sin t/t$$를 0부터 적분한 함수이다.

{% include plot.html src="freq-filter/shapes" w=736 h=255 mw=350 mh=640 alt="이상적 필터를 적용한 직선 에지, 선, 원의 단면. 최댓값이 각각 1.089, 1.179, 1.403이다" text="\(c=0.05\)인 이상적 필터를 적용한 단면. 점선이 원래 값이다." %}

같은 필터인데 원에서 벗어나는 크기가 직선 에지의 4.5배이다.

## 음수가 없는 Kernel의 한계

kernel의 합이 1이고 음수가 없으면 출력은 입력의 가중 평균이다. 입력의 최솟값과 최댓값 사이를 벗어나지 않으므로 ringing이 생기지 않는다. 음수가 있으면 반대이다. 0과 1로 이루어진 영상에서 kernel이 양수인 곳에 1, 음수인 곳에 0을 놓으면 음수를 모두 더한 크기만큼 1을 넘는다.

음수가 없는 필터로 어떤 $$H$$를 만들 수 있는지 계산한다. 대칭인 kernel $$h[n]\ge0$$의 합이 1이면 다음과 같다.

$$1-H(u)=\sum_nh[n]\left(1-\cos2\pi un\right)$$

$$1+\cos\theta\le2$$이므로 $$1-\cos2\theta$$는 $$1-\cos\theta$$의 4배를 넘지 않는다.

$$\begin{aligned}1-\cos2\theta&=2(1-\cos\theta)(1+\cos\theta)\\[2pt]&\le4(1-\cos\theta)\end{aligned}$$

$$\theta=2\pi un$$을 넣고 $$h[n]$$을 곱해 더하면 부등식이 나온다. 2차원에서도 $$un$$을 $$um+vn$$으로 바꾸면 같다.

$$1-H(2u)\le4\left(1-H(u)\right)$$

$$H(u)=0.9$$이면 $$H(2u)\ge0.6$$이다. Gaussian은 $$H(2u)=H(u)^4$$이므로 0.656이고 한계에 가깝다. 낮은 주파수를 유지하면서 높은 주파수를 급하게 줄이려면 kernel에 음수가 있어야 한다.

통과 대역이 평평한 필터에서는 더 간단하게 알 수 있다. $$u=0$$에서 두 번 미분한다.

$$H''(0)=-4\pi^2\sum_nn^2h[n]$$

평평하면 왼쪽이 0이다. $$n^2$$은 음수가 아니므로 $$h[n]$$에 음수가 있어야 합이 0이 된다. 세부를 그대로 두면서 ringing이 전혀 없는 선형 필터는 만들 수 없다.

## Butterworth Filter

이상적 필터와 Gaussian 사이의 필터가 필요할 때 Butterworth filter를 사용한다.

$$H(\rho)=\frac1{1+(\rho/c)^{2n}}$$

$$\rho=c$$에서 항상 1/2이고, 차수 $$n$$이 클수록 이상적 필터에 가까워진다. 응답과 overshoot를 계산했다. 원의 값은 반지름을 바꾸면서 구한 최댓값이다.

| 필터 | $$H(c/2)$$ | $$H(2c)$$ | 직선 에지 | 원 |
|---|---|---|---|---|
| Gaussian | 0.841 | 0.063 | 0% | 0% |
| $$n=1$$ | 0.800 | 0.200 | 0% | 0% |
| $$n=2$$ | 0.941 | 0.059 | 3.4% | 12.6% |
| $$n=4$$ | 0.996 | 0.004 | 6.8% | 28.5% |
| $$n=8$$ | 1.000 | 0.000 | 8.3% | 36.7% |
| 이상적 | 1 | 0 | 8.9% | 40.3% |

$$n=1$$은 $$H''(0)$$이 0이 아니고 kernel에 음수가 없다. $$n\ge2$$이면 $$H''(0)=0$$이므로 반드시 ringing이 있다. $$n=2$$와 Gaussian은 $$2c$$를 줄이는 정도가 비슷하지만 $$c/2$$는 $$n=2$$가 더 잘 유지한다. 그 대신 직선 에지에서 3.4% 벗어난다.

{% include plot.html src="freq-filter/ringing" w=736 h=215 mw=350 mh=400 alt="나무 사진과 이상적 필터, 2차 Butterworth filter, Gaussian filter를 적용한 결과. 이상적 필터의 결과에서 눈 언덕과 하늘에 물결이 보인다" text="나무 사진에 \(c=0.08\)인 필터를 적용한 결과. 이상적 필터에서는 나무 주변의 하늘과 눈에 물결이 보인다." %}

## 선명화

1에서 low-pass 응답 $$G$$를 뺀 것이 high-pass이고, 이것을 $$\alpha$$배해서 원본에 더하는 방법이 unsharp masking이다.

$$H(\rho)=1+\alpha\left(1-G(\rho)\right)$$

높은 주파수를 $$1+\alpha$$배로 키우므로 이 주파수에 있는 잡음의 분산도 $$(1+\alpha)^2$$배가 된다. $$G$$가 Gaussian이면 에지 바로 옆에서 흐려진 값은 두 값의 중간이다. 높이가 1인 에지의 밝은 쪽은 $$1+\alpha(1-1/2)=1+\alpha/2$$가 된다. 선명해 보이는 정도와 overshoot가 같은 $$\alpha$$로 정해진다.

Real-ESRGAN은 정답 영상을 선명화해서 학습하는 모델도 공개했다. 코드의 기본값은 $$\alpha=0.5$$이고, 차이가 큰 곳만 mask로 골라 부드럽게 섞는다. 이 함수를 0.3에서 0.6으로 바뀌는 에지에 적용하면 양쪽으로 17.6%씩 벗어난다. mask가 없으면 25%이다.

## Notch Filter

한 주파수 $$\mathbf w_0=(u_0,v_0)$$의 줄무늬를 지우려면 $$\mathbf w_0$$과 $$-\mathbf w_0$$의 주변만 줄인다.

$$H(\mathbf w)=\prod_{\pm}\left(1-e^{-\vert\mathbf w\mp\mathbf w_0\vert^2/(2b^2)}\right)$$

빼는 부분의 kernel은 표준편차가 $$1/(2\pi b)$$픽셀인 Gaussian에 줄무늬를 곱한 것이다. 즉 notch filter는 이 크기의 window 안에서 줄무늬의 진폭과 위상을 구해 빼는 계산이다. $$b$$가 작으면 넓은 영역에서 평균하므로 사진의 다른 성분을 적게 건드린다. 줄무늬가 일부 영역에만 있으면 window가 그 영역보다 작아야 한다.

512×512 나무 사진에 주파수가 $$(0.13,0.05)$$이고 진폭이 20인 줄무늬를 표준편차가 60픽셀인 Gaussian 모양으로 더했다. 줄무늬가 있는 사진은 38.8 dB이다.

| $$b$$ | 0.002 | 0.004 | 0.008 | 0.016 | 0.03 |
|---|---|---|---|---|---|
| window (픽셀) | 80 | 40 | 20 | 10 | 5 |
| PSNR (dB) | 44.1 | 51.5 | 58.0 | 53.0 | 46.6 |

window가 줄무늬가 있는 범위의 3분의 1인 $$b=0.008$$에서 가장 정확했다. $$b$$를 더 키우면 사진의 성분이 함께 지워지고, 줄이면 줄무늬의 크기가 변하는 것을 따라가지 못한다.

## 망점 제거

망점은 밝기 $$I(\mathbf x)$$를 격자로 반복되는 문턱값과 비교해 만든다. $$I$$가 문턱값보다 크면 종이, 작으면 잉크이다. 문턱값이 0과 1 사이에 고르게 분포한다고 놓는다. $$I$$가 일정하면 망점 영상도 같은 격자로 반복되므로 푸리에 급수로 쓸 수 있고, 평균은 문턱값이 $$I$$보다 작은 비율이므로 $$I$$ 자신이다. $$I$$가 점의 간격보다 천천히 변하면 각 위치에서 이 식이 성립한다.

$$b(\mathbf x)\approx I(\mathbf x)+\sum_{m\ne0}c_m\!\left(I(\mathbf x)\right)e^{i2\pi\mathbf f_m\cdot\mathbf x}$$

첫 항은 원래 사진이고 나머지는 격자의 주파수 $$\mathbf f_m$$으로 옮겨진 성분이다. 간격이 4.51픽셀이고 45도 기울어진 격자의 첫 주파수는 $$(\pm0.157,\pm0.157)$$이며 원점에서 0.222 떨어져 있다. 첫 그림의 스펙트럼에서 가운데에 가장 가까운 네 점이다.

옮겨진 성분도 사진처럼 넓게 퍼져 있으므로 두 성분이 만나는 0.111 근처까지 유지하고 0.222에서는 충분히 줄이는 필터가 필요하다. PSNR이 가장 높은 Gaussian($$\sigma=1.9$$)은 0.222의 응답이 0.03이고 0.111의 응답은 0.42이다. 앞의 부등식에 따르면 음수가 없는 필터는 0.222를 0.03으로 줄일 때 0.111의 응답이 0.76을 넘을 수 없다. $$c=0.15$$인 6차 Butterworth는 0.111에서 0.97, 0.222에서 0.009이다.

두 사진을 망점으로 바꾸고 필터마다 PSNR이 가장 높은 $$c$$나 $$\sigma$$를 골랐다. 표의 단위는 dB이다.

| 필터 | 고양이 | 나무 |
|---|---|---|
| 망점 그대로 | 9.6 | 8.9 |
| Median (9×9) | 15.2 | 13.9 |
| Gaussian | 30.5 | 30.2 |
| Butterworth ($$n=2$$) | 30.4 | 30.0 |
| Butterworth ($$n=6$$) | 32.2 | 30.8 |
| 이상적 | 31.8 | 30.7 |

이상적 필터도 Gaussian보다 높다. 이 문제에서는 ringing으로 생기는 오차보다 통과 대역을 줄여서 생기는 오차가 크다. 6차 Butterworth는 이상적 필터보다 ringing이 작고 Gaussian보다 통과 대역이 평평하다. median filter는 점이 9×9 안에 여러 개 있으면 종이와 잉크 중 많은 쪽을 고르기 때문에 중간 밝기를 만들지 못한다.

## 작은 Kernel로 자르기

추론 엔진에서 사용하려면 필터를 $$K\times K$$ kernel로 잘라야 한다. 이상적 필터의 kernel을 반지름 $$R$$에서 자르면 남은 값의 합은 앞에서 구한 $$1-J_0(2\pi cR)$$이다. 첫 음수 고리의 바로 앞에서 자르면 합이 1.40이고, 음수 고리가 끝난 곳에서 자르면 0.70이다. 합으로 나누어 1로 맞추면 앞의 경우에는 음수가 없어서 ringing이 생기지 않고, 뒤의 경우에는 값이 1.43배로 커져 ringing도 커진다.

Real-ESRGAN은 학습용 저해상도 영상을 만들 때 이 kernel을 쓴다. 선명화나 압축에서 생기는 ringing과 overshoot를 흉내 내기 위한 것이다. 코드의 식은 $$\omega_c=2\pi c$$로 쓴 위의 $$h(r)$$과 같고, 크기는 7에서 21 사이의 홀수, $$c$$는 0.1(크기가 13보다 작으면 0.167)에서 0.5 사이에서 무작위로 고른다. 모든 조합의 overshoot를 계산했다.

{% include plot.html src="freq-filter/trunc" w=736 h=300 mw=350 mh=300 alt="kernel 크기와 c에 따른 직선 에지의 overshoot. 0%에서 26%까지 띠 모양으로 반복된다. 크기가 작을수록 띠의 위치가 오른쪽으로 옮겨진다" text="이상적 필터를 \(K\times K\)로 잘랐을 때 직선 에지의 overshoot. 색이 진할수록 크다." %}

overshoot는 $$cK$$에 따라 커졌다 작아지기를 반복한다. 코드와 같은 분포로 20,000개를 뽑으면 중앙값은 8.1%이고 90%가 1.1%에서 21.8% 사이이다. 45%는 자르지 않은 이상적 필터의 8.9%보다 크다.

자르는 대신 가장자리에서 0이 되는 Hann window를 곱하면 이런 변화가 줄어든다. $$c=0.15$$일 때의 overshoot이다.

| $$K$$ | 9 | 13 | 17 | 21 |
|---|---|---|---|---|
| 자르기 | 3.7% | 22.7% | 5.8% | 5.4% |
| Hann window | 0.0% | 1.7% | 5.5% | 7.4% |

공간에서 window를 곱하면 주파수에서는 $$H$$가 window의 변환과 합성곱된다. Hann window의 변환은 폭이 $$\pm2/K$$이므로 $$H$$의 경계도 그만큼 완만해진다. $$K=21$$, $$c=0.15$$인 kernel로 망점을 지우면 고양이 사진은 32.1 dB, 나무 사진은 30.9 dB로 6차 Butterworth와 0.1 dB 차이이다.

## 구현

주파수 응답을 함수로 받아 적용하는 코드이다. 물체의 모양에 따른 최댓값을 계산식과 비교한다.

```python
import cv2
import numpy as np
from scipy.special import j0, j1, sici

def freq_filter(x, response, pad=48):
    p = np.pad(x, pad, mode="reflect")
    v = np.fft.fftfreq(p.shape[0])[:, None]
    u = np.fft.fftfreq(p.shape[1])[None]
    y = np.fft.ifft2(np.fft.fft2(p) * response(np.hypot(u, v))).real
    return y[pad:-pad, pad:-pad]

def ideal(c):
    return lambda rho: (rho <= c).astype(float)

def butterworth(c, n):
    return lambda rho: 1 / (1 + (rho / c) ** (2 * n))

def gaussian(sigma):
    return lambda rho: np.exp(-2 * (np.pi * sigma * rho) ** 2)

c = 0.03
yy, xx = np.mgrid[-512:512, -512:512]
line = np.clip(0.5 / c - np.abs(xx) + 0.5, 0, 1)
disk = np.clip(0.61 / c - np.hypot(xx, yy) + 0.5, 0, 1)
print(f"line {freq_filter(line, ideal(c))[512, 512]:.4f}",
      f"theory {2 / np.pi * sici(np.pi)[0]:.4f}")
print(f"disk {freq_filter(disk, ideal(c))[512, 512]:.4f}",
      f"theory {1 - j0(2 * np.pi * 0.61):.4f}")
for n in (1, 2, 4):
    print(f"disk, butterworth n={n}:",
          f"{freq_filter(disk, butterworth(c, n)).max():.3f}")
```

```
line 1.1789 theory 1.1790
disk 1.4021 theory 1.4028
disk, butterworth n=1: 0.942
disk, butterworth n=2: 1.126
disk, butterworth n=4: 1.283
```

다음은 망점을 만들고 지우는 코드이다. 진폭이 $$1/\rho$$로 감소하는 난수 영상을 사진 대신 사용했다.

```python
def halftone(x, period, degree=45, scale=8):
    """x: 0~1, period: 점의 간격(픽셀)"""
    h, w = x.shape
    big = cv2.resize(x, (w * scale, h * scale),
                     interpolation=cv2.INTER_CUBIC)
    yy, xx = np.mgrid[:h * scale, :w * scale] / scale
    t = np.deg2rad(degree)
    a = (xx * np.cos(t) + yy * np.sin(t)) / period
    b = (yy * np.cos(t) - xx * np.sin(t)) / period
    spot = np.cos(2 * np.pi * a) + np.cos(2 * np.pi * b)
    # 순위로 바꾸어 문턱값을 0과 1 사이에 고르게 분포시킨다
    rank = np.sort(spot.ravel()[::97])
    level = np.interp(spot, rank, np.linspace(1, 0, rank.size))
    dots = (big > level).astype(float)
    return cv2.resize(dots, (w, h), interpolation=cv2.INTER_AREA)

def psnr(a, b):
    return -10 * np.log10(np.mean((a - b) ** 2))

rng = np.random.default_rng(0)
rho = np.hypot(np.fft.fftfreq(512)[:, None], np.fft.fftfreq(512)[None])
rho[0, 0] = np.inf
img = np.fft.ifft2(np.fft.fft2(rng.normal(size=(512, 512))) / rho).real
img = np.clip(0.5 + 0.2 * img / img.std(), 0, 1)
flat = halftone(np.full((160, 160), 0.3), 4.51)
print(f"mean of flat 0.3: {flat.mean():.3f}")

dots = halftone(img, 4.51)
print(f"halftone {psnr(dots, img):.1f} dB")
for name, make, values in (
    ("gaussian", gaussian, np.arange(1.0, 3.0, 0.1)),
    ("butterworth", lambda c: butterworth(c, 6), np.arange(0.08, 0.2, 0.01)),
):
    best = max((psnr(freq_filter(dots, make(p)), img), p) for p in values)
    print(f"{name:12s} {best[0]:.1f} dB at {best[1]:.2f}")
```

```
mean of flat 0.3: 0.300
halftone 8.6 dB
gaussian     19.3 dB at 1.60
butterworth  19.8 dB at 0.17
```

마지막은 이상적 필터를 작은 kernel로 만드는 함수이다. `window=False`이면 Real-ESRGAN의 kernel과 같다.

```python
def sinc_kernel(c, size, window=True):
    half = (size - 1) / 2
    y, x = np.mgrid[:size, :size] - half
    r = np.hypot(x, y)
    r[r == 0] = 1e-9
    k = c * j1(2 * np.pi * c * r) / r
    if window:
        k *= 0.5 + 0.5 * np.cos(np.pi * np.minimum(r / (half + 1), 1))
    return k / k.sum()

def edge_overshoot(kernel):
    return max(np.cumsum(kernel.sum(axis=0)).max() - 1, 0)

print("size    crop  window")
for size in (7, 9, 13, 17, 21):
    a = edge_overshoot(sinc_kernel(0.15, size, window=False))
    b = edge_overshoot(sinc_kernel(0.15, size))
    print(f"{size:4d}  {a:6.1%}  {b:6.1%}")

small = cv2.filter2D(dots, -1, sinc_kernel(0.15, 21))
print(f"21x21 kernel {psnr(small, img):.1f} dB")
```

```
size    crop  window
   7    0.0%    0.0%
   9    3.7%    0.0%
  13   22.7%    1.7%
  17    5.8%    5.5%
  21    5.4%    7.4%
21x21 kernel 19.7 dB
```

## 모델을 만들 때 주의할 점

초해상도 학습에 sinc filter를 쓸 때는 kernel의 크기와 $$c$$를 따로 뽑으면 overshoot의 분포를 예상하기 어렵다. 위의 분포에는 26% 벗어나는 kernel과 거의 흐려지기만 하는 kernel이 섞여 있다. 원하는 범위가 있으면 `edge_overshoot`로 계산해 고르거나 window를 곱한다. window를 곱하면 같은 범위에서 최댓값이 10.4%로 줄어든다.

인쇄물이나 스캔 문서를 다루는 모델은 크기를 줄이기 전에 망점을 지워야 한다. 망점으로 바꾼 고양이 사진을 `INTER_LINEAR`로 1/6로 줄이면 격자의 주파수 0.157이 0.059로 접혀 가로와 세로로 17픽셀마다 반복되는 모아레가 된다. 같은 크기로 줄인 원본과 비교하면 11.5 dB이다. `INTER_AREA`는 39.8 dB이고, 필터를 적용한 뒤 줄이면 42.9 dB이다. 인쇄의 선 수와 스캔 해상도를 알면 격자의 주파수는 lpi/dpi이다. 위의 실험에서 가장 좋았던 $$c$$는 이 값의 0.68배였다.

모델이 어떤 주파수를 사용하는지 알아보려고 입력에 low-pass filter를 적용하는 실험이 있다. Yin 등의 2019년 논문은 정사각형 안의 주파수만 남기는 이상적 필터를 사용했다. 이상적 필터는 높은 주파수를 없애는 동시에 에지 주변에 물결을 만든다. 정확도가 낮아졌을 때 두 원인을 구분하려면 $$c$$가 같은 Gaussian이나 2차 Butterworth의 결과와 비교하는 것이 좋다.

입자나 핀홀처럼 작고 둥근 결함의 밝기를 필터의 결과에서 재면 크기에 따라 값이 달라진다. 이상적 필터에서 중심값은 $$1-J_0(2\pi ca)$$이므로 $$a=0.61/c$$에서는 실제의 1.40배이고, 반지름이 작아지면 $$(\pi ca)^2$$배로 줄어든다. 결함의 크기를 함께 구해 보정하거나 음수가 없는 필터를 사용해야 한다.

## 정리

필터를 주파수 응답으로 정하면 어떤 성분을 남길지 직접 고를 수 있다. 통과 대역이 평평하고 차단이 급할수록 kernel에 음수가 많아지고, 직선 에지에서 8.9%, 작은 원에서 40.3%까지 원래 값을 벗어난다. 음수가 없는 필터는 ringing이 없지만 $$1-H(2u)\le4(1-H(u))$$를 벗어날 수 없다. 어느 쪽이 좋은지는 없애려는 성분이 얼마나 가까운 주파수에 있는지로 정해진다.

지금까지는 영상 전체를 하나의 신호로 변환했다. JPEG는 영상을 8×8 블록으로 나누고 블록마다 주파수로 바꾼다. 다음 글에서는 여기에 쓰이는 DCT를 유도하고 JPEG 압축의 오차를 계산한다.

## 참고 문헌

- S. Butterworth, On the Theory of Filter Amplifiers, Experimental Wireless and the Wireless Engineer 7, 536-541, 1930
- D. Kermisch, P. G. Roetling, Fourier Spectrum of Halftone Images, Journal of the Optical Society of America 65(6), 716-723, 1975
- X. Wang, L. Xie, C. Dong, Y. Shan, [Real-ESRGAN: Training Real-World Blind Super-Resolution with Pure Synthetic Data](https://arxiv.org/abs/2107.10833), ICCV Workshops 2021. [공식 코드](https://github.com/xinntao/Real-ESRGAN)
- D. Yin, R. G. Lopes, J. Shlens, E. D. Cubuk, J. Gilmer, [A Fourier Perspective on Model Robustness in Computer Vision](https://arxiv.org/abs/1906.08988), NeurIPS 2019
