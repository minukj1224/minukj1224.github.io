---
layout: post
title: "[영상처리] Normalized Cut"
date: 2026-05-25 22:51:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Segmentation
  - Normalized Cut
  - Spectral Clustering
  - Eigenvector
excerpt: "Normalized cut은 물체가 무엇인지 알려 주지 않아도 비슷한 화소끼리 영상을 나눈다. 이 문제가 고유벡터를 구하는 문제로 바뀌는 과정을 유도하고, 고유벡터가 물체 대신 고른 하늘을 자르는 조건을 식으로 구했다. 색 대신 ViT의 토큰으로 그래프를 만들면 결과가 얼마나 달라지는지도 쟀다."
math: true
---

[Graph cut](/영상처리/2026/03/14/Graph-Cut/)으로 물체를 나누려면 물체와 배경의 색을 미리 알려 주어야 한다. Normalized cut은 그런 정보 없이, 이웃한 화소가 얼마나 비슷한지만 보고 영상을 나눈다 (Shi와 Malik, 2000). 답은 행렬의 고유벡터에서 나온다.

{% include plot.html src="normalized-cut/hook" w=736 h=270 mw=350 mh=142 alt="색으로 만든 그래프와 ViT 토큰으로 만든 그래프에서 고양이 사진을 둘로 나눈 결과" text="둘로 나눈 결과에서 작은 쪽이나 배경 쪽을 어둡게 했다. 색 그래프는 커튼을 떼어 내고, 토큰 그래프는 고양이를 나눈다. 토큰은 480×480 입력, 문턱값 0.3으로 구했다." %}

계산 방법은 같고 노드 사이의 가중치만 다르다. 이 글에서 구한 내용은 다음과 같다.

1. Normalized cut의 값은 비슷한 화소로 옮겨 다니는 확률 걸음이 한 걸음에 반대쪽으로 넘어갈 확률의 합이다. 둘째로 작은 고윳값은 이 값의 하한이다.
2. 고유벡터는 물체보다 고른 영역을 먼저 자르기 쉽다. 한 변이 $$N$$화소이면 물체의 경계가 원래 문제에서 필요한 것보다 $$0.41N$$배 약하게 이어져 있어야 물체가 먼저 나온다.
3. 노드가 $$n$$개인 고른 영상에서도 $$\pi^2/(4n)$$인 고윳값이 나온다. 이보다 작은 고윳값만 세면 몇 개로 나눌지 정할 수 있다.
4. COCO 영상 604장에서 물체 상자를 맞힌 비율은 색 그래프가 0.21, ViT 토큰 그래프가 0.31이었다.

## Ncut의 정의

화소나 영역을 노드로 놓고, 비슷한 두 노드 $$i$$, $$j$$ 사이에 큰 가중치 $$w_{ij}$$를 준다. 노드를 $$A$$와 $$B$$로 나누면서 끊은 가중치의 합을 $$\mathrm{cut}(A, B)$$라고 한다. 이 값만 줄이면 노드 몇 개만 떼어 내는 답이 나오기 쉽다. 끊는 변의 수가 적기 때문이다. 고양이 사진을 [SLIC](/영상처리/2026/05/10/SLIC/) 영역 400개로 나눈 그래프에서 구한 최소 절단은 영역 2개, 화소로는 0.4%를 떼어 냈다.

Shi와 Malik은 끊은 양을 각 묶음의 크기로 나누었다. 노드의 가중치 합을 $$d_i = \sum_j w_{ij}$$, 묶음의 크기를 $$V_A = \sum_{i \in A} d_i$$로 쓰면 다음과 같다.

$$ \mathrm{Ncut} = \frac{\mathrm{cut}(A, B)}{V_A} + \frac{\mathrm{cut}(A, B)}{V_B} \tag{1} $$

이 식은 확률로도 읽을 수 있다 (Meilă와 Shi, 2001). 노드 $$i$$에서 $$j$$로 옮겨 갈 확률을 $$p_{ij} = w_{ij}/d_i$$로 정하면, 오래 걸었을 때 노드 $$i$$에 있을 확률은 $$d_i$$에 비례한다. 지금 $$A$$에 있을 때 다음 걸음에 $$B$$로 갈 확률은

$$ \sum_{i \in A} \frac{d_i}{V_A} \sum_{j \in B} \frac{w_{ij}}{d_i} = \frac{\mathrm{cut}(A, B)}{V_A} \tag{2} $$

이므로 식 (1)은 양쪽에서 서로 넘어갈 확률의 합이다. 이 값이 작으면 한번 들어간 묶음에서 잘 나오지 않는다.

## 고유벡터로 바꾸기

전체의 크기를 $$V = V_A + V_B$$, $$A$$가 차지하는 비율을 $$k = V_A/V$$라고 쓴다. 노드마다 값 $$y_i$$를 두고 $$A$$이면 1, $$B$$이면 $$-b$$로 정한다. $$b = k/(1 - k)$$이면 두 가지 합이 간단해진다.

$$ \begin{aligned} \sum_{i \lt j} w_{ij}(y_i - y_j)^2 &= (1 + b)^2\,\mathrm{cut}(A, B) \\[4pt] \sum_i d_i y_i^2 &= V_A + b^2 V_B = bV \end{aligned} $$

$$1 + b = 1/(1 - k)$$을 넣어 나누면 식 (1)이 그대로 나온다.

$$ \begin{aligned} \frac{\sum_{i \lt j} w_{ij}(y_i - y_j)^2}{\sum_i d_i y_i^2} &= \frac{\mathrm{cut}(A, B)}{V\,k(1 - k)} \\[4pt] &= \mathrm{Ncut} \end{aligned} \tag{3} $$

$$b$$를 이렇게 정하면 $$\sum_i d_i y_i = V_A - bV_B = 0$$도 늘 성립한다. 여기까지는 근사가 없다. $$y_i$$가 1과 $$-b$$ 두 값만 가져야 해서 풀기 어려운데, 아무 실수나 가질 수 있다고 조건을 풀면 고윳값 문제가 된다. 가중치 행렬을 $$W$$, $$d_i$$를 대각선에 놓은 행렬을 $$D$$라고 하면

$$ (D - W)\,y = \lambda D\,y \tag{4} $$

이다. 가장 작은 고윳값은 0이고 고유벡터는 모든 값이 같다. $$\sum_i d_i y_i = 0$$이라는 조건은 이것을 뺀다는 뜻이므로 답은 두 번째 고유벡터다. 조건을 풀고 구한 최솟값이라서 둘째 고윳값 $$\lambda_2$$는 어떤 Ncut보다도 크지 않다.

노드 12개인 무작위 그래프 20개에서 모든 분할 2,047가지를 계산해 확인했다. 식 (3)은 오차 없이 맞았고, $$\lambda_2$$는 최소 Ncut의 0.75배쯤이었다(중앙값). 고유벡터는 실수이므로 어디에서 자를지 정해야 한다. 0에서 자르면 20개 가운데 13개에서만 최적이었다. 자르는 값을 옮겨 가며 Ncut이 가장 작은 곳을 고르면 20개 모두 최적이었다.

## 고른 영역이 잘리는 이유

큰 영상에서는 $$\lambda_2$$와 Ncut이 크게 벌어진다. 가중치가 모두 1이고 상하좌우만 이은 $$N \times N$$ 격자에서 계산할 수 있다. 가운데를 반으로 자르면 변 $$N$$개를 끊고 묶음의 크기는 $$2N^2$$씩이므로 Ncut은 $$1/N$$이다. 그런데 둘째 고유벡터는 한쪽 끝에서 다른 쪽 끝으로 천천히 변하는 $$\cos(\pi x/N)$$이고 고윳값은 훨씬 작다.

$$ \lambda_2 = \frac{2 - 2\cos(\pi/N)}{4} \approx \frac{\pi^2}{4N^2} \tag{5} $$

이웃한 노드의 차이를 조금씩 나누어 가지면 제곱의 합이 줄어들기 때문이다. 이제 격자의 가운데에 반지름 $$R$$인 원판이 있고, 원판의 경계를 지나는 가중치만 $$t$$로 작다고 한다. 경계를 지나는 변은 $$8R$$개이므로 원판의 넓이를 $$A_1$$, 나머지를 $$A_2$$라고 하면 원판을 떼어 내는 Ncut은 $$2Rt\,(1/A_1 + 1/A_2)$$다. 이 값이 식 (5)보다 작아야 원판이 둘째 고유벡터에 나온다.

$$ t^* = \frac{\pi^2}{8RN^2}\left(\frac{1}{A_1} + \frac{1}{A_2}\right)^{-1} \tag{6} $$

Ncut을 직접 비교한다면 $$1/N$$보다 작기만 하면 되므로 $$4N/\pi^2 = 0.41N$$배 큰 $$t$$까지 원판이 이긴다. $$R = N/4$$이면 직접 비교할 때의 조건은 $$t \lt 0.32$$인데, 고유벡터는 $$t \lt 0.78/N$$이어야 한다.

{% include plot.html src="normalized-cut/cross" w=736 h=290 mw=350 mh=320 alt="경계의 가중치에 따른 원판 고유벡터와 기울기 고유벡터의 고윳값" text="N = 48, R = 12. 두 선이 만나는 0.012보다 t가 크면 둘째 고유벡터는 원판이 아니라 한쪽 끝에서 다른 쪽 끝으로 변하는 기울기다." %}

실제로 순서가 바뀌는 $$t$$는 식 (6)의 0.73~0.84배다. 원판이 거의 떨어지면 기울기의 고윳값도 작아지기 때문이다. $$N = 48$$에서 원판이 없을 때 0.0011이던 값이 0.0008이 된다.

| $$N$$ | $$R/N$$ | 식 (6) | 실측 |
|---|---|---|---|
| 32 | 0.25 | 0.0250 | 0.0182 |
| 48 | 0.25 | 0.0161 | 0.0119 |
| 64 | 0.25 | 0.0123 | 0.0092 |
| 48 | 0.125 | 0.0095 | 0.0080 |

$$N = 48$$에서 $$t = 0.05$$일 때 둘째 고유벡터를 가장 좋은 곳에서 잘라도 Ncut이 0.018인데, 원판을 떼어 내면 0.0035다. 더 좋은 답이 있는데도 둘째 고유벡터만 보면 찾지 못한다.

가중치를 $$\exp(-\Delta E^2/\sigma^2)$$로 정하면 필요한 색 차이로 바꿀 수 있다. $$R = N/4$$일 때 480×480 격자에서는 색 차이가 $$2.5\sigma$$, 20×20에서는 $$1.8\sigma$$를 넘어야 한다. 노드를 줄이면 계산만 빨라지는 것이 아니라 물체를 찾기도 쉬워진다. 더 멀리 있는 화소까지 이어도 조건이 풀린다. $$N = 48$$에서 이웃의 반경을 1, 3, 5화소로 늘리면 순서가 바뀌는 $$t$$가 0.012, 0.026, 0.040으로 커졌다.

## 몇 개로 나눌지 정하기

식 (5)는 물체가 하나도 없는 영상의 고윳값이기도 하다. 노드가 $$n = N^2$$개이면 $$\pi^2/(4n)$$이다. 이보다 작은 고윳값은 실제로 끊어진 곳이 있다는 뜻이므로, 그런 고윳값의 수에 1을 더해 묶음의 수를 정할 수 있다. SLIC 영역을 노드로 놓고 맞닿은 길이에 평균색의 $$\exp(-\Delta E^2/\sigma^2)$$를 곱해 이었다. 영역이 400개이면 기준은 0.0062다. 색을 무시하고 맞닿은 길이만 썼을 때의 둘째 고윳값은 0.0063과 0.0068로 식과 비슷했다.

{% include plot.html src="normalized-cut/tree" w=736 h=212 mw=350 mh=372 alt="나무 사진의 고유벡터 세 개와 나눈 결과" text="괄호 안은 고윳값이다. σ = 10. 2번째는 하늘과 눈, 3번째는 나무를 나누고, 4번째는 가로로 변하는 기울기다." %}

나무 사진에서 0.0062보다 작은 고윳값은 두 개라서 세 묶음으로 나눈다. 고유벡터 두 개의 값을 좌표로 놓고 [K-means](/영상처리/2026/01/09/K-Means/)로 묶으면 하늘, 눈, 나무가 나온다. 나무는 넓이가 0.7%다. 4번째 고윳값 0.0070은 기준보다 크고, 고유벡터도 하늘과 눈을 함께 가로로 나누는 기울기였다.

{% include plot.html src="normalized-cut/cat" w=736 h=212 mw=350 mh=372 alt="고양이 사진의 고유벡터 세 개와 나눈 결과" text="σ = 14. 기준보다 작은 고윳값이 세 개라서 네 묶음으로 나눴다." %}

고양이 사진은 커튼과 어두운 배경이 먼저 떨어지고, 고양이는 색이 비슷한 책상과 한 묶음이 된다. 색만 보면 둘 사이가 끊어져 있지 않다.

## 코드

고양이 사진을 80×80으로 줄이고 반경 5화소 안의 화소를 이었다. 고유벡터마다 Ncut이 가장 작은 곳을 찾아 자른다.

```python
import cv2
import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import eigsh


def affinity(lab, radius, sigma):
    h, w = lab.shape[:2]
    index = np.arange(h * w).reshape(h, w)
    rows, cols, vals = [], [], []
    for dy in range(radius + 1):
        for dx in range(-radius, radius + 1):
            if dy == 0 and dx <= 0 or dy**2 + dx**2 > radius**2:
                continue
            a = np.s_[:h - dy, max(0, -dx):w - max(0, dx)]
            b = np.s_[dy:, max(0, dx):w + min(0, dx)]
            dist = ((lab[a] - lab[b]) ** 2).sum(-1)
            rows.append(index[a].ravel())
            cols.append(index[b].ravel())
            vals.append(np.exp(-dist / sigma**2).ravel())
    rows, cols, vals = map(np.concatenate, (rows, cols, vals))
    W = coo_matrix((vals, (rows, cols)), shape=(h * w, h * w))
    return (W + W.T).tocsr()


def ncut(W, d, x):
    cut = W[x][:, ~x].sum()
    return cut / d[x].sum() + cut / d[~x].sum()


size = 80
img = cv2.resize(cv2.imread("cat.webp"), (size, size),
                 interpolation=cv2.INTER_AREA)
lab = cv2.cvtColor(np.float32(img / 255), cv2.COLOR_BGR2LAB)
W = affinity(lab, radius=5, sigma=15)
d = np.asarray(W.sum(1)).ravel()
half = diags(1 / np.sqrt(d))
mu, U = eigsh(half @ W @ half, k=5, which="LA", v0=np.sqrt(d) + 1)
order = np.argsort(-mu)
lam, Y = 1 - mu[order], half @ U[:, order]             # 식 (4)
for j in range(1, 5):
    y = Y[:, j]
    cuts = np.linspace(y.min(), y.max(), 102)[1:-1]
    scores = [ncut(W, d, y > c) for c in cuts]
    x = y > cuts[np.argmin(scores)]
    print(f"{j + 1}번째  고윳값 {lam[j]:.4f}  Ncut {min(scores):.4f}"
          f"  평균에서 자르면 {ncut(W, d, y > y.mean()):.4f}"
          f"  작은 쪽 {100 * min(x.mean(), 1 - x.mean()):.0f}%")
```

```
2번째  고윳값 0.0014  Ncut 0.0077  평균에서 자르면 0.0135  작은 쪽 21%
3번째  고윳값 0.0038  Ncut 0.0307  평균에서 자르면 0.0551  작은 쪽 13%
4번째  고윳값 0.0077  Ncut 0.0492  평균에서 자르면 0.0730  작은 쪽 15%
5번째  고윳값 0.0089  Ncut 0.0497  평균에서 자르면 0.0750  작은 쪽 30%
```

모든 줄에서 고윳값이 Ncut보다 작다. $$\sigma$$를 10으로 줄이면 둘째 고유벡터가 오른쪽 끝의 화소 3개만 떼어 낸다. 그 화소들을 잇는 가중치가 0에 가까워서 크기로 나누어도 Ncut이 0.0002밖에 되지 않는다. 가중치를 지수함수로 정하면 작은 조각이 떨어지는 문제가 다시 나올 수 있으므로, 결과에서 묶음의 크기를 확인해야 한다.

## 모델을 만들 때

Softmax attention의 행렬은 각 행의 합이 1이다. Query와 key가 같으면 $$w_{ij} = \exp(q_i \cdot q_j/s)$$가 대칭이므로($$s$$는 상수) 식 (2)의 확률 $$p_{ij}$$와 정확히 같은 꼴이다. 토큰에 attention을 되풀이하면 고유벡터 방향의 차이가 한 번에 $$1 - \lambda$$배로 줄어든다. 입력을 더하는 residual connection까지 넣어 평균하면 $$1 - \lambda/2$$배다. 고윳값이 작은 방향, 곧 서로 잘 이어지지 않은 묶음 사이의 차이가 가장 오래 남는다. 위의 나무 사진 그래프에 무작위 값을 넣고 100번 섞었더니 분산이 묶음 안에서는 0.3%, 묶음 사이에서는 77% 남았다.

학습한 ViT의 토큰을 노드로 놓고 normalized cut을 계산하는 방법도 있다. TokenCut은 토큰의 코사인 유사도가 문턱값보다 크면 1, 작으면 $$10^{-5}$$을 가중치로 주고 모든 쌍을 잇는다 (Wang 외, 2022). 거리와 관계없이 이으므로 고른 영역 안에서는 한 걸음에 어디든 갈 수 있고, 식 (5)의 기울기가 나오지 않는다.

ImageNet으로 학습한 ViT-Ti/16에 COCO 영상을 384×384로 넣고 8번째 블록의 토큰으로 계산했다. 둘로 나눈 다음 영상의 가장자리에 덜 닿는 쪽을 물체로 보았고, 그 영역을 감싼 상자가 정답 상자 하나와 IoU 0.5 이상으로 겹치면 맞힌 것으로 셌다. 블록과 문턱값 0.2는 다른 영상 605장에서 정했다.

| 방법 | 맞힌 비율 |
|---|---|
| 영상 전체를 상자로 | 0.15 |
| 가운데에 절반 넓이의 상자 | 0.23 |
| 색 그래프 | 0.21 |
| 토큰 그래프 | 0.31 |

색 그래프는 가운데에 상자를 그리는 것보다도 낮았다. 가중치를 토큰으로 바꾼 것만으로 비율이 1.5배가 됐다. TokenCut 논문은 DINO로 학습한 ViT-S/16으로 COCO 영상 약 2만 장에서 0.588을 보고했다. 영상과 모델이 달라서 바로 비교할 수는 없지만, 나누는 방법보다 특징이 결과를 정한다고 본다. 마지막 블록의 토큰으로 계산하면 문턱값을 0.1부터 0.5까지 바꿔도 영상 모서리의 토큰 열 개 남짓만 떨어져 나왔다. 어느 층을 쓸지도 확인해야 한다.

## 정리

- 둘째 고윳값은 Ncut의 하한이다. 자를 값은 0이나 평균으로 정하지 말고 Ncut을 계산해서 고른다.
- 고른 영역이 넓으면 둘째 고유벡터가 물체를 놓친다. 노드를 줄이거나 먼 노드까지 잇고, 고유벡터를 여러 개 쓴다.
- $$\pi^2/(4n)$$보다 작은 고윳값의 수로 묶음의 수를 정할 수 있다.
- 색으로 이어진 물체는 색 그래프로 나눌 수 없다. 가중치를 만드는 특징을 먼저 바꾼다.

## 참고 문헌

- J. Shi, J. Malik, "Normalized Cuts and Image Segmentation", IEEE Transactions on Pattern Analysis and Machine Intelligence, vol. 22, no. 8, pp. 888-905, 2000.
- M. Meilă, J. Shi, "A Random Walks View of Spectral Segmentation", AISTATS, pp. 203-208, 2001.
- Y. Wang, X. Shen, S. X. Hu, Y. Yuan, J. L. Crowley, D. Vaufreydaz, "Self-Supervised Transformers for Unsupervised Object Discovery Using Normalized Cut", CVPR, 2022.
