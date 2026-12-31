---
layout: post
title: "[영상처리] 윤곽선과 Fourier Descriptor"
date: 2024-09-29 15:39:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Binary Image
  - Fourier Descriptor
  - Contour
  - Instance Segmentation
excerpt: "물체의 윤곽을 복소수 함수로 보고 푸리에 급수로 나타내는 Fourier descriptor를 정리했다. 꺾은선의 계수, 넓이와 둘레의 식, 시작점과 회전을 맞추는 방법을 유도하고, COCO의 물체를 몇 개의 값으로 나타낼 수 있는지 재 보았다."
math: true
---

## 소개

Mask의 윤곽을 한 바퀴 따라가면 위치가 주기적으로 반복된다. 좌표를 $$x+iy$$로 묶으면 윤곽은 주기가 $$2\pi$$인 복소수 함수 하나가 되고, 푸리에 급수의 계수 몇 개로 모양을 나타낼 수 있다.

{% include plot.html src="fourier-descriptor/hook" w=736 h=215 mw=350 mh=400 alt="고양이의 윤곽을 푸리에 급수의 1, 3, 10, 40항까지로 그린 그림. K가 1이면 타원, 3이면 몸이 기운 모양, 10이면 머리와 몸이 구분되고 40이면 발과 털의 모양까지 나온다" text="\(-K\)에서 \(K\)까지의 항으로 그렸다. 원래 mask와의 IoU는 차례로 0.67, 0.82, 0.95, 0.99이다." %}

확인한 내용은 다음과 같다.

1. 꺾은선의 계수는 적분 없이 꼭짓점만으로 정확하게 계산되고, 크기는 $$1/k^2$$로 줄어든다.
2. 넓이와 둘레를 계수로 쓰면 $$P^2-4\pi A\ge0$$이 바로 증명된다.
3. COCO 물체 1,200개에서 값 42개($$K=10$$)로 만든 윤곽의 평균 IoU는 0.955이고, 28×28 mask의 0.954와 같다.
4. `CHAIN_APPROX_SIMPLE`로 받은 점을 그대로 FFT에 넣으면 같은 물체를 돌리기만 해도 계수가 평균 27% 바뀐다.
5. 시작점을 둘레의 1%만 옮겨도 계수는 7.6% 달라진다. 모양은 그대로이다.

## 꺾은선의 계수

윤곽을 일정한 속력으로 따라가는 함수를 $$z(t)$$라고 쓴다. $$t$$는 0에서 $$2\pi$$까지이고, 둘레가 $$P$$이면 속력은 $$\vert z'\vert=P/2\pi$$이다. 계수의 정의는 [푸리에 급수](/영상처리/2023/01/12/Fourier-Series/)와 같다.

$$c_k=\frac1{2\pi}\int_0^{2\pi}z(t)\,e^{-ikt}\,dt$$

$$z(t)=\sum_kc_k\,e^{ikt}$$

화소의 윤곽은 꺾은선이므로 이 적분을 정확하게 계산할 수 있다. 부분적분을 한 번 하면 $$z$$ 대신 $$z'$$이 나오고, $$z'$$은 $$t_j$$에서 $$t_{j+1}$$까지의 변 위에서 상수 $$v_j$$이다.

$$\begin{aligned}c_k&=\frac1{2\pi ik}\int_0^{2\pi}z'\,e^{-ikt}\,dt\\&=\frac1{2\pi k^2}\sum_jv_j\left(e^{-ikt_{j+1}}-e^{-ikt_j}\right)\end{aligned}$$

합을 꼭짓점별로 다시 묶으면 꺾이는 곳에서 속도가 바뀐 양만 남는다.

$$c_k=\frac1{2\pi k^2}\sum_j(v_{j-1}-v_j)\,e^{-ikt_j}$$

합은 $$k$$가 커져도 일정한 크기를 넘지 않으므로 꺾은선의 계수는 $$1/k^2$$로 줄어든다. 한 변이 100인 정사각형에서 계산하면 $$k^2\vert c_k\vert$$가 $$k=1,-3,5,-7,\dots$$에서 모두 57.3이고 나머지는 0이다. 0이 되는 이유는 대칭이다. 정$$n$$각형은 한 변만큼 가면 $$2\pi/n$$만큼 돌린 것과 같으므로 $$k-1$$이 $$n$$의 배수인 계수만 남는다.

항이 세 개일 때의 모양은 타원이다. $$c_1e^{it}+c_{-1}e^{-it}$$은 서로 반대로 도는 두 원을 더한 것이고, 긴 반지름은 $$\vert c_1\vert+\vert c_{-1}\vert$$, 짧은 반지름은 둘의 차이다.

## 넓이와 둘레

닫힌 곡선이 둘러싼 넓이는 $$A=\frac12\,\text{Im}\oint\bar z\,z'\,dt$$이다. 급수를 넣으면 $$k$$가 다른 항은 적분해서 0이 되므로 다음과 같다.

$$A=\pi\sum_kk\,\vert c_k\vert^2$$

속력이 일정하므로 둘레도 계수로 쓸 수 있다.

$$\frac{P^2}{4\pi^2}=\frac1{2\pi}\int_0^{2\pi}\vert z'\vert^2\,dt=\sum_kk^2\,\vert c_k\vert^2$$

두 식을 빼면 다음이 나온다. $$k^2-k$$는 정수에서 음수가 되지 않는다.

$$P^2-4\pi A=4\pi^2\sum_k(k^2-k)\,\vert c_k\vert^2\ge0$$

같은 둘레에서 넓이가 가장 큰 도형이 원이라는 것이 이렇게 증명된다. 등호는 $$c_0$$과 $$c_1$$만 있을 때, 즉 원일 때만 성립한다. $$k^2$$에 가까운 가중치가 붙으므로 윤곽의 작은 요철이 이 값을 크게 바꾼다. [영상 모멘트](/영상처리/2024/09/24/Image-Moments/)에서 $$4\pi A/P^2$$이 잡음에 약했던 이유가 이것이다.

## 몇 개가 필요한가

COCO val2017에서 polygon 하나로 된 물체 1,200개를 골라 모양을 얼마나 정확하게 나타낼 수 있는지 재 보았다. 넓이가 32×32화소보다 큰 물체만 썼다. 항을 $$K$$까지 쓰면 복소수 $$2K+1$$개, 실수로는 $$4K+2$$개이다.

{% include plot.html src="fourier-descriptor/coco" w=736 h=290 mw=350 mh=300 alt="값의 개수에 따른 평균 IoU. 푸리에 계수는 22개에서 0.898, 42개에서 0.955, 122개에서 0.987이다. 36방향 거리는 0.924, 14×14 mask는 0.913, 28×28 mask는 0.954이다" text="예측 오차가 없을 때의 값이다." %}

| 표현 | 값의 개수 | 평균 IoU | 하위 10% |
|:--|--:|--:|--:|
| 푸리에, $$K=5$$ | 22 | 0.898 | 0.800 |
| 36방향 거리 | 36 | 0.924 | 0.824 |
| 푸리에, $$K=10$$ | 42 | 0.955 | 0.907 |
| 28×28 mask | 784 | 0.954 | 0.926 |

36방향 거리는 무게중심에서 10도 간격으로 경계까지의 거리를 잰 것이고 PolarMask가 쓰는 표현이다. 한 방향에 경계가 여러 번 나오는 모양은 나타낼 수 없다. 푸리에 계수에는 이런 제한이 없다. 다만 물체가 가려져서 두 조각으로 나뉘거나 구멍이 있으면 윤곽이 하나가 아니므로 둘 다 쓸 수 없다.

## 두 윤곽 맞추기

물체를 옮기면 $$c_0$$만 바뀐다. $$\alpha$$만큼 돌리면 모든 계수에 $$e^{i\alpha}$$가, 크기를 $$r$$배 하면 $$r$$이 곱해진다. 시작점을 $$\tau$$만큼 옮기면 $$c_k$$에 $$e^{ik\tau}$$가 곱해진다. 위상을 버리고 $$\vert c_k\vert/\vert c_1\vert$$만 쓰면 네 가지 모두에 대해 바뀌지 않는 값이 된다.

대신 위상에 있던 모양의 정보도 없어진다. 고양이의 계수에서 크기는 그대로 두고 위상만 임의로 바꾸면 전혀 다른 모양이 된다.

{% include plot.html src="fourier-descriptor/phase" w=736 h=250 mw=350 mh=420 alt="고양이의 윤곽과 위상만 바꾼 윤곽. 계수의 크기는 모든 k에서 같지만 모양이 다르다" text="두 모양은 \(\vert c_k\vert\)로 구별할 수 없다. 가장 잘 맞게 돌려도 IoU는 0.705이다." %}

위상을 버리지 않고 직접 맞추는 방법이 낫다. 두 윤곽의 계수를 $$a_k$$와 $$b_k$$라고 하면 줄여야 할 값은 다음과 같다. 복소수 $$s$$는 크기와 회전을 함께 나타낸다.

$$\epsilon(\tau,s)=\sum_{k\ne0}\left\vert a_k-s\,e^{ik\tau}\,b_k\right\vert^2$$

$$\tau$$를 고정하면 $$s$$에 대한 최소제곱 문제이다. 답을 넣어 정리하면 첫 항만 $$\tau$$와 관계가 있다.

$$q(\tau)=\sum_ka_k\,\bar b_k\,e^{-ik\tau}$$

$$\min_s\epsilon=\sum_k\vert a_k\vert^2-\frac{\vert q(\tau)\vert^2}{\sum_k\vert b_k\vert^2}$$

$$q(\tau)$$는 $$a_k\bar b_k$$를 푸리에 변환한 것이므로 FFT 한 번이면 모든 시작점에서 값을 얻는다. $$\vert q\vert$$가 가장 큰 곳을 고르면 시작점과 회전과 크기가 한꺼번에 정해진다.

## 점의 간격

위의 식은 모두 속력이 일정하다는 가정에서 나왔다. `findContours`의 결과는 그렇지 않다. `CHAIN_APPROX_NONE`은 가로세로로 1, 대각선으로 $$\sqrt2$$씩 움직이고, `CHAIN_APPROX_SIMPLE`은 꺾이는 점만 남기므로 간격이 제각각이다. 고양이 mask를 0도에서 90도까지 5도씩 돌리면서 $$\vert c_k\vert/\vert c_1\vert$$가 얼마나 바뀌는지 비교했다.

| 점을 넣는 방법 | 평균 | 최대 |
|:--|--:|--:|
| 둘레를 따라 같은 간격 | 1.7% | 2.8% |
| `CHAIN_APPROX_NONE` 순서 | 4.9% | 9.9% |
| `CHAIN_APPROX_SIMPLE` 순서 | 26.5% | 37.9% |

FFT를 하기 전에 둘레의 길이를 기준으로 점을 다시 뽑거나, 앞의 꼭짓점 식으로 계산해야 한다.

## 윤곽을 부드럽게 할 때

윤곽의 계단을 없애려고 점마다 양옆의 평균 쪽으로 조금씩 옮기는 방법을 자주 쓴다.

$$z_j\leftarrow z_j+\lambda\left(\frac{z_{j-1}+z_{j+1}}2-z_j\right)$$

점이 $$n$$개이고 $$\omega=2\pi k/n$$이면 한 번 할 때마다 계수에 $$1-\lambda(1-\cos\omega)$$가 곱해진다. $$k=0$$이 아닌 모든 계수가 작아지므로 여러 번 하면 물체도 작아진다. 원에서는 $$c_1$$이 반지름이므로 원이 그대로 줄어든다.

Taubin의 방법은 $$\lambda$$로 한 번, 음수 $$\mu$$로 한 번을 번갈아 한다. 두 번의 결과를 곱하면 다음과 같다.

$$\left(1-\lambda(1-\cos\omega)\right)\left(1-\mu(1-\cos\omega)\right)$$

이 값은 $$1-\cos\omega=1/\lambda+1/\mu$$에서 다시 1이 된다. 그보다 낮은 주파수는 거의 그대로 두고 높은 주파수만 줄이는 필터이다. $$\lambda=0.5$$, $$\mu=-0.526$$이면 경계가 0.1이고, 점 1,024개에서는 $$k=73$$이다.

{% include plot.html src="fourier-descriptor/smooth" w=736 h=285 mw=350 mh=160 alt="고양이의 앞발 부분 윤곽. 평균만 400번 하면 발이 짧아지고 오목한 곳이 메워진다. Taubin의 방법을 200번 하면 원래 윤곽과 거의 같다" text="회색은 원래 mask이다. 전체 mask와의 IoU는 0.958과 0.997이다." %}

평균만 400번 하면 둘레가 13% 줄고 발의 끝이 깎인다. 두 값을 번갈아 200번 하면 계산량은 같은데 넓이가 0.05%만 바뀐다.

## 코드

꼭짓점으로 계수를 계산해 위의 식을 확인하고, 시작점과 회전과 크기가 다른 두 윤곽을 맞췄다.

```python
import numpy as np

def series(z, K):
    """꼭짓점 z를 이은 닫힌 꺾은선의 푸리에 계수"""
    w = np.r_[z, z[0]]
    step = np.abs(np.diff(w))
    t = np.r_[0, np.cumsum(step)] / step.sum() * 2 * np.pi
    v = np.diff(w) / np.diff(t)
    k = np.r_[-K:0, 1:K + 1]
    c = (v * np.diff(np.exp(-1j * k[:, None] * t))).sum(1)
    return k, c / (2 * np.pi * k**2), step.sum()

def points(z, n):
    """둘레를 따라 같은 간격으로 놓인 점 n개"""
    w = np.r_[z, z[0]]
    s = np.r_[0, np.cumsum(np.abs(np.diff(w)))]
    t = np.arange(n) * s[-1] / n
    return np.interp(t, s, w.real) + 1j * np.interp(t, s, w.imag)

def match(a, b):
    """b를 옮기고 돌리고 확대해서 a에 맞춘다"""
    A, B = np.fft.fft(a - a.mean()), np.fft.fft(b - b.mean())
    x = np.fft.ifft(A * B.conj())
    i = np.abs(x).argmax()
    return i, x[i] * len(a) / (np.abs(B)**2).sum()

area = lambda z: .5 * (z.conj() * np.roll(z, -1)).imag.sum()

penta = 100 * np.exp(2j * np.pi * np.arange(5) / 5)
k, c, L = series(penta, 12)
print('정오각형', {int(i): round(float(i * i * abs(a)), 2)
              for i, a in zip(k, c) if abs(a) > 1e-9})
arrow = np.array([0, 60 + 30j, 45 + 30j, 45 + 90j, 15 + 90j, 15 + 30j,
                  -20 + 30j])
k, c, L = series(arrow, 20000)
p = abs(c)**2
print('넓이', f'{area(arrow):.2f} {np.pi * (k * p).sum():.2f}')
print('둘레^2 - 4 pi 넓이', f'{L**2 - 4 * np.pi * area(arrow):.1f}',
      f'{4 * np.pi**2 * ((k * k - k) * p).sum():.1f}')

a = points(arrow, 720)
b = np.roll(points(arrow, 720), -200) * .5 * np.exp(1j * np.pi / 5) + 70
i, s = match(a, b)
print(f'시작점 {i}, 배율 {abs(s):.4f}, '
      f'회전 {np.degrees(np.angle(s)):.2f}도')
```

```
정오각형 {-9: 87.51, -4: 87.51, 1: 87.51, 6: 87.51, 11: 87.51}
넓이 3000.00 3000.00
둘레^2 - 4 pi 넓이 54193.3 54189.4
시작점 200, 배율 2.0000, 회전 -36.00도
```

정오각형에서는 $$k-1$$이 5의 배수인 계수만 남았다. 마지막 줄은 0.5배로 줄이고 36도 돌린 윤곽을 원래대로 맞춘 결과라서 배율이 2, 회전이 −36도이다.

## 윤곽을 예측하는 모델

FCENet은 글자 영역의 윤곽을 $$K=5$$까지의 계수로 예측한다. 이 표현을 학습에 쓸 때는 시작점을 어떻게 정하는지가 중요하다. 시작점을 둘레의 1%만 옮겨도 $$k=10$$의 위상은 36도 바뀌고, COCO 물체에서 계수 전체의 차이는 평균 7.6%이다. 5%를 옮기면 37%이다. 정답의 모양은 그대로인데 회귀할 값만 바뀌는 것이다.

FCENet은 중심에서 오른쪽으로 그은 수평선이 윤곽과 만나는 점을 시작점으로 정하고 시계 방향으로 따라간다. 손실도 계수의 차이가 아니라 계수로 윤곽을 다시 그린 다음 점 사이의 거리로 계산한다. 물체가 조금만 돌아도 이 시작점은 윤곽 위에서 움직이므로 계수를 직접 비교하는 손실보다 이 방법이 자연스럽다. 비슷한 표현을 직접 만든다면 앞의 $$q(\tau)$$로 시작점을 맞춘 다음 비교하는 방법도 쓸 수 있다.

## 정리

Fourier descriptor는 윤곽 하나로 된 물체를 적은 값으로 나타낸다. 점을 같은 간격으로 놓고, 위상을 버리지 말고 시작점과 회전을 맞춘 다음 비교한다. 구멍이 있거나 조각으로 나뉜 물체에는 mask를 쓴다.

## 참고 문헌

- G. H. Granlund, Fourier Preprocessing for Hand Print Character Recognition, IEEE Transactions on Computers C-21(2), 195-201, 1972
- C. T. Zahn, R. Z. Roskies, Fourier Descriptors for Plane Closed Curves, IEEE Transactions on Computers C-21, 269-281, 1972
- G. Taubin, Curve and Surface Smoothing without Shrinkage, ICCV 1995
- E. Xie et al., PolarMask: Single Shot Instance Segmentation with Polar Representation, CVPR 2020
- Y. Zhu et al., Fourier Contour Embedding for Arbitrary-Shaped Text Detection, CVPR 2021
