---
layout: post
title: "[영상처리] Recursive Gaussian Filter"
date: 2023-08-09 22:24:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Filtering
  - Gaussian Filter
  - Recursive Filter
  - IIR Filter
excerpt: "σ와 관계없이 계산량이 일정한 재귀 Gaussian filter를 유도했다. Gaussian을 감쇠하는 지수의 합으로 근사하고, 영상 끝의 시작값과 float32에서 계산이 틀어지는 조건을 구해 OpenCV의 결과와 비교했다."
math: true
---

## 소개

$$\sigma$$가 60인 Gaussian filter를 kernel로 계산하면 한 방향에 수백 개의 화소를 더해야 한다. 앞에서 계산한 결과를 다시 사용하는 재귀 필터는 $$\sigma$$와 관계없이 화소마다 곱셈 몇 번으로 끝난다. 아래는 $$\sigma=60$$인 결과이고, 뒤의 두 장은 같은 재귀식을 `float32`로 계산하는 순서만 바꾼 것이다.

{% include plot.html src="recursive/hook" w=736 h=215 mw=350 mh=400 alt="고양이 사진과 σ가 60인 Gaussian filter의 결과 세 장. 나누어 계산한 재귀 필터는 kernel로 계산한 결과와 같아 보이고, 합쳐서 계산한 재귀 필터는 훨씬 밝고 가로줄이 보인다" text="σ가 60인 결과. 나누어 계산한 재귀 필터는 kernel로 계산한 결과와 PSNR이 92.6dB이고, 합쳐서 계산하면 12.7dB이다." %}

이 글에서는 재귀식을 유도하고 합쳐서 계산하면 틀리는 이유를 확인한다. 정리하면 다음과 같다.

1. Gaussian은 감쇠하는 지수 함수 두 쌍의 합으로 0.06% 안의 오차로 근사된다. 한 쌍을 더하면 오차가 약 1/80로 줄어든다.
2. 같은 필터를 4차 재귀식 하나로 합치면 분모가 $$25/\sigma^4$$으로 작아져서, `float32`에서는 $$\sigma$$가 50 정도일 때부터 밝기가 달라진다.
3. 2048×2048 영상에서 재귀 필터는 $$\sigma$$와 관계없이 40~50ms이고, OpenCV의 `GaussianBlur`는 $$\sigma=100$$에서 1.4초였다.

## 지수 함수는 두 번의 재귀로 계산된다

[B-spline 보간](/영상처리/2023/07/03/B-Spline-Interpolation/)의 계수를 구하는 필터는 $$p^{\vert n\vert}$$ 모양이었다. 이 모양의 kernel과 합성곱을 하는 식을 가운데에서 둘로 나눈다.

$$\begin{aligned}y[n]&=\sum_m p^{\vert n-m\vert}x[m]\\[4pt]&=\sum_{m\le n}p^{n-m}x[m]+\sum_{m\ge n}p^{m-n}x[m]-x[n]\end{aligned}$$

첫째 합은 앞의 화소에서 구한 합에 $$p$$를 곱하고 $$x[n]$$을 더한 값이고, 둘째 합은 뒤에서부터 같은 방법으로 구한 값이다.

$$\begin{gathered}s[n]=x[n]+p\,s[n-1]\\[4pt]t[n]=x[n]+p\,t[n+1]\\[4pt]y[n]=s[n]+t[n]-x[n]\end{gathered}$$

$$p$$가 1에 가까울수록 멀리 있는 화소까지 더하지만 계산량은 같다. $$p=0.5$$이든 $$0.99$$이든 화소마다 두 번 곱한다.

## 지수의 합으로 만든 Gaussian

$$p^{\vert n\vert}$$은 가운데가 꺾인 모양이라 Gaussian과 다르다. $$p$$를 복소수로 바꾸면 감쇠하면서 진동하는 함수가 되고, 이런 함수를 여러 개 더해 모양을 맞출 수 있다.

$$\begin{gathered}e^{-n^2/(2\sigma^2)}\approx\mathrm{Re}\sum_k c_k\,p_k^{\vert n\vert}\\[4pt]p_k=e^{-(b_k+i\omega_k)/\sigma},\quad c_k=\alpha_k+i\beta_k\end{gathered}$$

항 하나는 $$r=\vert n\vert/\sigma$$로 쓰면 $$e^{-b_kr}(\alpha_k\cos\omega_kr+\beta_k\sin\omega_kr)$$이다. $$r$$에 대한 식에는 $$\sigma$$가 없으므로 네 값은 한 번만 구해 두면 된다. $$e^{-r^2/2}$$에 최소제곱으로 맞춘 두 항의 값은 다음과 같다.

| $$k$$ | $$\alpha_k$$ | $$\beta_k$$ | $$b_k$$ | $$\omega_k$$ |
|---|---|---|---|---|
| 1 | 1.6805 | 3.7525 | 1.7854 | 0.6320 |
| 2 | -0.6811 | -0.2642 | 1.7251 | 1.9974 |

Deriche가 1993년에 발표한 값 (1.680, 3.735, 1.783, 0.6318), (-0.6803, -0.2598, 1.723, 1.997)과 거의 같다.

{% include plot.html src="recursive/fit" w=736 h=290 mw=350 mh=560 alt="Gaussian과 지수 한 쌍으로 근사한 kernel. 한 쌍이면 가운데가 조금 꺾여 있다. 오차의 크기를 로그 눈금으로 그린 그래프에서 한 쌍은 0.01, 두 쌍은 0.0001, 세 쌍은 0.000001 정도이다" text="지수 한 쌍으로 근사한 kernel과 항의 수에 따른 오차" %}

가장 큰 오차는 한 쌍일 때 0.039, 두 쌍일 때 0.0006, 세 쌍일 때 0.000008이다. $$\sigma=20$$으로 고양이 사진에 적용하고 kernel로 계산한 결과와 비교하면 PSNR이 각각 53dB, 90dB, 127dB이다. 두 쌍이면 가장 다른 화소도 0.03단계 차이라서 8비트 영상에서는 구분되지 않는다.

켤레 복소수까지 세면 한 방향의 재귀식에 극이 네 개이므로 4차 재귀 필터라고 부른다.

## 합과 영상의 끝

화소 위치에서만 더하므로 kernel의 합이 1이 되도록 나눈다. 등비급수의 합은 식으로 구할 수 있다.

$$\sum_n p^{\vert n\vert}=\frac{1+p}{1-p}$$

영상 밖에는 끝의 값이 계속된다고 본다. 첫 화소 앞에서 $$x[0]$$이 끝없이 이어졌다면 $$s$$는 이미 일정한 값이 되어 있다. $$s=x[0]+p\,s$$를 풀면 시작값이 나오고, 뒤에서 오는 $$t$$도 같다.

$$s[-1]=\frac{x[0]}{1-p},\qquad t[N]=\frac{x[N-1]}{1-p}$$

$$s$$를 구한 결과에 $$t$$의 재귀를 이어서 적용하는 방식도 있다. Young과 van Vliet의 1995년 방법이 여기에 해당하고 곱셈이 더 적다. 이 방식에서는 뒤쪽 재귀의 시작값이 영상이 끝난 뒤의 $$s$$에 따라 정해지므로 위처럼 간단하지 않다. Triggs와 Sdika가 2006년에 이 시작값을 구하는 $$3\times3$$ 행렬을 유도했다.

## 합쳐서 계산하면 틀리는 이유

켤레 쌍 두 개의 분모를 곱하면 실수만 쓰는 4차 재귀식 하나가 된다. 복소수를 쓰지 않아 간단해 보이지만 정밀도가 문제이다.

$$\begin{gathered}s[n]=\sum_{j=0}^{3}f_j\,x[n-j]-\sum_{j=1}^{4}a_j\,s[n-j]\\[4pt]1+\sum_{j=1}^{4}a_jz^{-j}=\prod_{k}(1-p_kz^{-1})(1-\bar p_kz^{-1})\end{gathered}$$

밝기가 일정한 영상에서 결과는 $$f_j$$의 합을 분모의 합 $$D=1+\sum a_j$$로 나눈 값의 배수이다. $$D$$는 둘째 식에 $$z=1$$을 넣은 값이다. $$\sigma$$가 크면 $$1-p_k\approx(b_k+i\omega_k)/\sigma$$이므로 $$D$$는 다음과 같다.

$$D\approx\frac{(b_1^2+\omega_1^2)(b_2^2+\omega_2^2)}{\sigma^4}=\frac{25}{\sigma^4}$$

$$\sigma=100$$이면 $$2.5\times10^{-7}$$이다. 이때 계수는 -3.93, 5.79, -3.79, 0.93이고, `float32`에서 4와 8 사이의 수는 $$2.4\times10^{-7}$$까지 반올림된다. 더해서 거의 0이 되는 계수들의 반올림 오차가 합과 같은 크기이다. 밝기가 100인 영상으로 확인한 결과는 다음과 같다.

| $$\sigma$$ | 10 | 20 | 50 | 100 |
|---|---|---|---|---|
| 합쳐서 계산 | 100.0 | 100.2 | 98.1 | 259.6 |
| 나누어 계산 | 100.0 | 100.0 | 100.0 | 100.0 |

$$\sigma=200$$에서는 극이 단위원 밖으로 나가 값이 발산했다. 극마다 나누어 계산하면 분모는 $$\vert1-p_k\vert\approx2/\sigma$$로 줄어들 뿐이라 $$\sigma=200$$에서도 상대 오차가 $$10^{-5}$$보다 작다. `float64`에서는 합쳐서 계산해도 문제가 없다.

극을 `float16`으로 저장하면 나누어 계산해도 부족하다. $$\sigma=100$$에서 극을 반올림하는 것만으로 밝기가 1.1%, 200에서 1.8% 달라졌다.

## 계산 시간

4차 재귀 필터를 C로 작성해 2048×2048 `float32` 영상에서 스레드 하나로 측정했다.

{% include plot.html src="recursive/speed" w=736 h=300 mw=350 mh=320 alt="σ에 따른 계산 시간. 재귀 필터는 40~50ms로 일정하고, Gaussian filter는 σ 2에서 10ms, 100에서 1376ms로 늘어난다. 평균 필터 세 번은 11~36ms이다" text="σ에 따른 계산 시간. 두 축 모두 로그 눈금이다." %}

$$\sigma$$가 7보다 작으면 `GaussianBlur`가 빠르고, 그보다 크면 재귀 필터가 빠르다. [평균 필터를 세 번](/영상처리/2023/05/10/Gaussian-Filter/) 적용하는 방법이 가장 빠르지만 근사의 정확도가 다르다. $$\sigma=50$$에서 `GaussianBlur`와 비교한 PSNR은 평균 필터 세 번이 52dB, 재귀 필터가 92dB였다. 배경의 밝기를 구하는 정도면 평균 필터로 충분하고, 결과의 차이를 다시 미분하거나 빼서 쓸 때는 재귀 필터가 낫다.

영상의 한 행이 차례로 들어오는 장치에서는 재귀 필터의 장점이 하나 더 있다. 지나간 화소를 저장하지 않고 항마다 상태 $$s$$ 하나만 기억하면 된다.

## 구현

행 단위의 계산을 NumPy로 묶어 세로 방향에 적용하고, 전치해서 한 번 더 적용한다.

```python
import cv2
import numpy as np

# 최소제곱으로 맞춘 a0, a1, b, w
FIT = np.array([[1.68046, 3.75254, 1.78536, 0.63196],
                [-0.68107, -0.26420, 1.72508, 1.99740]])


def poles(sigma):
    p = np.exp(-(FIT[:, 2] + 1j * FIT[:, 3]) / sigma)
    c = FIT[:, 0] + 1j * FIT[:, 1]
    return p, c / (c * (1 + p) / (1 - p)).real.sum()


def recursive_gaussian(x, sigma, dtype=np.complex64):
    """세로 방향으로 적용한다. 영상 밖에는 끝의 값이 계속된다."""
    y = np.zeros(x.shape, dtype)
    for p, c in zip(*poles(sigma)):
        p, c = dtype(p), dtype(c)
        s = x[0] / (1 - p)
        for n in range(len(x)):
            s = x[n] + p * s
            y[n] += c * s
        t = x[-1] / (1 - p)
        for n in range(len(x) - 1, -1, -1):
            y[n] += c * p * t          # 가운데 화소는 앞에서 이미 더했다
            t = x[n] + p * t
    return y.real


cat = cv2.imread("cat.webp", 0).astype(np.float32)
for sigma in (5, 20, 80):
    y = recursive_gaussian(recursive_gaussian(cat, sigma).T, sigma).T
    g = cv2.GaussianBlur(cat, (0, 0), sigma, borderType=cv2.BORDER_REPLICATE)
    print(sigma, np.abs(y - g).max().round(2))
```

```
5 0.02
20 0.03
80 0.02
```

출력은 `GaussianBlur`와 가장 많이 다른 화소의 차이이다. 영상의 끝까지 포함해 0.03단계 안에서 같다. 다음은 같은 필터를 4차 재귀식으로 합쳐 `float32`로 계산한 값과 비교한 것이다.

```python
from scipy.signal import lfilter

x = np.full(8000, 100, np.float32)
for sigma in (10, 20, 50, 100):
    p, c = poles(sigma)
    den = [np.array([1, -2 * q.real, abs(q) ** 2]) for q in p]
    num = [np.array([d.real, -(d * q.conj()).real]) for d, q in zip(c, p)]
    a = np.convolve(den[0], den[1])
    b = np.convolve(num[0], den[1]) + np.convolve(num[1], den[0])
    s = lfilter(b.astype(np.float32), a.astype(np.float32), x)
    merged = 2 * s - np.float32(c.real.sum()) * x    # 상수는 앞뒤가 같다
    split = recursive_gaussian(x[:, None], sigma)[:, 0]
    print(sigma, merged[4000].round(1), split[4000].round(1))
```

```
10 100.0 100.0
20 100.2 100.0
50 98.1 100.0
100 259.6 100.0
```

## 상태 공간 모델과 같은 식

긴 시계열을 다루는 신경망 가운데 Orvieto 등이 2023년에 발표한 LRU는 대각 복소수 행렬을 쓰는 선형 재귀 층이다. 채널마다 $$s[n]=p\,s[n-1]+(\text{input})$$을 계산하고 복소수 계수를 곱해 실수부를 취하므로, 앞에서 유도한 필터의 앞쪽 절반과 식이 같다. 다른 점은 $$p$$와 $$c$$를 학습한다는 것이다.

이 글에서 확인한 두 가지가 그대로 적용된다. 멀리 있는 입력까지 기억하려면 $$\vert p\vert$$가 1에 가까워야 하는데, 학습 중에 1을 넘으면 발산한다. LRU는 $$p=\exp(-e^{\nu}+ie^{\theta})$$로 써서 $$\vert p\vert$$가 항상 1보다 작게 만든다. Gaussian을 맞출 때 $$p=e^{-(b+i\omega)/\sigma}$$에서 $$b$$가 양수이면 되는 것과 같다. 그리고 행렬을 대각으로 나누어 두는 것은 계산을 줄일 뿐 아니라 1에 가까운 극을 다룰 때 오차를 줄이는 데도 도움이 될 것으로 보인다.

재귀식은 앞 화소의 결과가 있어야 다음 화소를 계산하므로, 병렬 연산에 맞춘 GPU나 NPU에서는 합성곱보다 느릴 수 있다. 이런 장치에서 큰 $$\sigma$$가 필요하면 영상을 줄여 작은 kernel을 적용하고 다시 늘리는 편이 간단하다.

## 정리

Gaussian filter는 복소수 지수 함수 두 쌍으로 충분히 정확하게 근사되고, 앞뒤로 한 번씩 재귀 계산을 하면 $$\sigma$$와 관계없이 같은 시간에 끝난다. $$\sigma$$가 클수록 극이 1에 가까워지므로 극마다 나누어 계산해야 한다.

## 참고 문헌

- R. Deriche, Recursively Implementing the Gaussian and its Derivatives, INRIA Research Report 1893, 1993
- I. T. Young, L. J. van Vliet, Recursive Implementation of the Gaussian Filter, Signal Processing 44(2), 139-151, 1995
- B. Triggs, M. Sdika, Boundary Conditions for Young-van Vliet Recursive Filtering, IEEE Transactions on Signal Processing 54(6), 2365-2367, 2006
- P. Getreuer, A Survey of Gaussian Convolution Algorithms, Image Processing On Line 3, 286-310, 2013
- A. Orvieto, S. L. Smith, A. Gu, A. Fernando, C. Gulcehre, R. Pascanu, S. De, Resurrecting Recurrent Neural Networks for Long Sequences, ICML, 2023
