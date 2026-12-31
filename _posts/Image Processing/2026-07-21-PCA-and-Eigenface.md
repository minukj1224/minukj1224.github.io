---
layout: post
title: "[영상처리] PCA와 Eigenface"
date: 2026-07-21 12:07:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Representation
  - PCA
  - Eigenface
  - Covariance
excerpt: "PCA는 영상 여러 장을 가장 잘 설명하는 방향 몇 개로 줄인다. 고양이 얼굴로 eigenface를 구하고, 표본이 적을 때 고윳값과 방향이 얼마나 틀어지는지 식으로 유도해 확인했다. 이상 탐지에 쓰는 공분산의 표본 수도 같은 식으로 계산했다."
math: true
---

64×64 회색조 영상은 숫자 4,096개다. 그런데 고양이 얼굴만 모으면 화소들이 함께 변하므로 훨씬 적은 숫자로 나타낼 수 있다. PCA는 표본의 공분산에서 그 방향을 구한다. 얼굴 영상에 적용해 얻은 방향을 eigenface라고 부른다 (Sirovich와 Kirby, 1987; Turk와 Pentland, 1991).

{% include plot.html src="pca-eigenface/faces" w=736 h=280 mw=350 mh=500 alt="고양이 얼굴의 평균과 주성분, 그리고 성분으로 복원한 얼굴" text="Oxford-IIIT Pet의 고양이 머리 800장에서 구한 평균과 주성분, 그 성분으로 복원한 다른 고양이. 숫자는 쓴 성분의 개수다." %}

복원한 고양이는 800장에 들어 있지 않다. 다른 고양이들의 얼굴에서 구한 방향만으로 눈과 코의 위치가 나타난다. 이 글에서 구한 내용은 다음과 같다.

1. 분산이 가장 큰 $$k$$개의 방향은 공분산의 고유벡터이고, 이 방향이 복원 오차도 가장 작게 만든다.
2. 뒤쪽의 성분은 자료를 바꾸면 전혀 다른 모양이 된다. 성분 여러 개를 묶은 공간은 그보다 훨씬 안정적이다.
3. 잡음만 있는 자료에서도 가장 큰 고윳값은 실제 분산의 $$(1+\sqrt{D/N})^2$$배로 나온다. $$D$$는 차원, $$N$$은 표본 수다.
4. 공분산의 역행렬로 거리를 재면 새 표본의 거리가 학습 표본의 $$1/(1-D/N)$$배가 된다. 표본 수가 차원과 비슷할 때 이상 탐지 성능이 가장 낮았다.

## 분산이 가장 큰 방향

영상을 길이 $$D$$인 벡터 $$\mathbf{x}$$로 편다. 평균을 뺀 표본의 공분산을 $$\mathbf{C}$$, 그 고윳값과 고유벡터를 큰 것부터 $$\lambda_i$$, $$\mathbf{u}_i$$라고 쓴다. 서로 직교하는 단위벡터 $$\mathbf{w}_1, \dots, \mathbf{w}_k$$로 영상을 나타내면, 남는 오차의 평균은 전체 분산에서 이 방향들의 분산을 뺀 값이다.

$$ \text{오차} = \sum_i \lambda_i - \sum_{j=1}^{k} \mathbf{w}_j^\top \mathbf{C}\, \mathbf{w}_j \tag{1} $$

그래서 분산을 가장 크게 하는 방향과 오차를 가장 작게 하는 방향이 같다. $$\mathbf{C} = \sum_i \lambda_i \mathbf{u}_i \mathbf{u}_i^\top$$를 넣는다.

$$ \begin{gathered} \sum_{j} \mathbf{w}_j^\top \mathbf{C}\, \mathbf{w}_j = \sum_i \lambda_i c_i \\[4pt] c_i = \sum_{j} (\mathbf{u}_i^\top \mathbf{w}_j)^2 \end{gathered} \tag{2} $$

$$c_i$$는 $$\mathbf{u}_i$$를 $$k$$차원 공간에 투영한 길이의 제곱이라서 0과 1 사이이고, 모두 더하면 $$k$$다. 합이 $$k$$로 정해져 있고 하나에 1까지만 줄 수 있으므로, 큰 고윳값부터 1씩 줄 때 식 (2)가 가장 크다. $$\mathbf{w}_j = \mathbf{u}_j$$일 때 그렇게 된다.

## 표본이 화소보다 적을 때

얼굴 800장의 공분산은 4096×4096이다. 고유벡터를 이 크기로 구할 필요는 없다. 평균을 빼고 $$\sqrt{N-1}$$로 나눈 표본을 행으로 쌓은 $$N \times D$$ 행렬을 $$\mathbf{A}$$라고 하면 $$\mathbf{C} = \mathbf{A}^\top \mathbf{A}$$다. 작은 쪽인 $$\mathbf{A}\mathbf{A}^\top$$의 고유벡터 $$\mathbf{v}$$를 구하고 양변에 $$\mathbf{A}^\top$$를 곱한다.

$$ \begin{gathered} \mathbf{A}\mathbf{A}^\top \mathbf{v} = \lambda \mathbf{v} \\[4pt] \Rightarrow\ \mathbf{C}\,(\mathbf{A}^\top \mathbf{v}) = \lambda\,(\mathbf{A}^\top \mathbf{v}) \end{gathered} \tag{3} $$

$$\mathbf{A}^\top \mathbf{v}$$를 길이 1로 맞추면 $$\mathbf{C}$$의 고유벡터다. 800×800 행렬이면 되고, 나머지 3,297개 방향의 고윳값은 0이다. Turk와 Pentland가 쓴 방법이다.

## 고양이 얼굴

Oxford-IIIT Pet에서 머리 상자가 있는 고양이 1,131장을 64×64로 맞춰 800장으로 성분을 구하고 331장은 확인에 썼다 (Parkhi 외, 2012). 성분 1은 전체 밝기다. 얼굴의 평균 밝기와 성분 1의 계수는 상관계수가 0.998이다. 성분 2는 얼굴과 머리 위 배경의 밝기 차이, 성분 3은 왼쪽과 오른쪽의 밝기 차이이고 상관계수가 둘 다 0.96이다. 고양이의 생김새보다 조명과 배경이 먼저 나온다.

분산의 절반은 성분 3개에, 80%는 24개에, 90%는 64개에, 95%는 135개에 들어 있다. 다만 이 비율은 성분을 구한 800장에서 잰 값이다. 새 얼굴에서는 남는 오차가 더 크다.

| 성분 수 | 학습 | 새 얼굴 |
|---|---|---|
| 10 | 30.5% | 31.5% |
| 50 | 12.0% | 14.4% |
| 100 | 6.8% | 9.7% |
| 200 | 3.1% | 6.4% |
| 799 | 0% | 2.4% |

성분이 많을수록 차이가 벌어진다. 799개를 쓰면 학습한 얼굴은 오차 없이 복원되지만 새 얼굴은 그렇지 않다. 성분의 수를 고를 때 학습 자료의 누적 분산만 보면 필요한 수를 적게 잡게 된다.

## 성분 하나와 부분공간

얼굴 1,130장을 절반씩 나누어 따로 PCA를 하고, 두 결과의 같은 번호끼리 내적을 제곱했다. 같은 방향이면 1이다.

{% include plot.html src="pca-eigenface/stab" w=736 h=290 mw=350 mh=310 alt="두 절반에서 구한 성분이 겹치는 정도" text="자료를 절반씩 나누어 구한 성분을 비교했다. 나누는 방법을 바꿔 16번 평균했다." %}

5번까지는 0.88 이상인데 10번은 0.18, 20번은 0.04다. 20번째 eigenface의 모양은 우연히 정해진 것이고, 얼굴의 어떤 특징을 뜻한다고 해석할 수 없다. 그런데 앞의 20개를 묶어서 만든 공간은 0.83이 겹친다. 성분들이 공간 안에서 서로 섞였을 뿐이다.

섞이는 양은 1차 섭동으로 구한다. 표본 공분산의 오차를 $$\Delta\mathbf{C}$$라고 쓰면, 구한 $$\hat{\mathbf{u}}_i$$에 $$\mathbf{u}_j$$가 $$\mathbf{u}_j^\top \Delta\mathbf{C}\, \mathbf{u}_i / (\lambda_i - \lambda_j)$$만큼 들어간다. 정규분포에서 분자의 분산은 $$\lambda_i \lambda_j / N$$이다.

$$ E(\mathbf{u}_j^\top \hat{\mathbf{u}}_i)^2 \approx \frac{\lambda_i \lambda_j}{N(\lambda_i - \lambda_j)^2} \tag{4} $$

고윳값이 10과 7이고 표본이 1,000개일 때 식은 0.0078, 난수로 300번 잰 값은 0.0084다. 얼굴 자료의 성분 5번과 6번 사이에서는 0.03으로 작지만, 10번과 11번 사이에서는 1.8이 된다. 1을 넘었다는 것은 두 성분을 구별할 수 없다는 뜻이다. 고윳값의 크기보다 이웃한 고윳값과의 간격이 중요하다.

## 잡음만 있는 자료의 고윳값

차원이 높으면 신호가 전혀 없어도 큰 고윳값이 나온다. 분산이 1인 잡음을 $$D$$차원에서 $$N$$개 모은 $$D \times N$$ 행렬을 $$\mathbf{Z}$$라고 하고 $$\gamma = D/N$$이라고 쓴다. 표본 공분산과 $$\mathbf{S} = \mathbf{Z}^\top \mathbf{Z} / N$$은 0이 아닌 고윳값이 같다. 고윳값이 있는 범위 밖의 $$\theta$$에서 다음 함수를 정의한다.

$$ g(\theta) = \frac{1}{N}\,\mathrm{tr}\,(\theta \mathbf{I} - \mathbf{S})^{-1} \tag{5} $$

역행렬의 대각 성분 하나는 첫 번째 표본 $$\mathbf{z}$$와 나머지 $$\mathbf{Z}_-$$로 나누어 구한다. 블록 역행렬에 $$\mathbf{I} + \mathbf{X}(\theta\mathbf{I} - \mathbf{X}^\top\mathbf{X})^{-1}\mathbf{X}^\top = \theta(\theta\mathbf{I} - \mathbf{X}\mathbf{X}^\top)^{-1}$$를 쓰면 분모가 정리된다.

$$ g = \frac{1}{\theta - \frac{\theta}{N}\, \mathbf{z}^\top (\theta\mathbf{I} - \mathbf{Z}_-\mathbf{Z}_-^\top/N)^{-1} \mathbf{z}} $$

$$\mathbf{z}$$는 가운데 행렬과 독립이고 분산이 1이므로, 차원이 크면 이차 형식이 행렬의 대각합과 같아진다. 이 $$D \times D$$ 행렬은 $$\mathbf{S}$$와 고윳값이 같고 0만 $$D-N$$개 더 있어서 대각합이 $$N g + (D-N)/\theta$$다. 넣어서 $$\theta$$에 대해 풀면 다음과 같다.

$$ \theta = \frac{1}{g} + \frac{\gamma}{1-g} \tag{6} $$

$$\theta$$가 아주 크면 $$g$$는 0에 가깝고, $$\theta$$를 줄이면 $$g$$가 커진다. 이 관계가 끊기는 곳, 곧 $$d\theta/dg = 0$$인 곳이 고윳값이 시작되는 자리다. $$g = 1/(1 \pm \sqrt{\gamma})$$이므로 고윳값의 범위가 나온다.

$$ (1-\sqrt{\gamma})^2 \le \lambda \le (1+\sqrt{\gamma})^2 \tag{7} $$

Marchenko와 Pastur가 구한 분포의 양 끝이다 (Marchenko와 Pastur, 1967). 실제 분산은 모든 방향에서 1인데 표본이 차원과 같은 수만 있으면 0부터 4까지 퍼진다. 난수로 잰 값은 다음과 같다(각 6번 평균).

| $$\gamma$$ | 가장 큰 값 | 식 | 가장 작은 값 | 식 |
|---|---|---|---|---|
| 0.1 | 1.72 | 1.73 | 0.47 | 0.47 |
| 0.25 | 2.22 | 2.25 | 0.26 | 0.25 |
| 1 | 3.94 | 4.00 | 0.00 | 0.00 |
| 4 | 8.91 | 9.00 | | |

## 신호가 보이는 조건

이번에는 한 방향의 분산만 $$1+\ell$$이라고 한다. 그 방향을 첫 번째 좌표로 두고, 이 좌표의 값 $$N$$개를 $$\mathbf{r}$$, 나머지 좌표로 만든 행렬을 $$\mathbf{S}$$라고 쓴다. 고윳값 방정식에서 나머지 좌표를 소거하면 앞에서 쓴 항등식 때문에 다음 식이 남는다.

$$ 1 = \frac{1}{N}\, \mathbf{r}^\top (\theta\mathbf{I} - \mathbf{S})^{-1} \mathbf{r} \approx (1+\ell)\, g(\theta) $$

$$g = 1/(1+\ell)$$을 식 (6)에 넣으면 가장 큰 고윳값이 나온다.

$$ \theta = (1+\ell)\left(1 + \frac{\gamma}{\ell}\right), \quad \ell \gt \sqrt{\gamma} \tag{8} $$

조건은 $$\theta$$가 식 (7)의 범위 밖에 있어야 한다는 것이다. $$\ell$$이 $$\sqrt{\gamma}$$보다 작으면 신호의 고윳값이 잡음의 고윳값과 같은 범위에 들어가서 구별되지 않는다 (Baik 외, 2005). 구한 고유벡터와 실제 방향이 이루는 각도 같은 방법으로 구한다. $$\theta(1+\ell)g(\theta)$$를 $$\theta$$로 미분한 값을 $$F'$$라고 하면 첫 번째 좌표의 제곱이 $$1/(1-F')$$이고, 식 (6)의 미분을 넣어 정리한다.

$$ \cos^2 = \frac{1 - \gamma/\ell^2}{1 + \gamma/\ell} \tag{9} $$

{% include plot.html src="pca-eigenface/spike" w=736 h=290 mw=350 mh=310 alt="신호의 크기에 따라 구한 방향이 실제 방향과 맞는 정도" text="\( \gamma=1 \)은 800차원에 800개, \( \gamma=4 \)는 1,200차원에 300개다. 점은 10번 평균이다." %}

식 (9)는 Paul이 구한 결과와 같다 (Paul, 2007). 필요한 표본 수로 바꾸면 $$N \gt D/\ell^2$$이어야 방향이 조금이라도 보인다. 4,096차원에서 잡음과 분산이 같은 신호($$\ell = 1$$)는 4,096장이 넘어야 보이기 시작하고, $$\cos^2$$이 0.5가 되려면 식 (9)에서 그 3배인 12,288장이 필요하다. 얼굴의 앞쪽 성분이 800장으로도 나온 것은 분산이 나머지 방향보다 훨씬 크기 때문이다.

## 성분을 몇 개 쓸까

계수로 고양이의 품종 12종을 맞혀 보았다. 800장으로 PCA와 선형 판별 분석을 학습하고 331장에서 정확도를 쟀다(5번 나눈 평균).

| 성분 수 | 정확도 |
|---|---|
| 10 | 38.9% |
| 30 | 44.8% |
| 60 | 47.2% |
| 100 | 46.7% |
| 200 | 43.9% |
| 400 | 39.4% |

화소 4,096개를 그대로 비교하는 최근접 이웃은 32.8%다. 성분을 늘리면 품종의 정보가 더 들어오지만, 60개를 넘으면 정확도가 떨어진다. 판별 분석은 공분산의 역행렬을 쓰는데, 성분이 400개이면 $$\gamma$$가 0.5라서 식 (7)의 아래쪽 끝이 0.086까지 내려간다. 표본이 우연히 적게 퍼진 방향에 12배의 가중치를 주게 된다.

## 코드

```python
import cv2
import numpy as np

def pca(X, k):
    """X의 행이 표본이다. 평균, 앞의 성분 k개(열), 고윳값"""
    (N, D), m = X.shape, X.mean(0)
    A = (X - m) / np.sqrt(N - 1)
    if N < D:                                  # N×N 행렬로 대신 푼다
        w, V = np.linalg.eigh(A @ A.T)
        U = A.T @ V[:, ::-1][:, :k]
        U /= np.linalg.norm(U, axis=0)
    else:
        w, V = np.linalg.eigh(A.T @ A)
        U = V[:, ::-1][:, :k]
    return m, U, w[::-1][:k]

def predict(l, g):
    """분산이 1+l인 방향이 하나 있을 때 가장 큰 고윳값과 cos²"""
    if l <= np.sqrt(g):
        return (1 + np.sqrt(g)) ** 2, 0.0
    return (1 + l) * (1 + g / l), (1 - g / l**2) / (1 + g / l)

def distance(X, Y):
    """X로 구한 평균과 공분산에서 Y까지의 제곱 거리의 평균 / 차원"""
    Z, Q = Y - X.mean(0), np.linalg.inv(np.cov(X.T))
    return ((Z @ Q) * Z).sum(1).mean() / X.shape[1]

rng = np.random.default_rng(0)
D, N = 1200, 300
for l in (0, 3, 6, 20):
    X = rng.normal(size=(N, D))
    X[:, 0] *= np.sqrt(1 + l)
    _, U, w = pca(X, 1)
    e, c = predict(l, D / N)
    print('l=%2d 고윳값 %4.1f (식 %4.1f), cos² %.2f (식 %.2f)' % (
        l, w[0], e, U[0, 0]**2, c))

img = cv2.imread('cat.webp', 0).astype(float)
P = np.lib.stride_tricks.sliding_window_view(img, (8, 8)).reshape(-1, 64)
P = P[rng.permutation(len(P))[:30000]]
w = pca(P, 64)[2]
print('8×8 조각의 앞 성분 8개가 가진 분산 %.1f%%' % (
    100 * w[:8].sum() / w.sum()))
G = rng.normal(size=P.shape)
for n in (80, 128, 320, 1280):
    print('표본 %4d: 난수 %.2f, 고양이 조각 %.1f, 식 %.2f' % (
        n, distance(G[:n], G[n:]), distance(P[:n], P[n:]),
        1 / (1 - 64 / n)))
```

```
l= 0 고윳값  8.9 (식  9.0), cos² 0.00 (식 0.00)
l= 3 고윳값  9.1 (식  9.3), cos² 0.23 (식 0.24)
l= 6 고윳값 11.2 (식 11.7), cos² 0.50 (식 0.53)
l=20 고윳값 26.9 (식 25.2), cos² 0.84 (식 0.83)
8×8 조각의 앞 성분 8개가 가진 분산 99.7%
표본   80: 난수 5.55, 고양이 조각 258.2, 식 5.00
표본  128: 난수 1.97, 고양이 조각 42.7, 식 2.00
표본  320: 난수 1.24, 고양이 조각 10.4, 식 1.25
표본 1280: 난수 1.05, 고양이 조각 3.3, 식 1.05
```

고윳값과 $$\cos^2$$은 식과 맞는다. 8×8 조각에서는 성분 8개가 분산의 99.7%를 갖는다. 마지막 네 줄은 다음 절에서 다룰 거리다. 난수에서는 식과 같지만 사진 조각에서는 훨씬 크다. 조각의 10%가 전체 거리의 91%를 차지하는데, 이 조각들은 에지가 있어서 밝기의 표준편차(중앙값)가 전체의 12배다. 식 (10)은 정규분포에 가까울 때의 값이고, 드물게 큰 값이 나오는 자료에서는 이보다 훨씬 나쁘다.

## 모델을 만들 때

이상 탐지에서는 정상 영상의 특징으로 평균과 공분산을 구하고, 새 특징의 Mahalanobis 거리 $$d^2 = (\mathbf{x}-\mathbf{m})^\top \mathbf{C}^{-1} (\mathbf{x}-\mathbf{m})$$를 점수로 쓰는 방법이 많다. 이때 표본 수가 중요하다.

학습에 쓴 표본의 거리를 평균하면 $$\mathbf{C}^{-1}\mathbf{C}$$의 대각합이 되어 항상 $$D$$다. 새 표본은 다르다. 표본들의 제곱합 행렬에 $$\mathbf{x}$$를 넣기 전과 넣은 뒤의 값 $$h = \mathbf{x}^\top \mathbf{B}^{-1} \mathbf{x}$$를 비교하면 Sherman-Morrison 공식에서 $$h_{\text{학습}} = h/(1+h)$$이고, 학습 표본의 평균은 $$D/N = \gamma$$다. 풀면 $$h = \gamma/(1-\gamma)$$이고, 두 거리의 비는 $$1+h$$다.

$$ \frac{E\, d^2_{\text{새}}}{E\, d^2_{\text{학습}}} \approx \frac{1}{1-\gamma} \tag{10} $$

ViT-Ti/16의 192차원 토큰을 $$N$$개 뽑아 공분산을 구하고, 다른 토큰 4,000개의 거리를 쟀다. 오경보는 학습 표본의 상위 1%를 문턱값으로 정했을 때 새 정상 토큰이 넘는 비율이다.

| $$N$$ | 거리의 비 | 식 (10) | 오경보 |
|---|---|---|---|
| 240 | 5.83 | 5.00 | 100% |
| 384 | 2.14 | 2.00 | 83% |
| 960 | 1.28 | 1.25 | 12% |
| 1,920 | 1.13 | 1.11 | 3.7% |
| 7,680 | 1.03 | 1.03 | 1.4% |

표본이 차원의 10배여도 오경보가 정한 값의 3.7배다. 문턱값은 공분산을 구할 때 쓰지 않은 정상 표본으로 정해야 한다.

탐지 성능도 달라진다. Oxford-IIIT Pet의 고양이 가운데 털이 있는 11종을 정상으로, 털이 없는 Sphynx 100장을 이상으로 두었다. 특징은 ViT-Ti/16의 마지막 층 토큰을 평균한 192차원이다.

{% include plot.html src="pca-eigenface/auc" w=736 h=300 mw=350 mh=330 alt="정상 표본 수에 따른 AUROC" text="정상 481장과 이상 100장에서 잰 AUROC. 정상 표본을 바꿔 16번 평균했다. 점선은 표본 수가 차원과 같은 192다." %}

역행렬을 쓰면 표본을 125장에서 193장으로 늘렸는데 AUROC가 0.905에서 0.709로 떨어진다. 표본 수가 차원과 비슷할 때 식 (7)의 아래쪽 끝이 0에 닿아서, 뒤집은 가중치가 끝없이 커지기 때문이다. 표본이 차원보다 적을 때는 고윳값이 0인 방향을 빼고 계산했다. 그래서 표본이 더 적은데도 성능이 높다.

해결 방법은 두 가지를 확인했다. 공분산을 단위행렬 쪽으로 조금 섞는 축소 추정은 표본이 50장일 때 0.909, 193장일 때 0.940으로 떨어지는 구간이 없다 (Ledoit와 Wolf, 2004). 섞는 비율은 193장에서 10%다. 앞의 성분 20개를 뺀 나머지의 길이, 곧 PCA의 복원 오차는 역행렬을 쓰지 않아서 0.927로 안정적이다. Eigenface 논문에서 얼굴인지 아닌지를 판단할 때 쓴 거리와 같은 값이다.

## 정리

- PCA의 성분은 분산을 가장 크게, 복원 오차를 가장 작게 만드는 방향이다.
- 뒤쪽 성분은 하나씩 해석하지 않는다. 고윳값의 간격이 좁으면 표본에 따라 서로 섞인다.
- 표본 공분산의 고윳값은 $$D/N$$만큼 퍼져 있다. 큰 값은 더 크게, 작은 값은 더 작게 나온다.
- 역행렬을 쓸 때는 표본이 차원의 10배 넘게 있는지 확인하고, 부족하면 축소 추정을 쓴다.

## 참고 문헌

- L. Sirovich, M. Kirby, "Low-Dimensional Procedure for the Characterization of Human Faces", Journal of the Optical Society of America A, vol. 4, no. 3, pp. 519-524, 1987.
- M. Turk, A. Pentland, "Eigenfaces for Recognition", Journal of Cognitive Neuroscience, vol. 3, no. 1, pp. 71-86, 1991.
- V. A. Marchenko, L. A. Pastur, "Distribution of Eigenvalues for Some Sets of Random Matrices", Mathematics of the USSR-Sbornik, vol. 1, no. 4, pp. 457-483, 1967.
- J. Baik, G. Ben Arous, S. Péché, "Phase Transition of the Largest Eigenvalue for Nonnull Complex Sample Covariance Matrices", The Annals of Probability, vol. 33, no. 5, 2005.
- D. Paul, "Asymptotics of Sample Eigenstructure for a Large Dimensional Spiked Covariance Model", Statistica Sinica, vol. 17, no. 4, pp. 1617-1642, 2007.
- O. Ledoit, M. Wolf, "A Well-Conditioned Estimator for Large-Dimensional Covariance Matrices", Journal of Multivariate Analysis, vol. 88, no. 2, pp. 365-411, 2004.
- O. M. Parkhi, A. Vedaldi, A. Zisserman, C. V. Jawahar, "Cats and Dogs", CVPR, 2012.
