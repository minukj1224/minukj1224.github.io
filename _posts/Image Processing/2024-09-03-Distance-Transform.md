---
layout: post
title: "[영상처리] 거리 변환"
date: 2024-09-03 20:12:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Binary Image
  - Distance Transform
  - Chamfer
  - Boundary Loss
excerpt: "물체 안의 모든 화소에서 경계까지의 거리를 구하는 거리 변환을 정리했다. 두 번 훑는 근사의 오차와 정확한 방법인 포물선의 아래쪽 경계를 유도하고, 두께 측정, 붙은 물체 나누기, boundary loss에 적용했다."
math: true
---

## 소개

이진 영상의 물체 안에 있는 화소마다 가장 가까운 배경까지의 거리를 적은 영상을 거리 변환이라고 한다. 거리가 가장 큰 곳은 물체에 들어가는 가장 큰 원의 중심이고, 같은 값을 이은 선은 물체를 그 거리만큼 침식한 윤곽이다.

{% include plot.html src="distance-transform/hook" w=736 h=215 mw=350 mh=400 alt="고양이 사진과 몸의 mask에서 구한 거리 변환, 거리가 같은 선, 가장 큰 내접원. 내접원의 중심은 배에 있고 무게중심은 가슴 가까이에 있다" text="주황색 원은 반지름 208화소인 내접원이다. 초록색 사각형은 무게중심이다." %}

두께를 재거나, 붙은 물체를 나누거나, segmentation의 경계 오차를 평가할 때 모두 이 계산을 쓴다. 확인한 내용은 다음과 같다.

1. 3×3 이웃만 쓰는 근사는 최선으로 맞춰도 오차가 ±3.96%이다. OpenCV의 3×3은 −4.5%에서 +4.1%, 5×5는 −1.8%에서 +1.9%이다.
2. 정확한 거리도 화소 수에 비례하는 시간에 구할 수 있다.
3. 화소의 중심끼리 거리를 재므로 폭이 홀수인 띠의 두께는 1화소 크게 나온다.
4. 겹친 두 원을 나눌 수 있는지는 목의 깊이 $$R-\sqrt{R^2-d^2/4}$$로 정해진다.
5. Boundary loss는 두 경계 사이 거리의 제곱을 경계를 따라 적분한 값의 절반이다.

## 이웃을 더해 가는 근사

가장 간단한 방법은 이웃의 거리에 한 걸음의 길이를 더하는 것이다. 가로와 세로 한 걸음을 $$a$$, 대각선 한 걸음을 $$b$$로 두고, 왼쪽 위에서 한 번, 오른쪽 아래에서 한 번 훑으면 끝난다. 이렇게 구한 값을 chamfer 거리라고 한다.

가로로 $$X$$, 세로로 $$Y$$만큼 떨어진 점까지는($$X\ge Y\ge0$$) 대각선으로 $$Y$$걸음, 가로로 $$X-Y$$걸음을 간다. 실제 거리가 1이고 방향이 $$\theta$$이면 $$X=\cos\theta$$, $$Y=\sin\theta$$이므로 근삿값은 다음과 같다.

$$c(\theta)=a\cos\theta+(b-a)\sin\theta$$

$$0$$에서 45도 사이에서 양 끝의 값은 $$a$$와 $$b/\sqrt2$$이고, 가장 큰 값은 $$\sqrt{a^2+(b-a)^2}$$이다. 오차가 가장 작으려면 양 끝이 1보다 작은 만큼 가운데가 1보다 커야 한다. $$b=\sqrt2\,a$$를 넣고 풀면 $$a$$가 정해진다.

$$\begin{gathered}1-a=a\sqrt{4-2\sqrt2}-1\\[4pt]a=\frac2{1+\sqrt{4-2\sqrt2}}\approx0.9604\end{gathered}$$

이때 $$b\approx1.3583$$이고 오차는 ±3.96%이다. 두 값을 어떻게 골라도 이보다 줄일 수 없다. 정수로 계산하려고 3과 4를 쓰고 3으로 나누면 −5.7%에서 +5.4%이다. Borgefors의 논문이 이런 값을 정리했다.

{% include plot.html src="distance-transform/cham" w=736 h=215 mw=350 mh=400 alt="한 점에서 거리가 40, 80, 120인 선. L1은 마름모, 체스판 거리는 정사각형, 3×3 근사는 팔각형, 5×5 근사는 십육각형에 가깝고 실제 거리는 원이다" text="파란 선은 근사한 거리가 40, 80, 120인 곳, 주황색 원은 실제 거리이다." %}

한 걸음에 가로 2칸, 세로 1칸을 가는 이동을 더하면 5×5 근사가 되고 오차가 2% 아래로 내려간다. OpenCV의 `distanceTransform`에 mask 크기로 3이나 5를 넣으면 이 근사값이 나온다. 정확한 값이 필요하면 `DIST_MASK_PRECISE`를 넣는다.

## 포물선의 아래쪽 경계

배경이면 0, 물체이면 무한대인 함수를 $$f$$라고 하면 거리의 제곱은 다음과 같이 쓸 수 있다.

$$\begin{aligned}D^2(x,y)=\min_{p,q}\big(&(x-p)^2+(y-q)^2\\&+f(p,q)\big)\end{aligned}$$

$$p$$는 $$(y-q)^2$$과 관계가 없으므로 안쪽에서 먼저 최솟값을 구할 수 있다.

$$\begin{aligned}g(x,q)&=\min_p\left((x-p)^2+f(p,q)\right)\\[4pt]D^2(x,y)&=\min_q\left((y-q)^2+g(x,q)\right)\end{aligned}$$

가로로 한 번, 세로로 한 번 같은 1차원 문제를 풀면 된다. [밝기 영상의 morphology](/영상처리/2024/08/24/Grayscale-Morphology/)로 보면 높이가 $$-p^2$$인 kernel로 침식하는 것과 같다.

1차원 문제는 위치 $$p$$마다 꼭짓점이 $$(p,f(p))$$인 포물선을 그리고 가장 낮은 값을 고르는 것이다. 포물선은 모두 같은 모양이라서 둘의 차이는 $$x$$의 일차식이다. 그래서 정확히 한 번 만난다. $$p\lt q$$일 때 만나는 위치는 다음과 같다.

$$s=\frac{\left(f(q)+q^2\right)-\left(f(p)+p^2\right)}{2(q-p)}$$

$$s$$보다 왼쪽에서는 $$p$$의 포물선이, 오른쪽에서는 $$q$$의 포물선이 더 낮다.

{% include plot.html src="distance-transform/env" w=736 h=270 mw=350 mh=300 alt="높이가 다른 포물선 다섯 개와 가장 낮은 값을 이은 선. 8에 있는 포물선은 양옆보다 높아서 한 번도 가장 낮은 값이 되지 않는다" text="8에 있는 포물선은 이웃한 두 포물선에 가려서 쓰이지 않는다." %}

포물선을 왼쪽부터 하나씩 더한다. 새 포물선이 마지막 포물선과 만나는 위치가, 마지막 포물선이 시작된 위치보다 왼쪽이면 마지막 포물선은 가장 낮은 곳이 없으므로 버린다. 포물선은 한 번 들어가고 많아야 한 번 버려지므로 전체 시간은 길이에 비례한다. Felzenszwalb와 Huttenlocher의 방법이다.

## 두께와 중심

거리는 화소의 중심에서 가장 가까운 배경 화소의 중심까지 잰다. 화소 $$n$$개로 된 띠에서 가장 큰 거리는 $$n$$이 짝수이면 $$n/2$$, 홀수이면 $$(n+1)/2$$이다. 두 배를 해서 두께로 쓰면 짝수일 때는 맞고 홀수일 때는 1화소 크다.

방향이 기울면 두 경우가 섞인다. 폭이 5화소인 띠를 임의의 방향으로 400개 그려서 재면 평균 0.37화소 크게 나왔고, 폭 10화소에서는 0.05화소 컸다. 띠의 넓이를 길이로 나눈 값은 두 경우 모두 0.01화소 안에서 맞았다. 가장 두꺼운 곳을 찾을 때는 거리 변환을, 평균 두께를 잴 때는 넓이를 쓰는 편이 낫다.

물체를 대표하는 점이 필요할 때도 쓸 수 있다. 무게중심은 초승달처럼 휜 물체에서 물체 밖에 놓이지만 거리가 가장 큰 점은 항상 물체 안에 있고 경계에서 가장 멀다. SAM 논문도 점 하나로 mask를 고르는 실험에서 이 점을 입력으로 썼다.

## 붙은 물체 나누기

둥근 물체 두 개가 붙어 있으면 거리 변환에는 봉우리가 두 개 생긴다. 반지름이 $$R$$이고 중심이 $$d$$만큼 떨어진 두 원에서 봉우리의 높이는 $$R$$이고, 가운데의 목에서는 폭의 절반이다. 봉우리에서 목까지 내려가는 깊이는 다음과 같다.

$$R-\sqrt{R^2-\frac{d^2}4}$$

$$R=40$$, $$d=50$$이면 8.8화소이고 화소로 그려서 재면 8.0화소이다. $$d=20$$이면 1.3화소밖에 안 되므로 윤곽의 요철과 구별하기 어렵다.

{% include plot.html src="distance-transform/split" w=736 h=215 mw=350 mh=400 alt="긴 막대와 원 두 개가 붙은 물체, 거리 변환, 3×3 이웃에서 찾은 봉우리, 깊이가 2화소 이상인 봉우리로 나눈 결과. 막대 위에는 봉우리가 여러 개 찍히지만 깊이로 고르면 물체마다 하나만 남는다" text="거친 윤곽 때문에 3×3 이웃의 봉우리는 34개이다." %}

긴 물체에서는 중심선을 따라 거리가 거의 같아서, 윤곽이 조금만 거칠어도 봉우리가 많이 생긴다. 이 예에서는 3×3 이웃과 비교하면 34개, [h-maxima](/영상처리/2024/08/24/Grayscale-Morphology/)로 깊이가 0.5화소 이상인 것만 고르면 10개, 1화소 이상이면 3개이다. 위의 식으로 나눠야 할 물체의 목 깊이를 먼저 계산하고, 그보다 작은 값을 문턱값으로 쓰면 된다.

마지막 그림은 봉우리 세 개에서 시작해 거리가 큰 화소부터 차례로 넓힌 결과이다. Watershed라고 부르는 방법이고 목에서 두 영역이 만난다.

## 코드

포물선 방법을 구현해 SciPy와 비교하고, OpenCV의 근사 오차와 목의 깊이를 확인했다.

```python
import cv2
import numpy as np
from scipy import ndimage

def envelope(f):
    """min_q (x - q)^2 + f(q)를 모든 정수 x에서 구한다"""
    v, z = [0], [-np.inf]                         # 포물선과 그 시작 위치
    for q in range(1, len(f)):
        while True:
            p = v[-1]
            s = (f[q] + q * q - f[p] - p * p) / (2 * (q - p))
            if s > z[-1]:
                break
            v.pop(), z.pop()                      # p는 가장 낮은 곳이 없다
        v.append(q), z.append(s)
    x = np.arange(len(f))
    p = np.array(v)[np.searchsorted(z, x, 'right') - 1]
    return (x - p)**2 + f[p]

def distance(A):
    f = np.where(A, 1e12, 0.)
    f = np.array([envelope(r) for r in f])        # 가로
    return np.sqrt([envelope(c) for c in f.T]).T  # 세로

rng = np.random.default_rng(0)
A = cv2.GaussianBlur(rng.random((300, 400)), (0, 0), 6) > .48
D = distance(A)
print('SciPy와의 차이', np.abs(D - ndimage.distance_transform_edt(A)).max())

# 점 하나에서 잰 거리의 상대 오차
Z = np.ones((801, 801), np.uint8)
Z[400, 400] = 0
y, x = np.mgrid[-400:401, -400:401]
r = np.hypot(x, y)
far = (r > 200) & (r <= 400)
for name, kind, mask in (('L1', cv2.DIST_L1, 3),
                         ('L2, 3x3', cv2.DIST_L2, 3),
                         ('L2, 5x5', cv2.DIST_L2, 5),
                         ('L2, 정밀', cv2.DIST_L2, cv2.DIST_MASK_PRECISE)):
    e = cv2.distanceTransform(Z, kind, mask)[far] / r[far] - 1
    print(f'{name}: {100 * e.min():+.2f}% ~ {100 * e.max():+.2f}%')

# 겹친 원판 두 개: 목에서 거리가 얼마나 줄어드는가
R = 40
for d in 20, 30, 50:
    y, x = np.mgrid[-60:61, -100:101]
    U = (np.hypot(y, x - d / 2) <= R) | (np.hypot(y, x + d / 2) <= R)
    D = cv2.distanceTransform(U.astype(np.uint8), cv2.DIST_L2,
                              cv2.DIST_MASK_PRECISE)
    print(f'간격 {d}: 측정 {D.max() - D[60, 100]:.2f}, '
          f'식 {R - np.sqrt(R * R - d * d / 4):.2f}')
```

```
SciPy와의 차이 0.0
L1: +0.00% ~ +41.42%
L2, 3x3: -4.50% ~ +4.10%
L2, 5x5: -1.75% ~ +1.92%
L2, 정밀: -0.00% ~ +0.00%
간격 20: 측정 1.01, 식 1.27
간격 30: 측정 2.01, 식 2.92
간격 50: 측정 8.01, 식 8.78
```

## 경계의 거리로 평가하고 학습하기

두 mask의 경계가 얼마나 떨어져 있는지는 한쪽 경계에서 만든 거리 변환을 다른 쪽 경계의 위치에서 읽으면 된다. 가장 큰 값이 Hausdorff 거리(HD)이고, 95번째 백분위수를 쓰는 것이 HD95이다. 반지름 80인 원판을 정답으로 두고 비교했다.

| 예측 | Dice | HD | HD95 |
|:--|--:|--:|--:|
| 밖에 화소 하나 추가 | 0.99998 | 60.0 | 0.0 |
| 1화소 팽창 | 0.987 | 1.4 | 1.4 |
| 3화소 팽창 | 0.963 | 3.6 | 3.2 |

HD는 멀리 떨어진 화소 하나로 정해진다. HD가 크게 나온 영상은 모델을 바꾸기 전에 작은 요소가 남아 있는지부터 확인한다.

Kervadec 등의 boundary loss는 이 거리를 학습에 쓴다. 정답의 경계에서 법선 방향으로 $$\delta$$만큼 어긋난 곳을 지나가며 거리를 더하면 $$\delta^2/2$$가 된다.

$$\int_0^{\delta}t\,dt=\frac{\delta^2}2$$

그래서 예측과 정답이 다른 영역에서 거리를 모두 더한 값은 경계의 오차를 제곱해 경계를 따라 적분한 값의 절반이다. 반지름 80인 원판을 2화소 키우면 식은 $$2\pi\cdot80\cdot2^2/2=1005$$이고, 화소를 더한 값은 986이었다. 안쪽을 음수, 바깥쪽을 양수로 둔 거리 $$\phi$$를 미리 만들어 두면 예측 확률 $$s$$에 곱해서 더하기만 하면 된다.

$$L=\sum_x\phi(x)\,s(x)$$

부호가 있는 거리를 만들 때는 한 가지를 확인해야 한다. 안과 밖에서 거리 변환을 따로 구하면 경계 바로 안쪽도 1, 바로 바깥쪽도 1이므로 값이 $$-1$$에서 $$+1$$로 건너뛴다. 경계는 두 화소의 가운데에 있으니 양쪽에서 0.5를 빼야 간격이 1로 일정하다. 부호가 있는 거리를 회귀로 학습하거나 보간할 때 이 차이가 경계의 위치를 바꾼다.

## 정리

거리 변환은 가로와 세로로 나눠서 정확하게 구할 수 있으므로 근사를 쓸 이유가 많지 않다. 두께를 잴 때는 화소 중심 사이의 거리라는 점을, 물체를 나눌 때는 목의 깊이를 먼저 계산해 둔다.

## 참고 문헌

- G. Borgefors, Distance Transformations in Digital Images, Computer Vision, Graphics, and Image Processing 34(3), 344-371, 1986
- P. F. Felzenszwalb, D. P. Huttenlocher, Distance Transforms of Sampled Functions, Theory of Computing 8, 415-428, 2012
- H. Kervadec, J. Bouchtiba, C. Desrosiers, E. Granger, J. Dolz, I. Ben Ayed, Boundary Loss for Highly Unbalanced Segmentation, MIDL, PMLR 102, 285-296, 2019
- A. Kirillov et al., Segment Anything, arXiv:2304.02643, 2023
