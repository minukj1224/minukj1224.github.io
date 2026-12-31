---
layout: post
title: "[영상처리] Harris 코너 검출"
date: 2024-10-30 22:28:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Harris Corner
  - Feature Detection
excerpt: "조각을 옮겼을 때의 차이를 2차식으로 근사해 Harris의 식을 유도하고, 코너를 고르는 것이 위치 오차를 줄이는 것과 같다는 것을 식과 실험으로 확인했다. 상수 k의 의미, 검출된 위치가 꼭짓점에서 벗어나는 거리, 회전과 배율에 대한 반복성도 계산했다."
math: true
redirect_from:
  - /영상처리/2026/03/15/Harris-Corner/
---

## 소개

두 영상을 이어 붙이거나 움직임을 재려면 두 영상에서 같은 점을 찾아야 한다. 이때 아무 점이나 사용할 수는 없다. 고양이 사진의 세 위치에서 작은 조각을 고르고, 조각을 가로와 세로로 10화소까지 옮기면서 원래 위치의 값과 얼마나 다른지 계산했다.

{% include plot.html src="harris/hook" w=736 h=215 mw=350 mh=400 alt="고양이 사진에서 고른 세 위치와 조각을 옮겼을 때의 차이. 배경은 전체가 검은색이고, 커튼은 세로로 긴 검은 띠, 종이는 가운데의 작은 검은 점이다" text="검은색은 차이가 작은 곳이다. 가운데가 원래 위치이고 가로와 세로는 옮긴 거리이다." %}

배경은 어디로 옮겨도 차이가 거의 없어서 위치를 정할 수 없다. 커튼의 가장자리는 가로 위치만 정할 수 있고, 종이의 모서리는 원래 위치에서만 차이가 작다. 이렇게 모든 방향으로 위치를 정할 수 있는 점을 코너(corner)라고 한다. 이 글에서는 차이를 2차식으로 근사해 Harris와 Stephens가 1988년에 발표한 식을 유도한다. 확인한 내용은 다음과 같다.

1. 조각의 위치를 찾을 때의 오차는 구조 텐서의 고유값으로 계산된다. 잡음의 표준편차가 5일 때 종이의 모서리는 0.03화소, 커튼의 세로 위치는 0.4화소이다.
2. Harris의 식에 있는 상수 $$k$$는 두 고유값의 비율을 몇 배까지 허용할지 정한다. $$k=0.05$$이면 17.9배이다.
3. 검출된 위치는 꼭짓점과 다르다. 직각 코너에서는 안쪽으로 창의 표준편차의 0.72배보다 조금 더 벗어난다.
4. 회전한 영상에서는 같은 점이 대부분 다시 검출되지만, 크기를 절반으로 줄인 영상에서는 16%만 다시 검출된다.

## 조각을 옮겼을 때의 차이

조각을 $$\mathbf u$$만큼 옮겼을 때의 차이를 가중치 $$w$$로 평균한 제곱 오차로 정의한다. $$w$$는 조각의 중심에서 가장 크고 합이 1인 Gaussian 창이다.

$$E(\mathbf u)=\sum_{\mathbf x}w(\mathbf x)\left[I(\mathbf x+\mathbf u)-I(\mathbf x)\right]^2$$

이동이 작으면 $$I(\mathbf x+\mathbf u)\approx I(\mathbf x)+\nabla I^{\top}\mathbf u$$이므로 다음과 같은 2차식이 된다.

$$\begin{aligned}E(\mathbf u)&\approx\sum_{\mathbf x}w\left(\nabla I^{\top}\mathbf u\right)^2=\mathbf u^{\top}M\,\mathbf u\\[4pt]M&=\sum_{\mathbf x}w\begin{bmatrix}I_x^2&I_xI_y\\I_xI_y&I_y^2\end{bmatrix}\end{aligned}$$

$$M$$을 구조 텐서(structure tensor)라고 한다. 대칭 행렬이고 고유값은 0 이상이다. 고유값 $$\lambda$$의 고유벡터 방향으로 $$t$$만큼 옮기면 $$E=\lambda t^2$$이다. 큰 고유값 $$\lambda_{\max}$$의 방향에서 차이가 가장 빨리 커지고, 작은 고유값 $$\lambda_{\min}$$의 방향에서 가장 느리게 커진다. 표준편차가 1화소인 Gaussian 미분과 3화소인 창으로 세 위치의 고유값을 구했다.

| 위치 | $$\lambda_{\min}$$ | $$\lambda_{\max}$$ |
|---|---|---|
| 배경 | 0.15 | 0.46 |
| 커튼 | 0.46 | 591 |
| 종이 | 279 | 457 |

평평한 곳은 두 고유값이 모두 작고, 에지는 하나만 크며, 코너는 둘 다 크다.

{% include plot.html src="harris/approx" w=736 h=290 mw=350 mh=540 alt="종이의 모서리와 커튼의 가장자리에서 옮긴 거리에 따른 차이. 종이는 두 방향 모두 차이가 커지고, 커튼은 큰 고유값 방향에서만 커지고 작은 고유값 방향에서는 0에 가깝다. 1화소 안에서는 2차식과 거의 같다" text="실선은 실제 차이이고 점선은 고유값으로 구한 2차식이다." %}

1화소 안에서는 2차식과 실제 차이가 거의 같다. 2화소를 넘으면 2차식이 더 크다. 이 근사는 조각 안의 밝기 변화가 직선에 가까운 범위에서만 사용할 수 있다.

## 위치 오차와 고유값

고유값은 조각의 위치를 얼마나 정확하게 정할 수 있는지도 나타낸다. 조각을 다른 영상 $$J(\mathbf x)=I(\mathbf x+\mathbf u)+n(\mathbf x)$$에서 찾는다고 한다. $$n$$은 표준편차가 $$\sigma_n$$이고 화소마다 독립인 잡음이다.

$$J(\mathbf x)-I(\mathbf x)\approx\nabla I(\mathbf x)^{\top}\mathbf u+n(\mathbf x)$$

조각의 화소마다 식이 하나씩 있는 선형 회귀이다. $$S=\sum\nabla I\,\nabla I^{\top}$$이라고 하면 최소 제곱 해는 다음과 같다.

$$\begin{aligned}\hat{\mathbf u}&=S^{-1}\sum_{\mathbf x}\nabla I\,(J-I)\\[4pt]&=\mathbf u+S^{-1}\sum_{\mathbf x}\nabla I\,n\end{aligned}$$

평균은 $$\mathbf u$$이고 공분산은 $$S$$의 역행렬에 비례한다.

$$\begin{aligned}\mathrm{Cov}(\hat{\mathbf u})&=S^{-1}\left(\sigma_n^2\sum_{\mathbf x}\nabla I\,\nabla I^{\top}\right)S^{-1}\\[4pt]&=\sigma_n^2\,S^{-1}\end{aligned}$$

따라서 $$S$$의 고유벡터 방향으로 위치 오차의 표준편차는 $$\sigma_n/\sqrt\lambda$$이다. $$S$$는 가중치를 쓰지 않은 합이므로 고유값의 크기는 $$M$$과 다르지만, 어느 방향이 부정확한지는 같은 방법으로 알 수 있다. 세 위치의 15×15 조각에 표준편차가 5인 잡음을 300번 더해 위치를 추정했다. 단위는 화소이다.

| 위치 | 방향 | 식 | 측정 |
|---|---|---|---|
| 배경 | $$\lambda_{\min}$$ | 0.742 | 0.774 |
| 배경 | $$\lambda_{\max}$$ | 0.563 | 0.565 |
| 커튼 | $$\lambda_{\min}$$ | 0.409 | 0.423 |
| 커튼 | $$\lambda_{\max}$$ | 0.015 | 0.016 |
| 종이 | $$\lambda_{\min}$$ | 0.026 | 0.028 |
| 종이 | $$\lambda_{\max}$$ | 0.019 | 0.022 |

커튼은 가로 위치가 0.015화소로 정확하지만 세로 위치는 27배 부정확하다. 사진의 다른 위치까지 25곳에서 비교해도 식과 측정한 값이 거의 같았다.

{% include plot.html src="harris/accuracy" w=736 h=290 mw=350 mh=290 alt="식으로 구한 위치 오차와 측정한 위치 오차. 0.01화소에서 1화소까지 점들이 두 값이 같은 직선 위에 놓인다" text="잡음의 표준편차는 3이고 위치마다 120번씩 추정했다. 점선은 두 값이 같은 경우이다." %}

두 영상에 모두 잡음이 있으면 분산이 두 배가 된다. 오차가 가장 큰 방향은 $$\lambda_{\min}$$이 정하므로, 코너를 고르는 것은 오차의 최댓값이 작은 점을 고르는 것과 같다. Shi와 Tomasi가 1994년에 추적할 점을 고르는 기준으로 제안한 것도 $$\lambda_{\min}$$이다.

## Harris의 식

고유값을 구하려면 제곱근을 계산해야 한다. Harris와 Stephens는 행렬식과 대각합만 사용하는 값을 정의했다.

$$\begin{aligned}R&=\det M-k\,(\mathrm{tr}\,M)^2\\[4pt]&=\lambda_{\min}\lambda_{\max}-k\,(\lambda_{\min}+\lambda_{\max})^2\end{aligned}$$

두 고유값의 비율을 $$\rho=\lambda_{\max}/\lambda_{\min}$$이라고 하면 상수 $$k$$의 의미가 드러난다.

$$\begin{aligned}R&=\lambda_{\min}^2\left[\rho-k\,(1+\rho)^2\right]\\[4pt]R&>0\;\Leftrightarrow\;\rho<\frac{1-2k+\sqrt{1-4k}}{2k}\end{aligned}$$

$$k$$는 허용하는 비율의 상한을 정하는 값이다.

| $$k$$ | 0.04 | 0.05 | 0.06 | 0.15 | 0.25 |
|---|---|---|---|---|---|
| 비율의 상한 | 23.0 | 17.9 | 14.6 | 4.4 | 1 |

논문에는 $$k$$의 값이 적혀 있지 않고, 보통 0.04에서 0.06을 사용한다. 위치 오차는 고유값의 제곱근에 반비례한다. 그래서 $$k=0.05$$는 가장 부정확한 방향의 오차가 가장 정확한 방향의 4.2배를 넘는 점을 제외한다는 뜻이다.

{% include plot.html src="harris/plane" w=736 h=330 mw=350 mh=330 alt="고양이 사진의 화소를 큰 고유값과 작은 고유값의 평면에 나타낸 것. 배경은 두 값이 모두 작고 커튼은 큰 고유값만 크며 종이는 둘 다 크다. R의 기준값 곡선 위쪽에는 적은 수의 화소만 있다" text="옅은 점은 고양이 사진의 화소이고 창의 표준편차는 2화소이다. R의 기준값은 최댓값의 1%이고, 회색 선에서는 두 고유값이 같다." %}

실제로 검출할 때는 $$R$$이 기준값보다 크고 주변 9×9화소에서 가장 큰 점만 남긴다. 고양이 사진에서는 59개가 검출되었고, 이 점들의 고유값 비율은 중앙값이 4.1, 최댓값이 12.0이다. 상한보다 충분히 작으므로 $$k$$를 0.04나 0.06으로 바꿔도 97%가 같은 위치에서 검출된다. $$k$$를 0.15로 키우면 61%로 줄어든다.

## 회전과 배율

영상을 회전하면 기울기는 회전 행렬 $$Q$$가 곱해져 $$Q\,\nabla I$$가 된다. 구조 텐서는 $$QMQ^{\top}$$이 되고 고유값은 바뀌지 않으므로 $$R$$도 같다. 이 성질은 미분 필터와 창이 회전에 대해 대칭일 때 성립한다. 정사각형 창은 방향에 따라 포함하는 화소가 달라진다.

나무 사진의 원본을 여러 각도와 배율로 표본화해, 첫 영상에서 검출한 점이 둘째 영상의 1.5화소 안에서 다시 검출되는 비율을 측정했다. Schmid 등이 2000년에 검출기를 비교할 때 사용한 반복성(repeatability)이다.

{% include plot.html src="harris/repeat" w=736 h=290 mw=350 mh=540 alt="회전한 각도와 축소한 배율에 따른 반복성. 45도 회전에서 원형 창은 0.86, 정사각형 창은 0.70이다. 같은 필터를 쓰면 배율이 2일 때 0.16까지 떨어지고, 배율에 맞춘 필터는 0.65를 유지한다" text="원형 창은 Gaussian 미분과 Gaussian 창이고 정사각형 창은 Sobel filter와 5×5 창이다. 배율 2는 가로와 세로를 절반으로 줄인 것이다." %}

45도 회전했을 때 원형 창은 86%, 정사각형 창은 70%가 다시 검출되었다. 원형 창에서도 1이 되지 않는 것은 화소의 격자가 달라지고, 값이 비슷한 극대들의 순서가 바뀌기 때문이다.

배율에는 훨씬 약하다. 1.25배만 줄여도 53%, 절반으로 줄이면 16%만 다시 검출된다. 창의 크기는 그대로인데 물체가 작아져서 창 안에 다른 구조가 들어온다. 원본의 필터와 창을 배율만큼 키워 검출하면 절반으로 줄인 영상에서도 65%가 다시 검출된다. 실제 문제에서는 두 영상의 배율을 미리 알 수 없으므로, 점마다 알맞은 배율을 함께 찾아야 한다.

## 꼭짓점에서 벗어나는 거리

$$R$$이 가장 큰 위치는 꼭짓점과 다르다. 직각 코너의 꼭짓점을 원점에 두고 두 변이 $$x$$축과 $$y$$축의 양의 방향으로 뻗어 있다고 한다. 미분 필터가 매우 좁으면 기울기는 두 변 위에만 있다. 변의 길이당 기울기 제곱의 합을 $$c$$, 창의 표준편차를 $$\sigma_I$$라고 하고, 창의 중심을 코너 안쪽의 $$(a,a)$$에 둔다. $$x$$축 위에 있는 변이 구조 텐서에 더하는 값은 다음과 같다.

$$\begin{aligned}\lambda&=c\,g(a)\int_0^\infty g(t-a)\,dt\\[4pt]&=c\,g(a)\,\Phi\left(\frac a{\sigma_I}\right)\end{aligned}$$

$$g$$는 표준편차가 $$\sigma_I$$인 정규분포의 밀도이고 $$\Phi$$는 표준 정규분포의 누적 분포 함수이다. 이 변의 기울기는 $$y$$ 방향이므로 $$I_y^2$$ 항에 더해지고, 다른 변은 $$I_x^2$$ 항에 같은 값을 더한다. 따라서 $$M$$은 두 고유값이 $$\lambda$$로 같은 대각 행렬이다. $$z=a/\sigma_I$$로 두고 로그를 미분하면 $$R$$이 가장 큰 위치가 나온다. $$\varphi$$는 표준 정규분포의 밀도이다.

$$\begin{aligned}\frac{d\ln\lambda}{dz}&=-z+\frac{\varphi(z)}{\Phi(z)}=0\\[4pt]z&\approx0.506\end{aligned}$$

꼭짓점에서 벗어난 거리는 대각선 방향으로 $$\sqrt2\,z\,\sigma_I\approx0.716\,\sigma_I$$이다. 안쪽으로 들어가면 변에서는 멀어지지만 창에 들어오는 변의 길이가 늘어나므로, 두 효과가 같아지는 위치에서 $$R$$이 가장 크다. 꼭짓점의 위치를 아는 영상을 만들어 측정했다.

{% include plot.html src="harris/bias" w=736 h=270 mw=350 mh=270 alt="창의 표준편차에 따른 벗어난 거리. 식은 원점을 지나는 직선이고 측정한 값은 식보다 0.5화소쯤 크다. 표준편차가 2화소이면 2.1화소, 6화소이면 4.7화소이다" text="직각 코너에서 측정했고 미분 필터의 표준편차는 1화소이다." %}

창이 커질 때 늘어나는 정도는 식과 비슷하고, 거리는 0.5화소쯤 더 크다. 미분 필터가 모서리를 둥글게 만들기 때문이다. 미분 필터의 표준편차를 0.6화소로 줄이면 차이가 0.25화소 정도로 작아졌다.

두 영상에서 같은 점을 찾을 때는 양쪽이 같은 방향으로 벗어나므로 영향이 작다. 꼭짓점의 위치를 재는 경우에는 보정해야 한다. 꼭짓점 $$\mathbf q$$에서 뻗어 나온 변 위의 화소에서는 기울기가 변에 수직이고, 나머지 화소에서는 기울기가 0이다. 두 경우 모두 $$\nabla I^{\top}(\mathbf x-\mathbf q)=0$$이므로 제곱의 합을 가장 작게 하는 $$\mathbf q$$를 구하면 된다.

$$\begin{gathered}\sum_{\mathbf x}w\,\nabla I\,\nabla I^{\top}(\mathbf x-\mathbf q)=0\\[4pt]\mathbf q=M^{-1}\sum_{\mathbf x}w\,\nabla I\,\nabla I^{\top}\mathbf x\end{gathered}$$

여기에도 같은 $$M$$이 나온다. OpenCV의 `cornerSubPix`가 이 계산을 반복하는 함수이다. 직각 코너와, 체커보드처럼 네 칸이 만나는 교차점을 60개씩 만들어 위치 오차를 비교했다. 단위는 화소이다.

| 방법 | 직각 코너 | 교차점 | 교차점, 잡음 5 |
|---|---|---|---|
| $$R$$의 최댓값 | 2.20 | 0.45 | 0.66 |
| 2차식 보간 | 2.08 | 0.11 | 0.40 |
| cornerSubPix | 0.18 | 0.03 | 0.08 |

교차점은 모든 방향으로 대칭이라 한쪽으로 벗어나지 않는다. 카메라를 보정할 때 체커보드의 교차점을 쓰는 이유 가운데 하나이다.

## 밝기와 잡음

밝기가 $$\alpha I+\beta$$로 바뀌면 기울기는 $$\alpha$$배, $$M$$은 $$\alpha^2$$배, $$R$$은 $$\alpha^4$$배가 된다. 극대의 위치는 그대로이고 $$\beta$$는 영향을 주지 않는다. 대신 기준값은 대비에 매우 민감하다. 대비가 절반이면 $$R$$은 16분의 1이다.

{% include plot.html src="harris/points" w=736 h=215 mw=350 mh=400 alt="고양이 사진에서 검출한 점. 원본은 59개이고, 대비를 절반으로 줄이고 같은 기준값을 쓰면 15개, 잡음을 더하면 157개, 빛의 양으로 바꾸면 42개이다" text="대비 0.5배에는 원본의 기준값을 그대로 썼고, 나머지는 각 영상에서 R의 최댓값의 1%를 기준값으로 썼다. 잡음의 표준편차는 20이다." %}

원본의 기준값을 그대로 쓰면 대비가 절반일 때 59개 중 15개만 남는다. 최댓값에 대한 비율로 기준값을 정하면 대비가 바뀌어도 같은 점이 검출되지만 이번에는 잡음의 영향을 받는다. [미분 필터](/영상처리/2023/05/21/Derivative-Filters/)에서 구한 것처럼, 표준편차가 $$\sigma_D$$인 Gaussian 미분을 거친 잡음의 분산은 $$\sigma_n^2/(8\pi\sigma_D^4)$$이다. 가로와 세로의 미분은 서로 상관이 없으므로 평평한 곳의 구조 텐서는 평균적으로 단위 행렬에 비례한다.

$$\mathbb E[M]=\frac{\sigma_n^2}{8\pi\sigma_D^4}\begin{bmatrix}1&0\\0&1\end{bmatrix}$$

두 고유값이 같으므로 비율만 보면 가장 이상적인 코너이다. 표준편차가 5인 잡음만 있는 영상을 만들어 보니 모든 화소에서 $$R$$이 0보다 컸고, 최댓값의 1%를 기준으로 하면 1067개가 검출되었다. 하지만 고유값의 크기는 식으로 구한 값이 0.99, 측정한 평균이 0.72와 1.27로, 같은 창으로 구한 종이의 모서리 332보다 훨씬 작다. 비율로 정한 기준값과 함께 잡음의 크기로 정한 하한을 두면 이런 점을 제외할 수 있다. 고양이 사진에서 정한 기준값을 이 영상에 적용하면 검출된 점이 없다.

## 구현

구조 텐서와 $$R$$을 직접 계산해 OpenCV의 두 함수와 비교하고, $$k$$와 고유값 비율의 관계를 확인했다. 마지막은 앞에서 유도한 식으로 꼭짓점의 위치를 보정하는 코드이다.

```python
import cv2
import numpy as np
from skimage import data

def box(a, n):
    return cv2.boxFilter(a, -1, (n, n), normalize=False)

def structure_tensor(x, block=5):
    x = x.astype(np.float32)
    s = 1 / (4 * 255 * block)
    gx = cv2.Sobel(x, cv2.CV_32F, 1, 0, ksize=3, scale=s)
    gy = cv2.Sobel(x, cv2.CV_32F, 0, 1, ksize=3, scale=s)
    return box(gx * gx, block), box(gx * gy, block), box(gy * gy, block)

def eigenvalues(a, b, c):
    mean, half = (a + c) / 2, np.hypot((a - c) / 2, b)
    return mean - half, mean + half

x = data.camera()
a, b, c = structure_tensor(x)
R = a * c - b * b - 0.05 * (a + c) ** 2
small, large = eigenvalues(a, b, c)
close = lambda p, q: np.abs(p - q).max() / np.abs(q).max() < 1e-5
print("cornerHarris:", close(R, cv2.cornerHarris(x, 5, 3, 0.05)),
      "| cornerMinEigenVal:",
      close(small, cv2.cornerMinEigenVal(x, 5, ksize=3)))

for k in (0.04, 0.05, 0.06):
    ratio = (1 - 2 * k + np.sqrt(1 - 4 * k)) / (2 * k)
    same = np.mean((R + (0.05 - k) * (a + c) ** 2 > 0)
                   == (large < ratio * small))
    print(f"k {k}: eigenvalue ratio below {ratio:.1f}, agreement {same:.4f}")

def crossing(cx, cy, n=64, over=8, corner=False):
    t = (np.arange(n * over) + 0.5) / over - 0.5
    u, v = np.meshgrid(t - cx, t - cy)
    u, v = 0.94 * u + 0.342 * v, -0.342 * u + 0.94 * v
    z = (u > 0) & (v > 0) if corner else u * v > 0
    z = z.reshape(n, over, n, over).mean((1, 3))
    return cv2.GaussianBlur(60 + 120 * z, (0, 0), 0.7).astype(np.float32)

def refine(x, q, r=5):
    gx = cv2.Sobel(x, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(x, cv2.CV_32F, 0, 1, ksize=3)
    j, i = np.mgrid[-r:r + 1, -r:r + 1].astype(np.float32)
    w = np.exp(-(i ** 2 + j ** 2) / (r / 1.5) ** 2)
    for _ in range(20):
        px, py = (q[0] + i).astype(np.float32), (q[1] + j).astype(np.float32)
        g = np.stack([cv2.remap(g, px, py, cv2.INTER_LINEAR).ravel()
                      for g in (gx, gy)])
        M = (g * w.ravel()) @ g.T
        s = np.sum(g * np.stack([px.ravel(), py.ravel()]), 0)
        q = np.linalg.solve(M, (g * w.ravel()) @ s)
    return q

for name, corner in (("corner", True), ("crossing", False)):
    truth = np.array([31.3, 32.2])
    x = crossing(*truth, corner=corner)
    R = cv2.cornerHarris(x, 5, 3, 0.05)[16:-16, 16:-16]
    j, i = np.unravel_index(R.argmax(), R.shape)
    p = np.array([i, j]) + 16
    q = refine(x, p)
    print(f"{name}: harris error {np.hypot(*(p - truth)):.2f} px, "
          f"refined {np.hypot(*(q - truth)):.3f} px")
```

```
cornerHarris: True | cornerMinEigenVal: True
k 0.04: eigenvalue ratio below 23.0, agreement 1.0000
k 0.05: eigenvalue ratio below 17.9, agreement 1.0000
k 0.06: eigenvalue ratio below 14.6, agreement 1.0000
corner: harris error 1.93 px, refined 0.235 px
crossing: harris error 0.36 px, refined 0.029 px
```

두 함수와 결과가 같고, $$R$$의 부호는 고유값의 비율이 상한보다 작은지와 모든 화소에서 일치한다. 직각 코너에서 1.93화소였던 오차는 보정한 뒤 0.24화소가 되었고, 교차점은 0.03화소가 되었다.

## 모델을 만들 때 주의할 점

학습한 검출기를 만들 때 Harris는 여전히 비교할 만한 기준이다. SuperPoint 논문의 표 3에는 HPatches에서 300개의 점을 뽑아 3화소 이내로 다시 검출된 비율이 있다. 시점이 바뀌는 장면에서는 Harris가 0.556, SuperPoint가 0.503이고, 조명이 바뀌는 장면에서는 각각 0.620과 0.652이다.

반복성이 높다고 결과가 좋은 것은 아니다. 같은 논문의 표 4에서 ORB는 반복성이 0.641로 가장 높지만, 점이 좁은 영역에 모여 있어서 1화소 이내로 homography를 추정한 비율은 0.150으로 가장 낮다. 나무 사진에서도 검출된 100개의 점이 모두 나무 위에 있다. 영상을 여러 칸으로 나누고 칸마다 점의 수를 제한하면 전체에 고르게 퍼진다.

입력 크기를 바꾸면 검출되는 점이 달라진다. 앞의 실험에서는 1.25배만 줄여도 절반이 바뀌었다. 학습할 때와 추론할 때, 또는 비교하는 두 영상의 해상도가 다르면 필터의 크기도 같은 비율로 바꿔야 한다.

함수마다 값의 크기와 기본 설정이 다르다. `cornerHarris`는 정사각형 창을 쓰고 8비트 입력을 255로 나눠 계산하므로, 다른 구현에서 정한 기준값을 그대로 쓸 수 없다. `goodFeaturesToTrack`은 기본값이 Harris의 식이 아니라 $$\lambda_{\min}$$이고, `qualityLevel`은 최댓값에 대한 비율이다. 영상에 매우 강한 모서리가 하나 생기면 나머지 점의 수가 줄어든다.

`cornerSubPix`의 창에는 꼭짓점이 하나만 있어야 한다. 창이 옆의 모서리까지 포함하면 유도할 때 사용한 조건이 맞지 않는다.

## 정리

코너는 조각의 위치를 모든 방향으로 정확하게 정할 수 있는 점이다. 위치 오차는 잡음의 표준편차를 구조 텐서 고유값의 제곱근으로 나눈 값이고, Harris의 식은 두 고유값의 비율에 상한을 둔 기준이다. $$R$$은 대비의 네제곱에 비례하므로 기준값을 정할 때 대비와 잡음을 함께 고려해야 하고, 꼭짓점의 위치가 필요하면 검출한 뒤 보정한다.

회전에는 강하지만 배율이 바뀌면 다른 점이 검출된다. 다음 글에서는 점마다 알맞은 배율과 방향을 함께 찾는 SIFT를 다룬다.

## 참고 문헌

- C. Harris, M. Stephens, [A Combined Corner and Edge Detector](https://bmva-archive.org.uk/bmvc/1988/avc-88-023.pdf), Alvey Vision Conference, 147-151, 1988
- J. Shi, C. Tomasi, Good Features to Track, CVPR, 593-600, 1994
- C. Schmid, R. Mohr, C. Bauckhage, Evaluation of Interest Point Detectors, International Journal of Computer Vision 37(2), 151-172, 2000
- D. DeTone, T. Malisiewicz, A. Rabinovich, [SuperPoint: Self-Supervised Interest Point Detection and Description](https://arxiv.org/abs/1712.07629), CVPR Workshops, 2018
