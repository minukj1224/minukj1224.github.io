---
layout: post
title: "[영상처리] 푸리에 변환"
date: 2023-01-15 15:02:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Frequency Analysis
  - Fourier Transform
excerpt: "푸리에 급수의 주기를 무한히 늘려 푸리에 변환을 유도하고, 기본 변환쌍과 불확정성 원리를 증명했다. 사진의 에지에서 카메라의 MTF도 계산했다."
math: true
redirect_from:
  - /영상처리/2026/01/05/Fourier-Transform/
---

## 소개

[푸리에 급수](/영상처리/2023/01/12/Fourier-Series/)에서는 사진의 한 행을 주기가 $$T$$인 함수로 놓고 cosine의 합으로 나타냈다. 이때 주파수는 $$1/T$$의 정수배만 사용할 수 있었다. 그러나 사진에 있는 에지나 물체, 필터의 kernel은 반복되지 않는다. 푸리에 변환은 주기를 무한히 늘려서 반복되지 않는 함수를 다루는 방법이고, 주파수 $$u$$는 모든 실수 값을 가질 수 있다.

아래 그림은 폭이 16픽셀인 펄스를 32, 64, 128픽셀마다 반복했을 때의 푸리에 계수이다. 주기가 길어지면 계수의 간격은 좁아지지만 모두 같은 곡선 위에 놓인다. 이 곡선이 펄스 하나의 푸리에 변환이다.

{% include plot.html src="fourier-transform/period" w=736 h=400 mw=350 mh=400 alt="폭이 16픽셀인 펄스를 32, 64, 128픽셀마다 반복한 신호와 각각의 푸리에 계수. 주기가 길수록 계수의 간격이 좁아지고 같은 곡선 위에 놓인다" text="폭이 16픽셀인 펄스를 반복한 신호(위)와 푸리에 계수에 주기를 곱한 값(아래). 주황색 점선은 펄스 하나의 푸리에 변환이다." %}

식을 유도하고 숫자로 확인한 내용은 다음과 같다.

1. 신호의 폭과 변환의 폭을 곱한 값은 $$1/(4\pi)$$보다 작을 수 없고 Gaussian만 이 값이 된다. 보간에 쓰는 kernel을 계산하면 bilinear는 최솟값의 1.10배, bicubic은 1.10배(Pillow)와 1.19배(OpenCV, PyTorch), Lanczos는 1.33배이다.
2. 사진을 절반으로 줄이면 변환은 두 배로 넓어진다. 나무 줄기의 변환이 처음 0에 가까워지는 주파수는 원본에서 0.057, 1/2 크기에서 0.114, 1/4 크기에서 0.226 cycles/pixel이었다.
3. 에지 하나를 미분해 변환하면 카메라의 MTF를 구할 수 있다. 나무 사진에서는 0.17~0.19 cycles/pixel에서 MTF가 1.26~1.35로 1을 넘었다. 촬영한 뒤에 음수 구간이 있는 kernel, 즉 sharpening에 해당하는 처리가 적용되었다는 뜻이다.

## 푸리에 급수에서 푸리에 변환으로

주기가 $$T$$인 함수의 푸리에 계수는 다음과 같다. 적분 구간은 길이가 $$T$$이면 어디든 같으므로 여기서는 원점을 가운데에 놓는다.

$$c_n=\frac1T\int_{-T/2}^{T/2}f(x)\,e^{-i2\pi nx/T}\,dx$$

반복되지 않는 함수 $$f$$가 $$\vert x\vert<T/2$$ 바깥에서 0이라고 놓는다. 그러면 적분 구간을 실수 전체로 넓혀도 값이 같다. $$n/T$$가 있는 자리에 실수 $$u$$를 넣은 함수를 $$F(u)$$라고 정의한다.

$$F(u)=\int_{-\infty}^{\infty}f(x)\,e^{-i2\pi ux}\,dx$$

푸리에 계수는 $$F$$의 값에서 바로 나온다.

$$c_n=\frac1T\,F\!\left(\frac nT\right)$$

$$F$$에는 $$T$$가 들어 있지 않다. 주기를 늘리면 같은 함수의 값을 더 좁은 간격 $$1/T$$로 뽑게 된다. 그림에 사용한 펄스는 높이가 $$J=150$$이고 폭이 $$w=16$$이다. $$u=1/32$$의 값은 $$T=32$$이면 $$n=1$$, $$T=64$$이면 $$n=2$$, $$T=128$$이면 $$n=4$$에서 나오고, $$Tc_n$$은 모두 1527.9이다.

$$F$$에서 $$f$$를 구하는 식도 같은 방법으로 얻는다. 푸리에 급수에 $$c_n=F(n/T)/T$$를 넣는다.

$$f(x)=\sum_{n=-\infty}^{\infty}F\!\left(\frac nT\right)e^{i2\pi(n/T)x}\cdot\frac1T$$

$$u_n=n/T$$로 놓으면 이웃한 $$u_n$$의 간격이 $$1/T$$이다. 이 합은 $$F(u)\,e^{i2\pi ux}$$의 그래프를 폭이 $$1/T$$인 직사각형으로 나누어 더한 것이므로 $$T\to\infty$$에서 적분이 된다.

$$f(x)=\int_{-\infty}^{\infty}F(u)\,e^{i2\pi ux}\,du$$

$$f$$에서 $$F$$를 구하는 식을 푸리에 변환, $$F$$에서 $$f$$를 구하는 식을 역변환이라고 한다. 합을 적분으로 바꾸어도 되는 조건은 뒤의 역변환 절에서 확인한다.

$$c_n$$은 밝기와 단위가 같은 진폭이다. $$F(u)$$는 밝기에 길이를 곱한 값이고, 좁은 주파수 구간 $$du$$에 들어 있는 진폭이 $$F(u)\,du$$이다. $$u=0$$을 넣으면 $$F(0)=\int f(x)\,dx$$이므로 $$F(0)$$은 평균이 아니라 전체 합이다. 합이 1인 필터 kernel에서는 $$F(0)=1$$이다.

교재에 따라 각주파수 $$\omega=2\pi u$$를 사용하고 역변환에 $$1/(2\pi)$$를 붙이기도 한다. 이 블로그에서는 단위가 cycles/pixel인 $$u$$를 사용한다. 주기가 $$1/u$$픽셀이라는 관계를 바로 쓸 수 있고, 변환과 역변환이 지수의 부호만 다른 식이 된다.

## 푸리에 변환의 성질

아래에서 적분 구간을 쓰지 않은 적분은 모두 $$-\infty$$에서 $$\infty$$까지이다.

### 이동과 배율

$$f$$를 $$d$$만큼 옮긴 $$f(x-d)$$는 $$y=x-d$$로 바꾸어 적분한다.

$$\begin{aligned}\int f(x-d)\,e^{-i2\pi ux}dx&=\int f(y)\,e^{-i2\pi u(y+d)}dy\\[4pt]&=e^{-i2\pi ud}\,F(u)\end{aligned}$$

푸리에 계수와 마찬가지로 크기는 그대로이고 위상만 주파수에 비례해 바뀐다.

$$f(rx)$$는 $$y=rx$$로 바꾼다. $$r<0$$이면 적분 방향이 바뀌므로 $$dx=dy/r$$가 $$dy/\vert r\vert$$가 된다.

$$\begin{aligned}\int f(rx)\,e^{-i2\pi ux}dx&=\frac{1}{\vert r\vert}\int f(y)\,e^{-i2\pi(u/r)y}dy\\[4pt]&=\frac{1}{\vert r\vert}\,F\!\left(\frac ur\right)\end{aligned}$$

$$r=2$$이면 신호의 폭은 절반이 되고, 변환은 폭이 두 배, 높이가 절반이 된다. 사진을 축소하면 같은 물체가 더 높은 주파수를 차지한다는 뜻이다.

### 미분

$$f$$가 양쪽 끝에서 0으로 줄어들면 부분적분의 경계 항이 없어진다.

$$\begin{aligned}\int f'(x)\,e^{-i2\pi ux}dx&=\Big[f(x)\,e^{-i2\pi ux}\Big]_{-\infty}^{\infty}\\[4pt]&\quad+i2\pi u\int f(x)\,e^{-i2\pi ux}dx\\[4pt]&=i2\pi u\,F(u)\end{aligned}$$

미분은 주파수에 비례하는 값을 곱하는 계산이다. 곱하는 값의 크기 $$2\pi u$$는 주기가 20픽셀인 성분($$u=0.05$$)에서 0.31, 주기가 2픽셀인 성분($$u=0.5$$)에서 3.14이다. 픽셀마다 독립인 잡음은 모든 주파수에 고르게 들어 있으므로 미분하면 높은 주파수의 잡음이 크게 남는다. 에지를 검출할 때 Gaussian으로 먼저 흐리게 하는 이유가 여기에 있다.

픽셀에서는 미분 대신 차분을 계산한다. 중앙 차분은 $$f$$를 양쪽으로 한 픽셀씩 옮겨 뺀 것이므로 이동 성질로 변환을 구할 수 있다.

$$\begin{gathered}\frac{f(x+1)-f(x-1)}{2}\ \longleftrightarrow\\[4pt]\frac{e^{i2\pi u}-e^{-i2\pi u}}{2}F(u)=i\sin(2\pi u)\,F(u)\end{gathered}$$

$$u$$가 작으면 $$\sin(2\pi u)\approx2\pi u$$라서 미분과 같다. $$u=0.25$$에서는 미분의 64%이고 $$u=0.5$$에서는 0이다. 주기가 2픽셀인 줄무늬는 $$x+1$$과 $$x-1$$의 밝기가 같으므로 중앙 차분으로는 검출할 수 없다.

### 변조

cosine을 곱한 함수는 cosine을 복소 지수 두 개로 나누어 변환한다.

$$\begin{aligned}&\int f(x)\cos(2\pi u_0x)\,e^{-i2\pi ux}dx\\[4pt]&=\frac12\int f(x)\,e^{-i2\pi(u-u_0)x}dx\\[4pt]&\quad+\frac12\int f(x)\,e^{-i2\pi(u+u_0)x}dx\\[4pt]&=\frac12\left[F(u-u_0)+F(u+u_0)\right]\end{aligned}$$

$$F$$가 좌우로 $$u_0$$만큼 옮겨진 두 개로 나뉜다. Gaussian에 cosine을 곱한 Gabor filter의 변환은 $$\pm u_0$$에 중심을 둔 Gaussian 두 개이고, 그래서 주파수가 $$u_0$$에 가까운 줄무늬에 반응한다.

### 크기의 상한

적분의 크기는 크기의 적분보다 클 수 없고, $$\vert e^{-i2\pi ux}\vert=1$$이다.

$$\vert F(u)\vert\le\int\vert f(x)\vert\,dx$$

$$f\ge0$$이면 오른쪽은 $$F(0)$$과 같다. 음수인 구간이 없는 kernel은 어떤 주파수도 $$u=0$$보다 크게 통과시킬 수 없다. 반대로 $$\vert F(u)\vert>F(0)$$인 주파수가 있으면 그 kernel에는 반드시 음수인 구간이 있다. 이 조건은 뒤에서 카메라의 MTF를 해석할 때 사용한다.

## 기본 변환쌍

앞으로 자주 사용할 네 함수의 변환을 구한다. 네 식은 모두 수치 적분으로도 확인했다.

{% include plot.html src="fourier-transform/pairs" w=736 h=390 mw=350 mh=740 alt="사각 함수, 삼각 함수, Gaussian, 양쪽 지수 함수와 각각의 푸리에 변환" text="네 함수와 푸리에 변환. 사각 함수의 폭과 삼각 함수의 밑변 절반은 2, Gaussian의 표준편차는 1이다." %}

### 사각 함수

폭이 $$w$$이고 높이가 1인 사각 함수는 푸리에 급수에서 구한 사각 펄스의 계수에 $$T$$를 곱하고 $$n/T$$를 $$u$$로 바꾸면 된다.

$$\int_{-w/2}^{w/2}e^{-i2\pi ux}dx=\frac{\sin(\pi wu)}{\pi u}=w\,\mathrm{sinc}(wu)$$

$$\mathrm{sinc}(t)=\frac{\sin(\pi t)}{\pi t}$$

$$u=1/w$$에서 처음 0이 되고, 그다음 구간에서는 음수가 된다. nearest 보간과 평균 필터의 kernel이 사각 함수이다.

### 삼각 함수

높이가 1이고 $$-w$$에서 $$w$$까지 이어지는 삼각 함수를 $$\Lambda(x)$$라고 한다. $$w=1$$이면 bilinear 보간의 kernel이다. 직접 적분할 수도 있지만 미분 성질을 쓰면 더 짧다. $$\Lambda$$의 기울기는 왼쪽에서 $$1/w$$, 오른쪽에서 $$-1/w$$이므로 $$\Lambda'$$는 $$-w/2$$와 $$w/2$$에 중심을 둔 두 사각 함수의 차이에 $$1/w$$를 곱한 것이다. $$\Lambda$$의 변환을 $$L(u)$$라고 하면 미분 성질과 이동 성질에서 다음 식이 나온다.

$$\begin{aligned}i2\pi u\,L(u)&=\frac1w\cdot w\,\mathrm{sinc}(wu)\left(e^{i\pi wu}-e^{-i\pi wu}\right)\\[4pt]&=2i\sin(\pi wu)\,\mathrm{sinc}(wu)\end{aligned}$$

양변을 $$i2\pi u$$로 나눈다.

$$L(u)=\frac{\sin(\pi wu)}{\pi u}\,\mathrm{sinc}(wu)=w\,\mathrm{sinc}^2(wu)$$

### Gaussian

합이 1이고 표준편차가 $$\sigma$$인 Gaussian을 사용한다.

$$\begin{aligned}g(x)&=\frac{1}{\sigma\sqrt{2\pi}}\,e^{-x^2/(2\sigma^2)}\\[4pt]g'(x)&=-\frac{x}{\sigma^2}\,g(x)\end{aligned}$$

두 번째 식의 양변을 변환한다. 왼쪽은 미분 성질에서 $$i2\pi u\,G(u)$$이다. 오른쪽에 필요한 $$x\,g(x)$$의 변환은 $$G$$를 $$u$$로 미분하면 나온다.

$$G'(u)=\int(-i2\pi x)\,g(x)\,e^{-i2\pi ux}dx$$

이 식에서 $$x\,g(x)$$의 변환은 $$\dfrac{i}{2\pi}G'(u)$$이다. 양변에 넣고 정리하면 $$G$$에 대한 미분방정식이 된다.

$$i2\pi u\,G(u)=-\frac{1}{\sigma^2}\cdot\frac{i}{2\pi}\,G'(u)$$

$$G'(u)=-4\pi^2\sigma^2u\,G(u)$$

$$g$$의 합이 1이므로 $$G(0)=1$$이고, 해는 다음과 같다.

$$G(u)=e^{-2\pi^2\sigma^2u^2}$$

Gaussian의 변환은 Gaussian이고, 변환의 표준편차는 $$\sigma_u=1/(2\pi\sigma)$$이다. $$\sigma=1$$픽셀이면 $$\sigma_u=0.159$$ cycles/pixel이다. $$\sigma$$를 두 배로 늘리면 $$\sigma_u$$는 절반이 된다. 값이 절반이 되는 주파수는 $$G(u)=1/2$$를 풀어 구한다.

$$u_{50}=\frac{\sqrt{2\ln2}}{2\pi\sigma}=\frac{0.187}{\sigma}$$

{% include plot.html src="fourier-transform/width" w=736 h=300 mw=350 mh=540 alt="표준편차가 1, 2, 4픽셀인 Gaussian kernel과 각각의 푸리에 변환. kernel이 넓을수록 변환이 좁다" text="표준편차가 1, 2, 4픽셀인 Gaussian과 변환. 점은 값이 절반이 되는 주파수로 0.187, 0.094, 0.047 cycles/pixel이다." %}

### 양쪽 지수 함수

$$\beta>0$$일 때 $$e^{-\beta\vert x\vert}$$는 $$x>0$$과 $$x<0$$으로 나누어 적분한다.

$$\begin{aligned}&\int e^{-\beta\vert x\vert}\,e^{-i2\pi ux}dx\\[4pt]&=\frac{1}{\beta+i2\pi u}+\frac{1}{\beta-i2\pi u}\\[4pt]&=\frac{2\beta}{\beta^2+4\pi^2u^2}\end{aligned}$$

두 픽셀의 상관이 거리에 따라 지수적으로 줄어든다고 놓는 영상 모델에서 이 식을 사용한다. DCT를 다룰 때 다시 나온다.

네 변환이 줄어드는 속도는 푸리에 급수에서 구한 규칙과 같다. 값이 끊어진 사각 함수는 $$1/u$$, 기울기가 끊어진 삼각 함수와 양쪽 지수 함수는 $$1/u^2$$에 비례해 감소한다. 몇 번을 미분해도 끊어지지 않는 Gaussian은 어떤 거듭제곱보다 빨리 감소한다.

## 역변환

앞에서 합을 적분으로 바꿀 때 조건을 확인하지 않았다. 사각 함수의 변환은 $$1/u$$로 천천히 감소해서 $$\int\vert F(u)\vert\,du$$가 유한하지 않다. 그래서 $$F$$에 넓은 Gaussian을 곱해 적분이 수렴하게 만들고, 그 폭을 무한히 늘리는 방법으로 역변환이 $$f$$가 되는 것을 확인한다.

$$f_\varepsilon(x)=\int F(u)\,e^{-2\pi^2\varepsilon^2u^2}\,e^{i2\pi ux}\,du$$

$$F$$의 정의를 넣고 적분 순서를 바꾼다. Gaussian이 곱해져 절댓값의 적분이 유한하므로 순서를 바꿀 수 있다.

$$f_\varepsilon(x)=\int f(y)\left[\int e^{-2\pi^2\varepsilon^2u^2}\,e^{i2\pi u(x-y)}du\right]dy$$

괄호 안은 $$u$$를 변수로 하는 Gaussian의 변환이다. 표준편차가 $$\tau=1/(2\pi\varepsilon)$$이고 합이 $$\tau\sqrt{2\pi}$$이므로 앞 절의 결과를 그대로 쓸 수 있다.

$$\tau\sqrt{2\pi}\;e^{-2\pi^2\tau^2(x-y)^2}=\frac{1}{\varepsilon\sqrt{2\pi}}\,e^{-(x-y)^2/(2\varepsilon^2)}$$

괄호 안은 합이 1이고 표준편차가 $$\varepsilon$$인 Gaussian $$g_\varepsilon(x-y)$$이다.

$$f_\varepsilon(x)=\int f(y)\,g_\varepsilon(x-y)\,dy$$

$$f_\varepsilon(x)$$는 $$x$$ 주변의 $$f$$를 폭이 $$\varepsilon$$인 Gaussian으로 평균한 값이다. $$\varepsilon\to0$$이면 $$f$$가 이어진 점에서는 $$f(x)$$로 수렴한다. 끊어진 점에서는 양쪽에 가중치가 절반씩 있으므로 두 값의 평균으로 수렴한다. 폭이 3이고 높이가 1인 사각 함수로 계산한 값은 다음과 같다. 에지는 $$x=1.5$$에 있다.

| $$\varepsilon$$ | $$x=0$$ | $$x=1$$ | $$x=1.5$$ | $$x=2$$ |
| --- | --- | --- | --- | --- |
| 0.5 | 0.9973 | 0.8413 | 0.5000 | 0.1587 |
| 0.2 | 1.0000 | 0.9938 | 0.5000 | 0.0062 |

Gaussian을 곱하지 않고 $$\vert u\vert\le u_c$$에서 주파수를 자르면 평균에 사용하는 kernel이 달라진다.

$$\int_{-u_c}^{u_c}e^{i2\pi ut}\,du=\frac{\sin(2\pi u_ct)}{\pi t}=2u_c\,\mathrm{sinc}(2u_ct)$$

푸리에 급수의 Dirichlet kernel에서 주기를 무한히 늘린 것이다. 음수인 구간이 있어서 에지에서 8.95%의 overshoot가 생긴다. $$g_\varepsilon$$은 음수가 되지 않으므로 overshoot가 없다. 두 방법의 차이는 주파수에 곱하는 가중치의 모양에서 나온다.

역변환의 $$x$$에 $$-x$$를 넣으면 지수의 부호가 푸리에 변환과 같아진다. 따라서 $$F$$를 신호로 보고 다시 변환하면 $$f(-u)$$가 나온다. 이 성질을 쌍대성이라고 한다. 위의 식을 반대로 읽으면 $$2u_c\,\mathrm{sinc}(2u_cx)$$의 변환은 $$-u_c$$에서 $$u_c$$까지 1이고 나머지에서 0인 함수이다.

## Delta 함수와 주기 신호

$$g_\varepsilon$$은 $$\varepsilon$$을 줄여도 합이 1이고 한 점에 모인다. 이 극한을 delta 함수 $$\delta(x)$$라고 쓰고, 적분했을 때의 결과로 정의한다.

$$\int f(x)\,\delta(x-d)\,dx=f(d)$$

$$f$$에 $$e^{-i2\pi ux}$$를 넣으면 $$\delta(x-d)$$의 변환은 $$e^{-i2\pi ud}$$이다. $$d=0$$이면 모든 주파수에서 1이다. 한 점만 밝은 영상에는 모든 주파수가 같은 크기로 들어 있다. 그래서 점광원을 촬영해 변환하면 렌즈가 주파수마다 크기를 얼마나 줄이는지 한 번에 측정할 수 있다.

반대로 $$\delta(u-u_0)$$를 역변환하면 $$e^{i2\pi u_0x}$$이다. 복소 지수의 변환은 delta 함수 하나이고 cosine의 변환은 두 개이다.

$$\cos(2\pi u_0x)\;\longleftrightarrow\;\frac12\left[\delta(u-u_0)+\delta(u+u_0)\right]$$

주기가 $$T$$인 신호는 푸리에 급수로 쓴 뒤 항마다 변환한다.

$$\sum_nc_n\,e^{i2\pi nx/T}\;\longleftrightarrow\;\sum_nc_n\,\delta\!\left(u-\frac nT\right)$$

푸리에 급수는 푸리에 변환에서 신호가 반복되는 경우이다. 신호가 반복되면 변환은 간격이 $$1/T$$인 점에만 값을 가진다. 쌍대성에 의해 신호가 일정한 간격의 점에만 값을 가지면 변환이 반복된다. 픽셀로 된 영상이 여기에 해당하고, aliasing은 반복된 변환이 서로 겹칠 때 생긴다.

## 에너지 등식

$$f$$의 제곱을 적분할 때 한쪽에 역변환을 넣고 적분 순서를 바꾼다.

$$\begin{aligned}&\int\vert f(x)\vert^2dx\\[4pt]&=\int f(x)\left[\int F^*(u)\,e^{-i2\pi ux}du\right]dx\\[4pt]&=\int F^*(u)\left[\int f(x)\,e^{-i2\pi ux}dx\right]du\\[4pt]&=\int\vert F(u)\vert^2du\end{aligned}$$

푸리에 급수의 Parseval 등식에서 합이 적분으로 바뀐 것이다. 이 등식으로 에너지가 어느 주파수에 있는지 계산할 수 있다. 폭이 $$w$$인 펄스의 에너지 중 $$\vert u\vert<1/w$$에 있는 비율은 $$w$$와 관계없이 다음 값이다.

$$\int_{-1}^{1}\mathrm{sinc}^2(t)\,dt=0.903$$

폭이 16픽셀인 펄스는 에너지의 90.3%가 0.0625 cycles/pixel보다 낮은 주파수에 있다.

## 불확정성 원리

배율 성질에 따르면 신호의 폭을 줄일 때 변환의 폭이 늘어난다. 두 폭을 동시에 줄일 수 있는 한계를 구한다.

실수 함수 $$f$$의 에너지를 $$E=\int f^2dx$$라고 하고, $$f^2/E$$와 $$\vert F\vert^2/E$$를 분포로 보아 표준편차를 폭으로 정한다. $$f$$의 중심은 원점에 있다고 놓는다. $$f$$를 옮겨도 $$\vert F\vert$$는 바뀌지 않으므로 결과는 달라지지 않는다. 실수 함수의 $$\vert F\vert$$는 좌우 대칭이어서 중심이 항상 0이다.

$$\Delta_x^2=\frac1E\int x^2f(x)^2dx$$

$$\Delta_u^2=\frac1E\int u^2\vert F(u)\vert^2du$$

먼저 $$\Delta_u$$를 $$x$$에 대한 적분으로 바꾼다. $$f'$$의 변환이 $$i2\pi u\,F(u)$$이므로 $$f'$$에 에너지 등식을 적용한다.

$$\begin{aligned}\int f'(x)^2dx&=4\pi^2\int u^2\vert F(u)\vert^2du\\[4pt]&=4\pi^2E\,\Delta_u^2\end{aligned}$$

다음으로 $$x\,f f'$$을 적분한다. $$ff'=(f^2)'/2$$이고, 폭이 유한한 함수이므로 양쪽 끝에서 $$xf^2$$은 0으로 간다.

$$\begin{aligned}\int x\,ff'\,dx&=\frac12\Big[x f^2\Big]_{-\infty}^{\infty}-\frac12\int f^2dx\\[4pt]&=-\frac E2\end{aligned}$$

왼쪽을 $$xf$$와 $$f'$$의 내적으로 보고 Cauchy-Schwarz 부등식을 적용한다.

$$\begin{aligned}\frac{E^2}{4}&=\left(\int (xf)\,f'\,dx\right)^2\\[4pt]&\le\int x^2f^2dx\cdot\int f'^2dx\\[4pt]&=E\,\Delta_x^2\cdot4\pi^2E\,\Delta_u^2\end{aligned}$$

$$E^2$$을 지우고 제곱근을 구하면 다음 부등식이 된다.

$$\Delta_x\,\Delta_u\ge\frac{1}{4\pi}\approx0.0796$$

등호는 $$f'$$이 $$xf$$에 비례할 때 성립한다. $$f'=-\lambda xf$$의 해는 $$f=Ce^{-\lambda x^2/2}$$이므로 최솟값이 되는 함수는 Gaussian뿐이다.

영상처리에서 쓰는 kernel의 두 폭을 수치로 계산하면 다음과 같다. Gaussian은 $$\sigma=1$$, 나머지는 픽셀 간격이 1일 때의 kernel이다.

| kernel | $$\Delta_x$$ | $$\Delta_u$$ | 최솟값 대비 |
| --- | --- | --- | --- |
| Gaussian | 0.707 | 0.113 | 1.000 |
| cubic B-spline | 0.425 | 0.188 | 1.003 |
| bilinear (삼각 함수) | 0.316 | 0.276 | 1.095 |
| bicubic (a = -0.5) | 0.326 | 0.269 | 1.104 |
| bicubic (a = -0.75) | 0.355 | 0.266 | 1.188 |
| Lanczos-3 | 0.393 | 0.269 | 1.326 |
| nearest (사각 함수) | 0.289 | 무한대 | 무한대 |

사각 함수는 $$u^2\vert F\vert^2$$이 0으로 줄어들지 않아서 $$\Delta_u$$가 무한대이다. 평균 필터를 적용한 영상에 높은 주파수가 남는 이유이다. 사각 함수 네 개를 합성곱한 cubic B-spline은 최솟값과의 차이가 0.25%이다. 평균 필터를 여러 번 반복해 Gaussian blur를 근사하는 방법은 이 성질을 이용한다.

bicubic과 Lanczos는 $$\Delta_u$$가 bilinear와 비슷하지만 중심에서 떨어진 곳에 음수 구간이 있어 $$\Delta_x$$가 크다. 이 값이 작다고 해서 더 좋은 보간 kernel인 것은 아니다. 보간에서는 0.5 cycles/pixel보다 낮은 주파수를 유지하고 높은 주파수를 없애는 것이 중요하고, 이 조건은 보간을 다룰 때 따로 계산한다.

## 사진에 적용한 결과

### 크기를 줄인 나무 줄기

나무 사진에서 줄기를 지나는 행을 원본, 1/2, 1/4 크기에서 뽑아 변환했다. 축소에는 OpenCV의 `INTER_AREA`를 사용했다. 변환하기 전에 행의 중앙값인 눈의 밝기를 빼고, 양 끝을 0으로 줄이는 Hann window를 곱했다.

{% include plot.html src="fourier-transform/scale" w=736 h=300 mw=350 mh=540 alt="원본, 1/2, 1/4 크기에서 줄기 주변의 밝기와 푸리에 변환의 크기. 줄기의 폭이 절반이 될 때마다 변환의 폭이 두 배가 된다" text="세 가지 크기에서 뽑은 줄기 주변의 밝기와 변환의 크기. 점은 변환이 처음 0에 가까워지는 위치이다." %}

원본에서 줄기의 폭은 18픽셀이다. 줄기를 사각 함수로 놓으면 변환이 처음 0이 되는 위치는 폭의 역수이다.

| 크기 | 줄기의 폭 | 예상 위치 | 측정 위치 | $$\vert F(0)\vert$$ |
| --- | --- | --- | --- | --- |
| 원본 | 18 | 0.056 | 0.057 | 2133 |
| 1/2 | 9 | 0.111 | 0.114 | 1068 |
| 1/4 | 4.5 | 0.222 | 0.226 | 514 |

크기가 절반이 될 때마다 위치는 두 배, $$F(0)$$은 절반이 된다. 원본의 $$F(u)$$와 1/2 크기에서 구한 $$2F_{1/2}(2u)$$를 0.2 cycles/pixel까지 비교하면 차이의 rms는 $$F(0)$$의 1.9%이다.

원본에서 0.25 cycles/pixel보다 높은 주파수는 1/2 크기에서 0.5 cycles/pixel을 넘는다. 픽셀 간격이 1인 영상은 0.5 cycles/pixel까지만 나타낼 수 있으므로, 이 성분은 축소하기 전에 제거하지 않으면 다른 주파수로 바뀌어 나타난다.

### 에지에서 구한 MTF

렌즈의 흐림, 센서, 촬영 뒤의 처리를 kernel $$h$$ 하나로 나타내면, 높이가 $$J$$인 에지를 촬영한 밝기 $$p(x)$$는 $$h$$를 왼쪽부터 적분한 것이다. 따라서 촬영한 에지를 미분하면 kernel이 나오고, 이것을 변환하면 주파수마다 크기가 얼마나 남는지 알 수 있다.

$$p'(x)=J\,h(x),\qquad\mathrm{MTF}(u)=\frac{\vert H(u)\vert}{H(0)}$$

이 곡선을 MTF(modulation transfer function)라고 하고, 카메라의 해상력을 측정하는 ISO 12233에서도 에지를 이용해 같은 값을 구한다. 에지가 픽셀 격자에 대해 조금 기울어져 있으면 행마다 에지와 픽셀 사이의 거리가 달라진다. 여러 행을 모으면 픽셀보다 좁은 간격으로 에지의 밝기를 얻을 수 있다. 나무 줄기의 양쪽 에지에서 27개 행을 골라 다음 순서로 계산했다.

1. 픽셀 값을 sRGB에서 선형 밝기로 바꾼다.
2. 행마다 밝기가 중간값을 지나는 위치를 선형 보간으로 구하고, 27개의 위치를 2차식으로 맞춘다.
3. 픽셀을 에지에서 떨어진 거리에 따라 1/4픽셀 간격으로 묶어 평균한다.
4. 중앙 차분으로 미분하고, 에지에서 3픽셀보다 먼 곳을 0으로 줄이는 창을 곱해 변환한다.
5. 간격이 1/4픽셀인 중앙 차분은 미분의 $$\mathrm{sinc}(u/2)$$배이고, 폭이 1/4픽셀인 평균은 크기를 $$\mathrm{sinc}(u/4)$$배로 줄이므로 이 값으로 나눈다.

{% include plot.html src="fourier-transform/mtf" w=736 h=300 mw=350 mh=780 alt="나무 줄기의 왼쪽과 오른쪽 에지, 에지 응답, MTF. 두 MTF는 0.17에서 0.19 cycles/pixel 사이에서 1보다 큰 최댓값을 가진다" text="줄기의 양쪽 에지에서 구한 에지 응답과 MTF. 거리는 눈에서 줄기 방향이 양수이다." %}

MTF의 최댓값은 왼쪽 에지에서 1.35(0.19 cycles/pixel), 오른쪽 에지에서 1.26(0.17 cycles/pixel)이다. 창의 길이를 6픽셀에서 8픽셀까지 바꾸어도 왼쪽은 1.32~1.35, 오른쪽은 1.26~1.27이었다.

음수가 없는 kernel의 MTF는 1을 넘을 수 없다. 렌즈의 흐림과 센서의 픽셀은 들어온 빛을 평균하는 과정이라 음수가 생기지 않는다. 그러므로 촬영한 뒤에 음수 구간이 있는 kernel이 적용된 것이고, 카메라가 자동으로 적용한 sharpening으로 추정한다. 에지 응답에서도 줄기 옆의 눈이 주변보다 23.8%(왼쪽)와 14.9%(오른쪽)만큼 더 밝다.

sharpening으로 많이 쓰는 unsharp mask를 식으로 나타내 비교했다. unsharp mask는 원래 영상에서 흐리게 만든 영상을 뺀 차이를 $$\alpha$$배 해서 더한다. 카메라의 흐림은 표준편차가 $$\sigma_c$$인 Gaussian, unsharp mask의 흐림은 표준편차가 $$\sigma_m$$인 Gaussian으로 놓으면 전체 변환은 다음과 같다.

$$H(u)=e^{-2\pi^2\sigma_c^2u^2}\left[1+\alpha\left(1-e^{-2\pi^2\sigma_m^2u^2}\right)\right]$$

오른쪽 에지의 MTF를 0.4 cycles/pixel까지 이 식에 맞추면 $$\sigma_c=0.48$$, $$\alpha=0.57$$, $$\sigma_m=1.57$$이고 차이의 rms는 0.004이다. 그림의 회색 선은 이 식에서 sharpening을 뺀 Gaussian이다. 왼쪽 에지는 나무껍질의 무늬가 섞여 차이의 rms가 0.042로 더 크다.

카메라의 tone curve를 알 수 없어서 sRGB로 놓고 계산했으므로 $$\sigma_c$$, $$\alpha$$, $$\sigma_m$$의 값은 추정이다. 선형 밝기로 바꾸지 않고 픽셀 값을 그대로 사용해도 최댓값은 1.17(왼쪽)과 1.56(오른쪽)이어서 1을 넘는다는 결과는 같다.

## 구현

푸리에 변환을 정의 그대로 합으로 계산하고, 앞에서 구한 식과 비교한다.

```python
import numpy as np
from math import erf

def fourier(f, x, u):
    """위치 x에서 잰 f를 주파수 u에서 변환한다"""
    dx = x[1] - x[0]
    return np.exp(-2j * np.pi * np.outer(u, x)) @ f * dx

x = np.arange(-20, 20, 0.01) + 0.005
u = np.array([0.0, 0.05, 0.1, 0.2])
s = 1.5
gauss = np.exp(-x ** 2 / (2 * s ** 2)) / (s * np.sqrt(2 * np.pi))
pairs = {
    "box": (np.abs(x) < 1.5, 3 * np.sinc(3 * u)),
    "tri": (np.clip(1 - np.abs(x) / 3, 0, None), 3 * np.sinc(3 * u) ** 2),
    "gauss": (gauss, np.exp(-2 * np.pi ** 2 * s ** 2 * u ** 2)),
}
for name, (f, F) in pairs.items():
    print(f"{name:5s}", fourier(f, x, u).real.round(4), F.round(4))
```

```
box   [3.     2.8902 2.5752 1.5137] [3.     2.8902 2.5752 1.5137]
tri   [3.     2.7844 2.2105 0.7637] [3.     2.7844 2.2105 0.7637]
gauss [1.     0.8949 0.6414 0.1692] [1.     0.8949 0.6414 0.1692]
```

왼쪽이 합으로 계산한 값이고 오른쪽이 식으로 계산한 값이다. `np.sinc`는 이 글의 정의와 같이 $$\sin(\pi t)/(\pi t)$$를 계산한다.

다음은 에지에서 MTF를 구하는 함수이다. 값을 아는 합성 에지를 만들어 결과를 비교했다. 에지는 약 4도 기울어져 있고, 앞에서 오른쪽 에지에 맞춘 $$\sigma_c$$, $$\alpha$$, $$\sigma_m$$을 사용했다.

```python
def edge_mtf(img, u, half=6, flat=3, over=4):
    """세로에 가까운 에지 하나가 있는 영상에서 MTF를 구한다"""
    h, w = img.shape
    rows = np.arange(h)
    mid = (np.median(img[:, :3]) + np.median(img[:, -3:])) / 2

    # 행마다 밝기가 중간값을 지나는 위치를 구해 2차식으로 맞춘다
    pos = np.empty(h)
    for i, r in enumerate(img):
        k = np.flatnonzero((r[:-1] - mid) * (r[1:] - mid) <= 0)
        k = k[np.argmin(np.abs(k - w / 2))]
        pos[i] = k + (r[k] - mid) / (r[k] - r[k + 1])
    edge = np.polyval(np.polyfit(rows, pos, 2), rows)

    # 에지에서 떨어진 거리를 1/over 픽셀 간격으로 묶어 평균한다
    bins = np.round((np.arange(w) - edge[:, None]) * over)
    k = np.arange(-half * over, half * over + 1)
    esf = np.array([img[bins == j].mean() for j in k])

    # 미분하고 창을 곱해 변환한 뒤, 차분과 평균이 줄인 양을 나눈다
    t = k / over
    taper = np.clip((np.abs(t) - flat) / (half - flat), 0, 1)
    lsf = np.gradient(esf, t) * np.cos(np.pi * taper / 2) ** 2
    mtf = np.abs(fourier(lsf, t, u) / fourier(lsf, t, [0.0]))
    return mtf / (np.sinc(2 * u / over) * np.sinc(u / over))

def blurred_edge(d, sigma):
    return 0.5 + 0.5 * np.vectorize(erf)(d / (sigma * np.sqrt(2)))

yy, xx = np.mgrid[:27, :26]
d = xx - 12.3 - 0.07 * (yy - 13)
sc, alpha, sm = 0.48, 0.57, 1.57
soft = blurred_edge(d, sc)
img = soft + alpha * (soft - blurred_edge(d, np.hypot(sc, sm)))

u = np.array([0.1, 0.2, 0.3, 0.4])
blur, mask = (np.exp(-2 * np.pi ** 2 * v ** 2 * u ** 2) for v in (sc, sm))
print("formula ", (blur * (1 + alpha * (1 - mask))).round(3))
print("measured", edge_mtf(img, u).round(3))
print("flat=0  ", edge_mtf(img, u, flat=0).round(3))
```

```
formula  [1.165 1.241 1.038 0.758]
measured [1.153 1.235 1.028 0.746]
flat=0   [1.078 1.119 0.964 0.715]
```

0.4 cycles/pixel까지 오차는 0.013 이하이다. 창을 에지에서부터 바로 줄이면(`flat=0`) 최댓값이 1.25에서 1.13으로 낮게 나온다. sharpening으로 생긴 음수 구간이 에지에서 1~4픽셀 떨어진 곳에 있어서, 창이 이 부분을 줄이기 때문이다. 창을 좁힐수록 주파수를 구분하는 해상도가 낮아지고 MTF의 봉우리가 양옆으로 퍼진다. 창이 좁으면 주파수에서의 폭이 넓어진다는 불확정성 원리가 측정에 그대로 나타난 것이다.

## 모델을 만들 때 주의할 점

Gaussian blur의 $$\sigma$$는 주파수로 바꾸어 정할 수 있다. 다음은 $$G(u)=e^{-2\pi^2\sigma^2u^2}$$로 계산한 값이다.

| $$\sigma$$ (픽셀) | 0.5 | 1 | 1.5 | 2 | 3 |
| --- | --- | --- | --- | --- | --- |
| 절반이 되는 주파수 | 0.375 | 0.187 | 0.125 | 0.094 | 0.062 |
| 10%가 되는 주파수 | 0.683 | 0.342 | 0.228 | 0.171 | 0.114 |
| 주기 4픽셀의 진폭 | 73.5% | 29.1% | 6.2% | 0.7% | 0.0% |
| 주기 8픽셀의 진폭 | 92.6% | 73.5% | 50.0% | 29.1% | 6.2% |

$$\sigma=2$$이면 주기가 4픽셀인 무늬는 진폭이 50이어도 0.36으로 줄어 8비트의 한 단계보다 작아진다. 복원 모델을 학습할 때 이 주파수의 정보는 입력에 거의 없으므로, 출력에 나타난 무늬는 학습 데이터에서 배운 것이다. Real-ESRGAN은 첫 번째 열화 단계에서 $$\sigma$$를 0.2와 3 사이에서 뽑는다. augmentation으로 blur를 넣을 때도 구분해야 하는 결함이나 글자의 주기를 먼저 확인하고 $$\sigma$$의 상한을 정해야 한다.

입력 해상도는 구분해야 하는 물체의 폭으로 정할 수 있다. 폭이 $$w$$픽셀인 획의 에너지 중 0.5 cycles/pixel 아래에 있는 비율은 폭이 1픽셀일 때 77%, 2픽셀일 때 90%, 4픽셀일 때 95%이다. 리사이즈한 뒤 가장 가는 획이나 결함의 폭이 2픽셀보다 작으면 모양을 나타내는 주파수가 많이 없어진다.

kernel이 작으면 좁은 주파수 대역을 골라낼 수 없다. 크기가 같은 가중치 $$k$$개에 주파수가 $$u_0$$인 복소 지수를 곱한 filter는 $$u_0$$ 주변의 주파수만 통과시킨다. 이 filter의 대역폭(에너지가 절반이 되는 폭)은 약 $$0.89/k$$이고, 정확히 계산하면 $$k=3$$에서 0.31, $$k=7$$에서 0.13, $$k=15$$에서 0.059, $$k=31$$에서 0.029 cycles/pixel이다. 영상에서 사용할 수 있는 범위가 0에서 0.5까지이므로 폭이 3인 kernel의 대역폭은 그 62%에 해당한다. 대역폭을 0.05로 만들려면 폭이 18픽셀인 kernel이나 그만큼의 receptive field가 필요하다. 모아레나 천의 짜임처럼 주기가 비슷한 무늬를 구분하는 문제에서는 receptive field를 이 값으로 확인할 수 있다.

카메라마다 MTF가 다르면 같은 물체도 에지의 모양이 다르게 들어온다. sharpening이 적용된 사진으로 학습하면 에지 옆의 밝은 줄이 입력에 항상 들어 있다. 배포할 카메라가 sharpening을 하지 않으면 이 줄이 없어서 학습할 때와 입력이 달라진다. 두 카메라로 찍은 에지에서 MTF를 구해 비교하면 차이를 숫자로 확인할 수 있고, 부족한 쪽에 blur나 sharpening을 augmentation으로 넣을 수 있다. 초해상도에서는 정답으로 쓰는 고해상도 사진에 이미 sharpening이 들어 있으면 모델이 overshoot까지 학습한다. Real-ESRGAN은 입력에 섞인 ringing과 overshoot를 제거하도록 sinc filter를 적용한 영상을 학습 입력으로 만든다.

## 정리

푸리에 변환은 푸리에 급수에서 주기를 무한히 늘린 것이고, 푸리에 계수는 변환을 간격 $$1/T$$로 뽑은 값을 $$T$$로 나눈 것이다. 신호를 좁게 만들면 변환은 넓어지고 두 폭의 곱은 $$1/(4\pi)$$보다 작아지지 않는다. Gaussian은 이 한계에 있고 변환도 Gaussian이어서 뒤에 나올 필터의 기준이 된다. 나무 사진에서는 축소한 비율만큼 변환이 넓어지는 것과, 에지에서 구한 MTF가 1을 넘는 것을 확인했다.

이 글까지는 $$x$$가 실수인 함수를 다루었다. 실제 영상은 정수 위치의 값만 가지고 있다. 다음 글에서는 픽셀 간격으로 표본화하면 변환이 어떻게 바뀌는지 유도하고, aliasing이 생기는 조건과 크기를 계산한다.

## 참고 문헌

- R. N. Bracewell, The Fourier Transform and Its Applications, 3rd ed., McGraw-Hill, 2000
- D. Gabor, [Theory of communication. Part 1: The analysis of information](https://doi.org/10.1049/ji-3-2.1946.0074), Journal of the Institution of Electrical Engineers, Part III 93(26), 429-441, 1946
- G. B. Folland, A. Sitaram, [The uncertainty principle: A mathematical survey](https://doi.org/10.1007/BF02649110), Journal of Fourier Analysis and Applications 3(3), 207-238, 1997
- P. D. Burns, Slanted-Edge MTF for Digital Camera and Scanner Analysis, IS&T PICS Conference, 135-138, 2000
- ISO 12233, Photography - Electronic still picture imaging - Resolution and spatial frequency responses
- X. Wang 외, [Real-ESRGAN: Training Real-World Blind Super-Resolution with Pure Synthetic Data](https://arxiv.org/abs/2107.10833), arXiv:2107.10833, 2021
