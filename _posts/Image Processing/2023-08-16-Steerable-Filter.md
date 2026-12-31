---
layout: post
title: "[영상처리] Steerable Filter"
date: 2023-08-16 12:47:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Frequency Analysis
  - Steerable Filter
  - Orientation
  - Quadrature Filter
excerpt: "필터를 여러 각도로 회전하는 대신 몇 개의 결과를 더해서 모든 방향의 응답을 구하는 방법을 유도했다. 필요한 필터의 수, 선의 방향을 재는 오차, 방향별로 나눈 영상을 다시 합치는 조건을 식과 측정으로 확인했다."
math: true
---

## 소개

방향을 모르는 선을 찾으려면 필터를 5°씩 회전해 가며 36번 적용해야 할 것 같다. 아래 그림에서 앞의 세 장은 2차 미분 필터를 0°, 60°, 120°로 적용한 결과이고, 마지막은 25°로 회전한 필터의 결과이다. 마지막 결과는 필터를 다시 적용하지 않고 앞의 세 장에 상수를 곱해서 더한 것인데, 직접 계산한 결과와 부동소수점 오차만큼만 다르다.

{% include plot.html src="steerable/hook" w=736 h=215 mw=350 mh=400 alt="나무 사진에 0도, 60도, 120도 방향의 2차 미분 필터를 적용한 결과 세 장과 그 세 장을 더해서 만든 25도 결과" text="각도는 선에 수직인 방향이다. 25° 결과는 세 장에 0.76, 0.56, -0.32를 곱해서 더했다." %}

이런 필터를 steerable filter라고 한다. Freeman과 Adelson이 1991년에 조건과 설계 방법을 정리했다. 이 글에서 확인한 내용은 다음과 같다.

1. 필요한 필터의 수는 필터를 각도에 대한 푸리에 급수로 썼을 때 0이 아닌 항의 수이다. 2차 미분은 세 개면 된다.
2. 위상이 90° 다른 필터 네 개를 더하면 선과 에지 모두에서 방향을 2° 안팎의 오차로 구할 수 있다. 같은 조건에서 선의 중심의 기울기는 오차가 36°였다.
3. 선의 방향 오차는 필터의 크기가 아니라 길이와 폭의 비 $$\gamma$$로 정해진다. 오차는 대략 $$\gamma^{-3/2}$$으로 줄고 필요한 필터의 수는 $$\gamma$$에 비례해서 늘어난다.
4. 방향별로 나눈 영상을 오차 없이 다시 합칠 수 있다. Haar wavelet의 HH 성분은 45°와 135°를 구분하지 못한다.

## 회전은 각도 성분의 위상을 바꾼다

필터를 극좌표 $$(\rho,\phi)$$로 쓰고 각도에 대해 [푸리에 급수](/영상처리/2023/01/12/Fourier-Series/)로 전개한다.

$$f(\rho,\phi)=\sum_n a_n(\rho)\,e^{in\phi}$$

$$\theta$$만큼 회전한 필터는 $$\phi$$ 대신 $$\phi-\theta$$를 넣은 것이다. 각 항에 상수 $$e^{-in\theta}$$가 곱해질 뿐이다.

$$f^\theta(\rho,\phi)=\sum_n e^{-in\theta}\,a_n(\rho)\,e^{in\phi}$$

0이 아닌 항이 $$M$$개이면 $$\theta$$가 무엇이든 $$f^\theta$$는 $$M$$개의 함수 $$a_n(\rho)e^{in\phi}$$를 더한 것이다. 각도를 $$\theta_1,\dots,\theta_M$$으로 고정한 필터 $$M$$개를 기저로 써도 된다.

$$f^\theta=\sum_{j=1}^{M}k_j(\theta)\,f^{\theta_j}$$

양쪽에서 같은 $$n$$의 항을 비교하면 $$k_j$$의 조건이 나온다. 0이 아닌 모든 $$n$$에서 다음 식이 성립해야 한다.

$$\sum_{j=1}^{M}k_j(\theta)\,e^{-in\theta_j}=e^{-in\theta}$$

미지수도 $$M$$개이고 식도 $$M$$개이다. $$a_n(\rho)e^{in\phi}$$은 서로 독립이고 회전한 필터들은 이 함수 $$M$$개를 모두 써야 표현되므로, $$M$$보다 적은 수로는 모든 방향을 만들 수 없다. $$n$$이 $$-(M-1)$$부터 2씩 커지는 경우에는 기저를 $$\theta_j=\pi j/M$$으로 두면 답이 간단하다.

$$k_j(\theta)=\frac1M\sum_n e^{in(\theta-\theta_j)}$$

영상에 필터를 적용하는 계산은 필터에 대해 선형이다. 그래서 필터 대신 필터를 적용한 결과에 $$k_j(\theta)$$를 곱해서 더해도 되고, 화소마다 다른 $$\theta$$를 써도 된다.

## 2차 미분 필터

Gaussian을 두 번 미분한 필터는 $$(x^2/\sigma^2-1)\,e^{-\rho^2/(2\sigma^2)}$$이다. Gaussian은 각도와 관계없으므로 앞의 다항식에만 $$x=\rho\cos\phi$$를 넣는다.

$$\frac{x^2}{\sigma^2}-1=\frac{\rho^2}{2\sigma^2}-1+\frac{\rho^2}{2\sigma^2}\cos2\phi$$

$$n=-2,0,2$$이므로 $$M=3$$이고 $$\theta_j$$는 0°, 60°, 120°이다.

$$k_j(\theta)=\frac{1+2\cos2(\theta-\theta_j)}{3}$$

$$\theta=25^\circ$$를 넣으면 0.76, 0.56, -0.32이고, 소개의 그림에 쓴 값이다. [Hessian](/영상처리/2023/06/12/Hessian-and-Ridge-Detection/)의 세 성분 $$I_{xx},I_{xy},I_{yy}$$로 임의의 방향의 2차 미분을 구한 것도 같은 성질이다. 기저를 세 방향의 회전으로 두었는지 가로와 세로의 미분으로 두었는지만 다르다.

같은 방법으로 1차 미분은 $$n=\pm1$$이어서 두 개면 되고, $$\cos\theta$$와 $$\sin\theta$$를 곱해서 더하면 된다. 기울기로 임의의 방향의 변화율을 구하는 식이 바로 이것이다.

## 선과 에지에 모두 반응하는 짝 필터

2차 미분은 좌우 대칭이라 선에는 크게 반응하지만 에지의 중심에서는 0이다. 1차 미분은 반대이다. [Gabor filter](/영상처리/2023/08/12/Gabor-Filter/)에서 cosine과 sine을 함께 쓴 것처럼, 진폭이 같고 위상만 90° 다른 짝을 만들면 둘을 한 번에 다룰 수 있다.

위상을 90° 옮기는 계산은 주파수가 양수인 쪽에 $$-i$$, 음수인 쪽에 $$i$$를 곱하는 Hilbert 변환이다. $$t=u/(\sqrt2\sigma)$$로 두고 2차 미분 $$(2t^2-1)e^{-t^2}$$에 적용하면 멀리까지 천천히 줄어드는 함수가 나온다. 이 함수는 각도 성분의 수가 유한하지 않으므로 홀수 차수의 다항식으로 근사한다.

$$h(t)=0.98\,(t^3-2.25\,t)\,e^{-t^2}$$

계수는 최소제곱으로 구했다. 2차 미분 앞에 0.9213을 곱해 두었을 때의 값이고, 오차의 노름은 원래 함수의 9.8%이다. Freeman과 Adelson이 쓴 다항식은 $$t^3-2.254\,t$$로 거의 같다. 3차식이므로 $$n=\pm1,\pm3$$이고 기저는 네 개이다. $$\theta_j=\pi j/4$$로 두면 다음과 같다.

$$k_j(\theta)=\frac{\cos(\theta-\theta_j)+\cos3(\theta-\theta_j)}{2}$$

두 응답을 $$G^\theta$$, $$H^\theta$$라고 하면 에너지와 위상을 계산할 수 있다.

$$\begin{gathered}E(\theta)=(G^\theta)^2+(H^\theta)^2\\[4pt]\psi=\mathrm{atan2}(H^\theta,G^\theta)\end{gathered}$$

에너지가 가장 큰 $$\theta$$가 선이나 에지에 수직인 방향이다. 그 방향에서 $$\psi$$는 밝은 선이면 180°, 어두운 선이면 0°, 에지이면 ±90°이므로 종류까지 구분된다.

```python
import cv2
import numpy as np


def filters(sigma):
    """2차 미분 필터 세 개와 위상이 90도 다른 필터 네 개"""
    r = int(np.ceil(4.5 * sigma))
    y, x = np.mgrid[-r:r + 1, -r:r + 1] / (np.sqrt(2) * sigma)
    env = np.exp(-x**2 - y**2)
    g, h = [], []
    for t in np.pi * np.arange(3) / 3:
        u = x * np.cos(t) + y * np.sin(t)
        g.append(0.9213 * (2 * u**2 - 1) * env)
    for t in np.pi * np.arange(4) / 4:
        u = x * np.cos(t) + y * np.sin(t)
        h.append(0.98 * (u**3 - 2.25 * u) * env)
    return g, h


def steer(resp, theta, orders):
    """기저 응답을 더해 theta 방향의 응답을 만든다"""
    n = len(resp)
    d = [theta - np.pi * j / n for j in range(n)]
    k = [sum(np.cos(m * a) for m in orders) / n for a in d]
    return sum(c * r for c, r in zip(k, resp))


def orientation(img, sigma, n=36):
    """에너지가 가장 큰 방향(라디안)과 그 방향의 위상"""
    g, h = ([cv2.filter2D(img, cv2.CV_64F, k) for k in f]
            for f in filters(sigma))
    t = np.pi * np.arange(n) / n
    rg = np.stack([steer(g, a, (-2, 0, 2)) for a in t])
    rh = np.stack([steer(h, a, (-3, -1, 1, 3)) for a in t])
    e = rg**2 + rh**2
    i = e.argmax(0)
    a, b, c = (np.take_along_axis(e, (i + s)[None] % n, 0)[0]
               for s in (-1, 0, 1))
    theta = (i + (a - c) / (a - 2 * b + c) / 2) * np.pi / n
    phase = np.arctan2(*(np.take_along_axis(r, i[None], 0)[0]
                         for r in (rh, rg)))
    return theta % np.pi, phase


def rms(angle, true):
    d = (angle - true + np.pi / 2) % np.pi - np.pi / 2
    return np.rad2deg(np.sqrt(np.mean(d**2)))


# 기울기 25도인 선과 에지. 대비는 50, 잡음의 표준편차는 10
rng = np.random.default_rng(0)
true = np.deg2rad(25)
y, x = np.mgrid[-300:301, -300:301]
d = x * np.cos(true) + y * np.sin(true)
on = (np.abs(d) < 0.5) & (np.hypot(x, y) < 280)
for name, clean in (("line", 50 * np.exp(-d**2 / 2)),
                    ("edge", 50 / (1 + np.exp(-1.7 * d)))):
    img = clean + rng.normal(0, 10, d.shape)
    b = cv2.GaussianBlur(img, (0, 0), 2.5)
    grad = np.arctan2(np.gradient(b, axis=0), np.gradient(b, axis=1))
    theta, phase = orientation(img, 2.5)
    print(f"{name}: gradient {rms(grad[on], true):.1f}, "
          f"energy {rms(theta[on], true):.1f} degrees, "
          f"|phase| {np.rad2deg(np.abs(phase[on])).mean():.0f}")
```

```
line: gradient 35.6, energy 2.1 degrees, |phase| 171
edge: gradient 2.3, energy 2.2 degrees, |phase| 91
```

모두 $$\sigma=2.5$$로 계산했다. 선의 중심에서는 기울기가 0이고 잡음만 남으므로 방향 오차가 36°이다. 완전히 무작위인 방향의 오차가 52°이니 거의 쓸 수 없는 값이다. 에너지로 구한 방향은 선과 에지에서 모두 2.2° 이하이다. 합성곱은 일곱 번뿐이고 36개 방향의 응답은 곱셈과 덧셈으로 만들었다.

## 필터의 모양과 방향 오차

잡음 때문에 방향이 얼마나 틀어지는지 계산한다. 폭의 표준편차가 $$\sigma$$, 길이의 표준편차가 $$\gamma\sigma$$인 필터를 쓴다.

$$f(u,v)=\left(\frac{u^2}{\sigma^2}-1\right)e^{-u^2/(2\sigma^2)-v^2/(2\gamma^2\sigma^2)}$$

선이 충분히 가늘고 밝기와 폭을 곱한 값이 $$L$$이라고 하면, 필터의 방향이 선과 $$\theta$$만큼 어긋났을 때의 응답은 $$f$$를 선을 따라 적분한 값이다.

$$S(\theta)=-\sqrt{2\pi}\,L\gamma\sigma\,\frac{\cos^2\theta}{(\cos^2\theta+\gamma^2\sin^2\theta)^{3/2}}$$

$$\gamma=1$$이면 $$\cos^2\theta$$여서 45° 어긋나도 절반이 남는다. $$\gamma=4$$이면 11°에서 절반이 된다. 가장 큰 곳의 곡률은 다음과 같다.

$$\vert S''(0)\vert=\sqrt{2\pi}\,L\gamma\sigma\,(3\gamma^2-1)$$

잡음이 있으면 봉우리의 위치가 $$\theta$$로 미분한 잡음의 응답을 곡률로 나눈 만큼 옮겨진다. 잡음 쪽의 크기는 필터를 각도로 미분한 함수의 노름이다. $$c=1-1/\gamma^2$$으로 두고 적분한 결과를 쓴다.

$$\left\Vert\frac{\partial f}{\partial\theta}\right\Vert^2=\frac{\pi\gamma^3\sigma^2}{2}\,Q,\quad Q=2-c+\frac78c^2$$

둘을 나누면 $$\sigma$$가 지워진다.

$$\delta\theta=\frac{\sigma_n}{L}\cdot\frac{\sqrt{\gamma Q}}{2(3\gamma^2-1)}$$

$$\gamma=1$$이면 $$\sigma_n/(2\sqrt2L)$$이고, $$\gamma$$가 크면 $$0.23\,\gamma^{-3/2}\sigma_n/L$$이다. 필터를 크게 하면 잡음이 평균되어 방향도 정확해질 것 같지만, 신호의 곡률과 잡음의 크기가 함께 커져서 달라지지 않는다. 정확도를 높이는 것은 길이와 폭의 비이다. $$\gamma=1$$로 두고 $$\sigma$$를 1.5, 3, 5로 바꿔 측정하면 오차가 1.59°, 1.44°, 1.38°이다. 조금 줄어드는 것은 선의 폭이 0이 아니어서이고, 폭을 넣어 계산한 값 1.58°, 1.40°, 1.37°과 같다.

대신 길쭉한 필터는 각도 성분이 많다. 주파수 응답의 각도 폭이 $$1/\gamma$$에 비례해서 좁아지고, 푸리에 급수에서는 폭이 좁을수록 높은 항까지 필요하기 때문이다. 기저의 수를 정해 두고 근사하면 다음과 같다.

{% include plot.html src="steerable/approx" w=736 h=215 mw=350 mh=400 alt="길이가 폭의 네 배인 선 필터와 기저 3개, 7개, 13개로 만든 필터. 3개로는 짧은 점 모양이 되고 7개는 가운데가 비슷하며 13개는 원래 필터와 거의 같다" text="길이가 폭의 네 배인 필터를 23°로 회전했다. 제곱 오차는 원래 필터의 44%, 11%, 1%이다." %}

기저는 1°씩 회전한 필터 180개를 행으로 놓고 SVD로 구했다. Perona가 1995년에 정리한 방법이고, 남긴 특이값의 수가 각도 성분의 수와 같다. $$\gamma=2$$와 4에서 오차가 1%가 되는 수는 SVD로 구해도, 식으로 전개해도 7개와 13개였다.

{% include plot.html src="steerable/trade" w=736 h=260 mw=350 mh=480 alt="길이와 폭의 비에 따른 필요한 기저 필터 수와 선의 방향 오차. 비가 1에서 8로 커지면 오차 1% 기준의 기저는 3개에서 27개로 늘고, 방향 오차는 1.5도에서 0.05도 아래로 줄어든다" text="방향 오차는 밝기 120, 폭 0.5픽셀인 선에 표준편차가 10인 잡음을 더해 2,400번씩 측정했다. 식에는 선의 폭을 넣었다." %}

오차 1%를 기준으로 하면 기저가 $$3.4\gamma$$개 정도 필요하다. $$\gamma=4$$이면 기저 13개로 방향 오차가 1.47°에서 0.13°로 줄어든다. 방향을 36개로 고정해서 회전하는 것보다 적고, 중간 각도의 응답도 계산할 수 있다.

## 방향별로 나누고 다시 합치기

사진을 방향에 따라 나누어 처리한 뒤 다시 합치려면 각 필터의 제곱을 더한 값이 모든 주파수에서 1이어야 한다. 주파수의 방향을 $$\phi$$라고 하고 $$K$$개의 필터를 다음과 같이 둔다.

$$A_k(\phi)=c_K\cos^{K-1}\!\left(\phi-\frac{\pi k}{K}\right)$$

제곱하면 $$\cos^{2K-2}$$이고, 여기에 들어 있는 각도 성분은 $$n=-(2K-2),\dots,2K-2$$ 가운데 짝수이다. $$n\ne0$$인 항을 $$k$$에 대해 더하면 $$e^{-in\pi k/K}$$의 합이 되고, $$n$$이 $$2K$$의 배수가 아니므로 0이다. 상수항만 남는다.

$$\sum_{k=0}^{K-1}\cos^{2K-2}\!\left(\phi-\frac{\pi k}K\right)=\frac{K}{4^{K-1}}\binom{2K-2}{K-1}$$

$$c_K^2$$을 이 값의 역수로 정하면 제곱의 합이 1이다. $$K=4$$이면 $$c_K^2=0.8$$이다. Simoncelli와 Freeman의 steerable pyramid는 여기에 주파수의 크기를 1옥타브씩 나누는 필터를 곱한 것이다.

```python
from math import comb


def angular_bands(img, n):
    """주파수의 방향에 따라 n개로 나눈 결과와 다시 합친 영상"""
    v = np.fft.fftfreq(img.shape[0])[:, None]
    u = np.fft.fftfreq(img.shape[1])[None]
    phi = np.arctan2(v, u)
    c = np.sqrt(4 ** (n - 1) / (n * comb(2 * n - 2, n - 1)))
    w = c * np.stack([np.cos(phi - np.pi * k / n) ** (n - 1)
                      for k in range(n)])
    w[:, 0, 0] = n**-0.5
    f = w * np.fft.fft2(img)
    return np.fft.ifft2(f), np.fft.ifft2((w * f).sum(0)).real


def haar_hh(img):
    return (img[::2, ::2] - img[1::2, ::2]
            - img[::2, 1::2] + img[1::2, 1::2]) / 2


cat = cv2.imread("cat.webp", 0).astype(np.float64)
err = np.abs(angular_bands(cat, 4)[1] - cat).max()
print(f"reconstruction error {err:.0e}")

y, x = np.mgrid[:128, :128]
for name, s in (("45", x + y), ("135", x - y)):
    wave = np.cos(2 * np.pi * 16 * s / 128)
    e = (np.abs(angular_bands(wave, 4)[0]) ** 2).mean((1, 2))
    hh = np.mean(haar_hh(wave) ** 2)
    print(f"{name}: bands {e.round(3)}, Haar HH {hh:.3f}")
```

```
reconstruction error 1e-13
45: bands [0.05 0.4  0.05 0.  ], Haar HH 0.043
135: bands [0.05 0.   0.05 0.4 ], Haar HH 0.043
```

고양이 사진을 네 방향으로 나누고 합치면 부동소수점 오차만 남는다. 45° 줄무늬는 해당하는 방향에 에너지의 80%가 들어가고 135°에는 전혀 들어가지 않는다. [2차원 Haar 변환](/영상처리/2023/03/25/Wavelet-Transform/)의 HH 성분은 가로와 세로로 각각 차분을 구하므로 두 줄무늬에서 값이 같다.

{% include plot.html src="steerable/bands" w=736 h=215 mw=350 mh=400 alt="나무 사진을 네 방향으로 나눈 결과. 0도에는 줄기와 세로 윤곽, 90도에는 눈밭의 경계선과 가로 가지, 45도와 135도에는 서로 반대로 기울어진 윤곽이 나타난다" text="나무 사진을 네 방향으로 나누었다. 잘 보이도록 낮은 주파수는 빼고 크기만 표시했다." %}

나무의 양쪽 윤곽이 45°와 135°로 나누어지고 눈밭의 경계는 90°에서 가장 진하다. 한 방향으로 생긴 긁힘이나 줄무늬만 줄이고 싶다면 그 방향의 결과에 작은 값을 곱하고 다시 합치면 된다.

## 회전을 고려한 CNN

CNN의 필터는 회전에 대해 아무 조건이 없어서, 회전한 입력에 같은 반응을 하려면 회전한 필터를 따로 학습해야 한다. Weiler 등은 2018년에 필터를 $$a_n(\rho)e^{in\phi}$$의 합으로 두고 계수만 학습하는 방법을 제안했다. 계수에 $$e^{-in\theta}$$를 곱하면 회전한 필터가 되므로 한 번 학습한 필터를 여러 방향으로 쓸 수 있다.

기저를 몇 개 두어야 하는지는 필터의 모양에 달려 있다. [Gabor filter](/영상처리/2023/08/12/Gabor-Filter/)에서 ResNet-50의 첫 층 필터 49개를 Gabor 함수로 맞췄으므로, 그 함수의 각도 성분을 세어 보았다. 오차 5%까지는 중앙값이 7개, 1%까지는 11개이고 가장 많은 필터는 19개였다. 5%를 기준으로 해도 2차 미분처럼 세 개 이하로 표현되는 필터는 하나뿐이었다.

방향이 정해지지 않은 결함이나 세포처럼 회전에 따라 답이 달라지지 않아야 하는 데이터에서 이런 구조가 유용하다. 글자나 부품처럼 방향 자체가 정보인 경우에는 회전에 따라 달라지는 반응을 그대로 두는 편이 낫다.

## 정리

- 회전한 필터는 각도 성분마다 위상만 달라지고, 각도 성분의 수만큼의 결과로 모든 방향의 응답을 만들 수 있다.
- 2차 미분 세 개와 짝 필터 네 개로 구한 에너지는 선과 에지의 방향을 모두 2.2° 이하의 오차로 구했다.
- 선의 방향 오차는 $$\sigma$$와 관계없고 $$\gamma^{-3/2}$$에 비례한다. 필요한 기저는 $$3.4\gamma$$개 정도이다.
- $$\cos^{K-1}$$ 모양의 필터 $$K$$개는 제곱의 합이 일정해서 영상을 방향별로 나누고 오차 없이 합칠 수 있다.

## 참고 문헌

- W. T. Freeman, E. H. Adelson, [The design and use of steerable filters](https://doi.org/10.1109/34.93808), IEEE Transactions on Pattern Analysis and Machine Intelligence 13(9), 891-906, 1991
- P. Perona, [Deformable kernels for early vision](https://doi.org/10.1109/34.391394), IEEE Transactions on Pattern Analysis and Machine Intelligence 17(5), 488-499, 1995
- E. P. Simoncelli, W. T. Freeman, [The steerable pyramid: A flexible architecture for multi-scale derivative computation](https://www.cns.nyu.edu/pub/eero/simoncelli95b.pdf), IEEE International Conference on Image Processing, 1995
- M. Weiler, F. A. Hamprecht, M. Storath, [Learning steerable filters for rotation equivariant CNNs](https://arxiv.org/abs/1711.07289), CVPR, 2018
