---
layout: post
title: "[영상처리] Kalman Filter와 물체 추적"
date: 2025-09-07 09:32:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Motion Analysis
  - Kalman Filter
  - Object Tracking
  - State Estimation
excerpt: "등속도 모델에서 Kalman filter의 이득이 수렴하는 값을 식으로 구하고, 가속도를 잘못 가정했을 때와 물체가 가려졌을 때 오차가 얼마나 커지는지 계산한다. 나무 뒤로 지나가는 고양이를 추적해 식을 확인하고, 검출 오차가 화면마다 무관하지 않으면 필터가 듣지 않는 경우도 다룬다."
math: true
---

## 소개

물체 검출기를 화면마다 따로 쓰면 위치가 조금씩 흔들린다. 물체가 가려지면 위치를 알 수 없고, 가끔은 전혀 다른 곳을 고른다. Kalman filter는 앞 화면까지의 추정으로 현재 위치를 예측하고, 예측과 검출을 각각의 오차에 맞는 비율로 합친다. 오차가 얼마나 되는지도 함께 계산하므로 검출값을 믿을지 버릴지도 정할 수 있다.

{% include plot.html src="kalman/hook" w=736 h=440 mw=350 mh=460 alt="눈밭에서 나무 뒤로 지나가는 고양이를 추적한 결과. 고양이가 나무에 가려진 동안 검출은 나무의 한 점으로 옮겨 가고, Kalman filter의 예측은 고양이가 지나간 길을 따라가면서 범위를 나타내는 원이 점점 커진다" text="고양이 사진을 잘라 나무 사진 위에서 움직인 합성 영상 127장을 추적했다. 고양이는 일곱 시점을 겹쳐 그렸다. 가려진 33개 화면에서 검출기는 모두 나무의 같은 점을 골랐다. 원은 가려진 동안 예측한 위치의 2σ 범위다." %}

확인하는 내용은 다음과 같다.

1. 등속도 모델을 계속 쓰면 이득이 일정한 값으로 수렴한다. 그 값은 가속도와 검출 오차의 비 하나로 정해지고 식으로 쓸 수 있다.
2. 가속도를 실제보다 10배 작게 가정하면 오차가 2.9배가 되고, 10배 크게 가정하면 1.4배가 된다.
3. 가려진 동안 커지는 오차도 식으로 나온다. 먼 검출을 버리는 기준이 여기서 정해진다.
4. 검출 오차가 이어진 화면에서 비슷하게 나오면 필터를 써도 줄지 않는다. 출력 간격이 넓은 검출기에서 물체가 천천히 움직일 때 이런 일이 생긴다.

## 두 추정을 합치기

위치 하나만 생각한다. 예측한 위치가 $$m$$이고 오차의 분산이 $$p$$, 검출한 위치가 $$z$$이고 오차의 분산이 $$\sigma_r^2$$이라고 한다. 두 오차는 평균이 0이고 서로 무관하다. 예측에서 검출 쪽으로 비율 $$g$$만큼 옮긴 값의 분산은 다음과 같다.

$$
\begin{gathered}
\hat{x} = m + g(z - m) \\[4pt]
E[(\hat{x}-x)^2] = (1-g)^2 p + g^2\sigma_r^2
\end{gathered}
$$

$$g$$로 미분해서 0으로 놓으면 비율과 그때의 분산이 나온다.

$$
g = \frac{p}{p+\sigma_r^2}, \qquad \frac{1}{(1-g)p} = \frac1p + \frac1{\sigma_r^2}
$$

예측이 부정확할수록 검출을 많이 따라가고, 합친 값의 분산은 둘 중 어느 것보다도 작다. Kalman filter는 이 계산을 화면마다 반복하는 방법이다.

## 예측과 갱신

위치만으로는 다음 위치를 예측할 수 없으므로 속도를 함께 추정한다. 상태를 $$\mathbf{x}_t = (\text{위치}, \text{속도})^\top$$으로 쓰고, 화면과 화면 사이에 가속도 $$a_t$$가 일정하다고 하면 위치는 $$a_t/2$$, 속도는 $$a_t$$만큼 더 바뀐다. 가속도를 평균 0, 분산 $$\sigma_a^2$$인 난수로 보면 다음 식이 된다.

$$
\begin{gathered}
\mathbf{x}_t = \mathbf{F}\mathbf{x}_{t-1} + \mathbf{w}_t, \quad z_t = \mathbf{H}\mathbf{x}_t + v_t \\[4pt]
\mathbf{F} = \begin{pmatrix} 1 & 1 \\ 0 & 1 \end{pmatrix}, \quad \mathbf{H} = \begin{pmatrix} 1 & 0 \end{pmatrix} \\[4pt]
\mathbf{Q} = \sigma_a^2 \begin{pmatrix} 1/4 & 1/2 \\ 1/2 & 1 \end{pmatrix}, \quad R = \sigma_r^2
\end{gathered}
$$

$$\mathbf{Q}$$는 $$\mathbf{w}_t$$의 공분산이고 $$R$$은 검출 오차 $$v_t$$의 분산이다. 추정한 상태의 오차 공분산을 $$\mathbf{P}$$라고 쓴다. 예측 단계에서는 상태를 한 화면 옮기고 공분산에 $$\mathbf{Q}$$를 더한다.

$$
\mathbf{x}^- = \mathbf{F}\mathbf{x}, \qquad \mathbf{P}^- = \mathbf{F}\mathbf{P}\mathbf{F}^\top + \mathbf{Q}
$$

갱신 단계에서는 예측과 검출의 차이에 이득 $$\mathbf{K}$$를 곱해서 더한다. 갱신한 뒤의 오차는 $$(\mathbf{I}-\mathbf{K}\mathbf{H})\mathbf{e}^- - \mathbf{K}v$$의 형태이므로 공분산은 다음과 같다.

$$
\begin{gathered}
\mathbf{x} = \mathbf{x}^- + \mathbf{K}(z - \mathbf{H}\mathbf{x}^-) \\[4pt]
\mathbf{P} = (\mathbf{I}-\mathbf{K}\mathbf{H})\mathbf{P}^-(\mathbf{I}-\mathbf{K}\mathbf{H})^\top + \mathbf{K}R\mathbf{K}^\top
\end{gathered}
$$

오차의 제곱합은 $$\mathbf{P}$$의 대각합이다. $$\mathbf{K}$$로 미분해서 0으로 놓으면 앞의 $$g$$와 같은 형태의 답이 나온다(Kalman, 1960).

$$
\begin{gathered}
-2\mathbf{P}^-\mathbf{H}^\top + 2\mathbf{K}S = 0, \quad S = \mathbf{H}\mathbf{P}^-\mathbf{H}^\top + R \\[4pt]
\mathbf{K} = \mathbf{P}^-\mathbf{H}^\top S^{-1}, \quad \mathbf{P} = (\mathbf{I}-\mathbf{K}\mathbf{H})\mathbf{P}^-
\end{gathered}
$$

$$S$$는 예측과 검출의 차이가 가지는 분산이다. 이렇게 구한 상태는 처음부터 지금까지의 모든 식을 한꺼번에 놓고 푼 가중 최소제곱의 마지막 상태와 같다. 난수로 만든 40개 화면에서 두 방법의 차이는 $$5\times10^{-12}$$이었다. 지난 검출값을 저장하지 않고도 같은 답을 얻는다는 것이 이 필터의 장점이다.

## 이득이 수렴하는 값

$$\mathbf{P}$$와 $$\mathbf{K}$$의 계산에는 검출값이 들어가지 않는다. 그래서 화면이 지나면 일정한 값으로 수렴한다. 수렴한 이득을 $$\mathbf{K} = (\alpha, \beta)^\top$$, 가속도와 검출 오차의 비를 $$\Lambda = \sigma_a/\sigma_r$$이라고 쓴다. $$\Lambda$$를 추적 지수(tracking index)라고 한다(Kalata, 1984).

갱신식에서 $$\mathbf{P}\mathbf{H}^\top = \mathbf{K}R$$이므로 $$\mathbf{P}$$의 첫 열은 $$\sigma_r^2(\alpha, \beta)$$이고, $$\mathbf{P}^-$$의 첫 열은 이것을 $$1-\alpha$$로 나눈 값이다. 수렴했다면 예측으로 늘어난 만큼 갱신에서 줄어야 한다. 속도의 분산에 이 조건을 쓰면 첫 식이 나온다.

$$
\sigma_a^2 = \frac{\beta^2\sigma_r^2}{1-\alpha} \;\Rightarrow\; \Lambda^2 = \frac{\beta^2}{1-\alpha}
$$

위치의 분산과 위치·속도의 공분산에서 얻은 두 식을 빼서 속도의 분산을 없애면 둘째 식이 된다.

$$
\begin{gathered}
\frac{\alpha-\beta}{1-\alpha} = \alpha + \beta - \frac{\Lambda^2}{4} \\[4pt]
\beta^2 - 4(2-\alpha)\beta + 4\alpha^2 = 0
\end{gathered}
$$

$$r = \sqrt{1-\alpha}$$로 바꾸어 쓰면 안정한 해가 간단해진다.

$$
\begin{gathered}
\alpha = 1-r^2, \quad \beta = 2(1-r)^2 \\[4pt]
\Lambda = \frac{\beta}{r} = \frac{2(1-r)^2}{r} \\[4pt]
r = \frac{4+\Lambda-\sqrt{\Lambda^2+8\Lambda}}{4}
\end{gathered}
$$

필터의 성질도 모두 $$r$$ 하나로 쓸 수 있다.

| 값 | 식 |
|---|---|
| 위치 오차의 분산 | $$(1-r^2)\,\sigma_r^2$$ |
| 속도 오차의 분산 | $$4(1-r)^3\sigma_r^2/r$$ |
| 예측과 검출의 차이의 분산 | $$\sigma_r^2/r^2$$ |
| 남은 오차가 화면마다 줄어드는 비율 ($$\Lambda \lt 8$$) | $$r$$ |
| 가속도가 $$a$$로 이어질 때 뒤처지는 거리 | $$r\sigma_r\, a/\sigma_a$$ |

마지막 줄은 속도가 화면마다 $$a$$씩 늘 때 이득이 이를 따라가려면 예측과 검출의 차이가 $$a/\beta$$로 남아야 한다는 조건에서 나온다. 갱신하고 나면 여기에 $$1-\alpha$$가 곱해진다. $$\Lambda = 0.1$$이면 $$r = 0.8$$, $$\alpha = 0.36$$, $$\beta = 0.08$$이고 위치 오차의 표준편차는 검출 오차의 0.6배가 된다.

{% include plot.html src="kalman/gain" w=736 h=280 mw=350 mh=310 alt="추적 지수에 따른 정상 상태의 이득. 추적 지수가 0.001에서 3으로 커지면 α는 0.04에서 0.9로, β는 0에서 0.94로 커지고 r은 0.98에서 0.31로 작아진다" text="추적 지수와 수렴한 이득. 선은 식이고 점은 Riccati 방정식을 수치로 푼 값이다." %}

## 가속도를 잘못 가정했을 때

검출 오차 $$\sigma_r$$은 정답이 있는 영상에서 잴 수 있지만 $$\sigma_a$$는 직접 재기 어려워서 보통 사람이 정한다. 가정한 값과 실제 값이 다를 때의 오차를 계산했다.

{% include plot.html src="kalman/wrong" w=736 h=290 mw=350 mh=310 alt="가속도를 잘못 가정했을 때의 오차 배율. 가정이 실제의 100분의 1이면 16배에서 19배, 100배이면 1.3배에서 2.2배가 된다" text="가정한 가속도와 실제 가속도의 비에 따른 위치 오차. 비가 1일 때 가장 작다. Λ는 실제 값이다." %}

$$\Lambda = 0.05$$에서 10배 작게 가정하면 오차가 2.9배, 10배 크게 가정하면 1.4배다. 크게 가정하면 검출값을 많이 따라가게 되는데, 아무리 커져도 검출값을 그대로 쓰는 것보다 나빠지지는 않는다. 작게 가정하면 필터가 오래된 속도를 계속 믿어서 물체를 놓친다. $$\Lambda$$가 작을 때 필터가 기억하는 화면 수는 $$1/(1-r) \approx \sqrt{2/\Lambda}$$이고, 그동안 가속도 때문에 생기는 위치 오차는 화면 수의 1.5제곱에 비례한다. 그래서 가정값을 10분의 1로 줄일 때마다 오차가 $$10^{3/4} = 5.6$$배가 된다. 값을 모르면 크게 잡는 편이 안전하다.

가정이 맞는지는 예측과 검출의 차이 $$\nu = z - \mathbf{H}\mathbf{x}^-$$로 확인할 수 있다. 가로와 세로를 함께 쓰면 $$d^2 = \nu^\top \mathbf{S}^{-1}\nu$$의 평균이 2가 되어야 한다. $$\Lambda = 0.05$$에서 10배 작게 가정하면 6.9, 10배 크게 가정하면 1.5가 된다. 크게 잡은 쪽은 평균이 조금만 작아지므로 이 값만으로는 잘 드러나지 않는다.

## 가려진 동안의 오차

검출이 없으면 예측만 반복한다. $$k$$개 화면 뒤의 위치 오차에는 마지막에 남아 있던 위치 오차와 속도 오차, 그 뒤에 생긴 가속도가 들어간다. 가속도 하나가 남은 화면 동안 위치를 옮기는 양은 $$(i-\tfrac12)a$$이고 $$\sum_{i=1}^{k}(i-\tfrac12)^2 = k(4k^2-1)/12$$이므로, 수렴한 상태에서 시작하면 다음 식이 된다.

$$
\begin{aligned}
\frac{\sigma^2(k)}{\sigma_r^2} = {} & \alpha + 2k\beta + \frac{4k^2(1-r)^3}{r} \\[4pt]
& + \frac{\Lambda^2 k(4k^2-1)}{12}
\end{aligned}
$$

{% include plot.html src="kalman/occ" w=736 h=280 mw=350 mh=290 alt="검출 없이 지난 화면 수에 따른 위치의 표준편차. 30개 화면 뒤에 추적 지수 0.02에서 2.9배, 0.05에서 6.2배, 0.2에서 21.6배가 된다" text="검출 없이 지난 화면 수와 위치의 표준편차. 선은 식이고 점은 모델대로 움직이는 물체 4000개의 오차다." %}

이 값에서 검출을 버리는 기준이 나온다. 차이가 가우스 분포를 따르면 $$d^2$$은 자유도 2인 카이제곱 분포를 따르므로 $$d^2 \lt 9.21$$인 검출만 쓰면 맞는 검출의 99%가 남는다. 가려진 시간이 길수록 $$\mathbf{S}$$가 커져서 더 먼 검출도 받아들인다.

## 영상으로 확인

고양이가 나무 뒤로 지나가는 영상에서 [template matching](/영상처리/2023/08/20/Template-Matching/)으로 고양이를 찾았다. 계산량을 줄이려고 8화소 간격으로만 비교했으므로 검출 오차는 대부분 반올림에서 나온다. $$[-4, 4]$$에 고르게 분포한 오차의 표준편차는 $$8/\sqrt{12} = 2.31$$화소이고, 고양이가 보이는 화면에서 잰 값은 2.49화소였다. 필터에는 $$\sigma_r = 2.45$$를 넣고 $$\sigma_a$$를 바꾸면서 비교했다. $$d^2$$의 평균은 가려지기 전 40개 화면에서 구했다.

| $$\sigma_a$$ | $$d^2$$ 평균 | 버린 맞는 검출 | 마지막 오차 |
|---|---|---|---|
| 0.05 | 4.0 | 62개 | 5.0 |
| 0.1 | 2.5 | 10개 | 2.2 |
| 0.2 | 1.9 | 0개 | 1.6 |
| 0.5 | 1.6 | 44개 | 603.6 |

$$\sigma_a$$가 작으면 고양이가 조금만 방향을 바꾸어도 맞는 검출을 버린다. 버린 뒤에는 예측만 계속하므로 더 멀어진다. 0.5에서는 반대로 가려진 동안 범위가 너무 넓어져서 마지막 화면에 나무의 점을 받아들였고, 그 뒤로는 고양이가 다시 나타나도 모두 버렸다. $$d^2$$의 평균이 2에 가까운 0.2가 맞는 검출과 틀린 검출을 모두 제대로 구분했다.

{% include plot.html src="kalman/err" w=736 h=280 mw=350 mh=330 alt="화면 번호에 따른 위치 오차. 모든 검출을 쓰면 가려진 동안 100화소 넘게 벗어나고, 먼 검출을 제외하면 6.5화소 아래, 앞뒤 화면을 모두 쓰면 4.2화소 아래에 머무른다" text="화면마다의 위치 오차(로그 축). 색을 칠한 구간이 가려진 33개 화면이다." %}

모든 검출을 받아들이면 가려진 동안 최대 178화소까지 벗어난다. 고양이가 다시 나타난 뒤에도 잘못 추정한 속도 때문에 15개 화면 동안 흔들렸다. 먼 검출을 제외하면 가려진 동안의 오차가 6.5화소를 넘지 않았다. 이 영상의 고양이는 거의 일정한 속도로 움직였기 때문에 필터가 계산한 $$2\sigma$$ 범위 53화소보다 훨씬 잘 맞았다.

녹화한 영상을 분석한다면 뒤의 화면도 쓸 수 있다. 필터를 끝까지 실행한 다음 뒤에서부터 상태를 고치는 방법이다(Rauch 외, 1965).

$$
\begin{gathered}
\mathbf{C}_t = \mathbf{P}_t\mathbf{F}^\top(\mathbf{P}^-_{t+1})^{-1} \\[4pt]
\mathbf{x}^s_t = \mathbf{x}_t + \mathbf{C}_t(\mathbf{x}^s_{t+1} - \mathbf{x}^-_{t+1})
\end{gathered}
$$

고양이가 보이는 화면의 축마다의 rms 오차는 검출 2.49, 필터 1.84, 앞뒤를 모두 쓴 추정 0.91화소였다. 가려진 구간의 최대 오차도 6.5에서 4.2화소로 줄었다.

## 검출 오차가 이어질 때

필터의 식으로는 오차가 $$\sqrt{\alpha}\,\sigma_r = 1.41$$화소로 줄어야 하는데 실제로는 1.84였다. 가로와 세로를 나누어 보면 이유를 알 수 있다. 화면마다 약 6.7화소씩 움직인 가로 방향은 2.38에서 1.61로 줄었고, 많아야 1.4화소씩 움직인 세로 방향은 2.59에서 2.04로만 줄었다. 이어진 두 화면의 검출 오차의 상관계수도 가로는 0.15, 세로는 0.54였다.

지금까지의 식은 검출 오차가 화면마다 무관하다고 보고 구한 것이다. 그런데 격자에 반올림한 오차는 물체의 위치를 8로 나눈 나머지로 정해진다. 물체가 천천히 움직이면 이 나머지도 천천히 변해서 이어진 화면의 오차가 거의 같고, 평균해도 사라지지 않는다. 일정한 속도로 움직이는 점을 8화소 격자에 반올림한 다음 같은 필터를 적용해 보았다.

{% include plot.html src="kalman/speed" w=736 h=280 mw=350 mh=320 alt="물체의 속도에 따른 필터의 위치 오차. 속도가 0이나 8화소에 가까우면 검출 오차와 같은 2.3화소이고 그 사이에서는 1화소 아래로 내려간다" text="8화소 격자에 반올림한 검출에 필터를 적용한 결과. 속도마다 시작 위치를 300가지로 바꾸어 평균했다." %}

속도가 0.3화소보다 느리면 필터를 써도 오차가 그대로다. 한 화면에 정확히 8화소씩 움직일 때도 나머지가 변하지 않으므로 마찬가지다. 이런 오차는 필터의 설정을 바꾸어도 줄지 않는다. 주변 점수를 이용해 격자 사이의 위치를 [보간](/영상처리/2023/06/21/Interpolation-and-Resizing/)하는 것처럼 검출 단계에서 줄여야 한다.

## 코드

고양이 얼굴을 회색 배경 위에서 움직이고, 25개 화면 동안 숨겼다. 가로와 세로는 같은 모델을 쓰므로 공분산을 하나만 계산한다.

```python
import cv2
import numpy as np

rng = np.random.default_rng(1)
GRID, SA, FRAMES = 8, 0.2, 120
SR = GRID / np.sqrt(12)         # 격자에 반올림한 값의 표준편차
HIDE = range(60, 85)            # 물체가 가려지는 화면

cat = cv2.imread('cat.webp', cv2.IMREAD_GRAYSCALE)
face = cv2.resize(cat[60:480, 330:750], (72, 72),
                  interpolation=cv2.INTER_AREA).astype(np.float32)
t = np.arange(FRAMES)
true = np.stack([40 + 4.7 * t, 130 + 35 * np.sin(t / 20)], 1)


def detect(p, hidden):
    """얼굴을 p에 그리고 8화소 간격으로 찾는다"""
    img = np.full((280, 680), 90, np.float32)
    if not hidden:
        m = np.float32([[1, 0, p[0]], [0, 1, p[1]]])
        cv2.warpAffine(face, m, (680, 280), dst=img,
                       borderMode=cv2.BORDER_TRANSPARENT)
    img += rng.normal(0, 20, img.shape).astype(np.float32)
    score = cv2.matchTemplate(cv2.GaussianBlur(img, (0, 0), 3),
                              cv2.GaussianBlur(face, (0, 0), 3),
                              cv2.TM_CCOEFF_NORMED)[::GRID, ::GRID]
    y, x = np.unravel_index(score.argmax(), score.shape)
    return np.array([x, y], float) * GRID


def track(z, gate=9.21):
    """등속도 모델. x와 y의 공분산이 같으므로 하나만 계산한다"""
    F = np.array([[1, 1], [0, 1.0]])
    Q = SA ** 2 * np.array([[0.25, 0.5], [0.5, 1]])
    x, P = np.array([z[0], [0, 0]]), np.diag([SR ** 2, 25])
    out, spread, used = [z[0]], [P[0, 0]], [True]
    for m in z[1:]:
        x, P = F @ x, F @ P @ F.T + Q
        S, v = P[0, 0] + SR ** 2, m - x[0]
        ok = v @ v / S < gate
        if ok:
            K = P[:, 0] / S
            x, P = x + np.outer(K, v), P - np.outer(K, P[0])
        out.append(x[0]); spread.append(P[0, 0]); used.append(ok)
    return np.array(out), np.sqrt(spread), np.array(used)


def rms(a, i):
    return np.sqrt(((a - true)[i] ** 2).mean())


z = np.array([detect(p, k in HIDE) for k, p in enumerate(true)])
seen = np.r_[20:60, 95:FRAMES]
x, s, used = track(z)
r = (4 + SA / SR - np.sqrt((SA / SR) ** 2 + 8 * SA / SR)) / 4
print('r = %.3f, alpha = %.3f, beta = %.3f'
      % (r, 1 - r * r, 2 * (1 - r) ** 2))
print('검출 오차 %.2f, 필터 %.2f' % (rms(z, seen), rms(x, seen)))
print('필터가 계산한 표준편차 %.3f, 식 %.3f'
      % (s[59], SR * np.sqrt(1 - r * r)))
k, L = len(HIDE), SA / SR
grow = (1 - r * r + 4 * k * (1 - r) ** 2 + 4 * k * k * (1 - r) ** 3 / r
        + L * L * k * (4 * k * k - 1) / 12)
print('가려진 끝: 표준편차 %.2f, 식 %.2f, 실제 오차 %.2f'
      % (s[84], SR * np.sqrt(grow), np.hypot(*(x[84] - true[84]))))
print('버린 검출: 가려진 화면 %d개 중 %d개, 나머지 %d개'
      % (k, (~used[60:85]).sum(), (~used).sum() - (~used[60:85]).sum()))

kf = cv2.KalmanFilter(4, 2, 0, cv2.CV_64F)      # 상태는 x, y, vx, vy
kf.transitionMatrix = np.kron([[1, 1], [0, 1.0]], np.eye(2))
kf.measurementMatrix = np.eye(2, 4)
kf.processNoiseCov = np.kron(
    SA ** 2 * np.array([[0.25, 0.5], [0.5, 1]]), np.eye(2))
kf.measurementNoiseCov = SR ** 2 * np.eye(2)
o = []
for m in z[:60]:
    kf.predict()
    o.append(kf.correct(m[:, None])[:2, 0].copy())
e = np.hypot(*(np.array(o) - true[:60]).T)
print('처음 상태를 넣지 않은 OpenCV: 오차', e[[0, 10, 20, 40]].round(1))
```

```
r = 0.812, alpha = 0.340, beta = 0.070
검출 오차 2.45, 필터 1.94
필터가 계산한 표준편차 1.347, 식 1.346
가려진 끝: 표준편차 18.36, 식 18.36, 실제 오차 9.21
버린 검출: 가려진 화면 25개 중 25개, 나머지 6개
처음 상태를 넣지 않은 OpenCV: 오차 [135.8  26.9   3.5   1.7]
```

필터가 계산한 표준편차와 가려진 끝의 표준편차는 식과 소수 둘째 자리까지 같다. 가려진 25개 화면의 틀린 검출은 모두 버렸지만 맞는 검출도 6개 버렸다. 세로로 천천히 움직이는 동안 검출값이 160과 168 사이를 오가서 속도를 잘못 추정한 결과다.

마지막 부분은 `cv2.KalmanFilter`를 쓸 때 주의할 점이다. 처음 상태 `statePost`와 공분산 `errorCovPost`의 기본값이 모두 0이라서, 그대로 시작하면 물체가 원점에 멈춰 있다고 확신하는 상태가 된다. 첫 검출이 136화소 떨어져 있었고 10개 화면이 지나도 27화소가 남았다. 첫 검출값을 `statePost`에 넣고 `errorCovPost`에 위치와 속도의 실제 오차를 넣어야 한다.

## 모델을 만들 때

검출 모델의 결과를 이어 붙이는 추적기는 대부분 Kalman filter를 쓴다. 공개된 코드의 설정을 앞의 방법으로 분석하면 성질을 미리 알 수 있다. DeepSORT(Wojke 외, 2017)는 상자의 높이를 $$h$$라고 할 때 검출 오차와 위치의 잡음을 $$h/20$$, 속도의 잡음을 $$h/160$$으로 둔다. Riccati 방정식을 풀면 $$\alpha = 0.66$$, $$\beta = 0.07$$이다. SORT(Bewley 외, 2016)의 코드도 $$\alpha = 0.65$$, $$\beta = 0.06$$으로 비슷하다. 가정이 맞더라도 검출의 흔들림을 19%만 줄이는 설정이므로, 상자가 떨리는 문제를 없애려고 이 필터를 그대로 쓰면 효과가 작다.

가려졌을 때의 표준편차도 계산할 수 있다. DeepSORT의 설정에서는 10개 화면 뒤에 $$0.28h$$, 30개 화면 뒤에 $$0.86h$$가 된다. 이 코드가 쓰는 기준은 자유도 4의 95% 값인 9.49이므로, 30개 화면이 지나면 옆으로 $$2.7h$$ 떨어진 사람도 같은 사람의 후보가 된다. 위치만으로 짝을 정할 수 없고 외형 특징이 필요한 이유다. 오래 가려진 추적은 분산이 커서 같은 거리에서도 $$d^2$$이 더 작게 나오는 문제도 있다. DeepSORT는 최근에 검출된 추적부터 짝을 정해서 이것을 피한다. OC-SORT(Cao 외, 2023)는 물체를 다시 찾았을 때 마지막 검출과 새 검출 사이의 궤적을 만들어 필터를 다시 갱신한다.

검출 모델을 바꾸면 $$\sigma_r$$도 다시 재야 한다. 검증 데이터에서 상자 크기로 나눈 위치 오차의 표준편차를 구하고, 영상이 있다면 이어진 화면의 오차가 서로 얼마나 비슷한지도 함께 본다. 특징 지도의 간격이 넓고 위치 보정 출력이 정확하지 않은 모델이라면 느린 물체에서 상관이 크게 나올 수 있다고 본다.

## 정리

- Kalman filter의 이득은 예측과 검출의 분산으로 정해지고, 등속도 모델에서는 $$\Lambda = \sigma_a/\sigma_r$$ 하나로 수렴한 값을 구할 수 있다.
- $$r = (4+\Lambda-\sqrt{\Lambda^2+8\Lambda})/4$$를 구하면 위치 오차는 $$\sqrt{1-r^2}\,\sigma_r$$, 일정한 가속도에서 뒤처지는 거리는 $$r\sigma_r a/\sigma_a$$다.
- 가속도는 작게 가정할 때 훨씬 위험하다. 예측과 검출의 차이로 구한 $$d^2$$의 평균이 측정의 차원과 같은지 확인한다.
- 가려진 화면 수가 늘면 표준편차가 처음에는 속도 오차에, 나중에는 가속도에 따라 커진다. 먼 검출을 버리는 기준도 이 값으로 정한다.
- 이어진 화면에서 비슷하게 나오는 검출 오차는 필터로 줄일 수 없다.

## 참고 문헌

- R. E. Kalman, "A New Approach to Linear Filtering and Prediction Problems," Journal of Basic Engineering, 82, 35–45, 1960.
- H. E. Rauch, F. Tung, C. T. Striebel, "Maximum Likelihood Estimates of Linear Dynamic Systems," AIAA Journal, 3(8), 1445–1450, 1965.
- P. R. Kalata, "The Tracking Index: A Generalized Parameter for α-β and α-β-γ Target Trackers," IEEE Transactions on Aerospace and Electronic Systems, AES-20(2), 174–182, 1984.
- A. Bewley, Z. Ge, L. Ott, F. Ramos, B. Upcroft, "Simple Online and Realtime Tracking," ICIP, 3464–3468, 2016.
- N. Wojke, A. Bewley, D. Paulus, "Simple Online and Realtime Tracking with a Deep Association Metric," ICIP, 3645–3649, 2017.
- J. Cao, J. Pang, X. Weng, R. Khirodkar, K. Kitani, "Observation-Centric SORT: Rethinking SORT for Robust Multi-Object Tracking," CVPR, 2023.
