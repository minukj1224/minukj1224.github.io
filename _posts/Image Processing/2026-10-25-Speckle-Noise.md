---
layout: post
title: "[영상처리] Speckle 잡음"
date: 2026-10-25 17:29:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Restoration
  - Speckle
  - Gamma Distribution
  - Despeckling
excerpt: "초음파와 SAR 영상에 나타나는 speckle 잡음의 분포를 유도하고 제거 방법을 비교했다. Speckle은 밝기에 곱해지는 잡음이라 로그로 바꾸면 더해지는 잡음이 되지만, 평균이 0이 아니어서 밝기가 0.56배로 어두워진다. 로그에서 제곱 오차로 학습한 신경망에서도 같은 일이 생긴다."
math: true
---

레이저로 비춘 표면, 초음파 영상, SAR 영상에는 알갱이 모양의 잡음이 있다. 이것을 speckle이라고 한다. [카메라 센서의 잡음](/영상처리/2023/09/10/Noise-Model/)과 달리 speckle은 밝기에 곱해진다. 그래서 로그로 바꾼 뒤 Gaussian 잡음을 없애는 방법을 많이 쓰는데, 그대로 적용하면 영상이 어두워진다.

{% include plot.html src="speckle-noise/hook" w=736 h=270 mw=350 mh=142 alt="Speckle을 넣은 고양이 사진과 로그에서 제거한 결과, 밝기를 보정한 결과" text="고양이 사진에 speckle을 넣고 로그로 바꾸어 BM3D로 제거했다. PSNR은 19.7 dB이고, 밝기를 보정하면 29.7 dB다." %}

이 글에서 확인한 내용은 다음과 같다.

1. 한 화소 안에 반사하는 점이 많으면 세기의 표준편차가 평균과 같다.
2. 로그로 바꾸면 분산은 일정해지지만 평균이 0보다 0.577만큼 작다. 그래서 밝기가 0.56배가 된다.
3. 이웃한 화소의 speckle은 서로 상관이 있다. 독립이라고 가정한 BM3D는 29.4 dB에서 17.5 dB로 나빠진다. 화소를 간격 2로 나누어 처리하면 26.2 dB가 된다.
4. 잡음이 있는 영상만으로 신경망을 학습할 때는 손실을 어느 값에서 계산하는지가 밝기를 정한다.

## Speckle이 생기는 이유

파장보다 거친 표면에서는 화소 하나에 여러 점의 반사파가 함께 들어온다. 점마다 거리가 달라 위상이 제각각이다. 반사 세기가 $$R$$인 곳에 점이 $$K$$개 있으면 받은 파동의 진폭은 다음과 같다.

$$ A = \sqrt{\frac{R}{K}}\sum_{k=1}^{K}e^{j\phi_k} $$

위상 $$\phi_k$$는 독립이고 고르게 분포한다고 한다. 영상에 기록되는 세기는 $$I = \vert A\vert^2$$이다. 평균을 구하면 $$k$$와 $$l$$이 같은 항만 남아 $$E[I] = R$$다. 제곱의 평균에서는 네 위상이 둘씩 짝을 이루는 항만 남는다. 그 수는 $$2K^2-K$$개다.

$$ E[I^2] = \frac{R^2}{K^2}\left(2K^2-K\right) $$

표준편차를 평균으로 나눈 값을 대비라고 한다.

$$ \frac{\mathrm{std}(I)}{E[I]} = \sqrt{1-\frac1K} \tag{1} $$

점이 10개만 되어도 0.95다. $$K$$가 커지면 $$A$$는 복소수 정규 분포가 되고 $$I$$는 지수 분포가 된다 (Goodman, 1976). 밝기가 같은 표면인데도 표준편차가 평균만큼 크다. 초음파 영상처럼 진폭 $$\sqrt I$$를 표시하면 Rayleigh 분포이고, 평균을 표준편차로 나눈 값은 1.91이다.

독립인 측정을 $$L$$번 평균하면 대비는 $$1/\sqrt L$$로 줄고 분포는 Gamma 분포가 된다.

$$ p(I\,\vert\,R) = \frac{L^L I^{L-1}}{\Gamma(L)R^L}\,e^{-LI/R} \tag{2} $$

이것은 $$I = R\,n$$이고 $$n$$의 평균이 1, 분산이 $$1/L$$이라는 뜻이다. 잡음이 밝기에 곱해진다.

## 로그로 바꾸기

로그를 쓰면 $$\log I = \log R + \log n$$이 되어 잡음이 더해지고, 크기가 밝기와 관계없어진다. $$\log n$$의 평균과 분산은 $$n$$의 거듭제곱의 평균에서 구한다.

$$ E[n^s] = \frac{\Gamma(L+s)}{\Gamma(L)\,L^s} $$

이 식의 로그를 $$s$$로 한 번 미분하고 $$s=0$$을 넣으면 $$\log n$$의 평균, 두 번 미분하면 분산이 된다. $$\psi$$는 $$\log\Gamma$$의 미분이다.

$$ \begin{aligned} E[\log n] &= \psi(L)-\log L \\[4pt] \mathrm{Var}[\log n] &= \psi'(L) \end{aligned} \tag{3} $$

$$L$$이 자연수이면 $$\psi(L) = -0.577+\sum_{k=1}^{L-1}1/k$$이고 $$\psi'(L) = \pi^2/6-\sum_{k=1}^{L-1}1/k^2$$이다.

| $$L$$ | 로그의 평균 | 밝기의 비 | 표준편차 (dB) |
|---|---|---|---|
| 1 | −0.577 | 0.561 | 5.57 |
| 2 | −0.270 | 0.763 | 3.49 |
| 4 | −0.130 | 0.878 | 2.31 |
| 16 | −0.032 | 0.969 | 1.10 |

로그에서 평균을 구하면 $$\log R$$이 아니라 여기에 식 (3)의 평균이 더해진 값이 나온다. 지수로 되돌릴 때 이 값을 빼야 한다 (Xie 외, 2002). 첫 그림에서 보정하기 전과 후의 차이가 이것이다.

{% include plot.html src="speckle-noise/dist" w=736 h=290 mw=350 mh=310 alt="로그로 바꾼 speckle의 분포" text="점선은 한 번 측정했을 때와 평균, 분산이 같은 정규 분포다." %}

한 번만 측정하면 분포가 어두운 쪽으로 길다. Gaussian 잡음을 가정한 방법에서는 아주 어두운 화소가 잡음으로 보이지 않아 그대로 남을 수 있다. 첫 그림의 결과에도 작은 검은 점이 남아 있다.

## 창 안의 통계로 제거하기

세기를 그대로 두고 처리하는 방법도 있다. 창 안의 평균을 $$m$$이라고 하고 $$R$$을 $$I$$의 일차식으로 추정한다.

$$ \hat R = m+W(I-m), \quad W = \frac{\mathrm{Cov}(R,I)}{\mathrm{Var}(I)} $$

$$n$$은 $$R$$과 독립이고 평균이 1이므로 $$\mathrm{Cov}(R,I) = \mathrm{Var}(R)$$이다. $$I$$의 분산은 $$E[R^2]E[n^2]-m^2$$으로 구한다. $$n$$과 $$I$$의 대비를 $$C_n = 1/\sqrt L$$, $$C_I$$라고 쓰면 다음과 같다.

$$ W = \frac{1-C_n^2/C_I^2}{1+C_n^2} \tag{4} $$

평평한 곳에서는 $$C_I = C_n$$이므로 $$W=0$$이고 창의 평균을 쓴다. 에지에서는 $$C_I$$가 커져 원래 값을 남긴다. 이것이 Kuan filter다 (Kuan 외, 1985). 분모를 빼면 Lee filter가 쓰는 식에 가까워진다 (Lee, 1980).

## 블록끼리 비교하기

[Non-local means](/영상처리/2023/12/02/Non-Local-Means/)는 비슷한 블록을 찾아 평균한다. 세기의 차이로 비교하면 밝은 곳에서는 잡음이 커서 같은 블록도 달라 보인다. 두 세기 $$I_1, I_2$$가 같은 $$R$$에서 나왔는지는 가능도의 비로 판단한다. $$R$$이 같다면 가장 그럴듯한 값은 $$(I_1+I_2)/2$$이고, 다르다면 각각 $$I_1$$과 $$I_2$$다. 식 (2)에 넣으면 지수 부분은 같아서 없어지고 다음 값이 남는다.

$$ \begin{aligned} d &= 2L\log\frac{I_1+I_2}{2\sqrt{I_1I_2}} \\[4pt] &= 2L\log\cosh\frac{\log I_1-\log I_2}{2} \end{aligned} \tag{5} $$

로그의 차이만으로 정해진다. 차이가 작으면 제곱에 비례하고 크면 절댓값에 비례한다. 블록마다 이 값을 평균해서 가중치 $$e^{-d/h}$$를 정하고, 세기를 가중 평균한다. Deledalle 외(2009)도 두 블록이 같은 값에서 나왔을 확률로 가중치를 정한다.

{% include plot.html src="speckle-noise/filt" w=736 h=270 mw=350 mh=142 alt="평균과 Kuan filter, 블록 비교로 speckle을 제거한 결과" text="한 번 측정한 세기에 적용했다. PSNR은 26.5 dB, 27.1 dB, 29.2 dB다." %}

블록을 세기의 차이로 비교하면 $$h$$를 가장 좋게 골라도 24.0 dB다. 로그 차이의 제곱으로 비교하면 29.2 dB로 식 (5)와 같다. 이 사진에서는 정확한 모양보다 로그에서 비교하는 것이 중요했다.

실제 영상에는 정답이 없다. 이때는 입력을 결과로 나눈 비율 $$I/\hat R$$를 확인한다. 잘 제거했다면 $$n$$만 남아서 평균이 1이고 대비가 $$1/\sqrt L$$이다. 보정하지 않은 BM3D는 비율의 평균이 1.67이고, 보정하면 0.94다. 비율 영상에 물체의 윤곽이 보이면 잡음과 함께 세부도 지운 것이다.

## 이웃 화소의 상관

지금까지는 화소마다 잡음이 독립이라고 가정했다. 실제로는 장비의 해상도가 화소보다 커서 이웃한 화소가 같은 점들의 반사파를 함께 받는다. 해상도가 $$\sigma$$인 Gaussian이면 거리 $$d$$만큼 떨어진 두 진폭의 상관은 $$e^{-d^2/4\sigma^2}$$이고, 세기의 상관은 그 제곱이다.

$$ \rho(d) = e^{-d^2/2\sigma^2} \tag{6} $$

화소 $$W\times W$$개를 평균해도 독립인 관측은 그보다 적다. 큰 창에서는 약 $$W^2/(2\pi\sigma^2)$$개다. 7×7 창에는 화소가 49개 있지만, 모의 영상에서 재면 $$\sigma=1$$일 때 독립인 관측 9.8개, $$\sigma=2$$일 때 3.2개를 평균한 것과 같았다.

{% include plot.html src="speckle-noise/corr" w=736 h=270 mw=350 mh=142 alt="상관이 있는 speckle과 두 가지로 처리한 결과" text="해상도가 1화소인 speckle. 그대로 BM3D를 쓰면 17.5 dB이고, 간격 2로 나누어 처리하면 26.2 dB다." %}

간격을 두고 화소를 뽑으면 상관이 줄어든다. 가로와 세로로 2화소마다 뽑아 작은 영상 네 장을 만들고, 각각 처리한 뒤 원래 자리에 놓았다. $$\sigma$$가 1.5화소이면 간격 3이 가장 좋았다. 두 경우 모두 간격이 $$2\sigma$$이고 식 (6)의 상관은 0.14다.

## 코드

```python
import cv2
import numpy as np


def box(x, w):
    return cv2.boxFilter(x, -1, (w, w),
                         borderType=cv2.BORDER_REFLECT_101)


def kuan(I, L, w):
    """창 안의 평균과 분산으로 구한 선형 추정."""
    m = box(I, w)
    ci = np.maximum(box(I * I, w) / m**2 - 1, 1e-9)
    W = np.clip((1 - 1 / (L * ci)) / (1 + 1 / L), 0, 1)
    return m + W * (I - m)


def patch(I, h, S=10, P=7):
    """비슷한 블록의 세기를 평균한다."""
    H, W = I.shape
    l = np.log(I)
    pI, pl = np.pad(I, S, 'reflect'), np.pad(l, S, 'reflect')
    num, den = 1e-3 * I, np.full_like(I, 1e-3)
    for y in range(2 * S + 1):
        for x in range(2 * S + 1):
            if y == S and x == S:
                continue
            t = (l - pl[y:y + H, x:x + W]) / 2
            d = 2 * (np.logaddexp(t, -t) - np.log(2))
            w = np.exp(-box(d, P) / h)
            num += w * pI[y:y + H, x:x + W]
            den += w
    return num / den


rng = np.random.default_rng(1)
for L in (1, 4):
    l = np.log(rng.gamma(L, 1 / L, 1000000))
    k = np.arange(1, L)
    mean = -np.euler_gamma + np.sum(1 / k) - np.log(L)
    var = np.pi**2 / 6 - np.sum(1 / k**2)
    print('L=%d 로그의 평균 %.3f (식 %.3f), 분산 %.3f (식 %.3f)' % (
        L, l.mean(), mean, l.var(), var))

g = cv2.imread('cat.webp', 0)
g = cv2.resize(g, (480, 480), interpolation=cv2.INTER_AREA) / 255
R = g**2 + 1e-4
I = R * np.random.default_rng(1).gamma(1, 1, R.shape)
for name, X in (('입력', I), ('평균 7×7', box(I, 7)),
                ('Kuan 9×9', kuan(I, 1, 9)),
                ('블록 비교', patch(I, 0.13))):
    e = np.mean((np.sqrt(X) - g)**2)
    r = I / X
    print('%s: PSNR %.2f dB, 비율의 평균 %.3f, 대비 %.3f' % (
        name, -10 * np.log10(e), r.mean(), r.std() / r.mean()))
```

```
L=1 로그의 평균 -0.578 (식 -0.577), 분산 1.645 (식 1.645)
L=4 로그의 평균 -0.130 (식 -0.130), 분산 0.284 (식 0.284)
입력: PSNR 13.93 dB, 비율의 평균 1.000, 대비 0.000
평균 7×7: PSNR 26.52 dB, 비율의 평균 0.969, 대비 1.041
Kuan 9×9: PSNR 27.07 dB, 비율의 평균 0.916, 대비 0.951
블록 비교: PSNR 29.20 dB, 비율의 평균 0.925, 대비 1.007
```

## 모델을 만들 때

초음파나 SAR에서는 깨끗한 정답을 얻기 어렵다. 같은 장면을 두 번 측정했다면 하나를 입력, 다른 하나를 정답으로 써서 학습할 수 있다 (Lehtinen 외, 2018). 제곱 오차를 줄이는 신경망은 정답의 평균을 출력하므로, 어느 값에서 오차를 계산하는지에 따라 밝기가 달라진다. 세기로 계산하면 $$E[n]=1$$이라 문제가 없다. 진폭으로 계산하면 $$E[\sqrt n]^2 = \pi/4 = 0.785$$배, 로그로 계산하면 0.561배가 된다.

로그를 쓰면서 치우치지 않게 하려면 손실을 식 (2)에서 만든다. 신경망의 출력을 $$z = \log\hat R$$라고 하면 음의 로그 가능도는 다음과 같다.

$$ \ell(z) = z+I\,e^{-z} \tag{7} $$

$$z$$로 미분한 값의 평균이 0이 되려면 $$e^z = E[I] = R$$여야 한다. COCO 사진 400장에 speckle을 두 번 넣어 작은 CNN을 손실만 바꾸며 한 번씩 학습하고, Kodak 사진 24장에서 비교했다.

| 손실 | 밝기의 비 | 식 | PSNR |
|---|---|---|---|
| 로그의 제곱 오차 | 0.56 | 0.56 | 17.6 dB |
| 진폭의 제곱 오차 | 0.80 | 0.79 | 21.7 dB |
| 세기의 제곱 오차 | 0.96 | 1 | 23.8 dB |
| 식 (7) | 1.06 | 1 | 24.5 dB |

로그로 학습한 모델도 출력에 0.577을 더하면 24.7 dB가 된다. 손실이나 출력 가운데 한 곳에서는 반드시 보정해야 한다. 세기의 제곱 오차는 치우침이 없지만 밝은 화소가 손실의 대부분을 차지한다. 밝기가 40보다 작은 곳의 오차가 15.2로, 식 (7)의 12.2보다 컸다. SAR 영상을 복원하는 SAR2SAR도 식 (7)과 같은 손실로 학습한다 (Dalsasso 외, 2021).

학습 데이터를 만들 때 화소마다 독립인 잡음을 넣으면 앞에서 본 것처럼 실제 영상에서 잡음이 남을 수 있다. 먼저 평평한 영역에서 $$\rho(d)$$를 재고, 같은 상관을 가진 잡음으로 학습하거나 간격을 두고 뽑아서 처리한다.

## 정리

- Speckle은 곱해지는 잡음이고, 한 번 측정한 세기의 표준편차는 평균과 같다.
- 로그에서 처리하면 식 (3)의 평균만큼 밝기를 보정한다.
- 블록이나 화소를 비교할 때는 차이가 아니라 비를 쓴다.
- 처리하기 전에 이웃 화소의 상관을 먼저 잰다.

## 참고 문헌

- J. W. Goodman, "Some Fundamental Properties of Speckle", Journal of the Optical Society of America, vol. 66, no. 11, pp. 1145-1150, 1976.
- J.-S. Lee, "Digital Image Enhancement and Noise Filtering by Use of Local Statistics", IEEE Transactions on Pattern Analysis and Machine Intelligence, vol. PAMI-2, no. 2, pp. 165-168, 1980.
- D. T. Kuan, A. A. Sawchuk, T. C. Strand, P. Chavel, "Adaptive Noise Smoothing Filter for Images with Signal-Dependent Noise", IEEE Transactions on Pattern Analysis and Machine Intelligence, vol. PAMI-7, no. 2, pp. 165-177, 1985.
- H. Xie, L. E. Pierce, F. T. Ulaby, "Statistical Properties of Logarithmically Transformed Speckle", IEEE Transactions on Geoscience and Remote Sensing, vol. 40, no. 3, pp. 721-727, 2002.
- C.-A. Deledalle, L. Denis, F. Tupin, "Iterative Weighted Maximum Likelihood Denoising With Probabilistic Patch-Based Weights", IEEE Transactions on Image Processing, vol. 18, no. 12, pp. 2661-2672, 2009.
- J. Lehtinen, J. Munkberg, J. Hasselgren, S. Laine, T. Karras, M. Aittala, T. Aila, "Noise2Noise: Learning Image Restoration without Clean Data", ICML, 2018.
- E. Dalsasso, L. Denis, F. Tupin, "SAR2SAR: A Semi-Supervised Despeckling Algorithm for SAR Images", IEEE Journal of Selected Topics in Applied Earth Observations and Remote Sensing, vol. 14, pp. 4321-4329, 2021.
