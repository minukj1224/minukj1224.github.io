---
layout: post
title: "[영상처리] Sparse Coding과 K-SVD"
date: 2024-02-03 21:48:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Restoration
  - Sparse Coding
  - K-SVD
  - Dictionary Learning
  - Denoising
excerpt: "영상의 patch를 사전에서 고른 원자 몇 개로 나타내는 sparse coding을 정리했다. 원자를 고르는 OMP와 사전을 고치는 K-SVD의 식을 유도하고, 고양이와 나무 사진에서 학습한 사전을 DCT 사전과 비교했다. 원자를 정확히 찾는 조건과 잡음 제거에서 멈추는 기준도 계산했다."
math: true
---

## 소개

DCT나 wavelet은 어떤 영상에도 같은 기저를 쓴다. 영상에 자주 나오는 모양을 기저로 쓰면 더 적은 수의 계수로 나타낼 수 있다. Sparse coding은 화소 수보다 많은 모양을 모아 둔 사전(dictionary)에서 patch마다 몇 개의 원자(atom)만 골라 쓰는 방법이고, K-SVD는 그 사전을 영상에서 학습하는 방법이다.

{% include plot.html src="ksvd/hook" w=736 h=215 mw=350 mh=400 alt="고양이 사진과 나무 사진, 각각에서 학습한 원자 144개. 고양이의 원자는 여러 방향의 부드러운 에지가 많고, 나무의 원자는 가는 선과 점처럼 작은 무늬가 많다" text="320×320 사진에서 뽑은 8×8 patch로 학습한 원자 256개 가운데 많이 쓰인 144개이다. 원자마다 최댓값으로 나누어 표시했다." %}

같은 코드로 학습했는데 고양이 사진에서는 여러 방향의 부드러운 에지가, 나무 사진에서는 가는 선과 점이 나왔다. 이 원자들을 구하는 과정을 유도하고, DCT를 그대로 쓸 때보다 얼마나 나은지 확인했다.

1. 원자를 하나씩 고르는 OMP는 가장 많이 줄어드는 원자를 고르고, 지금까지 고른 원자의 계수를 모두 다시 구한다. 그래서 같은 원자를 두 번 고르지 않는다.
2. OMP가 항상 맞는다고 증명되는 범위는 원자 하나뿐이었다. 실제로는 무작위 사전에서 10개를 섞어도 98%를 정확히 찾았다.
3. 원자 네 개로 나타낸 고양이 patch의 오차(rms)는 DCT 사전이 2.1, 학습한 사전이 1.5였다.
4. 잡음 제거의 PSNR에서는 차이가 0.1~0.4 dB로 줄었다. 다른 사진에서 학습한 사전은 DCT보다 나쁠 수도 있었다.

## 원자를 하나씩 고르기

8×8 patch를 펼친 길이 64의 벡터를 $$y$$, 길이가 1인 원자 256개를 열로 가진 행렬을 $$D$$라고 한다. 0이 아닌 계수를 $$T$$개까지만 허용한다.

$$\min_a\Vert y-Da\Vert^2\quad\text{s.t.}\ \Vert a\Vert_0\le T$$

$$\Vert a\Vert_0$$는 0이 아닌 성분의 수이다. 256개에서 4개를 고르는 방법은 1억 7천만 가지, 10개를 고르는 방법은 $$2.8\times10^{17}$$가지라서 모두 비교할 수 없다. $$\Vert a\Vert_0$$를 절댓값의 합으로 바꾸면 [ISTA](/영상처리/2024/01/19/ISTA-and-FISTA/)로 풀 수 있지만, 고른 계수까지 $$\lambda$$만큼 작아진다. OMP(orthogonal matching pursuit)는 개수를 그대로 두고 하나씩 고른다.

지금까지 나타내지 못한 부분을 $$r$$이라고 하고 $$r=y$$에서 시작한다. 원자 $$d_j$$ 하나로 줄일 수 있는 양은 계수에 대해 미분하면 나온다.

$$\min_c\Vert r-c\,d_j\Vert^2=\Vert r\Vert^2-(d_j^{\mathsf T}r)^2$$

$$\vert d_j^{\mathsf T}r\vert$$가 가장 큰 원자를 고르면 된다. 고른 원자의 집합을 $$S$$, 그 열만 모은 행렬을 $$D_S$$라고 하고, 계수를 모두 다시 구한다.

$$\begin{gathered}a_S=(D_S^{\mathsf T}D_S)^{-1}D_S^{\mathsf T}y\\[4pt]r=y-D_Sa_S\end{gathered}$$

이 식을 넣어 보면 $$D_S^{\mathsf T}r=0$$이다. 남은 $$r$$이 고른 원자와 모두 직교하므로 같은 원자가 다시 뽑히지 않고, 64번 안에 반드시 끝난다. $$T$$개를 골랐거나 $$\Vert r\Vert$$이 정해 둔 값보다 작아지면 멈춘다.

## 정확한 원자를 찾는 조건

$$y$$가 실제로 원자 $$T$$개를 섞은 것일 때 OMP가 그 원자들을 찾는지 확인한다. 서로 다른 두 원자의 내적 가운데 가장 큰 값을 $$\mu$$라고 한다(coherence). 섞은 원자 중 계수가 가장 큰 것을 $$a_1$$이라고 하면, 맞는 원자의 내적은 다른 원자가 최대로 방해해도 다음 값 이상이다.

$$\vert d_1^{\mathsf T}y\vert\ge\vert a_1\vert\bigl(1-(T-1)\mu\bigr)$$

섞지 않은 원자의 내적은 아무리 커도 다음 값 이하이다.

$$\vert d_j^{\mathsf T}y\vert\le\vert a_1\vert\,T\mu\qquad(j\notin S)$$

첫 값이 더 크면 틀린 원자가 뽑히지 않는다. 맞는 원자를 뺀 뒤의 $$r$$도 같은 $$T$$개의 조합이므로 매번 같은 부등식을 쓸 수 있다.

$$T\lt\frac12\Bigl(1+\frac1\mu\Bigr)$$

Tropp가 2004년에 증명한 조건이다. 원자 256개를 무작위로 만든 사전은 $$\mu=0.53$$이라 한계가 1.45이고, 16×16가지 주파수의 DCT 사전은 $$\mu=0.98$$이라 1.01이다. 둘 다 원자 하나일 때만 보장된다. 무작위로 원자를 섞어 실제로 얼마나 찾는지 세어 봤다.

{% include plot.html src="ksvd/recover" w=736 h=270 mw=350 mh=300 alt="섞은 원자의 수에 따라 OMP가 원자를 모두 찾은 비율. 무작위 사전은 10개까지 98% 이상이고 20개에서 42%이다. DCT 사전은 4개에서 82%, 10개에서 20%로 빨리 줄어든다" text="조건마다 1,500번 시험했다. 계수는 정규분포에서 뽑았다." %}

증명은 원자들이 가장 나쁘게 겹친 경우까지 포함하므로 실제와 차이가 크다. DCT 사전에서 많이 틀리는 것은 이웃한 주파수의 원자가 서로 비슷하기 때문이다. 원자를 틀렸을 때도 오차는 크지 않았다. 10개를 섞었을 때 81%가 틀렸지만, 틀린 결과의 상대 오차는 중앙값이 5%였다. 영상을 나타내는 것이 목적이면 큰 문제가 아니다. 어떤 원자가 뽑혔는지를 특징으로 쓰려면 비슷한 원자가 많은 사전을 피해야 한다.

## 사전을 고치는 K-SVD

Patch를 열로 모은 행렬을 $$Y$$, 계수를 모은 행렬을 $$A$$라고 하고 사전까지 함께 구한다.

$$\min_{D,A}\Vert Y-DA\Vert_F^2\quad\text{s.t. 각 열의}\ \Vert a\Vert_0\le T$$

$$D$$를 고정하면 patch마다 OMP로 풀면 된다. $$A$$를 구한 다음에는 원자를 하나씩 고친다. $$A$$의 $$k$$번째 행을 $$\alpha_k^{\mathsf T}$$라고 하면 $$k$$번째 원자가 들어간 부분만 따로 쓸 수 있다.

$$Y-DA=\Bigl(Y-\sum_{j\ne k}d_j\alpha_j^{\mathsf T}\Bigr)-d_k\alpha_k^{\mathsf T}$$

괄호 안에서 $$d_k$$를 쓰는 patch의 열만 남긴 행렬을 $$E$$라고 한다. 쓰지 않는 patch를 포함하면 0이던 계수가 0이 아니게 되어 $$T$$개 제한이 깨진다. 이제 다음 문제만 남는다.

$$\min_{\Vert d\Vert=1,\ \alpha}\Vert E-d\,\alpha^{\mathsf T}\Vert_F^2$$

$$d$$를 고정하면 $$\alpha=E^{\mathsf T}d$$가 가장 좋고, 넣어서 정리하면 $$d$$만의 식이 된다.

$$\Vert E\Vert_F^2-d^{\mathsf T}EE^{\mathsf T}d$$

둘째 항을 가장 크게 하는 길이 1의 벡터는 64×64 행렬 $$EE^{\mathsf T}$$에서 고윳값이 가장 큰 고유벡터이다. $$E$$의 특잇값 분해에서 첫 벡터를 쓰는 것과 같아서, 원자 $$K$$개에 SVD를 $$K$$번 한다는 뜻으로 K-SVD라고 부른다. 원자와 계수를 함께 고치므로 다음 원자는 이미 줄어든 오차에서 계산한다. $$T=1$$이고 계수를 1로 고정하면 가까운 것끼리 모아 평균하는 k-means가 된다.

DCT 사전에서 시작해 $$T=4$$로 30번 반복했다. 오차의 rms는 고양이 patch가 2.12에서 1.10으로, 나무 patch가 8.81에서 6.65로 줄었다. 원자를 고치는 동안에는 오차가 커질 수 없지만 바로 다음 OMP에서는 조금 커지기도 했다. 나무 사진의 마지막 반복에서는 6.627이 6.648로 커졌다가 원자를 고친 뒤 6.624가 되었다. OMP는 앞의 계수를 이어받지 않고 처음부터 다시 고르며, 가장 좋은 조합을 찾는다는 보장도 없기 때문이다. 한 번의 반복 전체로 보면 매번 줄었다.

{% include plot.html src="ksvd/approx" w=736 h=280 mw=350 mh=520 alt="원자의 수에 따른 근사 오차. 고양이 사진에서 원자 네 개일 때 직교 DCT 2.5, DCT 사전 2.1, 학습한 사전 1.5이다. 나무 사진도 순서가 같지만 전체 오차가 더 크고, 원자가 16개이면 세 사전의 차이가 줄어든다" text="학습에 쓴 것과 같은 사진에서 다시 뽑은 patch로 쟀다. 사전은 \(T=4\)로 학습했다." %}

원자의 수를 네 배로 늘린 DCT 사전도 직교 DCT보다 낫고, 학습한 사전은 거기에서 더 줄어든다. 다만 원자를 16개까지 쓰면 고양이 사진에서는 DCT 사전(0.65)이 학습한 사전(0.74)보다 좋았다. $$T=4$$로 학습했기 때문에 네 개 안팎에서만 유리하다.

## 잡음 제거에서 멈추는 기준

Elad와 Aharon은 2006년에 K-SVD로 잡음을 제거했다. Patch에서 평균을 빼고 OMP를 하되, 원자의 수를 정하지 않고 남은 오차가 잡음만큼 작아지면 멈춘다. 원본에 있던 모양은 원자 몇 개로 나타나고 잡음은 어떤 원자와도 잘 맞지 않아서 $$r$$에 남는다.

잡음의 표준편차가 $$\sigma$$이면 patch에 든 잡음의 에너지 $$\Vert n\Vert^2/\sigma^2$$는 자유도 64인 카이제곱 분포를 따른다. 평균은 64, 표준편차는 $$\sqrt{128}=11.3$$이다. 평균에서 멈추면 잡음이 평균보다 센 patch마다 잡음에 맞춘 원자를 더하게 된다. 그래서 기준을 조금 높인다.

$$\Vert r\Vert\le C\sigma\sqrt{64},\qquad C=1.15$$

$$1.15^2\times64=84.6$$이고, 잡음만 있는 patch의 96%가 이보다 작다. 평평한 patch 대부분이 원자를 하나도 쓰지 않고 평균만 남는다. $$\sigma=20$$에서 $$C$$를 바꾼 결과이다(PSNR, dB).

| $$C$$ | 고양이 | 나무 |
|---:|---:|---:|
| 1.0 | 35.37 | 33.34 |
| 1.1 | 37.22 | 34.42 |
| 1.15 | 37.38 | 34.48 |
| 1.2 | 37.25 | 34.38 |
| 1.3 | 36.75 | 33.95 |

두 사진 모두 1.15가 가장 좋았다. 이때 쓴 원자는 patch 하나에 평균 0.14개와 0.47개뿐이다. 겹치는 patch는 화소마다 평균한다. 논문에서는 잡음이 있는 영상도 $$30/\sigma$$의 비중으로 섞지만, 이 두 사진에서는 섞지 않는 쪽이 0.2 dB와 0.1 dB 높아서 뺐다.

## 사전을 어디에서 학습할까

잡음이 있는 사진 자체에서 사전을 학습할 수 있다. 잡음은 patch마다 달라서 원자로 모이지 않고, 여러 patch에 공통으로 있는 모양만 원자가 된다. 원본이나 다른 사진에서 학습한 사전과 비교했다. 단위는 dB이다.

| 사진, $$\sigma$$ | DCT | 잡음 사진 | 원본 | 다른 사진 |
|---|---:|---:|---:|---:|
| 고양이 10 | 40.67 | 41.10 | 41.20 | 40.67 |
| 고양이 20 | 37.05 | 37.38 | 37.60 | 37.08 |
| 고양이 40 | 33.53 | 33.60 | 33.80 | 33.55 |
| 나무 10 | 38.52 | 38.74 | 38.61 | 37.99 |
| 나무 20 | 34.12 | 34.48 | 34.59 | 33.73 |
| 나무 40 | 30.44 | 30.73 | 30.87 | 30.58 |

{% include plot.html src="ksvd/result" w=736 h=215 mw=350 mh=400 alt="잡음이 있는 나무 사진을 복원한 결과. DCT 사전과 학습한 사전의 결과가 거의 비슷하고, 두 결과 모두 하늘은 매끄럽지만 잔가지의 끝이 뭉개져 있다" text="\(\sigma=20\)인 나무 사진의 일부이다. PSNR은 순서대로 22.1, 34.1, 34.5 dB이다." %}

잡음 사진에서 학습한 사전은 DCT보다 0.1~0.4 dB 높고, 원본에서 학습한 사전과도 큰 차이가 없었다. 나무 사진에 고양이의 사전을 쓰면 $$\sigma$$가 10과 20일 때 DCT보다 오히려 0.5, 0.4 dB 낮았다. 부드러운 에지로는 잔가지를 나타내기 어렵기 때문이다. [BM3D](/영상처리/2023/12/10/BM3D/)의 공식 구현과 비교하면 K-SVD가 0.2~0.5 dB 낮다. K-SVD는 patch마다 따로 풀고, BM3D는 비슷한 patch를 묶어서 함께 처리한다.

근사 오차는 학습한 사전이 고양이 사진에서 30%, 나무 사진에서 14% 작았는데 잡음 제거에서는 차이가 작다. 잡음이 있으면 원자를 한두 개밖에 쓸 수 없고 대부분의 patch는 평균만으로 처리되어서, 사전이 달라질 여지가 적다.

## 구현

Patch 수만 개의 OMP를 한꺼번에 계산한다. 멈춘 patch는 다음 계산에서 뺀다.

```python
import cv2
import numpy as np


def omp(D, Y, eps):
    """남은 오차의 길이가 eps보다 작아질 때까지 원자를 하나씩 더한다"""
    X = np.zeros((D.shape[1], Y.shape[1]))
    R = Y.copy()
    todo = np.arange(Y.shape[1])
    S = np.zeros((0, Y.shape[1]), int)
    while True:
        go = (R[:, todo] ** 2).sum(0) > eps ** 2
        todo, S = todo[go], S[:, go]
        if len(todo) == 0:
            return X
        S = np.vstack([S, np.abs(D.T @ R[:, todo]).argmax(0)])
        A = D[:, S].transpose(2, 0, 1)                     # 고른 원자들
        At = A.transpose(0, 2, 1)
        a = np.linalg.solve(At @ A, At @ Y[:, todo].T[..., None])
        R[:, todo] = Y[:, todo] - (A @ a)[..., 0].T
        X[S, todo] = a[..., 0].T


def ksvd(Y, D, eps, n):
    D = D.copy()
    for _ in range(n):
        X = omp(D, Y, eps)
        R = Y - D @ X
        for k in range(D.shape[1]):
            w = np.flatnonzero(X[k])
            if len(w) < 2:                                 # 쓰이지 않는 원자
                v = Y[:, (R ** 2).sum(0).argmax()]
                D[:, k] = v / np.linalg.norm(v)
                continue
            E = R[:, w] + np.outer(D[:, k], X[k, w])
            D[:, k] = np.linalg.eigh(E @ E.T)[1][:, -1]
            X[k, w] = D[:, k] @ E
            R[:, w] = E - np.outer(D[:, k], X[k, w])
    return D


def denoise(y, D, eps):
    h, w = np.array(y.shape) - 7
    index = (np.arange(8)[:, None] * y.shape[1] + np.arange(8)).ravel()
    index = index[:, None] + (np.arange(h)[:, None] * y.shape[1]
                              + np.arange(w)).ravel()
    P = y.ravel()[index]
    P = D @ omp(D, P - P.mean(0), eps) + P.mean(0)
    total = np.bincount(index.ravel(), P.ravel())
    return (total / np.bincount(index.ravel())).reshape(y.shape)


def psnr(a, b):
    return 10 * np.log10(255 ** 2 / np.mean((a - b) ** 2))


i = np.arange(8)[:, None]
d = np.cos(np.pi * (i + 0.5) * np.arange(16) / 16)
d[:, 1:] -= d[:, 1:].mean(0)
dct = np.kron(d, d) / np.linalg.norm(np.kron(d, d), axis=0)

rng = np.random.default_rng(0)
x = cv2.imread("cat.webp", 0)[190:510, 330:650].astype(np.float64)
y = x + rng.normal(0, 20, x.shape)
at = rng.integers(0, 313, (20000, 2))
Y = np.array([y[r:r + 8, c:c + 8].ravel() for r, c in at]).T
eps = 1.15 * 20 * 8
D = ksvd(Y - Y.mean(0), dct, eps, 10)
print(f"DCT 사전 {psnr(denoise(y, dct, eps), x):.2f} dB, "
      f"학습한 사전 {psnr(denoise(y, D, eps), x):.2f} dB")
```

```
DCT 사전 37.05 dB, 학습한 사전 37.28 dB
```

학습부터 두 번의 잡음 제거까지 3초가 안 걸린다. 대부분의 patch가 한두 번 만에 멈추기 때문이고, 고정된 $$T=4$$로 patch 12,000개를 30번 학습할 때는 25초 정도 필요했다.

## 재구성 오차로 판단할 때

사전으로 patch를 나타낸 오차를 비교하면 그 patch가 어느 사진에서 왔는지 맞힐 수 있을 것 같다. 두 사전의 오차 중 작은 쪽을 고르게 하고, 표준편차를 1로 맞춘 patch로 확인했다.

| 원자의 수 | 고양이 patch | 나무 patch |
|---:|---:|---:|
| 1 | 83% | 47% |
| 2 | 89% | 51% |
| 4 | 91% | 63% |
| 8 | 76% | 83% |

원자를 한두 개만 쓰면 나무 patch의 절반이 고양이의 사전으로 더 잘 표현되었다. 나무 사진에도 단순한 에지가 많고, 고양이의 사전은 그런 모양을 적은 원자로 나타낸다. 오차가 작다는 것은 학습한 영상과 비슷하다는 뜻이 아니라 그 원자들로 나타내기 쉽다는 뜻이다.

정상 영상만으로 autoencoder를 학습하고 재구성 오차로 이상을 찾는 방법에도 같은 문제가 있다. 이상한 부분이 단순한 모양이면 정상에서 배운 표현으로도 잘 재구성되어 오차가 작게 나온다. 이런 방법을 쓰기 전에는 찾으려는 이상이 정상의 표현으로 얼마나 잘 재구성되는지 먼저 확인해야 한다.

## 정리

Sparse coding은 patch를 원자 몇 개로 나타내고, K-SVD는 오차 행렬의 첫 고유벡터로 원자를 하나씩 고친다. 원자 네 개로 나타낸 오차는 DCT 사전보다 14~30% 줄었지만 잡음 제거에서 얻은 이득은 0.1~0.4 dB였다. 사전은 처리할 영상과 비슷한 영상에서 학습해야 하고, 원자의 수는 실제로 쓸 수에 맞춰 학습해야 한다.

## 참고 문헌

- Y. C. Pati, R. Rezaiifar, P. S. Krishnaprasad, Orthogonal Matching Pursuit: Recursive Function Approximation with Applications to Wavelet Decomposition, Asilomar Conference on Signals, Systems and Computers, 40-44, 1993
- J. A. Tropp, Greed is Good: Algorithmic Results for Sparse Approximation, IEEE Transactions on Information Theory 50(10), 2231-2242, 2004
- M. Aharon, M. Elad, A. Bruckstein, K-SVD: An Algorithm for Designing Overcomplete Dictionaries for Sparse Representation, IEEE Transactions on Signal Processing 54(11), 4311-4322, 2006
- M. Elad, M. Aharon, Image Denoising Via Sparse and Redundant Representations Over Learned Dictionaries, IEEE Transactions on Image Processing 15(12), 3736-3745, 2006
