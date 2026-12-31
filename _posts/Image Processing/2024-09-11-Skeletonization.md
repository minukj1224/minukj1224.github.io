---
layout: post
title: "[영상처리] Skeleton과 Thinning"
date: 2024-09-11 23:32:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Binary Image
  - Skeleton
  - Thinning
  - clDice
excerpt: "이진 영상의 물체를 한 화소 두께의 선으로 줄이는 skeleton과 thinning을 정리했다. 연결을 유지하며 지울 수 있는 화소의 조건, Zhang-Suen 방법이 물체를 없애는 경우, 가지를 고르는 기준, 선의 길이를 재는 방법을 유도하고 확인했다."
math: true
---

## 소개

혈관, 균열, 배선처럼 가늘고 긴 물체는 넓이보다 길이, 갈라지는 위치, 두께가 중요하다. 물체를 한 화소 두께의 선으로 줄이면 이런 값을 쉽게 잴 수 있다. 이 선을 skeleton이라고 하고, 바깥 화소를 조금씩 지워서 선을 만드는 과정을 thinning이라고 한다.

{% include plot.html src="skeletonization/hook" w=736 h=215 mw=350 mh=400 alt="고양이 사진, 몸의 mask에서 구한 medial axis, 낮은 가지를 지운 결과, 남은 선에서 원을 그려 복원한 모양. 가지는 20개의 끝에서 6개로 줄었지만 복원한 모양은 거의 같다" text="마지막 그림은 남은 선의 화소마다 거리 변환 값을 반지름으로 하는 원을 그린 것이다. 원래 mask와의 IoU는 0.970이다." %}

확인한 내용은 다음과 같다.

1. 3×3 이웃의 256가지 배열 가운데 가운데 화소를 지워도 연결이 바뀌지 않는 것은 116가지이다.
2. Zhang-Suen 방법은 2×2 정사각형을 완전히 지우고, 두 화소 두께의 45도 선을 한 점으로 줄인다. OpenCV의 `ximgproc.thinning`도 기본값에서 결과가 같다.
3. 윤곽에 높이 2화소인 혹이 하나 있으면 물체 폭의 절반만큼 긴 가지가 생긴다. 그래서 가지는 길이가 아니라 튀어나온 높이로 골라야 한다.
4. Skeleton의 화소 수로 길이를 재면 방향에 따라 최대 29% 짧게 나온다.
5. 연결을 평가하는 clDice도 줄기가 2화소 끊어진 것은 거의 구별하지 못한다.

## Medial axis와 morphology

물체 안에 들어가고, 물체 안의 더 큰 원에 포함되지 않는 원을 maximal disc라고 한다. 이런 원의 중심을 모두 모은 것이 medial axis이다. 중심마다 반지름을 함께 적어 두면 원을 다시 그려서 물체를 복원할 수 있다. 반지름은 [거리 변환](/영상처리/2024/09/03/Distance-Transform/)의 값이다.

[Morphology](/영상처리/2024/08/08/Morphology/)로 쓰면 더 간단하다. 원 대신 구조 요소 $$B$$를 $$k$$번 더한 모양을 $$kB$$라고 쓴다. $$A$$를 $$kB$$로 침식한 결과에는 $$kB$$를 놓을 수 있는 중심이 모두 들어 있다. 그 가운데 $$B$$ 하나를 더 놓을 수 있는 곳을 빼면 크기가 정확히 $$k$$인 것만 남는다.

$$S_k=(A\ominus kB)\setminus\left((A\ominus kB)\circ B\right)$$

복원은 $$S_k$$를 $$kB$$로 팽창해서 합치는 것이다. $$A_k=A\ominus kB$$로 두면 $$A_k\circ B=A_{k+1}\oplus B$$이므로 $$A_k$$는 $$S_k$$와 $$A_{k+1}\oplus B$$를 합친 것이다. 양쪽을 $$kB$$로 팽창하면 다음 식이 되고, 물체가 없어지는 크기 $$K$$까지 이어서 더하면 처음의 $$A$$가 나온다.

$$\begin{aligned}A_k\oplus kB=\;&(S_k\oplus kB)\\&\cup\left(A_{k+1}\oplus(k+1)B\right)\end{aligned}$$

$$A=\bigcup_{k=0}^{K}\left(S_k\oplus kB\right)$$

임의로 만든 덩어리 영상(45,076화소, 연결 요소 80개)으로 확인하면 3×3 구조 요소의 skeleton은 6,810화소이고 원래 영상을 화소 하나까지 똑같이 복원했다. 하지만 이 6,810화소는 1,728조각으로 끊어져 있다. 식의 어디에도 이웃한 중심끼리 이어져야 한다는 조건이 없기 때문이다. 모양을 저장할 때는 쓸 수 있지만 길이를 재거나 갈라지는 곳을 찾을 때는 쓸 수 없다.

## 지워도 되는 화소

연결을 유지하려면 화소를 하나 지울 때마다 확인해야 한다. 지워도 물체의 개수와 구멍의 개수가 바뀌지 않는 화소를 simple point라고 한다. 물체를 8-연결, 배경을 4-연결로 보면([연결 요소](/영상처리/2024/08/31/Connected-Components/)에서 정리한 짝이다) 3×3 이웃만 보고 판단할 수 있다. 가운데를 지웠을 때 이웃의 물체 화소가 한 덩어리로 남아 있고, 가운데와 변을 맞댄 배경도 한 덩어리이면 된다. 256가지 배열을 모두 세면 116가지가 이 조건을 만족한다.

Zhang-Suen 방법은 더 간단한 조건을 쓴다. 이웃 8개를 위쪽부터 시계 방향으로 $$P_2,\dots,P_9$$라고 하고, 물체이면 1, 배경이면 0으로 둔다. 다음 두 조건을 만족하는 배열은 40가지이고 40가지 모두 simple point이다.

- 이웃의 물체 화소 수 $$P_2+\cdots+P_9$$가 2 이상 6 이하이다.
- 한 바퀴 돌 때 0에서 1로 바뀌는 횟수가 1번이다.

0에서 1로 한 번만 바뀌면 이웃의 물체 화소가 한 줄로 이어져 있으므로 가운데가 없어도 서로 연결된다. 이웃이 1개인 화소는 선의 끝이라서 지우면 선이 끝에서부터 짧아진다. 그래서 2개 이상이라는 조건이 붙는다. 이웃이 7개나 8개이면 가운데를 지울 때 안쪽이 파이거나 구멍이 생긴다.

## 동시에 지울 때

조건을 만족하는 화소를 하나씩 지우면 연결은 항상 유지된다. 문제는 모든 화소를 동시에 검사하고 동시에 지울 때 생긴다. 두께가 2화소인 띠에서는 위쪽 화소도 아래쪽 화소도 각각 지울 수 있으므로 한꺼번에 지우면 띠가 없어진다.

그래서 한 번을 두 단계로 나눈다. 첫 단계에서는 오른쪽과 아래쪽 경계 그리고 왼쪽 위 모서리만, 둘째 단계에서는 왼쪽과 위쪽 경계 그리고 오른쪽 아래 모서리만 지운다. 첫 단계의 조건은 다음과 같다.

$$\begin{gathered}P_2\,P_4\,P_6=0\\[4pt]P_4\,P_6\,P_8=0\end{gathered}$$

$$P_2,P_4,P_6,P_8$$은 위, 오른쪽, 아래, 왼쪽이다. 오른쪽이나 아래가 비어 있으면 두 식이 모두 0이고, 둘 다 차 있으면 위와 왼쪽이 모두 비어 있어야 한다. 가로와 세로 방향의 띠에서는 이 방법으로 충분하다.

2×2 정사각형에서는 충분하지 않다. 첫 단계에서 오른쪽 위, 왼쪽 아래, 오른쪽 아래 화소가 모두 오른쪽이나 아래가 비어 있고, 왼쪽 위 화소는 위와 왼쪽이 비어 있다. 네 화소의 이웃은 모두 3개이고 0에서 1로 바뀌는 횟수는 1번이다. 네 화소가 한꺼번에 지워져서 물체가 없어진다.

두께가 2화소인 45도 선에서는 다른 이유로 문제가 생긴다. 가운데 화소는 한 바퀴 돌 때 0에서 1로 두 번 바뀌어서 한 겹으로 줄지 않는다. 끝의 화소는 이웃이 2개라서 끝점으로 보호받지 못한다. 그래서 두 겹인 채로 양 끝에서 한 화소씩 지워지다가 한 점만 남는다. 아래 그림은 23화소짜리 선이고, 79화소짜리 선에서도 남는 것은 한 화소였다.

{% include plot.html src="skeletonization/diag" w=736 h=215 mw=350 mh=400 alt="두 겹의 45도 선에 세 가지 thinning을 적용한 결과. Zhang-Suen은 한 화소만 남고 Guo-Hall과 Lee의 방법은 선 전체가 남는다" text="회색은 지워진 화소이다. Zhang-Suen과 Guo-Hall은 OpenCV 4.10의 결과이다." %}

실제 선에서도 생긴다. 폭 1.4화소, 길이 100화소인 선을 방향과 위치를 바꿔 가며 120번 그린 다음 남은 길이를 쟀다.

| 선의 방향 | Zhang-Suen | scikit-image | Lee |
|:--|--:|--:|--:|
| 0~40도 | 98% | 100% | 99% |
| 40~44도 | 85% | 96% | 99% |
| 44~45도 | 25% | 78% | 99% |

scikit-image의 `skeletonize`는 2×2 정사각형에서 두 화소를 남기지만, 두 겹의 45도 선에서는 똑같이 한 화소만 남았다. `method='lee'`는 지울 화소를 모은 뒤 하나씩 다시 검사하면서 지우고, 위의 실험에서 선이 짧아지지 않았다. 45도 선이 많은 영상에는 이 방법을 쓴다. 어떤 방법이든 연결 요소의 개수를 처리 전후로 비교하고, 선의 길이도 원래 물체의 길이와 비교해 본다.

## 가지를 고르는 기준

Medial axis는 윤곽의 작은 변화에 크게 반응한다. 폭이 $$w$$인 띠의 윗변에 높이가 $$h$$인 혹을 붙이면, 혹에 들어가는 원의 중심이 새로 생기고 띠의 중심선까지 가지로 이어진다. 가지의 길이는 혹의 높이보다 띠의 폭에 따라 정해진다.

{% include plot.html src="skeletonization/bump" w=736 h=290 mw=350 mh=320 alt="혹의 높이를 2에서 10화소까지 바꿨을 때 가지의 길이. 폭 61인 띠에서는 높이가 2화소여도 30화소인 가지가 생긴다. 튀어나온 높이는 혹의 높이와 같다" text="폭 7화소인 혹을 세 가지 폭의 띠에 붙였다. 튀어나온 높이는 세 띠에서 모두 같다." %}

폭 61화소인 띠에 2화소 높이의 혹이 있으면 30화소 가지가 생긴다. 가지가 갈라지는 점에서 끝까지의 거리를 $$L$$, 두 점에서 거리 변환의 값을 $$r_0$$과 $$r_1$$이라고 한다. 끝점의 원은 갈라지는 점에서 $$L+r_1$$만큼 떨어진 곳까지 닿고, 갈라지는 점의 원은 $$r_0$$까지 닿는다. 가지가 실제로 더 나간 거리는 두 값의 차이이다.

$$e=L+r_1-r_0$$

위의 실험에서 $$e$$는 띠의 폭과 관계없이 $$h$$와 같았다. 고양이 mask에서 두 기준을 비교했다. 최대 길이는 지운 가지 가운데 가장 긴 것이다.

| 지운 가지 | 남은 끝점 | 최대 길이 | 복원 IoU |
|:--|--:|--:|--:|
| 없음 | 20 | – | 0.973 |
| 길이 40 미만 | 12 | 32 | 0.972 |
| $$e\lt4$$ | 11 | 57 | 0.972 |
| $$e\lt8$$ | 6 | 102 | 0.970 |

$$e\lt8$$로 지운 가지에는 102화소짜리도 있지만 IoU는 0.0035만 줄었다. 길이로 고르면 이런 가지는 남고, 짧지만 실제로 튀어나온 부분이 지워질 수 있다. $$e$$는 단위가 화소이므로 문턱값을 정하기도 쉽다. 윤곽의 오차가 2화소이면 $$e$$가 그보다 작은 가지는 믿을 근거가 없다.

## 선의 길이와 두께

Skeleton의 화소를 세면 길이가 짧게 나온다. 방향이 $$\theta$$인 선의($$0\le\theta\le45^\circ$$) 화소 수는 실제 길이의 $$\cos\theta$$배이다. 45도에서는 0.707배이다. 가로와 세로 이동에 1, 대각선 이동에 $$\sqrt2$$를 더하면 다음과 같다.

$$\begin{aligned}c(\theta)&=(\cos\theta-\sin\theta)+\sqrt2\,\sin\theta\\&=\cos\theta+(\sqrt2-1)\sin\theta\end{aligned}$$

이번에는 0도와 45도에서만 맞고 그 사이에서는 최대 8.2% 길게 나온다. 방향이 고르게 섞여 있으면 평균은 다음과 같다.

$$\begin{aligned}\frac4\pi\int_0^{\pi/4}c(\theta)\,d\theta&=\frac{8(\sqrt2-1)}\pi\\&\approx1.0548\end{aligned}$$

이 값으로 나누면 평균이 맞고 오차는 −5.2%에서 +2.6%이다. 임의의 방향으로 선 2,000개를 그려서 재면 평균이 1.000이었다.

{% include plot.html src="skeletonization/leng" w=736 h=270 mw=350 mh=290 alt="선의 방향에 따른 길이의 비율. 화소 수는 45도에서 0.71까지 내려가고, 대각선에 루트 2를 더하면 1에서 1.08, 1.055로 나누면 0.95에서 1.03이다" text="화소 수로 잰 길이는 45도에서 29% 짧다." %}

두꺼운 물체에서는 끝도 확인해야 한다. 길이 150, 폭 20화소인 띠를 임의의 방향으로 400개 그렸더니 91%가 끝에서 모서리 쪽으로 갈라져서 끝점이 3개 이상이었다. 가장 멀리 떨어진 두 끝점 사이를 재면 실제보다 평균 4.4화소 짧다. 여기에 두 끝점의 거리 변환 값을 더하면 오차는 대부분(90%) 0.1에서 2.2화소 사이로 줄어든다. 두께는 선 위에서 거리 변환의 값을 읽어 두 배로 한다.

## 코드

Zhang-Suen 방법을 구현해서 scikit-image의 `skeletonize`와 비교하고, 혹에서 생기는 가지의 길이와 $$e$$를 쟀다.

```python
import cv2
import numpy as np
from scipy import ndimage
from skimage.morphology import skeletonize

def ring(A):
    """위쪽부터 시계 방향으로 이웃 8개"""
    P = np.pad(A, 1).astype(int)
    H, W = P.shape
    dy, dx = (-1, -1, 0, 1, 1, 1, 0, -1), (0, 1, 1, 1, 0, -1, -1, -1)
    return [P[1 + y:H - 1 + y, 1 + x:W - 1 + x] for y, x in zip(dy, dx)]

def zhang_suen(A):
    A = A.astype(bool)
    while True:
        before = A.sum()
        for step in 0, 1:
            n = ring(A)
            count = sum(n)
            turns = sum((n[i - 1] == 0) & (n[i] == 1) for i in range(8))
            up, right, down, left = n[0], n[2], n[4], n[6]
            if step == 0:
                side = up * right * down + right * down * left == 0
            else:
                side = up * right * left + up * down * left == 0
            A = A & ~((count >= 2) & (count <= 6) & (turns == 1) & side)
        if A.sum() == before:
            return A

parts = lambda A: ndimage.label(A, np.ones((3, 3)))[1]
square = np.pad(np.ones((2, 2), bool), 4)
diagonal = np.pad(np.eye(20) + np.eye(20, k=1), 4) > 0
rng = np.random.default_rng(0)
blobs = cv2.GaussianBlur(rng.random((300, 300)), (0, 0), 3) > .5
for name, A in ('2x2', square), ('두 겹 대각선', diagonal), ('덩어리', blobs):
    a, b = zhang_suen(A), skeletonize(A)
    print(f'{name}: 화소 {A.sum()} -> {a.sum()} / {b.sum()}, '
          f'요소 {parts(A)} -> {parts(a)} / {parts(b)}')

# 띠에 폭 7, 높이 h인 혹을 붙였을 때 생기는 가지
for w in 15, 31, 61:
    for h in 2, 5:
        A = np.zeros((w + 40, 300), bool)
        A[20:20 + w, 20:280] = True
        A[20 - h:20, 147:154] = True
        D = ndimage.distance_transform_edt(A)
        y, x = np.nonzero(skeletonize(A)[:, 130:171])
        tip, axis = y.min(), 20 + w // 2
        r = D[tip, 130 + x[y.argmin()]]
        print(f'폭 {w}, 혹 {h}: 가지 길이 {axis - tip}, '
              f'튀어나온 높이 {axis - tip + r - D[axis, 150]:.1f}')
```

```
2x2: 화소 4 -> 0 / 2, 요소 1 -> 0 / 1
두 겹 대각선: 화소 39 -> 1 / 1, 요소 1 -> 1 / 1
덩어리: 화소 45076 -> 5423 / 5609, 요소 80 -> 78 / 80
폭 15, 혹 2: 가지 길이 7, 튀어나온 높이 2.0
폭 15, 혹 5: 가지 길이 10, 튀어나온 높이 5.0
폭 31, 혹 2: 가지 길이 15, 튀어나온 높이 2.0
폭 31, 혹 5: 가지 길이 18, 튀어나온 높이 5.0
폭 61, 혹 2: 가지 길이 30, 튀어나온 높이 2.0
폭 61, 혹 5: 가지 길이 33, 튀어나온 높이 5.0
```

임의로 만든 덩어리에서도 연결 요소가 80개에서 78개로 줄었다. 2×2 크기로 줄어든 두 덩어리가 없어진 것이다. 연결 요소마다 화소가 하나 이상 남았는지 검사하는 한 줄이면 찾을 수 있다.

## clDice가 보는 것

Dice는 화소 수로 계산하므로 두꺼운 줄기가 맞으면 가는 가지를 모두 놓쳐도 점수가 높다. clDice는 skeleton으로 이 문제를 줄인다. 예측의 skeleton이 정답 안에 들어간 비율과 정답의 skeleton이 예측 안에 들어간 비율을 구해서 조화 평균을 낸다.

$$\begin{gathered}T_p=\frac{\vert S_P\cap V_L\vert}{\vert S_P\vert}\qquad T_s=\frac{\vert S_L\cap V_P\vert}{\vert S_L\vert}\\[6pt]\text{clDice}=\frac{2\,T_p\,T_s}{T_p+T_s}\end{gathered}$$

$$V_P$$와 $$V_L$$은 예측과 정답의 mask이고 $$S_P$$와 $$S_L$$은 각각의 skeleton이다. 굵은 줄기에 가는 가지 여섯 개가 붙은 mask로 계산했다.

{% include plot.html src="skeletonization/cld" w=736 h=215 mw=350 mh=400 alt="굵은 줄기와 가는 가지 여섯 개로 된 정답, 가지를 모두 놓친 예측, 줄기가 끊어진 예측, 1화소 두껍게 나온 예측" text="줄기가 끊긴 그림은 보이도록 끊긴 폭을 키웠다. 표의 값은 2화소를 끊은 결과이다." %}

| 예측 | Dice | clDice | 연결 요소 |
|:--|--:|--:|--:|
| 가지를 모두 놓침 | 0.790 | 0.502 | 1 |
| 줄기를 2화소 끊음 | 0.998 | 0.999 | 2 |
| 가지 세 개를 2화소씩 끊음 | 0.998 | 0.997 | 4 |
| 1화소 팽창 | 0.899 | 1.000 | 1 |

가지를 놓친 예측의 점수는 크게 내려가고, 두께만 다른 예측은 만점이다. 길이를 기준으로 평가하는 목적에는 맞다. 그러나 끊긴 곳은 길이가 2화소뿐이라 점수에 거의 나타나지 않는다. 연결이 정말 중요한 문제에서는 연결 요소와 구멍의 개수를 따로 세어야 한다.

학습에 쓰려면 skeleton이 미분되어야 한다. 논문의 soft-skeleton은 최솟값 pooling으로 침식을, 최댓값 pooling으로 팽창을 대신하며, 앞에서 본 $$S_k$$를 그대로 계산해서 합친다. 그래서 두 가지 성질도 그대로 따라온다. 결과가 끊어진 조각일 수 있고, 반복 횟수가 가장 두꺼운 물체의 반지름보다 작으면 안쪽이 빠진다. 데이터를 확대해서 학습할 때는 반복 횟수도 함께 늘려야 한다.

## 정리

모양을 그대로 저장하려면 medial axis와 반지름을, 길이와 갈라지는 곳을 보려면 연결을 유지하는 thinning을 쓴다. Thinning은 결과의 연결 요소를 처리 전과 비교하고, 가지는 튀어나온 높이로 고르고, 길이는 방향에 따른 비율로 보정한다.

## 참고 문헌

- T. Y. Zhang, C. Y. Suen, A Fast Parallel Algorithm for Thinning Digital Patterns, Communications of the ACM 27(3), 236-239, 1984
- Z. Guo, R. W. Hall, Parallel Thinning with Two-Subiteration Algorithms, Communications of the ACM 32(3), 359-373, 1989
- T. C. Lee, R. L. Kashyap, C. N. Chu, Building Skeleton Models via 3-D Medial Surface/Axis Thinning Algorithms, CVGIP: Graphical Models and Image Processing 56(6), 462-478, 1994
- S. Shit et al., clDice - A Novel Topology-Preserving Loss Function for Tubular Structure Segmentation, CVPR 2021
