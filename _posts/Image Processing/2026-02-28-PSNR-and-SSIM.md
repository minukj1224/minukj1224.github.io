---
layout: post
title: "[영상처리] PSNR과 SSIM"
date: 2026-02-28 14:41:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - PSNR
  - SSIM
  - Image Quality
excerpt: "PSNR이 같은 영상의 SSIM이 0.29부터 0.995까지 나오는 예를 만들고, SSIM을 국소 분산으로 나눈 오차로 정리했다. 잡음의 SSIM을 예측하는 식과 gradient를 유도하고, 구현마다 값이 달라지는 원인을 확인했다."
math: true
---

## 소개

앞의 글에서는 복원한 영상을 PSNR로 비교했다. PSNR이 같으면 비슷하게 보이는지 확인하기 위해, 고양이 사진과의 PSNR을 26.1dB로 고정하고 SSIM이 가장 커지는 영상과 가장 작아지는 영상을 만들었다.

{% include plot.html src="metrics/hook" w=736 h=215 mw=350 mh=400 alt="원본 고양이 사진과 PSNR이 같은 세 영상. 잡음을 더한 영상은 전체가 거칠고, SSIM이 가장 큰 영상은 원본과 구분하기 어려우며, SSIM이 가장 작은 영상은 털에 구불구불한 줄무늬가 있다" text="제목의 숫자는 SSIM이다. 원본을 뺀 세 장은 모두 PSNR이 26.1dB이다." %}

셋째 영상은 원본과 구분하기 어렵고 넷째 영상에는 없던 무늬가 생겼지만, PSNR은 소수점까지 같다. 이 글에서는 PSNR과 SSIM이 각각 무엇을 재는지 식으로 정리하고, 두 값이 달라지는 조건을 계산한다. 확인한 내용은 다음과 같다.

1. PSNR이 26.1dB인 영상의 SSIM은 0.29부터 0.995까지 나온다.
2. SSIM은 창 안의 오차를 원본의 밝기와 분산으로 나눈 값이다. 평평한 곳의 오차는 국소 표준편차가 40인 곳의 같은 오차보다 56배 크게 반영된다.
3. 잡음이 있는 영상의 SSIM은 원본의 국소 분산과 잡음의 분산만으로 예측할 수 있다.
4. SSIM으로 잡음 제거 필터의 세기를 고르면 PSNR로 고를 때보다 강한 값이 나온다.

## PSNR

원본을 $$x$$, 비교할 영상을 $$y$$라고 한다. 화소마다 차이를 제곱해 평균한 값이 MSE이고, 화소의 최댓값 255를 기준으로 로그를 취한 값이 PSNR이다.

$$\begin{aligned}\mathrm{MSE}&=\frac1N\sum_i(y_i-x_i)^2\\[4pt]\mathrm{PSNR}&=10\log_{10}\frac{255^2}{\mathrm{MSE}}\\[4pt]&=48.13-10\log_{10}\mathrm{MSE}\end{aligned}$$

평균이 0이고 표준편차가 $$\sigma$$인 잡음을 더하면 MSE가 $$\sigma^2$$이므로 PSNR은 $$48.13-20\log_{10}\sigma$$이다.

| $$\sigma$$ | 1 | 5 | 10 | 20 | 30 |
|---|---|---|---|---|---|
| PSNR (dB) | 48.1 | 34.2 | 28.1 | 22.1 | 18.6 |

0보다 작거나 255보다 큰 값을 자르면 오차가 줄어 PSNR이 조금 높아진다. $$\sigma=20$$인 고양이 사진에서는 22.1dB가 22.45dB가 되었다. 출력을 8비트로 반올림하면 MSE가 1/12만큼 늘어난다. 이 오차만 있을 때의 PSNR은 58.9dB이고, 50dB인 결과를 반올림하면 49.5dB가 된다.

두 방법의 PSNR 차이가 $$d$$이면 MSE의 비는 $$10^{-d/10}$$이다. 0.1dB는 MSE 2.3%, 1dB는 21%, 3dB는 50%의 차이에 해당한다.

여러 영상의 결과를 합칠 때는 순서가 중요하다. $$-\log$$는 아래로 볼록한 함수이므로 영상마다 구한 PSNR의 평균은 MSE를 평균한 뒤 구한 PSNR보다 항상 크거나 같다. PSNR이 20dB와 40dB인 두 영상에서 앞의 방법은 30dB이고 뒤의 방법은 23.0dB이다.

컬러 영상에서는 어느 채널로 계산하는지에 따라 값이 달라진다. 초해상도 논문에서는 BT.601의 밝기 채널 $$Y$$에서 계산하는 경우가 많다.

$$Y=16+\frac{65.481R+128.553G+24.966B}{255}$$

세 채널에 같은 오차가 있으면 $$Y$$의 오차는 219/255배가 되어 PSNR이 1.32dB 높아진다. 채널마다 독립인 잡음이면 분산이 계수의 제곱의 합인 0.330배가 되어 4.82dB 높아진다. $$\sigma=10$$인 잡음을 더한 나무 사진에서 RGB로 계산한 PSNR은 28.1dB, $$Y$$로 계산한 PSNR은 32.9dB였다. 같은 결과를 두고 4.8dB가 차이 난다.

## MSE가 구분하지 못하는 것

[DFT](/영상처리/2026/01/09/DFT/)에서 확인한 Parseval 정리에 따라 오차의 제곱의 합은 주파수 영역에서 계산해도 같다. MSE는 오차가 어디에 있는지, 어느 주파수에 있는지, 밝은 쪽인지 어두운 쪽인지 구분하지 않고 크기만 더한다.

위치의 이동은 반대의 예이다. 영상을 가로로 $$d$$화소 옮기면 주파수 $$u$$의 값에 $$e^{-2\pi iud}$$가 곱해지므로 오차는 $$X\,(e^{-2\pi iud}-1)$$이다. 제곱하면 다음과 같다.

$$\mathrm{MSE}(d)=\frac1{N^2}\sum_{u,v}4\sin^2(\pi ud)\,\vert X(u,v)\vert^2$$

$$d$$가 작으면 $$d^2$$에 비례하므로 이동한 거리가 절반이 될 때마다 PSNR이 6dB씩 높아진다. 사진 두 장으로 계산한 값과 실제로 옮겨서 측정한 값은 0.02dB 안에서 같았다.

{% include plot.html src="metrics/shift" w=736 h=290 mw=350 mh=290 alt="사진을 가로로 옮긴 거리에 따른 PSNR. 고양이 사진은 0.5화소에서 34.6dB, 1화소에서 29.1dB이고 나무 사진은 각각 39.6dB, 34.6dB이다" text="선은 식으로 구한 값, 점은 실제로 옮긴 영상에서 측정한 값이다." %}

고양이 사진은 0.5화소만 옮겨도 PSNR이 34.6dB가 되고, 1화소를 옮기면 29.1dB가 된다. 눈으로는 옮겨졌다는 것을 알기 어려운 차이이다.

## SSIM의 식

Wang 등이 2004년에 제안한 SSIM은 표준편차가 1.5인 11×11 Gaussian 창 안에서 두 영상의 통계를 비교한다. 창 안의 가중 평균을 $$\mu_x,\mu_y$$, 분산을 $$\sigma_x^2,\sigma_y^2$$, 공분산을 $$\sigma_{xy}$$라고 하면 두 항의 곱으로 쓸 수 있다.

$$\begin{aligned}l&=\frac{2\mu_x\mu_y+C_1}{\mu_x^2+\mu_y^2+C_1}\\[4pt]s&=\frac{2\sigma_{xy}+C_2}{\sigma_x^2+\sigma_y^2+C_2}\\[4pt]\mathrm{SSIM}&=l\,s\end{aligned}$$

$$l$$은 밝기를 비교하는 항이고, $$s$$는 원래 논문의 대비 항과 구조 항을 곱해 정리한 것이다. $$C_1=(0.01\cdot255)^2\approx6.5$$와 $$C_2=(0.03\cdot255)^2\approx58.5$$는 분모가 0에 가까울 때 값이 불안정해지는 것을 막는다. 영상 전체의 값은 모든 위치에서 구한 SSIM의 평균이다.

1에서 빼면 의미가 분명해진다. 분자를 정리하면 $$(\mu_x-\mu_y)^2$$과 $$\sigma_x^2+\sigma_y^2-2\sigma_{xy}$$가 남고, 뒤의 값은 창 안에서 오차 $$e=y-x$$의 분산 $$\sigma_e^2$$이다.

$$\begin{aligned}1-l&=\frac{(\mu_x-\mu_y)^2}{\mu_x^2+\mu_y^2+C_1}\\[4pt]1-s&=\frac{\sigma_e^2}{\sigma_x^2+\sigma_y^2+C_2}\end{aligned}$$

창 안의 MSE는 $$(\mu_x-\mu_y)^2+\sigma_e^2$$이다. MSE는 두 값을 그대로 더하고, SSIM은 앞의 값을 밝기의 제곱으로, 뒤의 값을 분산으로 나눈다. 오차가 작으면 $$y$$의 통계를 $$x$$의 통계로 바꿀 수 있다.

$$1-\mathrm{SSIM}\approx\frac{(\mu_x-\mu_y)^2}{2\mu_x^2+C_1}+\frac{\sigma_e^2}{2\sigma_x^2+C_2}$$

SSIM은 위치마다 가중치가 다른 MSE라고 볼 수 있다. $$\sigma_e^2$$에 곱해지는 가중치를 평평한 곳과 비교하면 다음과 같다.

| 원본의 국소 표준편차 | 0 | 5 | 10 | 20 | 40 |
|---|---|---|---|---|---|
| 가중치의 비 | 1 | 0.54 | 0.23 | 0.068 | 0.018 |

밝기의 가중치는 더 작다. 평균 밝기가 100인 평평한 곳을 10만큼 밝게 하면 MSE는 100이고 SSIM은 0.005 줄어든다. 같은 곳에 표준편차가 10인 잡음을 더하면 MSE는 똑같이 100이지만 SSIM은 0.63 줄어든다. 반대로 어두운 곳에서는 밝기의 변화를 크게 본다. 평균이 5인 곳을 10만큼 밝게 하면 $$l$$이 0.61이 된다.

## 잡음이 있는 영상의 SSIM

원본과 독립인 잡음을 더하면 $$\sigma_y^2\approx\sigma_x^2+\sigma_n^2$$이고 $$\sigma_{xy}\approx\sigma_x^2$$이다. 평균은 거의 바뀌지 않으므로 $$s$$만 남는다.

$$\mathrm{SSIM}\approx\frac{2\sigma_x^2+C_2}{2\sigma_x^2+\sigma_n^2+C_2}$$

평평한 곳에서는 $$C_2/(C_2+\sigma_n^2)$$이다. $$\sigma_n$$이 5, 10, 20이면 0.70, 0.37, 0.13이고, 잡음만 있는 영상에서 측정한 값은 0.71, 0.39, 0.14였다. 창 안의 화소가 121개로 한정되어 있어 식보다 조금 크게 나온다.

{% include plot.html src="metrics/noise" w=736 h=290 mw=350 mh=290 alt="원본의 국소 표준편차에 따른 잡음 영상의 SSIM. 국소 표준편차가 0에 가까우면 잡음 20에서 0.14까지 낮아지고, 40을 넘으면 0.9에 가깝다. 식으로 구한 곡선과 측정한 점이 겹친다" text="고양이 사진에 표준편차가 5, 10, 20인 잡음을 더해 측정한 값. 선은 식으로 구한 값이다." %}

{% include plot.html src="metrics/map" w=736 h=215 mw=350 mh=400 alt="고양이 사진, 표준편차 20인 잡음을 더한 사진, 위치별 SSIM, 원본의 국소 분산으로 예측한 SSIM. 두 지도 모두 윤곽과 눈은 밝고 평평한 털과 배경은 어둡다" text="표준편차가 20인 잡음을 더한 사진의 위치별 SSIM. 밝을수록 1에 가깝다. 마지막 그림은 원본의 국소 분산만으로 구했다." %}

사진 전체의 평균은 식으로 0.295, 측정한 값으로 0.306이었다. 잡음이 있는 영상의 SSIM은 잡음의 크기와 함께 원본에 평평한 영역이 얼마나 많은지로 정해진다. 같은 잡음을 더해도 평평한 영역이 넓은 사진의 SSIM이 더 낮다.

## 같은 MSE에서 SSIM 바꾸기

고양이 사진을 여섯 가지로 바꾸고 MSE가 모두 160이 되게 세기를 맞췄다.

{% include plot.html src="metrics/same" w=736 h=385 mw=350 mh=420 alt="MSE가 같은 여섯 가지 변형. 밝기, 대비, 이동은 원본과 비슷하게 보이고, 흐림은 윤곽이 뭉개졌으며, JPEG은 사각형 블록으로 나뉘고, 잡음은 전체가 거칠다" text="제목의 숫자는 SSIM이다. PSNR은 모두 26.1dB이다." %}

밝기를 12.6만큼 올린 영상은 0.95이고 잡음을 더한 영상은 0.48이다. 앞에서 본 가중치로 설명할 수 있다. 밝기와 대비의 변화는 밝은 곳이나 에지에 큰 오차를 만들고, 잡음은 평평한 곳에도 같은 크기의 오차를 만든다.

처음에 보인 두 영상은 SSIM의 gradient를 따라 만들었다. 창의 가중 평균을 $$G$$라고 하면 $$\mu_y=Gy$$, $$\sigma_{xy}=G(xy)-\mu_x\mu_y$$, $$\sigma_y^2=G(y^2)-\mu_y^2$$이다. 위치마다 SSIM을 세 통계량으로 먼저 미분한다. 분자를 $$A_1,A_2$$, 분모를 $$B_1,B_2$$라고 하고 $$S=A_1A_2/B_1B_2$$로 쓴다.

$$\begin{aligned}S_\mu&=\frac{2\mu_xA_2}{B_1B_2}-\frac{2\mu_yS}{B_1}\\[4pt]S_c&=\frac{2A_1}{B_1B_2}\\[4pt]S_v&=-\frac S{B_2}\end{aligned}$$

$$S_\mu,S_c,S_v$$는 각각 $$\mu_y,\sigma_{xy},\sigma_y^2$$으로 미분한 값이다. $$G$$는 대칭이므로 연쇄 법칙을 적용하면 화소에 대한 gradient도 $$G$$로 쓸 수 있다.

$$\begin{aligned}\frac{\partial}{\partial y}\sum S&=G\,(S_\mu-\mu_xS_c-2\mu_yS_v)\\[4pt]&\quad+x\,G(S_c)+2y\,G(S_v)\end{aligned}$$

화소 하나를 조금 바꿔 구한 값과 일곱 자리까지 같았다. 여기서 오차 $$e$$와 나란한 성분을 빼면 MSE를 유지하면서 SSIM을 바꾸는 방향이 된다. 잡음을 더한 영상에서 시작해 이 방향으로 조금 옮기고 오차의 크기를 다시 맞추는 과정을 1,500번 반복했다. Wang과 Simoncelli는 2008년에 이런 방법으로 두 지표가 가장 크게 어긋나는 영상을 만들고, 사람에게 보여 주어 지표를 비교하자고 제안했다.

{% include plot.html src="metrics/error" w=736 h=215 mw=350 mh=400 alt="잡음, SSIM이 최대인 영상, SSIM이 최소인 영상의 오차와 원본의 국소 표준편차. 최대인 영상의 오차는 밝은 책상 부분에 매끄럽게 모여 있고, 최소인 영상의 오차는 털과 배경에 촘촘한 줄무늬로 퍼져 있다" text="앞의 세 장은 오차를 4배로 키워 회색에 더한 것이고, 마지막은 원본의 국소 표준편차이다." %}

SSIM이 가장 큰 영상에서는 오차의 98.9%가 평균 밝기가 100을 넘는 곳에 있다. 이런 곳은 전체 화소의 37%이다. 오차의 98%는 창 안에서 거의 변하지 않는 성분이다. 밝은 곳을 매끄럽게 더 밝게 만든 영상이라는 뜻이고, 앞에서 가중치가 가장 작았던 오차이다. SSIM이 가장 작은 영상에서는 오차의 84%가 창 안에서 변하는 성분이다. SSIM이 0.995라고 해서 밝기까지 원본과 같은 것은 아니다.

## 여러 해상도에서 계산하기

SSIM은 창의 크기가 화소 단위로 정해져 있어서 해상도에 따라 값이 달라진다. 영상을 절반으로 줄이면 네 화소가 평균되어 독립인 잡음의 분산이 1/4이 되지만, 에지와 큰 무늬의 분산은 거의 그대로이다. MS-SSIM은 영상을 절반씩 네 번 줄이면서 다섯 해상도에서 계산한 값을 곱한다. Wang 등이 2003년에 제안했다.

$$\mathrm{MS\text{-}SSIM}=l_5^{\,w_5}\prod_{j=1}^5s_j^{\,w_j}$$

$$l_j$$와 $$s_j$$는 $$j$$번째 해상도에서 구한 평균이고, $$w$$는 큰 해상도부터 0.0448, 0.2856, 0.3001, 0.2363, 0.1333이다. 밝기는 가장 작은 해상도에서만 비교한다.

{% include plot.html src="metrics/scale" w=736 h=280 mw=350 mh=280 alt="영상의 크기를 줄이면서 구한 대비와 구조 항. 잡음은 0.48에서 0.82, 0.97로 빠르게 올라가고, 흐림은 0.83에서 0.86, 0.93으로 천천히 올라가며, JPEG은 가장 낮은 값을 유지한다" text="MSE가 같은 세 영상을 줄이면서 구한 \(s\)." %}

| | 밝기 | 대비 | 이동 | 흐림 | JPEG | 잡음 |
|---|---|---|---|---|---|---|
| SSIM | 0.95 | 0.93 | 0.85 | 0.82 | 0.71 | 0.48 |
| MS-SSIM | 1.00 | 0.98 | 0.95 | 0.92 | 0.85 | 0.91 |

원래 크기에서는 잡음의 값이 가장 낮지만 1/4로 줄이면 흐림보다 높다. MS-SSIM에서는 잡음과 JPEG의 순서도 바뀐다. 원래 크기의 가중치가 0.0448로 작기 때문이다. Wang은 SSIM을 공개한 페이지에서 한 해상도만 쓸 때는 영상의 높이나 너비를 256으로 나누어 반올림한 배율만큼 줄인 다음 계산하라고 권한다. $$\sigma=20$$인 잡음을 더한 512×512 나무 사진의 SSIM은 그대로 계산하면 0.33이고, 절반으로 줄여 계산하면 0.64이다.

## 세기를 고를 때의 차이

고양이와 나무 사진에 $$\sigma=20$$인 잡음을 더하고 Gaussian filter의 표준편차를 바꾸면서 두 값을 구했다.

{% include plot.html src="metrics/select" w=736 h=290 mw=350 mh=540 alt="Gaussian filter의 표준편차에 따른 PSNR과 SSIM. 고양이 사진에서 PSNR은 1.1, SSIM은 1.7에서 가장 높고, 나무 사진에서 PSNR은 1.9, SSIM은 3.0에서 가장 높다" text="점은 값이 가장 높은 곳이다." %}

PSNR이 가장 높은 표준편차는 1.1과 1.9이고, SSIM이 가장 높은 표준편차는 1.7과 3.0이다. [Total variation](/영상처리/2026/02/24/Total-Variation/)의 $$\lambda$$로 실험해도 결과가 같았다. $$\sigma$$가 10, 20, 30인 여섯 경우 모두 SSIM으로 고른 $$\lambda$$가 더 컸다. 평평한 곳에 남은 작은 잡음을 크게 보기 때문이다. SSIM이 PSNR보다 세밀한 무늬를 더 잘 보존하는 결과를 고른다고 생각하기 쉽지만, 잡음 제거에서는 더 매끄러운 결과를 고른다.

## 구현

SSIM을 오차의 분산으로 쓴 식으로 구현하고 skimage와 비교했다.

```python
import numpy as np
from scipy.ndimage import gaussian_filter
from skimage import data
from skimage.metrics import structural_similarity

rng = np.random.default_rng(0)
C1, C2 = (0.01 * 255) ** 2, (0.03 * 255) ** 2

def blur(a):
    return gaussian_filter(a, 1.5, truncate=5 / 1.5, mode="wrap")

def ssim_map(x, y):
    mx, my, me = blur(x), blur(y), blur(y - x)
    vx, vy = blur(x * x) - mx ** 2, blur(y * y) - my ** 2
    ve = blur((y - x) ** 2) - me ** 2
    return (1 - me ** 2 / (mx ** 2 + my ** 2 + C1),
            1 - ve / (vx + vy + C2), vx)

x = data.camera().astype(float)
y = x + rng.normal(0, 20, x.shape)
l, s, vx = ssim_map(x, y)
inner = np.s_[5:-5, 5:-5]

sk = structural_similarity
paper = dict(gaussian_weights=True, sigma=1.5, use_sample_covariance=False)
print(f"SSIM {np.mean((l * s)[inner]):.4f}")
print(f"skimage, Gaussian window {sk(x, y, data_range=255, **paper):.4f}")
print(f"skimage, default window {sk(x, y, data_range=255):.4f}")
print(f"0..1 image, data_range 2 {sk(x / 255, y / 255, data_range=2):.4f}")
print(f"0..1 image, data_range 255 "
      f"{sk(x / 255, y / 255, data_range=255):.4f}")
p = (2 * vx + C2) / (2 * vx + 20 ** 2 + C2)
print(f"noise formula {p.mean():.3f}, measured {s.mean():.3f}")
```

```
SSIM 0.3465
skimage, Gaussian window 0.3465
skimage, default window 0.3571
0..1 image, data_range 2 0.5157
0..1 image, data_range 255 0.9999
noise formula 0.346, measured 0.357
```

다음은 MSE를 유지하면서 SSIM을 바꾸는 코드이다.

```python
def grad(x, y):
    mx, my = blur(x), blur(y)
    vx, vy = blur(x * x) - mx ** 2, blur(y * y) - my ** 2
    A1, B1 = 2 * mx * my + C1, mx ** 2 + my ** 2 + C1
    A2, B2 = 2 * (blur(x * y) - mx * my) + C2, vx + vy + C2
    S = A1 * A2 / (B1 * B2)
    Sm = 2 * mx * A2 / (B1 * B2) - 2 * my * S / B1
    Sc, Sv = 2 * A1 / (B1 * B2), -S / B2
    return (blur(Sm - mx * Sc - 2 * my * Sv)
            + x * blur(Sc) + 2 * y * blur(Sv))

def same_mse(x, y, sign, n=500):
    mse = np.mean((y - x) ** 2)
    for _ in range(n):
        g, e = grad(x, y), y - x
        g -= np.sum(g * e) / np.sum(e * e) * e
        y = np.clip(y + sign * g / np.sqrt(np.mean(g * g)), 0, 255)
        y = x + (y - x) * np.sqrt(mse / np.mean((y - x) ** 2))
    return y

x = x[60:316, 100:356]
y = x + rng.normal(0, 12.6, x.shape)
for name, z in (("start", y), ("max", same_mse(x, y, 1)),
                ("min", same_mse(x, y, -1))):
    l, s, _ = ssim_map(x, z)
    p = 10 * np.log10(255 ** 2 / np.mean((z - x) ** 2))
    print(f"{name}: PSNR {p:.2f}, SSIM {np.mean(l * s):.3f}")
```

```
start: PSNR 26.10, SSIM 0.540
max: PSNR 26.10, SSIM 0.992
min: PSNR 26.10, SSIM 0.327
```

## 모델을 만들 때 주의할 점

논문이나 다른 구현과 비교할 때는 계산 조건을 맞춰야 한다. PSNR은 채널(RGB 또는 $$Y$$), 잘라 낸 테두리의 폭, 8비트로 반올림했는지, 평균하는 순서에 따라 달라진다. SSIM은 여기에 창의 종류와 `data_range`가 더해진다. skimage의 기본값은 11×11 Gaussian 창이 아니라 7×7 균일 창이다. 값의 범위가 0~1인 영상에 `data_range`를 크게 넣으면 $$C_1$$과 $$C_2$$가 신호보다 커져서 어떤 영상을 넣어도 1에 가까운 값이 나온다. 컬러 영상은 채널마다 구해 평균하는지, 회색으로 바꾼 뒤 구하는지에 따라서도 다르다. $$\sigma=20$$인 잡음을 채널마다 더한 나무 사진에서 앞의 방법은 0.20, 뒤의 방법은 0.33이었다.

1−SSIM을 loss로 쓰면 밝기와 색이 달라질 수 있다. 밝기가 128인 영역을 5만큼 바꿔도 SSIM은 0.0007만 줄어들어 밝기를 맞추려는 gradient가 거의 없다. Zhao 등은 SSIM과 MS-SSIM으로 학습한 결과에서 밝기가 변하고 색이 탁해지는 것을 확인하고, MS-SSIM에 0.84, Gaussian으로 가중한 L1에 0.16을 곱해 더하는 loss를 제안했다. 채널마다 SSIM을 따로 구하면 채널 사이의 비율도 맞춰지지 않으므로 L1이나 L2를 함께 써야 한다.

PSNR을 가장 높이는 출력은 원본보다 흐리다. MSE를 가장 작게 하는 출력은 입력이 주어졌을 때 가능한 원본들의 평균이다. 가능한 원본 가운데 하나를 그대로 골라 출력하면 평균과의 차이가 정답과 출력에서 각각 한 번씩 더해져 MSE가 정확히 두 배가 된다.

$$\begin{aligned}\mathrm E\Vert x-\hat x\Vert^2&=\mathrm E\Vert x-\mu\Vert^2+\mathrm E\Vert\hat x-\mu\Vert^2\\[4pt]&=2\,\mathrm E\Vert x-\mu\Vert^2\end{aligned}$$

$$\mu$$는 조건부 평균이고 $$x$$와 $$\hat x$$는 입력이 같을 때 서로 독립이다. 출력이 실제 사진과 구분되지 않는 모델도 PSNR은 가장 좋은 값보다 3dB 낮을 수 있다. Blau와 Michaeli는 2018년에 이 관계를 일반적으로 증명했다. 생성 모델로 만든 초해상도 결과를 PSNR만으로 비교하면 안 되는 이유이다.

출력과 정답의 위치가 맞는지 먼저 확인한다. 고양이 사진에서는 완벽하게 복원한 결과라도 0.5화소 어긋나 있으면 PSNR이 34.6dB이다. [영상 보간과 리사이즈](/영상처리/2026/02/05/Interpolation-and-Resizing/)에서 본 것처럼 좌표의 기준이 다른 resize를 섞어 쓰면 이런 차이가 생긴다. 모델을 바꿔도 PSNR이 어느 값에서 더 오르지 않으면 출력을 조금씩 옮기면서 PSNR을 다시 구해 볼 수 있다.

사람의 판단이 목적이면 다른 지표도 함께 본다. Zhang 등은 2018년에 두 변형 중 어느 쪽이 원본에 가까운지를 사람에게 묻고 지표가 사람과 같은 쪽을 고르는 비율을 측정했다. L2는 63.2%, SSIM은 63.1%로 차이가 거의 없었고, 분류 모델의 feature로 거리를 재면 67~69%, 사람끼리는 73.9%였다. 이 논문에서 제안한 LPIPS가 이런 방식의 지표이다. 한 지표만 보면 그 지표가 무시하는 오차를 놓치므로 PSNR과 함께 보고하는 것이 좋다.

## 정리

PSNR은 오차의 크기만 재고, SSIM은 창 안의 오차를 원본의 밝기와 분산으로 나눈다. 그래서 SSIM은 평평한 곳의 잡음과 무늬에 민감하고, 밝은 곳의 밝기 변화나 복잡한 곳의 오차에는 둔감하다. 어느 쪽이 더 정확한지가 아니라 무엇을 무시하는지를 알고 골라야 한다. 값을 비교할 때는 채널, 창, 해상도, 데이터의 범위를 함께 적어야 한다.

지금까지 화소의 값을 그대로 계산에 사용했다. 다음 글에서는 저장된 화소의 값과 실제 빛의 양이 어떤 관계인지, 색을 나타내는 공간은 어떻게 정해지는지를 다룬다.

## 참고 문헌

- Z. Wang, A. C. Bovik, H. R. Sheikh, E. P. Simoncelli, Image Quality Assessment: From Error Visibility to Structural Similarity, IEEE Transactions on Image Processing 13(4), 600-612, 2004
- Z. Wang, E. P. Simoncelli, A. C. Bovik, Multi-Scale Structural Similarity for Image Quality Assessment, Asilomar Conference on Signals, Systems and Computers, 2003
- Z. Wang, E. P. Simoncelli, Maximum Differentiation (MAD) Competition: A Methodology for Comparing Computational Models of Perceptual Quantities, Journal of Vision 8(12), 8, 2008
- Z. Wang, [The SSIM Index for Image Quality Assessment](https://ece.uwaterloo.ca/~z70wang/research/ssim/)
- H. Zhao, O. Gallo, I. Frosio, J. Kautz, Loss Functions for Image Restoration with Neural Networks, IEEE Transactions on Computational Imaging 3(1), 47-57, 2017, [arXiv 1511.08861](https://arxiv.org/abs/1511.08861)
- Y. Blau, T. Michaeli, The Perception-Distortion Tradeoff, CVPR, 2018, [arXiv 1711.06077](https://arxiv.org/abs/1711.06077)
- R. Zhang, P. Isola, A. A. Efros, E. Shechtman, O. Wang, The Unreasonable Effectiveness of Deep Features as a Perceptual Metric, CVPR, 2018, [arXiv 1801.03924](https://arxiv.org/abs/1801.03924)
