---
layout: post
title: "[영상처리] Anisotropic Diffusion"
date: 2023-11-19 22:29:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Restoration
  - Anisotropic Diffusion
  - Perona-Malik
  - Denoising
excerpt: "확산 방정식의 흐름을 기울기에 따라 바꾸는 Perona-Malik 확산을 정리했다. 에지가 가팔라지는 조건과 안정 조건을 유도하고, 임계값 K를 반복마다 줄이면 멈추는 시점에 덜 민감해지는 것을 확인했다. 흐름 함수를 데이터에서 구한 결과도 비교했다."
math: true
---

## 소개

[Gaussian filter](/영상처리/2023/05/10/Gaussian-Filter/)는 확산 방정식을 일정한 시간 동안 푸는 것과 같다. 어디서나 같은 속도로 섞기 때문에 잡음과 함께 에지도 흐려진다. Perona와 Malik은 1990년에 기울기가 큰 곳에서는 섞는 속도를 낮추는 방법을 제안했다.

{% include plot.html src="diffusion/hook" w=736 h=215 mw=350 mh=400 alt="잡음이 있는 나무 사진에 세 가지 확산을 적용한 결과. 확산 방정식은 가지가 흐려지고 잡음도 남는다. Perona-Malik 확산은 가지와 지평선이 선명하고, K를 줄여 가며 계산하면 남아 있던 점도 줄어든다" text="표준편차 20의 잡음을 더했다. PSNR은 순서대로 22.1, 30.3, 33.2, 33.2 dB이고 각각 가장 좋은 시점의 결과이다." %}

구현은 몇 줄이지만 결과는 임계값 $$K$$와 멈추는 시점에 크게 좌우된다. 이 두 가지를 정하는 방법을 중심으로 정리했다.

1. 이웃한 화소의 차이가 $$K$$보다 크면 에지가 흐려지지 않고 더 가팔라진다. 그래도 값이 원래의 범위를 벗어나지는 않는다.
2. 이웃 네 개를 쓸 때 한 번에 갈 수 있는 시간은 1/4까지이다. 0.26으로 200번 반복하면 값이 8만 배로 커졌다.
3. $$K$$를 고정하면 가장 좋은 시점을 지난 뒤 PSNR이 4 dB 가까이 떨어진다. 반복마다 $$K$$를 줄이면 가장 좋은 값도 높아지고, 오래 반복해도 덜 나빠진다.
4. 흐름을 정하는 함수를 데이터에서 최소제곱으로 구해도 Perona-Malik과 비슷하게 올라갔다가 내려오는 모양이 나왔고, 반복할수록 임계값이 작아졌다.

## 흐름으로 쓴 확산 방정식

화소의 밝기를 양으로 보고, 밝은 곳에서 어두운 곳으로 기울기에 비례해 흐른다고 한다. 비례 상수 $$c$$를 기울기의 크기에 따라 바꾸면 다음 식이 된다.

$$\frac{\partial u}{\partial t}=\mathrm{div}\bigl(c(\Vert\nabla u\Vert)\,\nabla u\bigr)$$

$$c=1$$이면 확산 방정식이다. $$c$$가 어떤 함수이든 한 곳에서 나간 양은 옆으로 들어가므로 전체 밝기의 합은 변하지 않는다. Perona와 Malik이 쓴 함수는 두 가지이다.

$$c(s)=\frac1{1+(s/K)^2},\qquad c(s)=e^{-(s/K)^2}$$

실제로 흐르는 양은 $$\varphi(s)=s\,c(s)$$이다. 확산 방정식에서는 차이가 클수록 많이 흐르지만, 여기서는 차이가 어느 정도를 넘으면 흐름이 다시 줄어든다. 유리식은 $$s=K$$에서, 지수식은 $$s=K/\sqrt2$$에서 최대가 된다.

{% include plot.html src="diffusion/flux" w=736 h=285 mw=350 mh=500 alt="기울기에 따른 섞는 비율과 흐름. 유리식의 흐름은 K에서 0.5로 최대가 된 뒤 천천히 줄고, 지수식은 0.7K에서 0.43으로 최대가 된 뒤 2.5K 부근에서 거의 0이 된다" text="세로축은 K를 단위로 표시한 값이다. 최댓값을 지난 구간에서 에지가 가팔라진다." %}

## 에지가 가팔라지는 조건

1차원에서 보면 이 최댓값의 의미가 분명해진다.

$$\begin{gathered}\frac{\partial u}{\partial t}=\frac{\partial}{\partial x}\varphi(u_x)=\varphi'(u_x)\,u_{xx}\\[4pt]\frac{\partial u_x}{\partial t}=\varphi'(u_x)\,u_{xxx}+\varphi''(u_x)\,u_{xx}^2\end{gathered}$$

에지에서 가장 가파른 곳은 기울기가 최대이므로 $$u_{xx}=0$$, $$u_{xxx}\lt0$$이다. 둘째 항이 없어지고 기울기의 변화는 $$\varphi'(u_x)$$의 부호로 정해진다. $$\varphi'\gt0$$이면 완만해지고, $$\varphi'\lt0$$이면 가팔라진다. 유리식에서는 기울기가 $$K$$보다 클 때이다.

폭이 3픽셀인 에지로 확인했다. 처음 기울기가 $$K$$의 2배이면 $$t=40$$에서 최대 기울기가 2.4배가 되었고, 절반이면 0.33배로 줄었다.

{% include plot.html src="diffusion/edge" w=736 h=265 mw=350 mh=470 alt="에지의 모양이 시간에 따라 변하는 과정. 기울기가 K의 2배이면 가운데가 두 개의 계단으로 나뉘며 가팔라지고, K의 절반이면 전체가 완만해진다" text="가파른 에지는 하나로 모이지 않고 계단 두 개로 나뉘었다. 가팔라지는 구간에서는 작은 차이도 커지기 때문이다." %}

2차원에서는 두 방향이 다르게 움직인다. $$\eta$$를 기울기 방향, $$\xi$$를 에지를 따라가는 방향이라고 하면 발산을 풀어 다음과 같이 정리된다.

$$\frac{\partial u}{\partial t}=c(\Vert\nabla u\Vert)\,u_{\xi\xi}+\varphi'(\Vert\nabla u\Vert)\,u_{\eta\eta}$$

에지를 따라가는 방향으로는 항상 흐리게 하고, 가로지르는 방향으로는 기울기에 따라 흐리게 하거나 선명하게 한다.

## 화소에서 계산하기

이웃한 네 화소와의 차이마다 흐름을 구해 더한다. $$\tau$$는 한 번에 가는 시간이다.

$$u_p^{n+1}=u_p^n+\tau\sum_{q\in N(p)}\varphi(u_q^n-u_p^n)$$

$$\varphi$$가 홀함수이므로 $$p$$에서 $$q$$로 간 양과 $$q$$가 받은 양이 같고, 합은 정확히 보존된다. $$c$$를 써서 다시 묶으면 안정 조건이 보인다.

$$u_p^{n+1}=\Bigl(1-\tau\sum_qc_q\Bigr)u_p^n+\tau\sum_qc_q\,u_q^n$$

$$0\le c_q\le1$$이므로 $$\tau\le1/4$$이면 모든 계수가 0 이상이고 합은 1이다. 새 값은 다섯 화소의 가중 평균이라서 다섯 값의 최솟값과 최댓값 사이에 있다. 에지가 가팔라지더라도 [unsharp masking](/영상처리/2023/06/02/Unsharp-Masking/)처럼 밝은 쪽과 어두운 쪽에 테두리가 생기지 않는다.

$$c=1$$이면 가장 높은 주파수의 성분은 매번 $$1-8\tau$$배가 된다. $$\tau=0.25$$에서 $$-1$$이고, 이보다 크면 부호를 바꾸며 커진다. 임의의 영상에서 200번 반복한 뒤 최댓값은 $$\tau=0.25$$에서 처음의 0.03배, $$\tau=0.26$$에서 7.9만 배였다.

## K와 멈추는 시점

표준편차 $$\sigma$$의 잡음이 있으면 이웃한 차이의 표준편차는 $$\sqrt2\sigma$$이다. $$K$$가 이보다 많이 작으면 잡음도 에지로 취급되어 남고, 많이 크면 약한 에지가 흐려진다. 반복하는 동안 잡음은 줄어드는데 $$K$$가 그대로이면, 처음에 적당했던 값이 나중에는 너무 크다. 잡음이 없어진 뒤에도 에지가 계속 흐려지는 이유이다.

그래서 매번 영상에서 $$K$$를 다시 정했다. 이웃한 차이의 중앙값은 에지의 영향을 적게 받으므로 남은 잡음의 크기로 쓸 수 있다.

$$K_n=3\times1.4826\,\mathrm{median}\,\vert u_q^n-u_p^n\vert$$

$$\sigma=20$$에서 비교한 PSNR이다. 앞의 값은 가장 좋은 시점, 뒤의 값은 $$t=30$$이다.

| 방법 | 고양이 | 나무 |
|---|---|---|
| 확산 방정식 | 35.2, 30.2 | 30.3, 27.1 |
| $$K=0.5\sigma$$로 고정 | 36.0, 32.3 | 33.0, 29.2 |
| $$K$$를 줄임 | 36.5, 35.1 | 33.2, 33.2 |
| 흐리게 한 기울기 | 36.9, 35.5 | 32.6, 31.5 |
| [Bilateral filter](/영상처리/2023/10/22/Edge-Preserving-Filters/) | 35.4 | 32.1 |

{% include plot.html src="diffusion/time" w=736 h=285 mw=350 mh=500 alt="시간에 따른 PSNR. 확산 방정식과 K를 고정한 방법은 최댓값을 지난 뒤 계속 떨어지고, K를 줄이는 방법은 나무 사진에서 거의 평평하게 유지된다" text="잡음의 표준편차는 20이고 한 번에 0.2씩 진행했다. K를 줄이면 원본 없이 멈출 시점을 정하기 쉽다." %}

$$K$$를 줄이면 나무 사진에서는 $$t=30$$까지도 떨어지지 않았다. 고양이 사진은 털의 차이가 작아서 조금씩 흐려지지만, 고정했을 때보다 2.8 dB 높다. Bilateral filter는 두 매개변수를 원본과 비교해 가장 좋은 값으로 골랐는데도 이보다 낮았다.

표의 "흐리게 한 기울기"는 Catté 등이 제안한 방법이다. Perona-Malik 식에는 이론적인 문제가 있다. $$\varphi'\lt0$$인 곳은 확산을 거꾸로 하는 것과 같아서 작은 잡음에도 해가 크게 달라진다. $$c$$를 계산할 때만 표준편차 1픽셀의 Gaussian으로 흐리게 한 영상의 기울기를 쓰면 이 문제가 없어지고, 한 화소짜리 잡음을 에지로 착각하지 않는다. 부드러운 고양이 사진에서는 가장 좋았지만, 나무 사진에서는 가는 가지의 기울기까지 작게 나와서 흐려졌다.

```python
import cv2
import numpy as np


def neighbors(u):
    p = np.pad(u, 1, mode="edge")
    return (p[:-2, 1:-1] - u, p[2:, 1:-1] - u,
            p[1:-1, :-2] - u, p[1:-1, 2:] - u)


def diffusion(u, steps, K=None, scale=3.0, dt=0.2):
    """K를 주면 고정하고, 주지 않으면 반복마다 이웃한 차이의 중앙값으로 정한다"""
    for _ in range(steps):
        diffs = neighbors(u)
        k = K or scale * 1.4826 * np.median(np.abs(diffs))
        u = u + dt * sum(d / (1 + (d / k) ** 2) for d in diffs)
    return u


def psnr(a, b):
    return 10 * np.log10(255 ** 2 / np.mean((a - b) ** 2))


x = cv2.imread("cat.webp", 0)[190:510, 330:650].astype(np.float64)
y = x + np.random.default_rng(0).normal(0, 20, x.shape)
print(f"잡음이 있는 사진 {psnr(y, x):.2f} dB")
for name, K in (("K=10으로 고정", 10), ("K를 줄임", None)):
    row = [f"{psnr(diffusion(y, n, K), x):.2f}" for n in (10, 30, 100, 300)]
    print(name, "10, 30, 100, 300번:", *row)
```

```
잡음이 있는 사진 22.11 dB
K=10으로 고정 10, 30, 100, 300번: 28.66 35.98 33.46 30.16
K를 줄임 10, 30, 100, 300번: 35.49 36.51 35.70 34.09
```

## 시간 간격을 늘리는 방법

$$\tau\le1/4$$이면 $$t=10$$까지 40번을 반복해야 한다. $$c$$는 이전 영상에서 구하고 확산은 다음 영상의 값으로 계산하면 이 제한이 없어진다. 대신 화소 수만큼의 연립방정식을 풀어야 한다. Weickert 등은 가로와 세로를 따로 풀어 평균하는 방법(AOS)을 제안했다.

$$u^{n+1}=\frac12\sum_{l=1}^2\bigl(I-2\tau A_l(u^n)\bigr)^{-1}u^n$$

$$A_l$$은 $$l$$ 방향의 확산을 나타내는 행렬이다. 한 방향만 보면 삼중대각 행렬이라 화소 수에 비례하는 시간에 풀리고, 역행렬의 원소가 모두 0 이상이며 행의 합이 1이라 $$\tau$$가 얼마든 값이 범위를 벗어나지 않는다. $$t=10$$까지 계산해 비교했다. 320×320 영상을 NumPy로 처리한 시간이다.

| 방법 | 시간 | 고양이 | 나무 |
|---|---|---|---|
| 직접, $$\tau=0.25$$ | 95ms | 36.6 dB | 33.2 dB |
| 직접, $$\tau=0.3$$ | 79ms | 25.9 dB | 20.6 dB |
| AOS, $$\tau=2$$ | 54ms | 35.5 dB | 33.0 dB |
| AOS, $$\tau=5$$ | 22ms | 33.3 dB | 31.9 dB |

안정하다고 해서 정확한 것은 아니다. $$\tau$$를 키우면 $$c$$를 드물게 고치게 되고 가로와 세로를 나눈 오차도 커진다. 이 크기에서는 $$\tau=2$$ 정도가 한계였다.

## 방향이 있는 확산

이름은 anisotropic이지만 Perona-Malik의 $$c$$는 화소마다 숫자 하나라서 어느 방향으로나 같은 비율로 섞는다. 에지 위에서는 모든 방향이 함께 느려지므로 에지를 따라 남은 잡음이 잘 없어지지 않는다. 방향마다 다르게 하려면 $$c$$ 대신 2×2 행렬이 필요하다.

$$\begin{gathered}\frac{\partial u}{\partial t}=\mathrm{div}(D\,\nabla u)\\[4pt]D=\alpha\,\mathbf v_1\mathbf v_1^{\mathsf T}+\lambda_2\,\mathbf v_2\mathbf v_2^{\mathsf T}\\[4pt]\lambda_2=\alpha+(1-\alpha)\,e^{-C/(\mu_1-\mu_2)^2}\end{gathered}$$

$$\mathbf v_1,\mathbf v_2$$와 $$\mu_1\ge\mu_2$$는 기울기의 곱 $$\nabla u\nabla u^{\mathsf T}$$를 주변에서 평균한 행렬의 고유벡터와 고윳값이다. $$\mathbf v_1$$은 선을 가로지르는 방향이고, 한 방향이 뚜렷할수록 $$\mathbf v_2$$를 따라 많이 섞는다. Weickert의 coherence-enhancing diffusion이며 지문이나 나뭇결처럼 선으로 된 영상에 쓴다.

{% include plot.html src="diffusion/tensor" w=736 h=215 mw=350 mh=400 alt="고양이 귀 주변의 털에 두 가지 확산을 적용한 결과. Perona-Malik은 털을 넓은 면으로 만들고, 텐서 확산은 털의 방향으로 이어진 선을 만들지만 평평한 곳에도 구불구불한 선이 생긴다" text="PSNR은 Perona-Malik이 34.9 dB, 텐서 확산이 32.4 dB이다." %}

털의 결은 이어지지만 결이 없는 곳에도 선이 생긴다. 잡음에서 우연히 나타난 방향을 따라 섞고, 섞은 결과가 그 방향을 더 뚜렷하게 만들기 때문이다. 선이 있다는 것을 아는 영역에만 써야 하고, 결함 검사처럼 가는 선을 찾는 전처리에 쓰면 없는 선을 만들 수 있다.

## 흐름 함수를 데이터에서 구하기

$$\varphi$$의 모양은 사람이 정한 것이다. 깨끗한 영상 $$x$$가 있으면 데이터에서 구할 수도 있다. $$\varphi$$를 꺾은선으로 두면 다음 식이 꺾은점의 높이에 대해 선형이라 최소제곱으로 풀린다.

$$x_p-y_p\approx\sum_{q\in N(p)}\varphi(y_q-y_p)$$

고양이 사진으로 첫 번째 단계의 $$\varphi$$를 구하고, 적용한 결과에서 두 번째 단계를 구하는 식으로 이어 갔다.

{% include plot.html src="diffusion/learned" w=736 h=285 mw=350 mh=270 alt="데이터에서 구한 세 단계의 흐름 함수. 첫 번째는 3σ까지 기울기 1/5인 직선이고 5σ를 지나 내려온다. 두 번째는 1.5σ에서, 세 번째는 0.75σ에서 최대가 된 뒤 떨어진다" text="잡음의 표준편차 σ를 단위로 표시했다. 두 번째 단계의 음수 구간은 첫 번째에서 흐려진 에지를 다시 벌린다." %}

첫 번째 $$\varphi$$는 $$3\sigma$$까지 거의 정확히 $$s/5$$이다. 평평한 곳에서는 다섯 화소의 평균이 가장 좋은 추정이고, $$y_p+\frac15\sum_q(y_q-y_p)$$가 그 평균이다. 잡음으로 보기 어려운 큰 차이에서는 흐름이 줄어든다. 최대가 되는 위치는 단계마다 5σ, 1.5σ, 0.75σ로 작아져서, 앞에서 $$K$$를 줄인 것과 같은 방향이다.

이 식은 네트워크의 residual block과 모양이 같다. $$\nabla_d$$를 $$d$$ 방향의 차분이라고 하면 다음과 같이 쓸 수 있다.

$$u^{n+1}=u^n-\tau\sum_d\nabla_d^{\mathsf T}\,\varphi(\nabla_du^n)$$

합성곱, 활성화 함수, 합성곱을 지나 입력에 더하는 구조이고, 뒤의 합성곱은 앞의 것을 전치한 것이다. 활성화 함수가 큰 입력에서 다시 0으로 내려온다는 점이 ReLU와 다르다. Chen과 Pock의 TNRD는 차분을 학습한 7×7 필터 48개로, $$\varphi$$를 필터마다 학습한 함수로 바꾸고 다섯 단계를 함께 학습했다. 논문의 $$\sigma=25$$ 실험에서 BM3D가 28.56 dB일 때 28.92 dB였다.

이웃 네 개와 $$\varphi$$만 학습한 위의 실험은 이 정도가 아니다. 고양이 사진으로 구한 열 단계를 나무 사진에 적용하면 32.2 dB로, $$K$$를 줄이는 방법의 33.2 dB보다 낮다. 단계마다 따로 맞추면 뒤 단계를 고려하지 못하고, 이웃 네 개로는 볼 수 있는 구조가 적다.

## 정리

Perona-Malik 확산은 이웃한 차이가 $$K$$보다 작으면 평균하고 크면 남기는 계산을 반복하는 것이다. $$\tau\le1/4$$만 지키면 값이 범위를 벗어나지 않으므로 구현은 쉽다. $$K$$는 고정하지 말고 남은 잡음을 재서 줄이는 것이 멈추는 시점을 세밀하게 맞추는 것보다 효과가 컸다. 결과가 계단처럼 보이는 것은 식의 성질이므로, 완만한 음영을 재야 하는 영상에는 맞지 않는다.

## 참고 문헌

- P. Perona, J. Malik, "Scale-space and edge detection using anisotropic diffusion", IEEE Transactions on Pattern Analysis and Machine Intelligence 12(7), 629-639, 1990.
- F. Catté, P.-L. Lions, J.-M. Morel, T. Coll, "Image selective smoothing and edge detection by nonlinear diffusion", SIAM Journal on Numerical Analysis 29(1), 182-193, 1992.
- J. Weickert, B. M. ter Haar Romeny, M. A. Viergever, "Efficient and reliable schemes for nonlinear diffusion filtering", IEEE Transactions on Image Processing 7(3), 398-410, 1998.
- J. Weickert, "Coherence-enhancing diffusion filtering", International Journal of Computer Vision 31, 111-127, 1999.
- Y. Chen, T. Pock, "Trainable nonlinear reaction diffusion: A flexible framework for fast and effective image restoration", IEEE Transactions on Pattern Analysis and Machine Intelligence 39(6), 1256-1272, 2017.
