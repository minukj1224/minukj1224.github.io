---
layout: post
title: "[영상처리] 영상 정렬과 Gauss-Newton"
date: 2025-02-06 22:01:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Camera Geometry
  - Image Registration
  - Gauss-Newton
  - ECC
excerpt: "두 영상의 화소 값을 직접 비교해 homography를 구하는 Gauss-Newton 식을 유도했다. 한 번 반복한 뒤에 남는 오차를 원인별로 계산하고, 밝기 차이와 보간 방법이 정렬 오차에 주는 영향을 사진으로 측정했다."
math: true
---

## 소개

[Homography와 RANSAC](/영상처리/2025/02/02/Homography-and-RANSAC/)에서는 대응점으로 두 영상의 관계를 구했다. 기준 영상을 빼서 달라진 부분을 찾을 때는 이보다 정확한 정렬이 필요하다. 고양이 사진을 0.5도 회전시키고 0.4% 확대하고 2.8화소 옮긴 영상을 만들었다. 밝기는 5% 높이고, 지름이 6화소 정도인 어두운 점을 하나 넣었다.

{% include plot.html src="align/hook" w=736 h=215 mw=350 mh=330 alt="고양이 사진과 세 가지 차이 영상. 정렬하기 전과 이동만 맞춘 뒤에는 눈과 털의 경계가 진하게 남고, homography로 맞춘 뒤에는 새로 넣은 점만 남는다" text="차이가 클수록 검게 표시했다. 마지막 영상의 동그라미가 새로 넣은 점이다." %}

그대로 빼면 점보다 차이가 큰 화소가 15,144개이고, 이동만 맞추면 1,421개이다. Homography와 밝기를 함께 맞추면 하나도 없다. 이때 네 모서리의 오차는 0.015화소이다. 이 글에서는 화소 값으로 homography를 구하는 식을 유도하고, 정확도를 정하는 요인을 확인한다. 확인한 내용은 다음과 같다.

1. 기준 영상에 잡음이 있으면 한 번에 움직이는 양이 줄어든다. 잡음의 표준편차가 $$\sigma$$, 기울기의 RMS가 $$g$$이면 $$\sigma^2/(\sigma^2+g^2)$$만큼 남는다. 두 영상을 먼저 조금 흐리게 하면 반복 횟수가 크게 줄어든다.
2. 밝기가 5%만 달라도 모서리가 1.7화소 어긋난다. 평균과 표준편차를 맞추면 0.04화소로 줄어든다.
3. OpenCV의 `INTER_CUBIC`으로 읽으면 구한 이동량이 최대 0.04화소 치우친다. Bilinear 보간의 치우침이 이보다 작다.
4. 화소 차이로 점을 찾으려면 0.5화소보다 정확하게 맞춰야 하지만, ResNet-50의 layer2 특징으로 비교하면 2화소까지 어긋나도 찾을 수 있다.

## Gauss-Newton 식

기준 영상을 $$T$$, 맞출 영상을 $$I$$라고 쓴다. $$H$$는 $$T$$의 좌표를 $$I$$의 좌표로 옮기는 homography이고, 좌표의 원점은 각 영상의 중심이다. 현재의 $$H$$로 읽은 영상을 $$V(\mathbf x)=I(H\mathbf x)$$라고 하면 줄일 값은 다음과 같다.

$$\sum_{\mathbf x}\left[V(\mathbf x)-T(\mathbf x)\right]^2$$

$$H$$에 대한 2차식이 아니므로 한 번에 풀 수 없고, 1차로 근사해서 조금씩 고친다. $$V$$를 조금 변형해 $$T$$에 맞출 수도 있고, $$T$$를 조금 변형해 $$V$$에 맞출 수도 있다. 여기서는 뒤의 방법으로 유도한다. 작은 변형은 $$\mathbf q=(q_1,\dots,q_8)$$로 나타낸다.

$$M_{\mathbf q}=\begin{pmatrix}1+q_1&q_2&q_3\\q_4&1+q_5&q_6\\q_7&q_8&1\end{pmatrix}$$

$$M_{\mathbf q}$$가 옮긴 점의 $$x$$좌표는 $$\big((1+q_1)x+q_2y+q_3\big)/(q_7x+q_8y+1)$$이다. $$\mathbf q=0$$에서 미분하면 $$x$$좌표의 변화는 다음과 같고, $$y$$좌표도 같은 방법으로 구한다.

$$\begin{aligned}\delta_x&=q_1x+q_2y+q_3-x\,(q_7x+q_8y)\\[4pt]\delta_y&=q_4x+q_5y+q_6-y\,(q_7x+q_8y)\end{aligned}$$

변형한 $$T$$의 값은 $$T+T_x\delta_x+T_y\delta_y$$로 근사한다. $$T_x$$와 $$T_y$$는 $$T$$의 기울기이다. $$\mathbf q$$의 원소별로 묶으면 화소마다 다음 행이 생긴다. $$s=xT_x+yT_y$$이다.

$$\begin{aligned}\mathbf j^{\top}=(&xT_x,\ yT_x,\ T_x,\ xT_y,\\[4pt]&yT_y,\ T_y,\ -xs,\ -ys)\end{aligned}$$

$$N$$개 화소의 행을 모은 행렬을 $$J$$라고 하면 $$\Vert J\mathbf q-(V-T)\Vert^2$$을 가장 작게 하는 $$\mathbf q$$는 다음과 같다.

$$\mathbf q=(J^{\top}J)^{-1}J^{\top}(V-T)$$

$$T(M_{\mathbf q}\mathbf x)=I(H\mathbf x)$$에서 $$\mathbf x$$를 $$M_{\mathbf q}^{-1}\mathbf x$$로 바꾸면 $$T(\mathbf x)=I(HM_{\mathbf q}^{-1}\mathbf x)$$이다. 따라서 $$H$$를 $$HM_{\mathbf q}^{-1}$$로 바꾸고 다시 $$V$$를 읽는다.

이 방법을 inverse compositional이라고 한다(Baker와 Matthews, 2004). $$J$$가 $$T$$에서만 나오므로 $$(J^{\top}J)^{-1}J^{\top}$$을 한 번만 계산하면 된다. $$V$$를 변형하는 방법에서는 $$V$$의 기울기가 반복할 때마다 달라져서 $$J^{\top}J$$를 매번 다시 더해야 한다. 300×400 영상에서 두 방법을 구현해 시간을 재면 한 번 반복에 4.5ms와 13ms였다.

## 한 번에 구한 이동량

1차 근사의 오차를 1차원 신호로 계산한다. $$V(x)=T(x+d)$$이면 차이는 다음과 같다.

$$V-T=T'd+\frac{T''d^2}2+\frac{T'''d^3}6+\cdots$$

$$T'$$만 사용하면 둘째 항부터 오차가 된다. $$V'=T'+T''d+T'''d^2/2+\cdots$$이므로 두 기울기의 평균을 사용하면 둘째 항까지 같아진다.

$$\frac{T'+V'}2\,d=T'd+\frac{T''d^2}2+\frac{T'''d^3}4+\cdots$$

남는 오차는 $$-T'''d^3/12$$이다. 이 방법을 ESM(efficient second-order minimization)이라고 한다(Benhimane와 Malis, 2004). 주파수가 하나인 $$T=\cos\omega x$$에서는 한 번에 구한 이동량을 정확히 계산할 수 있다. 한 주기의 평균을 $$\langle\cdot\rangle$$로 쓰면 필요한 값은 다음과 같다.

$$\begin{gathered}\langle T'V\rangle=-\langle V'T\rangle=\frac{\omega}2\sin\omega d\\[4pt]\langle T'^2\rangle=\langle V'^2\rangle=\frac{\omega^2}2\\[4pt]\langle T'V'\rangle=\frac{\omega^2}2\cos\omega d\end{gathered}$$

최소 제곱식에 넣으면 $$T'$$만 사용한 결과 $$d_1$$과 평균을 사용한 결과 $$d_2$$가 나온다.

$$\begin{aligned}d_1&=\frac{\sin\omega d}{\omega}\approx d-\frac{\omega^2d^3}6\\[4pt]d_2&=\frac2\omega\,\frac{\sin\omega d}{1+\cos\omega d}\\[4pt]&=\frac2\omega\tan\frac{\omega d}2\approx d+\frac{\omega^2d^3}{12}\end{aligned}$$

$$d_1$$은 실제보다 작고 $$d_2$$는 크다. 반복해서 0에 가까워지려면 남은 오차가 처음보다 작아야 하므로, 이동량이 각각 파장의 0.5배와 0.37배보다 작아야 한다.

{% include plot.html src="align/step" w=736 h=290 mw=350 mh=540 alt="첫 그래프는 이동량에 따라 한 번에 구한 이동량. 한쪽 기울기를 쓰면 실제보다 작고 평균 기울기를 쓰면 크다. 둘째 그래프는 반복 횟수에 따른 모서리 오차. 평균 기울기를 쓴 결과가 가장 빨리 줄어든다" text="둘째 그래프는 고양이 사진을 homography 9개로 6화소씩 어긋나게 한 결과의 중앙값이다." %}

사진에는 여러 주파수가 섞여 있어 평균 기울기의 효과가 뚜렷하다. 6화소 어긋난 상태에서 한 번 반복하면 오차가 3.4화소와 1.0화소로 다르다. 그러나 0.02화소까지 줄이는 데 필요한 횟수는 4번과 3번이다. 평균 기울기는 $$J^{\top}J$$를 매번 계산해야 하므로 전체 시간은 inverse compositional이 짧다.

오차가 작아진 뒤에는 두 방법의 속도가 같다. 이때는 1차 근사보다 중앙 차분의 오차가 크기 때문이다. 중앙 차분으로 구한 기울기는 실제의 $$\sin\omega/\omega$$배여서 이동량을 $$\omega^2/6$$의 비율만큼 크게 구한다. 고양이 사진에서 이 비율을 homography의 8개 방향에 대해 계산하면 1.7%에서 16%까지이다. 한 번 반복할 때마다 오차가 10분의 1 정도로 줄어드는 이유이다.

## 잡음이 있으면 반복이 늘어난다

$$T$$에 표준편차 $$\sigma$$인 잡음이 있으면 중앙 차분으로 구한 $$T_x$$와 $$T_y$$에도 분산이 $$\sigma^2/2$$인 잡음이 들어간다. $$J^{\top}J$$는 기울기를 제곱해서 더한 값이므로 이만큼 커진다. $$J^{\top}(V-T)$$에서는 $$V$$의 잡음이 $$T$$의 잡음과 독립이어서 평균이 커지지 않는다. 기울기 제곱 $$T_x^2+T_y^2$$의 평균을 $$g^2$$이라고 하면, 이동만 구할 때 한 번에 움직이는 비율과 남는 비율은 다음과 같다.

$$\begin{gathered}\frac{g^2/2}{g^2/2+\sigma^2/2}=\frac{g^2}{g^2+\sigma^2}\\[4pt]1-\frac{g^2}{g^2+\sigma^2}=\frac{\sigma^2}{\sigma^2+g^2}\end{gathered}$$

고양이 사진의 $$g$$는 3.0이다. 1화소 옮긴 영상에 잡음을 2, 5, 10단계 넣고 한 번 반복하면 0.35, 0.77, 0.93화소가 남았다. 식의 값은 0.31, 0.74, 0.92이다. Homography를 구할 때는 무늬가 적은 부분에서 정해지는 방향이 더 느리다. 하늘이 넓은 나무 사진에 잡음을 2단계만 넣어도 10화소의 오차가 20번 뒤에 2.0화소 남는다.

{% include plot.html src="align/smooth" w=736 h=270 mw=350 mh=300 alt="나무 사진에서 반복 횟수에 따른 모서리 오차. 그대로 맞추면 20번 뒤에도 2화소가 남고, 표준편차 1로 흐리게 한 뒤에는 8번, 표준편차 2로 흐리게 한 뒤에는 4번 만에 0.1화소가 된다" text="나무 사진에 잡음을 2단계 넣고 homography 12개로 10화소씩 어긋나게 한 결과의 중앙값이다." %}

표준편차 $$b$$인 [Gaussian filter](/영상처리/2023/05/10/Gaussian-Filter/)를 적용하면 기울기의 잡음 분산이 $$\sigma^2/8\pi b^4$$으로 줄어든다. $$b=1$$이면 적용하기 전의 12.6분의 1이다. 두 영상에 같은 필터를 적용하고 맞추면 8번 만에 0.1화소가 되었다. $$b=2$$이면 더 빠르지만 마지막 오차가 0.062화소에서 0.071화소로 커진다. 고주파의 무늬도 함께 없어지기 때문이다. $$b=1$$로 흐리게 한 나무 사진은 평균 36화소 어긋나게 한 24번도 [피라미드](/영상처리/2023/07/12/Image-Pyramid/) 없이 모두 맞췄다.

## 밝기가 다른 경우

위치가 정확히 맞아도 밝기가 $$V=\alpha T+\beta$$로 다르면 구한 $$\mathbf q$$가 0이 아니다.

$$\mathbf q=(J^{\top}J)^{-1}J^{\top}\big((\alpha-1)T+\beta\big)$$

$$T$$가 $$J$$의 열과 직교하지 않아서 밝기의 변화 일부를 변형으로 설명하기 때문이다. 고양이 사진에서 $$\alpha=1.05$$를 넣으면 모서리가 1.68화소 어긋난다. 이를 막으려면 반복할 때마다 $$V$$의 평균과 표준편차를 $$T$$에 맞춘다. 맞춘 영상을 $$\hat V$$, $$T$$의 표준편차를 $$\sigma_T$$, 두 영상의 상관 계수를 $$\rho$$라고 하면 제곱 오차는 다음과 같다.

$$\Vert\hat V-T\Vert^2=2N\sigma_T^2\,(1-\rho)$$

곧 [상관 계수](/영상처리/2023/08/20/Template-Matching/)를 가장 크게 하는 것과 같다. 이 기준을 ECC(enhanced correlation coefficient)라고 하고(Evangelidis와 Psarakis, 2008), OpenCV의 `findTransformECC`가 이를 구현한 함수이다. 표는 잡음을 2단계 넣고 homography 16개로 3화소 정도 어긋나게 한 뒤 맞춘 결과의 모서리 오차이다.

| 배율, 더한 값 | 무시 | 맞춤 |
|---|---|---|
| 1.00, 0 | 0.036 | 0.036 |
| 1.05, 0 | 1.68 | 0.036 |
| 1.20, −10 | 5.71 | 0.036 |
| 0.80, 25 | 3.34 | 0.036 |

배율을 최소 제곱으로 구해서 나누는 방법도 있지만 잡음이 있으면 정확하지 않다. $$T$$의 잡음 때문에 배율이 실제의 $$\sigma_T^2/(\sigma_T^2+\sigma^2)$$배로 구해지고, 이 차이가 위의 식을 거쳐 위치 오차가 된다. 절반으로 줄인 고양이 사진에 잡음을 5단계 넣으면 배율은 0.7% 틀리고 모서리는 0.04화소 치우친다. 실제로 맞춘 결과도 표준편차로 맞추면 0.039화소, 최소 제곱으로 구하면 0.059화소였다.

## 정확도의 한계

### 잡음

두 영상의 잡음이 독립이면 $$V-T$$의 잡음 분산은 $$2\sigma^2$$이고, $$\mathbf q$$의 공분산은 $$2\sigma^2(J^{\top}J)^{-1}$$이다. 화소의 위치 오차 $$(\delta_x,\delta_y)$$에 기울기를 곱한 값 $$T_x\delta_x+T_y\delta_y$$는 $$\mathbf j^{\top}\mathbf q$$이다. 이 값의 제곱을 전체 화소에서 평균하면 사진의 내용과 관계없는 값이 된다. $$P$$는 매개변수의 수이고 homography에서는 8이다.

$$\begin{aligned}\frac1N\,\mathrm E\,\Vert J\mathbf q\Vert^2&=\frac{2\sigma^2}N\operatorname{tr}\!\left[J(J^{\top}J)^{-1}J^{\top}\right]\\[4pt]&=\frac{2\sigma^2P}N\end{aligned}$$

$$g$$로 나누면 기울기 방향의 위치 오차 $$\varepsilon$$이 된다.

$$\varepsilon=\frac{\sigma}g\sqrt{\frac{2P}N}$$

300×400 영상에서 잡음이 2단계이면 0.008화소이다. 표는 고양이 사진으로 12번씩 확인한 결과이다. 그대로 맞추면 잡음이 클 때 기울기에 들어간 잡음의 영향이 더해져 식보다 커진다. $$b=1$$로 흐리게 한 뒤에는 식에 가까워진다.

| 잡음 | 식 | 그대로 | 흐리게 |
|---|---|---|---|
| 2 | 0.0078 | 0.0098 | 0.0073 |
| 5 | 0.0195 | 0.0385 | 0.0207 |
| 10 | 0.0390 | 0.2233 | 0.0498 |

### 보간

화소가 많으면 잡음보다 보간의 오차가 커진다. 소수 좌표의 값은 이웃 화소에 가중치를 곱해 더한 값이다. 소수 부분이 $$\tau$$일 때 $$m$$번째 이웃의 가중치를 $$w_m$$이라고 하면, 주파수 $$\omega$$인 신호를 읽은 결과에는 $$\sum_m w_me^{i\omega m}$$이 곱해진다. 이 값의 편각을 $$\omega$$로 나눈 값이 실제로 읽은 위치이다. 가중치를 확률로 보고 로그를 전개하면 읽은 위치는 다음과 같다.

$$\begin{gathered}\kappa_1-\frac{\omega^2\kappa_3}6+\cdots\\[4pt]\kappa_1=\mu_1,\qquad\kappa_3=\mu_3-3\mu_1\mu_2+2\mu_1^3\end{gathered}$$

$$\mu_n=\sum_m m^nw_m$$이다. Bilinear 보간은 1일 확률이 $$\tau$$인 경우와 같아서 $$\kappa_1=\tau$$이고 $$\kappa_3$$는 다음 값이다.

$$k=\tau(1-\tau)(1-2\tau)$$

[Bicubic 보간](/영상처리/2023/06/21/Interpolation-and-Resizing/)의 상수가 $$-1/2$$이면 $$\mu_1=\tau$$, $$\mu_2=\tau^2$$, $$\mu_3=\tau^3+k$$이다. 식에 넣으면 $$\kappa_3$$가 bilinear와 똑같이 $$k$$가 된다. OpenCV의 `INTER_CUBIC`은 상수가 $$-3/4$$이고 $$\kappa_1=\tau+k/2$$이다. 직선도 정확히 보간하지 못한다는 뜻이다.

정렬은 읽은 위치가 실제 위치와 같아지는 이동량을 찾는다. 따라서 구한 이동량은 bilinear와 상수가 $$-1/2$$인 bicubic에서 $$\omega^2k/6$$만큼, `INTER_CUBIC`에서 대략 $$-k/2$$만큼 치우친다. $$k/2$$의 최댓값은 0.048이고 주파수와 관계가 없다.

{% include plot.html src="align/bias" w=736 h=290 mw=350 mh=540 alt="고양이와 나무 사진에서 이동량의 소수 부분에 따른 치우침. bilinear와 상수가 -0.5인 cubic은 같은 곡선을 따르고 최대 0.003화소와 0.013화소이다. 상수가 -0.75인 cubic은 최대 0.044화소와 0.031화소이다" text="선은 식이고 점은 측정값이다. \( \omega^2 \)에는 2차 차분과 1차 차분의 제곱합의 비를 넣었다. 고양이는 0.19, 나무는 0.83이다. 상수가 -0.75인 식에는 \( \omega^2\kappa_3/6 \)도 더했다." %}

Bicubic은 bilinear보다 영상을 덜 흐리게 하지만 이동량의 치우침은 줄이지 못한다. OpenCV 4.10에서 homography 24개를 잡음 없이 구하면 모서리 오차가 bilinear 0.020화소, `INTER_CUBIC` 0.027화소였다. [B-spline 보간](/영상처리/2023/07/03/B-Spline-Interpolation/)으로 읽으면 0.005화소로 줄어든다. 재료의 변형을 영상으로 측정하는 분야에서도 보간 때문에 생기는 주기적인 치우침이 알려져 있다(Schreier 외, 2000).

## 코드

밝기와 homography가 다른 두 영상을 만들고 직접 구현한 함수와 `findTransformECC`를 비교했다. 출력은 네 모서리의 오차이고 단위는 화소이다.

```python
import cv2
import numpy as np


def grid(h, w):
    y, x = np.mgrid[:h, :w].astype(np.float64)
    return x - (w - 1) / 2, y - (h - 1) / 2


def matrix(p):
    return np.array([[1 + p[0], p[1], p[2]],
                     [p[3], 1 + p[4], p[5]],
                     [p[6], p[7], 1]])


def warp(img, H, h, w):
    x, y = grid(h, w)
    d = H[2, 0] * x + H[2, 1] * y + H[2, 2]
    u = (H[0, 0] * x + H[0, 1] * y + H[0, 2]) / d
    v = (H[1, 0] * x + H[1, 1] * y + H[1, 2]) / d
    u += (img.shape[1] - 1) / 2
    v += (img.shape[0] - 1) / 2
    return cv2.remap(img, u.astype(np.float32), v.astype(np.float32),
                     cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def align(T, I, n_iter=15, gain=True):
    h, w = T.shape
    x, y = grid(h, w)
    gy, gx = np.gradient(T.astype(np.float64))
    q = gx * x + gy * y
    J = np.stack([gx * x, gx * y, gx, gy * x, gy * y, gy,
                  -q * x, -q * y], 2)
    s = np.s_[2:-2, 2:-2]
    J, t = J[s].reshape(-1, 8), T[s].ravel().astype(np.float64)
    P = np.linalg.solve(J.T @ J, J.T)  # 반복하는 동안 변하지 않는다
    H = np.eye(3)
    for _ in range(n_iter):
        v = warp(I, H, h, w)[s].ravel()
        if gain:  # 평균과 표준편차를 기준 영상에 맞춘다
            v = (v - v.mean()) / v.std() * t.std() + t.mean()
        H = H @ np.linalg.inv(matrix(P @ (v - t)))
        H /= H[2, 2]
    return H


def corner_error(A, B, h, w):
    c = np.float64([[-w, -h], [w, -h], [w, h], [-w, h]])[:, None] / 2
    d = cv2.perspectiveTransform(c, A) - cv2.perspectiveTransform(c, B)
    return np.sqrt((d ** 2).sum(2).mean())


# 960x960 사진의 좌표에서 두 영상을 만들고 2x2 평균으로 줄인다
src = cv2.imread("cat.webp", cv2.IMREAD_GRAYSCALE).astype(np.float32)
src = cv2.GaussianBlur(src, (0, 0), 1.0)
H0 = np.array([[1.006, -0.012, 3.4],
               [0.010, 0.997, -2.2],
               [2e-5, 1e-5, 1]])
h, w = 300, 400
S = np.diag([2, 2, 1.0])


def render(H):
    big = warp(src, S @ H @ np.linalg.inv(S), 2 * h, 2 * w)
    return cv2.resize(big, (w, h), interpolation=cv2.INTER_AREA)


rng = np.random.default_rng(0)
T = render(np.eye(3)) + rng.normal(0, 2, (h, w)).astype(np.float32)
I = 1.05 * render(H0) + 3 + rng.normal(0, 2, (h, w)).astype(np.float32)
truth = np.linalg.inv(H0)

T = T[20:-20, 20:-20]  # 영상 바깥을 읽지 않도록 안쪽만 맞춘다
h, w = T.shape

print("정렬 전       %.3f" % corner_error(np.eye(3), truth, h, w))
for gain, name in ((False, "밝기를 무시"), (True, "밝기를 맞춤")):
    H = align(T, I, gain=gain)
    print(name, "  %.3f" % corner_error(H, truth, h, w))


def center(img):
    return np.array([[1, 0, (img.shape[1] - 1) / 2],
                     [0, 1, (img.shape[0] - 1) / 2], [0, 0, 1]])


stop = (cv2.TERM_CRITERIA_COUNT, 50, 0)
for size in (1, 5):
    H = (center(I) @ np.linalg.inv(center(T))).astype(np.float32)
    _, H = cv2.findTransformECC(T, I, H, cv2.MOTION_HOMOGRAPHY, stop,
                                None, size)
    H = np.linalg.inv(center(I)) @ H @ center(T)
    print("ECC, 필터 %d   %.3f" % (size, corner_error(H, truth, h, w)))
```

```
정렬 전       4.519
밝기를 무시   0.633
밝기를 맞춤   0.031
ECC, 필터 1   0.027
ECC, 필터 5   0.043
```

`findTransformECC`는 맞추기 전에 두 영상을 흐리게 한다. 마지막 인자가 그 필터의 크기이고 기본값은 5이다. 잡음이 2단계인 이 예에서는 1로 두는 편이 정확했다.

## 특징 맵으로 비교할 때

기준 영상과 비교해 결함을 찾는 모델에서는 화소 대신 신경망의 특징을 빼기도 한다. 이때 필요한 정렬의 정확도를 확인했다. 고양이 사진을 여러 거리만큼 어긋나게 하고, 표준편차가 3화소이고 깊이가 18단계인 점을 열 곳에 하나씩 넣었다. 점이 있는 곳의 차이를 점이 없을 때 생기는 가장 큰 차이로 나눈 값이 1보다 크면 점을 찾을 수 있다.

{% include plot.html src="align/feature" w=736 h=290 mw=350 mh=310 alt="어긋난 거리에 따라 결함의 차이를 정상 부분의 가장 큰 차이로 나눈 값. 화소 차이는 4.6에서 시작해 1화소에서 0.65로 내려가고, layer2 특징은 1화소까지 1.7이고 4화소에서 1이 된다" text="점 열 곳과 두 방향으로 어긋나게 한 결과의 중앙값이다." %}

화소 차이의 비는 4.6에서 시작해 0.25화소에서 2.4, 1화소에서 0.65가 된다. ResNet-50 layer2의 특징은 1화소까지 1.7로 일정하고 4화소에서 1에 가까워진다. 0.4화소보다 정확하게 맞출 수 있으면 화소 차이가 유리하고, 그렇지 않으면 특징 차이가 유리하다. Layer3의 비는 처음부터 1.1이었다. 특징을 쓰더라도 정렬이 필요 없는 것은 아니며, 허용되는 오차는 층의 stride보다 작다.

## 정리

두 영상을 $$b=1$$ 정도로 흐리게 하고, 평균과 표준편차를 맞추면서 inverse compositional 방법으로 반복하면 된다. 영상을 읽을 때는 bilinear나 B-spline을 쓰고 `INTER_CUBIC`은 피한다. 화소가 많으면 잡음에 의한 오차는 0.01화소 아래로 내려가므로, 이보다 큰 오차가 남으면 밝기 차이와 보간을 먼저 확인하는 것이 좋다.

## 참고 문헌

- S. Baker, I. Matthews, Lucas-Kanade 20 Years On: A Unifying Framework, IJCV 56(3), 2004
- S. Benhimane, E. Malis, Real-time Image-based Tracking of Planes using Efficient Second-order Minimization, IROS, 2004
- G. D. Evangelidis, E. Z. Psarakis, Parametric Image Alignment Using Enhanced Correlation Coefficient Maximization, IEEE TPAMI 30(10), 2008
- H. W. Schreier, J. R. Braasch, M. A. Sutton, Systematic Errors in Digital Image Correlation Caused by Intensity Interpolation, Optical Engineering 39(11), 2000
