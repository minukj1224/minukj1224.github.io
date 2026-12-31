---
layout: post
title: "[영상처리] 연결 요소 라벨링"
date: 2024-08-31 11:39:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Binary Image
  - Connected Components
  - Union-Find
  - Percolation
excerpt: "이어진 화소를 하나로 묶는 연결 요소 라벨링을 정리했다. 화소마다 이웃을 몇 번 확인해야 하는지, 물체와 구멍의 수를 세는 식, 잡음을 넓이로 거를 때 최소 넓이를 정하는 방법을 유도했다."
math: true
---

## 소개

이진 영상에서 물체의 수를 세거나 넓이를 재려면 이어진 화소를 하나로 묶어야 한다. 묶인 화소에 같은 번호를 붙이는 것이 연결 요소 라벨링이다. 번호가 있으면 넓이로 잡음을 거를 수 있다.

{% include plot.html src="connected-components/hook" w=736 h=215 mw=350 mh=400 alt="잡음이 섞인 나무의 이진 영상, 요소마다 다른 색을 칠한 영상, 8화소보다 작은 요소를 지운 영상, 작은 구멍도 메운 영상. 나무의 모양을 유지하면서 잡음이 거의 없어진다" text="8화소보다 작은 요소와 구멍을 차례로 없앴다." %}

[Morphology 연산](/영상처리/2024/08/08/Morphology/) 글에서 쓴 영상이다. 잡음이 없을 때의 결과와 비교한 IoU는 closing 뒤 opening이 0.763, 3×3 median이 0.844였다. 넓이로 거르면 0.856이다. 폭이 좁은 가지도 나무에 이어져 있으면 지워지지 않기 때문이다.

확인한 내용은 다음과 같다.

1. 물체를 8연결로 세면 배경은 4연결로 세야 한다. OpenCV와 SciPy는 기본값이 달라서 같은 mask의 물체 수가 다르게 나온다.
2. 비율 $$p$$로 켜진 영상에서 화소마다 확인하는 이웃은 평균 $$(2-p)^2$$개이다.
3. 물체의 수에서 구멍의 수를 뺀 값은 2×2 창의 모양만 세어 구할 수 있다.
4. 켜진 화소가 41%를 넘으면 무작위 잡음도 하나로 이어진다.
5. 잡음을 거르는 데 필요한 최소 넓이는 잡음을 흐린 정도에 따라 5화소에서 274화소까지 달라진다.

## 4연결과 8연결

위, 아래, 왼쪽, 오른쪽만 이웃으로 보면 4연결, 대각선까지 보면 8연결이다. 대각선으로 이어진 닫힌 곡선을 두 방법으로 묶으면 다음과 같다.

{% include plot.html src="connected-components/conn" w=736 h=215 mw=350 mh=400 alt="마름모 모양으로 이어진 곡선. 물체를 4연결로 보면 12개로 나뉘고, 물체와 배경을 모두 8연결로 보면 곡선 안과 밖이 이어진다. 물체는 8연결, 배경은 4연결로 보면 안과 밖이 나뉜다" text="색이 같은 화소가 하나로 묶인 화소이다." %}

물체와 배경을 모두 4연결로 보면 곡선은 화소 12개로 끊어져 있는데도 안과 밖을 나눈다. 모두 8연결로 보면 곡선은 이어져 있는데 안과 밖도 이어진다. 한쪽은 8연결, 다른 쪽은 4연결로 두어야 닫힌 곡선이 안과 밖을 나눈다는 성질이 유지된다. 구멍을 메우려고 배경을 라벨링할 때 이 점을 놓치기 쉽다.

기본값은 라이브러리마다 다르다. OpenCV의 `connectedComponents`와 scikit-image의 `label`은 8연결이고 SciPy의 `ndimage.label`은 4연결이다. 위에서 쓴 깨끗한 나무 mask도 8연결로 세면 58개, 4연결로 세면 134개이다.

## 두 번 훑는 방법

왼쪽 위에서 오른쪽 아래로 훑으면서 이미 번호가 있는 이웃 넷(왼쪽 위 $$a$$, 위 $$b$$, 오른쪽 위 $$c$$, 왼쪽 $$d$$)을 본다. 번호가 있으면 물려받고 없으면 새 번호를 만든다. 번호가 다른 두 이웃을 만나면 같은 물체라고 기록한다. 다 훑은 다음 기록을 정리해 번호를 다시 매긴다.

기록에는 union-find를 쓴다. 번호마다 부모 번호를 하나 저장하고, 부모를 따라 올라가 만나는 뿌리를 그 물체의 대표로 삼는다. 두 물체를 합칠 때는 한 뿌리의 부모를 다른 뿌리로 바꾸면 된다.

이웃 넷을 모두 볼 필요는 없다. $$b$$는 $$a$$, $$c$$, $$d$$와 모두 이웃이다. $$b$$가 켜져 있으면 나머지는 이미 $$b$$와 같은 물체로 기록되어 있으니 번호만 물려받으면 된다. $$b$$가 꺼져 있으면 $$c$$와 $$a$$를 보고, $$a$$도 꺼져 있을 때만 $$d$$를 본다. Wu, Otoo, Suzuki가 쓴 순서이다. 이웃이 켜져 있을 확률이 $$p$$이면 확인하는 횟수의 평균은 다음과 같다.

$$p+(1-p)\left(3p+4(1-p)\right)=(2-p)^2$$

$$p=0.5$$이면 2.25번이다. 켜진 화소가 모여 있는 실제 mask에서는 더 적어서, 위의 나무 mask는 1.29번, 고양이의 윤곽을 딴 960×960 mask는 1.02번이었다. 새 번호는 이웃 넷이 모두 꺼져 있을 때만 만들어지므로 2×2 안에서 두 번 만들어질 수 없다. 임시 번호는 많아야 화소 수의 4분의 1이다. 16비트로 저장할 수 있는 65,535개를 확실히 넘지 않으려면 화소가 26만 개, 즉 512×512보다 작아야 한다.

## 구멍의 수

화소를 정사각형으로 보면 물체는 면, 변, 꼭짓점으로 이루어진 도형이다. 물체의 수에서 구멍의 수를 뺀 값을 오일러 수라고 하고, 꼭짓점의 수에서 변의 수를 빼고 면의 수를 더한 값과 같다.

$$E=V-\mathcal E+F$$

이 합을 꼭짓점마다 나눠 맡긴다. 꼭짓점 하나는 2×2 창의 가운데이다. 변은 꼭짓점 두 개가, 면은 네 개가 나눠 가지므로 창 하나의 몫은 1에서 켜진 화소가 만드는 변의 수의 절반을 빼고 켜진 화소 수의 4분의 1을 더한 값이다.

| 창에서 켜진 화소 | 변 | 창 하나의 몫 |
|:--|--:|--:|
| 1개 | 2 | 1/4 |
| 이웃한 2개 | 3 | 0 |
| 대각선 2개 | 4 | −1/2 |
| 3개 | 4 | −1/4 |
| 4개 | 4 | 0 |

한 개인 창의 수를 $$Q_1$$, 세 개인 창의 수를 $$Q_3$$, 대각선인 창의 수를 $$Q_D$$라고 하면 8연결의 오일러 수가 나온다.

$$E_8=\frac{Q_1-Q_3-2Q_D}4$$

4연결에서는 대각선의 두 화소가 꼭짓점을 공유하지 않는다. 꼭짓점을 두 개로 세면 몫이 1/2이 되어 $$2Q_D$$의 부호가 바뀐다.

$$E_4=\frac{Q_1-Q_3+2Q_D}4$$

Gray가 정리한 식이다. 라벨링 없이 창의 모양만 세면 되므로 구멍이 있는지 확인하거나 문턱값을 바꿔 가며 물체 수의 변화를 볼 때 쓸 수 있다.

## 코드

위의 순서대로 구현해서 OpenCV와 비교했다. 이웃을 확인한 횟수와 오일러 수의 식도 함께 확인했다.

```python
import cv2
import numpy as np
from scipy import ndimage
from skimage import measure

def label8(A):
    """두 번 훑어서 8연결 요소에 번호를 붙인다"""
    H, W = A.shape
    L = np.zeros((H + 1, W + 2), int)
    parent, reads = [0], 0

    def root(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]         # 경로를 줄인다
            a = parent[a]
        return a

    for y, x in zip(*np.nonzero(A)):
        nw, n, ne, w = L[y, x], L[y, x + 1], L[y, x + 2], L[y + 1, x]
        reads += 1 if n else 3 if nw else 4       # n, ne, nw, w 순서로 확인
        if n:
            lab = n                               # 나머지는 n과 이미 이웃이다
        elif ne:
            lab = ne
            if nw or w:                           # 떨어져 있던 둘이 만난다
                a, b = root(ne), root(nw or w)
                parent[max(a, b)] = min(a, b)
        else:
            lab = nw or w
        if not lab:
            lab = len(parent)
            parent.append(lab)
        L[y + 1, x + 1] = lab
    flat = np.array([root(a) for a in range(len(parent))])
    final = np.unique(flat[L[1:, 1:-1]], return_inverse=True)[1]
    return final.reshape(H, W), len(parent) - 1, reads / A.sum()

def euler8(A):
    P = np.pad(A.astype(int), 1)
    a, b, c, d = P[:-1, :-1], P[:-1, 1:], P[1:, :-1], P[1:, 1:]
    s = a + b + c + d
    return ((s == 1).sum() - (s == 3).sum()
            - 2 * ((s == 2) & (a == d)).sum()) / 4

rng = np.random.default_rng(0)
for p in .2, .5, .8:
    A = rng.random((200, 200)) < p
    ours, tmp, reads = label8(A)
    n, ref = cv2.connectedComponents(A.astype(np.uint8), connectivity=8)
    pairs = len(np.unique(ours * n + ref))        # 짝의 수가 같으면 같은 분할
    holes = ndimage.label(np.pad(~A, 1, constant_values=True))[1] - 1
    print(f'p={p}: 요소 {n - 1}개, 같은 결과 {pairs == n == ours.max() + 1}, '
          f'임시 번호 {tmp}개, 이웃 확인 {reads:.2f}번')
    print(f'       오일러 수 {euler8(A):.0f} = 요소 {n - 1} - 구멍 {holes}')

A = np.eye(5, dtype=np.uint8)
print('대각선의 요소 수: OpenCV', cv2.connectedComponents(A)[0] - 1,
      '/ SciPy', ndimage.label(A)[1],
      '/ scikit-image', measure.label(A).max())
```

```
p=0.2: 요소 2903개, 같은 결과 True, 임시 번호 3343개, 이웃 확인 3.25번
       오일러 수 2846 = 요소 2903 - 구멍 57
p=0.5: 요소 143개, 같은 결과 True, 임시 번호 1318개, 이웃 확인 2.25번
       오일러 수 -2438 = 요소 143 - 구멍 2581
p=0.8: 요소 2개, 같은 결과 True, 임시 번호 91개, 이웃 확인 1.45번
       오일러 수 -4701 = 요소 2 - 구멍 4703
대각선의 요소 수: OpenCV 1 / SciPy 5 / scikit-image 1
```

이웃 확인 횟수는 $$(2-p)^2$$인 3.24, 2.25, 1.44번과 맞는다.

## 잡음이 이어지는 비율

문턱값을 낮추면 잡음도 많이 켜진다. 무작위로 켜진 화소의 비율을 높이면서 가장 큰 요소가 차지하는 비율을 쟀다.

{% include plot.html src="connected-components/perc" w=736 h=280 mw=350 mh=290 alt="켜진 화소의 비율에 따른 가장 큰 요소의 비율. 8연결은 0.407, 4연결은 0.593 근처에서 0에서 1에 가까운 값으로 갑자기 커진다" text="1500×1500 영상에서 잰 값이다." %}

8연결은 0.41 근처, 4연결은 0.59 근처에서 갑자기 하나로 이어진다. Percolation이라고 부르는 현상이고, 4연결의 경계는 0.5927로 알려져 있다. 8연결의 경계는 $$1-0.5927=0.407$$이다. 물체가 8연결로 영상을 가로지르지 못하면 배경이 4연결로 가로지르기 때문이다. 앞에서 물체와 배경의 연결을 다르게 둔 것과 같은 이유이다.

경계에 가까워지면 잡음의 덩어리가 급격히 커지므로 넓이로 거를 수 없다. 이 방법은 켜진 잡음이 몇 % 이하일 때 써야 한다.

## 최소 넓이 정하기

넓이로 거를 때 최소 넓이는 잡음에서 나올 수 있는 크기보다 커야 한다. 화소마다 독립으로 확률 $$p$$로 켜진다고 하면 화소 하나짜리 요소는 자신이 켜지고 이웃 8개가 꺼져야 하므로 화소마다 $$p(1-p)^8$$개이다. 화소 $$s$$개짜리는 이어진 모양의 가짓수 $$c_s$$를 곱하면 된다.

$$\begin{gathered}n_s\approx c_s\,p^s\\[4pt]c_s=1,\,4,\,20,\,110,\,638,\ldots\end{gathered}$$

이웃이 꺼질 확률을 1로 두었으므로 실제보다 조금 크다. $$p=0.01$$이고 화소가 1,000만 개이면 넓이가 4인 요소는 11개, 5인 요소는 0.64개로 계산된다. 실제로 잡음을 만들어 세면 4 이상은 10개, 5 이상은 0.5개였다. 최소 넓이를 5로 두면 영상 하나에서 잘못 남는 요소가 하나보다 적다.

이 계산은 화소가 서로 독립일 때만 맞는다. 잡음을 Gaussian으로 흐린 다음 같은 비율로 켜지도록 문턱값을 정하면 결과가 크게 다르다.

{% include plot.html src="connected-components/cum" w=736 h=300 mw=350 mh=310 alt="1000만 화소에서 어떤 넓이 이상인 잡음 요소의 수를 그린 그래프. 백색 잡음은 넓이 5에서 1개 아래로 내려가고, σ가 4인 Gaussian으로 흐린 잡음은 넓이 274에서 1개 아래로 내려간다" text="모두 화소의 1%가 켜지도록 문턱값을 맞췄다." %}

| 잡음 | 1% 켜짐 | 0.1% 켜짐 |
|:--|--:|--:|
| 백색 | 5 | 3 |
| $$\sigma=1$$로 흐림 | 26 | 12 |
| $$\sigma=2$$로 흐림 | 83 | 36 |
| $$\sigma=4$$로 흐림 | 274 | 116 |

1,000만 화소에서 잘못 남는 요소가 하나보다 적어지는 최소 넓이이다. 이상 탐지에서는 anomaly map을 흐려서 쓰는 경우가 많다. PaDiM은 $$\sigma=4$$를 쓴다. $$\sigma=4$$이고 1%가 켜졌을 때 10화소보다 작은 요소를 지워도 잡음 요소의 76%가 남는다. 흐린 map에는 흐린 정도에 맞는 최소 넓이가 필요하다.

## 물체 단위로 평가할 때

화소 단위의 recall은 큰 결함 하나로 거의 정해진다. 10,000화소인 결함 하나와 30화소인 결함 아홉 개가 있을 때 큰 것만 찾으면 화소의 recall은 97%이지만 결함은 10개 중 9개를 놓쳤다. MVTec AD의 PRO는 정답을 연결 요소로 나누고 요소마다 recall을 구해 평균하므로 이 경우 0.1이 된다.

이 평균에서는 화소 한두 개짜리 요소도 큰 결함과 같은 무게를 갖는다. 정답 mask를 줄이거나 회전하면서 떨어져 나온 화소가 있으면 점수가 그 화소들로 정해질 수 있다. 앞의 나무 mask처럼 연결을 무엇으로 두느냐에 따라 요소의 수가 두 배 넘게 달라지기도 한다. 직접 구현한 평가 코드와 공개된 코드의 점수가 다르면 연결의 기본값과 작은 요소의 수를 먼저 비교한다.

## 정리

연결 요소 라벨링은 화소마다 이웃을 한두 번 확인하고 union-find로 번호를 합치면 된다. 물체와 배경의 연결은 다르게 둔다. 넓이로 잡음을 거를 때는 잡음의 비율과 흐림의 정도를 재서 최소 넓이를 정해야 한다.

## 참고 문헌

- S. B. Gray, Local Properties of Binary Images in Two Dimensions, IEEE Transactions on Computers C-20(5), 551-561, 1971
- K. Wu, E. Otoo, K. Suzuki, Optimizing Two-Pass Connected-Component Labeling Algorithms, Pattern Analysis and Applications 12, 117-135, 2009
- M. E. J. Newman, R. M. Ziff, Efficient Monte Carlo Algorithm and High-Precision Results for Percolation, Physical Review Letters 85, 4104, 2000
- P. Bergmann, K. Batzner, M. Fauser, D. Sattlegger, C. Steger, The MVTec Anomaly Detection Dataset: A Comprehensive Real-World Dataset for Unsupervised Anomaly Detection, International Journal of Computer Vision 129(4), 1038-1059, 2021
- T. Defard, A. Setkov, A. Loesch, R. Audigier, PaDiM: a Patch Distribution Modeling Framework for Anomaly Detection and Localization, arXiv:2011.08785, 2020
