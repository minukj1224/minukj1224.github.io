---
layout: post
title: "[영상처리] ISTA와 FISTA"
date: 2024-01-19 23:44:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Restoration
  - ISTA
  - FISTA
  - Sparse Regularization
  - Deblurring
excerpt: "절댓값이 들어간 복원 식을 경사 하강과 soft threshold를 번갈아 하며 푸는 ISTA를 유도하고, 가속한 FISTA의 계수가 어떤 조건에서 나오는지 정리했다. 단계의 크기를 어디까지 키울 수 있는지, 주파수마다 얼마나 빨리 복원되는지 계산하고, 반복을 신경망의 층으로 바꾼 LISTA를 작게 학습해 비교했다."
math: true
---

## 소개

흐린 사진을 복원할 때 "원본의 wavelet 계수는 대부분 0에 가깝다"는 조건을 넣으면 다음 식이 된다.

$$\min_x\ \frac12\Vert Hx-y\Vert^2+\lambda\Vert Wx\Vert_1$$

$$y$$는 관측한 사진, $$H$$는 흐림, $$W$$는 직교 wavelet 변환이고 $$\Vert\cdot\Vert_1$$은 절댓값의 합이다. 둘째 항이 제곱이면 [Wiener filter](/영상처리/2023/09/22/Wiener-Filter/)처럼 주파수마다 나눗셈으로 풀린다. $$H$$가 없으면 [wavelet 계수](/영상처리/2023/03/25/Wavelet-Transform/)에 soft threshold를 적용하면 끝난다. 둘이 함께 있으면 한 번에 풀리지 않는다. $$H$$는 주파수에서, 절댓값은 wavelet 계수에서 따로따로 풀리기 때문이다.

ISTA(iterative shrinkage-thresholding algorithm)는 두 계산을 번갈아 하는 방법이고, FISTA는 바로 앞의 결과를 이용해 ISTA를 가속한 방법이다.

{% include plot.html src="ista/hook" w=736 h=215 mw=350 mh=400 alt="흐린 고양이 사진을 복원한 결과. Wiener filter는 전체에 잡음이 보이고, FISTA로 100번 반복한 결과는 눈의 윤곽이 선명하면서 털이 매끄럽다" text="표준편차 2인 Gaussian으로 흐리게 하고 표준편차 1의 잡음을 더했다. PSNR은 순서대로 33.0, 35.4, 37.1 dB이다." %}

두 방법은 코드로 세 줄 정도 다르다. 그 세 줄에 있는 $$\frac{1+\sqrt{1+4t^2}}2$$이라는 수가 어디에서 나오는지, 얼마나 빨라지는지를 중심으로 정리했다.

1. ISTA의 한 번은 목적 함수보다 항상 크거나 같은 이차식을 최소화하는 계산이다. 그래서 반복해도 값이 커지지 않는다.
2. FISTA의 계수는 부등식을 차례로 더할 때 중간 항이 모두 없어지는 조건에서 나온다. 최솟값과의 차이의 상한이 $$1/k$$에서 $$1/k^2$$로 바뀐다.
3. 최솟값과의 상대 차이가 0.1%보다 작아질 때까지 ISTA는 538번, FISTA는 62번 반복했다.
4. FISTA는 단계의 크기에 더 민감하다. ISTA는 $$2/L$$까지 수렴하지만 FISTA는 $$4/(3L)$$을 넘으면 발산한다.

## 목적 함수보다 큰 이차식

목적 함수에서 매끄러운 부분과 그 기울기는 다음과 같다.

$$\begin{gathered}f(x)=\frac12\Vert Hx-y\Vert^2\\[4pt]\nabla f(x)=H^{\mathsf T}(Hx-y)\end{gathered}$$

$$f$$는 이차식이므로 임의의 점 $$v$$를 기준으로 정확히 전개된다.

$$\begin{aligned}f(x)=f(v)&+\nabla f(v)^{\mathsf T}(x-v)\\[4pt]&+\frac12\Vert H(x-v)\Vert^2\end{aligned}$$

마지막 항은 $$H^{\mathsf T}H$$의 가장 큰 고윳값 $$L$$로 누를 수 있다. 합이 1인 흐림은 주파수 응답의 최댓값이 1이므로 $$L=1$$이다.

$$f(x)\le f(v)+\nabla f(v)^{\mathsf T}(x-v)+\frac L2\Vert x-v\Vert^2$$

양변에 $$\lambda\Vert Wx\Vert_1$$을 더하고 오른쪽을 완전제곱으로 묶은 것을 $$Q(x;v)$$라고 한다.

$$\begin{aligned}Q(x;v)=\ &\frac L2\Bigl\Vert x-\Bigl(v-\frac{\nabla f(v)}L\Bigr)\Bigr\Vert^2\\[4pt]&+\lambda\Vert Wx\Vert_1+\text{상수}\end{aligned}$$

$$H$$가 없어지고 단순한 제곱 거리만 남았다. $$W$$가 직교 행렬이라 거리는 wavelet 계수에서 재도 같다. 따라서 $$Q$$를 최소화하는 것은 계수마다 따로 하는 soft threshold이다.

$$x_{k+1}=W^{\mathsf T}S_{\lambda/L}\Bigl(W\bigl(x_k-\tfrac1L\nabla f(x_k)\bigr)\Bigr)$$

$$S_\tau(a)=\mathrm{sign}(a)\max(\vert a\vert-\tau,0)$$

경사 하강을 한 번 하고 계수를 $$\lambda/L$$만큼 줄이는 것이 ISTA이다. 전체 목적 함수를 $$F$$라고 하면 $$Q(x;v)\ge F(x)$$이고 $$x=v$$에서는 둘이 같다. $$Q(\cdot\,;x_k)$$를 최소화했으므로 값이 커질 수 없다.

$$F(x_{k+1})\le Q(x_{k+1};x_k)\le Q(x_k;x_k)=F(x_k)$$

반복이 멈춘 곳에서는 0이 아닌 계수의 기울기 크기가 정확히 $$\lambda$$이고 0인 계수에서는 $$\lambda$$ 이하여야 한다. 고양이 사진에서 6,000번 반복한 결과를 확인하면, 계수 102,300개 가운데 6.0%가 0이 아니었고 그 자리의 기울기는 $$1.0000\lambda$$, 나머지에서 가장 큰 값은 $$0.9999\lambda$$였다.

## 1/k로 줄어드는 이유

$$v$$에서 출발해 한 번 계산한 결과를 $$p$$라고 하면, 임의의 영상 $$z$$에 대해 다음 부등식이 성립한다.

$$F(p)-F(z)\le\frac L2\bigl(\Vert v-z\Vert^2-\Vert p-z\Vert^2\bigr)$$

$$Q(\cdot\,;v)$$는 $$\frac L2\Vert x\Vert^2$$에 볼록 함수를 더한 모양이고 $$p$$에서 최소이므로 $$Q(z;v)\ge Q(p;v)+\frac L2\Vert z-p\Vert^2$$이다. 한편 $$f$$가 볼록하면 접선이 $$f$$보다 아래에 있어서 $$Q(z;v)\le F(z)+\frac L2\Vert z-v\Vert^2$$이다. 두 식과 $$Q(p;v)\ge F(p)$$를 합치면 위의 부등식이 된다.

ISTA에서는 $$v=x_k$$, $$p=x_{k+1}$$이다. $$z$$에 해 $$x^*$$를 넣고 $$K$$번 더하면 오른쪽의 중간 항이 모두 없어진다. $$F(x_k)$$는 커지지 않으므로 왼쪽의 합은 마지막 차이의 $$K$$배 이상이다.

$$F(x_K)-F(x^*)\le\frac{L\Vert x_0-x^*\Vert^2}{2K}$$

## 가속 계수가 나오는 과정

부등식에서 출발점 $$v$$와 비교하는 점 $$z$$는 마음대로 정할 수 있다. FISTA는 $$z$$를 현재의 결과와 해 사이의 점으로 놓는다.

$$z=\Bigl(1-\frac1t\Bigr)x_k+\frac1t\,x^*,\qquad t\ge1$$

$$F$$가 볼록하므로 $$F(z)$$는 $$F(x_k)$$와 $$F(x^*)$$를 같은 비율로 섞은 값보다 크지 않다. $$\delta_k=F(x_k)-F(x^*)$$로 쓰고 양변에 $$t^2$$을 곱한다.

$$\begin{aligned}t^2\delta_{k+1}-&(t^2-t)\,\delta_k\\[4pt]\le\ &\frac L2\Vert t\,v_k-(t-1)x_k-x^*\Vert^2\\[4pt]&-\frac L2\Vert t\,x_{k+1}-(t-1)x_k-x^*\Vert^2\end{aligned}$$

이번 반복의 $$t$$를 $$t_{k+1}$$, 앞 반복의 것을 $$t_k$$로 쓴다. 차례로 더할 때 중간 항이 모두 없어지려면 왼쪽에서는 $$\delta_k$$의 계수가 서로 같고, 오른쪽에서는 이번의 첫 항이 앞의 마지막 항과 같아야 한다.

$$\begin{gathered}t_{k+1}^2-t_{k+1}=t_k^2\\[4pt]t_{k+1}v_k-(t_{k+1}-1)x_k=t_kx_k-(t_k-1)x_{k-1}\end{gathered}$$

첫 식을 $$t_{k+1}$$에 대해 풀고 둘째 식을 $$v_k$$에 대해 풀면 FISTA가 된다.

$$\begin{gathered}t_{k+1}=\frac{1+\sqrt{1+4t_k^2}}2\\[4pt]v_k=x_k+\frac{t_k-1}{t_{k+1}}(x_k-x_{k-1})\end{gathered}$$

$$t_1=1$$에서 시작하면 매번 $$1/2$$보다 많이 커져서 $$t_K\ge(K+1)/2$$이다. 남은 항만 쓰면 $$t_K^2\delta_K\le\frac L2\Vert x_0-x^*\Vert^2$$이므로 상한이 $$1/K^2$$로 줄어든다.

$$F(x_K)-F(x^*)\le\frac{2L\Vert x_0-x^*\Vert^2}{(K+1)^2}$$

{% include plot.html src="ista/conv" w=736 h=300 mw=350 mh=340 alt="반복 횟수에 따른 목적 함수와 최솟값의 상대 차이. ISTA는 1000번에 0.0003, FISTA는 100번에 0.0002까지 내려간다. 다시 시작하는 FISTA는 250번 이후에 더 빨리 내려간다. 점선으로 그린 두 상한은 실제 값보다 위에 있다" text="고양이 사진의 복원에서 \(\lambda=0.2\)일 때의 값이다. 상한은 가장 나쁜 경우의 값이라 실제로는 더 빠르다. 100번에서 ISTA는 상한의 1/15, FISTA는 1/31이었다." %}

[TV](/영상처리/2024/01/09/Total-Variation/)를 풀 때 쓴 ADMM과도 비교했다. 표는 상대 차이가 정해진 값보다 작아질 때까지의 반복 횟수이다.

| 상대 차이 | ISTA | FISTA | ADMM |
|---:|---:|---:|---:|
| 1% | 90 | 24 | 5 |
| 0.1% | 538 | 62 | 12 |
| 0.01% | 1000 초과 | 121 | 38 |

흐림은 주파수에서 바로 나눌 수 있으므로 이 문제에서는 ADMM이 가장 빨랐다. 다만 $$\rho=0.02$$로 골랐을 때의 값이고, $$\rho=0.3$$으로 바꾸면 0.1%까지 162번이 필요했다. FISTA는 정할 값이 $$L$$뿐이고 $$H$$와 $$H^{\mathsf T}$$를 곱할 수만 있으면 되므로, 일부 화소만 관측했거나 나눗셈으로 풀리지 않는 문제에도 그대로 쓸 수 있다.

## 주파수마다 다른 속도

절댓값 항을 잠시 빼고 $$L=1$$이라고 하면 주파수마다 따로 계산된다. $$\mu=\vert H\vert^2$$인 주파수의 오차를 $$\varepsilon_k$$라고 하면 ISTA는 $$\varepsilon_{k+1}=(1-\mu)\varepsilon_k$$이다. FISTA의 가속 계수는 $$k$$가 커지면 $$1-3/k$$에 가까워지므로 다음과 같다.

$$\varepsilon_{k+1}\approx(1-\mu)\Bigl(\varepsilon_k+\Bigl(1-\frac3k\Bigr)(\varepsilon_k-\varepsilon_{k-1})\Bigr)$$

$$\mu$$가 작을 때 $$k$$를 연속 변수로 보면 차분이 미분으로 바뀌고, 해는 Bessel 함수가 된다.

$$\varepsilon''+\frac3k\varepsilon'+\mu\varepsilon=0\;\Rightarrow\;\frac{\varepsilon_k}{\varepsilon_0}=\frac{2J_1(k\sqrt\mu)}{k\sqrt\mu}$$

{% include plot.html src="ista/bessel" w=736 h=270 mw=350 mh=290 alt="μ가 0.001일 때 반복 횟수에 따른 남은 오차. ISTA는 1000번 뒤에도 0.37이 남고, FISTA는 120번 부근에서 0을 지나 음수가 된 뒤 진동하면서 줄어든다. Bessel 함수의 곡선이 FISTA와 거의 겹친다" text="\(\mu=0.001\)일 때의 오차이다. 표준편차 2인 Gaussian 흐림에서는 주파수 0.21이 여기에 해당한다." %}

ISTA가 $$e^{-\mu k}$$로 줄어드는 데 비해 FISTA는 $$k\sqrt\mu$$의 함수이다. 오차를 10%로 줄이는 데 필요한 횟수가 ISTA는 $$2.3/\mu$$, FISTA는 $$3.4/\sqrt\mu$$ 정도이다. $$\mu=0.001$$이면 2,302번과 106번이다. 약하게 남아 있는 높은 주파수일수록 차이가 커진다.

그림에서 오차가 0을 지나 $$-0.12$$까지 내려간다. 가속 때문에 해를 지나쳤다가 돌아오는 것이고, FISTA의 목적 함수가 가끔 다시 커지는 이유이다. 고양이 사진에서는 291번째에 처음 커졌고, 1,000번 가운데 137번이 그랬다. O'Donoghue와 Candès는 이번에 움직인 방향이 기울기와 어긋나면, 곧 $$(v_k-x_{k+1})^{\mathsf T}(x_{k+1}-x_k)\gt0$$이면 $$t$$를 1로 놓고 다시 시작하는 방법을 제안했다. 이렇게 하면 한 번도 커지지 않았고 1,000번 뒤의 상대 차이가 $$4\times10^{-8}$$에서 $$2\times10^{-12}$$로 줄었다. 영상 복원에 필요한 정밀도에서는 차이가 없었다.

## 단계의 크기

단계 $$1/L$$ 대신 $$s/L$$을 쓰면 가장 큰 고윳값의 오차는 ISTA에서 매번 $$1-s$$배가 된다. $$\vert1-s\vert\lt1$$이어야 하므로 한계는 $$s=2$$이다.

FISTA는 오래 반복하면 가속 계수가 1에 가까워진다. $$b=1-s$$로 쓰면 오차의 점화식과 특성 방정식은 다음과 같다.

$$\begin{gathered}\varepsilon_{k+1}=b\,(2\varepsilon_k-\varepsilon_{k-1})\\[4pt]r^2-2br+b=0\;\Rightarrow\;r=b\pm\sqrt{b^2-b}\end{gathered}$$

$$0\le b\le1$$이면 두 근이 켤레 복소수이고 크기는 $$\sqrt b$$라서 수렴한다. $$b\lt0$$이면 큰 쪽의 크기가 $$\vert b\vert+\sqrt{b^2+\vert b\vert}$$이다. 이 값이 1보다 작을 조건을 풀면 $$\vert b\vert\lt1/3$$, 곧 $$s\lt4/3$$이다.

{% include plot.html src="ista/step" w=736 h=270 mw=350 mh=290 alt="단계의 크기에 따라 가장 큰 고윳값의 오차에 곱해지는 값. ISTA는 1에서 0이 되고 2에서 1에 닿는다. FISTA는 1에서 0이 된 뒤 급하게 커져 4/3에서 1을 넘는다" text="가장 큰 고윳값의 오차에 한 번마다 곱해지는 값이다. FISTA는 가속 계수가 1일 때를 계산했다." %}

사진으로 확인하면 FISTA는 $$1.33/L$$에서 정상으로 수렴했고 $$1.36/L$$에서는 400번 만에 목적 함수가 최솟값의 1,500만 배로 커졌다. ISTA는 $$1.95/L$$에서도 수렴했고 0.1%까지 276번으로 $$1/L$$일 때의 절반이었다. $$2.05/L$$에서는 발산했다.

$$L$$을 power iteration으로 추정하면 실제보다 작은 값에서 시작해 올라간다. 덜 수렴한 $$L$$을 쓰면 단계가 커지는 셈이므로, FISTA에서는 추정한 값에 여유를 두어야 한다.

## 복원한 결과

$$\lambda$$를 바꿔 가며 300번 반복한 PSNR(dB)이다. Wavelet은 db4를 5단계로 썼다.

| $$\lambda$$ | 고양이 | 나무 |
|---:|---:|---:|
| 0.02 | 33.55 | 30.43 |
| 0.05 | 36.09 | 31.45 |
| 0.1 | 36.66 | 31.58 |
| 0.2 | 36.78 | 31.54 |
| 0.4 | 36.67 | 31.36 |
| Wiener filter | 35.43 | 31.60 |

고양이 사진에서는 Wiener filter보다 1.4 dB 높았지만 잔가지가 많은 나무 사진에서는 차이가 없었다. 직교 wavelet은 두 칸마다 하나씩 계수를 남기므로 에지의 위치에 따라 결과가 달라진다. 반복할 때마다 영상을 무작위로 몇 픽셀 옮긴 뒤 threshold하고 다시 제자리로 옮기면 이 영향이 평균된다. $$\lambda=0.05$$에서 고양이는 37.14, 나무는 32.12 dB가 되었다.

반복 횟수도 결과를 바꾼다. $$\lambda=0.2$$인 고양이 사진에서 FISTA의 PSNR은 100번에 37.12 dB였다가 끝까지 수렴하면 36.79 dB로 낮아졌다. 목적 함수의 최솟값이 원본과 가장 가까운 영상은 아니라는 뜻이다. 두 방법을 PSNR로 비교할 때는 식이 다른 것인지 덜 수렴한 것인지 구별해야 한다.

## 구현

```python
import cv2
import numpy as np
import pywt

x = cv2.imread("cat.webp", 0)[190:510, 330:650].astype(np.float64)
f = np.fft.fftfreq(320)
g = np.exp(-2 * np.pi ** 2 * 2 ** 2 * f ** 2)
H = np.outer(g, g)                      # 표준편차 2인 Gaussian 흐림의 응답


def blur(v):
    return np.fft.ifft2(H * np.fft.fft2(v)).real


y = blur(x) + np.random.default_rng(0).normal(0, 1, x.shape)


def prox(v, t):
    """직교 wavelet 계수를 t만큼 줄인다. 맨 위의 근사 계수는 그대로 둔다"""
    c = pywt.wavedec2(v, "db4", mode="periodization", level=5)
    c[1:] = [tuple(pywt.threshold(d, t, "soft") for d in level)
             for level in c[1:]]
    return pywt.waverec2(c, "db4", mode="periodization")


def deblur(n, lam=0.2, L=1.0, momentum=True):
    u = v = y
    t = 1.0
    for _ in range(n):
        new = prox(v - blur(blur(v) - y) / L, lam / L)    # H는 대칭이다
        t_new = (1 + np.sqrt(1 + 4 * t * t)) / 2
        v = new + (t - 1) / t_new * (new - u) if momentum else new
        u, t = new, t_new
    return u


def psnr(a, b):
    return 10 * np.log10(255 ** 2 / np.mean((a - b) ** 2))


print(f"흐린 사진 {psnr(y, x):.2f} dB")
for n in (10, 30, 100):
    print(f"{n}번: ISTA {psnr(deblur(n, momentum=False), x):.2f}, "
          f"FISTA {psnr(deblur(n), x):.2f} dB")
```

```
흐린 사진 32.96 dB
10번: ISTA 34.94, FISTA 35.38 dB
30번: ISTA 35.61, FISTA 36.58 dB
100번: ISTA 36.33, FISTA 37.12 dB
```

`momentum=False`이면 ISTA이다. 한 번 반복하는 데 FFT 네 번과 wavelet 변환 두 번을 하고, 가속에 드는 계산은 영상 두 장의 덧셈 정도라서 두 방법의 시간은 거의 같다.

## 반복을 층으로 바꾼 LISTA

ISTA의 한 번을 계수 $$a$$에 대한 식으로 쓰면 신경망의 층과 모양이 같다. 사전의 행렬을 $$D$$라고 한다.

$$a_{k+1}=S_{\lambda/L}\Bigl(\bigl(I-\tfrac1LD^{\mathsf T}D\bigr)a_k+\tfrac1LD^{\mathsf T}y\Bigr)$$

행렬을 곱하고 입력을 더한 뒤 비선형 함수를 적용한다. Soft threshold는 $$\max(a-\tau,0)-\max(-a-\tau,0)$$이므로 ReLU 두 개이다. Gregor와 LeCun은 반복 횟수를 고정하고 두 행렬과 임계값을 학습하는 LISTA를 제안했다.

8×8 patch로 작게 확인했다. 원자가 255개인 DCT 사전을 쓰고, 나무 사진의 patch 30,000개에서 수렴한 해를 정답으로 학습한 다음 고양이 사진의 patch 5,000개로 시험했다.

{% include plot.html src="ista/lista" w=736 h=270 mw=350 mh=500 alt="반복 횟수나 층의 수에 따른 해까지의 거리와 식의 값. LISTA는 세 층에서 거리가 -8.8 dB로 FISTA 100번과 비슷하지만, 식의 값은 최솟값보다 0.22 커서 FISTA 5번과 비슷하다" text="해까지의 거리는 \(\Vert a-a^*\Vert^2/\Vert a^*\Vert^2\)을 dB로 나타낸 값이다." %}

해까지의 거리로 보면 세 층의 LISTA가 $$-8.8$$ dB로 FISTA 100번의 $$-9.1$$ dB와 비슷했다. 식의 값으로 보면 최솟값보다 22% 커서 FISTA를 5번 반복한 17%보다 나빴다. 해와 가까워지도록 학습했을 뿐 식의 값을 줄이도록 학습하지 않았기 때문이다. 어느 쪽을 재느냐에 따라 몇 배 빠르다는 결론이 달라진다.

입력의 대비를 2배로 하면 열 층의 거리가 $$-9.9$$에서 $$-5.5$$ dB로 나빠졌다. ISTA는 입력이 달라져도 주어진 식의 해로 수렴하지만, 학습한 층은 학습에 쓴 입력의 범위 안에서만 해에 가까웠다. 반복을 펼친 모델에 잡음의 세기를 입력으로 함께 넣고 임계값을 거기에 맞추는 방식이 많은 것도 이 때문으로 보인다.

## 정리

절댓값이 들어간 복원 식은 경사 하강과 soft threshold를 번갈아 하면 풀린다. FISTA는 중간 항이 없어지는 조건으로 가속 계수를 정해서 반복 횟수를 1/9 정도로 줄였다. 대신 단계의 크기에 여유가 적으므로 $$L$$을 정확히 구해야 한다.

## 참고 문헌

- I. Daubechies, M. Defrise, C. De Mol, An Iterative Thresholding Algorithm for Linear Inverse Problems with a Sparsity Constraint, Communications on Pure and Applied Mathematics 57(11), 1413-1457, 2004
- A. Beck, M. Teboulle, A Fast Iterative Shrinkage-Thresholding Algorithm for Linear Inverse Problems, SIAM Journal on Imaging Sciences 2(1), 183-202, 2009
- W. Su, S. Boyd, E. J. Candès, A Differential Equation for Modeling Nesterov's Accelerated Gradient Method: Theory and Insights, Journal of Machine Learning Research 17(153), 1-43, 2016
- B. O'Donoghue, E. Candès, Adaptive Restart for Accelerated Gradient Schemes, Foundations of Computational Mathematics 15, 715-732, 2015
- K. Gregor, Y. LeCun, Learning Fast Approximations of Sparse Coding, ICML 2010
