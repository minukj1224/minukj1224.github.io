---
layout: post
title: "[영상처리] Photometric Stereo"
date: 2026-11-15 13:47:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Camera Geometry
  - Photometric Stereo
  - Surface Normal
  - Inspection
excerpt: "카메라를 고정하고 조명만 바꾸어 촬영하면 표면의 기울기를 구할 수 있다. 인쇄 무늬는 분리되고 눌린 자국과 긁힘만 남는다. 조명의 각도에 따른 오차를 유도하고, 가까운 조명이 만드는 휘어짐과 보정 방법을 확인했다. 결함 검출 모델의 입력으로 원본과 기울기를 비교했다."
math: true
---

인쇄된 표면에 얕게 눌린 자국이 있으면 사진 한 장으로는 찾기 어렵다. 밝기의 변화가 무늬 때문인지 모양 때문인지 구별할 수 없기 때문이다. 카메라와 물체를 고정하고 조명의 방향만 바꾸어 여러 장을 촬영하면 둘을 나눌 수 있다. 이 방법을 photometric stereo라고 한다.

{% include plot.html src="photometric-stereo/hook" w=736 h=270 mw=350 mh=142 alt="조명 하나로 촬영한 영상과 네 장에서 구한 기울기, 높이" text="고양이 사진이 인쇄된 표면에 눌린 자국 다섯 개와 긁힘 하나를 넣은 모의 영상이다. 자국의 깊이는 0.8~1.4화소다. 높이는 완만한 변화를 뺀 것이다." %}

조명 하나로 촬영한 영상에서는 긁힘만 희미하게 보인다. 네 장으로 구한 높이에서는 자국이 모두 보인다. 이 글에서 구한 내용은 다음과 같다.

1. 마주 보는 두 조명의 밝기 차이를 합으로 나누면 기울기가 되고, 표면의 색은 약분되어 없어진다.
2. 평평한 표면에서는 조명을 낮게 기울일수록 기울기가 정확해진다. 여러 방향을 고르게 재려면 54.7도가 좋다.
3. 기울기를 적분한 높이에서 작은 결함은 정확하지만 전체 모양은 믿기 어렵다. 기울기가 1도 치우치면 480화소 폭에서 높이가 2.4화소 틀린다.
4. 가까운 조명은 평면을 휘어 보이게 한다. 평평한 시편을 촬영한 영상으로 나누면 없어진다.

## 밝기에서 법선 구하기

모든 방향으로 고르게 반사하는 표면의 밝기는 법선 $$\mathbf n$$과 조명 방향 $$\mathbf l_k$$의 내적에 비례한다. 비례 상수 $$\rho$$를 albedo라고 하며 표면의 색에 해당한다.

$$ I_k = \rho\,\mathbf n\cdot\mathbf l_k, \quad k=1,\dots,m \tag{1} $$

조명 방향을 행으로 놓은 행렬을 $$L$$이라고 하고 $$\mathbf g = \rho\,\mathbf n$$으로 두면 선형식이 된다. 조명이 세 개 이상이면 최소제곱으로 푼다 (Woodham, 1980).

$$ \begin{gathered} \mathbf g = (L^{T}L)^{-1}L^{T}\mathbf I \\[4pt] \rho = \Vert\mathbf g\Vert, \quad \mathbf n = \mathbf g/\rho \end{gathered} \tag{2} $$

높이를 $$z(x,y)$$라고 하면 법선은 $$(-p,-q,1)$$과 나란하다. $$p$$와 $$q$$는 가로와 세로의 기울기다.

수직에서 $$\phi$$만큼 기울인 조명 네 개를 90도 간격으로 놓으면 식이 간단해진다. 가로로 마주 보는 두 조명의 밝기 $$I_{+}, I_{-}$$는 $$\cos\phi\mp p\sin\phi$$에 같은 값을 곱한 것이다. 차이를 합으로 나누면 $$\rho$$가 없어진다.

$$ p = \frac{I_{-}-I_{+}}{I_{-}+I_{+}}\cot\phi \tag{3} $$

## 조명의 각도와 오차

밝기에 표준편차 $$\sigma$$인 잡음이 있으면 $$\mathbf g$$의 공분산은 $$\sigma^2(L^{T}L)^{-1}$$이다. 조명 $$m$$개를 같은 각도 $$\phi$$로 둘레에 고르게 놓으면 $$L^{T}L$$은 대각 행렬이 된다.

$$ L^{T}L = m\begin{bmatrix} \frac12\sin^2\phi & & \\ & \frac12\sin^2\phi & \\ & & \cos^2\phi \end{bmatrix} $$

평평한 표면에서 법선의 방향을 바꾸는 것은 앞의 두 성분이다. 두 분산을 더하면 각도의 오차가 나온다.

$$ \sigma_{\mathbf n} = \frac{2\,\sigma}{\rho\sqrt m\,\sin\phi} \tag{4} $$

{% include plot.html src="photometric-stereo/light" w=736 h=290 mw=350 mh=310 alt="조명의 각도와 개수에 따른 법선의 오차" text="albedo가 1이고 잡음의 표준편차가 0.01인 평평한 표면. 선은 식 (4), 점은 모의 실험이다." %}

조명을 낮게 기울일수록 정확하다. 어두운 곳은 $$\rho$$가 작아 오차가 크다. 첫 그림의 기울기에서 모니터처럼 어두운 부분이 거친 이유다.

표면이 여러 방향을 향하면 세 성분을 모두 고려해야 한다. 분산의 합은 $$\frac1m\left(4/\sin^2\phi+1/\cos^2\phi\right)$$에 비례하고, 미분하면 $$\tan^2\phi=2$$에서 가장 작다. 54.7도다. 조명이 세 개이면 서로 직각이 되는 배치이고, Drbohlav와 Chantler(2005)가 구한 최적의 배치와 같다. 다만 조명이 낮으면 그림자가 많이 생긴다. 조명의 반대쪽으로 $$90^\circ-\phi$$보다 많이 기울어진 면에는 빛이 닿지 않는다.

## 그림자와 반사광

그림자가 생기면 밝기가 0이 되고, 광택이 있으면 특정한 방향에서 밝기가 갑자기 커진다. 둘 다 식 (1)에 맞지 않으므로 해당하는 관측을 빼야 한다. 조명을 8개로 늘리고 세 개씩 골라 식 (2)를 푼 다음, 잔차가 작은 다섯 개의 합이 가장 작은 답을 골랐다. 마지막에는 그 다섯 개로 다시 풀었다. 밝기가 0에 가까운 관측은 쓰지 않았다.

{% include plot.html src="photometric-stereo/ball" w=736 h=270 mw=350 mh=142 alt="광택이 있는 구에서 최소제곱의 오차와 관측을 걸러 낸 뒤의 오차" text="광택이 있는 구를 조명 8개로 촬영한 모의 영상. 색이 진할수록 법선의 오차가 크다. 평균은 4.4도와 0.9도다." %}

광택이 없어도 그림자 때문에 최소제곱의 오차는 1.4도이고, 걸러 내면 0.7도가 된다. 조명이 네 개이면 이 방법을 쓸 수 없다. 미지수가 세 개라서 어느 하나를 빼도 나머지 세 개에 정확히 맞고, 틀린 관측이 어느 것인지 알 수 없다. 광택이 있는 표면에는 조명을 더 많이 쓴다. 거울처럼 반사하는 금속은 식 (1)을 따르지 않으므로 다른 방법이 필요하다.

## 기울기에서 높이 구하기

측정한 $$p, q$$에는 잡음이 있어서 어느 높이의 기울기와도 정확히 같지 않다. 차이의 제곱을 가장 작게 하는 높이를 구한다.

$$ \iint \left(z_x-p\right)^2+\left(z_y-q\right)^2dx\,dy $$

이 식을 최소로 하는 $$z$$는 $$\nabla^2z = p_x+q_y$$를 만족한다. [Poisson blending](/영상처리/2024/07/07/Poisson-Blending/)에서 푼 것과 같은 식이다. 푸리에 변환하면 나눗셈으로 풀린다 (Frankot와 Chellappa, 1988).

$$ Z = \frac{-j\,(uP+vQ)}{u^2+v^2} \tag{5} $$

영상의 양쪽 끝은 이어지지 않으므로 푸리에 변환 대신 DCT를 쓰는 것이 좋다. 기울기의 잡음이 화소마다 독립이고 표준편차가 $$\sigma_p$$이면 높이의 분산은 식 (5)에서 구한다.

$$ \begin{aligned} \mathrm{Var}(z) &\approx \frac{\sigma_p^2}{4\pi^2}\iint\frac{du\,dv}{u^2+v^2} \\[4pt] &= \frac{\sigma_p^2}{2\pi}\int_{2\pi/n}^{\pi}\frac{d\omega}{\omega} = \frac{\sigma_p^2}{2\pi}\ln\frac n2 \end{aligned} \tag{6} $$

여기서 $$n$$은 영상의 폭이다. 로그라서 영상이 커져도 거의 늘지 않는다. $$n=480$$이면 $$0.93\,\sigma_p$$화소다. 반면에 기울기 전체가 $$e$$만큼 치우치면 높이의 오차는 $$e\,n/\sqrt{12}$$로 폭에 비례한다. 1도이면 2.4화소다. 조명 방향을 조금만 잘못 알아도 전체 모양이 기울거나 휜다. 식 (5)의 분모 때문에 낮은 주파수의 오차가 크게 늘어나는 것이다. 결함을 찾을 때는 높이에서 완만한 성분을 빼고 쓴다.

## 가까운 조명

식 (1)은 조명이 아주 멀다고 가정한다. 실제로는 화소마다 조명까지의 거리와 방향이 다르다. 중심에서 $$D$$만큼 떨어진 점 조명 $$\mathbf s$$가 평평한 표면의 위치 $$\mathbf x$$를 비추면, 조명의 높이는 같으므로 밝기는 거리의 세제곱에 반비례한다.

$$ I \propto \frac{1}{\Vert\mathbf s-\mathbf x\Vert^3} \approx \frac{1}{D^3}\left(1+\frac{3\,\mathbf s\cdot\mathbf x}{D^2}\right) $$

이 값을 식 (3)에 넣으면 평면인데도 기울기가 생긴다.

$$ \hat p = -\frac{3\cos\phi}{D}\,x \tag{7} $$

$$D$$가 시야 폭의 2배이고 $$\phi=50^\circ$$이면 시야의 끝에서 기울기가 0.46만큼 틀린다. 모의 영상에서 재도 0.46이었다. 눌린 자국의 기울기는 가장 가파른 곳도 0.05쯤이므로 이대로는 쓸 수 없다.

색이 고른 평평한 시편을 같은 조명으로 한 번씩 촬영하고 나누면 거리의 영향이 약분된다. 모의 영상에서 기울기의 오차가 0.26에서 0.017로 줄었다. 조명이 아주 멀어서 잡음만 있을 때의 0.015와 거의 같다. 조명마다 다른 밝기도 함께 보정된다.

## 코드

```python
import cv2
import numpy as np


def lights(m, slant):
    """둘레에 고르게 놓은 조명 m개의 방향."""
    a = 2 * np.pi * np.arange(m) / m
    s = np.radians(slant)
    return np.stack([np.sin(s) * np.cos(a), np.sin(s) * np.sin(a),
                     np.full(m, np.cos(s))], 1)


def solve(I, L):
    """식 (2)로 기울기와 albedo를 구한다."""
    G = I @ np.linalg.pinv(L).T
    return (-G[..., 0] / G[..., 2], -G[..., 1] / G[..., 2],
            np.linalg.norm(G, axis=-1))


def integrate(p, q):
    """기울기에 가장 가까운 높이를 구한다."""
    h, w = p.shape
    f = np.zeros((h, w))
    a, b = (p[:, 1:] + p[:, :-1]) / 2, (q[1:] + q[:-1]) / 2
    f[:, :-1] += a
    f[:, 1:] -= a
    f[:-1] += b
    f[1:] -= b
    u, v = np.meshgrid(np.arange(w), np.arange(h))
    D = 4 - 2 * np.cos(np.pi * u / w) - 2 * np.cos(np.pi * v / h)
    D[0, 0] = 1
    F = -cv2.dct(f) / D
    F[0, 0] = 0
    return cv2.idct(F)


n = 480
y, x = np.mgrid[:n, :n].astype(float)
Z = np.zeros((n, n))
for cx, cy, d, s in ((120, 130, 1.2, 14), (350, 110, 1.0, 11),
                     (250, 330, 1.4, 18), (400, 360, 0.8, 9)):
    Z -= d * np.exp(-((x - cx)**2 + (y - cy)**2) / (2 * s**2))
p, q = np.gradient(Z, axis=1), np.gradient(Z, axis=0)
N = np.stack([-p, -q, np.ones_like(Z)], -1)
N /= np.linalg.norm(N, axis=-1, keepdims=True)

g = cv2.imread('cat.webp', 0)
g = cv2.resize(g, (n, n), interpolation=cv2.INTER_AREA)
albedo = 0.15 + 0.8 * g / 255
L = lights(4, 50)
rng = np.random.default_rng(1)
I = albedo[..., None] * np.maximum(N @ L.T, 0)
I += rng.normal(0, 0.01, I.shape)

P, Q, A = solve(I, L)
sigma = 0.01 / np.sqrt(2) / np.sin(np.radians(50)) / albedo
print('albedo의 오차 %.4f' % (A - albedo).std())
print('기울기의 오차 %.4f, 식 %.4f' % (
    (P - p).std(), np.sqrt(np.mean(sigma**2))))
H = integrate(P, Q)
print('높이의 오차 %.4f화소' % (H - Z).std())
H = integrate(P + np.radians(1), Q)
print('기울기가 1도 치우치면 %.2f화소' % (H - Z).std())
```

```
albedo의 오차 0.0078
기울기의 오차 0.0299, 식 0.0299
높이의 오차 0.0297화소
기울기가 1도 치우치면 2.43화소
```

기울기와 높이의 오차는 유도한 값과 비슷하고, 일정하게 치우친 기울기의 영향이 훨씬 크다.

## 모델을 만들 때

눌린 자국을 찾는 작은 합성곱 신경망을 학습해서 입력을 비교했다. COCO 사진을 인쇄 무늬로 쓴 모의 표면 900장으로 학습하고 200장으로 평가했다. 자국은 전체 화소의 2.4%다.

조명 하나로 촬영한 영상만 넣은 모델은 화소 단위의 AP가 0.05였다. 자국을 거의 찾지 못한 것이다. 네 장을 넣으면 0.98을 넘는다. 아래 표는 평가할 때 조명 하나를 어둡게 바꾸어 다시 잰 AP다.

| 입력 | 그대로 | 10% 어둡게 | 20% 어둡게 |
|---|---|---|---|
| 네 장 | 0.985 | 0.967 | 0.868 |
| 기울기와 albedo | 0.988 | 0.976 | 0.929 |

네 장을 그대로 넣어도 기울기를 계산해서 넣은 것과 거의 같았다. 학습 영상을 40장으로 줄여도 0.973과 0.978이었다. 이 실험에서 결과를 정한 것은 입력의 형식이 아니라 조명을 바꾸어 촬영했는지였다. 결함이 사진에서 보이지 않으면 모델을 키우기 전에 촬영 방법부터 바꾸는 것이 낫다.

조명이 어두워지면 두 모델 모두 나빠진다. 이 변화는 평평한 시편을 다시 촬영해서 나누면 없어지므로 모델을 다시 학습할 필요가 없다. 기울기와 albedo는 합쳐서 세 채널이라 컬러 영상으로 미리 학습한 모델에 그대로 넣을 수 있다. 모의 표면에는 그림자와 광택을 넣지 않았으므로 실제 표면에서는 AP가 이보다 낮을 것이다.

## 정리

- 마주 보는 조명의 차이를 합으로 나누면 표면의 색과 관계없는 기울기가 나온다.
- 평평한 표면을 검사할 때는 조명을 낮게 놓는다. 광택이 있으면 조명의 수를 늘리고 맞지 않는 관측을 뺀다.
- 높이는 작은 결함을 찾는 데 쓰고, 전체 모양을 재는 데는 다른 방법을 함께 쓴다.
- 촬영 장치를 설치하면 평평한 시편부터 촬영해 둔다.

## 참고 문헌

- R. J. Woodham, "Photometric Method for Determining Surface Orientation from Multiple Images", Optical Engineering, vol. 19, no. 1, pp. 139-144, 1980.
- R. T. Frankot, R. Chellappa, "A Method for Enforcing Integrability in Shape from Shading Algorithms", IEEE Transactions on Pattern Analysis and Machine Intelligence, vol. 10, no. 4, pp. 439-451, 1988.
- O. Drbohlav, M. J. Chantler, "On Optimal Light Configurations in Photometric Stereo", ICCV, pp. 1707-1712, 2005.
