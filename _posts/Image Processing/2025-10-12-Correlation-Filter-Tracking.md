---
layout: post
title: "[영상처리] Correlation Filter 추적"
date: 2025-10-12 14:32:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Motion Analysis
  - Correlation Filter
  - Object Tracking
  - Ridge Regression
excerpt: "첫 화면에서 고른 물체를 다음 화면에서 찾는 correlation filter를 ridge 회귀로 유도한다. 정규화 값과 탐색 범위, 응답을 믿을 수 있는 기준을 식으로 구하고, 고양이가 나무 뒤로 지나가는 영상에서 필터를 언제 갱신해야 하는지 확인한다."
math: true
---

## 소개

물체 검출기가 없어도 첫 화면에서 물체의 위치를 알려 주면 그 모양을 배워서 다음 화면에서 찾을 수 있다. [Template matching](/영상처리/2023/08/20/Template-Matching/)은 첫 화면의 조각을 그대로 비교한다. Correlation filter는 물체의 위치에서만 높은 값이 나오도록 필터를 학습하고, 새 화면이 들어올 때마다 조금씩 갱신한다. 학습과 탐색을 모두 FFT로 계산해서 연산이 적다.

{% include plot.html src="cftrack/hook" w=736 h=440 mw=350 mh=238 alt="고양이가 나무 뒤로 지나가는 영상을 추적한 결과. 항상 갱신한 추적기의 상자는 고양이가 지나간 뒤에도 나무에 남아 있고, PSR을 확인한 추적기의 상자는 나무를 지나 고양이를 다시 찾는다" text="고양이가 오른쪽에서 왼쪽으로 걸어가는 합성 영상이다. 주황색은 추적한 위치와 지나온 길이다. 필터를 항상 갱신하면 나무를 물체로 배운다." %}

확인한 내용은 다음과 같다.

1. 조각 하나를 모든 방향으로 이동한 것을 학습 데이터로 쓰면 ridge 회귀의 답이 주파수마다 나눗셈 하나로 나온다.
2. 정규화 값의 최적은 화소 수와 잡음의 분산을 곱한 값이다. 여러 화면을 평균하면 정규화가 없어도 같은 효과가 난다.
3. 한 화면에서 찾을 수 있는 이동 거리는 창 크기의 0.44배 정도다.
4. 학습률이 크면 가려졌을 때 가린 물체를 배운다. 이때 필터의 응답은 다시 선명해지므로 응답만 보고는 실패를 알 수 없다.

## 이동한 조각을 모두 학습하기

물체가 가운데에 있는 $$n$$화소 조각을 $$x$$, 필터를 $$w$$라고 쓴다. 필터를 $$d$$만큼 옮겨서 곱한 합을 응답이라고 한다. 이동은 조각의 끝에서 반대쪽으로 이어진다고 본다.

$$
f(d) = \sum_u w(u)\,x(u+d)
$$

응답이 물체의 위치에서 1이고 멀어질수록 작아지도록, 목표를 폭이 $$\tau$$인 Gaussian $$y(d) = e^{-\Vert d\Vert^2/(2\tau^2)}$$으로 놓는다. 가능한 $$n$$가지 이동을 모두 학습 데이터로 쓰면 ridge 회귀가 된다.

$$
\min_w\ \sum_d \left(f(d) - y(d)\right)^2 + \lambda\sum_u w(u)^2
$$

이대로 풀면 128×128 조각에서 미지수가 16,384개인 연립방정식이 된다. 그런데 $$f$$는 원형 상관이므로 DFT를 하면 $$\hat f_k = \hat w_k^*\,\hat x_k$$로 바뀐다. Parseval 정리로 두 항을 주파수의 합으로 쓰면 주파수마다 미지수 하나인 식으로 나뉜다.

$$
\begin{gathered}
\min\ \sum_k \left\vert\hat w_k^*\hat x_k - \hat y_k\right\vert^2 + \lambda\left\vert\hat w_k\right\vert^2 \\[4pt]
\hat w_k^* = \frac{\hat y_k\,\hat x_k^*}{\vert\hat x_k\vert^2 + \lambda}
\end{gathered}
$$

FFT 몇 번으로 답이 나온다. $$\hat x^*/(\vert\hat x\vert^2+\lambda)$$는 [Wiener filter](/영상처리/2023/09/22/Wiener-Filter/)와 같은 형태다. 조각 $$x$$의 상관을 한 점으로 모은 다음 폭이 $$\tau$$인 Gaussian으로 만드는 필터라고 볼 수 있다. Bolme 외(2010)의 MOSSE가 이 식을 추적에 썼다.

채널이 여러 개이면 주파수마다 $$\hat x_{k,c}$$를 모은 벡터가 나온다. 조각 하나로 학습할 때는 행렬 항등식 $$(\mathbf{X}^H\mathbf{X}+\lambda\mathbf{I})^{-1}\mathbf{X}^H = \mathbf{X}^H(\mathbf{X}\mathbf{X}^H+\lambda)^{-1}$$로 분모가 모든 채널의 합 하나로 정리된다.

$$
\hat w_{k,c}^* = \frac{\hat y_k\,\hat x_{k,c}^*}{\sum_j\vert\hat x_{k,j}\vert^2+\lambda}
$$

여러 화면의 $$\hat w$$를 평균할 때는 채널 사이의 상관을 무시한 근사가 된다. Henriques 외(2015)의 KCF는 이것을 kernel 회귀로 넓혀 $$\sum_j\vert\hat x_{k,j}\vert^2$$ 자리에 kernel 상관의 DFT를 넣었다.

{% include plot.html src="cftrack/resp" w=736 h=212 mw=350 mh=372 alt="창을 곱한 고양이 조각, 무늬처럼 보이는 필터, 고양이가 보일 때 한 점만 밝은 응답, 가려졌을 때 뚜렷한 점이 없는 응답" text="128×128 조각으로 한 번 학습한 필터와 다른 화면에서 구한 응답. 고양이가 보이는 화면에서는 움직인 위치에 점 하나가 나온다." %}

필터는 고양이처럼 보이지 않는다. 자연 영상은 높은 주파수의 전력이 작은데 그 전력으로 나누므로 높은 주파수가 강조된다. 대신 응답은 넓게 퍼지지 않고 한 점에 모인다.

## 정규화 값

$$\lambda$$는 다음 화면의 잡음을 생각하면 정해진다. 다음 화면의 조각이 $$x+e$$이고 $$e$$는 화소마다 분산이 $$\sigma^2$$인 잡음이라고 한다. 응답의 오차를 기대값으로 쓰면 잡음은 $$n$$개의 이동마다 $$\sigma^2\Vert w\Vert^2$$씩 더해진다.

$$
\begin{aligned}
&E\sum_d\left(f(d)-y(d)\right)^2 \\[4pt]
&\quad = \sum_d\left(f_0(d)-y(d)\right)^2 + n\sigma^2\Vert w\Vert^2
\end{aligned}
$$

$$f_0$$은 잡음이 없을 때의 응답이다. 오른쪽은 $$\lambda=n\sigma^2$$인 ridge 회귀의 식과 같다. 고양이 얼굴 64×64 조각을 평균 0, 표준편차 1로 맞춘 다음 잡음을 더해 확인했다.

{% include plot.html src="cftrack/lam" w=736 h=270 mw=350 mh=310 alt="정규화 값에 따른 응답의 오차. 잡음이 0.2일 때와 0.05일 때 모두 화소 수와 잡음 분산의 곱에서 가장 작고, 점으로 나타낸 실측이 식과 겹친다" text="응답의 오차를 목표의 제곱합으로 나눈 값. 선은 위의 식, 점은 잡음을 40번 바꾸어 잰 평균이다. 점선은 λ = nσ²이다." %}

실제 추적에서는 첫 화면에도 잡음이 있다. MOSSE는 분자와 분모를 따로 평균하며 갱신한다. 학습률을 $$\eta$$라고 쓴다.

$$
\begin{gathered}
A \leftarrow (1-\eta)A + \eta\,\hat y\,\hat x^* \\[4pt]
B \leftarrow (1-\eta)B + \eta\,\vert\hat x\vert^2 \\[4pt]
\hat w^* = \frac{A}{B+\lambda}
\end{gathered}
$$

여러 화면을 평균하면 $$A$$의 잡음은 사라지고 $$B$$에는 잡음의 전력 $$n\sigma^2$$이 남는다. $$\lambda$$가 없어도 분모가 이미 최적값이 된다. $$\sigma=0.2$$에서 한 화면만 학습하면 오차가 $$\lambda=0$$에서 3.0, $$\lambda=n\sigma^2$$에서 0.26이었다. 16개 화면을 평균하면 0.16과 0.17로, 정규화가 없는 쪽이 오히려 조금 작다. 정규화 값은 첫 몇 화면에서 중요하다.

위치의 정밀도도 같은 방법으로 구할 수 있다. 응답이 꼭대기 근처에서 $$f_0(0)-\frac12\kappa d^2$$이면, 잡음이 만든 기울기만큼 꼭대기가 옮겨 간다.

$$
\sigma_d = \frac{\sigma\,\Vert\partial w\Vert}{\kappa}
$$

$$\partial w$$는 필터를 가로 방향으로 미분한 것이다. $$\sigma=0.2$$, $$\tau=2$$에서 식은 0.061화소이고 600번 재면 0.061화소였다. 목표의 폭 $$\tau$$를 6으로 넓히면 위치 오차가 0.058에서 0.107화소로 커진다. MOSSE 논문은 2를 쓴다.

## 한 화면에서 움직일 수 있는 거리

원형으로 이동한 조각은 끝이 반대쪽과 이어져서 실제 영상에 없는 경계가 생긴다. 이것을 줄이려고 조각에 Hann 창 $$h(u)=\sin^2(\pi u/M)$$을 가로와 세로로 곱한다. $$M$$은 창의 한 변이다. 대신 물체가 창 가운데에서 $$d$$만큼 벗어나면 학습할 때와 다른 가중치가 곱해진다. 물체가 창 전체에 있는 무늬라고 보면 응답은 두 창이 겹치는 비율만큼 줄어든다. $$\xi=d/M$$이라고 쓰고 적분하면 다음과 같다.

$$
\begin{aligned}
r(\xi) &= \frac{\sum_u h(u)\,h(u+d)}{\sum_u h(u)^2} \\[4pt]
&= (1-\xi)\,\frac{2+\cos 2\pi\xi}{3} + \frac{\sin 2\pi\xi}{2\pi}
\end{aligned}
$$

{% include plot.html src="cftrack/shift" w=736 h=270 mw=350 mh=310 alt="물체가 움직인 거리에 따른 응답의 비율. 무늬 조각의 실측은 식과 거의 겹치고 64화소에서 0.19까지 줄며, 고양이는 더 빨리 줄어 64화소에서 0.07이다" text="창의 한 변이 128화소일 때 다음 화면에서 물체가 움직인 거리와 응답의 비율. 움직이지 않았을 때를 1로 놓았다." %}

고양이는 창의 가운데에만 있어서 가장자리로 가면 무늬보다 빨리 약해진다. 무늬 조각에서는 56화소까지 위치를 모두 맞혔고 60화소부터 틀리기 시작했다. 잡음을 더한 고양이도 56화소까지 오차가 1화소 아래였고 64화소에서 엉뚱한 곳을 골랐다. 두 경우 모두 $$0.44M$$ 정도가 한계다.

KCF 논문은 창을 물체의 2.5배로 잡는다. $$0.44\times2.5=1.1$$이므로 한 화면에 물체 크기만큼 움직이는 것까지 찾을 수 있다는 계산이다. 화면 사이의 움직임이 이보다 크면 창을 넓히거나, 이전 속도로 예측한 위치에 창을 놓아야 한다.

## 응답을 믿을 수 있는지

물체가 없어도 응답에는 항상 최댓값이 있다. MOSSE 논문은 최댓값이 주변보다 얼마나 높은지를 peak to sidelobe ratio(PSR)로 잰다.

$$
\mathrm{PSR} = \frac{f_{\max}-\mu_s}{\sigma_s}
$$

$$\mu_s$$와 $$\sigma_s$$는 최댓값 주변 11×11화소를 뺀 나머지 응답의 평균과 표준편차다. 논문은 잘 추적할 때 20~60이고, 7 근처로 떨어지면 물체가 가려졌거나 놓친 것이라고 설명한다.

물체가 없을 때 PSR이 얼마인지 계산해 보았다. 필터가 스펙트럼을 고르게 만든다고 보면 응답은 자기상관이 $$e^{-d^2/(4\tau^2)}$$인 Gaussian 무작위 영상에 가깝다. 이런 영상에서 높이 $$t$$를 넘는 봉우리 수의 기대값은 다음 식으로 알려져 있다(Worsley, 1996).

$$
N(t) = \frac{n}{2\tau^2}\,\frac{t\,e^{-t^2/2}}{(2\pi)^{3/2}}
$$

최댓값이 $$t$$를 넘을 확률은 $$1-e^{-N(t)}$$이므로 $$N(t)=\ln 2$$인 $$t$$가 중앙값이다. $$n=128^2$$, $$\tau=2$$에서 3.61이고, 무작위 영상 400장에서 잰 값은 3.55였다. 7을 넘을 확률은 $$10^{-7}$$보다 작다.

실제 영상의 응답은 꼬리가 더 길다. 고양이로 학습한 필터를 고양이가 없는 곳 400군데에 적용하면 PSR의 중앙값이 4.7이고 가장 큰 1%는 7.7을 넘었다. 7은 여유가 큰 기준이 아니다. gradient의 네 방향을 채널로 쓴 필터에서는 고양이가 가려졌을 때의 값이 6.8이었다.

## 가려졌을 때의 갱신

고양이가 나무 뒤로 지나가는 180장의 영상을 만들었다. 크기는 480×276이고 고양이의 키는 59화소, 창은 128화소다. 72번째부터 99번째 화면까지 고양이의 절반 이상이 가려진다. 전체 밝기는 ±10% 변한다. 특징은 양과 음의 가로, 세로 gradient 네 채널을 썼다.

필터를 $$\eta$$로 갱신하면 $$m$$개 화면이 지났을 때 새로 본 것의 비율이 $$1-(1-\eta)^m$$이 된다. MOSSE의 0.125에서는 5개 화면이면 절반 가까이가 가린 물체로 바뀐다. 0.02에서는 28개 화면이 지나도 43%다.

{% include plot.html src="cftrack/psr" w=736 h=270 mw=350 mh=340 alt="화면 번호에 따른 PSR. 학습률이 0.125이면 가려진 동안에도 27 아래로 내려가지 않고 다시 500까지 올라가며, 0.02이면 8까지 내려갔다가 다시 올라간다. 처음 화면만 학습한 필터는 7 근처로 떨어져 그대로 머문다" text="PSR을 확인하지 않고 항상 갱신했을 때의 값. 색을 칠한 구간에서 고양이가 절반 넘게 가려졌다. 세 추적기 모두 가려진 뒤에는 나무에 멈춰 있다." %}

학습률이 0.125이면 PSR이 27 아래로 내려가지 않았다. 필터가 나무를 빠르게 배워서 나무에 대한 응답이 선명해졌기 때문이다. 추적은 실패했는데 점수는 고양이를 따라갈 때보다 높다. 학습률이 0.02일 때도 가장 낮은 값이 8.3이어서 기준 7로는 가려진 것을 알 수 없다. 처음 화면만 학습한 필터의 PSR은 102에서 6.8로 떨어져 분명히 구별된다.

그래서 PSR이 직전까지 평균의 0.3배보다 작으면 갱신을 멈추도록 바꾸었다. 속도와 경로를 바꾼 영상 8개에서 마지막 15개 화면의 오차가 5화소보다 작으면 다시 찾은 것으로 세었다. 오른쪽 열은 고양이가 영상이 끝날 때까지 30% 커지는 경우다.

| 갱신 방법 | 크기 고정 | 30% 커짐 |
|---|---|---|
| 0.125, 항상 갱신 | 0 / 8 | 2 / 8 |
| 0.02, 항상 갱신 | 4 / 8 | 4 / 8 |
| 0.02, PSR 확인, 제자리 탐색 | 0 / 8 | 1 / 8 |
| 0.02, PSR 확인, 등속 예측 | 8 / 8 | 8 / 8 |
| 처음 화면만, 등속 예측 | 8 / 8 | 7 / 8 |

갱신만 멈추고 같은 자리에서 기다리면 16개 중에 하나에서만 다시 찾았다. 절반 넘게 가려진 동안에만 고양이가 51~81화소를 움직이는데, 앞에서 구한 한계 $$0.44M=56$$화소와 비슷하거나 더 멀다. 가려지기 전의 속도로 창을 계속 옮겨야 한다. 속도를 추정하는 방법은 [Kalman filter](/영상처리/2025/09/07/Kalman-Filter/) 글에서 다루었다.

크기가 바뀌는 물체도 문제가 된다. 이 필터는 위치만 찾으므로 물체가 10% 커지면 PSR이 580에서 42로, 20%이면 19로 떨어진다. 천천히 커질 때는 갱신으로 따라갈 수 있지만 상자의 크기를 알려면 여러 배율로 늘린 조각에 필터를 각각 적용해야 한다.

OpenCV 4.10의 추적기도 같은 영상에서 시험했다. `TrackerMOSSE`와 `TrackerKCF`는 73번째와 77번째 화면부터 실패를 보고하고 끝까지 다시 찾지 못했다. `TrackerCSRT`는 실패를 한 번도 보고하지 않고 나무를 따라가서 마지막 오차가 220화소였다. 반환값이 `True`라고 해서 물체를 보고 있다는 뜻은 아니다.

## 코드

먼저 16×16 조각의 모든 이동을 행으로 놓은 ridge 회귀를 직접 풀어 FFT로 구한 답과 비교한다. 다음으로 고양이 얼굴이 벽 뒤로 지나가는 영상에서 세 가지 갱신 방법을 비교한다.

```python
import cv2
import numpy as np

fft, ifft = np.fft.fft2, lambda a: np.fft.ifft2(a).real
M, SIG, LAM = 96, 2.0, 1e-2
u = np.arange(M)
hann = np.outer(np.sin(np.pi * (u + 0.5) / M) ** 2,
                np.sin(np.pi * (u + 0.5) / M) ** 2)


def label(m, s):
    d = np.minimum(np.arange(m), m - np.arange(m)) ** 2
    return np.exp(-(d[:, None] + d[None]) / (2 * s * s))


# 1) 모든 이동을 넣은 ridge 회귀와 FFT로 구한 답
rng = np.random.default_rng(0)
x, y = rng.standard_normal((16, 16)), label(16, 1.0)
A = np.stack([np.roll(x, (-i, -j), (0, 1)).ravel()
              for i in range(16) for j in range(16)])
w1 = np.linalg.solve(A.T @ A + 0.5 * np.eye(256), A.T @ y.ravel())
X = fft(x)
w2 = ifft(np.conj(fft(y) * X.conj() / (np.abs(X) ** 2 + 0.5)))
print('ridge와 FFT의 답이 같은가:', np.abs(w1 - w2.ravel()).max() < 1e-12)


# 2) 추적기
class Tracker:
    def __init__(self, img, pos, eta):
        self.pos, self.v = np.array(pos, float), np.zeros(2)
        self.eta, self.ref, self.Y = eta, None, fft(label(M, SIG))
        self.A, self.B = self.train(img)

    def patch(self, img, pos):
        p = cv2.getRectSubPix(img, (M, M), tuple(map(float, pos)))
        p = (p - p.mean()) / (p.std() + 1e-6)
        return fft(p * hann)

    def train(self, img):
        X = self.patch(img, self.pos)
        return self.Y * X.conj(), np.abs(X) ** 2

    def step(self, img, ratio):
        q = self.pos + self.v                      # 등속으로 예측한 위치
        R = ifft(self.A / (self.B + LAM * M * M) * self.patch(img, q))
        R = np.fft.fftshift(R)
        i, j = np.unravel_index(R.argmax(), R.shape)
        side = np.ones_like(R, bool)
        side[max(i - 5, 0):i + 6, max(j - 5, 0):j + 6] = False
        psr = (R[i, j] - R[side].mean()) / R[side].std()
        if self.ref and psr < ratio * self.ref:    # 믿을 수 없는 응답
            self.pos = q
            return psr
        new = q + (j - M // 2, i - M // 2)
        self.v = 0.8 * self.v + 0.2 * (new - self.pos)
        self.pos = new
        self.ref = 0.9 * self.ref + 0.1 * psr if self.ref else psr
        A, B = self.train(img)
        self.A += self.eta * (A - self.A)
        self.B += self.eta * (B - self.B)
        return psr


cat = cv2.imread('cat.webp', cv2.IMREAD_GRAYSCALE)
face = cv2.resize(cat[60:480, 330:750], (56, 56),
                  interpolation=cv2.INTER_AREA)
tex = 40 * cv2.GaussianBlur(rng.standard_normal((200, 520)), (0, 0), 2.0)
back = 120 + 4 * tex
wall = 90 + 5 * np.roll(tex, 170, 1)[:, :80]


def scene(t):
    img, px = back.copy(), 60 + 3 * t
    img[72:128, px - 28:px + 28] = face
    img[:, 220:300] = wall                         # 고양이를 가리는 벽
    img = img + 4 * rng.standard_normal(img.shape)
    return np.clip(img, 0, 255).astype(np.float32), (px - 0.5, 99.5)


for eta, ratio in ((0.125, 0), (0.02, 0), (0.02, 0.3)):
    img, pos = scene(0)
    tr, psr = Tracker(img, pos, eta), []
    for t in range(1, 125):
        img, pos = scene(t)
        psr.append(tr.step(img, ratio))
    print('학습률 %.3f, 기준 %.1f: PSR %.0f, 가려지면 %.0f, 오차 %.1f'
          % (eta, ratio, np.median(psr[:40]), np.median(psr[62:72]),
             np.hypot(*(tr.pos - pos))))
```

```
ridge와 FFT의 답이 같은가: True
학습률 0.125, 기준 0.0: PSR 67, 가려지면 49, 오차 198.4
학습률 0.020, 기준 0.0: PSR 55, 가려지면 9, 오차 189.7
학습률 0.020, 기준 0.3: PSR 56, 가려지면 4, 오차 0.2
```

직접 푼 답과 FFT의 답은 $$10^{-12}$$ 안에서 같다. 학습률이 0.125이면 가려진 동안에도 PSR이 49이고 추적기는 벽에 남는다. 0.02에서는 PSR이 9까지 떨어지지만 갱신을 멈추지 않으면 결과는 같다. PSR의 비를 확인하고 등속으로 예측한 추적기만 벽을 지난 고양이를 다시 찾았다.

## 모델을 만들 때

SiamFC(Bertinetto 외, 2016)는 첫 화면의 물체와 현재 화면을 같은 CNN에 넣고 두 특징의 상관을 응답으로 쓴다. 필터를 풀지 않고 물체의 특징을 그대로 필터로 쓰는 구성이며, 추적하는 동안 갱신하지 않는다. CFNet(Valmadre 외, 2017)은 앞의 닫힌 식을 미분 가능한 층으로 넣어 특징과 함께 학습했다. 논문은 이 층이 아주 작은 네트워크에서 효과가 있고, 충분히 깊은 네트워크에서는 결과가 좋아지지 않았다고 보고한다.

Hann 창이 가운데를 선호하는 것처럼 CNN도 위치에 대한 치우침을 배울 수 있다. SiamRPN++(Li 외, 2019)는 padding이 있는 ResNet-50을 쓰면서 물체를 항상 가운데에 놓고 학습하면 외형과 관계없이 가운데의 점수만 높아진다고 설명한다. 이때 VOT2018의 EAO는 0.14였고, 물체를 ±64화소 범위에서 옮기며 학습해 이 문제를 줄였다. 추적이 아니더라도 물체가 늘 가운데에 있는 데이터로 학습한 모델에서는 같은 문제를 확인할 필요가 있다.

갱신하는 모델의 점수를 그 모델의 신뢰도로 쓰는 것도 주의해야 한다. 앞의 실험에서 학습률이 큰 필터는 나무를 따라가면서도 점수가 높았다. 추적 중에 모델을 갱신한다면 처음 화면으로 만든 필터나 특징을 따로 남겨 두고, 그것과 비교한 점수로 실패를 판단하는 것이 안전하다고 본다.

## 정리

- 원형으로 이동한 조각을 모두 학습하는 ridge 회귀는 주파수마다 나눗셈 하나로 풀린다.
- 정규화 값은 $$n\sigma^2$$이 최적이고, 여러 화면을 평균한 분모에는 이 값이 저절로 들어간다.
- Hann 창을 쓰면 한 화면에서 찾을 수 있는 거리는 창의 0.44배 정도다. 창이 물체의 2.5배이면 물체 크기와 비슷하다.
- 물체가 없어도 PSR은 4~7까지 나온다. 학습률이 크면 가린 물체를 배워서 PSR이 떨어지지 않는다.
- 가려졌을 때는 갱신을 멈추고, 이전 속도로 예측한 위치에서 다시 찾아야 한다.

## 참고 문헌

- D. S. Bolme, J. R. Beveridge, B. A. Draper, Y. M. Lui, "Visual Object Tracking Using Adaptive Correlation Filters," CVPR, 2544–2550, 2010.
- J. F. Henriques, R. Caseiro, P. Martins, J. Batista, "High-Speed Tracking with Kernelized Correlation Filters," IEEE Transactions on Pattern Analysis and Machine Intelligence, 37(3), 583–596, 2015.
- K. J. Worsley, "The Geometry of Random Images," CHANCE, 9(1), 1996.
- L. Bertinetto, J. Valmadre, J. F. Henriques, A. Vedaldi, P. H. S. Torr, "Fully-Convolutional Siamese Networks for Object Tracking," ECCV Workshops, 2016.
- J. Valmadre, L. Bertinetto, J. F. Henriques, A. Vedaldi, P. H. S. Torr, "End-to-End Representation Learning for Correlation Filter Based Tracking," CVPR, 2017.
- B. Li, W. Wu, Q. Wang, F. Zhang, J. Xing, J. Yan, "SiamRPN++: Evolution of Siamese Visual Tracking with Very Deep Networks," CVPR, 2019.
