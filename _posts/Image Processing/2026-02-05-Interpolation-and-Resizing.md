---
layout: post
title: "[영상처리] 보간과 리사이즈"
date: 2026-02-05 22:51:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Interpolation
  - Image Resizing
excerpt: "보간의 오차를 주파수별로 유도하고 bicubic의 상수가 -0.5와 -0.75일 때를 비교했다. bilinear 보간을 N번 반복하면 분산이 N/6인 Gaussian filter를 적용한 것과 거의 같다."
math: true
---

## 소개

사진을 30도씩 12번 돌리면 원래 방향으로 돌아온다. 하지만 돌릴 때마다 화소의 값을 보간으로 새로 구하므로 결과는 원본과 다르다. 아래 그림은 세 가지 보간으로 같은 과정을 거친 결과이다.

{% include plot.html src="interpolation/rotate" w=736 h=215 mw=350 mh=400 alt="고양이 얼굴의 원본과 30도씩 12번 돌린 세 결과. bilinear는 눈과 수염이 흐려지고, OpenCV의 bicubic은 윤곽이 원본보다 진해지고, cubic spline은 원본과 거의 같다" text="30도씩 12번 돌린 사진의 일부. 원본과 비교한 PSNR은 bilinear 34.0dB, bicubic 40.1dB, cubic spline 45.5dB이다." %}

Bilinear는 흐려졌고 OpenCV의 bicubic은 윤곽이 원본보다 진해졌다. 이 글에서는 보간의 오차를 주파수별로 유도해 두 결과를 설명한다. 확인한 내용은 다음과 같다.

1. OpenCV와 PyTorch의 bicubic은 기울기가 일정한 신호도 정확하게 보간하지 못한다. 주기가 16픽셀보다 긴 성분에서는 bilinear보다 오차가 크다.
2. Bilinear 보간을 $$N$$번 반복한 결과는 분산이 $$N/6$$인 Gaussian filter의 결과와 거의 같다. 12번이면 $$\sigma=1.41$$이다.
3. OpenCV의 bicubic은 반복할수록 중간 주파수의 진폭이 커진다. 12번 돌리면 0.18 cycles/pixel에서 1.29배가 된다.
4. 영상을 8배로 늘릴 때 `cv2.resize`와 `cv2.warpAffine`의 결과는 3.5픽셀 어긋난다. 픽셀 좌표를 정하는 방법이 다르기 때문이다.

영상을 줄일 때 생기는 문제는 [표본화와 Aliasing](/영상처리/2026/01/07/Sampling-and-Aliasing/)에서 다루었다. 여기서는 영상을 늘리거나 옮기는 경우를 다룬다.

## 보간은 합성곱

화소의 값 $$x[n]$$에서 정수가 아닌 위치 $$t$$의 값을 구하는 식은 대부분 다음 형태이다.

$$\hat x(t)=\sum_nx[n]\,h(t-n)$$

$$h$$를 보간 kernel이라고 한다. $$h(0)=1$$이고 나머지 정수에서 $$h=0$$이면 화소의 위치에서 원래 값이 그대로 나온다. Nearest의 kernel은 폭이 1인 상자이고 bilinear의 kernel은 폭이 2인 삼각형이다. 영상에는 가로와 세로로 나누어 적용한다.

오차를 구하기 위해 주파수가 $$u$$인 신호 $$x[n]=e^{i2\pi un}$$을 넣는다.

$$\begin{aligned}\hat x(t)&=\sum_ne^{i2\pi un}\,h(t-n)\\[4pt]&=e^{i2\pi ut}\sum_nh(t-n)\,e^{-i2\pi u(t-n)}\end{aligned}$$

마지막 합은 $$t$$에 대해 주기가 1인 함수이므로 푸리에 급수로 나타낼 수 있다. $$k$$번째 계수는 다음과 같다. $$H$$는 $$h$$의 푸리에 변환이다.

$$\begin{aligned}c_k&=\int_0^1\sum_nh(t-n)\,e^{-i2\pi u(t-n)}\,e^{-i2\pi kt}\,dt\\[4pt]&=\int_{-\infty}^{\infty}h(t)\,e^{-i2\pi(u+k)t}\,dt\\[4pt]&=H(u+k)\end{aligned}$$

따라서 보간한 신호에는 주파수가 $$u+k$$인 성분이 함께 들어 있다.

$$\hat x(t)=\sum_kH(u+k)\,e^{i2\pi(u+k)t}$$

원래 신호 $$e^{i2\pi ut}$$와의 차이를 제곱하고 위치 $$t$$에 대해 평균하면 Parseval 등식에 따라 각 성분의 제곱을 더한 값이 된다.

$$E(u)=\vert1-H(u)\vert^2+\sum_{k\ne0}\vert H(u+k)\vert^2$$

첫 항은 진폭이 달라져서 생기는 오차이다. $$H(u)$$가 1보다 작으면 흐려지고 1보다 크면 진해진다. 둘째 항은 원래 신호에 없던 높은 주파수이고, 확대한 영상에서 계단이나 격자 무늬로 보인다. 두 항이 모두 0이 되는 kernel은 sinc이지만 길이가 무한하다. 실제로는 짧은 kernel을 쓰고 $$E(u)$$를 줄이는 방향으로 모양을 정한다.

## Bicubic kernel의 유도

Keys는 1981년 논문에서 폭이 4인 3차 다항식 kernel을 유도했다. 좌우 대칭이므로 $$0\le x<1$$과 $$1\le x<2$$의 다항식 두 개를 정하면 되고 계수는 8개이다. 조건은 다음과 같이 7개이다.

- $$h(0)=1$$이고, 두 다항식 모두 $$x=1$$에서 0이고, $$h(2)=0$$이다 (4개).
- 1차 미분이 $$x=0,1,2$$에서 연속이다 (3개).

조건이 하나 모자라므로 $$a=h'(1)$$을 남겨 둔다. 첫 구간에서는 $$h(0)=1$$, $$h'(0)=0$$이므로 $$h(x)=px^3+qx^2+1$$이다. $$h(1)=0$$과 $$h'(1)=a$$를 넣으면 $$p+q=-1$$, $$3p+2q=a$$이고, $$p=a+2$$, $$q=-(a+3)$$이 나온다. 둘째 구간은 $$x=1$$에서 0이고, $$x=2$$에서 값과 미분이 모두 0이다. 이 조건과 $$h'(1)=a$$를 만족하는 3차식은 하나이다. 두 구간을 합치면 다음과 같다.

$$\begin{aligned}0\le x<1:\;\;&h=(a+2)x^3-(a+3)x^2+1\\[4pt]1\le x<2:\;\;&h=a\,(x-1)(x-2)^2\end{aligned}$$

$$x\ge2$$에서는 0이고, $$x<0$$에서는 $$h(x)=h(-x)$$이다.

$$a$$는 부드러운 신호의 오차로 정할 수 있다. $$0\le t<1$$인 위치에서는 화소 $$n=-1,0,1,2$$의 가중치 $$w_n=h(t-n)$$을 쓴다. 가중치의 합은 $$a$$와 관계없이 1이다. 신호를 $$t$$에서 Taylor 전개하면 오차는 다음과 같다.

$$\begin{aligned}\hat x(t)-x(t)&=x'(t)\,m_1+\frac{x''(t)}2\,m_2+\cdots\\[4pt]m_j&=\sum_n(n-t)^j\,w_n\end{aligned}$$

위의 kernel을 넣어 정리하면 두 값이 모두 $$2a+1$$을 인수로 갖는다.

$$\begin{aligned}m_1&=(2a+1)\,t(1-t)(2t-1)\\[4pt]m_2&=4(2a+1)\,t^2(1-t)^2\end{aligned}$$

$$a=-1/2$$이면 두 항이 없어지고 2차 함수까지 정확하게 보간한다. Keys가 고른 값이고 Pillow의 `BICUBIC`이 이 값을 쓴다. OpenCV의 `INTER_CUBIC`과 PyTorch의 기본 bicubic은 $$a=-3/4$$이다. 이 값에서는 $$x=1$$의 2차 미분이 연속이지만 $$m_1$$이 0이 아니다. 기울기가 1인 신호를 두 배로 늘리면 $$t$$는 1/4과 3/4이고 $$m_1$$은 3/64과 -3/64이다. 이웃한 값의 차이가 0.5로 일정하지 않고 0.594와 0.406이 번갈아 나온다.

{% include plot.html src="interpolation/ramp" w=736 h=215 mw=350 mh=400 alt="완만한 곡면의 밝기와 8배로 늘린 결과의 기울기. bilinear는 원래 화소 크기의 칸이 보이고, a가 -0.75인 bicubic은 진한 격자 무늬가 나타나고, a가 -0.5인 bicubic은 매끄럽다" text="완만한 곡면을 8배로 늘리고 구한 기울기의 크기. 색이 진할수록 기울기가 크다." %}

8배로 늘리면 기울기가 원래 값의 0.75배에서 1.41배까지 변한다. $$a=-1/2$$에서는 변하지 않는다.

3차 B-spline을 쓰는 방법도 있다. B-spline은 2차 미분까지 연속이지만 정수에서의 값이 1/6, 2/3, 1/6이어서 화소의 값을 그대로 지나지 않는다. 그래서 $$x[n]$$ 대신 다음 식을 만족하는 $$c[n]$$을 먼저 구하고 B-spline을 적용한다.

$$\frac{c[n-1]+4\,c[n]+c[n+1]}6=x[n]$$

푸리에 변환하면 $$C(u)=3X(u)/(2+\cos2\pi u)$$이고, 전체 과정은 다음 응답을 가진 보간과 같다. `scipy.ndimage`의 기본 설정이 이 방법이다.

$$H(u)=\left(\frac{\sin\pi u}{\pi u}\right)^4\frac3{2+\cos2\pi u}$$

## 주파수별 오차

{% include plot.html src="interpolation/kernel" w=736 h=310 mw=350 mh=580 alt="네 가지 보간 kernel의 모양과 주파수에 따른 보간 오차. 낮은 주파수에서 a가 -0.75인 bicubic의 오차는 bilinear보다 크고, spline과 a가 -0.5인 bicubic의 오차는 훨씬 작다" text="보간 kernel과 \(\sqrt{E(u)}\). 두 축 모두 로그 눈금이다." %}

$$\sqrt{E(u)}$$를 신호의 진폭에 대한 비율(%)로 나타내면 다음과 같다.

| $$u$$ | 0.05 | 0.1 | 0.2 | 0.3 | 0.4 |
|---|---|---|---|---|---|
| nearest | 9.1 | 18 | 36 | 53 | 70 |
| bilinear | 0.90 | 3.6 | 14 | 30 | 50 |
| $$a=-1/2$$ | 0.039 | 0.37 | 4.1 | 16 | 39 |
| $$a=-3/4$$ | 1.1 | 2.2 | 1.7 | 8.9 | 34 |
| Lanczos3 | 0.38 | 0.44 | 1.7 | 1.6 | 25 |
| spline | 0.002 | 0.029 | 0.63 | 4.9 | 24 |

낮은 주파수에서는 Taylor 전개로 값을 구할 수 있다. Bilinear는 $$m_1=0$$, $$m_2=t(1-t)$$이므로 오차가 $$x''t(1-t)/2$$이고, 제곱해 평균하면 $$u^2$$에 비례한다. $$a=-3/4$$은 $$m_1$$이 남아 있어 $$u$$에 비례한다.

$$\begin{aligned}\text{bilinear}:\quad&\frac{(2\pi u)^2}{\sqrt{120}}=3.60\,u^2\\[4pt]a=-\tfrac34:\quad&\frac{2\pi u}{2\sqrt{210}}=0.217\,u\end{aligned}$$

두 곡선은 $$u=0.062$$에서 만난다. 주기가 약 16픽셀이다. 이보다 완만한 성분은 bilinear가 더 정확하고, 빠르게 변하는 성분은 bicubic이 더 정확하다.

사진에서는 높은 주파수가 결과를 정한다. 나무 사진을 1/8로 줄여 입력을 만들고, 부분 픽셀만큼 옮긴 값을 보간으로 구해 원본에서 직접 만든 값과 비교했다. 단위는 dB이다.

| 이동 (픽셀) | 1/4 | 1/2 |
|---|---|---|
| nearest | 43.0 | 37.6 |
| bilinear | 46.1 | 44.0 |
| $$a=-1/2$$ | 47.5 | 45.3 |
| $$a=-3/4$$ | 47.6 | 45.4 |
| Lanczos3 | 47.7 | 45.4 |
| spline | 47.7 | 45.5 |

Bilinear와 나머지의 차이는 1dB 이상이지만 두 bicubic은 거의 같다. 이 사진의 파워 스펙트럼과 $$E(u)$$로 계산하면, 가로나 세로 주파수가 0.2를 넘는 성분은 에너지의 2%인데 보간 오차의 96% 이상이 여기서 나온다.

$$a$$의 차이는 완만하게 변하는 값을 늘릴 때 나타난다. 진폭이 100인 사인파 곡면을 4배로 늘리고 실제 값과 비교한 rms 오차이다.

| 주기 (픽셀) | 8 | 16 | 32 | 64 |
|---|---|---|---|---|
| OpenCV linear | 5.23 | 1.35 | 0.34 | 0.09 |
| OpenCV cubic | 2.10 | 1.06 | 0.51 | 0.25 |
| Pillow bicubic | 0.65 | 0.06 | 0.007 | 0.001 |

주기가 32픽셀 이상이면 OpenCV의 bicubic이 bilinear보다 부정확하다.

## 반복한 보간

보간한 결과를 다시 보간하면 오차가 더해진다. Bilinear에서 위치 $$t$$의 값은 화소 0과 1에 $$1-t$$와 $$t$$를 곱해 더한 것이다. 이 가중치의 평균 위치는 $$t$$이고 분산은 다음과 같다.

$$(1-t)\,t^2+t\,(1-t)^2=t(1-t)$$

$$t$$가 0과 1 사이에 고르게 퍼져 있으면 평균은 $$\int_0^1t(1-t)dt=1/6$$이다. [Gaussian Filter](/영상처리/2026/01/27/Gaussian-Filter/)에서 본 것처럼 kernel을 여러 번 적용하면 분산이 더해지고 모양은 Gaussian에 가까워진다. 따라서 $$N$$번 반복한 결과는 다음 $$\sigma$$의 Gaussian filter를 적용한 것과 비슷하다.

$$\sigma=\sqrt{\frac N6}$$

12번이면 1.41이다. 고양이 사진을 bilinear로 12번 돌린 결과는 원본과 34.0dB이고, 원본에 $$\sigma=1.41$$인 Gaussian filter를 적용한 결과와는 65.9dB이다.

다른 kernel은 주파수별로 계산한다. $$\hat x(t)$$의 식에서 $$k\ne0$$인 항은 $$t$$에 따라 위상이 바뀌므로, $$t$$가 고르게 퍼져 있으면 평균이 0이 된다. 남는 것은 $$H(u)$$를 곱한 원래 성분이다. $$N$$번 반복하면 진폭은 $$H(u)^N$$배가 된다.

{% include plot.html src="interpolation/repeat" w=736 h=300 mw=350 mh=290 alt="12번 돌린 뒤 주파수별 진폭의 비. bilinear는 주파수가 커지면 빠르게 작아지고, a가 -0.75인 bicubic은 0.18에서 1.29까지 커졌다가 작아진다. 측정한 점이 계산한 곡선과 일치한다" text="무작위 영상을 12번 돌린 뒤의 진폭 비. 점은 측정한 값이고 선은 \(H\)로 계산한 값이다." %}

$$a=-3/4$$의 응답은 $$u$$가 0.23보다 작으면 1보다 크다. 한 번에는 최대 1.015배여서 눈에 띄지 않지만 12번 돌리면 1.29배가 된다. 첫 그림에서 윤곽이 진해진 이유이다. 작은 $$u$$에서 $$H(u)\approx1-2\pi^2u^2\mu$$이고 $$\mu$$는 kernel의 2차 모멘트이다. Bicubic의 $$\mu$$는 다음과 같다.

$$\mu=\int x^2h(x)\,dx=\frac{4a+2}{15}$$

$$a=-1/2$$이면 0이고 $$a=-3/4$$이면 $$-1/15$$이다. 음수이면 낮은 주파수의 진폭이 커진다. 사진을 12번 돌려 원본과 비교한 PSNR(dB)은 다음과 같다.

| 보간 | 고양이 | 나무 |
|---|---|---|
| nearest | 35.7 | 37.4 |
| bilinear | 34.0 | 35.3 |
| $$a=-1/2$$ | 40.8 | 38.4 |
| $$a=-3/4$$ | 40.1 | 39.4 |
| Lanczos3 | 45.7 | 41.5 |
| spline | 45.5 | 41.0 |

Nearest는 값을 섞지 않으므로 여러 번 반복해도 흐려지지 않는다. 대신 화소가 조금씩 다른 위치로 옮겨져 윤곽이 거칠어진다.

## 픽셀 좌표

영상을 $$s$$배로 늘릴 때 출력의 $$i$$번째 픽셀이 입력의 어느 위치에 해당하는지는 좌표를 정하는 방법에 따라 다르다. 픽셀을 폭이 1인 칸으로 보면 $$i$$번째 픽셀의 중심은 칸의 왼쪽 끝에서 $$i+1/2$$만큼 떨어져 있다. 양 끝을 맞추어 늘리면 다음 관계가 된다.

$$\begin{aligned}i_{out}+\tfrac12&=s\left(i_{in}+\tfrac12\right)\\[4pt]i_{in}&=\frac{i_{out}+1/2}s-\frac12\end{aligned}$$

`cv2.resize`, Pillow, PyTorch의 `align_corners=False`가 이 식을 쓴다. `align_corners=True`는 첫 픽셀과 마지막 픽셀의 중심을 맞춘다. 입력의 길이가 $$n$$이면 $$i_{in}=i_{out}(n-1)/(sn-1)$$이다. `cv2.warpAffine`에 배율만 있는 행렬을 넣으면 첫 픽셀의 중심만 맞추어 $$i_{in}=i_{out}/s$$가 된다.

{% include plot.html src="interpolation/grid" w=736 h=230 mw=350 mh=230 alt="픽셀 4개를 8개로 늘릴 때 출력 픽셀이 입력에서 읽는 위치. resize는 칸 안에 고르게 놓이고, align_corners=True는 첫 픽셀과 마지막 픽셀의 중심을 지나고, warpAffine은 첫 중심에서 반 픽셀 간격으로 놓여 마지막 점이 영상의 끝에 있다" text="픽셀 4개를 8개로 늘릴 때 출력의 각 픽셀이 읽는 입력의 위치." %}

길이가 16인 입력의 5번 픽셀이 출력에서 놓이는 위치는 다음과 같다.

| 배율 | 2 | 4 | 8 |
|---|---|---|---|
| `cv2.resize` | 10.5 | 21.5 | 43.5 |
| `align_corners=True` | 10.3 | 21.0 | 42.3 |
| `cv2.warpAffine` | 10 | 20 | 40 |

`resize`와 `warpAffine`의 차이는 위치와 관계없이 $$(s-1)/2$$픽셀이다. `align_corners=True`와의 차이는 가운데에서 0이고 양 끝에서 $$(s-1)/2$$픽셀로 가장 크다. `warpAffine`의 결과를 `resize`와 맞추려면 행렬의 이동 성분에 $$(s-1)/2$$를 넣는다.

Nearest로 줄일 때도 고르는 픽셀이 다르다. 절반으로 줄이면 OpenCV의 `INTER_NEAREST`와 PyTorch의 `nearest`는 0, 2, 4번을 고르고, `INTER_NEAREST_EXACT`, `nearest-exact`와 Pillow는 1, 3, 5번을 고른다. 1/3로 줄이면 각각 0, 3, 6번과 1, 4, 7번이다. 뒤의 방법이 위의 좌표 식과 맞는다.

## 구현

보간의 가중치를 행렬로 만들면 `cv2.resize`와 Pillow의 결과를 그대로 얻을 수 있다. 가장자리에서 처리 방법이 다르므로 안쪽만 비교한다.

```python
import cv2
import numpy as np
from PIL import Image
from scipy import ndimage
from skimage import data

def linear(t):
    return np.clip(1 - np.abs(t), 0, None)

def cubic(a):
    def h(t):
        t = np.abs(t)
        near = (a + 2) * t ** 3 - (a + 3) * t ** 2 + 1
        far = a * (t - 1) * (t - 2) ** 2
        return np.where(t < 1, near, np.where(t < 2, far, 0))
    return h

def weights(n, m, h):
    t = (np.arange(m) + 0.5) * n / m - 0.5
    W = np.zeros((m, n))
    for k in range(-1, 3):
        i = np.floor(t).astype(int) + k
        np.add.at(W, (np.arange(m), np.clip(i, 0, n - 1)), h(t - i))
    return W

def resize(x, s, h):
    H, W = x.shape
    return weights(H, s * H, h) @ x @ weights(W, s * W, h).T

x = data.camera().astype(np.float32)[::4, ::4]
s = 4
size = (x.shape[1] * s, x.shape[0] * s)
pil = Image.fromarray(x).resize(size, Image.BICUBIC)
pairs = {
    "OpenCV linear": (linear, cv2.resize(x, size)),
    "OpenCV cubic": (cubic(-0.75),
                     cv2.resize(x, size, interpolation=cv2.INTER_CUBIC)),
    "Pillow bicubic": (cubic(-0.5), np.asarray(pil)),
}
for name, (h, ref) in pairs.items():
    d = np.abs(resize(x, s, h) - ref)[2 * s:-2 * s, 2 * s:-2 * s]
    print(f"{name}: max difference {d.max():.4f}")
```

```
OpenCV linear: max difference 0.0000
OpenCV cubic: max difference 0.0000
Pillow bicubic: max difference 0.0000
```

OpenCV의 bicubic은 $$a=-0.75$$, Pillow의 bicubic은 $$a=-0.5$$로 계산한 결과와 같다. 다음은 30도씩 12번 돌린 결과를 원본, 그리고 $$\sigma=\sqrt{12/6}$$인 Gaussian filter의 결과와 비교한 것이다.

```python
x = data.camera().astype(float)
row, col = np.mgrid[:512, :512] - 255.5
inside = np.hypot(row, col) < 240

def psnr(a, b):
    mse = np.mean((a - b)[inside] ** 2)
    return 10 * np.log10(255 ** 2 / mse)

blurred = ndimage.gaussian_filter(x, np.sqrt(12 / 6))
for order, name in ((1, "bilinear"), (3, "spline")):
    r = x
    for _ in range(12):
        r = ndimage.rotate(r, 30, reshape=False, order=order)
    print(f"{name}: original {psnr(r, x):.1f} dB, "
          f"gaussian {psnr(r, blurred):.1f} dB")
```

```
bilinear: original 27.0 dB, gaussian 59.5 dB
spline: original 33.8 dB, gaussian 29.2 dB
```

마지막으로 5번 픽셀만 1인 영상을 4배로 늘리고 위치를 확인한다. 세 번째 결과는 행렬에 $$(s-1)/2$$를 더한 것이다.

```python
def position(v):
    return (v[8] * np.arange(v.shape[1])).sum() / v[8].sum()

p = np.zeros((16, 16), np.float32)
p[:, 5] = 1
s, size = 4, (64, 16)
plain = np.float32([[s, 0, 0], [0, 1, 0]])
fixed = np.float32([[s, 0, (s - 1) / 2], [0, 1, 0]])
print("resize", position(cv2.resize(p, size)))
print("warpAffine", position(cv2.warpAffine(p, plain, size)))
print("warpAffine, fixed", position(cv2.warpAffine(p, fixed, size)))
```

```
resize 21.5
warpAffine 20.0
warpAffine, fixed 21.5
```

## 모델을 만들 때 주의할 점

기하 변환을 여러 개 쓰는 augmentation은 행렬을 먼저 곱하고 보간을 한 번만 하는 것이 좋다. 고양이 사진을 1.1배로 늘리고, 7도 돌리고, 부분 픽셀만큼 옮겼다. 행렬을 하나로 합쳐 spline으로 구한 결과를 기준으로 비교했다.

| 방법 | PSNR (dB) | Laplacian 크기의 평균 |
|---|---|---|
| 기준 | - | 4.55 |
| bilinear 한 번 | 48.7 | 3.64 |
| bilinear 세 번 | 41.4 | 2.43 |

세 변환의 크기를 무작위로 바꾼 12가지 경우에서, 세 번 보간한 결과와 가장 비슷한 Gaussian filter의 $$\sigma$$는 평균 0.70이었다. 식의 값은 $$\sqrt{3/6}=0.71$$이다. 학습 영상만 이만큼 흐려지면 추론할 때 들어오는 영상과 고주파의 양이 달라진다.

여러 프레임의 feature를 optical flow로 옮겨 가며 누적하는 모델도 같은 문제가 있다. 매번 bilinear로 옮기면 $$N$$프레임 뒤의 진폭은 $$H(u)^N$$배가 된다. $$u=0.1$$에서 한 번의 응답은 0.967이지만 30프레임이면 0.37이다. Xu 등은 2024년에 video super-resolution에서 bilinear 보간이 고주파를 없앤다고 분석하고, 읽을 위치를 encoding으로 넣은 cross-attention으로 값을 구하는 방법을 제안했다.

깊이, disparity, optical flow처럼 완만하게 변하는 값을 늘릴 때는 PyTorch의 `mode='bicubic'`을 그대로 쓰지 않는 것이 좋다. 기본값이 $$a=-3/4$$이어서 평면의 기울기도 화소 간격으로 변하고, 이 결과로 법선이나 gradient loss를 계산하면 격자 무늬가 나온다. `antialias=True`를 넣으면 $$a=-1/2$$로 계산하고 확대할 때는 다른 차이가 없다. Bilinear도 이 용도에서는 $$a=-3/4$$보다 오차가 작다.

좌표 식은 전처리와 후처리에서 같아야 한다. Stride가 8인 출력을 입력 크기로 늘릴 때 `align_corners`가 다르면 양 끝에서 3.5픽셀 어긋난다. 크기가 32×32인 물체가 가로와 세로로 3.5픽셀씩 옮겨지면 IoU는 0.66이다. Heatmap의 좌표를 원본 좌표로 바꿀 때도 $$s\,i$$가 아니라 $$s(i+1/2)-1/2$$을 써야 한다. Huang 등은 2020년에 human pose estimation의 여러 구현이 좌표 변환과 좌우 반전에서 이런 오차를 갖는다는 것을 보이고 고친 방법을 제안했다.

Segmentation의 label을 줄일 때는 영상과 같은 좌표 식을 쓰는 `INTER_NEAREST_EXACT`나 `nearest-exact`를 선택한다. 절반으로 줄이면 어느 방법도 정확한 중심은 고를 수 없고 반 픽셀의 차이가 남는다. 1/3처럼 홀수 배로 줄이면 중심과 정확히 맞는다.

Super-resolution에서는 어떤 bicubic인지 적어야 한다. Pillow의 bicubic으로 줄인 사진을 두 라이브러리의 bicubic으로 다시 늘리면 PSNR(dB)은 다음과 같다.

| 확대 | 고양이 ×2 | 고양이 ×4 | 나무 ×2 | 나무 ×4 |
|---|---|---|---|---|
| Pillow | 36.76 | 31.24 | 38.12 | 35.06 |
| OpenCV | 37.05 | 31.33 | 38.24 | 35.14 |

이름은 같지만 0.1~0.3dB 차이가 난다. 비교 대상으로 bicubic의 점수를 적을 때 라이브러리가 다르면 이만큼 달라진다.

## 정리

보간의 오차는 kernel의 푸리에 변환으로 계산할 수 있다. $$H(u)$$가 1에서 벗어난 만큼 진폭이 변하고, 보간을 반복하면 이 차이가 거듭제곱으로 커진다. Bicubic은 상수 $$a$$에 따라 성질이 다르므로 완만한 값을 늘릴 때는 $$a=-1/2$$인 구현이나 spline을 쓰는 편이 정확하다. 픽셀 좌표를 정하는 방법은 보간 방법과 별개이고, 배율이 클수록 큰 위치 오차를 만든다.

다음 글에서는 영상을 단계별로 줄여 여러 크기를 함께 다루는 이미지 피라미드를 다룬다.

## 참고 문헌

- R. G. Keys, Cubic Convolution Interpolation for Digital Image Processing, IEEE Transactions on Acoustics, Speech, and Signal Processing 29(6), 1153-1160, 1981
- P. Thévenaz, T. Blu, M. Unser, Interpolation Revisited, IEEE Transactions on Medical Imaging 19(7), 739-758, 2000
- J. Huang, Z. Zhu, F. Guo, G. Huang, D. Du, The Devil is in the Details: Delving into Unbiased Data Processing for Human Pose Estimation, CVPR, 2020, [arXiv 1911.07524](https://arxiv.org/abs/1911.07524)
- K. Xu, Z. Yu, X. Wang, M. B. Mi, A. Yao, Enhancing Video Super-Resolution via Implicit Resampling-based Alignment, CVPR, 2024, [arXiv 2305.00163](https://arxiv.org/abs/2305.00163)
