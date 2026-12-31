---
layout: post
title: "[영상처리] Gaussian Filter"
date: 2023-05-10 12:31:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Filtering
  - Gaussian Filter
excerpt: "Gaussian을 회전 대칭과 분리 가능성, 분산의 합, 확산 방정식에서 차례로 유도했다. kernel을 자를 때 줄어드는 σ와, 잡음의 크기에 맞는 σ를 구하는 식도 정리했다."
math: true
redirect_from:
  - /영상처리/2026/01/27/Gaussian-Filter/
---

## 소개

Gaussian filter는 함수 한 줄로 쓸 수 있지만 $$\sigma$$가 같아도 결과가 다를 수 있다. 아래 그림은 고양이 사진에 `cv2.GaussianBlur`로 $$\sigma=5$$를 적용한 결과이다. Kernel의 크기만 바꾸었다.

{% include plot.html src="gaussian/ksize" w=736 h=215 mw=350 mh=400 alt="고양이 사진과 σ=5인 Gaussian filter를 kernel 크기 5×5, 15×15, 자동으로 적용한 결과. 5×5는 거의 흐려지지 않고 자동으로 정한 크기에서는 눈의 윤곽이 사라진다" text="\(\sigma=5\)는 같고 kernel의 크기만 다르다. (0, 0)은 \(\sigma\)에 맞추어 크기를 정하라는 뜻이다." %}

5×5 kernel의 실제 표준편차는 5가 아니라 1.39이다. 이 글에서는 Gaussian을 쓰는 이유를 유도하고, 픽셀에서 계산할 때 생기는 차이를 식으로 정리한다. 확인한 내용은 다음과 같다.

1. 회전해도 모양이 같고 가로와 세로로 나누어 계산할 수 있는 kernel은 Gaussian뿐이다.
2. 필터를 이어서 적용하면 분산이 더해진다. 평균 필터를 세 번 적용하면 Gaussian에 가까워지고, 계산 시간은 $$\sigma$$에 거의 영향을 받지 않는다.
3. $$\sigma$$가 0.5보다 작으면 흔히 쓰는 방법으로 만든 kernel의 실제 표준편차가 $$\sigma$$보다 작다. $$\sigma=0.3$$이면 0.09이다.
4. 잡음 제거에 가장 좋은 $$\sigma$$는 잡음의 크기의 2/3제곱에 비례한다. 잡음이 있는 영상만으로 계산한 $$\sigma$$를 쓰면 PSNR이 가장 높은 값보다 최대 0.1 dB 낮았다.
5. 이상 점수 지도에 $$\sigma=4$$를 적용하면 반지름이 2픽셀인 결함의 점수는 12%만 남는다.

## 회전 대칭과 분리

모든 방향으로 똑같이 흐려지려면 kernel의 값이 중심에서의 거리로만 정해져야 한다. 크기가 $$K\times K$$인 kernel을 가로와 세로로 나눌 수 있으면 화소마다 곱셈이 $$K^2$$번에서 $$2K$$번으로 줄어든다. 두 조건을 식으로 쓰면 다음과 같다.

$$k(x,y)=p(x^2+y^2)=a(x)\,b(y)$$

$$y=0$$과 $$x=0$$을 각각 넣으면 $$p(x^2)=a(x)b(0)$$, $$p(y^2)=a(0)b(y)$$이다. 두 식을 곱한다.

$$p(x^2)\,p(y^2)=p(0)\,p(x^2+y^2)$$

$$q(s)=\ln\left(p(s)/p(0)\right)$$로 놓으면 $$q(s+t)=q(s)+q(t)$$이다. 이 식을 만족하는 연속 함수는 $$q(s)$$가 $$s$$에 비례하는 것뿐이다. 합이 유한하려면 비례 상수가 음수여야 하므로 $$-1/(2\sigma^2)$$으로 놓고 적분을 1로 맞춘다.

$$k(x,y)=\frac{1}{2\pi\sigma^2}\,e^{-\frac{x^2+y^2}{2\sigma^2}}$$

정사각형 평균 필터는 나눌 수 있지만 회전 대칭이 아니다. 원판 모양의 kernel은 회전 대칭이지만 나눌 수 없다. 2048×2048 영상에 9×9 kernel을 적용하는 시간은 나누어 계산하면 5.5 ms, 그대로 계산하면 15.2 ms였다. 이 글의 시간은 모두 CPU 스레드 하나로 측정했다.

## 분산의 합과 평균 필터

[합성곱 정리](/영상처리/2023/02/18/Convolution-Theorem/)에 따르면 필터를 이어서 적용할 때 응답은 곱해진다. 로그를 취하면 더해진다. 합이 1이고 대칭인 kernel의 응답을 $$u=0$$에서 전개한다.

$$\ln H(u)=-\frac{\kappa_2}{2}(2\pi u)^2+\frac{\kappa_4}{24}(2\pi u)^4-\cdots$$

$$\kappa_2$$는 분산이고 $$\kappa_4=E[n^4]-3\kappa_2^2$$이다. $$E$$는 kernel의 값을 확률로 보고 계산한 평균이다. 응답을 곱하면 $$\kappa_2$$끼리, $$\kappa_4$$끼리 더해진다. 그러므로 어떤 필터를 이어서 적용해도 분산은 더해진다. $$\sigma_1$$과 $$\sigma_2$$인 Gaussian을 이어서 적용하면 $$\sqrt{\sigma_1^2+\sigma_2^2}$$인 Gaussian이다. 이미 $$\sigma_1$$로 흐려진 영상을 $$\sigma_2$$로 만들려면 $$\sqrt{\sigma_2^2-\sigma_1^2}$$을 적용한다.

Gaussian은 $$\kappa_2$$를 뺀 나머지가 모두 0이다. 크기가 $$w$$인 평균 필터는 $$\kappa_2=(w^2-1)/12$$, $$\kappa_4=-(w^4-1)/120$$이다. $$n$$번 적용했을 때 Gaussian과 다른 정도는 다음 비율로 나타낼 수 있다.

$$\frac{n\kappa_4}{(n\kappa_2)^2}=-\frac{6}{5n}\,\frac{w^2+1}{w^2-1}$$

반복할수록 $$1/n$$로 0에 가까워진다. 2차원에서 $$\kappa_4$$의 항은 $$u^4+v^4$$에 비례하므로 회전 대칭이 아니다. 그래서 아래 그림에서도 반복할수록 등고선이 원에 가까워진다.

{% include plot.html src="gaussian/box" w=736 h=215 mw=350 mh=400 alt="평균 필터를 한 번, 두 번, 세 번 적용한 kernel과 Gaussian의 등고선. 한 번은 정사각형, 두 번은 가운데가 마름모 모양이고 세 번이면 원에 가깝다" text="표준편차를 20에 맞춘 평균 필터를 반복한 kernel과 Gaussian. 선은 최댓값의 10, 30, 50, 70, 90%이다." %}

평균 필터는 창을 한 칸 옮길 때 들어온 값을 더하고 나간 값을 빼면 되므로 계산량이 크기와 관계없다. 크기는 홀수여야 하므로 원하는 분산에 맞추어 $$w$$와 $$w+2$$를 섞는다. $$n$$번 중에서 $$w$$를 쓰는 횟수 $$m$$은 분산의 합을 $$\sigma^2$$으로 놓은 식에서 나온다.

$$m=\frac{n(w+2)^2-n-12\sigma^2}{4w+4}$$

반올림하면 $$\sigma=5$$이고 $$n=3$$일 때 크기는 9, 9, 11이다. Kovesi가 2010년에 정리한 방법이다. 아래 표의 시간은 2048×2048 `float32` 영상에서, PSNR은 나무 사진에서 Gaussian filter의 결과와 비교해 구했다.

| $$\sigma$$ | 2 | 5 | 10 | 20 | 50 |
|---|---|---|---|---|---|
| Gaussian (ms) | 9.5 | 22.8 | 53.9 | 114 | 648 |
| 평균 3번 (ms) | 11.3 | 25.9 | 27.1 | 29.7 | 38.5 |
| FFT (ms) | 79.5 | 104 | 95.8 | 131 | 137 |
| 평균 3번의 PSNR (dB) | 63.1 | 69.2 | 67.3 | 64.2 | 60.8 |

$$\sigma$$가 10 이상이면 평균 필터 세 번이 가장 빠르다. 나무 사진에서는 Gaussian과의 차이가 8비트로 반올림할 때의 오차(58.9 dB)보다 작다. 에지가 많은 영상에서는 차이가 커진다. 아래 구현에서 사용한 camera 영상은 $$\sigma=20$$에서 56.3 dB이다.

## 확산 방정식과 픽셀의 Gaussian

$$t=\sigma^2$$으로 놓고 $$t$$를 늘리면서 흐려지는 영상을 $$L(x,t)$$라고 한다. 스펙트럼은 $$F(u)e^{-2\pi^2u^2t}$$이다. $$t$$로 미분하면 $$-2\pi^2u^2$$이 곱해지고, 이것은 $$\frac12(i2\pi u)^2$$이므로 $$x$$로 두 번 미분한 것의 절반이다.

$$\frac{\partial L}{\partial t}=\frac12\,\frac{\partial^2L}{\partial x^2}$$

Gaussian filter는 확산 방정식을 시간 $$t$$만큼 푸는 것과 같다. 픽셀에서는 두 번 미분하는 대신 이웃한 값과의 차이를 사용한다.

$$\frac{dL[n]}{dt}=\frac{L[n-1]-2L[n]+L[n+1]}{2}$$

오른쪽의 응답은 $$\cos(2\pi u)-1$$이다. 그러므로 $$t$$만큼 진행한 필터의 응답은 다음과 같다.

$$H(u)=e^{t(\cos2\pi u-1)}$$

역변환하면 kernel은 $$T[n;t]=e^{-t}I_n(t)$$이다. $$I_n(t)$$는 $$e^{t\cos2\pi u}$$의 $$n$$번째 푸리에 계수이고 수정 Bessel 함수라고 한다. Lindeberg가 1990년에 제안한 이산 Gaussian이다. 지수에 $$t$$가 있으므로 이어서 적용하면 $$t$$가 더해지고, 분산은 정확히 $$t$$이다.

시간도 $$\frac12$$씩 나누어 차분으로 계산하면 kernel은 $$(1,2,1)/4$$가 된다. 두 번 적용하면 $$(1,4,6,4,1)/16$$이고 표준편차는 1이다. OpenCV에서 크기를 5, $$\sigma$$를 0으로 지정할 때 사용하는 kernel이 이것이다.

흔히 쓰는 방법은 Gaussian을 정수 위치에서 뽑고 합을 1로 맞추는 것이다. [표본화와 Aliasing](/영상처리/2023/01/26/Sampling-and-Aliasing/)에서 본 것처럼 이때의 응답은 원래 응답을 1 간격으로 옮겨 더한 것이다. 가장 가까운 두 개만 더하고 $$u=0$$에서 두 번 미분하면 분산은 다음과 같다.

$$\sigma^2\left(1-\frac{8\pi^2\sigma^2\varepsilon}{1+2\varepsilon}\right),\qquad\varepsilon=e^{-2\pi^2\sigma^2}$$

{% include plot.html src="gaussian/discrete" w=736 h=300 mw=350 mh=560 alt="σ가 0.6일 때 표본으로 만든 kernel과 이산 Gaussian의 응답, 그리고 σ에 따른 실제 표준편차. 표본으로 만든 kernel은 σ가 0.5보다 작아지면 실제 표준편차가 급격히 작아진다" text="정수 위치에서 뽑은 Gaussian(표본)과 이산 Gaussian의 비교." %}

$$\sigma$$가 0.7 이상이면 표준편차의 차이가 0.2% 이하이다. 0.5이면 0.464, 0.3이면 0.088이 된다. 표본의 가운데 값만 크고 옆의 값이 거의 0이어서 필터를 적용하지 않은 것과 비슷하다. 작은 $$\sigma$$를 여러 번 나누어 적용할 때는 이산 Gaussian을 써야 분산이 맞는다.

## Kernel을 자를 때의 오차

Gaussian은 끝이 없으므로 $$\pm c\sigma$$에서 자르고 합을 다시 1로 맞춘다. 표준 정규 분포의 밀도를 $$\phi$$, 누적 분포를 $$\Phi$$라고 하면 부분적분으로 분산을 구할 수 있다.

$$\int_{-c}^{c}z^2\phi(z)\,dz=2\Phi(c)-1-2c\,\phi(c)$$

합인 $$2\Phi(c)-1$$로 나누면 잘린 kernel의 분산이 나온다.

$$\frac{\sigma_c^2}{\sigma^2}=1-\frac{2c\,\phi(c)}{2\Phi(c)-1}$$

크기가 $$K$$인 kernel은 $$c=K/(2\sigma)$$로 놓는다.

{% include plot.html src="gaussian/truncate" w=736 h=300 mw=350 mh=560 alt="σ가 5인 kernel을 5×5, 15×15, 31×31로 잘랐을 때의 응답과, kernel 크기를 σ로 나눈 값에 따른 실제 σ의 비율. 5×5의 응답은 0.29에서 음수이고, 식은 실제 kernel에서 잰 값과 일치한다" text="자른 kernel의 응답과 실제 표준편차. 점은 \(\sigma\)가 2, 5, 10일 때 OpenCV의 getGaussianKernel로 만든 값이다." %}

$$\sigma=5$$일 때 실제 표준편차는 다음과 같다.

| kernel 크기 | 5 | 9 | 15 | 21 | 31 | 41 |
|---|---|---|---|---|---|---|
| 실제 $$\sigma$$ | 1.39 | 2.45 | 3.71 | 4.50 | 4.95 | 5.00 |

응답의 모양도 달라진다. 5×5는 평균 필터에 가깝고 $$u=0.29$$에서 응답이 $$-0.23$$이다. 이 주파수의 줄무늬는 없어지지 않고 밝은 곳과 어두운 곳이 바뀌어 남는다.

크기를 $$6\sigma$$로 하면 $$\sigma$$가 1.3% 줄고, $$8\sigma$$로 하면 0.05% 줄어든다. OpenCV는 크기를 (0, 0)으로 지정했을 때 8비트 영상에서는 $$6\sigma$$, 다른 형식에서는 $$8\sigma$$에 맞춘다. $$\sigma=10$$을 적용한 에지에서 표준편차를 재면 8비트는 9.90, `float32`는 10.00이다. SciPy와 scikit-image의 기본값은 $$8\sigma$$이다. Pillow의 `GaussianBlur`는 평균 필터를 세 번 적용한다.

## 잡음의 크기와 σ

픽셀마다 독립인 잡음의 표준편차가 $$\sigma_n$$이면 필터를 적용한 뒤의 분산은 kernel의 제곱합을 곱한 값이다. Gaussian의 제곱합은 $$1/(4\pi\sigma^2)$$이므로 $$\sigma$$를 두 배로 늘리면 분산은 1/4이 된다. 대신 에지가 흐려진다. 밝기 차이가 $$A$$인 에지가 흐려져 생기는 제곱 오차를 에지에 수직인 방향으로 적분한다.

$$\begin{aligned}2A^2\sigma\int_0^\infty\left(1-\Phi(z)\right)^2dz&=\frac{\sqrt2-1}{\sqrt\pi}\,A^2\sigma\\[4pt]&\approx0.234\,A^2\sigma\end{aligned}$$

흐려져 생기는 오차는 $$\sigma$$에 비례한다. 비례 상수를 화소마다 평균한 값을 $$B$$라고 하면 전체 오차는 다음과 같다.

$$\mathrm{MSE}(\sigma)=B\sigma+\frac{\sigma_n^2}{4\pi\sigma^2}$$

$$\sigma$$로 미분해 0으로 놓으면 가장 좋은 $$\sigma$$가 나온다.

$$\sigma^*=\left(\frac{\sigma_n^2}{2\pi B}\right)^{1/3}$$

잡음이 8배 커지면 $$\sigma$$는 4배가 되어야 한다. $$B$$는 에지가 많고 밝기 차이가 클수록 크다. 원본에 $$\sigma=2$$를 적용하고 제곱 오차를 2로 나누어 구하면 고양이 사진은 29.9, 나무 사진은 10.3이다.

{% include plot.html src="gaussian/tradeoff" w=736 h=310 mw=350 mh=580 alt="고양이와 나무 사진에 표준편차 10, 25, 50인 잡음을 더하고 σ를 바꾸며 잰 PSNR. 유도한 σ를 나타내는 점이 여섯 곡선의 꼭대기 가까이에 있다" text="\(\sigma\)에 따른 PSNR. 점은 유도한 식으로 구한 \(\sigma^*\)이다." %}

여섯 경우 모두 $$\sigma^*$$의 PSNR과 가장 높은 PSNR의 차이가 0.15 dB보다 작았다. 원본이 없어도 $$B$$를 구할 수 있다. 잡음이 있는 영상 $$y$$와 흐리게 만든 영상의 차이에는 잡음이 $$\sigma_n^2\left(1-2k[0]+\sum k^2\right)$$만큼 들어 있고, Gaussian에서는 $$\sigma_n^2\left(1-3/(4\pi\sigma^2)\right)$$이다. 이것을 빼고 $$\sigma$$로 나누면 $$B$$이다. 잡음의 표준편차가 25일 때 두 사진에서 추정한 값은 30.9와 10.6이었다.

## 구현

세 가지 방법으로 kernel을 만들어 실제 표준편차를 비교한다. `ive`는 $$e^{-t}I_n(t)$$를 계산하는 함수이다.

```python
import cv2
import numpy as np
from scipy.special import ive
from scipy.stats import norm

def spread(k):
    n = np.arange(len(k)) - len(k) // 2
    return np.sqrt(np.sum(k * n ** 2) / np.sum(k))

n = np.arange(-30, 31)
for sigma in (0.3, 0.5, 1.0):
    sampled = np.exp(-n ** 2 / (2 * sigma ** 2))
    discrete = ive(np.abs(n), sigma ** 2)
    print(f"sigma {sigma}: sampled {spread(sampled):.3f},",
          f"discrete {spread(discrete):.3f}")

def truncated(size, sigma):
    c = size / (2 * sigma)
    area = 2 * norm.cdf(c) - 1
    return sigma * np.sqrt(1 - 2 * c * norm.pdf(c) / area)

for size in (5, 15, 31):
    k = cv2.getGaussianKernel(size, 5).ravel()
    print(f"size {size}: measured {spread(k):.2f},",
          f"formula {truncated(size, 5):.2f}")
```

```
sigma 0.3: sampled 0.088, discrete 0.300
sigma 0.5: sampled 0.464, discrete 0.500
sigma 1.0: sampled 1.000, discrete 1.000
size 5: measured 1.39, formula 1.42
size 15: measured 3.71, formula 3.71
size 31: measured 4.95, formula 4.95
```

평균 필터 세 번으로 계산하고 Gaussian과 비교한다.

```python
from skimage import data

def box_sizes(sigma, n=3):
    w = int(np.sqrt(12 * sigma ** 2 / n + 1))
    w -= 1 - w % 2
    m = round((n * (w + 2) ** 2 - n - 12 * sigma ** 2) / (4 * w + 4))
    return [w] * m + [w + 2] * (n - m)

def box_gaussian(x, sigma):
    for w in box_sizes(sigma):
        x = cv2.blur(x, (w, w))
    return x

def psnr(a, b):
    return 10 * np.log10(255 ** 2 / np.mean((a - b) ** 2))

x = data.camera().astype(np.float32)
for sigma in (5, 20):
    g = cv2.GaussianBlur(x, (0, 0), sigma)
    print(f"sigma {sigma}: boxes {box_sizes(sigma)},",
          f"{psnr(box_gaussian(x, sigma), g):.1f} dB")
```

```
sigma 5: boxes [9, 9, 11], 58.8 dB
sigma 20: boxes [39, 39, 41], 56.3 dB
```

다음은 잡음이 있는 영상만으로 $$\sigma^*$$를 구하는 함수이다. 잡음의 표준편차는 안다고 가정한다.

```python
def best_sigma(y, noise, s=2.0):
    diff = np.mean((y - cv2.GaussianBlur(y, (0, 0), s)) ** 2)
    leak = noise ** 2 * (1 - 3 / (4 * np.pi * s ** 2))
    B = max(diff - leak, 1e-6) / s
    return (noise ** 2 / (2 * np.pi * B)) ** (1 / 3)

rng = np.random.default_rng(0)
for noise in (10, 25, 50):
    y = x + rng.normal(0, noise, x.shape).astype(np.float32)
    s = best_sigma(y, noise)
    grid = np.arange(0.4, 4, 0.05)
    score = [psnr(cv2.GaussianBlur(y, (0, 0), t), x) for t in grid]
    print(f"noise {noise}: sigma {s:.2f}",
          f"{psnr(cv2.GaussianBlur(y, (0, 0), s), x):.2f} dB,",
          f"best {grid[np.argmax(score)]:.2f} {max(score):.2f} dB")
```

```
noise 10: sigma 0.58 31.26 dB, best 0.55 31.24 dB
noise 25: sigma 1.06 27.26 dB, best 1.00 27.27 dB
noise 50: sigma 1.69 24.95 dB, best 1.60 24.96 dB
```

## 모델을 만들 때 주의할 점

Augmentation에서는 kernel 크기와 $$\sigma$$의 범위를 함께 정해야 한다. PyTorch 문서의 예제는 `GaussianBlur(kernel_size=(5, 9), sigma=(0.1, 5.))`이다. $$\sigma=5$$가 뽑혀도 실제 표준편차는 크기가 5인 방향에서 1.39, 9인 방향에서 2.45이다. 0.3보다 작은 값이 뽑히면 거의 바뀌지 않는다. 원하는 가장 큰 $$\sigma$$의 여섯 배보다 큰 홀수를 크기로 정하면 된다.

이상 탐지에서는 점수 지도에 Gaussian filter를 적용하는 경우가 많다. PatchCore 논문은 $$\sigma=4$$를 쓰고 이 값을 최적화하지 않았다고 적었다. 반지름이 $$r$$이고 점수가 일정한 원 모양의 결함에 적용하면 가운데 값은 다음과 같다.

$$\int_0^r\frac{\rho}{\sigma^2}\,e^{-\rho^2/(2\sigma^2)}d\rho=1-e^{-r^2/(2\sigma^2)}$$

$$\sigma=4$$이면 반지름이 2, 4, 8픽셀인 결함의 점수가 12%, 39%, 86%로 줄어든다. 잡음의 표준편차는 $$\sigma_n/(2\sqrt\pi\,\sigma)$$로 줄어들므로, 둘의 비가 가장 큰 $$\sigma$$를 구하면 $$0.63r$$이다.

{% include plot.html src="gaussian/defect" w=736 h=215 mw=350 mh=400 alt="반지름이 2, 4, 8픽셀인 결함 세 개가 있는 점수 지도와 σ가 1.3, 2.6, 4인 Gaussian filter를 적용한 결과. σ가 4이면 가장 작은 결함이 보이지 않고 중간 크기의 결함도 흐려진다" text="점수가 모두 1인 결함 세 개와 표준편차가 0.3인 잡음. 반지름은 위에서부터 2, 4, 8픽셀이다." %}

잡음만 있는 96×96 지도와 결함이 있는 지도를 400장씩 만들고 최댓값으로 구분했다. 결함의 점수는 반지름에 반비례하게 정했다. 숫자는 AUROC이다.

| 결함의 반지름 | 2 | 4 | 8 |
|---|---|---|---|
| $$\sigma=1.3$$ | 0.893 | 0.826 | 0.678 |
| $$\sigma=2.6$$ | 0.714 | 0.916 | 0.846 |
| $$\sigma=4$$ | 0.583 | 0.856 | 0.930 |
| 1.3, 2.6, 5의 최댓값 | 0.852 | 0.882 | 0.888 |

마지막 행은 세 결과를 각각 잡음의 표준편차로 나눈 뒤 최댓값을 구한 것이다. 결함의 크기를 모를 때는 $$\sigma$$ 하나보다 안정적이다. 실제 점수 지도의 잡음은 이웃 화소끼리 비슷하므로 값은 달라질 수 있다.

점수 지도를 합성곱 층으로 흐리게 하면 경계도 확인해야 한다. 바깥을 0으로 채우면 $$\sigma=4$$일 때 가장자리의 점수는 0.55배, 모서리는 0.30배가 된다. 경계를 뒤집어 이어 붙이면 이런 차이가 없다.

Keypoint 모델은 정답 위치에 Gaussian을 그린 heatmap을 학습한다. 최댓값의 위치만 쓰면 정수로 반올림되어 평균 0.38픽셀의 오차가 생기고, heatmap이 입력의 1/4 크기이면 원본에서 1.5픽셀이다. Gaussian의 로그는 이차식이므로 이웃한 세 값 $$p_-$$, $$p_0$$, $$p_+$$로 꼭짓점을 정확히 구할 수 있다.

$$\delta=\frac{\ln p_+-\ln p_-}{2\left(2\ln p_0-\ln p_+-\ln p_-\right)}$$

예측한 heatmap이 Gaussian 모양일 때 정확하다. 인체 자세 추정의 DARK가 이 방법을 2차원으로 사용한다.

## 정리

Gaussian은 회전 대칭과 분리 가능성을 함께 만족하는 유일한 kernel이고, 필터를 반복할 때 가까워지는 모양이며, 확산 방정식의 해이다. 픽셀에서는 $$\sigma$$가 작을 때 표본의 간격 때문에, $$\sigma$$에 비해 kernel이 작을 때 잘린 부분 때문에 실제 표준편차가 달라진다. 가장 좋은 $$\sigma$$는 잡음의 크기와 에지의 양으로 정해진다.

Gaussian을 미분하면 밝기가 바뀌는 위치와 방향을 구할 수 있다. 미분 필터는 따로 정리한다.

## 참고 문헌

- J. J. Koenderink, The Structure of Images, Biological Cybernetics 50, 363-370, 1984
- T. Lindeberg, Scale-Space for Discrete Signals, IEEE Transactions on Pattern Analysis and Machine Intelligence 12(3), 234-254, 1990
- P. Kovesi, Fast Almost-Gaussian Filtering, Digital Image Computing: Techniques and Applications, 121-125, 2010
- F. Zhang, X. Zhu, H. Dai, M. Ye, C. Zhu, Distribution-Aware Coordinate Representation for Human Pose Estimation, CVPR, 2020, [arXiv 1910.06278](https://arxiv.org/abs/1910.06278)
- K. Roth, L. Pemula, J. Zepeda, B. Schölkopf, T. Brox, P. Gehler, Towards Total Recall in Industrial Anomaly Detection, CVPR, 2022, [arXiv 2106.08265](https://arxiv.org/abs/2106.08265)
