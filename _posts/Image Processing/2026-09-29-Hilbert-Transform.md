---
layout: post
title: "[영상처리] Hilbert 변환과 포락선"
date: 2026-09-29 23:15:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Frequency Analysis
  - Hilbert Transform
  - Analytic Signal
  - Envelope
excerpt: "빠르게 진동하는 신호에서 진동의 크기와 위상을 구하는 방법을 정리했다. Hilbert 변환의 식과 포락선의 오차를 유도하고, 2차원 영상에는 Riesz 변환을 썼다. 포락선만 남기면 신호의 도착 시간을 찾는 오차가 8.9배 커지는데, 신경망에서도 같은 차이가 나왔다."
math: true
---

초음파 장비가 받는 신호는 빠르게 진동한다. 화면에 밝기로 보여 주는 것은 진동하는 값이 아니라 진동의 크기다. 이 크기를 포락선이라고 한다. 신호의 절댓값을 그대로 쓰면 값이 0을 지나는 곳마다 검은 줄이 생긴다.

{% include plot.html src="hilbert-transform/hook" w=736 h=270 mw=350 mh=142 alt="진동하는 신호와 절댓값, 포락선으로 만든 영상" text="고양이 사진의 밝기를 반사 세기로 두고 만든 모의 신호다. 세로가 시간이고 진동의 주기는 8화소다. 절댓값과 포락선은 로그로 바꾸어 표시했다." %}

포락선은 Hilbert 변환으로 구한다. 이 글에서 확인한 내용은 다음과 같다.

1. Hilbert 변환은 모든 주파수의 위상을 90도 늦춘다. 원래 신호를 실수부, 변환한 신호를 허수부로 두면 음의 주파수가 없어지고 그 크기가 포락선이 된다.
2. Gaussian 모양의 펄스에서 $$\sigma$$가 진동의 반 주기이면 오차가 0.3%이고, 1/4 주기이면 16%다.
3. 영상에서는 Riesz 변환을 쓰면 무늬의 방향과 관계없이 같은 진폭이 나온다.
4. 포락선에는 위상이 없다. $$\sigma$$가 한 주기인 펄스에서 포락선만 쓰면 도착 시간의 오차가 8.9배 커진다.

## 위상을 90도 늦추기

모든 주파수에서 $$\cos\omega t$$를 $$\sin\omega t$$로 바꾸는 필터를 만든다. $$e^{j\omega t}$$에는 $$-j$$, $$e^{-j\omega t}$$에는 $$j$$를 곱하면 된다.

$$ \hat X(\omega) = -j\,\mathrm{sgn}(\omega)\,X(\omega) \tag{1} $$

이것이 Hilbert 변환이다. 시간에서의 모양은 역 푸리에 변환으로 구한다. 그대로는 적분이 수렴하지 않으므로 $$e^{-\varepsilon\vert\omega\vert}$$를 곱해서 계산하고 $$\varepsilon$$을 0으로 보낸다.

$$ \begin{aligned} h_\varepsilon(t) &= \frac{1}{2\pi}\int_{-\infty}^{\infty} -j\,\mathrm{sgn}(\omega)\,e^{-\varepsilon\vert\omega\vert}e^{j\omega t}\,d\omega \\[4pt] &= \frac{1}{\pi}\int_0^\infty e^{-\varepsilon\omega}\sin\omega t\,d\omega \\[4pt] &= \frac{1}{\pi}\,\frac{t}{\varepsilon^2+t^2} \;\to\; \frac{1}{\pi t} \end{aligned} $$

$$1/(\pi t)$$와의 [합성곱](/영상처리/2023/02/18/Convolution-Theorem/)과 같다. 천천히 줄어드는 함수라서 짧은 필터로는 정확하게 만들기 어렵다.

원래 신호와 합쳐 $$z = x + j\hat x$$를 만든다. 식 (1)을 넣으면 음의 주파수가 없어진다.

$$ \begin{aligned} Z(\omega) &= \big(1+\mathrm{sgn}(\omega)\big)X(\omega) \\[4pt] &= \begin{cases} 2X(\omega), & \omega \gt 0 \\ 0, & \omega \lt 0 \end{cases} \end{aligned} \tag{2} $$

이 복소수 신호를 해석 신호(analytic signal)라고 한다 (Gabor, 1946).

## 포락선과 오차

신호가 천천히 변하는 크기 $$a(t)$$와 빠른 진동의 곱이라고 한다.

$$ x(t) = a(t)\cos(\omega_0 t+\varphi) $$

$$a$$의 스펙트럼을 $$A$$라고 쓰면 $$x$$의 스펙트럼은 둘로 나뉜다.

$$ \begin{aligned} X(\omega) = \tfrac12 A(\omega-\omega_0)&e^{j\varphi} \\[4pt] {}+ \tfrac12 A(\omega+\omega_0)&e^{-j\varphi} \end{aligned} $$

$$A$$가 $$\omega_0$$보다 낮은 주파수에만 있으면 첫 항은 양의 주파수에만, 둘째 항은 음의 주파수에만 있다. 식 (2)를 적용하면 첫 항만 두 배로 남으므로 $$z = a\,e^{j(\omega_0t+\varphi)}$$이고 $$\vert z\vert = a$$다 (Bedrosian, 1963).

펄스가 짧으면 $$A$$가 넓어서 두 항이 0을 넘어 겹친다. 이때 $$z$$에는 둘째 항의 양의 주파수 부분이 더해지고 첫 항의 음의 주파수 부분이 빠진다. 두 부분의 에너지는 같다. $$a = e^{-t^2/2\sigma^2}$$이면 $$\vert A\vert^2$$이 $$e^{-\sigma^2\omega^2}$$에 비례하므로 오차의 비율은 다음과 같다.

$$ \frac{2\int_{\omega_0}^\infty e^{-\sigma^2\omega^2}d\omega}{\int_{-\infty}^\infty e^{-\sigma^2\omega^2}d\omega} = \mathrm{erfc}(\sigma\omega_0) \tag{3} $$

제곱근을 구하면 $$\sigma$$가 반 주기일 때 0.3%, 1/4 주기일 때 16%다. 크기가 절반이 되는 폭으로 나타낸 대역폭이 중심 주파수의 75%일 때와 150%일 때다.

{% include plot.html src="hilbert-transform/pulse" w=736 h=290 mw=350 mh=310 alt="짧은 펄스에서 두 방법으로 구한 포락선" text="\( \sigma \)가 반 주기인 펄스. 절댓값에 \( \pi/2 \)를 곱하고 저역 통과 필터를 썼을 때는 필터의 폭을 가장 좋게 골라도 오차가 6.9%다." %}

절댓값을 쓰는 방법은 $$\vert\cos\theta\vert$$의 평균이 $$2/\pi$$라는 점을 이용한다. $$2\omega_0$$로 진동하는 성분이 함께 생기므로 저역 통과 필터로 없애야 하는데, 펄스가 짧으면 포락선까지 흐려진다.

어느 방법이든 신호의 평균을 먼저 빼야 한다. 진폭이 1인 신호에 0.1이 더해져 있으면 포락선은 0.9와 1.1 사이에서 흔들린다.

## 이산 신호에서 계산하기

신호 전체가 있으면 [FFT](/영상처리/2023/02/12/FFT/)를 쓴다. 길이 $$N$$이 짝수이면 0번과 $$N/2$$번 계수는 그대로 두고, 1번부터 $$N/2-1$$번까지는 2를 곱하고, 나머지는 0으로 만든다 (Marple, 1999). 0번과 $$N/2$$번은 양과 음의 주파수가 같은 계수라서 2를 곱하지 않는다.

신호가 계속 들어오면 짧은 필터를 쓴다. 식 (1)을 한 주기에서 적분하면 계수가 나온다.

$$ \begin{aligned} h[n] &= \frac1\pi\int_0^\pi \sin\omega n\,d\omega \\[4pt] &= \begin{cases} \dfrac{2}{\pi n}, & n\text{이 홀수} \\[4pt] 0, & n\text{이 짝수} \end{cases} \end{aligned} \tag{4} $$

계수의 절반이 0이다. 길이를 $$L$$로 자르고 Hamming 창을 곱하면 낮은 주파수와 가장 높은 주파수 근처에서 크기가 줄어든다. 길이를 15에서 127까지 바꾸며 재면 오차가 1% 안쪽인 구간은 샘플당 약 $$1.7/L$$주기에서 시작하고 $$0.5-1.7/L$$주기에서 끝난다. 31탭이면 0.054부터다. 신호의 대역이 이 구간 안에 들어가도록 길이를 정한다.

## 영상과 Riesz 변환

영상에서 한 방향으로만 Hilbert 변환을 하면 그 방향과 수직으로 변하는 무늬에서 틀린다. $$\mathrm{sgn}(\omega)$$를 두 방향으로 확장한 것이 Riesz 변환이다. 가로와 세로의 주파수를 $$u, v$$라고 쓴다.

$$ \begin{aligned} F_1 &= -j\,\frac{u}{\sqrt{u^2+v^2}}\,F \\[4pt] F_2 &= -j\,\frac{v}{\sqrt{u^2+v^2}}\,F \end{aligned} \tag{5} $$

[미분](/영상처리/2023/05/21/Derivative-Filters/)의 응답 $$ju$$, $$jv$$를 주파수의 크기로 나누고 부호를 바꾼 것이다. 방향이 $$\theta$$인 무늬 $$f = \cos\psi$$에 적용하면 $$f_1 = \cos\theta\sin\psi$$, $$f_2 = \sin\theta\sin\psi$$가 된다. 제곱해서 더하면 방향과 위상이 모두 없어진다.

$$ f^2+f_1^2+f_2^2 = \cos^2\psi+\sin^2\psi = 1 $$

이 값의 제곱근이 진폭이고, $$\mathrm{atan2}(f_2, f_1)$$이 방향, $$\mathrm{atan2}\big(\sqrt{f_1^2+f_2^2}, f\big)$$가 위상이다 (Felsberg와 Sommer, 2001).

{% include plot.html src="hilbert-transform/zone" w=736 h=270 mw=350 mh=142 alt="동심원 무늬와 두 방법으로 구한 진폭" text="진폭이 1인 동심원 무늬. 가로 방향으로만 Hilbert 변환을 하면 위와 아래의 무늬에서 진폭이 흔들린다." %}

진폭의 오차는 한 방향일 때 0.145, Riesz 변환일 때 0.005다. 세로 방향에서 10도 안쪽만 보면 한 방향의 오차는 0.345다.

위상은 밝기와 대비가 달라져도 그대로다. 고양이 사진의 밝기를 0.3배로 줄이고 40을 더한 뒤 같은 대역에서 구하면 진폭은 0.3배가 되고 위상은 변하지 않는다. [Gabor filter](/영상처리/2023/08/12/Gabor-Filter/)의 실수부와 허수부에서도 진폭과 위상이 나오지만 방향마다 필터를 따로 계산해야 한다. Riesz 변환은 대역마다 필터 세 개로 끝난다. 대신 한 위치에 방향이 다른 무늬 두 개가 겹치면 식이 맞지 않는다.

## 포락선에 없는 정보

포락선을 구하면 위상이 없어진다. 신호가 도착한 시간 $$\tau$$를 찾는 문제로 차이를 계산한다.

$$ s(t) = a(t-\tau)\cos\psi, \quad \psi = \omega_0(t-\tau)+\varphi $$

샘플마다 분산이 $$\sigma_n^2$$인 잡음이 더해질 때 $$\tau$$의 정보량은 미분의 제곱을 더한 값이다. 진동이 빠르면 $$\cos^2\psi$$와 $$\sin^2\psi$$의 평균은 1/2이고 곱의 평균은 0이다.

$$ \begin{aligned} \frac{\partial s}{\partial\tau} &= -a'\cos\psi+\omega_0a\sin\psi \\[4pt] J &= \frac{1}{2\sigma_n^2}\sum\left(a'^2+\omega_0^2a^2\right) \end{aligned} $$

$$\varphi$$를 모르면 $$\partial s/\partial\varphi = -a\sin\psi$$와 겹치는 부분을 빼야 한다. 그러면 $$\omega_0^2a^2$$ 항이 정확히 없어지고 $$a'^2$$ 항만 남는다. 포락선으로 찾는 것은 이 경우와 같다. Gaussian 펄스에서는 $$\sum a'^2/\sum a^2 = 1/2\sigma^2$$이므로 두 경우의 오차 비율은 다음과 같다.

$$ \sqrt{1+\frac{\omega_0^2\sum a^2}{\sum a'^2}} = \sqrt{1+2\omega_0^2\sigma^2} \tag{6} $$

$$\sigma$$가 한 주기이면 8.9배다.

{% include plot.html src="hilbert-transform/delay" w=736 h=290 mw=350 mh=320 alt="신호 대 잡음비에 따른 도착 시간의 오차" text="펄스와의 상관이 가장 큰 위치를 4,000번씩 찾았다. 점선은 정보량으로 구한 오차의 하한이다." %}

25 dB에서 오차는 신호를 그대로 쓰면 0.0089주기, 포락선을 쓰면 0.080주기다. 15 dB에서는 둘이 같다. 신호의 상관은 한 주기 옆에서도 최댓값의 0.78배여서 잡음이 크면 옆의 최댓값을 고른다. 15 dB에서 반 주기보다 많이 벗어난 경우가 8%였다. 포락선으로 대략의 위치를 정하고 그 근처에서 위상으로 자세히 찾으면 이런 오류를 줄일 수 있다.

신호의 부호도 포락선에는 없다. 음파가 임피던스 $$Z_1$$인 물질에서 $$Z_2$$인 물질로 들어갈 때 반사 계수는 $$(Z_2-Z_1)/(Z_2+Z_1)$$이다. 임피던스가 큰 물질을 만나면 양수이고 공기층을 만나면 −1에 가깝다. 접착면이 떨어졌는지를 찾는 검사에서는 이 부호가 중요한데, 포락선은 두 경우가 똑같다.

## 코드

```python
from math import erfc

import cv2
import numpy as np


def analytic(x):
    """음의 주파수를 없앤 복소수 신호를 반환한다."""
    n = len(x)
    w = np.zeros(n)
    w[0] = 1
    w[1:(n + 1) // 2] = 2
    if n % 2 == 0:
        w[n // 2] = 1
    return np.fft.ifft(np.fft.fft(x) * w)


def riesz(f):
    """x 방향과 y 방향의 두 성분을 반환한다."""
    u, v = np.meshgrid(np.fft.fftfreq(f.shape[1]),
                       np.fft.fftfreq(f.shape[0]))
    r = np.hypot(u, v)
    r[0, 0] = 1
    F = np.fft.fft2(f)
    return (np.fft.ifft2(-1j * u / r * F).real,
            np.fft.ifft2(-1j * v / r * F).real)


def local(g):
    """대역을 고른 뒤 진폭과 위상을 구한다."""
    b = cv2.GaussianBlur(g, (0, 0), 2) - cv2.GaussianBlur(g, (0, 0), 4)
    m = np.hypot(*riesz(b))
    return np.hypot(b, m), np.arctan2(m, b)


t = np.arange(-64, 64, 1 / 8)
for s in (1.0, 0.5, 0.25):
    a = np.exp(-t**2 / (2 * s**2))
    z = a * np.exp(1j * (2 * np.pi * t + 1))
    e = np.linalg.norm(analytic(z.real) - z) / np.linalg.norm(z)
    print('폭 %.2f주기: 오차 %.4f, 식 %.4f' % (
        s, e, np.sqrt(erfc(2 * np.pi * s))))

n = np.arange(-15, 16)
h = np.where(n % 2, 2 / (np.pi * np.where(n == 0, 1, n)), 0)
h = h * np.hamming(31)
for f in (0.02, 0.05, 0.1, 0.25):
    H = abs(np.sum(h * np.exp(-2j * np.pi * f * n)))
    print('31탭 필터, 주파수 %.2f: %.3f' % (f, H))

y, x = np.mgrid[:256, :256]
for d in (0, 30, 60, 90):
    k = 2 * np.pi / 16 * np.array([np.cos(np.radians(d)),
                                   np.sin(np.radians(d))])
    f = np.cos(k[0] * x + k[1] * y)
    A = np.sqrt(f**2 + sum(p**2 for p in riesz(f)))[64:192, 64:192]
    print('%2d도 줄무늬의 진폭 %.3f~%.3f' % (d, A.min(), A.max()))

g = cv2.imread('cat.webp', 0)
g = cv2.resize(g, (480, 480), interpolation=cv2.INTER_AREA)
A, P = local(g.astype(float))
B, Q = local(0.3 * g + 40)
print('진폭의 비 %.3f, 위상의 차이 %.3f' % (
    B.sum() / A.sum(), abs(P - Q).max()))
```

```
폭 1.00주기: 오차 0.0000, 식 0.0000
폭 0.50주기: 오차 0.0029, 식 0.0030
폭 0.25주기: 오차 0.1617, 식 0.1622
31탭 필터, 주파수 0.02: 0.594
31탭 필터, 주파수 0.05: 0.978
31탭 필터, 주파수 0.10: 1.001
31탭 필터, 주파수 0.25: 0.997
 0도 줄무늬의 진폭 1.000~1.000
30도 줄무늬의 진폭 0.999~1.001
60도 줄무늬의 진폭 0.999~1.001
90도 줄무늬의 진폭 1.000~1.000
진폭의 비 0.300, 위상의 차이 0.000
```

## 모델을 만들 때

신호를 신경망에 넣을 때 포락선을 넣으면 앞에서 계산한 손실이 그대로 남는지 확인했다. 25 dB의 신호 256개 샘플에서 도착 시간을 찾는 1차원 CNN을 입력만 바꾸어 학습했다. 층은 5개다. 오차는 제곱 평균의 제곱근이고 seed 세 개의 평균이다.

| 입력 | 값의 수 | 오차 (주기) |
|---|---|---|
| 신호 그대로 | 256 | 0.0097 |
| 포락선 | 256 | 0.085 |
| I/Q | 128 | 0.026 |

오차의 하한은 신호가 0.0089, 포락선이 0.080이다. 신경망도 각각의 하한에 가까운 값에서 멈췄다. 포락선으로 바꾼 뒤에는 모델을 키워도 이보다 크게 좋아지기 어렵다.

I/Q는 $$z$$에 $$e^{-j\omega_0t}$$를 곱해 대역을 0 근처로 옮긴 것이다. 대역이 좁아지므로 [표본화 간격](/영상처리/2023/01/26/Sampling-and-Aliasing/)을 넓힐 수 있다. 여기서는 1/4로 줄였다. 실수부와 허수부를 채널 두 개로 넣으면 값의 수가 절반인데, 오차의 중앙값은 0.0075주기로 신호를 그대로 넣었을 때의 0.0063주기와 비슷하다. 크게 틀리는 경우가 더 많아서 표에 적은 제곱 평균 오차는 2.7배다.

저장 용량 때문에 포락선 영상만 남기는 경우가 있다. 나중에 위상이 필요한 문제를 풀 수도 있으므로, 가능하면 원래 신호나 I/Q를 함께 저장하는 것이 좋다.

## 정리

- 해석 신호는 음의 주파수를 없앤 신호이고, 크기가 포락선, 각도가 위상이다.
- 포락선의 대역이 진동의 주파수보다 낮아야 정확하다. 평균은 먼저 뺀다.
- 영상에서는 대역을 고른 뒤 Riesz 변환으로 진폭, 방향, 위상을 구한다.
- 시간이나 거리를 정밀하게 재야 하면 포락선 대신 위상이 남아 있는 신호를 쓴다.

## 참고 문헌

- D. Gabor, "Theory of Communication. Part 1: The Analysis of Information", Journal of the Institution of Electrical Engineers - Part III, vol. 93, no. 26, pp. 429-441, 1946.
- E. Bedrosian, "A Product Theorem for Hilbert Transforms", Proceedings of the IEEE, vol. 51, no. 5, pp. 868-869, 1963.
- S. L. Marple, "Computing the Discrete-Time Analytic Signal via FFT", IEEE Transactions on Signal Processing, vol. 47, no. 9, pp. 2600-2603, 1999.
- M. Felsberg, G. Sommer, "The Monogenic Signal", IEEE Transactions on Signal Processing, vol. 49, no. 12, pp. 3136-3144, 2001.
