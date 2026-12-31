---
layout: post
title: "[영상처리] Active Contour"
date: 2026-03-26 21:57:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Segmentation
  - Active Contour
  - Snake
  - GVF
excerpt: "닫힌 곡선을 물체의 경계로 끌어당기는 active contour를 에너지에서 유도했다. 곡선이 줄어드는 속도, 경계보다 안쪽으로 밀리는 거리, 경계를 지나치는 조건, GVF가 좁은 통로에서 약해지는 비율을 식으로 구하고 계산과 비교했다. 망이 예측한 윤곽을 같은 방법으로 매끄럽게 하면 나아지는지도 확인했다."
math: true
---

[Graph cut](/영상처리/2026/03/14/Graph-Cut/)은 화소마다 전경인지 배경인지를 정하고, 윤곽은 그 결과로 나온다. Active contour는 윤곽을 직접 움직인다. 닫힌 곡선을 물체 근처에 두고 매끄러움을 지키는 힘과 영상의 경계로 끌어당기는 힘을 함께 준다 (Kass 외, 1988). 결과가 항상 닫힌 곡선이라 군데군데 끊긴 경계도 이어 주지만, 어디에서 시작했는지에 따라 결과가 달라진다.

{% include plot.html src="active-contour/hook" w=736 h=270 mw=350 mh=142 alt="고양이 사진에서 실제 윤곽보다 5, 20, 40화소 밖에서 시작한 곡선과 멈춘 곡선" text="고양이의 윤곽을 5, 20, 40화소 넓힌 곡선에서 시작했다. 파란색이 시작, 주황색이 멈춘 곡선이다." %}

손으로 그린 정답과의 IoU는 5화소 밖에서 시작하면 0.95에서 0.96으로 올랐지만, 20화소와 40화소 밖에서는 시작할 때와 거의 같은 0.83과 0.69에서 멈췄다. 이 글에서 구한 내용은 다음과 같다.

1. 영상의 힘이 없으면 곡선은 줄어든다. 점의 수를 두 배로 늘리면 같은 $$\alpha$$의 효과가 1/4이 된다.
2. 멈춘 곡선은 경계보다 조금 안쪽에 있고, $$\alpha$$가 어떤 값을 넘으면 경계를 지나쳐 사라진다.
3. 밝기 기울기의 힘은 경계에서 $$3\sigma$$만 떨어져도 최댓값의 5%로 줄어든다.
4. 힘을 멀리 퍼뜨리는 GVF도 폭이 $$w$$인 통로 안에서는 $$e^{-\pi y/w}$$로 약해진다.

## 에너지와 반복 계산

곡선을 $$n$$개의 점 $$P_i$$로 나타내고 에너지를 이렇게 둔다.

$$ \begin{aligned} E = {}& \frac{1}{2}\sum_i \alpha\,\lVert P_{i+1} - P_i\rVert^2 \\[4pt] &+ \frac{1}{2}\sum_i \beta\,\lVert D_i\rVert^2 \\[4pt] &- \sum_i f(P_i) \end{aligned} \tag{1} $$

첫째 항은 이웃한 점을 서로 당긴다. $$D_i = P_{i-1} - 2P_i + P_{i+1}$$은 곡선이 꺾인 정도이고, 둘째 항은 꺾이는 것을 막는다. $$f$$는 윤곽선의 세기다. $$\sigma$$로 흐리게 한 영상에서 밝기 기울기의 크기를 구하고 최댓값이 1이 되도록 나눈다. 곡선이 윤곽선 위에 있으면 에너지가 낮아진다.

$$P_i$$로 미분해서 0으로 두면 $$AP = F(P)$$가 된다. $$F = \nabla f$$는 영상의 힘이고, $$A$$는 모든 행이 같은 계수를 한 칸씩 밀어 놓은 순환 행렬이다. 순환 행렬은 [DFT](/영상처리/2023/02/02/DFT/)로 대각화되고 고윳값은 다음과 같다.

$$ \begin{gathered} \lambda_k = \alpha c_k + \beta c_k^2 \\[4pt] c_k = 2 - 2\cos\frac{2\pi k}{n} \end{gathered} \tag{2} $$

$$F$$가 곡선의 위치에 따라 달라지므로 조금씩 움직이며 푼다. 매끄럽게 하는 힘은 새 위치 $$P'$$에서, 영상의 힘은 지금 위치 $$P$$에서 계산하면 $$(A + \gamma I)P' = \gamma P + F(P)$$가 된다. $$\gamma$$가 클수록 한 번에 조금 움직인다. 주파수마다 나누면 역행렬이 필요 없다.

$$ \hat{P}'_k = \frac{\gamma \hat{P}_k + \hat{F}_k}{\gamma + \lambda_k} \tag{3} $$

두 힘을 모두 지금 위치에서 계산하면 주파수마다 $$1 - \lambda_k/\gamma$$가 곱해진다. 이 값의 크기가 1을 넘지 않으려면 $$\gamma \ge 2\alpha + 8\beta$$여야 하는데, 식 (3)에는 이런 조건이 없다. 영상의 힘에 대한 조건은 남아 있다. 경계에서 힘이 거리에 비례해 $$q$$의 기울기로 변하면 $$\gamma \lt q/2$$일 때 곡선이 경계를 사이에 두고 진동한다. $$\sigma=2$$인 원판에서 잰 $$q$$는 0.20이었고, $$\gamma$$가 0.10이면 계속 진동하고 0.11이면 멈췄다.

### 곡선이 줄어드는 속도

영상의 힘이 없을 때 원의 좌표에는 $$k = \pm 1$$ 성분만 있으므로 한 단계마다 반지름에 $$1/(1 + \lambda_1/\gamma)$$이 곱해진다. $$n$$이 크면 $$\lambda_1$$은 다음과 같다.

$$ \lambda_1 \approx \alpha\left(\frac{2\pi}{n}\right)^2 + \beta\left(\frac{2\pi}{n}\right)^4 \tag{4} $$

$$\alpha$$, $$\beta$$, $$\gamma$$를 모두 0.5로 두고 100단계를 계산하면 점이 50개, 100개, 200개일 때 반지름이 0.204배, 0.673배, 0.906배가 되었다. 식 (2)로 계산한 값과 소수 다섯째 자리까지 같다.

점의 수가 두 배이면 $$\alpha$$의 효과는 1/4, $$\beta$$의 효과는 1/16이 된다. 곡선을 더 자세히 나타내려고 점을 늘리면 두 계수도 4배와 16배로 키워야 같은 결과가 나온다. 곡선이 움직이는 동안 점 사이의 거리가 달라지면 매끄럽게 하는 세기도 함께 변하므로, 몇 단계마다 점을 같은 간격으로 다시 놓는다.

## 경계에서 멈추는 위치

계단 모양의 경계를 $$\sigma$$로 흐리면 윤곽선의 세기는 경계까지의 거리 $$x$$에 대해 $$f = e^{-x^2/2\sigma^2}$$이다. 힘은 이 값의 미분이다.

$$ F(x) = -\frac{x}{\sigma^2}\,e^{-x^2/2\sigma^2} $$

경계 근처에서는 기울기가 $$q = 1/\sigma^2$$인 직선이고, $$x = \sigma$$에서 가장 커져서 $$e^{-1/2}/\sigma = 0.61/\sigma$$가 된다.

반지름 $$R$$인 원판 둘레에 곡선이 있으면 매끄럽게 하는 힘 $$\lambda_1(R - \delta)$$이 안쪽으로, 영상의 힘 $$q\delta$$가 바깥쪽으로 작용한다. 두 힘이 같아지는 곳에서 멈추므로 곡선은 경계보다 $$\delta$$만큼 안쪽에 있다.

$$ \delta = \frac{\lambda_1 R}{q + \lambda_1} \tag{5} $$

영상의 힘에는 최댓값이 있으므로 매끄럽게 하는 힘이 그보다 크면 멈추지 못하고 한 점으로 줄어든다.

$$ \lambda_1 R \gt \frac{0.61}{\sigma} \tag{6} $$

{% include plot.html src="active-contour/shift" w=736 h=280 mw=350 mh=310 alt="점의 수에 따라 멈춘 곡선이 경계보다 안쪽으로 밀린 거리" text="반지름 40화소인 원판, \(\sigma=2\), \(\alpha=0.5\). 점이 식 (6)의 53개보다 적으면 곡선이 경계를 지나쳐 사라진다." %}

힘은 중앙 차분과 선형 보간으로 계산하므로 기울기 $$q$$는 0.25가 아니라 0.20, 최댓값은 0.30이 아니라 0.27이다. 그림의 선에는 이 값을 넣었다. 밀린 거리가 $$\sigma$$에 가까워지면 힘이 직선이 아니어서 식 (5)보다 더 밀린다. 곡선이 사라지기 시작하는 $$\alpha$$는 점이 50개일 때 0.444, 100개일 때 1.78이었고 식 (6)은 0.447과 1.78이다.

## 힘이 닿는 거리와 GVF

힘 $$F(x)$$는 $$x = 3\sigma$$에서 최댓값의 5.5%, $$4\sigma$$에서 0.2%다. $$\sigma = 2$$이면 6화소만 떨어져도 거의 움직이지 않는다. 처음 그림에서 5화소 밖에서 시작한 곡선만 고양이에 붙은 이유다.

Xu와 Prince (1998)의 GVF(gradient vector flow)는 $$\nabla f$$를 멀리까지 퍼뜨린 벡터장 $$(u, v)$$를 힘으로 쓴다. 벡터장이 매끄러우면서 윤곽선 근처에서는 $$\nabla f$$와 같아지도록 에너지를 정하고 미분하면 다음 식이 나온다.

$$ \begin{aligned} \mu \nabla^2 u &= \lVert\nabla f\rVert^2\,(u - f_x) \\[4pt] \mu \nabla^2 v &= \lVert\nabla f\rVert^2\,(v - f_y) \end{aligned} \tag{7} $$

윤곽선이 없는 곳에서는 $$\nabla f = 0$$이라서 Laplace 방정식 $$\nabla^2 u = \nabla^2 v = 0$$이 된다. 윤곽선 위의 값이 [Poisson 방정식](/영상처리/2024/07/07/Poisson-Blending/)의 경계 조건처럼 주변으로 이어진다. 시간 간격 $$\Delta t$$로 반복해서 풀 때는 $$\Delta t\,(8\mu + \max\lVert\nabla f\rVert^2) \le 2$$이면 발산하지 않는다.

### 좁은 통로

양쪽이 벽이고 아래가 막힌 폭 $$w$$의 통로를 생각한다. 벽 위의 힘은 가로 방향이므로 세로 성분 $$v$$는 벽에서 0이다. 바닥에서 높이 $$y$$까지 Laplace 방정식을 풀면 가장 천천히 줄어드는 해는 다음과 같다.

$$ v(x, y) \propto \sin\frac{\pi x}{w}\; e^{-\pi y/w} \tag{8} $$

높이가 폭만큼 커질 때마다 바닥을 향하는 힘이 $$e^{-\pi} = 0.043$$배로 줄어든다.

{% include plot.html src="active-contour/decay" w=736 h=280 mw=350 mh=310 alt="폭 8, 12, 20화소 통로에서 바닥에서 떨어진 거리에 따른 GVF의 세로 성분" text="통로 가운데에서 바닥을 향하는 힘을 바닥의 값으로 나눈 것. 점선은 폭을 2.3화소 줄인 식 (8)이다." %}

벽의 윤곽선이 흐려져 있어서 실제로는 폭이 2~2.5화소 좁은 통로처럼 줄어든다. 폭 8화소에서는 18화소, 12화소에서는 24화소 높이부터 힘이 위를 향했다. 물체 안쪽에서 위를 향하는 힘이 벽을 지나 통로로 들어온 것이다. $$\mu$$를 0.2에서 0.05로 줄이면 벽을 지나는 힘도 줄어서, 폭 8화소의 30화소 높이에서 100분의 1이 되었다.

{% include plot.html src="active-contour/ushape" w=736 h=212 mw=350 mh=380 alt="깊은 통로가 있는 도형에서 밝기 기울기, GVF, 풍선 힘으로 멈춘 곡선" text="통로의 폭은 14화소, 깊이는 52화소다." %}

밝기 기울기의 힘만 쓰면 곡선이 입구에서 멈춘다. GVF는 통로 안으로 21화소 들어가서 멈췄다. 폭을 그대로 두고 깊이를 바꿔 보면 38화소까지는 바닥에 닿았고 42화소부터는 닿지 못했다. GVF를 쓰더라도 폭의 두세 배보다 깊은 통로는 기대하기 어렵다.

## 풍선 힘

Cohen (1991)은 곡선의 법선 방향으로 크기가 일정한 힘 $$\kappa$$를 더했다. 바깥으로 주면 풍선처럼 부풀고 안쪽으로 주면 줄어든다. 영상의 힘이 없는 곳의 곧은 곡선은 한 단계에 $$\kappa/\gamma$$씩 나아간다. 위의 통로에서 $$\kappa$$를 0.015부터 0.1까지 바꾸며 끝이 움직인 속도를 재면 모두 이 값과 같았고, 곡선은 바닥까지 들어갔다.

대신 경계에서 멈춘다는 보장이 없다. $$\kappa$$가 영상의 힘보다 크면 식 (6)과 같은 이유로 경계를 지나친다. $$\sigma=2$$인 원판에서는 0.25부터 지나쳤고, 잰 힘의 최댓값은 0.26이었다. 사진에서는 가장 뚜렷한 윤곽선이 1이므로 흐린 경계의 힘은 이보다 훨씬 약하다. 고양이의 둘레에서 곡선을 멈출 수 있는 힘을 재면 가장 강한 곳의 10%에 못 미치는 곳이 40%, 5%에 못 미치는 곳이 21%, 2%에 못 미치는 곳이 8%였다.

{% include plot.html src="active-contour/force" w=736 h=212 mw=350 mh=380 alt="20화소 밖에서 시작한 곡선이 밝기 기울기, GVF, 풍선 힘에서 멈춘 모양" text="20화소 밖에서 시작한 결과. 풍선 힘의 크기는 영상의 힘의 최댓값에 대한 비율이다." %}

| 시작 | 처음 | 기울기 | GVF | 풍선 0.02 | 풍선 0.05 |
|---|---|---|---|---|---|
| 5 | 0.95 | 0.96 | 0.80 | 0.91 | 0.78 |
| 10 | 0.90 | 0.93 | 0.77 | 0.91 | 0.79 |
| 20 | 0.82 | 0.83 | 0.73 | 0.89 | 0.81 |
| 30 | 0.75 | 0.75 | 0.72 | 0.82 | 0.82 |
| 40 | 0.69 | 0.69 | 0.67 | 0.75 | 0.81 |

시작은 고양이의 윤곽에서 떨어진 화소 수, 나머지는 IoU다. GVF는 머리에는 정확히 붙었지만 책상과 마우스 패드의 경계로도 끌려갔다. 힘이 멀리 닿는 만큼 다른 물체의 윤곽선에도 끌려가기 때문에 배경이 복잡한 이 사진에서는 어느 거리에서도 나빠졌다. 풍선 힘은 멀리서 시작할 때 낫지만, 0.05이면 꼬리 쪽의 흐린 경계를 지나쳤고 0.1이면 몸통까지 들어갔다. 네 방법 모두 가까이에서 시작한 밝기 기울기보다 좋지 않았다.

## 코드

```python
import numpy as np
from scipy import ndimage as ndi


def lam(n, alpha, beta):                          # 식 (2)
    c = 2 - 2 * np.cos(2 * np.pi * np.arange(n) / n)
    return alpha * c + beta * c * c


def snake(p, fx, fy, alpha, beta, gamma, iters):  # 식 (3)
    h = 1 / (lam(len(p), alpha, beta) + gamma)
    for _ in range(iters):
        f = [ndi.map_coordinates(g, p.T[::-1], order=1) for g in (fx, fy)]
        q = gamma * p + np.stack(f, axis=1)
        p = np.fft.ifft(np.fft.fft(q, axis=0) * h[:, None], axis=0).real
    return p


def resample(p, step=1.0):                        # 점의 간격을 같게 한다
    q = np.vstack([p, p[:1]])
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    t = np.linspace(0, s[-1], int(round(s[-1] / step)), endpoint=False)
    return np.stack([np.interp(t, s, q[:, j]) for j in (0, 1)], axis=1)


def gvf(fx, fy, mu, iters, dt=0.9):               # 식 (7)
    q = fx ** 2 + fy ** 2
    u, v = fx.copy(), fy.copy()
    for _ in range(iters):
        u += dt * (mu * ndi.laplace(u, mode="nearest") - q * (u - fx))
        v += dt * (mu * ndi.laplace(v, mode="nearest") - q * (v - fy))
    size = np.maximum(np.hypot(u, v), 1e-30)
    return u / size, v / size


def edge_force(img, sigma):
    g = np.hypot(*np.gradient(ndi.gaussian_filter(img, sigma)))
    fy, fx = np.gradient(g / g.max())
    return fx, fy


def circle(c, r, n):
    t = 2 * np.pi * np.arange(n) / n
    return np.stack([c + r * np.cos(t), c + r * np.sin(t)], axis=1)


y, x = np.mgrid[:160, :160]
disc = np.clip(40.5 - np.hypot(x - 80, y - 80), 0, 1)
fx, fy = edge_force(disc, 2.0)
for n in (50, 60, 100, 200):
    p = snake(circle(80, 42, n), fx, fy, 0.5, 0.0, 0.5, 2000)
    print(f"점 {n:3d}개  반지름 {np.hypot(*(p - 80).T).mean():5.2f}")

shape = np.zeros((128, 128))
shape[24:104, 24:104] = 1
shape[24:62, 57:71] = 0                           # 폭 14, 깊이 38
fx, fy = edge_force(shape, 1.0)
start = np.array([[20.0, 20], [107, 20], [107, 107], [20, 107]])
gx, gy = gvf(fx, fy, 0.2, 2500)
for name, u, v in (("기울기", fx, fy), ("GVF", 0.2 * gx, 0.2 * gy)):
    p = resample(start)
    for _ in range(200):
        p = resample(snake(p, u, v, 0.05, 0.0, 0.6, 5))
    tip = p[(np.abs(p[:, 0] - 63.5) < 3) & (p[:, 1] < 100), 1].max()
    print(f"{name:4s} 통로 안으로 들어간 깊이 {tip - 23.5:.1f}")
```

```
점  50개  반지름  0.00
점  60개  반지름 38.66
점 100개  반지름 39.54
점 200개  반지름 39.84
기울기  통로 안으로 들어간 깊이 1.9
GVF  통로 안으로 들어간 깊이 38.0
```

원판은 반지름이 40이다. 점이 50개이면 곡선이 사라졌고 점이 많을수록 40에 가까워졌다. 깊이 38화소인 통로에서는 GVF만 바닥에 닿았다. `resample`을 빼면 통로로 들어가는 부분에서 점 사이가 벌어지고, GVF를 써도 5화소만 들어간 뒤 멈춘다.

## 모델을 만들 때

물체의 윤곽을 꼭짓점으로 예측하는 모델이 있다. PolarMask는 중심에서 윤곽까지의 거리를 여러 방향으로 예측한다 (Xie 외, 2020). 이렇게 나온 윤곽을 식 (3)으로 매끄럽게 하면 정확해지는지 확인했다.

영상의 힘이 없는 식 (3)의 한 단계는 $$a = \alpha/\gamma$$일 때 주파수마다 $$1/(1 + a c_k)$$를 곱한다. 꼭짓점마다 오차가 독립이면 분산은 이 값의 제곱을 평균한 만큼 줄어든다.

$$ \frac{1}{n}\sum_k \frac{1}{(1 + a c_k)^2} \approx \frac{1 + 2a}{(1 + 4a)^{3/2}} $$

$$a = 1$$이면 0.27이고 표준편차는 0.52배다. Graph cut 글에서 쓴 COCO 물체 2,096개로 거리 64개를 예측하는 작은 망을 학습하고, 다른 영상의 766개에서 IoU를 쟀다. 비교를 위해 정답 거리에 같은 크기의 독립인 잡음을 더한 윤곽도 같은 방법으로 매끄럽게 했다.

| $$a$$ | 망의 윤곽 | 정답 + 독립 잡음 |
|---|---|---|
| 0 | 0.658 | 0.645 |
| 1 | 0.656 | 0.723 |
| 4 | 0.650 | 0.738 |
| 16 | 0.633 | 0.710 |

독립인 잡음에서는 IoU가 0.09 올랐지만 망의 윤곽은 어떤 $$a$$에서도 오르지 않았다. 망의 오차는 이웃한 꼭짓점과의 상관계수가 0.88이라서 여러 꼭짓점이 한꺼번에 같은 방향으로 틀린다. 이런 오차는 평균을 내도 줄지 않는다.

{% include plot.html src="active-contour/corr" w=736 h=270 mw=350 mh=300 alt="꼭짓점 번호의 차이에 따른 거리 오차의 상관계수" text="시험 물체 766개에서 망이 낸 거리 오차의 상관계수. 꼭짓점 16개는 90도 차이다." %}

윤곽을 고치려면 곡선만 보고 매끄럽게 하는 것으로는 부족하고 새 위치에서 영상을 다시 읽어야 한다. Deep Snake는 꼭짓점 위치의 특징을 읽어 원형으로 합성곱하고, 꼭짓점을 옮긴 다음 이 일을 되풀이한다 (Peng 외, 2020). 영상의 힘을 읽고 곡선을 옮기는 active contour의 반복과 같은 구조다.

## 정리

- 매끄럽게 하는 힘은 $$\alpha$$와 점 간격의 제곱에 비례한다. 점의 수를 바꾸면 계수도 바꿔야 한다.
- 멈춘 곡선은 식 (5)만큼 안쪽에 있고, 식 (6)을 넘으면 경계를 지나친다.
- 밝기 기울기의 힘은 $$3\sigma$$ 안에서만 닿는다. 시작 위치가 그 안에 있으면 이 힘만으로 충분했다.
- GVF는 폭의 두세 배 깊이까지 들어가지만, 배경에 윤곽선이 많으면 그쪽으로도 끌려간다.
- 풍선 힘은 가장 흐린 경계보다 약해야 한다. 실제 사진에서는 그 값이 매우 작다.

## 참고 문헌

- M. Kass, A. Witkin, D. Terzopoulos, "Snakes: Active Contour Models", International Journal of Computer Vision, vol. 1, pp. 321-331, 1988.
- L. D. Cohen, "On Active Contour Models and Balloons", CVGIP: Image Understanding, vol. 53, no. 2, pp. 211-218, 1991.
- C. Xu, J. L. Prince, "Snakes, Shapes, and Gradient Vector Flow", IEEE Transactions on Image Processing, vol. 7, no. 3, pp. 359-369, 1998.
- E. Xie et al., "PolarMask: Single Shot Instance Segmentation with Polar Representation", CVPR 2020.
- S. Peng, W. Jiang, H. Pi, X. Li, H. Bao, X. Zhou, "Deep Snake for Real-Time Instance Segmentation", CVPR 2020.
