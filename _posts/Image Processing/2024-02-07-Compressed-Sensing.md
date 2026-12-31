---
layout: post
title: "[영상처리] Compressed Sensing"
date: 2024-02-07 23:52:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Restoration
  - Compressed Sensing
  - Sparse Regularization
  - Total Variation
excerpt: "화소 수보다 적게 측정하고도 영상을 복원하는 compressed sensing에서 몇 번 측정해야 하는지를 계산했다. 필요한 수를 구하는 식을 유도해 무작위 행렬 실험과 비교하고, 고양이와 나무 사진에서 어떤 주파수를 측정해야 하는지 확인했다."
math: true
---

## 소개

디지털카메라는 화소를 모두 측정한 다음 [JPEG](/영상처리/2023/03/13/DCT-and-JPEG/)으로 압축하면서 대부분의 계수를 버린다. 어차피 버릴 것이라면 처음부터 적게 측정해도 될 것 같다. 측정 하나하나에 시간이 드는 MRI에서는 촬영 시간이 줄어든다. Compressed sensing은 원본이 희소하다는 사실을 이용해, 화소 수보다 적은 측정에서 영상을 복원하는 방법이다.

{% include plot.html src="compressed-sensing/hook" w=736 h=215 mw=350 mh=400 alt="푸리에 계수의 10%만 측정한 나무 사진의 복원. 측정한 위치는 가운데 낮은 주파수에 몰려 있고 바깥쪽은 드문드문 있다. 나머지를 0으로 두면 물결 같은 얼룩이 생기고 나무가 흐리지만, total variation으로 복원하면 가지와 지평선이 선명하다" text="320×320 사진의 푸리에 계수 가운데 10%만 측정했다. PSNR은 30.6 dB에서 35.2 dB로 높아졌다." %}

몇 번을 측정해야 하는지는 식으로 구할 수 있다. 이 글에서는 그 식을 유도하고 사진에 어디까지 적용되는지 확인했다.

1. 길이 256인 신호에 0이 아닌 값이 16개 있으면 무작위 측정 61번이 필요하다. 이 값은 soft threshold를 적용한 잡음의 에너지로 계산되며, 실험에서 복원에 성공하는 비율이 절반이 되는 지점과 일치했다.
2. 푸리에 계수를 고르게 무작위로 측정하면 사진은 복원되지 않는다. 낮은 주파수를 빠짐없이 재고 높은 주파수를 드물게 재야 한다.
3. 고양이 사진에서 $$m$$개를 측정한 결과는 가장 큰 wavelet 계수 $$m/4$$개를 남긴 것과 품질이 비슷했다. 다 측정한 뒤 압축할 수 있다면 그쪽이 훨씬 낫다.

## 미지수가 측정보다 많을 때

길이 $$n$$인 신호 $$x$$를 $$m\times n$$ 행렬 $$A$$로 측정한다.

$$y=Ax,\qquad m\lt n$$

이 식을 만족하는 $$x$$는 무수히 많다. 제곱의 합이 가장 작은 해는 바로 계산된다.

$$\hat x=A^{\mathsf T}(AA^{\mathsf T})^{-1}y$$

이것은 원본을 $$A$$의 행들이 만드는 $$m$$차원 공간에 정사영한 것이다. 무작위 행렬이면 원본의 에너지 가운데 평균 $$m/n$$만 남으므로 상대 오차는 $$\sqrt{1-m/n}$$ 정도가 된다. $$n=256$$, $$m=80$$이면 0.83이고, 다음 예에서는 0.82였다.

{% include plot.html src="compressed-sensing/spikes" w=736 h=330 mw=350 mh=380 alt="0이 아닌 값이 16개인 신호와 80번 측정해서 구한 두 해. 제곱의 합을 줄인 해는 작은 값이 전체에 퍼져 있고, 절댓값의 합을 줄인 해는 원본과 똑같다" text="길이 256, 0이 아닌 값 16개인 신호를 정규분포에서 뽑은 행렬로 80번 측정했다." %}

제곱의 합은 큰 값 하나를 작은 값 여러 개로 나눌수록 작아지므로 해가 퍼진다. 절댓값의 합을 줄이면 원본이 그대로 나왔다. 상대 오차가 $$10^{-13}$$이었다.

$$\min_z\Vert z\Vert_1\quad\text{s.t.}\ Az=y$$

## 복원에 실패하는 방향

다른 해 $$z$$를 $$x+h$$로 쓰면 $$Ah=0$$이다. $$h$$ 방향으로 조금 움직였을 때 절댓값의 합이 커지지 않으면 원본 대신 그쪽이 뽑힌다. 0이 아닌 자리의 집합을 $$S$$라고 하고 아주 작은 $$\epsilon$$만큼 움직인 변화를 쓰면 다음과 같다.

$$\begin{aligned}\Vert x+\epsilon h\Vert_1&-\Vert x\Vert_1\\[4pt]=\ &\epsilon\Bigl(\sum_{i\in S}\mathrm{sign}(x_i)h_i+\sum_{i\notin S}\vert h_i\vert\Bigr)\end{aligned}$$

0이던 자리는 어느 쪽으로 움직여도 절댓값이 커진다. 0이 아닌 자리에서 줄어드는 양이 그보다 크거나 같은 방향만 문제가 된다. 이런 방향을 모두 모으면 원점에서 뻗어 나가는 원뿔 모양의 집합 $$\mathcal D$$가 된다. $$Ah=0$$이면서 0이 아닌 $$h$$가 $$\mathcal D$$에 하나도 없으면 복원이 정확하다.

$$A$$가 무작위이면 $$Ah=0$$인 $$h$$는 무작위로 놓인 $$n-m$$차원 부분공간을 이룬다. 두 부분공간이 원점에서만 만나려면 차원의 합이 $$n$$ 이하여야 한다. 원뿔에도 차원에 해당하는 값 $$d$$를 정할 수 있고, Amelunxen 등은 같은 규칙이 성립하는 것을 증명했다. $$(n-m)+d$$가 $$n$$보다 작으면, 곧 $$m\gt d$$이면 거의 항상 성공하고 $$m\lt d$$이면 거의 항상 실패한다.

## 필요한 측정 수

원뿔의 차원은 정규분포 벡터 $$g$$를 원뿔에 정사영한 길이의 제곱을 평균한 값이다. 부분공간이면 보통의 차원과 같다. 이 값은 $$\mathcal D$$의 모든 방향과 90도 이상 벌어진 벡터들의 집합 $$\mathcal D^\circ$$까지의 거리로도 구할 수 있다.

$$d=\mathbb E\,\Vert\Pi_{\mathcal D}(g)\Vert^2=\mathbb E\,\mathrm{dist}^2(g,\mathcal D^\circ)$$

앞의 식을 보면 $$\mathcal D^\circ$$의 벡터 $$u$$는 어떤 $$\tau\ge0$$에 대해 $$S$$에서는 $$u_i=\tau\,\mathrm{sign}(x_i)$$이고 나머지에서는 $$\vert u_i\vert\le\tau$$이다. $$\tau$$를 고정하면 거리가 자리마다 따로 계산된다. $$S$$에서는 $$g_i-\tau\,\mathrm{sign}(x_i)$$의 제곱이고 평균은 $$1+\tau^2$$이다. 나머지 자리에서는 $$\tau$$를 넘은 만큼만 거리가 된다. [Soft threshold](/영상처리/2024/01/19/ISTA-and-FISTA/)를 잡음에 적용하고 남은 값과 같다.

$$\begin{aligned}\mathbb E\,(\vert g_i\vert-\tau)_+^2&=2\int_\tau^\infty(t-\tau)^2\varphi(t)\,dt\\[4pt]&=2\bigl((1+\tau^2)\,Q(\tau)-\tau\varphi(\tau)\bigr)\end{aligned}$$

$$\varphi$$는 표준 정규분포의 밀도이고 $$Q(\tau)$$는 $$\tau$$보다 클 확률이다. 0이 아닌 값이 $$k$$개이면 다음 식이 된다.

$$\begin{aligned}d\approx\min_\tau\ &k(1+\tau^2)\\[2pt]&+2(n-k)\bigl((1+\tau^2)Q(\tau)-\tau\varphi(\tau)\bigr)\end{aligned}$$

최솟값의 평균 대신 평균의 최솟값을 쓴 것이라 조금 크게 나오지만 차이는 작다. 변수가 하나인 최소화라서 금방 계산된다.

```python
from scipy.optimize import minimize_scalar
from scipy.stats import norm


def measurements(k, n):
    """0이 아닌 값이 k개인 길이 n의 신호를 복원하는 데 필요한 측정 수"""
    def cost(t):
        tail = (1 + t * t) * norm.sf(t) - t * norm.pdf(t)
        return k * (1 + t * t) + 2 * (n - k) * tail
    return minimize_scalar(cost, bounds=(0, 6), method="bounded").fun


for k in (8, 16, 32, 64):
    print(f"k = {k:2d}: {measurements(k, 256):.1f}")
```

```
k =  8: 37.2
k = 16: 61.1
k = 32: 97.5
k = 64: 149.2
```

$$k$$마다 측정 수를 바꿔 가며 무작위 행렬을 40~60개씩 만들고 정확히 복원되는 비율을 셌다. 계산한 값 근처에서 비율이 0에서 100%로 바뀌었고, 바로 그 수만큼 측정했을 때 58, 50, 55, 48%가 성공했다.

{% include plot.html src="compressed-sensing/phase" w=736 h=270 mw=350 mh=300 alt="측정한 수에 따라 정확히 복원한 비율. 0이 아닌 값이 8, 32, 64개인 세 경우 모두 계산한 값 37, 98, 149에서 절반 정도이고, 그 앞뒤 15번 안에서 0%와 100%에 가까워진다" text="점선이 식으로 계산한 측정 수이다. 측정은 정규분포에서 뽑은 행렬로 했다." %}

신호가 길면 필요한 비율은 $$k/n$$만으로 정해진다.

| 0이 아닌 비율 | 필요한 측정 | $$k$$의 배수 |
|---:|---:|---:|
| 1% | 6.1% | 6.1 |
| 2% | 10.4% | 5.2 |
| 5% | 20.4% | 4.1 |
| 10% | 32.9% | 3.3 |
| 20% | 51.1% | 2.6 |

희소할수록 적게 재도 되지만, 하나를 찾는 데 드는 측정은 늘어난다. 값을 구하는 것과 함께 위치도 찾아야 하기 때문이다.

## 사진에서는 어떤 주파수를 측정할까

사진의 wavelet 계수는 정확히 0이 아니라 작은 값이고, MRI 같은 장치는 무작위 행렬이 아니라 푸리에 계수를 측정한다. 320×320 사진의 푸리에 계수에 표준편차 1의 잡음을 더하고 일부만 골라서 복원했다. 복원에는 [total variation](/영상처리/2024/01/09/Total-Variation/)을 썼다.

$$\min_x\ \frac12\Vert M(\hat x-y)\Vert^2+\lambda\,\mathrm{TV}(x)$$

$$\hat x$$는 푸리에 변환이고 $$M$$은 측정한 위치에서 1, 나머지에서 0이다. 위치를 고르는 방법 세 가지를 비교했다. 고르게 무작위로 뽑기, 낮은 주파수부터 채우기, 낮은 주파수일수록 높은 확률로 뽑기이다. 마지막 방법의 확률은 $$1/(\rho+0.01)^2$$에 비례하게 하고 1에서 잘랐다($$\rho$$는 주파수의 크기).

| PSNR (dB) | 고양이 | 나무 |
|---|---:|---:|
| 고르게, 10% | 18.9 | 22.8 |
| 낮은 주파수만, 10% | 40.8 | 32.3 |
| 낮은 주파수를 촘촘히, 10% | 41.1 | 35.2 |
| 고르게, 25% | 20.3 | 29.2 |
| 낮은 주파수만, 25% | 44.4 | 34.5 |
| 낮은 주파수를 촘촘히, 25% | 46.8 | 41.1 |

고르게 뽑으면 25%를 재도 복원되지 않는다. 사진의 에너지는 낮은 주파수에 몰려 있고, 그 계수가 빠지면 다른 측정으로 추정할 수 없다. 넓은 영역의 밝기를 나타내는 wavelet은 푸리에 변환에서도 몇 개의 낮은 주파수에만 모여 있어서, 바로 그 계수를 재지 않으면 아무 정보도 남지 않는다. 앞의 이론은 모든 계수가 측정마다 고르게 섞여 들어가는 무작위 행렬에서 성립한다.

화소를 무작위 순서로 섞고 ±1로 이루어진 Hadamard 변환을 측정하면 이 가정에 가까워진다. 가운데 256×256을 25% 측정하고 wavelet으로 복원했더니 고양이 43.5, 나무 35.8 dB였다. 낮은 주파수를 촘촘히 잰 푸리에는 같은 조건에서 47.1, 35.8 dB였다. ±1 측정은 사진에 대해 아무것도 몰라도 쓸 수 있지만, 사진의 특성에 맞춰 고른 푸리에보다 좋지는 않았다.

{% include plot.html src="compressed-sensing/frac" w=736 h=290 mw=350 mh=540 alt="측정한 비율에 따른 PSNR. 고양이 사진에서는 10%까지 세 곡선이 거의 같고 40%에서 49, 47, 51 dB이다. 나무 사진에서는 낮은 주파수만 재면 40%에서도 37 dB이고, 촘촘히 재면 45 dB이다" text="\(m\)은 측정한 수이다. 초록색은 원본의 wavelet 계수를 모두 구한 뒤 큰 것부터 \(m/4\)개를 남긴 결과이다." %}

고양이 사진은 부드러워서 10%까지는 낮은 주파수만 재도 거의 같았다. 잔가지가 많은 나무 사진에서는 25%에서 6.6 dB 차이가 났다. 높은 주파수를 드문드문이라도 재야 에지의 위치를 알 수 있다.

초록색 곡선은 측정 $$m$$개로 얻는 품질을 다른 방식으로 보여 준다. 고양이 사진에서는 20%까지 가장 큰 계수 $$m/4$$개를 남긴 것과 0.2 dB 안에서 같았다. 앞의 표에서 계수 하나에 측정이 네 번쯤 필요했던 것과 비슷하다. 계수를 $$m$$개 남긴다면 10%에서 고양이 50.7, 나무 50.1 dB이다. 같은 수의 숫자를 저장한다면 모두 측정한 다음 압축하는 편이 9.6 dB, 14.9 dB 좋다. Compressed sensing은 측정이 저장보다 훨씬 비쌀 때 필요한 방법이다.

## 정확한 복원이 되는 영상

Candès, Romberg, Tao는 2006년에 Shepp-Logan 팬텀을 22개의 방사선만 측정하고 정확히 복원했다. 타원 몇 개로 이루어진 팬텀은 밝기가 변하는 화소가 전체의 2.7%뿐이라 TV에 잘 맞는다. 320×320 팬텀으로 같은 실험을 하면 측정은 7.4%이고, 1,500번 반복했을 때 PSNR이 18.0에서 51.8 dB가 되었다. 방사선을 30개로 늘리면 70.1 dB였다.

같은 22개 방사선으로 잰 고양이와 나무 사진은 34.7, 32.5 dB에 머물렀다. 사진은 조각마다 밝기가 일정하지 않기 때문이다. 논문의 그림에서 팬텀이 완벽하게 복원된다고 해서 실제 영상도 그렇게 되지는 않는다.

## 구현

푸리에 계수의 위치를 고르고 ADMM으로 복원하는 코드이다. 실수 영상에서는 $$(u,v)$$와 $$(-u,-v)$$의 계수가 켤레라서 둘을 함께 뽑는다.

```python
import cv2
import numpy as np

n = 320
f = np.fft.fftfreq(n)
flip = -np.arange(n) % n                       # 켤레 주파수의 위치


def F(x):
    return np.fft.fft2(x, norm="ortho")


def iF(z):
    return np.fft.ifft2(z, norm="ortho").real


def sample(ratio, rng):
    """낮은 주파수일수록 잴 확률이 높은 위치를 고른다"""
    p = 1 / (np.hypot(f[:, None], f) + 0.01) ** 2
    lo, hi = 0.0, 1e6
    for _ in range(60):                        # 평균이 ratio가 되는 배율
        c = (lo + hi) / 2
        lo, hi = (c, hi) if np.minimum(c * p, 1).mean() < ratio else (lo, c)
    u = rng.random((n, n))
    first = np.arange(n * n).reshape(n, n)
    u = np.where(first <= first[flip][:, flip], u, u[flip][:, flip])
    return u < np.minimum(c * p, 1)


def tv_recover(Y, M, lam=0.1, count=100):
    """측정한 주파수와 맞으면서 total variation이 작은 영상 (ADMM)"""
    rho = lam / 3
    dx = 1 - np.exp(-2j * np.pi * f)[None]
    dy = dx.T
    under = M + rho * (np.abs(dx) ** 2 + np.abs(dy) ** 2)
    z = u = np.zeros((2, n, n))
    for _ in range(count):
        a, b = z - u
        x = iF((Y + rho * (dx.conj() * F(a) + dy.conj() * F(b))) / under)
        g = np.array([x - np.roll(x, 1, 1), x - np.roll(x, 1, 0)]) + u
        size = np.sqrt((g ** 2).sum(0)) + 1e-12
        z = g * np.maximum(1 - lam / rho / size, 0)
        u = g - z
    return x


def psnr(a, b):
    return 10 * np.log10(255 ** 2 / np.mean((a - b) ** 2))


rng = np.random.default_rng(0)
x = cv2.imread("cat.webp", 0)[190:510, 330:650].astype(np.float64)
y = F(x + rng.normal(0, 1, x.shape))
for ratio in (0.1, 0.25):
    M = sample(ratio, rng)
    print(f"{M.mean():.1%} 측정: 나머지를 0으로 {psnr(iF(y * M), x):.1f} dB, "
          f"TV {psnr(tv_recover(y * M, M), x):.1f} dB")
```

```
9.8% 측정: 나머지를 0으로 33.5 dB, TV 41.0 dB
24.8% 측정: 나머지를 0으로 37.0 dB, TV 46.7 dB
```

## 측정하지 않은 부분

복원한 나무 사진(10%)을 다시 푸리에 변환해 보면 측정하지 않은 주파수의 에너지가 평균 밝기를 뺀 전체의 2.2%이다. 원본에서는 4.7%이므로 절반 정도만 복원되었다. 오차는 99.5%가 이 주파수에 있다. 측정한 주파수는 잡음만큼만 틀리고, 나머지는 TV가 작다는 조건으로 채운 값이다.

MRI 복원에 신경망을 쓸 때도 구조는 같다. $$Ah=0$$인 성분은 측정에 아무 흔적이 없으므로, 모델이 그 부분을 어떻게 채우든 측정과 어긋나지 않는다. 측정과 맞는다는 것만으로 결과를 믿을 수 없고, 학습 데이터에 없던 병변이나 결함이 지워지거나 새로 생겨도 알 수 없다.

측정할 위치를 바꿔 가며 여러 번 복원하면 어느 부분이 추정에 의존하는지 알 수 있다. 나무 사진을 서로 다른 위치에서 10%씩 여덟 번 복원했더니, 결과가 가장 많이 달라진 10%의 화소에 오차 제곱의 89%가 들어 있었다. 고양이 사진에서는 52%였다. 달라지는 폭의 평균은 실제 오차의 절반 정도(나무 2.2와 4.4)라서, 오차의 위치를 찾는 데는 쓸 수 있어도 크기로 읽으면 안 된다. 여덟 번 모두 같은 방향으로 틀리는 부분이 있기 때문이다.

## 정리

필요한 측정 수는 절댓값의 합이 줄어드는 방향들이 차지하는 크기로 정해지고, 변수 하나를 최소화하는 식으로 계산된다. 무작위 행렬에서는 이 값이 실험과 거의 일치했다. 사진을 푸리에 계수로 측정할 때는 이론과 달리 위치를 고르는 방법이 결과를 좌우했고, 낮은 주파수를 모두 재면서 높은 주파수를 드물게 섞는 방법이 가장 좋았다.

## 참고 문헌

- E. J. Candès, J. Romberg, T. Tao, Robust Uncertainty Principles: Exact Signal Reconstruction from Highly Incomplete Frequency Information, IEEE Transactions on Information Theory 52(2), 489-509, 2006
- D. L. Donoho, Compressed Sensing, IEEE Transactions on Information Theory 52(4), 1289-1306, 2006
- M. Lustig, D. Donoho, J. M. Pauly, Sparse MRI: The Application of Compressed Sensing for Rapid MR Imaging, Magnetic Resonance in Medicine 58(6), 1182-1195, 2007
- D. Amelunxen, M. Lotz, M. B. McCoy, J. A. Tropp, Living on the Edge: Phase Transitions in Convex Programs with Random Data, Information and Inference 3(3), 224-294, 2014
