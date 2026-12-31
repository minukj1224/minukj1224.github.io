---
layout: post
title: "[영상처리] Grayscale Morphology와 Top-hat"
date: 2024-08-24 09:51:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Binary Image
  - Grayscale Morphology
  - Top-hat
  - Heatmap
excerpt: "이진 영상의 morphology를 밝기로 넓히고 top-hat이 무엇에 반응하는지 유도했다. 경사에는 반응이 없고 잡음에는 치우친 값이 나온다는 것을 식으로 구하고, heatmap에서 봉우리를 찾을 때 생기는 중복도 다뤘다."
math: true
---

## 소개

검은 모니터 앞에 있는 고양이의 수염을 골라내려고 한다. 수염은 주변보다 밝지만 바로 옆의 모니터 테두리가 훨씬 밝아서 문턱값 하나로는 나눌 수 없다. 넓고 밝은 부분을 빼고 가늘거나 작은 것만 남기는 연산이 top-hat이다.

{% include plot.html src="grayscale-morphology/hook" w=736 h=215 mw=350 mh=400 alt="고양이 수염과 모니터 테두리 사진의 네 가지 결과. Gaussian을 뺀 값은 테두리 전체에 강하게 반응하고, top-hat은 수염과 전원 표시등을 남기고, 선분으로 opening한 결과는 전원 표시등도 약해진다" text="뒤의 세 영상은 밝기를 5배로 키웠다. 가운데의 밝은 점은 모니터의 전원 표시등이다." %}

이 글에서 확인한 내용은 다음과 같다.

1. 이진 영상에서 성립하는 성질은 밝기 영상에서도 문턱값마다 그대로 성립한다.
2. Top-hat은 밝기의 경사에 전혀 반응하지 않는다. 볼록한 조명에서는 곡률 $$c$$와 반지름 $$r$$로 $$cr^2/2$$만큼만 남는다.
3. 잡음만 있어도 평균이 0보다 크다. 15×15 kernel이면 잡음의 2.24배이고, 전체 화소의 23%가 $$3\sigma$$를 넘는다.
4. 창의 최댓값은 창의 크기와 관계없이 화소마다 비교 세 번으로 구할 수 있다.
5. Heatmap의 봉우리를 3×3 max pooling으로 찾으면 넓은 봉우리 하나에서 수십 개가 나올 수 있다.

## 밝기 영상의 침식과 팽창

Kernel $$B$$의 모양 안에서 최솟값을 고르는 것이 침식, 최댓값을 고르는 것이 팽창이다.

$$\begin{aligned}(f\ominus B)(x)&=\min_{b\in B}f(x+b)\\[4pt](f\oplus B)(x)&=\max_{b\in B}f(x-b)\end{aligned}$$

[이진 영상의 morphology](/영상처리/2024/08/08/Morphology/)와는 문턱값으로 이어진다. $$f\ge t$$인 화소의 집합을 $$f_t$$라고 하면, 최솟값이 $$t$$ 이상이라는 말은 kernel 안의 모든 값이 $$t$$ 이상이라는 말과 같다.

$$(f\ominus B)_t=f_t\ominus B$$

팽창도 마찬가지이다. 그래서 밝기 영상의 opening은 문턱값마다 이진 영상을 만들어 opening한 다음 더한 것과 같다. 원래보다 밝아지지 않는다는 성질과 두 번 해도 같다는 성질이 그대로 따라온다. Sternberg는 밝기를 높이로 보고 이 관계를 정리했다.

최댓값과 최솟값은 순서만 쓴다. 증가하는 함수 $$\varphi$$로 밝기를 바꿔도 결과의 위치는 같으므로 $$\varphi(f)\circ B=\varphi(f\circ B)$$이다. 감마를 바꾼 뒤 opening한 결과와 opening한 뒤 감마를 바꾼 결과는 8비트에서도 완전히 같았다.

## Top-hat이 남기는 것

원래 영상에서 opening을 뺀 값이 top-hat이다.

$$\mathrm{TH}(f)=f-f\circ B$$

Kernel이 들어가지 못하는 좁고 밝은 부분만 남는다. 어두운 구조를 찾을 때는 closing에서 원래 영상을 뺀다.

배경이 $$f(x)=ax$$로 일정하게 밝아지면 침식은 $$a(x-r)$$이고, 다시 팽창하면 $$a(x-r)+ar$$이 되어 원래 값으로 돌아온다. 경사는 크기와 관계없이 top-hat이 0이다. 가운데가 밝은 조명 $$-cx^2/2$$에서는 봉우리의 폭 $$2r$$만 평평해진다.

$$\mathrm{TH}(x)=\frac c2\left(r^2-x^2\right),\quad\vert x\vert\le r$$

가운데에서 200화소 떨어진 곳이 20만큼 어두운 조명이면 $$c=0.001$$이고, $$r=4$$에서 남는 값은 0.008이다. 완만한 조명은 거의 완전히 빠진다.

밝기 차가 $$\Delta$$인 경계도 양쪽이 kernel보다 넓으면 그대로 유지된다. 흐린 영상을 빼는 방법은 다르다. 경계 바로 옆에서 Gaussian의 절반이 어두운 쪽을 덮으므로 $$\Delta/2$$가 남는다.

{% include plot.html src="grayscale-morphology/prof" w=736 h=270 mw=350 mh=290 alt="수염과 모니터 테두리를 지나는 세로줄의 밝기 그래프. Opening은 테두리의 경계를 따라가고 수염 자리에서는 배경으로 내려간다. Gaussian은 경계 근처에서 완만하게 변한다" text="사진과 opening의 차이가 top-hat이다. 94와 111 근처의 봉우리가 수염이다." %}

테두리와 모니터의 밝기 차는 111이다. 테두리의 윗변에서 Gaussian($$\sigma=4$$)을 뺀 값은 47, 지름 9인 원판의 top-hat은 10이었다. 수염의 top-hat은 밝은 곳이 36이므로 Gaussian을 빼면 테두리가 수염보다 강하게 나온다.

다만 top-hat의 크기는 조명에 비례한다. 조명이 절반인 곳에서는 같은 결함의 값도 절반이다. 비율이 필요하면 로그를 취한 뒤 계산하거나 [조명 보정](/영상처리/2023/09/18/Shading-Correction/)을 먼저 한다.

## 잡음이 있을 때

잡음만 있는 1차원 신호를 폭 $$k$$로 opening한다. 결과가 $$t$$ 이상이 되려면 그 화소가, $$t$$ 이상인 값이 $$k$$개 이상 이어진 구간에 들어 있어야 한다. 화소 하나가 $$t$$ 이상일 확률을 $$p$$라고 하면, 한 화소가 길이 $$L$$인 구간에 들어 있을 확률은 $$Lp^L(1-p)^2$$이다. $$L\ge k$$에 대해 더한다.

$$P(f\circ B\ge t)=p^k\left(k-(k-1)p\right)$$

$$p$$에 정규 분포를 넣고 $$t$$로 적분하면 opening의 평균이 나온다. 폭 15에서 식은 $$-1.315\sigma$$, 800만 개의 잡음에서 잰 값도 $$-1.315\sigma$$였다. 화소의 평균은 0이므로 top-hat의 평균은 $$1.315\sigma$$이다.

{% include plot.html src="grayscale-morphology/bias" w=736 h=280 mw=350 mh=300 alt="Kernel의 폭에 따른 top-hat의 평균. 1차원은 폭 31에서 잡음 표준편차의 1.66배, 정사각형은 2.73배까지 올라간다" text="Kernel이 클수록 최솟값을 더 많은 화소에서 고르므로 배경을 낮게 잡는다." %}

정사각형 kernel은 화소가 많아서 더 크게 치우친다. 15×15에서 평균이 $$2.24\sigma$$, 표준편차가 $$1.01\sigma$$이다. 평균이 0이라고 생각하고 문턱값을 $$3\sigma$$로 두면 결함이 없는 화소의 23%가 넘는다. $$\sigma=1$$인 Gaussian으로 먼저 흐리면 평균이 원래 잡음의 0.52배로 줄어든다. 문턱값은 결함이 없는 영상에서 top-hat의 분포를 직접 재서 정하는 것이 안전하다.

## 비교 세 번으로 구하는 최댓값

폭이 $$k$$인 창의 최댓값을 정의대로 구하면 화소마다 $$k-1$$번 비교한다. van Herk와 Gil, Werman의 방법은 신호를 길이 $$k$$인 구간으로 나누고, 구간마다 앞에서부터 누적한 최댓값 $$u$$와 뒤에서부터 누적한 최댓값 $$v$$를 만든다. 폭이 $$k$$인 창은 많아야 구간 두 개에 걸치므로 앞 구간의 뒷부분과 뒤 구간의 앞부분만 비교하면 된다.

$$\max_{0\le j\lt k}f(i+j)=\max\left(v(i),\,u(i+k-1)\right)$$

누적에 $$(k-1)/k$$번씩 두 번, 마지막에 한 번이므로 모두 $$3-2/k$$번이다. 사각형은 가로와 세로로 나눠서 두 번 하면 된다. 원판은 이렇게 나눌 수 없다. OpenCV로 1024×1024 영상을 스레드 하나로 침식한 시간은 다음과 같다.

| Kernel | 사각형 | 원판 |
|:--|--:|--:|
| 3×3 | 0.14 ms | 0.12 ms |
| 15×15 | 0.34 ms | 2.9 ms |
| 61×61 | 1.3 ms | 44 ms |

배경을 추정하려고 큰 원판을 쓰고 있다면 사각형으로 바꾸거나, 사각형과 십자를 번갈아 쓴 팔각형으로 바꾸는 것만으로 시간이 크게 줄어든다.

## 선분 kernel과 재구성

수염과 전원 표시등은 둘 다 원판보다 좁아서 top-hat으로는 나눌 수 없다. 수염은 길고 표시등은 짧으므로 긴 선분으로 opening하면 된다. 선분의 방향을 모르니 여러 방향으로 opening하고 화소마다 최댓값을 고른다.

$$\gamma(f)=\max_i\,f\circ L_i$$

이렇게 만든 것도 opening이다. $$f$$를 넘지 않고, $$\gamma(f)\ge f\circ L_i$$이므로 한 번 더 적용한 값은 $$f\circ L_i$$보다 작아지지 않는다. 모든 $$i$$에 대해 성립하니 $$\gamma(\gamma(f))=\gamma(f)$$이다. 길이 21인 선분 24개를 썼더니 표시등은 149에서 41로 줄었고 수염은 36에서 25로 줄었다. 맨 위 그림의 마지막 영상이 이 값에서 원판의 opening을 뺀 것이다.

Top-hat에는 테두리의 모서리도 남는다. 원판이 모서리에 들어가지 못하기 때문이다. 재구성은 침식한 영상에서 시작해 원래 영상을 넘지 않게 팽창을 되풀이하는 방법이다.

$$R_{n+1}=\min\left(R_n\oplus B,\ f\right)$$

더 변하지 않을 때까지 되풀이하면, kernel이 한 번이라도 들어간 구조는 모서리까지 원래대로 돌아온다. Vincent의 논문이 정의와 빠른 계산 방법을 정리했다.

{% include plot.html src="grayscale-morphology/recon" w=736 h=215 mw=350 mh=400 alt="수염과 테두리 부분을 확대한 사진, opening, 재구성, 재구성으로 구한 top-hat. Opening에서는 수염이 없어지지만 재구성하면 털에 이어진 수염이 다시 나타나고, 그래서 top-hat에는 표시등과 수염 일부만 남는다" text="앞의 세 영상은 밝기를 3배, 마지막은 5배로 키웠다." %}

모서리에 남던 값은 88에서 18로 줄었다. 대신 수염도 36에서 9로 줄었다. 수염이 밝은 털에 이어져 있어서 털에서 시작한 팽창이 수염을 따라 번진 것이다. 재구성은 결함이 다른 밝은 구조와 떨어져 있을 때만 쓸 수 있다.

## 코드

van Herk의 방법을 OpenCV와 비교하고, 잡음의 식을 확인하고, 재구성을 이용한 h-maxima를 구현했다. h-maxima는 다음 절에서 쓴다.

```python
import cv2
import numpy as np
from scipy.stats import norm

def running_max(f, k):
    """van Herk: 창 크기 k에 관계없이 화소마다 비교 약 3번. 가로 방향"""
    r = k // 2
    W = f.shape[1] + 2 * r
    pad = -W % k                                  # 폭을 k의 배수로 맞춘다
    p = np.pad(f, ((0, 0), (r, r + pad)), constant_values=f.min())
    b = p.reshape(len(f), -1, k)
    u = np.maximum.accumulate(b, 2)               # 앞에서부터 누적
    v = np.maximum.accumulate(b[..., ::-1], 2)[..., ::-1]   # 뒤에서부터
    u, v = u.reshape(len(f), -1), v.reshape(len(f), -1)
    return np.maximum(v[:, :f.shape[1]], u[:, k - 1:k - 1 + f.shape[1]])

rng = np.random.default_rng(0)
f = rng.integers(0, 256, (300, 400), np.uint8)
for k in 3, 15, 61:
    ours = running_max(running_max(f, k).T, k).T
    print(k, (ours == cv2.dilate(f, np.ones((k, k), np.uint8))).all())

# 잡음만 있는 신호의 opening. P(opening >= t) = p^k (k - (k-1)p)
z = rng.standard_normal((2000, 4000)).astype(np.float32)
dt = .004
p = norm.sf(np.arange(-8, 8, dt) + dt / 2)
for k in 5, 15, 31:
    c = p**k * (k - (k - 1) * p)
    theory = -8 + c.sum() * dt                    # 확률을 t로 적분
    o = cv2.morphologyEx(z, cv2.MORPH_OPEN, np.ones((1, k), np.uint8))
    print(f'폭 {k}: 식 {theory:.3f}, 측정 {o[:, 40:-40].mean():.3f}')

def h_maxima(f, h):
    """f - h에서 시작해 f를 넘지 않게 팽창을 되풀이한다"""
    a = f - h
    while True:
        b = np.minimum(cv2.dilate(a, np.ones((3, 3), np.uint8)), f)
        if (a == b).all():
            return f - a >= h - 1e-5              # 높이가 h 이상 남은 곳
        a = b

y, x = np.mgrid[-64:64, -64:64]
heat = .8 * np.exp(-(x * x + y * y) / (2 * 16**2)) + 1e-3
logit = np.log(heat / (1 - heat)).astype(np.float32)
step = .1
q = np.round(logit / step) * step                 # INT8 출력을 흉내 낸 값
peak = (q == cv2.dilate(q, np.ones((3, 3), np.uint8))) & (q > np.log(3 / 7))
dome = h_maxima(q, 1.5 * step) & (q > np.log(3 / 7))
print('3x3 max pooling', peak.sum(), '/ h-maxima 덩어리',
      cv2.connectedComponents(dome.astype(np.uint8))[0] - 1)
```

```
3 True
15 True
61 True
폭 5: 식 -0.746, 측정 -0.746
폭 15: 식 -1.315, 측정 -1.315
폭 31: 식 -1.660, 측정 -1.660
3x3 max pooling 33 / h-maxima 덩어리 1
```

## Heatmap에서 봉우리 찾기

CenterNet은 물체의 중심을 heatmap으로 예측하고, 이웃한 8개보다 작지 않은 화소를 3×3 max pooling으로 찾아 중심으로 쓴다. 정답은 물체의 크기에 맞춘 Gaussian이다. 봉우리의 높이를 $$A$$, 폭을 $$s$$라고 하면 가장 가파른 곳의 기울기는 화소마다 $$Ae^{-1/2}/s$$이다. $$A=0.8$$이면 $$s=4$$에서 0.12, $$s=16$$에서 0.03이다. 예측에 섞인 흔들림이 이 기울기와 비슷해지면 봉우리의 어디에서든 이웃보다 큰 화소가 생긴다.

{% include plot.html src="grayscale-morphology/peaks" w=736 h=285 mw=350 mh=160 alt="넓은 봉우리 하나인 heatmap에서 찾은 위치. 잡음이 있으면 3×3 max pooling이 60개, INT8로 반올림한 logit에서는 33개, h-maxima는 1개를 찾는다" text="높이 0.8, 폭 16인 봉우리 하나이다. 0.3이 넘는 위치만 표시했다." %}

표준편차 0.02인 잡음을 넣고 40번 재면 $$s=4$$에서 평균 1.1개, $$s=8$$에서 4개쯤, $$s=16$$에서 68개가 나왔다. 실제 모델의 오차는 이웃끼리 비슷해서 이보다 적겠지만, 큰 물체에서 중심이 여러 개 나오는 이유는 같다.

양자화한 모델에서는 잡음이 없어도 생긴다. Logit을 0.1 간격으로 반올림하면 꼭대기 근처의 여러 화소가 같은 값이 되고, 값이 같으면 모두 봉우리로 뽑힌다. $$s=16$$에서 33개, $$s=8$$에서 5개였다. GPU에서는 하나였던 검출이 NPU에서 여러 개로 늘었다면 이 부분을 확인해 볼 만하다.

h-maxima는 $$f-h$$에서 시작해 $$f$$를 넘지 않게 재구성하고, 원래 값과의 차이가 $$h$$인 곳만 봉우리로 고른다. 주변과 이어지는 길에서 $$h$$보다 깊이 내려가야 따로 떨어진 봉우리로 인정한다는 뜻이다. $$h$$를 잡음의 6배로 두면 세 경우 모두 하나였고, 양자화한 logit에서는 반올림 간격의 1.5배로 충분했다. 이어진 화소를 하나로 묶은 다음 중심을 쓰면 된다.

## 정리

Top-hat은 흐린 영상을 빼는 방법보다 경계와 경사에 강하다. 대신 최솟값을 쓰기 때문에 잡음이 있으면 배경을 낮게 잡는다. 넓은 배경에서 작은 결함을 찾을 때는 top-hat을, 모양으로 골라야 할 때는 선분 kernel이나 재구성을 쓰고, 문턱값은 정상 영상에서 잰 분포로 정한다.

## 참고 문헌

- S. R. Sternberg, Grayscale Morphology, Computer Vision, Graphics, and Image Processing 35(3), 333-355, 1986
- M. van Herk, A Fast Algorithm for Local Minimum and Maximum Filters on Rectangular and Octagonal Kernels, Pattern Recognition Letters 13, 517-521, 1992
- J. Gil, M. Werman, Computing 2-D Min, Median, and Max Filters, IEEE Transactions on Pattern Analysis and Machine Intelligence 15(5), 504-507, 1993
- L. Vincent, Morphological Grayscale Reconstruction in Image Analysis: Applications and Efficient Algorithms, IEEE Transactions on Image Processing 2(2), 176-201, 1993
- X. Zhou, D. Wang, P. Krähenbühl, Objects as Points, arXiv:1904.07850, 2019
