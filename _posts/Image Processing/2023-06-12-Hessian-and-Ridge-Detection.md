---
layout: post
title: "[영상처리] Hessian과 선 검출"
date: 2023-06-12 22:43:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Filtering
  - Hessian
  - Ridge Detection
  - Scale Selection
excerpt: "2차 미분의 행렬인 Hessian의 고윳값으로 영상에서 선을 찾는 방법을 유도하고, 선의 폭과 σ의 관계, 중심선의 치우침, 잡음에서의 기준값을 계산했다. 나무 사진에 찍힌 전선의 폭을 12.0픽셀로 측정했다."
math: true
---

## 소개

긁힌 자국, 균열, 혈관, 전선처럼 폭이 좁고 긴 구조는 에지 검출로 찾으면 양쪽 경계가 두 개의 선으로 나온다. 필요한 것은 선의 중심과 폭이다. 아래는 나무 사진의 위쪽에 찍힌 전선에 2차 미분을 적용한 결과이다.

{% include plot.html src="ridge/hook" w=736 h=215 mw=350 mh=400 alt="회색 하늘을 지나는 전선을 확대한 사진, σ가 2와 6일 때 Hessian의 응답, 찾은 중심선. σ가 2이면 전선의 양쪽 가장자리에만 응답이 있고, 6이면 가운데에서 가장 크다" text="전선에 적용한 결과. 응답은 색이 진할수록 크다." %}

같은 식인데 $$\sigma$$가 2이면 전선의 가장자리에서만 응답이 크고, 6이면 가운데에서 가장 크다. 이 글에서는 응답이 가운데에 나타나는 조건과 측정값의 오차를 구한다. 확인한 내용은 다음과 같다.

1. 폭이 $$w$$인 선의 중심을 찾으려면 $$\sigma$$가 $$w/(2\sqrt3)$$보다 커야 한다. $$\sigma^2$$을 곱한 응답은 $$\sigma=w/2$$에서 가장 크므로 폭을 잴 수 있다.
2. 선의 양쪽 배경이 다르면 중심선이 밝은 쪽으로 치우친다. 치우치는 거리는 $$\sigma^2$$에 비례한다.
3. 잡음만 있는 영상에서도 가장 작은 고윳값의 평균은 0이 아니다. 오검출 비율을 0.01%로 정하면 $$\sigma=w/2$$에서 선의 대비와 폭의 곱이 잡음의 약 4배는 되어야 검출된다.

## 방향마다 다른 2차 미분

한 점에서 단위 벡터 $$\mathbf n$$ 방향으로 $$t$$만큼 움직이면 밝기는 다음과 같이 전개된다.

$$f(\mathbf x+t\mathbf n)\approx f+t\,\mathbf n^{\mathsf T}\nabla f+\frac{t^2}{2}\,\mathbf n^{\mathsf T}H\mathbf n$$

$$H$$가 Hessian이고, 원소는 세 개의 2차 미분이다.

$$H=\begin{pmatrix}f_{xx}&f_{xy}\\f_{xy}&f_{yy}\end{pmatrix}$$

$$H$$는 대칭이므로 방향 2차 미분 $$\mathbf n^{\mathsf T}H\mathbf n$$의 최솟값과 최댓값은 두 고윳값이고, 그때의 방향은 서로 수직인 고유벡터이다.

$$\lambda=\frac{f_{xx}+f_{yy}}2\pm\sqrt{\left(\frac{f_{xx}-f_{yy}}2\right)^2+f_{xy}^2}$$

밝은 선 위에서는 선에 수직인 방향으로 밝기가 위로 볼록하므로 고윳값 하나가 큰 음수이고, 선을 따라가는 방향의 고윳값은 0에 가깝다. 어두운 선에서는 부호가 반대이다. 둘 다 큰 음수이면 점이나 덩어리이다. 밝기가 1차식으로 변하는 조명의 기울기는 2차 미분에서 사라지므로, 조명이 한쪽으로 기운 영상에서도 그대로 쓸 수 있다.

2차 미분은 잡음을 크게 키우므로 [미분 필터](/영상처리/2023/05/21/Derivative-Filters/)에서와 같이 표준편차가 $$\sigma$$인 Gaussian을 미분한 필터로 계산한다.

## 선의 폭과 σ

높이가 1이고 폭이 $$w$$인 선의 단면을 Gaussian으로 흐리게 하면, 중심에서 $$x$$만큼 떨어진 곳의 값은 정규분포의 누적 함수 $$\Phi$$의 차이이다. 두 번 미분한 뒤 $$x=0$$을 넣는다. $$\varphi$$는 표준정규분포의 밀도이다.

$$\begin{aligned}L(x)&=\Phi\!\left(\frac{x+w/2}\sigma\right)-\Phi\!\left(\frac{x-w/2}\sigma\right)\\[6pt]L''(0)&=-\frac{w}{\sigma^3}\,\varphi\!\left(\frac{w}{2\sigma}\right)\end{aligned}$$

중심에서 $$L''$$이 가장 작으려면 $$L''''(0)$$이 양수여야 한다. $$z=w/(2\sigma)$$로 놓으면 $$L''''(0)=2(3z-z^3)\,\varphi(z)/\sigma^4$$이므로 조건은 $$z^2<3$$이다.

$$\sigma>\frac{w}{2\sqrt3}\approx0.29\,w$$

$$\sigma$$가 이보다 작으면 응답이 중심에서 작아지고 양쪽 가장자리에서 커진다. 전선의 폭은 12픽셀 정도이므로 $$\sigma$$가 3.5보다 커야 하고, 앞의 그림에서 $$\sigma=2$$일 때 가운데가 비어 있던 이유이다.

폭을 모르는 선을 찾을 때는 여러 $$\sigma$$의 응답을 비교한다. 2차 미분의 값은 $$\sigma$$가 커질수록 작아지므로 $$\sigma^\gamma$$을 곱해 맞춘다. $$\sigma^{\gamma-3}\varphi(w/(2\sigma))$$의 로그를 $$\sigma$$로 미분해서 0으로 놓으면 가장 큰 응답을 주는 $$\sigma$$가 나온다.

$$\sigma^*=\frac{w}{2\sqrt{3-\gamma}}$$

$$\gamma=2$$이면 $$w/2$$, $$\gamma=1.5$$이면 $$w/\sqrt6$$이다. 곱하지 않으면($$\gamma=0$$) 위의 조건에서 구한 하한과 같은 값이 된다.

{% include plot.html src="ridge/scale" w=736 h=320 mw=350 mh=330 alt="σ를 선의 폭으로 나눈 값에 따른 응답. σ의 제곱을 곱하면 0.5, 1.5제곱을 곱하면 0.41, 곱하지 않으면 0.29에서 가장 크다. 점은 25도 기울어진 폭 6픽셀 선에서 계산한 값으로 곡선과 일치한다" text="세 가지 방법으로 비교한 응답. 점은 25도 기울어진 폭 6픽셀의 선에서 계산했다." %}

Lindeberg는 1998년에 선의 단면이 Gaussian이면 $$\gamma=1.5$$에서 $$\sigma^*$$가 그 Gaussian의 표준편차와 같아진다는 점을 근거로 이 값을 제안했다. 전선에 적용하면 $$\gamma=2$$에서 $$2\sigma^*=12.4$$픽셀, $$\gamma=1.5$$에서 $$\sqrt6\,\sigma^*=12.0$$픽셀이다. 단면에서 밝기가 절반이 되는 두 점의 거리를 직접 재면 12.0픽셀이다.

## 중심선의 위치

선의 중심은 수직 방향의 1차 미분이 0인 곳이다. 가장 작은 고윳값을 $$\lambda$$, 그 고유벡터를 $$\mathbf n$$이라고 하고 앞의 전개식을 $$t$$로 미분하면 화소 중심에서 선까지의 거리가 나온다.

$$t=-\frac{\mathbf n^{\mathsf T}\nabla f}{\lambda}$$

$$t\,\mathbf n$$의 두 성분이 모두 $$\pm0.5$$ 안에 있을 때만 그 화소를 선의 중심으로 정한다. 이웃한 화소와 비교해 최댓값을 고르는 것과 달리 위치가 소수로 나온다. 전선은 거의 곧지만 조금 처져 있어서 찾은 점을 2차식에 맞추었다. $$\sigma=6$$에서 잔차의 표준편차는 0.17픽셀이었다. $$\sigma=2$$에서는 1차 미분이 0인 가운데에 응답이 거의 없어서 중심선이 거의 검출되지 않았다.

## 양쪽 배경이 다를 때의 치우침

실제 선은 밝기가 다른 두 영역의 경계에 놓일 때가 많다. 한쪽 배경은 0, 다른 쪽 배경은 선 밝기의 $$a$$배라고 하면 1차 미분은 다음과 같다.

$$\begin{aligned}\sigma L'(x)&=\varphi\!\left(\frac{x+w/2}\sigma\right)\\[4pt]&\quad-(1-a)\,\varphi\!\left(\frac{x-w/2}\sigma\right)\end{aligned}$$

0으로 놓고 두 항을 나누면 지수가 정리되어 $$e^{-xw/\sigma^2}=1-a$$가 된다. 따라서 찾은 중심은 밝은 배경 쪽으로 다음 거리만큼 치우친다.

$$x=\frac{\sigma^2}{w}\ln\frac{1}{1-a}$$

{% include plot.html src="ridge/bias" w=736 h=320 mw=350 mh=330 alt="σ에 따른 중심선의 치우침. 폭이 4픽셀이고 한쪽 배경이 선 밝기의 50%이면 σ가 2일 때 0.69픽셀, 3일 때 1.56픽셀이고, 30%이면 0.36픽셀과 0.80픽셀이다. 점은 측정값으로 곡선 위에 있다" text="폭이 4픽셀인 선에서 중심선이 치우친 거리. 점은 25도 기울어진 선에서 측정한 값이다." %}

$$a=0.5$$, $$w=4$$, $$\sigma=2$$이면 0.69픽셀이고, 측정값도 0.69픽셀이다. $$\sigma$$를 1.5배로 키우면 치우침은 2.25배가 된다. 잡음을 줄이려고 $$\sigma$$를 키우면 이 오차가 늘어난다. Steger는 1998년에 선의 양쪽 에지까지 함께 찾아 $$w$$와 $$a$$를 구하고, 치우침을 계산해서 빼는 방법을 제안했다.

## 잡음에서의 기준값

화소마다 독립이고 표준편차가 $$\sigma_n$$인 잡음에 같은 필터를 적용한다. Gaussian의 2차 미분을 제곱해 적분하면 세 값의 분산이 나온다. $$A=\sigma_n^2/(16\pi\sigma^6)$$으로 놓으면 다음과 같다.

$$\begin{gathered}\mathrm{Var}[f_{xx}]=\mathrm{Var}[f_{yy}]=3A\\[4pt]\mathrm{Var}[f_{xy}]=\mathrm{Cov}[f_{xx},f_{yy}]=A\end{gathered}$$

고윳값은 $$M\pm R$$로 쓸 수 있다. $$M=(f_{xx}+f_{yy})/2$$의 분산은 $$(3+3+2)A/4=2A$$이다. $$R$$은 분산이 $$A$$인 두 값 $$(f_{xx}-f_{yy})/2$$와 $$f_{xy}$$의 제곱합의 제곱근이므로 Rayleigh 분포를 따른다. 두 값은 서로 독립이고 $$M$$과도 독립이다. 그러므로 작은 고윳값 $$M-R$$의 평균과 분산은 다음과 같다.

$$\begin{aligned}\mathrm E[M-R]&=-\sqrt{\frac{\pi A}2}\\[4pt]\mathrm{Var}[M-R]&=\left(4-\frac\pi2\right)A\end{aligned}$$

아무 구조가 없는 영상에서도 평균이 $$-1.25\sqrt A$$이다. 고윳값 가운데 작은 쪽을 고르기 때문이다. 0을 기준으로 대칭이라고 보고 표준편차의 몇 배로 기준을 정하면 오검출이 예상보다 많아진다. $$M-R$$이 $$-k\sqrt A$$보다 작을 확률을 적분해 $$k$$를 정하면 다음과 같다.

| 오검출 비율 | $$k$$ | 대비 × 폭, $$\sigma=w/2$$ | 대비 × 폭, $$\sigma=w$$ |
|---|---|---|---|
| 1% | 4.93 | $$2.9\sigma_n$$ | $$2.0\sigma_n$$ |
| 0.1% | 6.18 | $$3.6\sigma_n$$ | $$2.5\sigma_n$$ |
| 0.01% | 7.21 | $$4.2\sigma_n$$ | $$2.9\sigma_n$$ |

오른쪽 두 열은 대비가 $$h$$인 선의 응답 $$4\sqrt\pi\,\varphi(w/(2\sigma))\,hw\sqrt A/\sigma_n$$이 $$k\sqrt A$$와 같아지는 $$hw$$이다. 폭이 3픽셀인 긁힌 자국은 대비가 잡음의 1.4배이면 응답이 0.01%의 기준과 같아진다. $$\sigma$$를 폭과 같게 키우면 더 약한 선도 찾지만 앞에서 본 치우침이 네 배가 된다.

실제 사진의 잡음은 화소마다 독립이 아니다. 나무 사진의 매끄러운 눈밭에서 고윳값의 분산으로 거꾸로 계산한 $$\sigma_n$$은 $$\sigma=1$$에서 0.86, $$\sigma=3$$에서 1.69였다. 높은 주파수의 잡음은 카메라의 잡음 제거에서 줄었고, 낮은 주파수에는 눈의 실제 무늬가 섞여 있기 때문으로 보인다. 한 $$\sigma$$에서 정한 기준을 다른 $$\sigma$$에 그대로 쓰면 큰 $$\sigma$$에서 오검출이 늘어나므로, 선이 없는 영상에서 $$\sigma$$마다 응답의 분포를 재서 기준을 정한다.

## 점과 선을 구분하기

Frangi 등은 1998년에 혈관을 강조하려고 두 고윳값의 비율을 사용했다. $$\vert\lambda_1\vert\le\vert\lambda_2\vert$$로 순서를 정하고, 밝은 선이면 $$\lambda_2<0$$인 곳에서만 다음 값을 계산한다.

$$\exp\!\left(-\frac{\lambda_1^2}{2\beta^2\lambda_2^2}\right)\left[1-\exp\!\left(-\frac{\lambda_1^2+\lambda_2^2}{2c^2}\right)\right]$$

첫째 항은 두 고윳값의 크기가 비슷한 점에서 작아지고 선에서 1에 가깝다. 둘째 항은 두 고윳값이 모두 작은 평평한 곳을 0으로 만든다. $$\beta=0.5$$, $$c$$는 고윳값의 제곱합의 제곱근이 갖는 최댓값의 절반으로 놓고, 여러 $$\sigma$$에서 구한 값 가운데 가장 큰 것을 쓴다.

{% include plot.html src="ridge/cat" w=736 h=215 mw=350 mh=400 alt="고양이의 수염 부분과 밝은 선, 어두운 선의 응답, Frangi의 결과. 밝은 수염이 여러 줄의 선으로 나타나고, Frangi의 결과에서는 약한 무늬가 사라진다" text="고양이의 수염에서 찾은 선. Frangi의 결과는 σ가 1.5, 2, 3일 때의 최댓값이다." %}

수염의 응답은 남고 털의 약한 무늬는 줄어든다. 대신 $$c$$가 영상 전체의 최댓값으로 정해지므로 아주 진한 선이 하나 있으면 나머지 선의 값이 작아진다. 영상마다 기준이 달라져서는 안 되는 검사에서는 $$c$$를 고정한다.

밝은 선의 응답을 보면 수염 옆에도 선이 하나씩 더 있다. 어두운 선의 양옆은 상대적으로 밝으므로 2차 미분에서는 반대 부호의 선이 함께 나타난다. 가장 강한 선의 옆에 나란히 있는 약한 선은 따로 확인해야 한다.

## 구현

점마다 고윳값 분해를 한 번에 계산하고, 중심이 화소 안에 있는 점만 남긴다.

```python
import cv2
import numpy as np


def ridge(f, s):
    """밝은 선의 중심. 점의 좌표(x, y)와 선에 수직인 방향의 2차 미분"""
    r = int(np.ceil(4 * s)) + 1
    x = np.arange(-r, r + 1.0)
    g = np.exp(-x ** 2 / (2 * s ** 2))
    g /= g.sum()
    d1, d2 = -x / s ** 2 * g, (x ** 2 / s ** 4 - 1 / s ** 2) * g
    conv = lambda a, b: cv2.sepFilter2D(f, -1, a[::-1], b[::-1])
    fx, fy = conv(d1, g), conv(g, d1)
    H = np.array([[conv(d2, g), conv(d1, d1)], [conv(d1, d1), conv(g, d2)]])
    lam, vec = np.linalg.eigh(np.moveaxis(H, (0, 1), (-2, -1)))
    lam, n = lam[..., 0], vec[..., 0]                # 가장 작은 고윳값
    t = -(fx * n[..., 0] + fy * n[..., 1]) / np.minimum(lam, -1e-12)
    off = t[..., None] * n
    y, x = np.nonzero((np.abs(off) <= 0.5).all(-1) & (lam < 0.3 * lam.min()))
    return x + off[y, x, 0], y + off[y, x, 1], lam[y, x]


def draw_line(size, width, angle, right=0.0, k=8):
    """가운데를 지나는 선. 한쪽 배경은 0, 다른 쪽 배경은 right이다."""
    c = (np.arange(size * k) + 0.5) / k - 0.5 - (size - 1) / 2
    d = c[None] * np.sin(angle) - c[:, None] * np.cos(angle)
    img = np.where(np.abs(d) <= width / 2, 1.0, np.where(d > 0, right, 0))
    return img.reshape(size, k, size, k).mean((1, 3))


a = np.deg2rad(25)
for right in (0, 0.3, 0.5):
    x, y, _ = ridge(draw_line(161, 4, a, right), 2.0)
    d = (x - 80) * np.sin(a) - (y - 80) * np.cos(a)
    m = (np.abs(x - 80) < 40) & (np.abs(y - 80) < 40)
    print(right, d[m].mean().round(3), d[m].std().round(3),
          (2 ** 2 / 4 * np.log(1 / (1 - right))).round(3))
```

```
0 0.0 0.009 0.0
0.3 0.356 0.011 0.357
0.5 0.693 0.015 0.693
```

각 줄은 한쪽 배경의 밝기, 중심선까지 거리의 평균과 표준편차, 식으로 구한 치우침이다. 폭은 중심에서 $$\sigma$$를 바꾸며 $$\sigma^2$$을 곱한 응답이 가장 큰 값을 찾는다.

```python
def width(f, x, y, sigmas):
    """(x, y)에서 σ²을 곱한 응답이 가장 큰 σ의 두 배"""
    best = []
    for s in sigmas:
        k = 2 * int(np.ceil(4 * s)) + 1
        g = cv2.GaussianBlur(f, (k, k), s)
        p = g[y - 1:y + 2, x - 1:x + 2]
        xx = p[1, 0] - 2 * p[1, 1] + p[1, 2]
        yy = p[0, 1] - 2 * p[1, 1] + p[2, 1]
        xy = (p[2, 2] - p[2, 0] - p[0, 2] + p[0, 0]) / 4
        lam = (xx + yy) / 2 - np.hypot((xx - yy) / 2, xy)
        best.append(-lam * s ** 2)
    return 2 * sigmas[int(np.argmax(best))]


for w in (4, 6, 10):
    f = draw_line(161, w, a)
    print(w, width(f, 80, 80, np.arange(1, 8, 0.05)).round(2))
```

```
4 4.2
6 6.1
10 10.1
```

폭이 4픽셀인 선에서는 0.2픽셀 크게 나왔다. 여기서는 2차 미분을 이웃 화소의 차이로 계산했고, 화소로 나누는 과정도 선을 조금 흐리게 하므로 폭이 좁을수록 오차가 크다.

## 세그멘테이션 결과에서 폭을 잴 때

균열이나 배선을 세그멘테이션 모델로 찾은 뒤 폭을 잴 때도 같은 방법을 쓸 수 있다. 확률 맵을 0.5에서 이진화하고 화소를 세면 폭이 정수로만 나오고, 기울어진 선에서는 방향에 따라 값이 달라진다. 확률 맵의 단면이 사각형에 가까우면 앞의 식이 그대로 맞으므로, 이진화하지 않은 확률 맵에 Hessian을 적용해 중심과 폭을 소수로 구할 수 있다.

반대로 학습 데이터가 적을 때 Hessian의 응답을 후보로 쓰고 모델은 후보만 분류하게 하는 방법도 있다. 이때 표의 $$k$$는 후보를 몇 개까지 허용할지로 정한다. 100만 화소 영상에서 0.01%이면 잡음에서 나오는 후보 화소가 100개 정도이다.

## 정리

Hessian의 고윳값은 수직 방향의 2차 미분이고, 고유벡터는 선의 방향을 알려 준다. $$\sigma$$는 선 폭의 절반 정도로 정하고, 그보다 작으면 중심을 찾지 못하며 크면 배경이 다른 쪽으로 치우친다. 기준값은 평균이 0이 아닌 고윳값의 분포에서 정한다.

## 참고 문헌

- C. Steger, An Unbiased Detector of Curvilinear Structures, IEEE Transactions on Pattern Analysis and Machine Intelligence 20(2), 113-125, 1998
- T. Lindeberg, Edge Detection and Ridge Detection with Automatic Scale Selection, International Journal of Computer Vision 30(2), 117-156, 1998
- A. F. Frangi, W. J. Niessen, K. L. Vincken, M. A. Viergever, Multiscale Vessel Enhancement Filtering, MICCAI, 1998
