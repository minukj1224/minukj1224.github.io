---
layout: post
title: "[영상처리] Rate-distortion 이론"
date: 2026-09-03 08:16:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Compression
  - Rate-Distortion
  - Quantization
  - Bit Allocation
excerpt: "오차를 허용하면 비트 수를 얼마나 줄일 수 있는지, 그 하한을 유도했다. 균일 양자화는 하한보다 0.25비트를 더 쓴다. 비트를 여러 곳에 나눌 때는 1비트로 줄어드는 오차가 모두 같아야 한다. 이 규칙으로 ResNet-50의 층마다 비트 수를 다르게 정하면 평균 5비트에서 정확도가 32.5%에서 93.5%로 올라간다."
math: true
---

무손실 압축은 [엔트로피](/영상처리/2026/08/26/Entropy-Coding/)보다 작아질 수 없다. 오차를 허용하면 더 줄일 수 있다. 얼마나 줄일 수 있는지, 정해진 비트를 영상의 어디에 써야 하는지를 다루는 것이 rate-distortion 이론이다. 아래의 두 결과는 비트 수가 같다.

{% include plot.html src="rate-distortion/hook" w=736 h=270 mw=350 mh=142 alt="같은 비트로 저장한 8×8 블록과 비용에 따라 나눈 블록" text="512×512 사진의 일부. 블록마다 평균 하나를 8비트로 저장했다. 사진 전체에서 둘 다 약 32,770비트인데 PSNR은 25.9 dB와 29.6 dB다." %}

에지에서는 블록을 잘게 나누고 평평한 곳에서는 크게 두었다. 이 글에서 구한 내용은 다음과 같다.

1. 분산이 $$\sigma^2$$인 정규 분포를 오차 $$D$$로 저장하려면 $$\frac12\log_2(\sigma^2/D)$$비트가 필요하다. 1비트에 오차가 6 dB 줄어든다.
2. 균일 양자화와 엔트로피 부호를 쓰면 하한보다 0.25비트가 더 든다.
3. 비트를 여러 곳에 나눌 때는 1비트로 줄어드는 오차가 모두 같아야 한다. 이 기울기 $$\lambda$$는 양자화 간격의 제곱의 0.116배다.
4. 같은 규칙으로 ResNet-50의 층마다 비트 수를 정하면 평균 5비트에서 정확도가 32.5%에서 93.5%로 올라간다.

## 오차를 허용할 때의 하한

원래 값 $$X$$를 $$Y$$로 복원했을 때 제곱 오차의 평균이 $$D$$ 이하여야 한다. $$Y$$를 전달하는 데는 적어도 상호 정보량 $$I(X;Y)$$만큼의 비트가 든다. 조건을 만족하는 방법 가운데 가장 작은 상호 정보량을 $$R(D)$$라고 한다 (Shannon, 1959).

$$X$$가 정규 분포이면 직접 계산할 수 있다. $$h$$는 미분 엔트로피다.

$$ \begin{aligned} I(X;Y) &= h(X) - h(X-Y \,\vert\, Y) \\[4pt] &\ge h(X) - h(X-Y) \\[4pt] &\ge \tfrac12\log_2(2\pi e\sigma^2) - \tfrac12\log_2(2\pi e D) \end{aligned} $$

첫 부등호는 조건을 없애면 엔트로피가 커지기 때문이다. 둘째 부등호는 분산이 같은 분포 가운데 정규 분포의 엔트로피가 가장 크기 때문이다. 오차 $$X-Y$$가 $$Y$$와 독립이고 분산이 $$D$$인 정규 분포이면 두 부등호가 모두 등호가 된다.

$$ R(D) = \frac12\log_2\frac{\sigma^2}{D}, \quad D \le \sigma^2 \tag{1} $$

오차를 1/4로 줄이는 데 1비트가 든다. dB로는 1비트에 6.02 dB다. $$D = \sigma^2$$이면 평균만 알면 되므로 0비트다.

정규 분포가 아니어도 같은 계산으로 하한을 구할 수 있다.

$$ R(D) \ge h(X) - \tfrac12\log_2(2\pi e D) \tag{2} $$

## 균일 양자화의 0.25비트

실제로는 값을 간격 $$\Delta$$로 반올림하고 엔트로피 부호를 쓴다. $$\Delta$$가 작으면 오차는 구간 안에 고르게 퍼지므로 $$D = \Delta^2/12$$이고, 비트 수는 $$h(X) - \log_2\Delta$$다. $$\Delta$$를 없애면 다음과 같다.

$$ R = h(X) - \tfrac12\log_2(12D) \tag{3} $$

식 (2)와의 차이는 $$\frac12\log_2(2\pi e/12) = 0.2546$$비트다. 분포가 무엇이든 같다 (Gish와 Pierce, 1968). 같은 비트에서 오차로 비교하면 1.53 dB다.

{% include plot.html src="rate-distortion/gap" w=736 h=290 mw=350 mh=310 alt="비트 수에 따라 균일 양자화의 오차가 하한보다 큰 정도" text="정규 분포를 균일하게 양자화하고 엔트로피로 비트 수를 계산했다. 세로축은 식 (1)의 오차와의 비율이다." %}

비트가 적으면 복원하는 값이 중요하다. 구간이 넓어지면 값이 0에 가까운 쪽에 몰려 있는데, 구간의 가운데로 복원하면 1비트 근처에서 2.7 dB까지 벌어진다. 구간의 평균으로 복원하면 1.53 dB를 넘지 않는다.

## 분산이 다른 계수에 비트 나누기

[DCT](/영상처리/2023/03/13/DCT-and-JPEG/) 계수는 주파수마다 분산이 다르다. 계수 $$i$$의 분산을 $$\sigma_i^2$$, 오차를 $$D_i$$라고 하고, 오차의 합을 고정한 채 비트의 합을 가장 작게 한다. 라그랑주 승수 $$\mu$$를 써서 $$D_i$$로 미분한다.

$$ \begin{gathered} \frac{\partial}{\partial D_i}\left[\sum_j \tfrac12\log_2\frac{\sigma_j^2}{D_j} + \mu\sum_j D_j\right] \\[4pt] = -\frac{1}{2D_i\ln 2} + \mu = 0 \end{gathered} $$

$$\mu$$가 모든 계수에 같으므로 $$D_i$$도 모두 같아야 한다. 다만 오차가 분산보다 클 수는 없다. 이 값을 $$\theta$$라고 쓰면 답은 다음과 같다.

$$ \begin{aligned} D_i &= \min(\theta, \sigma_i^2) \\[4pt] R_i &= \max\!\left(0,\ \tfrac12\log_2\frac{\sigma_i^2}{\theta}\right) \end{aligned} \tag{4} $$

{% include plot.html src="rate-distortion/water" w=736 h=290 mw=350 mh=310 alt="고양이 사진의 DCT 계수 64개의 분산과 기준선" text="고양이 사진의 8×8 DCT 계수. 분산이 \( \theta \)보다 작은 계수는 보내지 않는다. 큰 계수는 \( \theta \)의 네 배가 될 때마다 1비트를 더 쓴다." %}

모든 계수의 오차가 같으려면 양자화 간격도 같아야 한다. 그런데 JPEG의 표는 주파수가 높을수록 간격이 크다. 간격이 모두 같은 표로 바꾸어 Kodak 사진 24장의 밝기를 같은 파일 크기로 비교하면, PSNR이 품질 50에서 평균 1.1 dB, 품질 75에서 1.8 dB 올라간다. JPEG의 표는 제곱 오차를 줄이려고 만든 것이 아니라 높은 주파수의 오차가 눈에 덜 띈다는 점에 맞춘 것이다.

## λ로 고르기

블록마다 저장하는 방법을 고르는 문제도 같다. 방법마다 비트 수와 오차가 정해져 있고, 비트의 합이 예산을 넘지 않아야 한다. 모든 조합을 시험하는 대신 블록마다 다음 비용이 가장 작은 방법을 고른다 (Shoham과 Gersho, 1988).

$$ J = D + \lambda R \tag{5} $$

비트의 합이 같은 조합 가운데 이보다 오차가 작은 것은 없다. 있다면 그 조합의 $$J$$가 더 작아야 하는데, 블록마다 가장 작은 $$J$$를 골랐으므로 그럴 수 없다. $$\lambda$$는 1비트를 더 쓰는 대신 줄여야 하는 오차이고, 예산은 $$\lambda$$를 바꾸면서 맞춘다.

양자화 간격이 정해지면 $$\lambda$$도 정해진다. $$D = \Delta^2/12$$와 $$R = h(X) - \log_2\Delta$$를 각각 $$\Delta$$로 미분해서 나눈다.

$$ \begin{aligned} \lambda = -\frac{dD}{dR} &= \frac{\Delta/6}{1/(\Delta\ln 2)} \\[4pt] &= \frac{\ln 2}{6}\Delta^2 \end{aligned} \tag{6} $$

계수는 0.116이다. H.264의 참조 부호기는 $$\lambda = 0.85\cdot 2^{(QP-12)/3}$$을 쓴다 (Wiegand 외, 2003). 양자화 간격은 $$QP$$가 4일 때 1이고 6이 커질 때마다 두 배가 되므로, 간격으로 바꾸면 $$0.134\Delta^2$$이다. 식 (6)보다 16% 크다.

고양이 사진의 8×8 DCT로도 확인했다. 계수마다 $$\Delta$$로 나눈 값을 올리거나 내리거나 0으로 만드는 세 가지 가운데 $$J$$가 가장 작은 것을 고른다. 비트 수는 주파수별 엔트로피로 계산한다. $$\lambda$$를 10, 40, 160으로 고정하고 $$\Delta$$를 바꾸면 $$J$$는 10.3, 20.3, 39.9에서 가장 작다. 식 (6)은 9.3, 18.6, 37.2다. 이렇게 계수를 고르면 반올림만 할 때보다 같은 비트에서 PSNR이 0.6~0.8 dB 높다.

### 블록 나누기

첫 그림은 블록의 크기를 식 (5)로 고른 결과다. 블록 하나로 둘 때의 비용과 네 개로 나눌 때의 비용을 비교한다. 평균에 8비트, 나누었는지를 나타내는 데 1비트를 쓴다.

$$ J = \min\Big(D + 9\lambda,\ \ \lambda + \sum_{k=1}^{4} J_k\Big) \tag{7} $$

$$J_k$$는 네 블록의 비용이다. 비용이 블록마다 더해지므로 작은 블록부터 차례로 비교하면 가능한 모든 나누기 가운데 가장 좋은 것을 얻는다 (Chou 외, 1989).

## 코드

```python
import cv2
import numpy as np

SIZES = [2, 4, 8, 16, 32, 64]

def leaf(X, s):
    """s×s 블록을 평균 하나로 나타낼 때의 오차와 평균"""
    h = X.shape[0] // s
    B = X.reshape(h, s, h, s)
    m = np.round(B.mean((1, 3)))
    return ((B - m[:, None, :, None]) ** 2).sum((1, 3)), m

def pool(A):
    h = A.shape[0] // 2
    return A.reshape(h, 2, h, 2).sum((1, 3))

def quadtree(X, lam):
    """D + λR이 가장 작아지게 블록을 나눈다."""
    for s in SIZES:
        d, m = leaf(X, s)
        flat = np.kron(m, np.ones((s, s)))
        if s == SIZES[0]:
            D, R, Y = d, np.full(d.shape, 8.0), flat
            continue
        r = 9.0                             # 평균 8비트, 나눔 표시 1비트
        split = pool(D) + lam * (pool(R) + 1) < d + lam * r
        D = np.where(split, pool(D), d)
        R = np.where(split, pool(R) + 1, r)
        Y = np.where(np.kron(split, np.ones((s, s))), Y, flat)
    return R.sum(), D.sum(), Y

img = cv2.imread('cat.webp', 0)
img = cv2.resize(img, (512, 512), interpolation=cv2.INTER_AREA)
X = img.astype(float)
psnr = lambda D: 10 * np.log10(255**2 * X.size / D)
for s in (4, 8, 16):
    d, m = leaf(X, s)
    print('%d×%d 블록: %6d비트, %.2f dB' % (
        s, s, 8 * m.size, psnr(d.sum())))
old = None
for lam in (50, 200, 600, 620):
    R, D, Y = quadtree(X, lam)
    print('λ=%3d: %6d비트, %.2f dB' % (lam, R, psnr(D)))
    if lam == 620:
        print('λ=600과 620 사이의 기울기 %.0f' % (
            (D - old[1]) / (old[0] - R)))
    old = R, D
```

```
4×4 블록: 131072비트, 29.33 dB
8×8 블록:  32768비트, 25.92 dB
16×16 블록:   8192비트, 22.80 dB
λ= 50:  90156비트, 33.32 dB
λ=200:  52760비트, 31.58 dB
λ=600:  33044비트, 29.61 dB
λ=620:  32380비트, 29.52 dB
λ=600과 620 사이의 기울기 611
```

λ가 600일 때와 620일 때의 결과에서 오차의 차이를 비트의 차이로 나누면 611이다. $$\lambda$$가 두 결과를 잇는 기울기라는 것을 확인할 수 있다.

## 모델을 만들 때

층마다 비트 수를 다르게 하는 양자화도 같은 문제다. 층 $$i$$의 가중치가 $$n_i$$개이고, 그 층만 4비트로 양자화했을 때 출력의 제곱 오차가 $$E_i$$라고 한다. 비트를 하나 늘리면 오차가 1/4이 된다고 보면 전체 비용은 다음과 같다.

$$ \sum_i \left(4^{4-b_i} E_i + \lambda\, n_i b_i\right) $$

$$b_i$$로 미분해서 0으로 두면 층마다 필요한 비트 수가 나온다.

$$ b_i = 4 + \frac12\log_2\frac{2E_i\ln 2}{\lambda\, n_i} \tag{8} $$

가중치 하나당 출력 오차가 4배인 층에 1비트를 더 준다. ResNet-50의 층 54개를 하나씩 4비트로 바꾸면서 COCO 영상 12장에서 $$E_i$$를 쟀다.

{% include plot.html src="rate-distortion/bits" w=736 h=290 mw=350 mh=320 alt="층마다 가중치 하나당 출력 오차와 정해진 비트 수" text="평균이 4비트가 되도록 \( \lambda \)를 정하고, 2~8비트 가운데 비용이 가장 작은 것을 골랐다. 점 하나가 층 하나다." %}

앞쪽의 층일수록 많은 비트를 받는다. 처음 11개 층은 가중치가 전체의 0.9%뿐인데 출력 오차의 64%를 만든다. 가중치가 100만 개를 넘는 층은 2~6비트를 받는다. ImageNet 예시 사진 200장의 정확도다. 원래 모델은 96.0%다.

| 평균 비트 | 모든 층 같게 | 식 (8) |
|---|---|---|
| 6 | 86.0% | 95.0% |
| 5 | 32.5% | 93.5% |
| 4 | 0.5% | 75.0% |
| 3 | 0.0% | 0.5% |

모델의 크기는 같은데 정확도가 크게 다르다. 모든 층을 4비트로 두고 첫 층과 마지막 층만 8비트로 바꾸는 방법은 0.5%로 효과가 없었다. 두 층이 만드는 오차는 전체의 15%뿐이다. 층마다 오차를 재서 비트를 나누는 방법은 신경망 압축에서도 연구되었다 (Zhou 외, 2017).

식 (8)은 층의 오차가 서로 독립이라서 더해진다고 가정한다. 평균 4비트에서 더한 값은 2.1이고 실제로 잰 오차는 4.7이었다. 또 여기서는 채널마다 최댓값에 맞춘 가장 단순한 양자화를 썼다. 비트 수를 정한 뒤에는 실제 정확도를 다시 확인해야 한다.

## 정리

- 1비트로 줄일 수 있는 오차는 6 dB다. 균일 양자화는 하한보다 0.25비트를 더 쓴다.
- 비트를 나눌 때는 1비트의 효과가 큰 곳부터 쓰고, 모든 곳의 효과가 같아지면 멈춘다.
- 제곱 오차만 보면 모든 계수를 같은 간격으로 양자화하는 것이 가장 좋다.
- 모델을 낮은 비트로 양자화하기 전에 층마다 출력 오차를 먼저 잰다.

## 참고 문헌

- C. E. Shannon, "Coding Theorems for a Discrete Source with a Fidelity Criterion", IRE International Convention Record, vol. 7, 1959.
- H. Gish, J. N. Pierce, "Asymptotically Efficient Quantizing", IEEE Transactions on Information Theory, vol. 14, no. 5, pp. 676-683, 1968.
- Y. Shoham, A. Gersho, "Efficient Bit Allocation for an Arbitrary Set of Quantizers", IEEE Transactions on Acoustics, Speech, and Signal Processing, vol. 36, no. 9, pp. 1445-1453, 1988.
- P. A. Chou, T. Lookabaugh, R. M. Gray, "Optimal Pruning with Applications to Tree-Structured Source Coding and Modeling", IEEE Transactions on Information Theory, vol. 35, no. 2, pp. 299-315, 1989.
- T. Wiegand, H. Schwarz, A. Joch, F. Kossentini, G. J. Sullivan, "Rate-Constrained Coder Control and Comparison of Video Coding Standards", IEEE Transactions on Circuits and Systems for Video Technology, vol. 13, no. 7, pp. 688-703, 2003.
- Y. Zhou, S.-M. Moosavi-Dezfooli, N.-M. Cheung, P. Frossard, "Adaptive Quantization for Deep Neural Network", arXiv:1712.01048, 2017.
