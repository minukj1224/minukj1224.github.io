---
layout: post
title: "[영상처리] Gabor Filter"
date: 2023-08-12 11:11:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Frequency Analysis
  - Gabor Filter
  - Texture
  - Defect Detection
excerpt: "Gaussian에 정현파를 곱한 Gabor filter로 무늬의 한 주파수만 골라 위치마다 진폭을 측정했다. 대역폭과 DC 성분의 식을 구하고, 무늬 결함이 가장 잘 구분되는 σ와 학습된 CNN의 첫 층을 계산으로 확인했다."
math: true
---

## 소개

직물이나 배선처럼 같은 모양이 반복되는 표면에서는 결함이 있어도 평균 밝기가 달라지지 않을 때가 많다. 아래는 가로와 세로의 주기가 8픽셀인 무늬이고, 반지름이 12픽셀인 원 안에서 세로줄의 진폭만 40%로 줄어들어 있다.

{% include plot.html src="gabor/hook" w=736 h=215 mw=350 mh=400 alt="격자 무늬 영상과 세 가지 방법으로 계산한 결과. 평균 밝기에서는 아무것도 구분되지 않고, 분산에서는 결함이 흐리게 나타나며, Gabor filter에서는 결함 위치만 진하게 나타난다" text="중앙값보다 낮아진 정도를 표준편차로 나눈 값. 세 결과를 0부터 10까지 같은 색으로 그렸다." %}

푸리에 변환은 무늬의 주파수를 골라낼 수 있지만 영상 전체를 한 번에 계산하므로 위치를 알려 주지 않는다. Gabor filter는 주파수 하나를 골라 위치마다 진폭을 구한다. 이 글에서 확인한 내용은 다음과 같다.

1. 실수부와 허수부를 함께 쓰면 무늬의 위상과 관계없이 진폭의 절반이 나온다.
2. 대역폭이 1옥타브이면 $$\sigma$$는 주기의 0.56배이다. $$\sigma$$가 주기의 절반보다 작으면 평균 밝기가 결과에 섞인다.
3. 반지름이 $$r$$인 결함은 $$\sigma=0.63r$$에서 잡음과 가장 잘 구분된다. 위의 무늬에서 신호 대 잡음비는 10.7이고 분산으로 계산하면 4.7이다.
4. 학습된 ResNet-50의 첫 층 필터 64개 가운데 59개가 Gabor 함수로 90% 넘게 설명된다.

## 정의와 주파수 응답

Gabor filter는 Gaussian에 복소 정현파를 곱한 kernel이다. $$\mathbf f$$는 고르려는 주파수이고 크기를 $$f$$로 쓴다.

$$\begin{gathered}h(\mathbf t)=g(\mathbf t)\,e^{i2\pi\mathbf f\cdot\mathbf t}\\[4pt]g(\mathbf t)=\frac{1}{2\pi\sigma^2}e^{-\Vert\mathbf t\Vert^2/(2\sigma^2)}\end{gathered}$$

[푸리에 변환](/영상처리/2023/01/15/Fourier-Transform/)에서 정현파를 곱하면 변환이 그 주파수만큼 옮겨진다. Gaussian의 변환이 $$e^{-2\pi^2\sigma^2\Vert\mathbf u\Vert^2}$$이므로 Gabor filter의 주파수 응답은 $$\mathbf f$$에 중심을 둔 Gaussian이다.

$$H(\mathbf u)=e^{-2\pi^2\sigma^2\Vert\mathbf u-\mathbf f\Vert^2}$$

Gaussian은 공간에서의 폭과 주파수에서의 폭을 곱한 값이 가장 작은 함수이고, 정현파를 곱해도 두 폭은 그대로이다. 위치와 주파수를 동시에 가장 좁게 고르는 필터라는 뜻이다. Gabor가 1946년에 신호 분석에 도입했고, Daugman은 1985년 논문에서 2차원 함수도 하한을 만족한다는 것을 보이고 시각 피질 세포의 반응과 비교했다.

밝기가 $$B$$, 진폭이 $$A$$인 줄무늬에 적용한다.

$$I(\mathbf x)=B+A\cos(2\pi\mathbf f\cdot\mathbf x+\varphi)$$

이 영상에는 주파수가 0, $$\mathbf f$$, $$-\mathbf f$$인 성분이 있고 각각에 $$H$$가 곱해진다.

$$\begin{aligned}R(\mathbf x)=\;&\frac A2e^{i(2\pi\mathbf f\cdot\mathbf x+\varphi)}\\[4pt]&+\frac A2e^{-8\pi^2\sigma^2f^2}e^{-i(2\pi\mathbf f\cdot\mathbf x+\varphi)}\\[4pt]&+B\,e^{-2\pi^2\sigma^2f^2}\end{aligned}$$

$$\sigma f$$가 0.5 이상이면 둘째 항의 계수는 $$3\times10^{-9}$$보다 작다. 셋째 항도 작다고 보면 $$\vert R\vert=A/2$$이고 위치와 위상이 모두 사라진다. 실수부만 사용하면 $$\frac A2\cos(2\pi\mathbf f\cdot\mathbf x+\varphi)$$여서 무늬가 멀쩡한 곳에서도 0이 되는 위치가 생긴다.

{% include plot.html src="gabor/filt" w=736 h=280 mw=350 mh=540 alt="방향이 30도인 Gabor filter의 실수부와 허수부, 주파수 평면에서 응답이 절반이 되는 범위. 중심 주파수가 0.05, 0.1, 0.2인 원이 방향 여섯 개로 놓여 있고 바깥쪽 원이 더 크다" text="응답이 절반이 되는 범위를 원으로 그렸다. 중심 주파수는 0.05, 0.1, 0.2이고 대역폭은 모두 1옥타브이다. 빈 원은 실수 영상에서 켤레 대칭인 위치이다." %}

## 평균 밝기가 섞이는 양

셋째 항은 무늬가 없는 곳에서도 남는다. 밝기가 128일 때의 크기는 다음과 같다.

| $$\sigma f$$ | 대역폭 | $$H(\mathbf 0)$$ | $$128\,H(\mathbf 0)$$ |
|---|---|---|---|
| 0.3 | 2.1옥타브 | 0.169 | 21.7 |
| 0.4 | 1.5옥타브 | 0.0425 | 5.4 |
| 0.5 | 1.1옥타브 | 0.0072 | 0.9 |
| 0.56 | 1옥타브 | 0.0020 | 0.3 |
| 0.7 | 0.8옥타브 | 0.0001 | 0.0 |

진폭이 20인 무늬의 응답이 10이므로 $$\sigma f=0.3$$이면 평균 밝기의 영향이 무늬보다 크다. OpenCV의 `getGaborKernel`은 위의 정의를 그대로 계산하고 이 값을 빼지 않는다.

없애는 방법은 간단하다. kernel에서 $$H(\mathbf 0)\,g(\mathbf t)$$를 빼면 합이 정확히 0이 된다.

$$\int g(\mathbf t)\left(e^{i2\pi\mathbf f\cdot\mathbf t}-e^{-2\pi^2\sigma^2f^2}\right)d\mathbf t=0$$

계산할 때는 $$\sigma$$가 같은 Gaussian filter의 결과에 $$H(\mathbf 0)$$을 곱해서 빼면 된다. 조명이 고르면 영상의 평균을 먼저 빼도 된다. 대역폭이 넓은 필터가 필요하면 주파수를 로그 눈금으로 바꾼 축에서 Gaussian인 log-Gabor 함수를 쓰기도 한다. Field가 1987년에 제안했고, 로그 눈금에서 주파수 0은 무한히 멀리 있으므로 대역폭과 관계없이 $$H(\mathbf 0)=0$$이다.

## 대역폭과 방향 간격

응답이 절반이 되는 거리 $$\rho$$를 구한다.

$$e^{-2\pi^2\sigma^2\rho^2}=\frac12\;\Rightarrow\;\rho=\frac1{\pi\sigma}\sqrt{\frac{\ln2}{2}}\approx\frac{0.187}{\sigma}$$

줄무늬의 방향으로는 $$f-\rho$$부터 $$f+\rho$$까지 통과한다. 두 주파수의 비가 $$2^b$$이면 대역폭이 $$b$$옥타브라고 하고, $$\rho/f=(2^b-1)/(2^b+1)$$을 넣어 정리하면 $$\sigma$$가 정해진다.

$$\sigma f=\frac1\pi\sqrt{\frac{\ln2}{2}}\;\frac{2^b+1}{2^b-1}$$

$$b=1$$이면 $$\rho=f/3$$이고 $$\sigma f=0.562$$이다. 주기가 8픽셀인 무늬에는 $$\sigma=4.5$$가 된다. 대역폭을 옥타브로 고정하면 주기에 비례해서 kernel이 커지고, [wavelet 변환](/영상처리/2023/03/25/Wavelet-Transform/)처럼 모든 주기에서 같은 개수의 줄이 kernel에 들어간다.

방향의 간격도 같은 원으로 계산한다. 중심 주파수가 $$f$$로 같고 각도가 $$\Delta$$만큼 다른 두 필터의 한가운데는 각 중심에서 $$2f\sin(\Delta/4)$$만큼 떨어져 있다. 이 거리가 $$\rho$$가 되는 각도는 다음과 같다.

$$\Delta=4\arcsin\frac{\rho}{2f}=4\arcsin\frac16\approx38^\circ$$

실수 영상은 180°만 다루면 되므로 1옥타브 필터를 방향 다섯 개로 두면 어느 방향의 줄무늬에서도 응답이 절반 이상인 필터가 있다. 여섯 개이면 두 필터의 가운데에서 응답이 0.65이다. Jain과 Farrokhnia는 질감을 나누는 데 방향 네 개와 1옥타브 간격의 주파수를 썼다.

## 가로와 세로로 나누기

Gaussian의 폭이 모든 방향으로 같으면 줄무늬의 방향이 비스듬해도 kernel을 두 방향으로 나눌 수 있다. 정현파와 Gaussian이 모두 $$t_x$$의 함수와 $$t_y$$의 함수의 곱이기 때문이다.

$$h(\mathbf t)=g(t_x)e^{i2\pi f_xt_x}\cdot g(t_y)e^{i2\pi f_yt_y}$$

$$g$$에 cosine을 곱한 1차원 kernel을 $$c$$, sine을 곱한 것을 $$s$$로 쓰면 실수부와 허수부는 다음과 같다.

$$\begin{gathered}\mathrm{Re}\,h=c_x(t_x)\,c_y(t_y)-s_x(t_x)\,s_y(t_y)\\[4pt]\mathrm{Im}\,h=s_x(t_x)\,c_y(t_y)+c_x(t_x)\,s_y(t_y)\end{gathered}$$

$$\sigma=7.6$$이면 kernel이 63×63이고, 화소마다 곱셈이 7,938번에서 504번으로 줄어든다. 줄무늬 방향으로 길쭉한 Gaussian을 쓰면 가로와 세로 방향이 아닌 이상 이렇게 나누어지지 않는다.

$$\sigma$$가 크면 [재귀 Gaussian filter](/영상처리/2023/08/09/Recursive-Gaussian/)의 극 $$p$$를 $$n\ge0$$에서는 $$p\,e^{i2\pi f}$$, $$n\lt0$$에서는 $$p\,e^{-i2\pi f}$$로 바꾸면 된다. $$p^{\vert n\vert}$$에 $$e^{i2\pi fn}$$을 곱하는 것과 같다. 지수 세 쌍으로 $$\sigma=20$$, $$f=0.05$$인 kernel을 만들면 가장 큰 오차가 봉우리의 0.0005%였다.

```python
import cv2
import numpy as np


def gabor(img, sigma, f, theta):
    """주파수가 f이고 방향이 theta(라디안)인 복소수 Gabor 응답"""
    r = int(np.ceil(4 * sigma))
    t = np.arange(-r, r + 1)
    g = np.exp(-t**2 / (2 * sigma**2))
    g /= g.sum()
    a = 2 * np.pi * f * np.cos(theta) * t
    b = 2 * np.pi * f * np.sin(theta) * t

    def sep(p, q):
        return cv2.sepFilter2D(img, cv2.CV_64F, g * p, g * q)

    re = sep(np.cos(a), np.cos(b)) - sep(np.sin(a), np.sin(b))
    im = sep(np.sin(a), np.cos(b)) + sep(np.cos(a), np.sin(b))
    return re - 1j * im


# 가로와 세로 모두 주기가 8픽셀인 무늬. 반지름 12픽셀 안에서 세로줄이 약하다
rng = np.random.default_rng(0)
y, x = np.mgrid[:256, :256]
bad = np.hypot(x - 152, y - 110) < 12
img = 128 + np.where(bad, 8, 20) * np.cos(2 * np.pi * x / 8)
img = img + 20 * np.cos(2 * np.pi * y / 8) + rng.normal(0, 15, img.shape)

m = np.abs(gabor(img, 7.6, 1 / 8, 0))[40:-40, 40:-40]
med = np.median(m)
sd = 1.4826 * np.median(np.abs(m - med))
row, col = np.unravel_index(m.argmin(), m.shape)
print(f"median {med:.2f}, sd {sd:.2f}")
print(f"minimum {m.min():.2f} at x={col + 40}, y={row + 40}, "
      f"{(med - m.min()) / sd:.1f} sd")

# OpenCV의 kernel과 비교
cat = cv2.imread("cat.webp", 0).astype(np.float64)
k = cv2.getGaborKernel((41, 41), 5, np.deg2rad(35), 9, 1, 0)
s = np.exp(-np.arange(-20, 21) ** 2 / 50).sum() ** 2
d = gabor(cat, 5, 1 / 9, np.deg2rad(35)).real - cv2.filter2D(cat, -1, k / s)
print(f"max difference {np.abs(d).max():.1e}")
```

```
median 9.97, sd 0.44
minimum 5.82 at x=151, y=108, 9.4 sd
max difference 1.2e-14
```

결함의 중심은 (152, 110)이고, 응답이 가장 작은 위치는 두 픽셀쯤 떨어져 있다. OpenCV의 kernel로 계산한 실수부와는 부동소수점 오차만큼 다르다.

## 결함에 맞는 σ

$$\sigma$$가 크면 잡음이 줄지만 결함 바깥의 정상 무늬까지 평균에 들어간다. 반지름이 $$r$$인 결함 안에서 진폭이 $$\Delta A$$만큼 줄었을 때 결함의 가운데에서 응답이 줄어드는 양은 다음과 같다.

$$\frac{\Delta A}2\int_{\Vert\mathbf t\Vert\lt r}g(\mathbf t)\,d\mathbf t=\frac{\Delta A}2\left(1-e^{-r^2/(2\sigma^2)}\right)$$

표준편차가 $$\sigma_n$$인 잡음의 응답은 복소수이고 분산의 합이 $$\sigma_n^2\int g^2=\sigma_n^2/(4\pi\sigma^2)$$이다. 무늬의 응답보다 잡음이 훨씬 작으면 두 성분 가운데 무늬의 응답과 나란한 쪽만 $$\vert R\vert$$를 바꾼다. 분산은 절반이고 표준편차는 $$\sigma_n/(\sqrt{8\pi}\,\sigma)$$이다. 둘을 나누면 신호 대 잡음비가 된다.

$$\mathrm{SNR}=\frac{\sqrt{8\pi}\,\Delta A}{2\sigma_n}\,\sigma\left(1-e^{-r^2/(2\sigma^2)}\right)$$

$$s=r^2/(2\sigma^2)$$으로 놓고 $$\sigma$$로 미분하면 $$e^s=1+2s$$가 되고, 해는 $$s=1.256$$이다.

$$\sigma=\frac{r}{\sqrt{2s}}\approx0.63r$$

[Gaussian filter](/영상처리/2023/05/10/Gaussian-Filter/)에서 점수 지도의 결함을 찾을 때와 같은 값이다. 무늬를 진폭으로 바꾼 뒤에는 밝기의 결함과 같은 문제가 되기 때문이다.

{% include plot.html src="gabor/snr" w=736 h=290 mw=350 mh=320 alt="σ에 따른 결함의 신호 대 잡음비. 식의 값은 σ가 7.6일 때 10.8로 가장 크고, 평균을 뺀 측정값도 식을 따라간다. 평균을 빼지 않으면 σ가 3일 때 0.6, 4일 때 5.8로 식보다 훨씬 작다" text="반지름이 12픽셀인 결함을 난수를 바꿔 2,000번씩 측정했다. 진폭은 20에서 8로 줄고 잡음의 표준편차는 15이다." %}

평균을 뺀 결과는 식보다 최대 3% 작다. 반지름이 12픽셀인 원 안의 화소가 437개로 넓이 $$\pi r^2=452$$보다 적은 영향이다. 평균을 빼지 않으면 $$\sigma=3$$에서 0.6밖에 되지 않는다. $$\sigma f=0.375$$여서 응답 10에 밝기 때문에 생긴 8.0이 더해지고, 무늬의 위상에 따라 $$\vert R\vert$$가 2에서 18까지 바뀐다.

같은 무늬에서 $$\sigma=7.6$$으로 계산한 다른 값과 비교하면 다음과 같다.

| 값 | 정상 | 결함 | 표준편차 | SNR |
|---|---|---|---|---|
| 평균 밝기 | 128.0 | 128.0 | 0.55 | 0 |
| 분산 | 624 | 507 | 25.1 | 4.7 |
| $$\vert R\vert$$ | 10.0 | 5.8 | 0.39 | 10.7 |

분산에는 가로줄과 잡음의 분산도 들어 있어서 세로줄의 변화가 작아 보인다. 검사할 무늬의 주기를 알고 있으면 $$\sigma$$를 찾으려는 결함 반지름의 0.63배로 정하고, 그 값이 주기의 절반보다 작을 때 평균을 먼저 빼면 된다.

## 응답 두 개로 주파수 구하기

무늬의 실제 주파수 $$f_0$$이 필터의 중심에서 벗어나면 응답이 $$\frac A2e^{-2\pi^2\sigma^2(f_0-f)^2}$$으로 줄어든다. 진폭 $$A$$를 모르므로 응답 하나로는 $$f_0$$을 구할 수 없지만, 중심이 다른 두 필터의 비에서는 $$A$$가 지워진다.

$$\begin{aligned}\ln\frac{\vert R_2\vert}{\vert R_1\vert}&=2\pi^2\sigma^2\left[(f_0-f_1)^2-(f_0-f_2)^2\right]\\[4pt]&=2\pi^2\sigma^2(f_2-f_1)(2f_0-f_1-f_2)\end{aligned}$$

$$f_0$$에 대해 풀면 다음 식이 된다.

$$f_0=\frac{f_1+f_2}2+\frac{\ln(\vert R_2\vert/\vert R_1\vert)}{4\pi^2\sigma^2(f_2-f_1)}$$

```python
def frequency(img, sigma, f1, f2, theta):
    """주파수가 f1, f2인 두 응답의 비로 화소마다 주파수를 구한다"""
    img = img - img.mean()
    r1 = np.abs(gabor(img, sigma, f1, theta))
    r2 = np.abs(gabor(img, sigma, f2, theta))
    c = 4 * np.pi**2 * sigma**2 * (f2 - f1)
    return (f1 + f2) / 2 + np.log(r2 / r1) / c


y, x = np.mgrid[:400, :400]
for f0 in (0.11, 0.125, 0.14):
    wave = 128 + 20 * np.cos(2 * np.pi * f0 * x)
    noisy = wave + rng.normal(0, 15, wave.shape)
    est = frequency(noisy, 6, 0.11, 0.14, 0)[40:-40, 40:-40]
    print(f"{f0:.3f}: {est.mean():.4f} +- {est.std():.4f}")
```

```
0.110: 0.1100 +- 0.0016
0.125: 0.1250 +- 0.0010
0.140: 0.1400 +- 0.0017
```

잡음의 표준편차가 15이고 무늬의 진폭이 20인데 주파수의 오차는 0.001~0.002이다. 필터에 들어가는 범위를 $$\pm3\sigma$$인 36픽셀로 보면 같은 길이의 DFT는 주파수 간격이 0.028이므로, 응답의 비로 구한 값이 훨씬 세밀하다. 주파수 0.125의 오차를 주기로 바꾸면 8픽셀에서 0.06픽셀이다.

이 식은 통과 대역에 줄무늬가 하나만 있을 때 맞는다. 무늬가 필터의 방향에서 $$\delta$$만큼 기울어 있으면 두 응답이 같은 비율로 줄어 $$f_0\cos\delta$$가 나온다. 5° 기울면 0.4% 작다.

## ResNet-50의 첫 층

자연 영상으로 학습한 CNN의 첫 층에는 줄무늬 모양의 필터가 많다. 얼마나 Gabor 함수에 가까운지 ImageNet으로 학습된 ResNet-50의 7×7 필터 64개로 계산했다. 가중치는 timm에서 공개한 것이고 "ResNet strikes back" 논문의 학습 방법을 쓴 모델이다.

필터는 3×7×7이므로 색 방향과 공간 방향으로 나누는 SVD를 먼저 적용했다. 첫째 성분이 에너지의 98.8%(중앙값)를 차지하므로 필터 하나를 7×7 무늬 하나로 볼 수 있다. 여기에 위치, 방향, 주파수, 위상, 두 방향의 폭, 진폭을 바꿔 가며 Gabor 함수를 최소제곱으로 맞췄다.

{% include plot.html src="gabor/conv" w=736 h=240 mw=350 mh=460 alt="ResNet-50 첫 층의 필터 여덟 개와 각각에 맞춘 Gabor 함수. 방향과 줄의 간격이 서로 다르고 두 그림이 거의 같다" text="학습된 필터(위)와 맞춘 Gabor 함수(아래). 숫자는 결정계수이다." %}

결정계수의 중앙값은 0.98이고 64개 가운데 59개가 0.9를 넘는다. 화소 49개에 변수 여덟 개를 맞춘 것이라 우연히 높게 나올 수도 있어서, 난수로 만든 7×7 필터 40개에도 같은 계산을 했다. 중앙값은 0.32이고 가장 높은 값이 0.50이었다.

결정계수가 0.8을 넘고 $$\sigma f$$가 0.25보다 커서 줄무늬가 보이는 필터는 49개이다. 대역폭의 중앙값은 1.3옥타브이고 방향은 고르게 퍼져 있다. 두 방향의 폭은 거의 같아서 비의 중앙값이 1.02이다. 앞에서 폭이 같은 Gabor filter는 두 방향으로 나눈 kernel 두 개의 합이라고 했으므로 7×7 행렬로 보면 rank가 2여야 한다. 실제로 특이값 두 개가 에너지의 99.2%(중앙값)를 차지했고, 난수 필터에서는 69%였다. 나머지 15개 가운데 8개는 밝기보다 색의 차이에 반응하는 필터이고, 7개는 줄이 반복되지 않거나 Gabor 함수로 잘 맞지 않는 필터이다.

Olshausen과 Field는 1996년에 자연 영상의 작은 조각을 적은 수의 성분으로 표현하도록 학습하면 방향과 주파수가 제한된 줄무늬 모양이 나온다는 것을 보였다. 분류를 목적으로 학습한 CNN에서도 비슷한 모양이 나오므로, 첫 층의 모양은 과제보다 영상의 통계에 더 영향을 받는 것으로 보인다. 주기가 정해진 무늬를 검사하는 모델이라면 첫 층이 그 주파수를 통과시키는지 이 방법으로 확인할 수 있다.

## 정리

- Gabor filter의 주파수 응답은 고르려는 주파수에 중심을 둔 Gaussian이고, 실수부와 허수부의 크기를 구하면 위상과 관계없이 $$A/2$$가 나온다.
- 1옥타브 대역폭은 $$\sigma f=0.562$$이다. $$\sigma f$$가 0.5보다 작으면 평균 밝기를 빼야 한다.
- 결함의 반지름이 $$r$$이면 $$\sigma=0.63r$$에서 신호 대 잡음비가 가장 크고, 측정값과 식의 차이는 3% 정도였다.
- 중심이 다른 두 응답의 비로 무늬의 주파수를 구할 수 있다.
- ResNet-50 첫 층의 필터는 대부분 폭이 1.3옥타브 정도인 Gabor 함수로 설명된다.

## 참고 문헌

- D. Gabor, [Theory of communication. Part 1: The analysis of information](https://doi.org/10.1049/ji-3-2.1946.0074), Journal of the Institution of Electrical Engineers, Part III 93(26), 429-441, 1946
- J. G. Daugman, [Uncertainty relation for resolution in space, spatial frequency, and orientation optimized by two-dimensional visual cortical filters](https://doi.org/10.1364/JOSAA.2.001160), Journal of the Optical Society of America A 2(7), 1160-1169, 1985
- D. J. Field, [Relations between the statistics of natural images and the response properties of cortical cells](https://doi.org/10.1364/JOSAA.4.002379), Journal of the Optical Society of America A 4(12), 2379-2394, 1987
- A. K. Jain, F. Farrokhnia, [Unsupervised texture segmentation using Gabor filters](https://doi.org/10.1016/0031-3203(91)90143-S), Pattern Recognition 24(12), 1167-1186, 1991
- B. A. Olshausen, D. J. Field, [Emergence of simple-cell receptive field properties by learning a sparse code for natural images](https://doi.org/10.1038/381607a0), Nature 381, 607-609, 1996
- R. Wightman, H. Touvron, H. Jégou, [ResNet strikes back: An improved training procedure in timm](https://arxiv.org/abs/2110.00476), arXiv, 2021
- OpenCV, [getGaborKernel](https://docs.opencv.org/4.x/d4/d86/group__imgproc__filter.html)
