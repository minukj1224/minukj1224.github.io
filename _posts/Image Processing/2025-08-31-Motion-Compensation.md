---
layout: post
title: "[영상처리] 움직임 보상과 동영상 압축"
date: 2025-08-31 15:43:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Compression
  - Motion Compensation
  - Video Coding
  - Block Matching
excerpt: "앞 화면을 옮겨서 뺄 때 비트가 얼마나 줄어드는지 두 화면의 상관계수와 이동 벡터의 간격으로 계산한다. 직접 만든 부호화기로 식을 확인하고, 복원한 앞 화면으로 예측해야 하는 이유와 차이를 그대로 빼면 비트가 늘어나는 경우를 정리한다."
math: true
---

## 소개

동영상에서 이어진 두 화면은 대부분 같은 내용이다. 그래서 동영상 압축에서는 화면을 하나씩 따로 압축하지 않고, 앞 화면의 내용을 움직인 만큼 옮겨서 현재 화면을 예측한 다음 남는 차이만 [DCT](/영상처리/2023/03/13/DCT-and-JPEG/)로 부호화한다. 이것을 움직임 보상(motion compensation)이라고 한다.

{% include plot.html src="motioncomp/hook" w=736 h=275 mw=350 mh=560 alt="카메라가 옆으로 움직이며 본 방의 한 화면과 이동 벡터, 앞 화면과의 차이, 움직임을 보상한 뒤의 차이. 앞 화면을 그대로 뺀 차이에는 고양이와 상자의 윤곽이 굵게 남고, 움직임을 보상하면 거의 사라진다" text="카메라가 옆으로 이동하며 본 방의 한 화면이다. 화살표는 16×16 블록이 앞 화면에서 움직인 방향이고 길이는 세 배로 그렸다. 차이는 세 배로 늘려 회색을 0으로 표시했다. 차이의 rms는 17.3에서 4.7로 줄어든다." %}

실험에는 [bundle adjustment](/영상처리/2025/07/01/Bundle-Adjustment/) 글의 방 모형을 카메라가 옆으로 지나가며 본 17개 화면(736×512, 회색조)을 썼다. 화소마다 표준편차 2의 잡음을 서로 다르게 더했다. 확인하는 내용은 다음과 같다.

1. 앞 화면을 그대로 빼면 두 화면의 상관계수가 0.5보다 작은 성분에서는 비트가 오히려 늘어난다.
2. 예측 오차는 이동 벡터 간격의 제곱에 비례해서 줄지만 잡음 분산의 두 배 아래로는 내려가지 않는다. 나무 사진에서는 1/4화소면 그 값의 6% 위까지 줄었다.
3. 원본 앞 화면으로 예측하면 오차가 화면마다 더해진다. 16번째 화면의 PSNR이 38.4dB에서 29.9dB로 떨어졌다.
4. 예측 화면에 주파수마다 다른 배율을 곱해서 빼면 38dB에서 비트가 35% 더 줄어든다.

비트 수는 비트열을 만들어서 잰 값이 아니다. 양자화한 8×8 DCT 계수의 엔트로피를 64개 주파수 자리마다 따로 구해 평균했고, 이동 벡터의 엔트로피도 더했다.

## 앞 화면과의 차이

현재 화면의 DCT 계수 하나를 $$x$$, 앞 화면에서 같은 자리의 계수를 $$y$$라고 쓴다. 평균은 둘 다 0, 분산은 둘 다 $$\sigma^2$$, 상관계수는 $$\rho$$라고 하면 차이의 분산은 다음과 같다.

$$
E[(x-y)^2] = \sigma^2 + \sigma^2 - 2\rho\sigma^2 = 2\sigma^2(1-\rho)
$$

분산이 $$\sigma^2$$인 가우스 값을 간격 $$Q$$로 반올림한 결과의 엔트로피는 $$Q$$가 $$\sigma$$보다 작을 때 약 $$\tfrac12\log_2(2\pi e\sigma^2) - \log_2 Q$$다. $$x$$ 대신 $$x-y$$를 부호화하면 분산만 바뀌므로 줄어드는 비트는 다음과 같다.

$$
\begin{aligned}
\Delta H &= \frac12\log_2\frac{\sigma^2}{2\sigma^2(1-\rho)} \\[4pt]
&= -\frac12\log_2\bigl(2(1-\rho)\bigr)
\end{aligned}
$$

$$\rho = 0.5$$이면 0이고 그보다 작으면 음수다. 서로 관계가 없는 두 값을 빼면 분산이 두 배가 되어 0.5비트를 더 쓴다. $$y$$에 배율 $$a$$를 곱해서 빼면 이런 일을 막을 수 있다.

$$
\begin{gathered}
E[(x-ay)^2] = \sigma^2(1 - 2a\rho + a^2) \\[4pt]
\min_a E[(x-ay)^2] = \sigma^2(1-\rho^2) \quad (a = \rho) \\[4pt]
\Delta H = -\frac12\log_2(1-\rho^2)
\end{gathered}
$$

이때는 $$\rho$$가 어떤 값이든 비트가 늘어나지 않는다. 두 방법의 차이는 $$\tfrac12\log_2\frac{2}{1+\rho}$$이고, $$\rho$$가 1에 가까울수록 0에 가까워진다.

{% include plot.html src="motioncomp/rho" w=736 h=290 mw=350 mh=310 alt="두 화면의 상관계수에 따라 줄어드는 비트. 그대로 빼면 0.5보다 작은 상관계수에서 비트가 늘어나고, 배율을 곱해서 빼면 항상 0 이상이다" text="상관계수에 따라 줄어드는 비트. 선은 식이고 점은 가우스 난수 100만 쌍을 간격 0.05로 반올림해서 잰 엔트로피다." %}

화면이 움직이면 상관계수는 주파수에 따라 다르게 줄어든다. 파장이 $$\lambda$$인 사인파를 $$v$$만큼 옮기면 원래 파와의 상관계수는 $$\cos(2\pi v/\lambda)$$다. 이 값이 0.5보다 작아지는 조건은 $$v > \lambda/6$$이다. 3화소만 움직여도 파장이 18화소보다 짧은 성분은 빼지 않는 편이 낫다는 뜻이다. 방 영상에서 이웃한 두 화면의 상관계수를 DCT의 64개 자리마다 구해 보니 평균 56개가 0.5보다 작았다. 아래에서 설명하는 움직임 보상을 거치면 18개로 줄어든다.

## 블록 정합

화면을 $$B \times B$$ 블록으로 나누고, 블록마다 앞 화면에서 가장 비슷한 위치를 찾는다. 비슷한 정도는 보통 차이의 절댓값을 더한 SAD(sum of absolute differences)로 비교한다.

$$
\hat{\mathbf{v}} = \arg\min_{\mathbf{v}} \sum_{\mathbf{p} \in \text{블록}} \bigl\vert I_t(\mathbf{p}) - I_{t-1}(\mathbf{p}+\mathbf{v}) \bigr\vert
$$

가로와 세로로 $$\pm 15$$화소 안의 모든 위치를 비교하면 후보가 961개다. 간격을 8, 4, 2, 1로 줄이면서 주변 8곳만 비교하면 후보가 33개로 줄어드는데, 처음의 넓은 간격에서 잘못된 쪽을 고르면 나중에 고칠 수 없다. 방 영상에서 예측 오차의 rms는 모두 비교했을 때 5.71, 33개만 비교했을 때 7.14였다.

이렇게 찾은 벡터가 실제 움직임과 같다는 보장은 없다. 방 모형에서 계산한 실제 움직임과 비교하면 블록의 14%가 1화소 넘게 달랐고, 무늬가 거의 없는 블록에서는 이 비율이 47%였다. 그래도 무늬가 없는 블록의 예측 오차는 분산이 6.9로, 두 화면의 잡음을 더한 8보다 작다. 잡음까지 비슷한 위치를 골랐기 때문이다. 압축에는 이것으로 충분하지만 [optical flow](/영상처리/2025/08/26/Optical-Flow/)처럼 움직임 자체가 필요한 곳에 이 벡터를 그대로 쓰면 안 된다.

블록이 작으면 예측은 정확해지고 벡터의 수는 늘어난다. 양자화 간격 24에서 블록 크기만 바꾼 결과다. 숫자는 화소당 비트다.

| 블록 | 계수 | 벡터 | 합 | PSNR |
|---|---|---|---|---|
| 4×4 | 0.090 | 0.849 | 0.939 | 38.4 |
| 8×8 | 0.175 | 0.194 | 0.369 | 36.9 |
| 16×16 | 0.223 | 0.039 | 0.262 | 36.4 |
| 32×32 | 0.253 | 0.007 | 0.260 | 36.3 |

벡터 하나에 든 비트는 13.6, 12.4, 9.9, 7.0으로 두 배까지도 차이가 나지 않는다. 그런데 화소당 비트는 이 값을 $$B^2$$으로 나눈 것이라 4×4에서는 벡터가 계수의 아홉 배를 쓴다. 표준에서는 크기를 하나로 정하지 않고 블록마다 고르게 한다. H.264는 16×16부터 4×4까지 나눌 수 있고(Wiegand 외, 2003), HEVC는 64×64까지 키웠다(Sullivan 외, 2012).

## 이동 벡터의 정밀도

물체는 화소 간격에 맞춰 움직이지 않는다. 벡터를 간격 $$s$$화소로 표현하면 실제 움직임과의 차이 $$\delta$$가 가로와 세로로 $$[-s/2, s/2]$$ 안에 고르게 분포한다고 볼 수 있다. 두 화면의 잡음을 $$n_1, n_2$$, 잡음의 분산을 $$\sigma_n^2$$이라고 쓰면 예측 오차는 다음과 같다.

$$
\begin{aligned}
e &= I(\mathbf{p}) + n_1 - I(\mathbf{p}+\delta) - n_2 \\[4pt]
&\approx -\nabla I \cdot \delta + n_1 - n_2
\end{aligned}
$$

$$\delta$$의 분산은 축마다 $$s^2/12$$이므로, 기울기 제곱의 평균을 $$G = E\Vert\nabla I\Vert^2$$이라고 하면 분산은 두 항의 합이 된다.

$$
E[e^2] = \frac{G s^2}{12} + 2\sigma_n^2
$$

첫 항은 간격을 절반으로 줄일 때마다 4분의 1이 된다. 둘째 항은 벡터를 아무리 정확하게 구해도 남는다.

{% include plot.html src="motioncomp/prec" w=736 h=280 mw=350 mh=300 alt="이동 벡터의 간격에 따른 예측 오차의 분산. 나무 사진은 14.8에서 8.4로, 고양이 사진은 9.2에서 8.1로 줄고 두 사진 모두 8에 가까워진다" text="이동 벡터의 간격과 예측 오차의 분산. 선은 식이고 점은 사진을 무작위로 60번 이동해서 잰 값이다. 기울기 제곱의 평균은 나무가 83.1, 고양이가 15.7이다." %}

두 항이 같아지는 간격은 $$s = \sqrt{24\sigma_n^2/G}$$이고 나무 사진에서 1.07화소, 고양이 사진에서 2.47화소다. 간격을 이 값의 4분의 1로 하면 첫 항은 둘째 항의 16분의 1이 되므로 그보다 더 줄일 이유가 거의 없다. Girod(1993)는 16×16 블록에서 방송 영상은 1/4화소, 화상 전화 영상은 1/2화소면 충분하다고 했다. 방 영상에서도 예측 오차의 rms는 1화소에서 6.25, 1/2화소에서 5.35, 1/4화소에서 5.16으로 갈수록 적게 줄었다. 1/2, 1/4 위치의 값은 HEVC의 8-tap filter로 [보간](/영상처리/2023/06/21/Interpolation-and-Resizing/)했다.

둘째 항을 줄이려면 예측에 쓰는 화면의 잡음을 줄여야 한다. 앞뒤 화면에서 하나씩 찾은 블록 $$K$$개를 평균하면 잡음의 몫이 $$2\sigma_n^2$$에서 $$(1+1/K)\sigma_n^2$$으로 줄어든다. 두 개를 평균하면 8이 6이 된다. 방 영상에서 블록별 분산의 중앙값은 8.6에서 6.4로 줄었고, 가려진 곳이 섞인 전체 평균은 22.4에서 15.3으로 줄었다.

## 복원한 앞 화면으로 예측하는 이유

받는 쪽에는 원본이 없고 복원한 화면만 있다. 원본 화면을 $$\mathbf{x}_t$$, 복원한 화면을 $$\hat{\mathbf{x}}_t$$, 앞 화면을 벡터만큼 옮기는 연산을 $$\mathbf{P}$$라고 쓴다. 벡터가 정해지면 $$\mathbf{P}$$는 선형 연산이다. 원본 앞 화면으로 예측해서 차이 $$\mathbf{e}_t = \mathbf{x}_t - \mathbf{P}\mathbf{x}_{t-1}$$을 보내면, 받는 쪽은 자기가 가진 $$\hat{\mathbf{x}}_{t-1}$$에 더할 수밖에 없다. 양자화 오차를 $$\mathbf{q}_t = \hat{\mathbf{e}}_t - \mathbf{e}_t$$라고 하면 복원 오차 $$\mathbf{d}_t = \hat{\mathbf{x}}_t - \mathbf{x}_t$$는 다음과 같다.

$$
\begin{aligned}
\mathbf{d}_t &= \mathbf{P}\hat{\mathbf{x}}_{t-1} + \hat{\mathbf{e}}_t - \mathbf{x}_t \\[4pt]
&= \mathbf{P}\mathbf{d}_{t-1} + \mathbf{q}_t
\end{aligned}
$$

앞 화면의 오차가 그대로 넘어오고 새 오차가 더해진다. 오차가 서로 무관하고 $$\mathbf{P}$$가 분산을 바꾸지 않으면 $$D_t = D_0 + tD_q$$로 계속 커진다. 보내는 쪽에서도 복원한 화면으로 예측하면 $$\mathbf{e}_t = \mathbf{x}_t - \mathbf{P}\hat{\mathbf{x}}_{t-1}$$이 되고, 같은 계산에서 앞 화면의 항이 사라진다.

$$
\mathbf{d}_t = \mathbf{P}\hat{\mathbf{x}}_{t-1} + \hat{\mathbf{e}}_t - \mathbf{x}_t = \mathbf{q}_t
$$

{% include plot.html src="motioncomp/drift" w=736 h=290 mw=350 mh=330 alt="화면 번호에 따른 PSNR. 복원한 앞 화면으로 예측하면 38dB 위에 머무르고, 원본 앞 화면으로 예측하면 16번째 화면에서 30dB 아래로 떨어진다" text="양자화 간격 12로 부호화한 방 영상의 PSNR. 점선은 오차가 서로 무관하다고 본 식이다." %}

원본으로 예측했을 때 오차의 분산은 화면마다 약 3.7씩 늘어 7.2에서 66.3이 되었다. 식에 넣은 양자화 오차 7.6의 절반 정도다. 보간을 거치면서 오차의 분산이 화면마다 3~13% 줄었고, 새로 생긴 오차와 넘어온 오차가 음의 상관을 보여 일부가 상쇄되었다. 복원한 화면으로 예측했을 때는 9.5까지만 늘었다. 부호화기 안에 복호기와 똑같은 계산이 들어 있는 것은 이 때문이다.

다만 전송 중에 데이터가 깨지면 양쪽이 가진 앞 화면이 달라지므로 $$\mathbf{d}_t = \mathbf{P}\mathbf{d}_{t-1}$$의 형태로 오차가 이어진다. 그래서 일정한 간격으로 앞 화면을 쓰지 않고 압축한 화면을 넣는다.

## 비트와 화질

양자화 간격을 6에서 48까지 바꾸면서 둘째 화면부터 아홉째 화면까지의 평균을 구했다.

{% include plot.html src="motioncomp/rd" w=736 h=310 mw=350 mh=330 alt="네 방법의 화소당 비트와 PSNR. 배율을 곱한 움직임 보상이 모든 구간에서 가장 좋고, 움직임 보상은 40dB 근처에서 화면 안에서만 압축한 것보다 나쁘다" text="방 영상의 비트와 PSNR. 움직임 보상에는 벡터의 비트도 들어 있다." %}

36dB를 얻는 데 화면 안에서만 압축하면 화소당 0.41비트, 앞 화면을 그대로 빼면 0.40비트, 움직임을 보상하면 0.25비트가 들었다. 40dB에서는 순서가 바뀌어 0.95, 1.05, 1.01비트로 움직임 보상이 화면 안에서만 압축한 것보다 나빴다.

이유는 잡음이다. 잡음만 있는 자리의 계수는 표준편차가 2인데 두 화면을 빼면 2.8이 된다. $$Q = 10$$에서 이 계수가 0이 아닌 값으로 반올림될 확률은 1.2%에서 7.7%로 늘어난다. 실제로는 복원한 앞 화면의 잡음이 양자화로 줄어 있어서 그 사이의 값이 된다. 움직임을 정확하게 구해도 잡음은 두 화면이 서로 다르므로 상관계수가 0이고, 이런 자리에서는 빼지 않는 편이 낫다.

앞에서 구한 배율을 주파수 자리마다 따로 정하면 된다. 움직임을 보상한 화면의 계수를 $$y$$라고 하면 오차를 가장 작게 하는 배율은 다음과 같다.

$$
a = \frac{E[xy]}{E[y^2]}
$$

$$Q = 6$$에서 구한 배율은 가장 낮은 주파수에서 1.00, (2, 2) 자리에서 0.88, (4, 4)에서 0.46, (7, 7)에서 0.44였다. 신호가 잡음보다 큰 낮은 주파수에서는 그대로 빼고 높은 주파수에서는 절반만 뺀다. 형태는 [Wiener filter](/영상처리/2023/09/22/Wiener-Filter/)와 같다. Girod(1987)도 예측 화면에 공간 Wiener filter를 적용하면 효율이 좋아진다고 했다. 이렇게 하면 비트가 36dB에서 0.18, 40dB에서 0.69로 줄어 모든 구간에서 가장 적었다. 배율 64개를 8비트씩 따로 보내도 화소당 0.0014비트다.

{% include plot.html src="motioncomp/equal" w=736 h=225 mw=350 mh=850 alt="비슷한 비트로 압축한 화면의 일부. 화면 안에서만 압축하면 벽과 바닥이 8×8 블록으로 갈라지고, 움직임 보상에서는 벽의 무늬와 바닥의 선이 남는다" text="아홉째 화면의 일부를 확대했다. 화면 안에서만 압축한 것은 화소당 0.22비트에 32.9dB, 움직임을 보상한 것은 0.23비트에 35.5dB다." %}

## 코드

고양이 사진을 0.8도 회전하고 0.5% 확대하고 조금 이동해서 다음 화면을 만들었다. 블록 안에서도 화소마다 움직임이 조금씩 다르므로 식의 첫 항에 이 몫을 더한다. 회전각을 $$\theta$$(라디안), 확대한 비율을 $$z$$라고 하면 블록 중심에서 $$\mathbf{r}$$만큼 떨어진 화소의 움직임은 중심과 크기가 $$\sqrt{\theta^2+z^2}\,\Vert\mathbf{r}\Vert$$인 벡터만큼 다르다. $$E\Vert\mathbf{r}\Vert^2 = B^2/6$$이므로 $$s^2$$ 자리에 $$s^2 + (\theta^2+z^2)B^2$$을 넣으면 된다. `cv2.remap`의 보간이 앞 화면의 잡음을 줄이는 몫도 계산에 넣었다.

```python
import cv2
import numpy as np

rng = np.random.default_rng(0)
B, STEP, NOISE, M = 16, 12, 2.0, 96
ANGLE, ZOOM = 0.8, 1.005
cat = cv2.imread('cat.webp', cv2.IMREAD_GRAYSCALE)
turn = cv2.getRotationMatrix2D((480, 480), ANGLE, ZOOM)
turn[:, 2] += (2.3, -1.6)
now = cv2.warpAffine(cat, turn, (960, 960), flags=cv2.INTER_CUBIC)
prev, now = [f + NOISE * rng.standard_normal(f.shape) for f in (cat, now)]
now = now[M:-M, M:-M]           # 가장자리를 빼고 가운데 768x768만 쓴다
h, w = now.shape


def blocks(a, n):
    return a.reshape(h // n, n, w // n, n)


def predict(mv):
    """블록마다 이동 벡터 mv만큼 옮긴 앞 화면"""
    y, x = np.mgrid[:h, :w].astype(np.float32) + M
    d = np.repeat(np.repeat(mv, B, 0), B, 1).astype(np.float32)
    return cv2.remap(prev, x + d[..., 0], y + d[..., 1], cv2.INTER_CUBIC)


def search(mv, step, reach):
    """mv 둘레를 step 간격으로 훑어 가장 비슷한 위치를 고른다"""
    best, cost = mv, np.full((h // B, w // B), np.inf)
    for i in range(-reach, reach + 1):
        for j in range(-reach, reach + 1):
            trial = mv + [i * step, j * step]
            c = blocks((now - predict(trial)) ** 2, B).sum((1, 3))
            best = np.where((c < cost)[..., None], trial, best)
            cost = np.minimum(c, cost)
    return best


def noise_gain(step):
    """보간한 화면에 남는 잡음 분산의 비율. 위치마다 구해 평균한다"""
    x = (np.arange(0, 1, step)[:, None] + np.arange(9)).astype(np.float32)
    line = cv2.remap(np.eye(1, 9, 4, np.float32), x, 0 * x,
                     cv2.INTER_CUBIC)
    return (line ** 2).sum(1).mean() ** 2


def dct(a):
    k = np.arange(8)
    C = np.cos((2 * k + 1) * k[:, None] * np.pi / 16) / 2
    C[0] /= np.sqrt(2)
    return C @ blocks(a, 8).transpose(0, 2, 1, 3) @ C.T


def entropy(v):
    p = np.unique(v, return_counts=True)[1] / v.size
    return -(p * np.log2(p)).sum()


def bits(c):
    """주파수 자리마다 양자화한 값의 엔트로피, 화소당 비트"""
    q = np.round(c / STEP)
    return np.mean([entropy(q[..., u, v]) for u, v in np.ndindex(8, 8)])


gy, gx = np.gradient(cat[M:-M, M:-M].astype(float))
G = (gx ** 2 + gy ** 2).mean()
bend = np.radians(ANGLE) ** 2 + (ZOOM - 1) ** 2
print('화면 안에서만: %.3f비트' % bits(dct(now - 128)))
mv = np.zeros((h // B, w // B, 2))
for name, step, reach in (('차이', 0, 0), ('1화소', 1, 10),
                          ('1/2화소', 0.5, 1), ('1/4화소', 0.25, 1)):
    mv = search(mv, step, reach)
    e = now - predict(mv)
    line = '%s: %.3f비트' % (name, bits(dct(e)))
    line += ', 분산 %.2f' % (e ** 2).mean()
    if step:
        spread = (step ** 2 + bend * B ** 2) / 12
        noise = NOISE ** 2 * (1 + noise_gain(step))
        line += ', 식 %.2f' % (G * spread + noise)
    print(line)

x, p = dct(now - 128), dct(predict(mv) - 128)
xx, pp, xp = [(u * v).mean((0, 1)) for u, v in ((x, x), (p, p), (x, p))]
print('배율을 곱해서 빼면: %.3f비트' % bits(x - xp / pp * p))
```

```
화면 안에서만: 0.448비트
차이: 0.657비트, 분산 174.02
1화소: 0.301비트, 분산 10.21, 식 10.54
1/2화소: 0.185비트, 분산 7.12, 식 7.70
1/4화소: 0.169비트, 분산 6.71, 식 7.23
배율을 곱해서 빼면: 0.134비트
```

예측 오차의 분산은 식보다 3~8% 작다. 블록마다 오차가 가장 작은 벡터를 골라서 잡음 일부까지 맞춘 결과로 본다. 여기서도 앞 화면을 그대로 빼면 0.657비트로 화면 안에서만 압축한 0.448비트보다 많았다. 1/4화소까지 찾으면 0.169비트, 배율을 곱하면 0.134비트가 된다. 이 코드는 원본 앞 화면으로 예측하고 벡터의 비트를 빼고 계산하므로 방법끼리 비교하는 데만 써야 한다.

## 모델을 만들 때

신경망으로 동영상을 압축할 때도 같은 구조를 쓴다. DVC(Lu 외, 2019)는 optical flow로 앞 화면을 옮기고 남은 차이를 autoencoder로 압축한다. 그런데 차이를 빼는 것은 $$y$$를 이용하는 방법 가운데 하나일 뿐이다. 조건을 주면 엔트로피가 커지지 않고, $$y$$를 알 때 $$x-y$$와 $$x$$는 서로 일대일로 대응하므로 다음 부등식이 성립한다.

$$
H(x-y) \ge H(x-y \mid y) = H(x \mid y)
$$

DCVC(Li 외, 2021)는 이 부등식을 근거로 차이를 만들지 않고 움직임을 보상한 정보를 부호화기와 복호기, 엔트로피 모델의 입력으로 넣는다. 가우스 값이라면 두 방법의 차이가 앞에서 구한 $$\tfrac12\log_2\frac{2}{1+\rho}$$비트다. 상관계수가 0.9이면 0.04비트지만 0.5이면 0.21비트, 0이면 0.5비트다. 새로 나타난 물체나 잡음처럼 앞 화면과 관계가 적은 부분에서 차이가 크다. 앞 화면을 쓰는 복원이나 검출 모델에서도 차이 영상만 넣기보다 옮긴 앞 화면을 채널로 함께 넣는 편이 안전하다고 본다. 차이 영상은 두 채널에서 언제든 계산할 수 있지만 반대로는 할 수 없다.

학습할 때 앞 화면으로 무엇을 넣는지도 확인해야 한다. 원본 앞 화면만 넣어 학습하고 실제로는 모델이 복원한 화면을 이어서 넣으면, 학습에서 본 적이 없는 오차가 화면마다 넘어온다. DVC는 복원한 화면을 버퍼에 저장해 두고 다음 화면을 학습할 때 앞 화면으로 쓴다. 앞 결과를 다시 입력으로 쓰는 모델이라면 평가도 한 화면씩 따로 하지 않고 긴 영상에 이어서 해야 이런 오차가 드러난다.

## 정리

- 앞 화면을 그대로 뺀 차이의 분산은 $$2\sigma^2(1-\rho)$$다. 상관계수가 0.5보다 작은 성분은 빼면 비트가 늘어난다.
- 파장 $$\lambda$$인 성분은 $$\lambda/6$$만 움직여도 그 경계를 넘는다. 움직임 보상은 이 상관계수를 다시 높이는 일이다.
- 예측 오차의 분산은 $$Gs^2/12 + 2\sigma_n^2$$이다. 벡터의 간격이 $$\sqrt{24\sigma_n^2/G}$$의 4분의 1이면 더 줄여도 얻는 것이 거의 없다.
- 보내는 쪽도 복원한 앞 화면으로 예측해야 오차가 다음 화면으로 넘어가지 않는다.
- 잡음이 많은 주파수에서는 예측에 배율을 곱해서 뺀다. 방 영상에서는 40dB에서 1.01비트가 0.69비트로 줄었다.

## 참고 문헌

- B. Girod, "The Efficiency of Motion-Compensating Prediction for Hybrid Coding of Video Sequences," IEEE Journal on Selected Areas in Communications, 5(7), 1140–1154, 1987.
- B. Girod, "Motion-Compensating Prediction with Fractional-Pel Accuracy," IEEE Transactions on Communications, 41(4), 604–612, 1993.
- T. Wiegand, G. J. Sullivan, G. Bjøntegaard, A. Luthra, "Overview of the H.264/AVC Video Coding Standard," IEEE Transactions on Circuits and Systems for Video Technology, 13(7), 560–576, 2003.
- G. J. Sullivan, J.-R. Ohm, W.-J. Han, T. Wiegand, "Overview of the High Efficiency Video Coding (HEVC) Standard," IEEE Transactions on Circuits and Systems for Video Technology, 22(12), 1649–1668, 2012.
- G. Lu, W. Ouyang, D. Xu, X. Zhang, C. Cai, Z. Gao, "DVC: An End-to-end Deep Video Compression Framework," CVPR, 2019.
- J. Li, B. Li, Y. Lu, "Deep Contextual Video Compression," NeurIPS, 2021.
