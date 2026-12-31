---
layout: post
title: "[영상처리] Mean Shift"
date: 2026-02-03 22:32:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Segmentation
  - Mean Shift
  - Kernel Density Estimation
excerpt: "색의 밀도가 높은 쪽으로 화소를 옮겨 묶음의 개수를 정하지 않고 영상을 나누는 mean shift를 유도했다. 두 묶음이 합쳐지는 폭, 수렴 속도, bilateral filter와의 관계를 계산하고 self-attention에서 토큰이 같아지는 현상과 비교했다."
math: true
---

## 소개

{% include plot.html src="mean-shift/hook" w=736 h=260 mw=350 mh=145 alt="책상 사진을 K-means와 mean shift로 여덟 색으로 줄인 결과의 일부" text="고양이 사진의 일부를 1.25배 밝게 나타냈다. K-means와 mean shift 모두 색이 여덟 개이다." %}

고양이 사진의 색을 여덟 개로 줄인 결과이다. 마우스 패드의 빨간 점은 화소의 0.1%이다. K-means는 이 점을 회색 묶음에 넣었고, mean shift는 빨간색 묶음을 따로 만들었다. K-means에는 묶음의 개수 8을 정해 주었지만 mean shift에는 폭 6을 정해 주었고, 여덟 개는 계산해서 나온 결과이다. 화소의 0.05%보다 작은 묶음은 세지 않았다.

Mean shift는 화소의 색이 많이 모인 곳으로 조금씩 옮겨 가는 방법이다. 같은 곳에 도착한 화소가 한 묶음이 된다. 이 글에서는 옮기는 식을 유도하고 다음 내용을 확인했다.

1. 폭이 $$h$$이면 표준편차가 $$\sigma$$인 두 묶음은 거리가 $$2\sqrt{\sigma^2+h^2}$$보다 멀 때만 나뉜다. 비율이 0.1%인 묶음도 이 거리의 2.3배이면 남는다.
2. 한 번 반복할 때마다 오차는 $$\sigma^2/(\sigma^2+h^2)$$배가 된다. 폭이 좁으면 매우 느리고, 일찍 멈추면 없는 묶음이 생긴다.
3. 위치와 색을 함께 쓰는 mean shift를 한 번만 계산하면 bilateral filter와 같다.
4. 데이터까지 함께 옮기면 묶음이 세제곱의 속도로 한 점이 된다. ViT에서 skip connection을 빼면 토큰이 같은 방식으로 같아진다.

## 밀도의 기울기

화소의 색 $$\mathbf x_1,\dots,\mathbf x_N$$이 있을 때, 색 $$\mathbf y$$ 근처에 화소가 얼마나 모여 있는지를 커널 밀도 추정으로 계산한다. 폭이 $$h$$인 Gaussian을 화소마다 하나씩 놓고 더한다.

$$\hat p(\mathbf y)=\frac cN\sum_{i=1}^{N}e^{-\Vert\mathbf y-\mathbf x_i\Vert^2/2h^2}$$

$$c$$는 적분이 1이 되게 하는 상수이다. $$\mathbf y$$로 미분한다. $$K_i$$는 위 식의 $$i$$번째 지수 함수이다.

$$\begin{aligned}\nabla\hat p(\mathbf y)&=\frac c{Nh^2}\sum_iK_i\,(\mathbf x_i-\mathbf y)\\[4pt]&=\frac{\hat p(\mathbf y)}{h^2}\left[\frac{\sum_iK_i\mathbf x_i}{\sum_iK_i}-\mathbf y\right]\end{aligned} \tag{1}$$

대괄호 안은 $$\mathbf y$$ 주변 화소의 가중 평균에서 $$\mathbf y$$를 뺀 값이다. 이 벡터를 mean shift라고 부르고 $$\mathbf m(\mathbf y)$$로 쓴다. 식 (1)을 정리하면 다음과 같다.

$$\mathbf m(\mathbf y)=h^2\,\nabla\ln\hat p(\mathbf y) \tag{2}$$

주변의 평균으로 옮기면 로그 밀도가 커지는 방향으로 간다. $$\mathbf y$$를 $$\mathbf y+\mathbf m(\mathbf y)$$로 바꾸는 일을 반복하면 기울기가 0인 곳, 곧 밀도의 봉우리에서 멈춘다. 이동 거리에는 밀도가 나누어져 있으므로 화소가 드문 곳에서는 크게, 봉우리 근처에서는 작게 움직인다. 학습률을 따로 정하지 않아도 된다.

이 반복은 [EM 알고리즘](/영상처리/2026/01/16/GMM-and-EM/)이기도 하다(Carreira-Perpiñán, 2007). $$K_i/\sum_jK_j$$는 $$\mathbf y$$를 중심 $$\mathbf x_i$$가 설명하는 책임값이고, 가중 평균은 M 단계의 답이다. 그래서 $$\hat p(\mathbf y)$$는 줄어들지 않는다.

Fukunaga와 Hostetler(1975)가 처음 낸 식은 Gaussian이 아니라 반지름 $$r$$ 안의 화소를 똑같이 평균하는 것이다. 이때의 평균은 $$1-\Vert\mathbf y-\mathbf x_i\Vert^2/r^2$$ 모양의 커널로 추정한 밀도의 기울기와 방향이 같다. 이 커널을 미분하면 반지름 안에서 $$\mathbf x_i-\mathbf y$$에 비례하는 값만 남기 때문이다. Cheng(1995)이 다른 커널로 일반화했고, Comaniciu와 Meer(2002)가 영상 분할에 적용했다.

## 폭과 묶음의 개수

{% include plot.html src="mean-shift/kde" w=736 h=280 mw=350 mh=300 alt="고양이 사진의 밝기 밀도를 세 가지 폭으로 추정한 그래프" text="고양이 사진의 밝기로 추정한 밀도와 봉우리. 폭이 넓을수록 봉우리가 줄어든다." %}

묶음의 개수는 폭 $$h$$가 정한다. 어느 정도 떨어진 두 묶음이 합쳐지는지 계산한다. 두 묶음이 표준편차 $$\sigma$$인 정규분포이고 중심 사이의 거리가 $$d$$, 화소 수의 비가 $$1:\beta$$라고 한다($$\beta\le1$$). 커널 밀도 추정은 분포에 폭 $$h$$인 Gaussian을 합성곱한 것이므로 각 묶음의 분산은 $$\sigma^2+h^2$$이 된다. $$s=\sqrt{\sigma^2+h^2}$$으로 쓰고 거리를 $$\delta=d/s$$로 나타낸다.

두 중심을 잇는 선에서 큰 묶음부터의 위치를 $$u\,d$$로 쓰면($$0\lt u\lt1$$) 밀도의 기울기가 0인 조건은 다음과 같다.

$$\ln\frac{u}{1-u}+\delta^2\left(\frac12-u\right)=\ln\beta$$

왼쪽을 $$u$$로 미분하면 $$1/(u(1-u))-\delta^2$$이다. $$\delta\le2$$이면 이 값이 음수가 되지 않아서 해가 하나이고 봉우리도 하나이다. $$\delta\gt2$$이면 왼쪽 함수에 극대와 극소가 생긴다. 극소의 위치는 $$u^*=\frac12+\frac12\sqrt{1-4/\delta^2}$$이고, $$\ln\beta$$가 극솟값보다 커야 해가 세 개가 되어 작은 묶음의 봉우리가 남는다.

$$\ln\frac1\beta\lt\delta^2\left(u^*-\frac12\right)-\ln\frac{u^*}{1-u^*} \tag{3}$$

화소 수가 같으면($$\beta=1$$) 조건은 $$\delta\gt2$$, 곧 $$d\gt2\sqrt{\sigma^2+h^2}$$이다. 폭을 $$h^2=d^2/4-\sigma^2$$보다 넓게 잡으면 두 묶음이 합쳐진다. 비율이 작을 때는 식 (3)을 풀면 된다.

| 화소 수의 비 $$\beta$$ | 필요한 거리 $$\delta$$ |
|---|---|
| 1 | 2.00 |
| 0.1 | 3.35 |
| 0.01 | 4.09 |
| 0.001 | 4.68 |

$$\delta$$가 크면 식 (3)의 오른쪽은 $$\delta^2/2-1-2\ln\delta$$에 가깝다. 필요한 거리가 $$\sqrt{2\ln(1/\beta)}$$ 정도로만 늘어나므로 비율이 1/10이 될 때마다 0.6~0.7만큼만 더 떨어지면 된다.

{% include plot.html src="mean-shift/need" w=736 h=290 mw=350 mh=320 alt="작은 묶음의 비율에 따라 K-means, GMM, mean shift가 필요로 하는 거리를 비교한 그래프" text="작은 묶음을 따로 찾는 데 필요한 거리. K-means와 GMM은 묶음의 표준편차, mean shift는 폭까지 더한 표준편차의 몇 배인지를 나타낸다." %}

[K-means](/영상처리/2026/01/09/K-Means/)는 비율의 제곱근에 반비례해서 거리가 늘어나고, 0.1%일 때 26σ가 필요했다. Mean shift는 전체의 오차를 줄이는 것이 아니라 그 근처에 봉우리가 있는지만 보기 때문에 비율의 영향이 작다. 대신 GMM처럼 화소를 많이 모아서 겹친 묶음을 구별하지는 못한다.

고양이 사진의 빨간 점에 넣어 본다. 가장 가까운 큰 묶음은 (31, 28, 23)이고 색 거리는 36이다. 화소 수의 비가 0.11 대 10.1이므로 $$\beta=0.011$$, 필요한 $$\delta$$는 4.07이다. 빨간 점의 표준편차는 5.1이므로 $$h\lt\sqrt{(36/4.07)^2-5.1^2}=7.2$$여야 한다. 폭을 0.25씩 바꾸며 실행하면 7.25까지 빨간 봉우리가 남아 있고 7.5에서 사라졌다.

폭을 줄이면 작은 묶음을 더 찾지만 가짜 봉우리도 생긴다. 3차원 정규분포 하나에서 표본 2,000개를 뽑고 그 가운데 250개에서 시작하는 실험을 세 번 했다. 도착한 봉우리는 폭이 $$0.40\sigma$$일 때 1~3개, $$0.30\sigma$$일 때 4~12개였다. 표본이 우연히 모인 곳이 봉우리가 된 것이다. 그래서 봉우리를 찾은 다음 화소가 아주 적은 묶음은 가까운 묶음에 합친다. 고양이 사진에서는 폭 6일 때 봉우리가 13개였고, 0.05%보다 큰 것이 8개였다.

## 수렴 속도

묶음이 표준편차 $$\sigma$$인 정규분포이면 $$\hat p$$는 분산이 $$\sigma^2+h^2$$인 정규분포이다. 식 (2)에 넣으면 중심을 원점으로 둘 때 다음과 같다.

$$\begin{aligned}\mathbf y+\mathbf m(\mathbf y)&=\mathbf y-\frac{h^2}{\sigma^2+h^2}\,\mathbf y\\[4pt]&=\frac{\sigma^2}{\sigma^2+h^2}\,\mathbf y\end{aligned} \tag{4}$$

한 번 반복할 때마다 봉우리까지의 거리가 일정한 비율로 줄어든다. 표본 4,000개로 계산한 비율은 $$h=0.5\sigma,\sigma,2\sigma$$에서 0.82~0.86, 0.51~0.52, 0.20이고 식 (4)는 0.8, 0.5, 0.2이다. 작은 묶음을 찾으려고 폭을 줄이면 반복 횟수가 늘어난다.

실제 색 분포에서는 더 느린 곳이 있다. 두 봉우리가 거의 합쳐진 곳에서는 기울기가 0에 가까워서 조금씩만 움직인다. 고양이 사진에서 폭이 6일 때 반복 횟수의 중앙값은 67번이고 최댓값은 464번이다. 멈추는 조건도 영향을 준다. 한 번에 움직인 거리가 폭의 1/1000보다 작을 때 멈추면 봉우리가 아홉 개, 1/10000로 하면 여덟 개가 나온다. 없어진 봉우리는 (148, 131, 112)이고, 더 반복하면 (162, 145, 125)로 옮겨 가는 도중의 색이었다.

## 위치와 색을 함께 쓰는 필터

색만 쓰면 떨어져 있는 물체도 색이 같으면 한 묶음이 된다. 화소를 위치 $$\mathbf z$$와 색 $$\mathbf x$$를 이은 점으로 보고 폭을 $$h_s,h_r$$로 따로 정하면, 가까이 있고 색도 비슷한 화소로만 평균을 구한다.

$$K_i=\exp\left(-\frac{\Vert\mathbf z-\mathbf z_i\Vert^2}{2h_s^2}-\frac{\Vert\mathbf y-\mathbf x_i\Vert^2}{2h_r^2}\right)$$

화소의 처음 위치와 색에서 시작해 색을 한 번만 갱신하면 [bilateral filter](/영상처리/2023/10/22/Edge-Preserving-Filters/)와 같은 식이다. Bilateral filter는 여기에서 멈추고, mean shift는 위치와 색을 함께 옮기며 봉우리까지 간다. 도착한 곳의 색을 처음 화소에 쓰면 mean shift filter가 된다.

{% include plot.html src="mean-shift/filt" w=736 h=270 mw=350 mh=150 alt="고양이 얼굴에 bilateral filter와 mean shift filter를 적용한 결과" text="고양이 얼굴에 적용한 결과. 두 필터 모두 창의 반지름은 16화소, 색 폭은 24이다." %}

Bilateral filter는 털의 무늬만 흐리게 했고, mean shift filter는 색이 같은 조각으로 나누었다. 눈동자와 홍채가 한 색이 되었고, 털의 밝기가 천천히 변하는 곳에는 원래 없던 경계가 생겼다.

OpenCV의 `pyrMeanShiftFiltering`은 이 필터를 빠르게 계산하려고 몇 가지를 바꿨다. 창은 한 변이 $$2s_p+1$$인 정사각형이고, 그 안에서 색 거리가 $$s_r$$ 이하인 화소를 똑같이 평균한다. 위치와 색은 매번 정수로 반올림하며, 기본 반복 횟수는 5번이다. 위치가 같은 화소에 머물면 색이 아직 변하고 있어도 멈춘다. $$s_p=16$$, $$s_r=24$$에서 화소 300개를 뽑아 실수로 끝까지 계산한 결과와 비교했다. 끝까지 가는 데 필요한 반복은 중앙값이 7번이지만 10%의 화소는 22번을 넘었다. 가장 많이 다른 채널의 차이는 중앙값이 0.6이고, 상위 10%는 11 이상이었다. 반복을 100번까지 늘리면 상위 10%의 차이가 3.6으로 줄었고, 결과에 남은 색의 개수도 8,969개에서 6,102개로 줄었다. 분할에 쓰려면 `termcrit`으로 반복 횟수를 늘리는 편이 좋다.

필터의 결과는 아직 묶음이 아니다. Comaniciu와 Meer(2002)는 도착한 점들 가운데 위치는 $$h_s$$, 색은 $$h_r$$보다 가까운 것을 이어서 영역을 만들고, 화소가 적은 영역을 없앴다.

## 코드

색만 쓰는 mean shift를 직접 구현했다. 화소마다 계산하면 23만 × 23만 개의 거리가 필요하므로, 한 변이 6인 칸으로 색을 묶고 칸마다 평균과 화소 수를 썼다.

```python
import numpy as np, cv2

def mean_shift(Y, X, n, h, tol):
    """Y에서 시작해 X(화소 수 n)의 밀도가 높은 쪽으로 옮긴다"""
    Y = Y.copy(); move = np.arange(len(Y)); it = 0
    while len(move):
        D = ((Y[move][:, None] - X[None])**2).sum(2)
        K = n * np.exp(-D / (2*h*h))
        new = K @ X / K.sum(1, keepdims=True)
        far = np.linalg.norm(new - Y[move], axis=1) > tol*h
        Y[move] = new; move = move[far]; it += 1
    return Y, it

img = cv2.imread('cat.webp')
img = cv2.resize(img, (480, 480), interpolation=cv2.INTER_AREA)
P = img.reshape(-1, 3).astype(float)
cell = np.unique(P // 6, axis=0, return_inverse=True)[1].ravel()
n = np.bincount(cell).astype(float)                  # 비슷한 색을 묶는다
X = np.stack([np.bincount(cell, c) for c in P.T], 1) / n[:, None]
print(f'화소 {len(P):,}개를 {len(X)}칸으로 묶음')

for h, tol in ((6, 1e-3), (6, 1e-4), (8, 1e-4), (12, 1e-4)):
    Y, it = mean_shift(X, X, n, h, tol)
    mode = []; size = []
    for i in np.argsort(-n):                         # 같은 봉우리끼리
        d = [np.linalg.norm(Y[i] - m) for m in mode]
        if not d or min(d) > .3*h:
            mode.append(Y[i]); size.append(0); d.append(0)
        size[np.argmin(d)] += n[i] / n.sum()
    big = [m for m, s in zip(mode, size) if s > 5e-4]
    red = [m.round().astype(int)[::-1].tolist() for m in big
           if m[2] > 3*m[1]]
    print(f'h={h:2d}, tol={tol}: 봉우리 {len(big)}개, 최대 {it}번 반복, '
          f'빨간색 {red}')

g = np.random.default_rng(0); s, r = 3, 20           # 공간 폭, 색 폭
a = g.normal(60, 8, (64, 64)); a[:, 32:] += 60
y, x = np.mgrid[-9:10, -9:10]
W = a[21:40, 21:40]; c = a[30, 30]
K = np.exp(-(x*x + y*y)/(2*s*s) - (W - c)**2/(2*r*r))
K[x*x + y*y > 81] = 0                                # OpenCV의 원형 창
b = cv2.bilateralFilter(a.astype(np.float32), 19, r, s)[30, 30]
print(f'{c:.2f} -> mean shift 한 번 {(K*W).sum()/K.sum():.2f}, '
      f'bilateral filter {b:.2f}')
```

```
화소 230,400개를 966칸으로 묶음
h= 6, tol=0.001: 봉우리 9개, 최대 411번 반복, 빨간색 [[59, 11, 8]]
h= 6, tol=0.0001: 봉우리 8개, 최대 464번 반복, 빨간색 [[59, 11, 8]]
h= 8, tol=0.0001: 봉우리 7개, 최대 191번 반복, 빨간색 []
h=12, tol=0.0001: 봉우리 4개, 최대 117번 반복, 빨간색 []
66.75 -> mean shift 한 번 62.02, bilateral filter 62.02
```

폭을 6에서 8로 늘리면 빨간색 봉우리가 없어진다. 마지막 줄은 위치와 색을 함께 쓴 mean shift를 한 번 계산한 값이고, `cv2.bilateralFilter`의 결과와 같다.

## 모델을 만들 때

식 (2)에서는 데이터 $$\mathbf x_i$$를 고정하고 $$\mathbf y$$만 옮겼다. 데이터도 함께 옮기면 다음과 같은 식이 된다.

$$\mathbf x_i\leftarrow\sum_j\operatorname{softmax}_j\!\left(-\frac{\Vert\mathbf x_i-\mathbf x_j\Vert^2}{2h^2}\right)\mathbf x_j$$

벡터의 길이가 모두 같으면 $$-\Vert\mathbf x_i-\mathbf x_j\Vert^2/2h^2$$은 상수를 빼고 $$\mathbf x_i^{\mathsf T}\mathbf x_j/h^2$$이다. Query, key, value에 곱하는 행렬이 모두 단위행렬인 self-attention과 같은 식이다. 온도 $$h^2$$은 $$\sqrt{d_k}$$의 자리에 있다.

이 반복은 식 (4)보다 훨씬 빨리 끝난다. 한 번 옮길 때마다 데이터의 표준편차 자체가 줄어들기 때문이다.

$$\sigma\leftarrow\frac{\sigma^3}{\sigma^2+h^2} \tag{5}$$

$$\sigma$$가 $$h$$보다 작아지면 다음 값은 $$\sigma^3/h^2$$이 되어, 세제곱의 속도로 0에 가까워진다(Carreira-Perpiñán, 2006). $$h=2\sigma$$로 시작하면 두 번 만에 표준편차가 처음의 0.2%가 된다. 옮기는 거리를 $$a$$배로 줄여서 처음 값에 더하면, 곧 skip connection을 두면 비율이 $$1-ah^2/(\sigma^2+h^2)$$이 된다. 아무리 작아져도 한 번에 $$1-a$$배까지만 줄어든다. $$a=0.5$$로 다섯 번 반복했을 때 표본 4,000개의 표준편차는 처음의 0.044배, 식은 0.042배였다.

{% include plot.html src="mean-shift/vit" w=736 h=280 mw=350 mh=320 alt="ViT의 블록을 지날 때마다 토큰 사이의 분산이 어떻게 변하는지 나타낸 그래프" text="ViT-Ti/16에 사진 40장을 넣었을 때, 토큰의 전체 크기에서 토큰 사이의 분산이 차지하는 비율. 1e-13보다 작은 값은 1e-13에 그렸다." %}

학습된 ViT에서도 같은 일이 일어나는지 확인했다. 원래 모델에서는 이 비율이 12개 블록 내내 0.5보다 컸다. Skip connection을 모두 빼면 다섯 번째 블록에서 비율이 $$10^{-13}$$쯤으로 떨어져 모든 토큰이 같은 값이 되었다. MLP도 빼고 attention만 남기면 일곱 번째 블록에서 같은 상태가 된다. 로그 축에서도 점점 가파르게 떨어지는 모양은 식 (5)와 같다. Dong 외(2021)는 attention만 쌓으면 토큰이 층수에 대해 이중 지수의 속도로 같아진다는 것을 증명했다.

그래서 attention 블록에서 skip connection을 빼거나 크기를 크게 줄이는 구조로 바꿀 때는, 토큰 사이의 분산을 층마다 재서 0으로 가지 않는지 확인하는 것이 좋다. 토큰마다 다른 답을 내야 하는 분할이나 이상 탐지 모델에서는 더 중요하다.

## 정리

- Mean shift는 주변의 가중 평균으로 옮기는 일을 반복하고, 이동 벡터는 로그 밀도의 기울기에 $$h^2$$을 곱한 값이다.
- 묶음의 개수 대신 폭 $$h$$를 정한다. 두 묶음은 거리가 $$2\sqrt{\sigma^2+h^2}$$보다 가까우면 합쳐진다.
- 비율이 작은 묶음도 $$\sqrt{2\ln(1/\beta)}$$ 정도의 거리이면 남는다. K-means보다 작은 색을 잘 찾는다.
- 폭이 좁거나 봉우리가 거의 합쳐진 곳에서는 수렴이 느리다. 멈추는 조건이 느슨하면 없는 봉우리가 나온다.
- 데이터를 함께 옮기는 mean shift는 self-attention과 같은 식이고, skip connection이 없으면 모든 점이 한 값이 된다.

## 참고 문헌

- K. Fukunaga and L. D. Hostetler, "The estimation of the gradient of a density function, with applications in pattern recognition," *IEEE Transactions on Information Theory*, vol. 21, no. 1, pp. 32–40, 1975.
- Y. Cheng, "Mean shift, mode seeking, and clustering," *IEEE Transactions on Pattern Analysis and Machine Intelligence*, vol. 17, no. 8, pp. 790–799, 1995.
- D. Comaniciu and P. Meer, "Mean shift: A robust approach toward feature space analysis," *IEEE Transactions on Pattern Analysis and Machine Intelligence*, vol. 24, no. 5, pp. 603–619, 2002.
- M. Á. Carreira-Perpiñán, "Fast nonparametric clustering with Gaussian blurring mean-shift," *International Conference on Machine Learning (ICML)*, pp. 153–160, 2006.
- M. Á. Carreira-Perpiñán, "Gaussian mean-shift is an EM algorithm," *IEEE Transactions on Pattern Analysis and Machine Intelligence*, vol. 29, no. 5, pp. 767–776, 2007.
- Y. Dong, J.-B. Cordonnier, and A. Loukas, "Attention is not all you need: Pure attention loses rank doubly exponentially with depth," *International Conference on Machine Learning (ICML)*, PMLR vol. 139, pp. 2793–2803, 2021.
