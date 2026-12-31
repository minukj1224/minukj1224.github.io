---
layout: post
title: "[영상처리] 다중 프레임 초해상도"
date: 2026-12-02 23:06:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Restoration
  - Super-Resolution
  - Aliasing
  - Image Registration
excerpt: "해상도가 낮은 영상 한 장에서는 없어진 세부를 구할 수 없다. 조금씩 움직이며 여러 장을 촬영하면 구할 수 있다. 겹쳐서 섞인 주파수를 연립방정식으로 나누는 과정을 유도하고, 필요한 장수와 이동의 간격, 화소의 크기가 정하는 한계를 계산했다. 한 장으로 학습한 초해상도 모델이 할 수 없는 일도 확인했다."
math: true
---

영상을 크게 만드는 방법에는 두 가지가 있다. 하나는 [보간](/영상처리/2023/06/21/Interpolation-and-Resizing/)이나 학습한 모델로 한 장을 확대하는 것이고, 다른 하나는 조금씩 다른 위치에서 촬영한 여러 장을 합치는 것이다. 한 장을 확대하면 그 영상에 없는 정보는 추측할 수밖에 없다. 여러 장을 합치면 실제로 측정한 정보가 늘어난다.

{% include plot.html src="multi-frame-super-resolution/hook" w=736 h=270 mw=350 mh=142 alt="작은 글자를 한 장에서 확대한 결과와 16장을 합친 결과" text="가로세로를 절반으로 줄여 촬영한 모의 영상을 원래 크기로 복원했다. 한 장을 확대하면 가장 작은 줄의 숫자를 읽기 어렵다." %}

이 글에서 구한 내용은 다음과 같다.

1. 해상도가 낮은 영상에는 높은 주파수가 접혀서 섞여 있다. 이동이 다른 영상을 모으면 연립방정식으로 나눌 수 있다.
2. 두 장의 이동이 $$\delta$$화소이면 복원한 화소의 잡음은 $$1/\sin^2(\pi\delta)$$배가 된다. 반 화소일 때 가장 좋고, 한 화소를 움직이면 복원할 수 없다.
3. 가로세로를 2배로 늘리려면 네 장이 필요하다. 이동을 조절할 수 없으면 8장 이상을 촬영하는 것이 좋다.
4. 화소 하나가 빛을 받는 넓이 때문에 2배를 넘으면 얻는 것이 거의 없다.
5. 접힌 성분은 이동을 추정하는 데 방해가 된다. 이동을 구할 때만 영상을 흐리게 하면 오차가 줄어든다.

## 접힌 주파수를 나누기

1차원에서 화소의 폭을 $$s$$배로 키우면 신호를 화소의 폭만큼 평균하고 $$s$$개마다 하나씩 뽑는 것과 같다. 원래 신호의 스펙트럼을 $$X$$, 화소가 평균하는 효과를 $$H$$라고 쓴다. $$d_k$$만큼 움직여서 촬영한 $$k$$번째 신호의 스펙트럼은 다음과 같다.

$$ \begin{gathered} Y_k(\omega) = \frac1s\sum_{m=0}^{s-1} Z_m\,e^{j\omega_md_k} \\[4pt] Z_m = H(\omega_m)X(\omega_m) \end{gathered} \tag{1} $$

$$\omega_m=(\omega+2\pi m)/s$$는 [표본화](/영상처리/2023/01/26/Sampling-and-Aliasing/) 때문에 같은 자리로 접히는 주파수들이다. 한 장만 있으면 식 하나에 미지수가 $$s$$개라서 나눌 수 없다. 이동은 주파수마다 위상을 다르게 바꾸므로, 이동이 다른 영상이 $$s$$장 있으면 미지수와 식의 수가 같아진다. Tsai와 Huang(1984)이 제안한 방법이다.

$$s=2$$이고 두 번째 영상을 $$\delta$$화소만큼 움직였을 때를 풀면 필요한 조건이 보인다. 여기서 화소는 촬영한 영상의 화소이고 $$d=2\delta$$다. 두 성분의 위상 차이는 $$e^{j\pi d}=e^{j2\pi\delta}$$이므로 식은 다음과 같다.

$$ \begin{bmatrix} Y_1 \\ Y_2e^{-j\omega_0d} \end{bmatrix} = \frac12\begin{bmatrix} 1 & 1 \\ 1 & e^{j2\pi\delta} \end{bmatrix}\begin{bmatrix} Z_0 \\ Z_1 \end{bmatrix} \tag{2} $$

$$\delta$$가 정수이면 두 식이 같아진다. 정확히 한 화소를 움직여서 촬영하면 새로운 정보가 없는 것이다. 행렬을 $$A$$라고 하면 $$(A^{H}A)^{-1}$$에서 잡음의 크기를 구할 수 있다. 촬영한 화소의 잡음이 $$\sigma$$일 때 복원한 화소의 분산은 다음과 같다.

$$ \mathrm{Var} = \frac{\sigma^2}{\sin^2(\pi\delta)} \tag{3} $$

{% include plot.html src="multi-frame-super-resolution/two" w=736 h=290 mw=350 mh=310 alt="두 영상의 이동에 따른 복원한 화소의 잡음" text="촬영한 화소의 잡음 분산을 1로 두었다. 세로축은 로그다." %}

반 화소를 움직이면 두 영상의 화소가 번갈아 놓이므로 잡음이 그대로다. 0.1화소만 움직이면 분산이 10배가 된다.

## 몇 장이 필요한가

가로와 세로를 모두 2배로 늘리면 주파수마다 네 성분이 접힌다. 영상 $$K$$장의 식을 모아 최소제곱으로 푼다. 잡음이 커지는 것을 막기 위해 기울기의 크기를 규제에 넣는다.

$$ \mathbf z = \left(A^{H}A+\lambda W\right)^{-1}A^{H}\mathbf y \tag{4} $$

$$A$$에는 식 (1)의 $$H$$를 포함시켜서 $$\mathbf z$$가 $$X$$의 네 성분이 되게 한다. $$W$$는 각 주파수의 제곱을 대각선에 놓은 행렬이다. 주파수마다 4×4 행렬을 한 번씩 풀면 된다. 이동만 있을 때는 이렇게 바로 풀 수 있고, 회전이나 확대가 있으면 예측한 영상과 촬영한 영상의 차이를 큰 영상에 나누어 더하는 과정을 반복한다 (Irani와 Peleg, 1991).

손으로 들고 촬영하면 이동은 무작위다. 이동을 무작위로 2,000번씩 뽑아 가장 좋은 배치보다 잡음의 분산이 몇 배인지 계산했다.

| 영상 수 | 중앙값 | 90% 지점 |
|---|---|---|
| 4 | 9.6 | 270 |
| 6 | 2.2 | 8.4 |
| 8 | 1.7 | 3.4 |
| 16 | 1.2 | 1.5 |

네 장이면 식의 수는 충분하지만 이동이 비슷한 영상이 섞이기 쉽다. 두 배인 8장부터 안정적이다. 스테이지나 렌즈를 정확히 반 화소씩 움직일 수 있는 장비라면 네 장이면 된다.

## 화소의 크기가 정하는 한계

화소는 한 점이 아니라 넓이만큼의 빛을 모은다. 폭이 1인 상자로 평균하는 것이므로 주파수 응답은 $$\sin(\pi f)/(\pi f)$$다. 한 화소에 한 번 반복되는 무늬, 즉 $$f=1$$에서 정확히 0이 된다. 표본화만으로 표현할 수 있는 한계는 $$f=0.5$$이므로 여러 장을 합쳐서 넓힐 수 있는 범위는 2배까지다.

{% include plot.html src="multi-frame-super-resolution/limit" w=736 h=290 mw=350 mh=310 alt="주파수에 따른 복원한 진폭" text="바큇살 무늬에서 주파수마다 진폭을 쟀다. 잡음은 0.01이다. 화소의 MTF는 가로 방향의 값이고, 무늬는 모든 방향을 포함하므로 1에서도 조금 남는다." %}

48장을 합치면 0.8까지는 진폭이 거의 정확하고 그 위에서 급하게 줄어든다. 3배로 복원해도 1보다 높은 주파수는 절반쯤만 나온다. 그곳의 MTF가 0.2 정도라서 잡음과 구별하기 어렵기 때문이다. 실제 카메라에서는 렌즈의 흐림도 더해진다. Lin과 Shum(2004)은 잡음과 등록의 오차가 충분히 작지 않으면 1.6배가 한계라고 분석했다.

## 이동을 정확하게 구하기

이동의 오차가 $$\sigma_d$$이면 밝기에는 기울기를 곱한 $$\sigma_d\,g$$만큼의 오차가 생긴다. 이것이 센서의 잡음 $$\sigma$$보다 작으려면 $$\sigma_d\lt\sigma/g$$여야 한다. 글자가 있는 영상에서는 $$\sigma/g$$가 0.07화소였다. 정확한 이동으로 합치면 32.4dB인데, 0.05화소의 오차를 넣으면 30.9dB, 0.1화소의 오차를 넣으면 26.3dB로 떨어졌다.

[영상 정렬](/영상처리/2025/02/06/Image-Alignment/)에서 구한 식으로 계산하면 잡음 때문에 생기는 이동의 오차는 0.0007화소다. 영상 전체를 쓰므로 아주 작다. 그런데 실제로 재면 0.024화소였다. 접힌 성분은 영상마다 다르게 움직여서 정렬을 방해한다. 이동을 구할 때만 표준편차 2화소로 흐리게 하면 접힌 성분이 많은 높은 주파수가 빠지고 오차가 0.011화소로 줄었다. Vandewalle 외(2006)도 접히지 않은 낮은 주파수만으로 이동을 구한다.

OpenCV 4.10의 `findTransformECC`를 쓰면 매끄럽고 잡음이 없는 영상에서도 0.011화소의 오차가 남았다. 보간할 때 좌표를 1/32화소로 반올림하기 때문이라고 본다. 0.01화소보다 정확해야 하면 다른 방법을 써야 한다.

## 움직이는 물체

카메라가 아니라 물체가 움직이면 식 (1)이 맞지 않는다. 첫 장에서 다른 영상을 예측하고 차이가 큰 화소는 예측한 값으로 바꾸는 방법을 확인했다.

{% include plot.html src="multi-frame-super-resolution/moving" w=736 h=270 mw=350 mh=142 alt="움직이는 상자가 있을 때 그대로 합친 결과와 걸러서 합친 결과" text="상자가 한 장마다 오른쪽으로 움직인다. 16장을 합쳤고, 예측과의 차이가 0.1보다 큰 화소를 걸러 냈다." %}

| 방법 | 움직인 곳 | 글자 |
|---|---|---|
| 한 장을 확대 | 24.2dB | 23.1dB |
| 모두 합침 | 13.3dB | 32.6dB |
| 차이 0.04부터 제외 | 25.6dB | 23.6dB |
| 차이 0.1부터 제외 | 28.7dB | 29.0dB |

기준을 엄격하게 하면 글자의 해상도도 함께 나빠진다. 첫 장에서 예측한 값에도 접힌 성분이 있어서 경계마다 차이가 나기 때문이다. 초해상도에 필요한 차이와 움직임 때문에 생긴 차이를 크기만으로는 구별할 수 없다. 스마트폰의 연속 촬영에 쓰인 방법은 화소 주변의 통계를 함께 보고 영상마다 가중치를 정한다 (Wronski 외, 2019).

## 코드

```python
import cv2
import numpy as np


def shoot(x, d, sigma, rng):
    """(dx, dy)만큼 움직인 뒤 2x2 화소의 평균으로 촬영한다."""
    f = np.fft.fftfreq(len(x))
    H = np.sinc(2 * f)[:, None] * np.sinc(2 * f)
    H = H * np.exp(2j * np.pi * (f * d[0] + f[:, None] * d[1]))
    y = np.fft.ifft2(np.fft.fft2(x) * H).real[::2, ::2]
    return y + rng.normal(0, sigma, y.shape)


def shift(a, b):
    """흐리게 만든 두 영상으로 이동을 구한다. 단위는 큰 영상의 화소."""
    stop = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_COUNT, 100, 1e-7)
    a, b = [cv2.GaussianBlur(v.astype(np.float32), (0, 0), 1.2)[8:-8, 8:-8]
            for v in (a, b)]
    _, W = cv2.findTransformECC(a, b, np.eye(2, 3, dtype=np.float32),
                                cv2.MOTION_TRANSLATION, stop, None, 1)
    return -2 * W[:, 2]


def merge(Y, D, lam):
    """식 (4). 주파수마다 겹친 네 성분을 나눈다."""
    m = Y.shape[1]
    f = np.fft.fftfreq(2 * m)
    part = [(a, b) for a in (0, m) for b in (0, m)]
    A, w = [], []
    for a, b in part:
        v, u = f[a:a + m][:, None], f[b:b + m]
        phase = u * D[:, 0, None, None] + v * D[:, 1, None, None]
        A.append(np.sinc(2 * u) * np.sinc(2 * v) / 4
                 * np.exp(2j * np.pi * phase))
        w.append((2 * np.pi)**2 * (u**2 + v**2) + 0 * v)
    A, w = np.stack(A, -1), np.stack(w, -1)
    M = np.einsum('kyxa,kyxb->yxab', A.conj(), A)
    M = M + lam * w[..., None] * np.eye(4) + 1e-9 * np.eye(4)
    r = np.einsum('kyxa,kyx->yxa', A.conj(), np.fft.fft2(Y))
    c = np.linalg.solve(M, r[..., None])[..., 0]
    X = np.zeros((2 * m, 2 * m), complex)
    for i, (a, b) in enumerate(part):
        X[a:a + m, b:b + m] = c[..., i]
    return np.fft.ifft2(X).real


def psnr(a, b):
    e = (a - b)[16:-16, 16:-16]
    return -10 * np.log10(np.mean(e**2))


x = cv2.imread('cat.webp', 0)
x = cv2.resize(x, (480, 480), interpolation=cv2.INTER_AREA) / 255
rng = np.random.default_rng(0)
D = rng.uniform(-2, 2, (32, 2))
D[0] = 0
Y = np.stack([shoot(x, d, 0.01, rng) for d in D])
E = np.stack([shift(Y[0], y) for y in Y])

M = np.float32([[2, 0, 0], [0, 2, 0]])
up = cv2.warpAffine(Y[0], M, (480, 480), flags=cv2.INTER_CUBIC)
print('이동의 오차 %.3f화소' % (np.sqrt(np.mean((E - D)**2)) / 2))
print('한 장을 확대 %.2f dB' % psnr(up, x))
for k in (4, 8, 16, 32):
    r = merge(Y[:k], E[:k], 0.02)
    print('%2d장을 합침 %.2f dB' % (k, psnr(r, x)))
```

```
이동의 오차 0.011화소
한 장을 확대 35.24 dB
 4장을 합침 38.27 dB
 8장을 합침 39.70 dB
16장을 합침 41.03 dB
32장을 합침 42.33 dB
```

이동은 0.011화소까지 정확하게 구했고, 장수를 두 배로 늘릴 때마다 1.3~1.4dB씩 좋아졌다. 고양이 사진은 글자보다 높은 주파수가 적어서 한 장을 확대한 결과와의 차이가 작다.

## 모델을 만들 때

한 장으로 학습한 초해상도 모델과 비교했다. COCO 사진 1,000장으로 작은 합성곱 신경망 두 개를 학습했다. 하나는 한 장을 쌍삼차 보간으로 확대한 영상을 입력으로 받고, 다른 하나는 8장을 식 (4)로 합친 영상을 받는다. 두 모델의 크기와 학습 횟수는 같다.

| 입력 | 입력의 PSNR | 출력의 PSNR | 줄무늬 |
|---|---|---|---|
| 한 장 | 26.6dB | 27.9dB | 0% |
| 8장 | 31.3dB | 33.7dB | 100% |

PSNR은 학습에 쓰지 않은 사진 160장의 평균이다. 줄무늬 열은 촬영한 영상이 표현할 수 있는 것보다 가는 줄무늬 200개를 넣었을 때, 출력에서 가장 강한 주파수가 원래 줄무늬와 같은 비율이다.

한 장을 받은 모델은 PSNR이 1.2dB 올랐지만 줄무늬는 한 번도 맞히지 못했다. 가는 줄무늬를 촬영하면 방향과 간격이 다른 굵은 줄무늬로 접힌다. 모델은 이것을 원래부터 굵은 줄무늬로 보고 선명하게 만든다. 두 무늬는 대비만 다르고 같은 영상으로 촬영되므로, 모델을 키워도 한 장만으로는 구별할 수 없다. 8장을 합치면 신경망을 쓰기 전에 이미 모두 맞았고, 신경망은 남은 잡음과 흐림을 줄이는 역할을 했다.

보기 좋은 영상이 필요하면 한 장으로 학습한 모델로 충분하다. 글자를 읽거나 간격을 재야 하면 촬영하는 단계에서 정보를 늘려야 한다.

## 정리

- 여러 장을 합치는 방법은 접힌 주파수를 이용한다. 렌즈가 흐려서 접힌 것이 없으면 잡음만 줄어든다.
- 2배를 목표로 하고 8장 이상을 촬영한다. 이동을 조절할 수 있으면 반 화소씩 움직인다.
- 이동은 0.05화소보다 정확하게 구한다. 구할 때는 흐리게 만든 영상을 쓰고, 합칠 때는 원본을 쓴다.
- 숫자나 결함을 읽어야 하는 검사에서는 한 장으로 만든 세부를 측정값으로 쓰지 않는다.

## 참고 문헌

- R. Y. Tsai, T. S. Huang, "Multiframe image restoration and registration", Advances in Computer Vision and Image Processing, vol. 1, pp. 317-339, 1984.
- M. Irani, S. Peleg, "Improving resolution by image registration", CVGIP: Graphical Models and Image Processing, vol. 53, no. 3, pp. 231-239, 1991.
- Z. Lin, H.-Y. Shum, "Fundamental limits of reconstruction-based superresolution algorithms under local translation", IEEE Transactions on Pattern Analysis and Machine Intelligence, vol. 26, no. 1, pp. 83-97, 2004.
- P. Vandewalle, S. Süsstrunk, M. Vetterli, "A Frequency Domain Approach to Registration of Aliased Images with Application to Super-Resolution", EURASIP Journal on Advances in Signal Processing, vol. 2006, 071459, 2006.
- B. Wronski et al., "Handheld multi-frame super-resolution", ACM Transactions on Graphics, vol. 38, no. 4, pp. 1-18, 2019.
