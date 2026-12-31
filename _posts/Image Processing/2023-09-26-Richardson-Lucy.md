---
layout: post
title: "[영상처리] Richardson-Lucy Deconvolution"
date: 2023-09-26 12:41:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Restoration
  - Deconvolution
  - Richardson-Lucy
  - Poisson Noise
excerpt: "광자 잡음이 있는 흐린 영상을 되돌리는 Richardson-Lucy 반복식을 EM으로 유도하고, 반복 횟수에 따라 살아나는 주파수와 커지는 잡음을 식으로 구했다. 점광원의 폭이 반복 횟수의 -1/4제곱으로 줄어드는 것도 확인했다."
math: true
---

## 소개

[Wiener filter](/영상처리/2023/09/22/Wiener-Filter/)는 잡음의 세기가 모든 화소에서 같다고 본다. 어두운 곳에서 찍은 사진은 광자 수에 따라 잡음이 달라지고, 밝기는 0보다 작을 수 없다. Richardson-Lucy(RL)는 이 두 가지를 처음부터 넣고 만든 방법으로, 천문 사진과 형광 현미경에서 오래 써 왔다.

{% include plot.html src="rldeconv/hook" w=736 h=215 mw=350 mh=400 alt="흔들린 고양이 사진을 RL로 되돌린 결과. 13번 반복하면 털과 코가 선명해지고, 300번 반복하면 전체가 거친 알갱이로 덮인다. TV를 더하면 200번 반복해도 깨끗하다" text="30° 방향으로 15픽셀 흔들리고, 가장 밝은 곳에 광자 1,000개가 들어온 경우이다. 마지막은 이웃 화소의 차이를 줄이는 TV 항을 더한 결과이다. PSNR은 순서대로 27.3, 29.9, 19.1, 34.3 dB이다." %}

식은 한 줄이고 정할 값은 반복 횟수뿐이다. 그 횟수가 무엇을 바꾸는지를 중심으로 정리했다.

1. RL은 Poisson 잡음의 가능도를 EM으로 최대화하는 식이다. 밝기는 항상 0 이상이고 합도 보존된다.
2. 평평한 곳에서 주파수 $$f$$의 성분은 $$k$$번 뒤에 $$1-(1-\vert H\vert^2)^k$$만큼 회복된다. 잡음도 같은 식으로 커져서 적당한 때에 멈춰야 한다.
3. 어두운 배경의 점은 다르다. 점의 폭이 $$k^{-1/4}$$로 계속 줄어들고, 반복을 늘려도 배경의 잡음이 잘 커지지 않는다.
4. 영상의 경계 밖을 0으로 채우고 계산하면 한 번만 반복해도 흔들린 사진보다 PSNR이 낮다. 관측한 화소만 가능도에 넣으면 해결된다.

## EM으로 유도하기

원본의 화소 $$j$$에서 나온 광자가 화소 $$i$$에 도착할 비율을 $$h_{ij}$$라고 한다. 관측한 광자 수는 다음 분포를 따른다.

$$y_i\sim\mathrm{Poisson}\Bigl(\sum_jh_{ij}x_j\Bigr)$$

어느 광자가 어디에서 왔는지 안다면 문제가 쉽다. $$j$$에서 나와 $$i$$에 도착한 광자 수 $$z_{ij}$$는 평균이 $$h_{ij}x_j$$인 Poisson 분포이고, $$x_j$$의 최대 가능도 추정은 $$j$$에서 나온 광자를 모두 세어 도착할 비율로 나눈 값이다.

$$x_j=\frac{\sum_iz_{ij}}{\sum_ih_{ij}}$$

$$z_{ij}$$는 관측할 수 없으므로 현재의 $$x$$로 기댓값을 구한다. 합이 정해진 Poisson 변수들은 평균의 비율대로 나뉘므로 다음과 같다.

$$\mathrm E[z_{ij}]=y_i\,\frac{h_{ij}x_j}{(Hx)_i}$$

두 식을 합치면 RL의 반복식이다.

$$x_j\leftarrow\frac{x_j}{\sum_ih_{ij}}\sum_ih_{ij}\frac{y_i}{(Hx)_i}$$

현재의 $$x$$를 흐리게 해서 관측과 비교하고, 비율을 $$H^{\mathsf T}$$로 되돌려 곱한다. 비율이 모두 1이면 멈춘다. EM이므로 반복할 때마다 가능도가 줄어들지 않는다. Richardson이 1972년에, Lucy가 1974년에 각각 발표했다.

곱하는 값이 0 이상이라 $$x$$는 음수가 되지 않는다. 양변에 $$\sum_ih_{ij}$$를 곱하고 $$j$$에 대해 더하면 $$(Hx)_i$$가 약분되어 $$\sum_{i,j}h_{ij}x_j=\sum_iy_i$$가 남는다. 추정한 영상을 흐리게 했을 때의 광자 수가 첫 반복부터 관측한 광자 수와 같고, 이후로도 변하지 않는다.

최소화하는 식을 직접 쓰면 다른 방법과 비교하기 쉽다. Poisson 분포에 로그를 취하고 부호를 바꾸면, $$x$$와 상관없는 항을 뺀 나머지가 다음과 같다.

$$\sum_i\bigl[(Hx)_i-y_i\log(Hx)_i\bigr]$$

이 식의 기울기를 $$\mathbf g$$라고 하면 RL은 이렇게 다시 쓸 수 있다.

$$\begin{gathered}\mathbf g=H^{\mathsf T}\mathbf 1-H^{\mathsf T}\frac{\mathbf y}{H\mathbf x}\\[4pt]\mathbf x\leftarrow\mathbf x-\frac{\mathbf x}{H^{\mathsf T}\mathbf 1}\odot\mathbf g\end{gathered}$$

보폭이 화소의 밝기에 비례하는 경사 하강법이다. 어두운 화소는 천천히, 밝은 화소는 빠르게 움직인다. 멈춘 곳에서는 화소마다 $$g_j=0$$이거나 $$x_j=0$$이다.

## 반복 횟수와 주파수

밝기가 거의 일정한 영역에서는 식을 선형으로 바꿀 수 있다. $$x=c+\delta$$, $$y=c+\varepsilon$$로 놓고 작은 값의 1차까지 남긴다.

$$\delta\leftarrow\delta+H^{\mathsf T}(\varepsilon-H\delta)$$

주파수마다 따로 계산하면 남은 오차가 매번 $$1-\vert H\vert^2$$배가 된다. $$k$$번 뒤의 결과는 다음과 같다.

$$\hat\delta=\frac{1-(1-\vert H\vert^2)^k}H\,\hat\varepsilon$$

원본의 성분은 $$1-(1-\vert H\vert^2)^k$$만큼 돌아온다. $$\vert H\vert^2$$이 작은 주파수는 $$1/\vert H\vert^2$$번쯤 반복해야 나타난다. $$\sigma=2$$인 Gaussian 흐림에서 $$f=1/8$$인 파동으로 계산하면 5번에 35.8%, 20번에 83.0%, 50번에 98.8%가 돌아오고, 이 식과 소수 넷째 자리까지 같았다.

$$\varepsilon$$에는 잡음도 들어 있다. 관측의 잡음이 분산 1인 백색이면 결과의 분산은 위의 배율을 제곱해 적분한 값이다.

$$\int\left(\frac{1-(1-\vert H\vert^2)^k}{\vert H\vert}\right)^2d\mathbf f$$

평평한 영상에 광자 잡음을 넣고 RL을 적용해 표준편차를 비교했다.

| 반복 | 잡음의 배율 | 식 |
|---|---|---|
| 1 | 0.144 | 0.141 |
| 10 | 0.518 | 0.516 |
| 50 | 1.167 | 1.170 |
| 200 | 2.347 | 2.346 |
| 500 | 3.737 | 3.712 |

처음에는 흐리게 하는 효과가 커서 결과의 잡음이 관측보다 작고, 37번을 넘기면 관측보다 커진다. 멈추는 시점이 정규화의 세기를 정하며, 가장 좋은 횟수는 광자 수에 따라 달라진다.

| 광자 수 | 고양이 | 나무 |
|---|---|---|
| 100 | 3번 | 3번 |
| 1,000 | 17번 | 12번 |
| 10,000 | 92번 | 81번 |

{% include plot.html src="rldeconv/curve" w=736 h=285 mw=350 mh=500 alt="반복 횟수에 따른 PSNR과 점광원의 폭. PSNR은 광자가 100개일 때 3번, 1,000개일 때 17번, 10,000개일 때 92번에서 가장 높고 그 뒤로 떨어진다. 점의 폭은 반복할수록 천천히 줄어든다" text="첫 번째 그래프는 σ=2로 흐려진 고양이 사진의 결과이고 점은 최댓값이다. 두 번째는 잡음이 없는 점광원의 결과이다." %}

반복식 자체는 $$y$$에 상수를 곱해도 달라지지 않는다. 광자 수를 몰라도 계산은 되지만, 언제 멈출지는 광자 수를 알아야 정할 수 있다. 감마를 적용한 값은 광자 수에 비례하지 않으므로 선형 값으로 바꾼 뒤에 써야 한다.

## 점광원의 폭

어두운 배경 위의 점은 선형으로 바꾼 식과 다르게 움직인다. PSF는 분산이 $$\sigma^2$$인 Gaussian이고, 관측한 것은 점 하나이며, 현재의 추정은 분산이 $$v$$인 Gaussian이라고 둔다. $$Hx$$의 분산은 $$v+\sigma^2$$이므로 비율 $$y/Hx$$도 Gaussian이고 분산 $$w$$는 다음과 같다.

$$\frac1w=\frac1{\sigma^2}-\frac1{v+\sigma^2}$$

이것을 $$H^{\mathsf T}$$로 흐리게 하면 분산이 $$w+\sigma^2$$이 되고, 현재의 추정과 곱하면 분산의 역수가 더해진다. $$u=v/\sigma^2$$으로 정리한 점화식이다.

$$\frac1{u_{k+1}}=\frac1{u_k}+\frac{u_k}{2u_k+1}$$

Gaussian으로 시작하면 계속 Gaussian이므로 이 식은 근사가 아니다. $$u$$가 작아지면 $$1/u$$이 매번 $$u$$만큼 커지고, $$(1/u)^2$$은 매번 2씩 커진다. $$u\approx1/\sqrt{2k}$$이고 폭은 그 제곱근이다.

$$\sqrt{u_k}\approx(2k)^{-1/4}$$

폭을 절반으로 줄이려면 반복을 16배로 늘려야 한다. 행렬로 직접 계산한 폭은 20번에 0.444, 100번에 0.283, 1,000번에 0.153이고 점화식과 넷째 자리까지 같다. 반복 횟수를 정해 두고 쓰면 해상도도 정해지는 것이고, 같은 거리의 두 점이 나뉘는지도 횟수에 달려 있다. 간격이 $$2\sigma$$인 두 점은 39번, $$1.6\sigma$$이면 147번 만에 가운데가 최댓값의 73.5% 아래로 내려갔다.

{% include plot.html src="rldeconv/stars" w=736 h=215 mw=350 mh=400 alt="별을 흉내 낸 영상의 복원. Wiener filter는 별 주위와 배경에 물결무늬가 생기고, RL은 반복할수록 별이 점에 가까워진다" text="배경에도 광자가 조금 있는 영상이다. Wiener filter의 결과에는 0보다 작은 값이 절반 가까이 된다." %}

이런 영상에서는 오래 반복하는 편이 낫다. 40개의 별을 넣은 영상에서 오차의 rms는 가장 좋은 Wiener filter가 0.086, RL이 20번에 0.090, 200번에 0.042, 2,000번에 0.010이었다. 배경은 값이 0에 가까워 보폭도 0에 가깝고, 실제로 추정하는 화소는 별이 있는 몇 개로 줄어든다. 사진에서는 17번이 가장 좋았으므로 한쪽에서 정한 횟수를 다른 쪽에 쓰면 안 된다.

## 경계와 포화된 화소

실제 사진에서는 화면 밖의 물체도 흐려져서 안으로 들어온다. FFT로 계산하면서 밖을 0으로 채우면 없던 경계를 설명하려고 가장자리에서 시작한 줄무늬가 안쪽까지 퍼진다.

RL에서는 간단히 해결된다. 영상보다 넓은 범위의 $$x$$를 미지수로 두고, 가능도의 합을 관측한 화소에서만 구한다. 관측한 곳이 1인 마스크를 $$m_i$$라고 하면 유도는 그대로이고 합에 $$m_i$$만 붙는다.

$$x_j\leftarrow\frac{x_j}{\sum_im_ih_{ij}}\sum_im_ih_{ij}\frac{y_i}{(Hx)_i}$$

15픽셀 흔들린 사진에 50번 적용한 PSNR이다. 광자 수는 10,000개이다.

| 경계 처리 | 고양이 | 나무 |
|---|---|---|
| 흔들린 사진 | 33.3 dB | 24.9 dB |
| 0으로 채움 | 16.1 dB | 11.7 dB |
| 반대쪽과 이음 | 19.8 dB | 24.7 dB |
| 뒤집어 채움 | 29.5 dB | 27.3 dB |
| 관측한 곳만 계산 | 35.0 dB | 27.5 dB |

{% include plot.html src="rldeconv/border" w=736 h=215 mw=350 mh=400 alt="경계 처리에 따른 RL의 결과. 0으로 채우면 가장자리를 따라 밝은 줄이 여러 겹 생기고, 관측한 곳만 계산하면 가장자리까지 깨끗하다" text="26번 반복한 결과이다. 화면 밖 20픽셀까지 미지수로 두고 관측한 화소만 가능도에 넣으면 줄무늬가 없어진다." %}

포화된 화소도 같은 방법으로 처리한다. 최댓값에서 잘린 값은 Poisson 분포를 따르지 않으므로 마스크에서 뺀다. 밝은 점 다섯 개가 포화된 영상에서 포화 화소는 0.4%였지만, 제외하는 것만으로 나머지 영역의 PSNR이 35.3 dB에서 36.1 dB로 올랐다.

센서의 읽기 잡음이 크면 $$y$$와 $$Hx$$에 읽기 잡음의 분산 $$\sigma_r^2$$을 더한다. 더한 값은 평균과 분산이 모두 $$(Hx)_i+\sigma_r^2$$이라서 Poisson 분포와 2차 모멘트까지 같다.

## TV를 더한 반복식

일찍 멈추면 잡음은 작지만 높은 주파수도 덜 돌아온다. 원본에 대한 가정을 넣으면 오래 반복할 수 있다. 자주 쓰는 것은 이웃 화소의 차이를 모두 더한 total variation(TV)이다. 평탄한 영역과 뚜렷한 에지는 허용하고 화소마다 흔들리는 값은 억제한다. 음의 로그 가능도에 $$\lambda\sum\Vert\nabla x\Vert$$를 더하면 기울기에 다음 항이 생긴다.

$$-\lambda\,\mathrm{div}\frac{\nabla x}{\Vert\nabla x\Vert}$$

이 항을 이전 단계의 $$x$$로 계산해 분모에 넣은 것이 Dey 등이 쓴 식이다.

$$x\leftarrow\frac{x}{H^{\mathsf T}\mathbf 1-\lambda\,\mathrm{div}\dfrac{\nabla x}{\Vert\nabla x\Vert}}\odot H^{\mathsf T}\frac y{Hx}$$

광자 1,000개에서 비교했다. 값은 PSNR(dB)이고, RL은 가장 좋은 횟수에서, TV를 더한 것은 200번에서 쟀다.

| 영상과 흐림 | Wiener | RL | TV를 더한 RL |
|---|---|---|---|
| 고양이, σ=2 | 32.1 | 32.5 | 35.9 |
| 고양이, 15픽셀 흔들림 | 28.9 | 29.9 | 34.3 |
| 나무, σ=2 | 26.3 | 26.5 | 27.8 |
| 나무, 15픽셀 흔들림 | 25.0 | 25.5 | 28.4 |

Wiener filter의 상수와 $$\lambda$$는 원본과 비교해 가장 좋은 값을 골랐다. RL만 쓰면 Wiener보다 조금 나은 정도이고, 차이의 대부분은 TV에서 나온다. 잎이 많은 나무 사진은 TV의 가정과 덜 맞아서 차이가 작다.

## 코드

```python
import cv2
import numpy as np


def otf(psf, shape):
    """PSF의 중심을 (0, 0)으로 옮긴 뒤 FFT를 구한다"""
    p, (h, w) = np.zeros(shape), psf.shape
    p[:h, :w] = psf
    return np.fft.rfft2(np.roll(p, (-(h // 2), -(w // 2)), (0, 1)))


def conv(x, H):
    return np.fft.irfft2(np.fft.rfft2(x) * H, s=x.shape)


def richardson_lucy(y, psf, iters, tv=0.0, background=0.0):
    """y는 감마를 적용하기 전의 밝기, tv는 TV 항의 가중치 λ"""
    pad = max(psf.shape)
    y, seen = np.pad(y, pad), np.pad(np.ones_like(y), pad)
    H = otf(psf, y.shape)
    norm = conv(seen, H.conj())
    x, div = np.full(y.shape, y.sum() / seen.sum()), 0
    for _ in range(iters):
        ratio = seen * y / np.maximum(conv(x, H) + background, 1e-12)
        if tv:
            gx, gy = np.roll(x, -1, 1) - x, np.roll(x, -1, 0) - x
            mag = np.sqrt(gx ** 2 + gy ** 2 + 1e-6 * x.max() ** 2)
            gx, gy = gx / mag, gy / mag
            div = gx - np.roll(gx, 1, 1) + gy - np.roll(gy, 1, 0)
        x = x * conv(ratio, H.conj()) / np.maximum(norm - tv * div, 1e-6)
        x = np.maximum(x, 0)
    return x[pad:-pad, pad:-pad]


# 가로로 15픽셀 흔들린 사진. 가장 밝은 곳의 광자 수는 1,000개
cat = cv2.imread("cat.webp", 0)[170:466, 380:676] / 255
scene = np.where(cat < 0.04045, cat / 12.92, ((cat + 0.055) / 1.055) ** 2.4)
scene, psf = scene / scene.max(), np.ones((1, 15)) / 15
blurred = cv2.filter2D(scene, -1, psf)[20:-20, 20:-20]
truth, rng = scene[20:-20, 20:-20], np.random.default_rng(0)
y = rng.poisson(blurred * 1000) / 1000


def psnr(a):
    return 10 * np.log10(1 / np.mean((np.clip(a, 0, 1) - truth) ** 2))


print(f"흔들린 사진 {psnr(y):.2f} dB")
for iters, tv in ((10, 0), (100, 0), (200, 0.01)):
    x = richardson_lucy(y, psf, iters, tv)
    print(f"{iters}번, λ={tv}: {psnr(x):.2f} dB")
```

```
흔들린 사진 34.31 dB
10번, λ=0: 36.20 dB
100번, λ=0: 23.98 dB
200번, λ=0.01: 38.18 dB
```

반복 횟수를 100번으로 고정하면 아무것도 하지 않은 사진보다 10 dB 나빠진다. 라이브러리의 함수를 쓸 때도 기본값을 그대로 두지 말고 횟수를 바꿔 가며 확인해야 한다.

## 역투영을 바꾸는 방법

RL이 느린 것은 $$\vert H\vert^2$$이 작은 주파수 때문이다. 비율을 되돌리는 $$H^{\mathsf T}$$를 다른 필터 $$B$$로 바꾸면 선형으로 바꾼 식의 수렴 속도가 이렇게 달라진다.

$$(1-\vert H\vert^2)^k\;\rightarrow\;(1-BH)^k$$

$$BH$$가 1에 가까우면 한두 번에 끝난다. $$B$$에 [Wiener filter](/영상처리/2023/09/22/Wiener-Filter/) $$\bar H/(\vert H\vert^2+K)$$를 넣고 $$K=0.03$$으로 두면 고양이 사진은 93번 반복한 것과 같은 34.0 dB를 3번 만에 얻었고, 나무 사진도 83번이 3번으로 줄었다. $$K$$를 더 작게 하면 한 번에 끝나는 대신 잡음이 커진다. Guo 등은 이런 역투영으로 현미경 영상에서 15~20번의 반복을 한 번으로 줄였다. EM의 유도에서 벗어난 식이라 가능도가 매번 커진다는 보장은 없다.

이 과정을 학습하는 모델도 있다. Li 등의 RLN은 흐리게 하기, 나누기, 역투영, 곱하기의 순서를 합성곱 층으로 바꾼 구조이고, 파라미터가 약 16,000개로 논문에서 비교한 CARE와 RCAN의 1/60보다 적다. 데이터가 적은 복원 문제에서 물리 모델을 구조에 넣으면 무엇이 줄어드는지 보여 주는 예이다. 다만 학습에 쓴 PSF와 다른 영상에서는 $$H$$를 아는 반복식과 달리 어긋난 정도를 직접 확인해야 한다.

## 정리

RL의 결과는 식보다 언제 멈추는지로 정해진다. 평평한 영역에서는 반복 횟수가 복원할 주파수의 범위를 정하고, 점이 드문 영상에서는 점의 폭을 정한다. 사진에는 TV 같은 가정을 함께 쓰면 멈추는 시점에 덜 민감해진다. 화면 밖과 포화된 화소는 값을 채워 넣지 말고 가능도에서 빼야 한다.

## 참고 문헌

- W. H. Richardson, "Bayesian-based iterative method of image restoration", Journal of the Optical Society of America 62(1), 55, 1972.
- L. B. Lucy, "An iterative technique for the rectification of observed distributions", The Astronomical Journal 79(6), 745-754, 1974.
- N. Dey, L. Blanc-Feraud, C. Zimmer, P. Roux, Z. Kam, J.-C. Olivo-Marin, J. Zerubia, "Richardson-Lucy algorithm with total variation regularization for 3D confocal microscope deconvolution", Microscopy Research and Technique 69(4), 260-266, 2006.
- M. Guo et al., "Rapid image deconvolution and multiview fusion for optical microscopy", Nature Biotechnology 38, 1337-1346, 2020.
- Y. Li et al., "Incorporating the image formation process into deep learning improves network performance", Nature Methods 19, 1427-1437, 2022.
