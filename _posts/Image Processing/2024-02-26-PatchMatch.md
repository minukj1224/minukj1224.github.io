---
layout: post
title: "[영상처리] PatchMatch"
date: 2024-02-26 23:30:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Restoration
  - PatchMatch
  - Nearest Neighbor
  - Inpainting
excerpt: "두 영상에서 비슷한 patch를 빠르게 찾는 PatchMatch를 정리했다. 무작위로 시작해도 되는 이유를 확률로 계산해 실험과 비교하고, 정확한 탐색보다 실제 움직임에 가까운 답이 나오는 것을 확인했다. 지운 영역을 한꺼번에 최적화해서 채우는 데도 사용했다."
math: true
---

## 소개

비슷한 patch를 찾는 일은 여러 곳에 쓰인다. [Non-local means](/영상처리/2023/12/02/Non-Local-Means/)와 [BM3D](/영상처리/2023/12/10/BM3D/)는 비슷한 patch를 모아 잡음을 지우고, [inpainting](/영상처리/2024/02/17/Inpainting/)은 비슷한 patch를 복사해 빈자리를 채운다. 느린 부분은 항상 탐색이다. 320×320 영상 두 장에서 7×7 patch를 모두 비교하면 patch 쌍이 97억 개이다.

Barnes 등이 2009년에 발표한 PatchMatch는 아무 위치에서나 시작한 다음, 이웃한 patch의 답을 가져오고 주변을 무작위로 찾아보는 일을 몇 번 반복한다. 미리 만들어 두는 자료구조도 없다.

{% include plot.html src="patchmatch/hook" w=736 h=215 mw=350 mh=400 alt="고양이 사진과 6도 돌린 사진 사이에서 patch마다 찾은 이동을 색으로 나타낸 지도. 무작위로 시작하면 색이 뒤섞여 있고, 한 번 반복하면 대부분 매끄럽게 정리된다. 정확한 탐색의 결과에는 오히려 색이 다른 점이 많다" text="고양이 사진의 patch마다, 6도 돌리고 1.05배 키운 사진에서 찾은 위치이다. 색은 이동한 방향이다." %}

1. 다섯 번 반복하는 데 0.2초가 들었고, 찾은 patch의 차이는 정확한 탐색보다 3% 컸다. 정확한 탐색은 네 스레드로 5.2초였다.
2. 무작위로 시작해도 되는 이유는 이웃한 patch들의 이동이 같기 때문이다. 영역 안의 화소 하나만 맞히면 나머지로 전달된다. 몇 번 만에 맞히는지는 확률로 계산되고 실험과 맞았다.
3. 실제 움직임과 비교하면 정확한 탐색보다 PatchMatch의 답이 더 많이 맞았다(62%와 80%).

## 이웃한 patch의 답

영상 A의 patch 위치 $$(x,y)$$마다 영상 B에서 가장 비슷한 patch까지의 이동을 $$f(x,y)$$라고 한다. 한 물체 위의 이웃한 두 patch는 대부분의 화소를 공유하므로 답도 나란히 놓인다. 정확한 탐색으로 구한 $$f$$에서 왼쪽 이웃과 이동이 2픽셀 이내로 같은 비율은 고양이 사진에서 66%였다. 서로 관계없는 나무 사진과 고양이 사진 사이에서도 72%였다.

일반적인 최근접 탐색은 patch를 49차원 벡터로 보고 트리나 해시를 만든다. 옆 화소의 답이 옆에 있다는 정보는 쓰지 않는다. PatchMatch는 이 정보만으로 탐색을 줄인다.

## 알고리즘

모든 patch에 무작위 위치를 배정한 다음 두 단계를 반복한다.

첫째는 전파이다. 왼쪽 위에서 오른쪽 아래로 훑으면서 왼쪽 이웃과 위쪽 이웃의 이동을 자기 자리에 적용해 본다. $$E$$는 두 patch의 차이의 제곱합이다.

$$\begin{aligned}f(x,y)\leftarrow\arg\min\bigl\{&E(f(x,y)),\\&E(f(x-1,y)),\\&E(f(x,y-1))\bigr\}\end{aligned}$$

방금 고친 이웃의 값을 쓰므로 좋은 답 하나가 한 번 훑는 동안 영역 끝까지 간다. 다음 반복에서는 반대 방향으로 훑으며 오른쪽과 아래쪽 이웃을 쓴다.

둘째는 무작위 탐색이다. 지금 답을 중심으로 한 창에서 위치를 하나씩 뽑고, 창의 반지름을 반씩 줄인다.

$$r_i=\frac{r_0}{2^i},\qquad i=0,1,\ldots,\lfloor\log_2 r_0\rfloor$$

320×320 영상이면 $$r_0=314$$에서 1까지 아홉 번이다. 전파의 두 번과 합쳐서 patch마다 한 번 반복에 11번을 비교한다. 정확한 탐색은 98,596번이다.

## 무작위로 시작해도 되는 이유

B에 있는 patch 위치가 $$N$$개이면 한 화소가 처음부터 맞힐 확률은 $$1/N$$이다. 이동이 같은 영역에 patch가 $$M$$개 있으면 그중 하나라도 맞힐 확률은 다음과 같다.

$$1-\Bigl(1-\frac1N\Bigr)^M\approx1-e^{-M/N}$$

영상 전체가 같은 이동을 가지면 $$M=N$$이라 63%이다. 작은 영역은 처음에 거의 맞히지 못하고 무작위 탐색에 의존한다. 지금 답이 정답과 관계없는 곳에 있을 때 반지름 $$r$$에서 한 번 뽑아 맞힐 확률은 두 값의 곱이다. 정답이 창 안에 있을 확률은 $$(2r+1)^2/N$$이고, 창 안에서 그 위치를 뽑을 확률은 $$1/(2r+1)^2$$이다.

$$\frac{(2r+1)^2}{N}\cdot\frac1{(2r+1)^2}=\frac1N$$

반지름이 없어진다. 큰 창이든 작은 창이든 맞힐 확률이 같으므로, 반지름을 줄여 가며 뽑아도 처음 맞히는 데 불리하지 않다. 정답 근처에 있을 때는 작은 창이 유리하다. 한 번 반복에 $$K$$번 뽑으면 $$t$$번 반복한 뒤 영역을 찾을 확률은 다음과 같다.

$$P_t=1-\exp\Bigl(-\frac{(1+Kt)M}{N}\Bigr)$$

확인하려고 320×320 영상을 32×32 블록으로 나누고, 각 블록을 다른 영상의 무작위 위치에서 가져왔다. 블록 안에 온전히 들어가는 patch는 $$M=26^2$$개이고 $$K=9$$이다.

{% include plot.html src="patchmatch/prob" w=736 h=280 mw=350 mh=310 alt="반복 횟수에 따라 32×32 블록을 찾은 비율. 잡음 영상에서는 1번에 2%, 8번에 39%로 식과 거의 같다. 고양이와 나무 사진에서는 2번 만에 91%와 96%를 찾는다" text="잡음 영상은 화소마다 독립인 정규분포이다." %}

화소마다 독립인 잡음 영상에서는 식과 거의 같았다. 여덟 번 반복했을 때 식은 39.4%, 실험은 39.1%이다. 첫 번째 반복에서는 전파가 한 방향으로만 진행되어 더 낮았다.

사진에서는 훨씬 빨리 찾는다. 정답에서 몇 픽셀 벗어난 위치도 엉뚱한 곳보다는 비슷해서 일단 받아들여지고, 작은 반지름의 탐색이 나머지를 맞춘다. 맞히기만 하면 되는 위치가 정답 하나에서 그 주변 $$C$$개로 늘어나는 것과 같고, 식의 $$N$$이 $$N/C$$로 바뀐다. 첫 반복의 결과를 식에 넣어 보면 고양이 사진은 $$C=12$$, 나무 사진은 $$C=25$$ 정도이다. 5×5 안에 떨어지면 정답까지 갈 수 있다는 뜻이다.

## 두 단계의 역할

한쪽만 써 보면 역할이 구분된다.

{% include plot.html src="patchmatch/abl" w=736 h=280 mw=350 mh=300 alt="반복에 따른 patch의 RMS 차이. 전파만 쓰면 5.4에서 멈추고, 무작위 탐색만 쓰면 천천히 줄어 10번에 5.9이다. 둘 다 쓰면 두 번 만에 2.8로 정확한 탐색의 2.66에 가까워진다" text="고양이 사진과 돌린 사진 사이의 결과이다." %}

전파만 하면 처음에 뽑힌 이동 가운데 좋은 것을 퍼뜨릴 뿐이라 5.4에서 멈춘다. 탐색만 하면 화소마다 따로 찾아야 해서 느리다. 두 단계를 합치면 누군가 새로 찾은 답이 바로 영역 전체로 퍼진다.

영상 크기를 바꿔 시간을 쟀다. 정확한 탐색은 이동마다 차이의 제곱을 box filter로 더해 patch 크기와 관계없게 만들었고, 두 방법 모두 C로 구현했다.

| 영상 크기 | 정확한 탐색 (4스레드) | PatchMatch (1스레드) |
|---:|---:|---:|
| 160 | 0.35초 | 0.04초 |
| 320 | 5.2초 | 0.21초 |
| 480 | 25초 | 0.45초 |

정확한 탐색은 화소 수의 제곱에 비례하고 PatchMatch는 화소 수에 비례한다. 다섯 번 반복한 RMS는 정확한 탐색보다 5~8% 컸다.

## 근사한 답이 더 맞는 경우

첫 그림에서 정확한 탐색의 지도가 더 지저분하다. 돌린 각도와 배율을 알고 있으므로 실제 이동과 비교할 수 있다.

| 실제 이동과의 거리 | 1.5픽셀 이내 | 10픽셀 초과 |
|---|---:|---:|
| 정확한 탐색 | 62% | 25% |
| PatchMatch 5번 | 80% | 3% |

평평한 곳에서는 어느 patch나 비슷해서 잡음이 조금만 있어도 먼 곳의 patch가 더 비슷하게 나온다. 정확한 탐색은 그 차이가 아무리 작아도 먼 곳을 고른다. PatchMatch는 이웃에게서 받은 이동에서 출발하고, 그보다 나은 답을 찾지 못하면 그대로 둔다. 식에는 없지만 이웃과 같은 이동을 고르는 정규화가 들어 있는 것과 같다.

그렇다고 움직임을 구하는 방법으로 그대로 쓸 수는 없다. 나무 사진에서 정확한 탐색의 답이 실제 이동과 맞는 비율은 가지가 있는 곳(patch의 표준편차 10 초과)에서 86%, 하늘과 눈밭(3 미만)에서 18%였다. Patch가 비슷한 것과 같은 지점인 것은 다르다. 이동이 필요하면 optical flow처럼 매끄러움을 식에 넣어야 한다.

## 빈 영역을 함께 채우기

[앞의 글](/영상처리/2024/02/17/Inpainting/)에서 쓴 방법은 patch를 하나씩 복사하고 고치지 않았다. 빠른 탐색이 있으면 채운 영역 전체를 함께 고칠 수 있다. 구멍과 겹치는 모든 patch가 구멍 밖의 어떤 patch와 비슷해야 한다는 조건을 식으로 쓴다.

$$E(u)=\sum_{p\in T}\min_{q\in S}\Vert P_u(p)-P(q)\Vert^2$$

$$T$$는 구멍과 겹치는 patch, $$S$$는 구멍 밖의 patch이고, $$P_u(p)$$는 채운 영상에서 잘라 낸 patch이다. 두 단계를 번갈아 한다. $$u$$를 고정하고 patch마다 가장 비슷한 $$q$$를 찾는다. 이제 $$q$$를 고정하면 구멍의 화소 하나는 자신을 덮는 patch 49개에서 값 $$b_1,\ldots,b_{49}$$를 받고, 그 화소에 대한 항은 다음과 같다.

$$\sum_{i=1}^{49}(u-b_i)^2$$

가장 작게 하는 $$u$$는 평균이다. 두 단계 모두 $$E$$를 늘리지 않으므로 k-means처럼 줄어들다가 멈춘다. PatchMatch는 앞에서 찾은 답에서 이어서 시작하기 때문에 정확한 탐색이 아니어도 $$E$$가 늘지 않는다. 아래 실험에서 66번 반복하는 동안 같은 크기 안에서 늘어난 적은 없었다.

멈추는 곳은 시작한 영상에 따라 다르다. 원래 크기에서 바로 시작하면 처음에 채운 흐린 값에서 크게 벗어나지 못한다. 영상을 1/8로 줄여서 먼저 채우고 두 배씩 키우면, 작은 영상에서 7×7 patch가 구멍의 큰 부분을 덮으므로 지평선 같은 구조가 먼저 정해진다.

{% include plot.html src="patchmatch/comp" w=736 h=215 mw=350 mh=400 alt="나무를 지운 영역을 채운 결과. 한 patch씩 복사하면 지평선에 작은 계단이 남고, 원래 크기에서만 최적화하면 지평선이 흐려진다. 네 크기로 나누어 최적화하면 지평선이 매끄럽게 이어진다" text="함께 최적화한 두 결과는 모두 66번 반복했다." %}

네 크기로 나누면 1.4초 만에 patch 차이의 RMS가 1.66이 되었고, 원래 크기에서만 66번 반복하면 7.2초에 1.76이었다. 지평선의 기울기가 달라 계단이 생기던 부분도 이어졌다. 대신 평균을 내므로 하늘이 조금 흐리다. 세부 무늬의 표준편차가 0.43으로 주변 하늘의 0.65보다 작았다.

## 구현

순서대로 훑는 방법은 반복문이 필요해서 NumPy로는 느리다. 모든 화소를 동시에 고치면 전파가 한 번에 한 픽셀만 진행되므로, 8, 4, 2, 1픽셀 떨어진 이웃의 답을 차례로 가져오게 했다. GPU에서 구현할 때도 같은 방법을 쓸 수 있다.

```python
import cv2
import numpy as np
from numpy.lib.stride_tricks import sliding_window_view


def patches(x, p):
    return sliding_window_view(x, (p, p))


def patch_match(a, b, p=7, count=4, seed=0):
    """a의 patch마다 b에서 가장 비슷한 patch의 위치를 찾는다"""
    rng = np.random.default_rng(seed)
    PA, PB = patches(np.float32(a), p), patches(np.float32(b), p)
    h, w = PA.shape[:2]
    H, W = PB.shape[:2]
    y, x = np.mgrid[:h, :w]
    ny, nx = rng.integers(0, H, (h, w)), rng.integers(0, W, (h, w))
    best = ((PA - PB[ny, nx]) ** 2).sum((2, 3))

    def update(ty, tx):
        nonlocal ny, nx, best
        ty, tx = np.clip(ty, 0, H - 1), np.clip(tx, 0, W - 1)
        d = ((PA - PB[ty, tx]) ** 2).sum((2, 3))
        ok = d < best
        ny, nx = np.where(ok, ty, ny), np.where(ok, tx, nx)
        best = np.where(ok, d, best)

    for _ in range(count):
        for s in (8, 4, 2, 1):                 # 이웃의 이동을 가져온다
            for dy, dx in ((0, -s), (0, s), (-s, 0), (s, 0)):
                qy, qx = np.clip(y + dy, 0, h - 1), np.clip(x + dx, 0, w - 1)
                update(ny[qy, qx] + y - qy, nx[qy, qx] + x - qx)
        r = max(H, W)
        while r >= 1:                          # 지금 답 주변에서 뽑는다
            update(ny + rng.integers(-r, r + 1, (h, w)),
                   nx + rng.integers(-r, r + 1, (h, w)))
            r //= 2
        print(f"RMS {np.sqrt(best.mean() / p ** 2):.2f}")
    return ny, nx


a = cv2.imread("cat.webp", 0)[190:510, 330:650].astype(np.float64)
turn = cv2.getRotationMatrix2D((160, 160), 6, 1.05)
b = cv2.warpAffine(a, turn, (320, 320), flags=cv2.INTER_CUBIC,
                   borderMode=cv2.BORDER_REFLECT)
a += np.random.default_rng(0).normal(0, 2, a.shape)
patch_match(a, b)
```

```
RMS 4.79
RMS 3.13
RMS 2.77
RMS 2.74
```

정확한 탐색의 RMS는 2.66이다. 네 번 반복해서 2.74까지 줄었고 전체 실행 시간은 2.6초였다.

## 신경망에서

Feature map 두 장에서 비슷한 위치를 찾는 문제도 같은 구조이다. Cross-attention은 모든 위치의 쌍을 비교하므로 비용이 위치 수의 제곱에 비례한다. 이웃한 위치의 답이 이웃해 있는 경우라면 후보를 이웃의 답과 무작위 위치 몇 개로 줄일 수 있다. PatchmatchNet은 이 방법으로 multi-view stereo의 깊이 후보를 줄였다.

벡터 검색 라이브러리로 patch feature를 찾는 이상 탐지에서는 조건이 다르다. 여러 영상의 feature를 섞어 일부만 남긴 memory bank에는 이웃 관계가 없어서 전파할 것이 없다. 영상 위의 위치를 유지한 채 검색할 때만 쓸 수 있는 방법이다.

## 정리

이웃한 patch의 답이 이웃해 있으면, 영역 안에서 하나만 맞혀도 전파로 나머지가 해결된다. 처음 맞힐 확률은 반지름과 관계없이 한 번에 $$1/N$$이고, 사진에서는 정답 주변도 도움이 되어 두세 번이면 충분했다. 찾은 답은 가장 비슷한 patch일 뿐 같은 지점이라는 보장은 없다. 그래도 이웃의 답에서 출발하는 덕분에 정확한 탐색보다 실제 이동에 가까웠다.

## 참고 문헌

- C. Barnes, E. Shechtman, A. Finkelstein, D. B. Goldman, PatchMatch: A Randomized Correspondence Algorithm for Structural Image Editing, ACM Transactions on Graphics 28(3), 2009
- Y. Wexler, E. Shechtman, M. Irani, Space-Time Completion of Video, IEEE Transactions on Pattern Analysis and Machine Intelligence 29(3), 463-476, 2007
- F. Wang, S. Galliani, C. Vogel, P. Speciale, M. Pollefeys, PatchmatchNet: Learned Multi-View Patchmatch Stereo, CVPR, 2021
