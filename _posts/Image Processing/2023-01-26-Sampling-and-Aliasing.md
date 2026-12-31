---
layout: post
title: "[영상처리] 표본화와 Aliasing"
date: 2023-01-26 12:31:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Frequency Analysis
  - Aliasing
excerpt: "표본화한 신호의 푸리에 변환을 유도하고 aliasing이 만드는 오차를 계산했다. OpenCV, Pillow, PyTorch로 줄인 영상에 alias가 얼마나 남는지도 비교했다."
math: true
redirect_from:
  - /영상처리/2026/01/07/Sampling-and-Aliasing/
---

## 소개

[푸리에 변환](/영상처리/2023/01/15/Fourier-Transform/)까지는 $$x$$가 실수인 함수를 다루었다. 실제 영상은 일정한 간격의 위치에서만 값을 가진다. 이어진 신호에서 일정한 간격으로 값을 뽑는 것을 표본화(sampling)라고 한다. 카메라 센서가 픽셀마다 밝기를 하나씩 재는 것도 표본화이고, 사진을 축소하는 것도 이미 뽑은 픽셀을 더 넓은 간격으로 다시 뽑는 표본화이다.

아래 그림은 나무 사진을 세 가지 방법으로 1/8 크기로 줄인 결과이다. 8픽셀마다 하나씩 뽑은 결과와 OpenCV의 `INTER_LINEAR`로 줄인 결과에는 원본에 없던 밝은 점과 어두운 점이 흩어져 있다. `INTER_AREA`로 줄인 결과에는 이런 점이 없다. 표본화할 때 높은 주파수가 낮은 주파수로 바뀌어 나타나는 현상을 aliasing이라고 한다.

{% include plot.html src="sampling/tree" w=736 h=390 mw=350 mh=750 alt="나무 사진의 원본과 1/8로 줄인 세 결과. 8픽셀마다 하나씩 뽑은 결과와 INTER_LINEAR 결과에는 밝고 어두운 점이 흩어져 있고 INTER_AREA 결과에는 없다" text="나무 사진을 가로 280픽셀, 세로 560픽셀 크기로 자른 원본과 1/8로 줄인 세 결과. 줄인 영상은 픽셀이 보이도록 확대했다." %}

이 글에서는 표본화가 푸리에 변환을 어떻게 바꾸는지 유도하고, aliasing이 만드는 오차를 식으로 계산한다. 확인한 내용은 다음과 같다.

1. 필터 없이 $$s$$픽셀마다 하나씩 뽑으면 alias의 에너지는 없어진 고주파의 에너지와 같다. 그래서 MSE는 축소로 얻을 수 있는 최솟값의 정확히 두 배이고 PSNR은 3.01 dB 낮다. 이 차이는 사진과 축소 비율에 관계없이 같다.
2. OpenCV의 `INTER_LINEAR`는 축소 비율이 커져도 한 축에서 원본 픽셀을 두 개까지만 사용한다. 나무 사진을 1/4로 줄이면 필터 없이 뽑을 때 생기는 alias의 60%가 남는다. 1/3로 줄이면 3픽셀마다 하나씩 뽑은 결과와 완전히 같다.
3. Pillow의 `BILINEAR`는 kernel을 축소 비율만큼 넓혀서 alias가 3%만 남는다. 이름이 같은 bilinear이지만 1/4로 줄인 나무 사진에서 두 결과의 차이는 평균 4.2, 99번째 백분위수 40이다.
4. stride가 있는 층에서 특징맵의 평균이 입력 위치에 따라 바뀌지 않을 조건과 transposed convolution에서 checkerboard 무늬가 생기지 않을 조건은 같은 식이다.

## 표본화된 신호의 변환

함수 $$f(x)$$에서 간격 $$\Delta$$마다 뽑은 값은 $$f(k\Delta)$$이다. 이 값들로 푸리에 변환을 계산할 때는 적분 대신 폭이 $$\Delta$$인 직사각형의 합을 사용한다.

$$F_s(u)=\Delta\sum_{k=-\infty}^{\infty}f(k\Delta)\,e^{-i2\pi uk\Delta}$$

$$F_s$$는 $$F$$와 다른 함수이다. $$u$$에 $$1/\Delta$$를 더하면 지수에 $$e^{-i2\pi k}=1$$이 곱해질 뿐이므로 $$F_s$$는 주기가 $$1/\Delta$$인 함수이다. 원래 변환 $$F$$는 반복되지 않으므로 둘 사이의 관계를 구해야 한다.

$$F$$를 $$1/\Delta$$씩 옮기면서 모두 더한 함수를 $$P$$라고 정의한다.

$$P(u)=\sum_{n=-\infty}^{\infty}F\!\left(u-\frac n\Delta\right)$$

$$P$$도 주기가 $$1/\Delta$$이므로 $$u$$를 변수로 하는 푸리에 급수로 쓸 수 있다. $$e^{-i2\pi uk\Delta}$$의 계수 $$a_k$$는 한 주기의 적분에 $$\Delta$$를 곱한 것이다.

$$\begin{aligned}a_k&=\Delta\int_0^{1/\Delta}\sum_nF\!\left(u-\frac n\Delta\right)e^{i2\pi uk\Delta}du\\[4pt]&=\Delta\int_{-\infty}^{\infty}F(u)\,e^{i2\pi uk\Delta}du\\[4pt]&=\Delta\,f(k\Delta)\end{aligned}$$

첫째 줄은 $$F$$를 길이가 $$1/\Delta$$인 구간으로 나누어 적분한 것이다. 지수는 $$u$$를 $$n/\Delta$$만큼 옮겨도 값이 같으므로, 모든 $$n$$을 더하면 실수 전체의 적분이 된다. 이 적분은 $$x=k\Delta$$에서의 역변환이다. $$P$$의 푸리에 급수는 $$F_s$$의 정의와 같으므로 다음 식이 성립한다.

$$F_s(u)=\sum_{n=-\infty}^{\infty}F\!\left(u-\frac n\Delta\right)$$

표본화한 신호의 변환은 원래 변환을 $$1/\Delta$$ 간격으로 반복해서 더한 것이다. 이 등식을 Poisson 합 공식이라고 한다. 앞 글에서 신호가 반복되면 변환이 일정한 간격의 점에만 값을 가진다고 했는데, 신호와 변환의 역할을 바꾼 것이 이 식이다.

{% include plot.html src="sampling/copies" w=736 h=280 mw=350 mh=500 alt="0.4 cycles/pixel까지만 값이 있는 변환을 1픽셀 간격과 2픽셀 간격으로 표본화한 결과. 1픽셀 간격에서는 복사본이 겹치지 않고 2픽셀 간격에서는 겹친다" text="0.4 cycles/pixel보다 낮은 주파수만 있는 신호를 표본화했을 때의 변환. 세로 점선은 \( u=\pm1/(2\Delta) \)로 왼쪽은 0.5, 오른쪽은 0.25이다." %}

표준편차가 0.5인 Gaussian을 간격 1로 뽑은 값으로 확인한다. $$g(0)=0.798$$, $$g(\pm1)=0.108$$, $$g(\pm2)=0.0003$$이고 $$u=0.5$$에서 지수는 $$(-1)^k$$이다.

$$\begin{aligned}F_s(0.5)&=0.798-2(0.108)+2(0.0003)\\[4pt]&=0.582\end{aligned}$$

Gaussian의 변환은 $$G(0.5)=e^{-2\pi^2(0.5)^2(0.5)^2}=0.291$$이다. $$n=0$$과 $$n=1$$인 복사본이 $$u=0.5$$에서 같은 값으로 겹치므로 합은 0.582이다. 픽셀 값으로 계산한 변환이 원래 변환의 두 배가 되었다.

[푸리에 급수](/영상처리/2023/01/12/Fourier-Series/)를 구현할 때 픽셀로 계산한 계수가 적분으로 구한 계수보다 컸던 이유도 이 식에 있다. 길이가 $$T$$인 행을 픽셀 간격으로 뽑으면 $$n$$번째 계수에 $$n\pm T$$, $$n\pm2T$$번째 계수가 더해진다. 사각 펄스의 계수는 $$1/n$$에 비례하고, 에지가 픽셀과 픽셀의 가운데에 있으면 $$T$$만큼 떨어진 계수마다 부호가 바뀐다.

$$\sum_{m=-\infty}^{\infty}\frac{(-1)^m}{n+mT}=\frac{\pi/T}{\sin(\pi n/T)}$$

원래 계수에 대한 비율은 $$(\pi n/T)/\sin(\pi n/T)$$이다. $$T=512$$이면 $$n=31$$에서 1.006, $$n=127$$에서 1.109이다. 앞에서 계산한 0.6%와 10.9%의 차이는 높은 주파수의 계수가 겹쳐서 생긴 것이다.

## 표본화 정리

$$F$$의 값이 $$\vert u\vert<1/(2\Delta)$$에만 있으면 복사본이 서로 겹치지 않는다. 이때 $$F_s$$에서 이 구간만 남기면 $$F$$가 그대로 나온다. 역변환에 $$F_s$$의 정의를 넣으면 표본에서 원래 함수를 구하는 식이 된다.

$$\begin{aligned}f(x)&=\int_{-1/(2\Delta)}^{1/(2\Delta)}F_s(u)\,e^{i2\pi ux}du\\[4pt]&=\sum_kf(k\Delta)\cdot\Delta\int_{-1/(2\Delta)}^{1/(2\Delta)}e^{i2\pi u(x-k\Delta)}du\\[4pt]&=\sum_kf(k\Delta)\,\mathrm{sinc}\!\left(\frac{x-k\Delta}{\Delta}\right)\end{aligned}$$

표본 사이의 값도 표본만으로 정확히 정해진다. 이것이 표본화 정리이고, $$1/(2\Delta)$$를 Nyquist 주파수라고 한다. 픽셀 간격이 1이면 0.5 cycles/pixel이고, $$s$$픽셀마다 하나씩 뽑으면 $$1/(2s)$$ cycles/pixel이다. 1/4로 줄인 영상은 원본에서 주기가 8픽셀보다 긴 무늬만 나타낼 수 있다.

{% include plot.html src="sampling/sinc" w=736 h=280 mw=350 mh=500 alt="왼쪽은 0.5보다 낮은 주파수만 있는 신호로 sinc의 합이 원래 신호와 일치한다. 오른쪽은 에지로 sinc의 합이 에지 주변에서 진동한다" text="픽셀 값에 sinc를 곱해 더한 결과. 왼쪽의 연한 곡선은 픽셀마다 더해지는 sinc이다." %}

그림의 오른쪽은 에지를 픽셀 간격으로 뽑은 경우이다. 에지에는 0.5보다 높은 주파수가 있으므로 sinc의 합은 에지와 다르다. 픽셀 사이의 최댓값은 1.141로 에지 높이의 14.1%만큼 크다. 급수를 자를 때 생기는 8.95%보다 큰 이유는 높은 주파수를 잃는 것에 alias가 더해지기 때문이다. 또한 에지가 $$x=0$$과 $$x=1$$ 사이의 어디에 있어도 뽑은 값은 0과 1로 같아서, 한 점의 값만 재서는 에지의 위치를 픽셀보다 정밀하게 알 수 없다.

주파수가 Nyquist 주파수와 정확히 같으면 복원할 수 없다. $$\Delta=1$$, $$u=0.5$$인 cosine을 정수 위치에서 뽑으면 다음과 같다.

$$\cos(\pi k+\phi)=(-1)^k\cos\phi$$

$$\phi=0$$이고 진폭이 0.5인 줄무늬와 $$\phi=\pi/3$$이고 진폭이 1인 줄무늬는 표본이 같다. $$\phi=\pi/2$$이면 모든 표본이 0이다. 그래서 표본화 정리의 조건에는 등호가 들어가지 않는다.

픽셀 간격이 1일 때 $$k$$만큼 옮긴 sinc의 변환은 $$\vert u\vert<1/2$$에서 $$e^{-i2\pi uk}$$이다. 에너지 등식을 쓰면 서로 다른 위치의 sinc는 직교한다.

$$\begin{aligned}&\int\mathrm{sinc}(x-j)\,\mathrm{sinc}(x-k)\,dx\\[4pt]&=\int_{-1/2}^{1/2}e^{i2\pi u(k-j)}du=\begin{cases}1&(j=k)\\0&(j\ne k)\end{cases}\end{aligned}$$

따라서 대역이 제한된 신호에서는 $$\int f(x)^2dx=\sum_kf(k)^2$$이다. 픽셀 값의 제곱합으로 계산한 오차가 이어진 신호의 오차와 같다는 뜻이다.

## Aliasing

조건을 만족하지 않는 주파수가 어떻게 바뀌는지 계산한다. 표본 간격을 단위로 한 주파수를 $$v=u\Delta$$라고 쓴다. 정수 $$n$$을 빼도 표본에서는 값이 같다.

$$e^{i2\pi(v-n)k}=e^{i2\pi vk}\,e^{-i2\pi nk}=e^{i2\pi vk}$$

그래서 $$v$$는 가장 가까운 정수를 뺀 값과 구분되지 않고, 표본화한 신호에서는 $$-0.5$$와 0.5 사이의 주파수로 나타난다.

$$v_a=v-\mathrm{round}(v)$$

{% include plot.html src="sampling/fold" w=736 h=310 mw=350 mh=560 alt="왼쪽은 주기가 3.7픽셀인 줄무늬를 4픽셀마다 뽑은 값이 주기 50픽셀인 줄무늬와 같다는 그래프. 오른쪽은 원래 주파수와 표본화 뒤의 주파수의 관계" text="주기가 3.7픽셀인 줄무늬를 4픽셀마다 뽑은 결과(왼쪽)와 표본화 뒤에 나타나는 주파수의 크기(오른쪽)." %}

그림의 줄무늬는 주파수가 $$u=0.27$$ cycles/pixel이고 주기가 3.7픽셀이다. 4픽셀마다 뽑으면 $$v=1.08$$이고 $$v_a=0.08$$이다. 줄인 영상에서는 주기가 12.5픽셀인 줄무늬가 나타나고, 원본의 크기로 바꾸면 주기가 50픽셀이다. 원본에는 이런 무늬가 없다.

움직임도 달라진다. 원본의 줄무늬가 1픽셀 이동하면 위상은 $$2\pi(0.27)$$만큼 바뀐다. alias의 주파수는 원본 픽셀을 기준으로 $$0.08/4=0.02$$이므로 같은 위상 변화는 $$0.27/0.02=13.5$$픽셀의 이동에 해당한다. 카메라가 조금만 흔들려도 모아레 무늬가 크게 움직이는 이유이다.

$$v$$가 0.5와 1 사이이면 $$v_a$$가 음수이고 이동 방향이 반대가 된다. $$v=0.9$$이면 $$v_a=-0.1$$이다.

$$\cos(2\pi(0.9)k+\phi)=\cos(2\pi(0.1)k-\phi)$$

동영상의 프레임은 시간 방향의 표본이므로 같은 식을 쓸 수 있다. 주기가 $$\lambda$$픽셀인 무늬가 프레임마다 $$d$$픽셀 이동하면 주파수는 $$v=d/\lambda$$ cycles/frame이다. $$\vert d\vert<\lambda/2$$일 때만 이동 방향을 알 수 있고, 그보다 빨리 이동하면 느리게 움직이거나 반대로 움직이는 것으로 보인다. 반복되는 무늬에서 optical flow를 구할 때 같은 문제가 생긴다.

## Aliasing 오차의 크기

사진을 축소하는 과정을 식으로 나타내고 오차를 계산한다. 픽셀 간격이 1인 행 $$x[k]$$를 주파수 성분의 합으로 쓴다.

$$x[k]=\sum_uX(u)\,e^{i2\pi uk},\qquad-\frac12\le u<\frac12$$

축소는 kernel $$h$$로 이웃한 픽셀을 섞은 뒤 $$s$$픽셀마다 하나를 뽑는 계산이다. 주파수가 $$u$$인 성분에 $$h$$를 적용하면 주파수는 그대로이고 $$h$$의 변환 $$H(u)$$가 곱해진다.

$$\sum_jh[j]\,e^{i2\pi u(k-j)}=H(u)\,e^{i2\pi uk}$$

처음 뽑는 위치를 $$p$$라고 하면 표본의 위치는 $$k=p+sl$$이다. $$p$$는 0부터 $$s-1$$까지의 정수이다. $$\vert u\vert$$가 $$1/(2s)$$보다 큰 성분은 $$u_a=u-m/s$$인 낮은 주파수로 바뀐다.

$$e^{i2\pi u(p+sl)}=e^{i2\pi mp/s}\,e^{i2\pi u_a(p+sl)}$$

줄인 영상을 sinc로 원래 크기까지 되돌리면 낮은 주파수에는 원래 성분과 alias가 함께 들어 있고, 높은 주파수는 0이다. 되돌린 결과에서 원본을 뺀 오차의 계수를 $$D(u)$$라고 한다. $$\vert u\vert<1/(2s)$$이면 다음과 같다.

$$\begin{aligned}D(u)&=\left[H(u)-1\right]X(u)\\[4pt]&\quad+\sum_{m\ne0}e^{i2\pi mp/s}\,(HX)\!\left(u+\frac ms\right)\end{aligned}$$

$$\vert u\vert>1/(2s)$$이면 $$D(u)=-X(u)$$이다. Parseval 등식에 의해 MSE는 $$\vert D(u)\vert^2$$의 합이다. 처음 뽑는 위치 $$p$$를 $$s$$가지로 바꾸어 평균하면 서로 다른 $$m$$끼리 곱한 항은 없어진다.

$$\frac1s\sum_{p=0}^{s-1}e^{i2\pi(m-m')p/s}=0\qquad(m\ne m')$$

남은 항을 정리하면 MSE는 세 부분으로 나뉜다.

$$\begin{aligned}\mathrm{MSE}&=\sum_{\vert u\vert<1/(2s)}\vert1-H(u)\vert^2\,\vert X(u)\vert^2\\[4pt]&\quad+\sum_{\vert u\vert>1/(2s)}\vert X(u)\vert^2\\[4pt]&\quad+\sum_{\vert u\vert>1/(2s)}\vert H(u)\vert^2\,\vert X(u)\vert^2\end{aligned}$$

첫째 항은 남아야 할 주파수가 필터에서 줄어든 흐려짐이다. 둘째 항은 줄인 영상이 나타낼 수 없는 고주파이고 필터와 관계없다. 셋째 항은 필터를 통과한 고주파가 낮은 주파수로 바뀐 alias이다.

필터 없이 뽑으면 $$H=1$$이다. 첫째 항은 0이고 셋째 항은 둘째 항과 같으므로 MSE는 둘째 항의 두 배이다. $$\vert u\vert<1/(2s)$$에서 1이고 나머지에서 0인 이상적인 저역 통과 필터를 쓰면 둘째 항만 남는다. 첫째 항과 셋째 항은 음수가 될 수 없으므로, sinc로 되돌리는 조건에서는 어떤 필터를 써도 MSE가 둘째 항보다 작아지지 않는다. 따라서 필터 없이 뽑은 결과의 MSE는 최솟값의 두 배이고 PSNR 차이는 $$10\log_{10}2=3.01$$ dB이다.

에지에서는 오차를 직접 계산할 수 있다. 높이가 $$J$$인 에지를 미분하면 크기가 $$J$$인 delta 함수가 되므로 에지의 변환은 크기가 $$J/(2\pi\vert u\vert)$$이다. $$1/(2s)$$보다 높은 주파수의 에너지를 적분한다.

$$2\int_{1/(2s)}^{\infty}\frac{J^2}{4\pi^2u^2}\,du=\frac{J^2}{2\pi^2}\cdot2s=\frac{sJ^2}{\pi^2}$$

축소 비율 $$s$$가 두 배가 되면 에지 하나가 만드는 제곱 오차의 합도 두 배가 되고 PSNR은 3.01 dB 낮아진다. $$s=1$$일 때 제곱 오차의 합은 이상적인 필터에서 $$0.101J^2$$, 필터가 없으면 $$0.203J^2$$이고, 에지의 위치를 바꾸면서 sinc 복원을 수치로 적분한 값은 각각 $$0.101J^2$$과 $$0.202J^2$$이었다.

## 카메라의 표본화

센서의 픽셀은 한 점의 밝기가 아니라 면적 안에 들어온 빛을 평균한 값을 잰다. 픽셀의 폭이 픽셀 간격과 같으면 주파수가 $$u$$인 줄무늬는 진폭이 $$\mathrm{sinc}(u)$$배가 된다.

$$\int_{x-1/2}^{x+1/2}e^{i2\pi ut}\,dt=\mathrm{sinc}(u)\,e^{i2\pi ux}$$

이 평균도 표본화하기 전에 적용되는 필터이다. $$\mathrm{sinc}(u)$$는 $$u=0.5$$에서 0.637, 0.6에서 0.505, 0.75에서 0.300이다. 주파수가 0.6인 줄무늬는 진폭의 절반이 남은 채 0.4인 줄무늬로 바뀌므로 픽셀의 면적만으로는 aliasing을 막을 수 없다. 렌즈의 흐림이 작은 카메라에서 옷감이나 건물의 창문처럼 촘촘한 무늬를 찍을 때 모아레가 생기는 이유이다. 일부 카메라는 센서 앞에 빛을 두 점으로 나누는 optical low-pass filter를 넣는다. 두 점의 거리가 1픽셀이면 진폭에 $$\cos(\pi u)$$가 곱해지고 $$u=0.5$$에서 0이 된다.

픽셀이 면적을 평균하므로 얻는 정보도 있다. 에지가 픽셀 안에 걸치면 그 픽셀의 값은 에지가 픽셀을 나눈 비율에 비례한다. 한 점의 값만 재면 알 수 없던 에지의 위치를 픽셀 값에서 계산할 수 있고, 앞 글에서 에지의 위치를 선형 보간으로 구한 것도 이 성질을 사용한 것이다.

대부분의 카메라는 픽셀 하나에서 한 가지 색만 잰다. Bayer 배열에서 R은 짝수 행의 짝수 열, B는 홀수 행의 홀수 열에 있고 나머지 절반이 G이다. R과 B는 가로로 2픽셀마다 하나씩 있으므로 Nyquist 주파수가 0.25 cycles/pixel이다. 주파수가 0.48인 흑백 줄무늬 $$\cos(2\pi(0.48)x)$$를 R과 B의 위치에서 뽑으면 다음과 같다.

$$\begin{aligned}\cos(2\pi(0.48)x)&=\cos(\pi x-2\pi(0.02)x)\\[4pt]&=(-1)^x\cos(2\pi(0.02)x)\end{aligned}$$

짝수 열의 R은 $$\cos(2\pi(0.02)x)$$이고 홀수 열의 B는 부호가 반대이다. 흑백 줄무늬가 주기가 50픽셀이고 R과 B가 반대로 변하는 색 줄무늬로 바뀐다. G는 짝수 열과 홀수 열에 모두 있어서 이웃한 픽셀을 섞으면 서로 지워지고 평균값이 된다.

{% include plot.html src="sampling/bayer" w=736 h=200 mw=350 mh=390 alt="주파수가 0.48인 흑백 줄무늬와 이 줄무늬를 Bayer 배열로 표본화하고 디모자이킹한 영상. 결과에는 주황색과 파란색이 50픽셀 주기로 반복된다" text="합성한 흑백 줄무늬(100×44픽셀)와 Bayer 배열로 뽑은 뒤 선형 보간으로 디모자이킹한 결과. 주황색과 파란색이 50픽셀마다 반복된다." %}

## 사진에 적용한 결과

사진을 가로 방향으로 1/4로 줄이고 앞에서 유도한 세 항을 계산했다. 나무 사진은 나무가 있는 458×512픽셀 영역, 고양이 사진은 458×460픽셀 영역을 사용했다. 행의 양 끝에서 값이 끊어지지 않도록 행마다 좌우를 뒤집은 행을 이어 붙였다. 필터의 $$H(u)$$는 한 픽셀만 1인 영상을 각 라이브러리로 줄여서 kernel을 얻은 뒤 변환한 것이다.

{% include plot.html src="sampling/library" w=736 h=370 mw=350 mh=700 alt="왼쪽은 OpenCV LINEAR, OpenCV AREA, Pillow BICUBIC의 주파수 응답. 오른쪽은 나무 사진을 1/4로 줄였을 때 방법별 MSE를 잃은 고주파, 흐려짐, alias로 나눈 막대그래프" text="세 필터의 주파수 응답과 나무 사진의 MSE. 세로 점선은 1/4 축소의 Nyquist 주파수 0.125이다. 점선 오른쪽에 남은 응답이 alias가 된다." %}

| 방법 | 픽셀 수 | alias | 나무 | 고양이 |
| --- | --- | --- | --- | --- |
| 4픽셀마다 하나 | 1 | 100% | 24.25 | 31.71 |
| OpenCV LINEAR | 2 | 59.7% | 25.22 | 32.64 |
| OpenCV CUBIC | 4 | 91.6% | 24.44 | 31.88 |
| OpenCV LANCZOS4 | 8 | 94.3% | 24.38 | 31.84 |
| OpenCV AREA | 4 | 14.1% | 26.54 | 33.80 |
| Pillow BILINEAR | 8 | 3.0% | 26.57 | 33.49 |
| Pillow BICUBIC | 16 | 4.0% | 26.85 | 34.13 |
| Pillow LANCZOS | 24 | 2.8% | 27.00 | 34.36 |
| 이상적인 필터 | | 0% | 27.26 | 34.72 |

픽셀 수는 출력 픽셀 하나가 사용하는 원본 픽셀의 수이고, alias는 나무 사진에서 잃은 고주파의 에너지에 대한 비율이다. 나무와 고양이는 PSNR(dB)이다. 필터 없이 뽑은 결과와 이상적인 필터의 차이는 두 사진에서 모두 3.01 dB이다. 라이브러리로 실제로 줄이고 sinc로 되돌린 MSE를 시작 위치 네 가지에 대해 평균한 값은 이 식으로 계산한 값과 소수 셋째 자리까지 같았다.

OpenCV의 `INTER_LINEAR`, `INTER_CUBIC`, `INTER_LANCZOS4`는 축소할 때도 확대할 때와 같은 폭의 kernel을 사용한다. 출력 픽셀의 중심 근처에 있는 원본 픽셀 2, 4, 8개만 섞고 나머지는 사용하지 않는다. $$s$$가 짝수이면 `INTER_LINEAR`는 이웃한 두 픽셀의 평균이고 응답은 $$\cos(\pi u)$$이다. 1/4 축소에서 없어져야 하는 $$u=0.25$$의 진폭이 70.7% 남는다. `INTER_CUBIC`과 `INTER_LANCZOS4`는 원본의 픽셀 간격에서 0.5 cycles/pixel까지를 유지하도록 만든 kernel이므로 확대할 때는 더 정확하지만 축소할 때는 alias가 `INTER_LINEAR`보다 많이 남는다.

$$s$$가 홀수이면 출력 픽셀의 중심이 원본 픽셀의 중심과 겹친다. 이때 세 방법은 그 픽셀 하나를 그대로 가져온다. 1920×1080 영상을 640×360으로 줄이면 $$s=3$$이고, 무작위 영상으로 확인하면 세 방법의 결과가 모두 3×3블록의 가운데 픽셀과 완전히 같다. 원본 픽셀의 1/9만 사용하는 것이다. $$s=2$$에서는 `INTER_LINEAR`와 `INTER_AREA`의 결과가 같다.

`INTER_AREA`는 $$s$$개의 픽셀을 모두 평균한다. 응답은 $$u=1/s$$에서 0이지만 그 다음 구간에서 0.27까지 다시 커져서 alias가 14% 남는다. Pillow는 축소할 때 kernel의 폭을 $$s$$배로 늘리므로 사용하는 픽셀이 많고 alias가 3~4%이다. 대신 `BILINEAR`는 남아야 할 주파수도 줄여서 고양이 사진에서는 `INTER_AREA`보다 PSNR이 낮다.

이상적인 필터의 PSNR은 1/2, 1/4, 1/8 축소에서 나무가 32.90, 27.26, 24.54 dB이고 고양이가 40.58, 34.72, 30.28 dB이다. 에지 모델에서는 비율이 두 배가 될 때마다 3.01 dB 낮아지는데, 사진에서는 1/2에서 1/4로 갈 때 5.6 dB와 5.9 dB 낮아졌다. 사진의 에지는 렌즈와 픽셀에서 이미 흐려져 있어 0.25보다 높은 주파수가 에지 모델보다 적다. 그래서 1/2 축소에서는 손실이 작고, 비율이 커질수록 에지 모델과 비슷해진다.

## 구현

먼저 Poisson 합 공식과 alias의 주파수를 확인한다. 표준편차가 0.5인 Gaussian을 세 가지 간격으로 뽑고 Nyquist 주파수에서 양변을 계산했다.

```python
import numpy as np

def gauss(x, sigma):
    return np.exp(-x ** 2 / (2 * sigma ** 2)) / (sigma * np.sqrt(2 * np.pi))

def gauss_ft(u, sigma):
    return np.exp(-2 * np.pi ** 2 * sigma ** 2 * u ** 2)

k = np.arange(-50, 51)
print("step  samples   copies    original")
for step in (0.7, 1.0, 2.0):
    u = 0.5 / step
    wave = np.exp(-2j * np.pi * u * k * step)
    samples = step * np.sum(gauss(k * step, 0.5) * wave).real
    copies = np.sum(gauss_ft(u - k / step, 0.5))
    one = gauss_ft(u, 0.5)
    print(f"{step:3.1f}   {samples:.6f}  {copies:.6f}  {one:.6f}")

def alias(u, step):
    """간격 step으로 뽑은 뒤의 주파수. 음수이면 이동 방향이 반대이다"""
    v = u * step
    return (v - np.round(v)) / step

for u, step in ((0.27, 4), (0.23, 4), (0.6, 1), (0.9, 1)):
    x, ua = step * k, alias(u, step)
    same = np.allclose(np.cos(2 * np.pi * u * x + 0.4),
                       np.cos(2 * np.pi * ua * x + 0.4))
    print(f"u={u}, step={step}: alias {ua:+.3f}, same samples: {same}")
```

```
step  samples   copies    original
0.7   0.161281  0.161281  0.080640
1.0   0.582456  0.582456  0.291213
2.0   1.594698  1.594698  0.734603
u=0.27, step=4: alias +0.020, same samples: True
u=0.23, step=4: alias -0.020, same samples: True
u=0.6, step=1: alias -0.400, same samples: True
u=0.9, step=1: alias -0.100, same samples: True
```

다음은 라이브러리의 축소 함수에서 kernel을 구해 오차의 세 항을 계산하는 코드이다. 진폭이 주파수에 반비례하는 신호를 만들어, 실제로 줄이고 되돌린 MSE와 비교한다.

```python
import cv2
from PIL import Image

def cv_x(flag):
    return lambda a, s: cv2.resize(
        a, (a.shape[1] // s, a.shape[0]), interpolation=flag)

def pil_x(flag):
    return lambda a, s: np.asarray(Image.fromarray(a).resize(
        (a.shape[1] // s, a.shape[0]), flag))

METHODS = {
    "OpenCV LINEAR": cv_x(cv2.INTER_LINEAR),
    "OpenCV AREA": cv_x(cv2.INTER_AREA),
    "Pillow BILINEAR": pil_x(Image.BILINEAR),
    "Pillow BICUBIC": pil_x(Image.BICUBIC),
}

def response(resize, s, u, n=32):
    """한 픽셀만 1인 행을 줄여 kernel을 구하고 변환한다"""
    w = resize(np.eye(n * s, dtype=np.float32), s)[:, n // 2]
    x = np.arange(n * s) - ((n // 2 + 0.5) * s - 0.5)
    return np.exp(-2j * np.pi * np.outer(u, x)) @ w

def error_terms(rows, resize, s):
    """흐려짐, 잃은 고주파, alias"""
    n = rows.shape[1]
    u = np.fft.fftfreq(n)
    power = (np.abs(np.fft.fft(rows, axis=1) / n) ** 2).mean(0)
    h = response(resize, s, u)
    low = np.abs(u) < 1 / (2 * s)
    return np.array([np.sum((np.abs(1 - h) ** 2 * power)[low]),
                     np.sum(power[~low]),
                     np.sum((np.abs(h) ** 2 * power)[~low])])

def measured_mse(rows, resize, s):
    """줄인 뒤 sinc로 되돌려 원본과 비교한다. 시작 위치 s가지의 평균"""
    n = rows.shape[1]
    m = n // s
    j = np.arange(m) - m // 2
    err = []
    for p in range(s):
        row = np.roll(rows, -p, axis=1)
        small = resize(np.tile(row, 3), s)[:, m:2 * m]
        coef = np.fft.fft(small, axis=1)[:, j] / m
        full = np.zeros(rows.shape, complex)
        full[:, j] = coef * np.exp(-1j * np.pi * j * (s - 1) / n)
        err.append(np.mean((np.fft.ifft(full, axis=1) * n - row).real ** 2))
    return np.mean(err)

rng = np.random.default_rng(0)
s, n = 4, 4 * 129
spec = np.fft.rfft(rng.normal(size=(200, n)), axis=1)
spec[:, 1:] /= np.arange(1, spec.shape[1])
spec[:, 0] = 0
rows = np.fft.irfft(spec, n, axis=1)
rows = (rows * 40 / rows.std()).astype(np.float32)

print("method            blur   lost  alias    sum  measured")
for name, resize in METHODS.items():
    t = error_terms(rows, resize, s)
    print(f"{name:16s}" + "".join(f"{v:7.2f}" for v in (*t, t.sum())),
          f"{measured_mse(rows, resize, s):8.2f}")
```

```
method            blur   lost  alias    sum  measured
OpenCV LINEAR      0.03  10.48   5.93  16.44    16.44
OpenCV AREA        0.62  10.48   1.48  12.58    12.58
Pillow BILINEAR    2.30  10.48   0.32  13.10    13.10
Pillow BICUBIC     0.82  10.48   0.43  11.73    11.73
```

줄인 픽셀의 중심은 원본에서 $$(s-1)/2$$만큼 떨어져 있으므로, 되돌릴 때 이동 성질을 써서 위상을 맞춘다. 세 항의 합과 실제로 줄여서 잰 값이 일치한다.

## 모델을 만들 때 주의할 점

학습과 배포에서 리사이즈가 다르면 입력이 달라진다. PyTorch에서 크기가 같은 영상으로 비교하면 `F.interpolate(mode='bilinear')`의 결과는 OpenCV의 `INTER_LINEAR`와 같고, `antialias=True`를 넣으면 Pillow의 `BILINEAR`와 같다. bicubic도 같은 관계이다. 학습할 때 Pillow의 `BILINEAR`로 줄이고 배포할 때 OpenCV의 `INTER_LINEAR`로 줄이면 다음과 같은 차이가 생긴다. 값은 두 결과의 차이의 절댓값이고, 99%는 99번째 백분위수이다.

| 축소 비율 | 나무 평균 | 나무 99% | 고양이 평균 | 고양이 99% |
| --- | --- | --- | --- | --- |
| 1/2 | 1.9 | 18 | 0.9 | 8 |
| 1/4 | 4.2 | 40 | 2.4 | 25 |
| 1/8 | 6.2 | 55 | 4.9 | 38 |

생성 모델을 평가하는 FID도 리사이즈 방법에 따라 값이 달라진다는 것이 보고되었다(Parmar 외). 학습과 평가, 배포에 같은 함수를 쓰고, 다른 라이브러리를 써야 하면 두 결과의 차이를 먼저 확인해야 한다.

작은 물체나 가는 결함을 찾을 때는 축소 방법이 검출 여부를 바꾼다. 폭이 1픽셀이고 대비가 100인 세로선을 1/3로 줄이면 `INTER_LINEAR`에서는 선의 위치에 따라 대비가 0, 100, 0이 된다. 세 위치 중 두 곳에서 선이 없어진다. `INTER_AREA`에서는 위치와 관계없이 33이다. 1920×1080 영상을 640×360으로 줄여 입력하는 검출 모델에서 이 경우가 생긴다. 잡음도 다르다. 표준편차가 10인 잡음을 가로와 세로로 1/3씩 줄이면 `INTER_LINEAR`에서는 10.0, `INTER_AREA`에서는 3.3이 된다. 픽셀 하나를 그대로 가져오므로 평균에 의한 잡음 감소가 없다.

네트워크 안의 stride도 표본화이다. 특징맵의 한 행 $$x[k]$$를 $$s$$마다 하나씩 뽑고 평균하면, 주파수가 $$1/s$$의 정수배인 성분이 alias로 0에 모인다.

$$\frac sN\sum_lx[p+sl]=\sum_{m=0}^{s-1}X\!\left(\frac ms\right)e^{i2\pi mp/s}$$

$$m=0$$인 항이 전체 평균이고 나머지는 시작 위치 $$p$$에 따라 바뀐다. 입력이 1픽셀 이동하면 Global Average Pooling의 값이 바뀔 수 있다는 뜻이다. stride 앞에 $$H(m/s)=0$$인 필터를 넣으면 $$p$$와 관계없는 값이 된다. $$s=2$$이면 $$[1,2,1]/4$$는 $$H(u)=\cos^2(\pi u)$$, 2픽셀 평균은 크기가 $$\cos(\pi u)$$이고 둘 다 $$u=1/2$$에서 0이다.

사진의 에지 크기를 특징맵으로 놓고 stride 2인 축소를 세 번 적용한 뒤 평균을 구했다. 학습한 모델이 아니라 축소만 적용한 계산이다. 입력을 가로와 세로로 0부터 7픽셀까지 옮긴 64가지 경우에서 최댓값과 최솟값의 차이를 평균으로 나누면 다음과 같다.

| 축소 방법 | 고양이 | 나무 |
| --- | --- | --- |
| 2픽셀마다 하나 | 94.3% | 25.8% |
| max pooling | 5.6% | 2.5% |
| max, 그다음 [1,2,1]/4 | 0.9% | 0.4% |
| average pooling | 0.0% | 0.0% |
| [1,2,1]/4 | 0.0% | 0.0% |

고양이 사진에서 차이가 큰 것은 8픽셀마다 반복되는 JPEG의 블록 경계 때문이다. 블록 경계에 있는 픽셀에서는 에지 크기의 평균이 최대 9.35이고, 블록 안쪽에서는 최소 4.32이다. stride 2를 세 번 적용하면 8픽셀마다 하나씩 뽑게 되어, 입력 위치에 따라 경계만 뽑히거나 경계가 전혀 뽑히지 않는다. max pooling은 선형이 아니어서 위의 식을 쓸 수 없지만 이동에 따른 변화가 작고, 뒤에 $$[1,2,1]/4$$를 넣으면 더 작아진다. Zhang은 max pooling과 strided convolution을 stride 1로 계산한 뒤 이런 필터를 적용하고 뽑는 방법을 제안했고, ImageNet 분류에서 정확도와 이동에 대한 일관성이 함께 높아졌다고 보고했다.

해상도를 늘리는 층에서는 반대 방향으로 같은 조건이 나온다. stride가 $$s$$인 transposed convolution에 모든 값이 1인 특징맵을 넣으면 출력은 위치 $$p$$마다 kernel을 $$s$$칸 간격으로 더한 값 $$c_p=\sum_lh[p+sl]$$이 된다. $$c_p$$가 모두 같지 않으면 입력이 일정해도 주기가 $$s$$인 checkerboard 무늬가 생긴다. $$c_p$$를 $$p$$에 대해 변환하면 $$H(m/s)$$이다.

$$\begin{aligned}\sum_{p=0}^{s-1}c_p\,e^{-i2\pi mp/s}&=\sum_kh[k]\,e^{-i2\pi mk/s}\\[4pt]&=H\!\left(\frac ms\right)\end{aligned}$$

$$c_p$$가 모두 같은 것과 $$m=1,\dots,s-1$$에서 $$H(m/s)=0$$인 것은 같은 조건이다. 네 가지 kernel로 계산하면 다음과 같다.

| kernel | stride | $$c_p$$ | $$\vert H(m/s)\vert$$ |
| --- | --- | --- | --- |
| [1,1,1] | 2 | 2, 1 | 1 |
| [1,1,1,1] | 2 | 2, 2 | 0 |
| [1,2,1]/2 | 2 | 1, 1 | 0 |
| [1,1,1,1,1] | 3 | 2, 2, 1 | 1, 1 |

kernel 크기를 stride의 배수로 정하면 가중치가 같을 때 무늬가 생기지 않는다. 가중치는 학습하면서 바뀌므로 무늬가 완전히 없어지는 것은 아니다. Odena 외는 nearest나 bilinear로 먼저 확대한 뒤 convolution을 적용하는 방법을 제안했다. PixelShuffle에서는 $$s^2$$개의 채널이 출력 위치에 해당하므로, 채널마다 평균이 다르면 같은 무늬가 생긴다.

촘촘한 줄무늬가 있는 제품이나 화면을 촬영하는 검사에서는 해상도를 정할 때 alias의 주파수를 먼저 계산할 수 있다. 주기가 $$\lambda$$픽셀인 무늬를 $$1/s$$로 줄이면 $$v=s/\lambda$$이고, $$v$$가 0.5보다 크면 원본에 없는 주기로 나타난다. $$\lambda=3.7$$이면 1/2 축소에서 이미 $$v=0.54$$이다. 이 무늬를 없애려면 축소하기 전에 $$1/\lambda$$의 진폭을 충분히 줄이는 필터를 적용해야 하고, 남기려면 축소 비율을 $$\lambda/2$$보다 작게 정해야 한다.

## 정리

간격 $$\Delta$$로 표본화하면 푸리에 변환이 $$1/\Delta$$마다 반복되고, 복사본이 겹치는 부분이 aliasing이다. 겹치지 않는 조건이 표본화 정리이며, 이때는 sinc로 원래 신호를 복원할 수 있다. 축소의 오차는 흐려짐, 잃은 고주파, alias로 나뉘고, 필터 없이 뽑으면 MSE가 최솟값의 두 배가 된다. 라이브러리마다 축소할 때 사용하는 픽셀의 수가 달라서 같은 이름의 방법도 결과가 다르다.

표본화를 거친 신호는 위치가 정수이지만 $$F_s(u)$$의 $$u$$는 아직 실수이다. 컴퓨터로 계산하려면 주파수도 유한한 개수로 정해야 한다. 다음 글에서는 $$N$$개의 픽셀을 $$N$$개의 주파수로 나타내는 이산 푸리에 변환을 유도한다.

## 참고 문헌

- C. E. Shannon, [Communication in the Presence of Noise](https://ieeexplore.ieee.org/document/1697831), Proceedings of the IRE 37(1), 10-21, 1949
- M. Unser, [Sampling-50 Years After Shannon](https://bigwww.epfl.ch/publications/unser0001.html), Proceedings of the IEEE 88(4), 569-587, 2000
- A. Odena, V. Dumoulin, C. Olah, [Deconvolution and Checkerboard Artifacts](https://distill.pub/2016/deconv-checkerboard/), Distill, 2016
- A. Azulay, Y. Weiss, [Why do deep convolutional networks generalize so poorly to small image transformations?](https://arxiv.org/abs/1805.12177), arXiv:1805.12177, 2018
- R. Zhang, [Making Convolutional Networks Shift-Invariant Again](https://arxiv.org/abs/1904.11486), arXiv:1904.11486, 2019
- G. Parmar, R. Zhang, J.-Y. Zhu, [On Aliased Resizing and Surprising Subtleties in GAN Evaluation](https://arxiv.org/abs/2104.11222), arXiv:2104.11222, 2021
