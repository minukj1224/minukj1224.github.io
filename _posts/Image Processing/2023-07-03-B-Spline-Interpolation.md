---
layout: post
title: "[영상처리] B-spline 보간"
date: 2023-07-03 21:47:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Filtering
  - Interpolation
  - B-spline
  - Smoothing Spline
excerpt: "3차 B-spline으로 보간할 때 필요한 계수를 재귀 필터 두 번으로 구하는 식을 유도하고, 영상을 조각으로 나눌 때의 여백, 기울기의 정확도, smoothing spline, bilinear 네 번으로 계산하는 방법을 확인했다."
math: true
---

## 소개

B-spline으로 영상을 확대하는 코드를 직접 만들면 결과가 흐릿하게 나올 때가 있다. 화소의 값을 B-spline의 계수로 그대로 사용한 경우이다.

{% include plot.html src="bspline/hook" w=736 h=215 mw=350 mh=400 alt="나무의 윗부분을 12배로 확대한 네 장. 계수를 구하지 않은 B-spline은 bilinear보다도 흐리고, 계수를 구한 B-spline은 가지가 가장 뚜렷하다" text="1/8로 줄인 나무 사진을 12배로 확대한 결과" %}

[보간과 리사이즈](/영상처리/2023/06/21/Interpolation-and-Resizing/)에서는 계수를 구하는 식과 주파수 응답만 적었다. 이 글에서는 계수를 실제로 구하는 방법과 계수로 할 수 있는 다른 계산을 다룬다. 확인한 내용은 다음과 같다.

1. 계수를 구하지 않으면 모든 위치에서 $$\sigma=0.58$$인 Gaussian을 적용한 만큼 흐려진다.
2. 계수는 앞에서 뒤로, 뒤에서 앞으로 한 번씩 계산하는 재귀 필터로 구한다. 화소마다 이웃한 값을 한 번에 하나씩만 사용한다.
3. 영상을 조각으로 나누어 처리하면 조각마다 5픽셀 정도의 여백이 필요하다.
4. 같은 계수에서 기울기도 나온다. 주기가 10픽셀인 무늬에서 중앙 차분의 오차는 6.5%, spline은 0.09%이다.

## B-spline의 성질

0차 B-spline은 폭이 1인 사각형이고, 사각형과 합성곱을 한 번 할 때마다 차수가 하나씩 올라간다. 사각형을 네 번 쓴 3차 B-spline은 다음과 같다.

$$\beta(t)=\begin{cases}\dfrac23-t^2+\dfrac{\vert t\vert^3}2&(\vert t\vert\lt1)\\[8pt]\dfrac{(2-\vert t\vert)^3}6&(1\le\vert t\vert\lt2)\end{cases}$$

폭이 1인 사각형의 분산이 1/12이므로 $$\beta$$의 분산은 1/3이다. 그리고 $$\beta$$는 3차 다항식까지 정확히 나타낼 수 있어서, $$t$$가 어떤 값이든 다음 두 식이 성립한다.

$$\begin{aligned}\sum_n\beta(t-n)&=1\\[4pt]\sum_n(t-n)^2\beta(t-n)&=\frac13\end{aligned}$$

화소의 값 $$x[n]$$을 계수로 쓰면 결과는 이웃 화소를 $$\beta(t-n)$$으로 평균한 값이다. 둘째 식에 따라 이 평균의 폭은 위치와 관계없이 항상 $$\sqrt{1/3}=0.58$$이다. 그래서 격자 무늬는 생기지 않고 영상 전체가 고르게 흐려진다. 고양이 사진에서 $$\sigma=0.6$$인 Gaussian filter의 결과와 비교하면 PSNR이 77dB로 거의 같다.

{% include plot.html src="bspline/curve" w=736 h=320 mw=350 mh=350 alt="화소 12개의 값과 두 곡선. 화소의 값을 계수로 쓴 곡선은 점을 지나지 않고 높은 곳은 낮게, 낮은 곳은 높게 나온다. 계수를 구한 곡선은 모든 점을 지난다" text="화소의 값을 그대로 계수로 쓴 곡선과 계수를 구한 곡선" %}

화소의 값을 지나려면 정수 위치에서 $$\sum_k c[k]\,\beta(n-k)=x[n]$$이어야 한다. $$\beta(0)=2/3$$, $$\beta(\pm1)=1/6$$이므로 풀어야 할 식은 다음과 같다.

$$\frac{c[n-1]+4c[n]+c[n+1]}6=x[n]$$

## 재귀 필터로 계수 구하기

왼쪽의 계산을 두 단계로 나눈다. $$c$$에 $$c[n]-p\,c[n+1]$$을 적용하고 그 결과 $$d$$에 $$d[n]-p\,d[n-1]$$을 적용하면 다음과 같다.

$$(1+p^2)\,c[n]-p\,(c[n-1]+c[n+1])$$

두 계수의 비가 $$4:1$$이 되려면 $$p^2+4p+1=0$$이어야 한다. 절댓값이 1보다 작은 근을 쓴다.

$$p=\sqrt3-2\approx-0.268$$

그러면 위의 식은 원래 식의 왼쪽에 $$-6p$$를 곱한 값이다. 각 단계를 거꾸로 풀면 앞에서 뒤로 한 번, 뒤에서 앞으로 한 번 계산하는 두 식이 나온다.

$$\begin{aligned}y[n]&=x[n]+p\,y[n-1]\\[4pt]c[n]&=p\,c[n+1]-6p\,y[n]\end{aligned}$$

$$\vert p\vert\lt1$$이라서 앞에서 생긴 오차는 한 화소마다 0.268배로 줄어든다. 2차원에서는 행 방향으로 한 번, 열 방향으로 한 번 계산한다.

두 식을 합친 필터의 값은 $$\sqrt3\,p^{\vert n\vert}$$이다. 차례로 1.73, -0.46, 0.12, -0.03이고 부호가 번갈아 바뀐다. 흐려질 양을 미리 보정하는 sharpening이므로 잡음의 표준편차도 1.86배가 된다. 이어서 $$\beta$$로 평균하면 화소 위치에서는 다시 원래 값이 된다.

## 양 끝과 조각의 여백

첫 화소의 $$y[0]$$에는 앞의 값이 필요하다. 첫 화소를 기준으로 거울처럼 이어진다고 보면 $$y[0]=\sum_{k\ge0}p^k x[k]$$이고, 30개만 더해도 나머지는 $$10^{-17}$$보다 작다. 마지막 화소에서는 앞에서 온 값과 뒤에서 온 값이 같다는 조건으로 다음 값이 나온다.

$$c[N-1]=\sqrt3\,\bigl(y[N-1]+p\,y[N-2]\bigr)$$

계수 하나를 구하는 데 영상 전체의 값이 필요하므로, 큰 영상을 조각으로 나누어 처리하면 조각의 경계에서 계수가 달라진다. 영향은 $$\vert p\vert^m$$으로 줄어들기 때문에 여백 $$m$$픽셀을 함께 읽으면 된다.

{% include plot.html src="bspline/tile" w=736 h=280 mw=350 mh=520 alt="계수를 구하는 필터의 값은 가운데가 1.73이고 바로 옆이 -0.46이며 네 칸 떨어지면 거의 0이다. 조각의 여백이 0이면 계수의 최대 오차가 14.7단계, 3픽셀이면 0.26단계, 5픽셀이면 0.014단계이다" text="계수를 구하는 필터와, 고양이 사진에서 64×64 조각의 여백을 바꾸며 잰 계수의 최대 오차" %}

여백이 없으면 조각의 끝에서 최대 14.7단계까지 다르고, 5픽셀이면 0.014단계이다. 여기에 $$\beta$$가 읽는 2픽셀을 더한다. 5차 B-spline은 $$\vert p\vert=0.43$$이라 같은 정확도에 8픽셀이 필요하다.

## 계수로 기울기 계산하기

$$\beta$$의 미분은 정수 위치 $$\pm1$$에서 $$\mp1/2$$이고 0에서 0이다. 따라서 화소 위치의 기울기는 계수의 중앙 차분이다.

$$f'(n)=\frac{c[n+1]-c[n-1]}2$$

주파수가 $$u$$인 사인파에서 화소 값의 중앙 차분은 $$\sin2\pi u$$배이고, 계수의 중앙 차분은 여기에 $$3/(2+\cos2\pi u)$$를 곱한 값이다. 정확한 값은 $$2\pi u$$이다.

| 주기 (픽셀) | 중앙 차분의 오차 | spline의 오차 |
|---|---|---|
| 20 | -1.6% | -0.01% |
| 10 | -6.5% | -0.09% |
| 5 | -24% | -1.7% |
| 4 | -36% | -4.5% |

대신 화소마다 독립인 잡음의 표준편차는 중앙 차분에서 0.71배, spline에서 1.18배가 된다. 잡음이 적은 영상에서 1픽셀보다 작은 이동을 측정할 때는 spline이 맞고, 잡음이 많으면 [Gaussian을 미분한 필터](/영상처리/2023/05/21/Derivative-Filters/)가 맞다.

## 잡음이 있을 때

값에 잡음이 있으면 모든 점을 지나는 곡선이 좋은 결과가 아니다. 점과의 차이를 허용하고 곡선이 많이 휘는 것을 막는다. 다음 값이 가장 작은 곡선을 smoothing spline이라고 한다.

$$\sum_n\bigl(x[n]-f(n)\bigr)^2+\lambda\int f''(t)^2\,dt$$

$$f$$를 B-spline의 합으로 쓰면 $$f''$$은 계수의 2차 차분 $$c[n-1]-2c[n]+c[n+1]$$을 삼각형 함수로 이은 것이다. 삼각형 함수끼리 겹쳐 적분한 값은 다시 $$\beta(0)$$, $$\beta(\pm1)$$이 된다. 2차 차분의 응답은 $$-4\sin^2\pi u$$이고, 정수 위치의 $$\beta$$로 만든 필터의 응답은 $$B=(2+\cos2\pi u)/3$$이므로 주파수마다 최소로 할 값은 다음과 같다.

$$\vert X-BC\vert^2+16\lambda\sin^4(\pi u)\,B\,\vert C\vert^2$$

$$C$$로 미분해서 풀면 화소 위치의 결과 $$BC$$는 $$X$$에 다음 응답을 곱한 값이 된다.

$$\frac{B}{B+16\lambda\sin^4\pi u}\approx\frac1{1+\lambda(2\pi u)^4}$$

$$\lambda=0$$이면 앞의 보간과 같고, $$\lambda$$가 커지면 low-pass filter가 된다. 진폭이 절반이 되는 주파수는 $$\lambda^{-1/4}/(2\pi)$$이다. 이 주파수를 절반으로 낮추려면 $$\lambda$$를 16배로 키워야 한다. Reinsch가 1967년에 제안한 방법이고, Unser 등이 1993년에 등간격 신호에서 재귀 필터로 계산하는 방법을 정리했다.

{% include plot.html src="bspline/noise" w=736 h=280 mw=350 mh=320 alt="고양이 사진 한 행의 원래 값, 표준편차 15인 잡음을 더한 점, smoothing spline. 곡선이 점들의 가운데를 지나며 원래 값과 비슷하다" text="고양이 사진의 300번째 행에 표준편차 15인 잡음을 더하고 구한 smoothing spline" %}

이 행에서 잡음 15는 $$\lambda=12.6$$일 때 7.0으로 줄었다. $$\lambda$$를 10배 정도 잘못 정해도 8.0이다. 절반 주파수가 $$\lambda$$의 네제곱근으로 바뀌므로 $$\lambda$$는 1, 10, 100처럼 10배씩 바꾸며 찾으면 된다. 같은 행에서 가장 잘 고른 Gaussian filter의 오차도 7.0이었다. 균일한 간격의 영상에서는 두 방법의 차이가 거의 없고, smoothing spline은 간격이 일정하지 않은 측정값이나 윤곽선의 좌표를 매끄럽게 할 때 쓰기 좋다.

## Bilinear로 계산하기

3차 B-spline은 한 방향에서 네 화소, 2차원에서 16개를 읽는다. 가중치 $$w_0,\dots,w_3$$이 음수가 아니므로 둘씩 묶으면 bilinear 보간으로 바꿀 수 있다. $$L$$을 bilinear로 읽은 값이라고 하고 $$i$$를 위치의 정수 부분이라고 하면 다음과 같다.

$$\begin{gathered}(w_0+w_1)\,L\!\left(i-1+\frac{w_1}{w_0+w_1}\right)\\[4pt]+\;(w_2+w_3)\,L\!\left(i+1+\frac{w_3}{w_2+w_3}\right)\end{gathered}$$

2차원에서는 bilinear 네 번으로 16개를 읽은 것과 같은 값이 나온다. Sigg와 Hadwiger가 2005년에 GPU의 texture 보간을 쓰려고 제안한 방법이다. OpenCV의 `INTER_CUBIC` 같은 bicubic은 바깥쪽 가중치가 음수라서 이렇게 묶으면 읽을 위치가 두 화소의 사이를 벗어난다.

## 구현

재귀 필터로 구한 계수는 SciPy의 `spline_filter`와 같고, bilinear 네 번으로 구한 값은 `map_coordinates`의 결과와 같다.

```python
import cv2
import numpy as np
from scipy import ndimage

p = np.sqrt(3) - 2


def coefficients(x):
    """첫째 축으로 B-spline의 계수를 구한다. 끝에서는 거울처럼 이어진다."""
    y = np.empty_like(x)
    y[0] = np.tensordot(p ** np.arange(30), x[:30], 1)
    for n in range(1, len(x)):
        y[n] = x[n] + p * y[n - 1]
    c = np.empty_like(x)
    c[-1] = np.sqrt(3) * (y[-1] + p * y[-2])
    for n in range(len(x) - 2, -1, -1):
        c[n] = p * c[n + 1] - 6 * p * y[n]
    return c


cat = cv2.imread("cat.webp", 0).astype(float)
c = coefficients(coefficients(cat).T).T
print(np.abs(c - ndimage.spline_filter(cat, 3, mode="mirror")).max() < 1e-9)


def split(v):
    """네 점의 가중 평균을 bilinear 두 번의 가중치와 위치로 바꾼다."""
    i = np.floor(v)
    t = v - i
    w = np.stack([(1 - t) ** 3, 3 * t ** 3 - 6 * t ** 2 + 4,
                  -3 * t ** 3 + 3 * t ** 2 + 3 * t + 1, t ** 3]) / 6
    a, b = w[0] + w[1], w[2] + w[3]
    return (a, i - 1 + w[1] / a), (b, i + 1 + w[3] / b)


y, x = np.random.default_rng(0).uniform(5, 950, (2, 1000))
s = 0
for a, v in split(y):
    for b, h in split(x):
        s += a * b * ndimage.map_coordinates(c, [v, h], order=1)
ref = ndimage.map_coordinates(cat, [y, x], order=3, mode="mirror")
print(np.abs(s - ref).max() < 1e-9)
```

```
True
True
```

거울처럼 이어진 신호에서는 smoothing spline을 FFT로 계산할 수 있다. 각 줄은 $$\lambda$$와 원래 값과의 RMS 오차이다.

```python
def smooth(x, lam):
    """잔차의 제곱합과 2차 미분의 제곱에 lam을 곱한 값의 합이 가장 작은 곡선"""
    e = np.r_[x, x[-2:0:-1]]
    u = np.fft.fftfreq(len(e))
    b = (2 + np.cos(2 * np.pi * u)) / 3
    h = b / (b + lam * 16 * np.sin(np.pi * u) ** 4)
    return np.fft.ifft(np.fft.fft(e) * h).real[:len(x)]


noise = np.random.default_rng(3).normal(0, 15, 960)
for lam in (0, 1, 12.6, 160, 2000):
    d = smooth(cat[300] + noise, lam) - cat[300]
    print(lam, np.sqrt(np.mean(d ** 2)).round(1))
```

```
0 15.0
1 8.0
12.6 7.0
160 8.0
2000 11.2
```

## 모델과 함께 쓸 때

SciPy와 scikit-image에서 `order=3`은 계수를 구하는 B-spline이고, OpenCV와 PyTorch의 bicubic은 계수가 필요 없는 다른 kernel이다. 고양이 사진을 두 배로 키우면 SciPy와 OpenCV의 결과는 PSNR 59.3dB이고 가장 다른 화소는 12.5단계 차이가 난다. 학습할 때의 전처리를 배포 코드로 옮길 때는 "bicubic"이라는 이름만으로 같다고 볼 수 없다.

Bicubic 연산이 없는 추론 장치에서는 앞의 방법으로 bilinear 네 번을 쓸 수 있다. 계수를 구하는 부분은 $$\sqrt3\,p^{\vert n\vert}$$을 13칸에서 자른 합성곱으로 바꿀 수 있다. 잘라낸 값을 모두 더해도 0.0005이므로 8비트 영상에서는 차이가 0.12단계를 넘지 않는다.

탄성 변형 증강에서는 성긴 격자에 무작위 변위를 놓고 B-spline으로 늘린다. 이때는 계수를 구할 필요가 없다. 다만 실제 변위의 표준편차는 격자에 넣은 값의 $$151/315=0.48$$배이다. 이 값은 $$\beta^2$$의 적분이고, 난수로 2000번 만들어 잰 값도 0.48이었다. 원하는 변위가 있으면 격자의 표준편차를 두 배로 정해야 한다.

## 정리

3차 B-spline 보간은 재귀 필터 두 번으로 계수를 구하고 네 화소를 평균하는 계산이다. 계수를 구하지 않으면 $$\sigma=0.58$$만큼 흐려진다. 같은 계수로 기울기를 정확하게 구할 수 있고, 잡음이 있으면 $$\lambda$$를 넣어 low-pass filter로 바꿀 수 있다.

## 참고 문헌

- C. H. Reinsch, Smoothing by Spline Functions, Numerische Mathematik 10, 177-183, 1967
- M. Unser, A. Aldroubi, M. Eden, B-Spline Signal Processing: Part II, Efficient Design and Applications, IEEE Transactions on Signal Processing 41(2), 834-848, 1993
- M. Unser, Splines: A Perfect Fit for Signal and Image Processing, IEEE Signal Processing Magazine 16(6), 22-38, 1999
- C. Sigg, M. Hadwiger, Fast Third-Order Texture Filtering, GPU Gems 2, 20장, 2005
