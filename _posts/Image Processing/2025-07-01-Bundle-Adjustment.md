---
layout: post
title: "[영상처리] Bundle Adjustment"
date: 2025-07-01 23:39:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Camera Geometry
  - Bundle Adjustment
  - Schur Complement
  - Structure from Motion
excerpt: "카메라의 자세와 점의 좌표를 함께 구하는 bundle adjustment에서 점을 소거하는 식을 유도한다. 재투영 오차가 작아도 평평한 땅이 볼록하게 복원되는 조건을 식으로 구하고 실험으로 확인한다."
math: true
---

## 소개

[삼각측량](/영상처리/2025/05/29/Triangulation/)은 카메라의 자세를 알 때 점의 좌표를 구하고, [PnP](/영상처리/2025/06/21/PnP/)는 점의 좌표를 알 때 카메라의 자세를 구한다. 여러 영상만 주어지면 둘 다 모른다. Bundle adjustment는 모든 카메라의 자세와 모든 점의 좌표를 미지수로 두고 재투영 오차의 제곱합을 최소로 하는 방법이다. Structure from motion과 SLAM은 마지막 단계에서 이 계산으로 결과를 다듬는다.

{% include plot.html src="bundle/hook" w=736 h=420 mw=350 mh=460 alt="높이 50m에서 땅을 촬영하는 카메라 배치와 복원한 땅의 높이. 아래만 본 카메라 11대로 렌즈 왜곡을 무시하고 복원하면 가운데가 1.1m 올라오고, 기울인 카메라 4대를 더하고 왜곡도 구하면 평평하다" text="첫 그래프는 높이 50m에서 15m 간격으로 땅을 촬영한 카메라의 배치다. 둘째 그래프는 그 영상으로 복원한 땅의 높이다. 실제 땅은 평평하다. 점선은 뒤에서 유도하는 식이다." %}

그림은 평평한 땅을 촬영한 관측을 만들고 bundle adjustment로 복원한 결과다. 렌즈의 작은 왜곡을 모른 채 아래만 본 영상 11장으로 계산하면 땅의 가운데가 1.1m 올라온다. 이때 재투영 오차는 왜곡이 없는 경우와 같은 0.33화소라서, 오차만 보면 결과가 틀렸다는 것을 알 수 없다.

이 글에서 확인하는 내용은 네 가지다.

1. 점을 먼저 소거하면 연립방정식의 크기가 카메라 수로만 정해진다. 카메라 24대와 점 400개에서 미지수는 1,344개에서 144개로, 곱셈은 약 400분의 1로 줄어든다.
2. 카메라와 점을 번갈아 풀면 매우 느리다. 한 번에 줄어드는 비율은 행렬의 고유값으로 정해지고, 실험에서는 오차를 10분의 1로 줄이는 데 약 1,270번이 필요하다.
3. 왜곡 계수를 $$k$$만큼 잘못 알고 높이 $$H$$에서 아래만 보며 길이 $$L$$을 촬영하면, 평평한 땅의 가운데가 $$\vert k\vert L^2/(4H)$$만큼 올라오거나 내려간다.
4. 대응점마다 잡음의 크기가 다르면 가중치가 결과를 크게 바꾼다. 20%의 대응점에 잡음이 10배일 때 같은 가중치를 쓰면 카메라 위치의 오차가 4.5배로 커진다.

## 정규 방정식의 구조

카메라 $$i$$의 자세를 $$(\mathbf{R}_i, \mathbf{t}_i)$$, 점 $$j$$의 좌표를 $$\mathbf{X}_j$$, 관측한 위치를 $$\mathbf{u}_{ij}$$라고 쓴다. 투영을 $$\pi$$로 나타내면 최소로 할 값은 다음과 같다.

$$
E = \sum_{(i,j)} \left\Vert \mathbf{u}_{ij} - \pi(\mathbf{R}_i\mathbf{X}_j + \mathbf{t}_i)\right\Vert^2
$$

합은 점 $$j$$가 카메라 $$i$$에 보이는 경우에 대해서만 구한다. 카메라가 $$m$$대이고 점이 $$n$$개이면 미지수는 $$6m+3n$$개다.

회전을 $$\exp([\omega]_\times)\mathbf{R}_i$$로 조금 바꾸고([회전의 표현](/영상처리/2025/05/12/Rotation-Representation/) 참고) 이동을 $$\mathbf{t}_i + \tau$$로 바꾼다. 카메라 좌표 $$\mathbf{Y} = \mathbf{R}_i\mathbf{X}_j + \mathbf{t}_i$$의 미분은 다음과 같다.

$$
\begin{gathered}
\frac{\partial \mathbf{Y}}{\partial \omega} = -[\mathbf{R}_i\mathbf{X}_j]_\times \\[4pt]
\frac{\partial \mathbf{Y}}{\partial \tau} = \mathbf{I}, \qquad
\frac{\partial \mathbf{Y}}{\partial \mathbf{X}_j} = \mathbf{R}_i
\end{gathered}
$$

투영의 미분 $$\mathbf{D} = \partial\pi/\partial\mathbf{Y}$$를 곱하면 관측 하나의 Jacobian이 나온다.

$$
\mathbf{A}_{ij} = \mathbf{D}\left[-[\mathbf{R}_i\mathbf{X}_j]_\times \;\; \mathbf{I}\right], \qquad
\mathbf{B}_{ij} = \mathbf{D}\mathbf{R}_i
$$

$$\mathbf{A}_{ij}$$는 카메라에 대한 $$2\times6$$ 행렬이고 $$\mathbf{B}_{ij}$$는 점에 대한 $$2\times3$$ 행렬이다. 지금의 재투영 오차를 $$\mathbf{e}_{ij}$$, 카메라의 변화량을 $$\delta$$, 점의 변화량을 $$\varepsilon$$이라고 쓰면 Gauss-Newton의 정규 방정식은 다음 모양이 된다.

$$
\begin{bmatrix} \mathbf{U} & \mathbf{W} \\ \mathbf{W}^\top & \mathbf{V} \end{bmatrix}
\begin{bmatrix} \delta \\ \varepsilon \end{bmatrix}
=
\begin{bmatrix} \mathbf{a} \\ \mathbf{b} \end{bmatrix}
$$

각 블록은 관측에 대한 합이다.

$$
\begin{gathered}
\mathbf{U}_{ii} = \sum_j \mathbf{A}_{ij}^\top\mathbf{A}_{ij}, \qquad
\mathbf{V}_{jj} = \sum_i \mathbf{B}_{ij}^\top\mathbf{B}_{ij} \\[4pt]
\mathbf{W}_{ij} = \mathbf{A}_{ij}^\top\mathbf{B}_{ij} \\[4pt]
\mathbf{a}_i = \sum_j \mathbf{A}_{ij}^\top\mathbf{e}_{ij}, \qquad
\mathbf{b}_j = \sum_i \mathbf{B}_{ij}^\top\mathbf{e}_{ij}
\end{gathered}
$$

관측 하나에는 카메라 하나와 점 하나만 들어 있다. 그래서 서로 다른 두 카메라를 잇는 블록과 서로 다른 두 점을 잇는 블록은 항상 0이다. $$\mathbf{U}$$는 $$6\times6$$ 블록만, $$\mathbf{V}$$는 $$3\times3$$ 블록만 대각선에 남는다.

## 점을 소거한다

둘째 줄을 $$\varepsilon$$에 대해 푼다.

$$
\varepsilon = \mathbf{V}^{-1}(\mathbf{b} - \mathbf{W}^\top\delta)
$$

$$\mathbf{V}^{-1}$$은 $$3\times3$$ 행렬 $$n$$개의 역행렬이므로 점마다 따로 구할 수 있다. 이 식을 첫째 줄에 넣으면 카메라만 남는다.

$$
\begin{gathered}
\mathbf{S}\,\delta = \mathbf{a} - \mathbf{W}\mathbf{V}^{-1}\mathbf{b} \\[4pt]
\mathbf{S} = \mathbf{U} - \mathbf{W}\mathbf{V}^{-1}\mathbf{W}^\top
\end{gathered}
$$

$$\mathbf{S}$$를 Schur complement라고 부르고, 크기는 점의 수와 관계없이 $$6m\times6m$$이다. 카메라 $$i$$와 $$l$$을 잇는 블록은 두 카메라에 함께 보이는 점에 대한 합이다.

$$
\mathbf{S}_{il} = -\sum_j \mathbf{W}_{ij}\mathbf{V}_{jj}^{-1}\mathbf{W}_{lj}^\top \qquad (i \ne l)
$$

함께 보이는 점이 없는 두 카메라의 블록은 0이다. 차례로 이동하며 촬영하면 $$\mathbf{S}$$는 대각선 근처에만 값이 있는 행렬이 된다.

{% include plot.html src="bundle/blocks" w=736 h=340 mw=350 mh=215 alt="카메라 8대와 점 36개인 정규 방정식에서 0이 아닌 자리. 전체는 156×156이고 점을 소거한 행렬은 48×48이다" text="카메라 8대가 이동하면서 점 36개를 세 번씩 본 경우에 0이 아닌 자리를 색으로 나타냈다. 점을 소거하면 크기가 156에서 48로 줄고, 함께 보는 점이 있는 카메라 사이에만 값이 남는다." %}

계산량은 다음과 같이 비교한다. 크기가 $$s$$인 대칭 행렬을 Cholesky 분해로 푸는 데는 곱셈이 약 $$s^3/3$$번 필요하다. $$\mathbf{S}$$를 만들 때는 점 하나를 함께 보는 카메라 쌍마다 $$6\times3$$ 행렬과 $$3\times6$$ 행렬을 곱하므로 108번이 든다. 점 $$j$$를 보는 카메라의 수를 $$p_j$$라고 쓰면 모두 $$108\sum_j p_j^2$$번이다. 아래 실험의 카메라 24대, 점 400개, 관측 1,791개를 넣으면 전체 행렬은 8.1억 번, 점을 소거하는 방법은 만드는 데 100만 번과 푸는 데 100만 번이다. 카메라 1,000대와 점 10만 개라면 전체 행렬을 배정밀도로 저장하는 데만 749GB가 필요하지만 $$\mathbf{S}$$는 288MB다.

## 카메라와 점을 번갈아 풀 때의 속도

더 간단한 방법도 있다. 카메라를 고정하고 점을 구한 다음, 점을 고정하고 카메라를 구하는 일을 반복한다. 각 단계는 앞에서 다룬 삼각측량과 PnP라서 큰 행렬이 필요 없다.

최솟값 근처에서 이 방법의 속도를 식으로 구한다. 카메라가 최적값에서 $$\delta$$만큼 벗어나 있으면 점의 최적값은 $$\varepsilon = -\mathbf{V}^{-1}\mathbf{W}^\top\delta$$이고, 이 점에 맞춘 카메라는 $$\delta' = -\mathbf{U}^{-1}\mathbf{W}\varepsilon$$이다. 두 식을 합치면 한 번 반복할 때의 변화가 나온다.

$$
\delta' = \mathbf{U}^{-1}\mathbf{W}\mathbf{V}^{-1}\mathbf{W}^\top\delta
$$

$$\mathbf{W}\mathbf{V}^{-1}\mathbf{W}^\top$$과 $$\mathbf{U} - \mathbf{W}\mathbf{V}^{-1}\mathbf{W}^\top$$이 모두 음의 고유값을 갖지 않으므로 이 행렬의 고유값은 0과 1 사이에 있다. 고유값이 1에 가까운 방향은 카메라와 점이 함께 움직여야 줄어드는 방향이다. 점을 고정해 두면 카메라도 거의 움직이지 못한다.

실험에는 사진을 붙인 방의 3차원 모형을 썼다. 카메라 24대로 점 400개를 보고, 점마다 이웃한 3~6대의 관측만 남겼다. 관측에는 표준편차 0.5화소의 잡음을 더했고, 처음 값은 회전을 축마다 1도, 카메라 위치를 5cm, 점을 8cm의 표준편차로 흔들어 만들었다.

{% include plot.html src="bundle/resid" w=736 h=290 mw=350 mh=540 alt="방을 그린 영상에 관측한 점과 재투영한 위치를 선으로 이은 그림. 처음에는 선이 길고 두 번 반복한 뒤에는 보이지 않는다" text="카메라 한 대의 영상에 관측한 위치를 점으로, 재투영한 위치까지의 차이를 선으로 그렸다. 전체 관측의 재투영 오차는 처음에 29.9화소, 두 번 반복한 뒤에 0.559화소다." %}

카메라와 점을 함께 풀면 재투영 오차가 29.9, 1.18, 0.559화소로 줄어 두 번 만에 끝난다. 잡음만 남았을 때의 기댓값은 관측 수 $$N$$과 미지수의 수로 계산할 수 있다. 관측 하나가 좌표 두 개를 주므로 전체 값은 $$2N$$개이고, 아래에서 설명할 7개를 뺀 미지수가 그만큼의 잡음을 흡수한다.

$$
\begin{gathered}
\sigma\sqrt{2\left(1 - \frac{6m+3n-7}{2N}\right)} \\[4pt]
= 0.5\sqrt{2\left(1-\frac{1337}{3582}\right)} = 0.560
\end{gathered}
$$

번갈아 풀면 10번에 1.20화소, 100번에 0.608화소, 1,000번에 0.5590화소가 된다.

{% include plot.html src="bundle/conv" w=736 h=290 mw=350 mh=320 alt="최솟값보다 큰 만큼의 오차를 계산 횟수에 대해 그린 그래프. 함께 풀면 다섯 번 안에 0.00001화소 아래로 내려가고 번갈아 풀면 천 번이 넘게 걸린다. 번갈아 푼 곡선의 끝은 고유값으로 예측한 점선과 겹친다" text="재투영 오차의 제곱에서 최솟값을 뺀 뒤 제곱근을 구한 값이다. 번갈아 풀 때는 점마다, 카메라마다 LM을 따로 적용해 오차가 늘지 않게 했다." %}

이 문제에서 고유값을 큰 것부터 쓰면 1이 7개이고 다음이 0.99819다. 1인 7개는 오차를 바꾸지 않는 방향이므로 속도는 0.99819가 정한다. 오차의 제곱은 한 번에 $$0.99819^2 = 0.99639$$배가 되어야 하고, 2,300번째부터 200번 동안 측정한 값도 0.99639였다. 남은 차이를 10분의 1로 줄이는 데 $$\ln 10/(1-0.99819) \approx 1270$$번이 필요하다.

## 정해지지 않는 7개의 값

전체 장면을 회전하거나, 이동하거나, 모든 길이를 같은 비율로 늘리면 카메라와 점이 함께 바뀌어 투영한 위치는 그대로다. 회전 3개, 이동 3개, 축척 1개로 모두 7개의 값은 영상만으로 정할 수 없다. 위 실험에서 $$\mathbf{S}$$의 고유값을 구하면 가장 작은 7개는 $$10^{-7}$$보다 작고 여덟째는 897이다.

그래서 $$\mathbf{S}$$를 그대로 풀 수는 없다. 첫 카메라의 자세와 두 카메라 사이의 거리를 고정하거나, LM처럼 대각선에 작은 값을 더해 가장 적게 움직이는 해를 구한다. 정답과 비교할 때는 회전, 이동, 축척을 맞춘 다음에 차이를 재야 한다. 위 실험에서 이렇게 맞춘 카메라 위치의 오차는 4.5mm였다.

## 재투영 오차가 작아도 틀린 결과

렌즈에 방사 왜곡이 조금 남아 있는데 없다고 두고 계산하는 경우를 다룬다. 초점거리로 나눈 반지름을 $$r$$이라고 쓰면 실제 위치는 $$f\,r(1 + kr^2)$$이다([카메라 보정](/영상처리/2025/04/04/Camera-Calibration/) 참고).

높이 $$H$$에서 평평한 땅을 수직으로 내려다보면 카메라 바로 아래에서 $$d$$만큼 떨어진 점은 $$r = d/H$$에 있다. 관측한 위치는 다음과 같다.

$$
x = f\,\frac{d}{H}\left(1 + k\,\frac{d^2}{H^2}\right)
$$

이번에는 왜곡이 없는 카메라가 휘어진 면을 내려다본다고 한다. 곡률이 $$\kappa$$이고 가운데가 볼록하면, 바로 아래에서 $$d$$만큼 떨어진 점은 $$\kappa d^2/2$$만큼 더 멀리 있다.

$$
x = \frac{f\,d}{H + \kappa d^2/2} \approx f\,\frac{d}{H}\left(1 - \frac{\kappa H}{2}\,\frac{d^2}{H^2}\right)
$$

두 식은 다음 조건에서 같아진다.

$$
\kappa = -\frac{2k}{H}
$$

곡률이 일정한 면은 어디에서 내려다보아도 모양이 같고, 카메라의 자세도 미지수라서 면에 수직인 방향으로 함께 기울 수 있다. 그래서 카메라가 이동해도 모든 영상에서 이 조건이 한꺼번에 성립한다. 영상을 몇 장 더하더라도 아래만 보고 촬영하면, 왜곡이 있는 렌즈로 본 평평한 땅과 왜곡이 없는 렌즈로 본 휘어진 땅을 구별할 수 없다. 길이가 $$L$$인 구간에서 가운데와 양 끝의 높이 차이는 다음과 같다.

$$
h = \frac{\kappa L^2}{8} = -\frac{k L^2}{4H}
$$

$$H = 50$$m, $$L = 150$$m, $$k = -0.01$$이면 1.125m다. 길이의 제곱에 비례하므로 촬영 구간이 길수록 심해진다. 보정이 잘 되어 $$k$$의 오차가 0.001만 남아도 1km를 촬영하면 5m가 된다. 이때 $$f = 1000$$화소인 영상에서 $$r = 0.5$$인 점이 움직이는 거리는 0.125화소뿐이다.

James와 Robson(2014)은 무인기 영상으로 만든 지형에서 이 현상을 다뤘다. 나란한 방향으로 촬영하고 왜곡 보정이 정확하지 않을 때 생기며, 크기가 방사 왜곡에 비례한다고 설명한다. 해결 방법으로는 비스듬히 촬영한 영상을 더하라고 권한다.

비스듬한 영상에서는 왜곡의 중심인 영상의 중심과 카메라 바로 아래의 점이 서로 다르다. 왜곡이 만드는 변화와 휘어진 면이 만드는 변화의 모양이 달라져서 $$k$$를 구할 수 있다. 왜곡 계수도 미지수에 넣고 Schur complement로 $$k$$의 분산을 계산하면, 관측 잡음이 0.3화소일 때 표준편차가 다음과 같다.

| 기울인 카메라 | $$k$$의 표준편차 | 가운데 높이의 표준편차 |
|---|---:|---:|
| 없음 | 5.1 | 정할 수 없음 |
| 5도, 4대 | 0.0011 | 13cm |
| 10도, 4대 | 0.00057 | 6.4cm |
| 20도, 4대 | 0.00028 | 3.2cm |
| 30도, 4대 | 0.00018 | 2.0cm |

아래만 본 영상이라도 땅에 표준편차 3m의 높낮이가 있으면 $$k$$의 표준편차가 0.0019가 되어 어느 정도 구할 수 있다. 다만 5도만 기울인 영상 4장을 더하는 것보다 부정확하다.

실제로 풀어 본 결과도 같다. 정답은 $$k = -0.01$$이고 높이는 0이다.

| 카메라 | 구한 $$k$$ | 재투영 오차 | 가운데 높이 |
|---|---:|---:|---:|
| 11대, 왜곡 무시 | 0 고정 | 0.323 | 1.14m |
| 11대, 왜곡도 구함 | −0.0058 | 0.323 | 0.49m |
| 15대, 왜곡 무시 | 0 고정 | 0.411 | 0.85m |
| 15대, 왜곡도 구함 | −0.0099 | 0.359 | 0.02m |

잡음만 있을 때 기대되는 재투영 오차는 11대에서 0.328화소, 15대에서 0.359화소다. 아래만 본 11대에서는 왜곡을 무시해도 오차가 기댓값과 같아서 문제가 드러나지 않는다. 왜곡 계수를 미지수로 넣어도 답이 정해지지 않아서, 0에서 출발한 계산이 정답의 절반을 조금 넘은 −0.0058에서 멈췄다. 기울인 4대를 더하면 왜곡을 무시했을 때의 오차가 0.411화소로 커져 문제가 드러나고, 왜곡 계수를 함께 구하면 높이의 오차가 2cm로 줄어든다.

## 코드

아래 코드는 점을 소거하는 bundle adjustment를 구현하고, 위의 배치에서 왜곡 계수를 바꾸어 가운데 높이를 식과 비교한다.

```python
import numpy as np

H, L, f, sigma = 50.0, 150.0, 1000.0, 0.3


def skew(w):
    return np.cross(w[:, None], -np.eye(3))


def rotation(w):
    """회전 벡터를 행렬로 바꾼다"""
    a = np.linalg.norm(w, axis=1)[:, None, None] + 1e-12
    A = skew(w)
    return (np.eye(3) + np.sin(a) / a * A
            + (1 - np.cos(a)) / a ** 2 * A @ A)


def project(R, t, X, i, j, k=0.0):
    """점 j를 카메라 i에 투영한다. k는 방사 왜곡 계수"""
    Y = np.einsum('nab,nb->na', R[i], X[j]) + t[i]
    q = Y[:, :2] / Y[:, 2:]
    return f * q * (1 + k * (q ** 2).sum(1, keepdims=True)), Y


def step(R, t, X, i, j, uv, damp=1e-6):
    """점을 소거한 식으로 카메라를 고친 뒤 점을 고친다"""
    m, n = len(R), len(X)
    p, Y = project(R, t, X, i, j)
    D = np.zeros((len(i), 2, 3))
    D[:, 0, 0] = D[:, 1, 1] = f / Y[:, 2]
    D[:, :, 2] = -p / Y[:, 2:]
    A = np.concatenate([-D @ skew(Y - t[i]), D], 2)
    B, r = D @ R[i], uv - p

    U, V = np.zeros((m, 6, 6)), np.zeros((n, 3, 3))
    W, a, b = np.zeros((m, n, 6, 3)), np.zeros((m, 6)), np.zeros((n, 3))
    np.add.at(U, i, np.einsum('nxa,nxb->nab', A, A))
    np.add.at(V, j, np.einsum('nxa,nxb->nab', B, B))
    np.add.at(a, i, np.einsum('nxa,nx->na', A, r))
    np.add.at(b, j, np.einsum('nxa,nx->na', B, r))
    W[i, j] = np.einsum('nxa,nxb->nab', A, B)
    U += damp * U * np.eye(6)
    Vi = np.linalg.inv(V + damp * V * np.eye(3))

    WV = np.einsum('mnab,nbc->mnac', W, Vi)
    S = -np.einsum('mnac,knbc->makb', WV, W)
    S[np.arange(m), :, np.arange(m)] += U
    g = a - np.einsum('mnac,nc->ma', WV, b)
    dc = np.linalg.solve(S.reshape(6 * m, -1), g.ravel()).reshape(m, 6)
    dx = np.einsum('nab,nb->na', Vi, b - np.einsum('mnab,ma->nb', W, dc))
    return rotation(dc[:, :3]) @ R, t + dc[:, 3:], X + dx


def survey(k, rng):
    """평평한 땅을 높이 50m에서 15m 간격으로 내려다본 관측"""
    X = np.c_[rng.uniform(-35, L + 35, 600), rng.uniform(-28, 28, 600),
              np.zeros(600)]
    C = np.array([[x, 0, H] for x in np.arange(0, L + 1, 15)])
    R = np.tile(np.diag([1.0, -1.0, -1.0]), (len(C), 1, 1))
    t = -np.einsum('nab,nb->na', R, C)
    see = np.abs(project(R, t, X, *np.indices((len(C), 600))
                         .reshape(2, -1))[0]) < (700, 500)
    see = see.all(1).reshape(len(C), 600)
    X, see = X[see.sum(0) > 1], see[:, see.sum(0) > 1]
    i, j = np.nonzero(see)
    uv = project(R, t, X, i, j, k)[0]
    return R, t, X, i, j, uv + sigma * rng.standard_normal(uv.shape)


for k in (0.0, -0.01, -0.02, 0.02):
    R, t, X, i, j, uv = survey(k, np.random.default_rng(0))
    rms = []
    for _ in range(4):
        e = uv - project(R, t, X, i, j)[0]
        rms.append('%.3f' % np.sqrt((e ** 2).sum(1).mean()))
        R, t, X = step(R, t, X, i, j, uv)
    on = (X[:, 0] > 0) & (X[:, 0] < L)
    bend = np.polyfit(X[on, 0], X[on, 2], 2)[0]
    print('k = %5.2f, 재투영 오차' % k, ' '.join(rms))
    print('  가운데 높이 %.2fm, 식 %.2fm'
          % (-bend * L ** 2 / 4, 0.0 - k * L ** 2 / (4 * H)))
print('미지수 %d개, 점을 소거하면 %d개'
      % (6 * len(R) + 3 * len(X), 6 * len(R)))
```

```
k =  0.00, 재투영 오차 0.425 0.326 0.326 0.326
  가운데 높이 0.01m, 식 0.00m
k = -0.01, 재투영 오차 1.926 0.616 0.326 0.326
  가운데 높이 1.14m, 식 1.12m
k = -0.02, 재투영 오차 3.782 2.116 0.327 0.327
  가운데 높이 2.29m, 식 2.25m
k =  0.02, 재투영 오차 3.784 2.125 0.327 0.327
  가운데 높이 -2.24m, 식 -2.25m
미지수 1479개, 점을 소거하면 66개
```

네 경우 모두 세 번 만에 재투영 오차가 0.33화소로 줄었다. 왜곡이 있는 경우와 없는 경우의 오차가 같지만 복원한 높이는 0.01m에서 2.29m까지 다르고, 식과 2% 안에서 맞는다. 왜곡 계수가 양수이면 가운데가 내려간다.

## 모델을 만들 때

신경망 안에 bundle adjustment를 층으로 넣기도 한다. DROID-SLAM(Teed와 Deng, 2021)은 화소마다 대응점과 신뢰도를 예측하고, 카메라 자세와 화소마다의 inverse depth를 bundle adjustment로 구한 뒤 이 계산을 거쳐 학습한다. 점의 좌표 3개 대신 깊이 하나만 미지수로 두므로 $$\mathbf{V}$$는 대각 행렬이고 역행렬은 역수를 구하는 것으로 끝난다. 화소가 수천 개라도 풀어야 할 연립방정식의 크기는 카메라 수로만 정해진다.

앞에서 본 7개의 정해지지 않는 값도 다뤄야 한다. 이 논문은 학습할 때 첫 두 카메라의 자세를 정답으로 고정한다. 첫 카메라를 고정하면 회전과 이동이, 둘째 카메라를 고정하면 축척이 정해진다.

신뢰도를 예측하는 이유는 가중치 실험으로 확인할 수 있다. 같은 방 장면에서 대응점의 20%에 잡음을 10배인 5화소로 주고, 가중치만 바꾸어 12번씩 풀었다.

| 가중치 | 카메라 위치 오차 |
|---|---:|
| 모두 같음 | 21.2mm |
| Huber | 8.6mm |
| $$1/\sigma^2$$ | 5.9mm |
| 모든 잡음이 0.5화소일 때 | 4.7mm |

모두 같은 가중치를 쓰면 분산은 잡음 분산의 평균에 비례한다. 오차는 $$\sqrt{0.8 + 0.2\times100} = 4.6$$배로 예상되고 실험에서는 4.5배였다. 대응점마다 정확한 $$1/\sigma^2$$을 쓰면 나쁜 대응점이 있어도 오차가 1.2배에 그친다. Huber 함수는 잡음의 크기를 모르고도 절반 넘게 줄이지만 정확한 가중치에는 미치지 못한다. 대응점의 위치만 예측하는 모델보다 위치의 분산까지 예측하는 모델이 자세 추정에 유리한 이유다.

## 정리

- 관측 하나에 카메라 하나와 점 하나만 들어 있어서, 점을 먼저 소거하면 $$6m\times6m$$ 연립방정식만 풀면 된다.
- 카메라와 점을 번갈아 풀면 반복마다 $$\mathbf{U}^{-1}\mathbf{W}\mathbf{V}^{-1}\mathbf{W}^\top$$의 고유값만큼만 오차가 줄어든다. 실험에서 이 값은 0.998이었다.
- 회전, 이동, 축척의 7개 값은 영상만으로 정해지지 않으므로 고정하거나 damping을 더한다.
- 아래만 보고 촬영하면 왜곡 계수의 오차 $$k$$가 $$kL^2/(4H)$$의 휘어짐으로 바뀌고 재투영 오차에는 드러나지 않는다. 비스듬한 영상을 더해야 한다.
- 재투영 오차가 작다는 것은 관측을 잘 설명한다는 뜻이고, 복원이 정확하다는 뜻은 아니다. 촬영 배치로 각 값의 분산을 계산해 함께 확인해야 한다.

## 참고 문헌

- B. Triggs, P. F. McLauchlan, R. I. Hartley, A. W. Fitzgibbon, "Bundle Adjustment: A Modern Synthesis", Vision Algorithms: Theory and Practice, LNCS 1883, pp. 298-372, 2000.
- M. R. James, S. Robson, "Mitigating Systematic Error in Topographic Models Derived from UAV and Ground-Based Image Networks", Earth Surface Processes and Landforms, 39(10), 1413-1420, 2014.
- Z. Teed, J. Deng, "DROID-SLAM: Deep Visual SLAM for Monocular, Stereo, and RGB-D Cameras", NeurIPS, 2021.
