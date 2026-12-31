---
layout: post
title: "[영상처리] 푸리에 급수"
date: 2023-01-12 12:42:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Frequency Analysis
  - Fourier Series
excerpt: "사진의 한 행을 cosine의 합으로 나타내는 푸리에 급수를 직교성부터 유도하고, 에지에서 생기는 overshoot의 크기와 계수의 감소 속도를 계산했다."
math: true
redirect_from:
  - /영상처리/2026/01/02/Fourier-Series/
---

## 소개

영상에서 한 행을 뽑으면 위치 $$x$$에 따라 밝기가 변하는 함수 $$f(x)$$가 된다. 푸리에 급수는 이 함수를 주기가 서로 다른 cosine과 sine의 합으로 나타내는 방법이다. 주파수 필터링, JPEG 압축, 리사이즈에서 생기는 aliasing, deblurring은 모두 이 표현에서 출발한다. 그래서 영상처리 기초를 주파수 분석부터 정리하고, 이 글에서는 가장 앞에 있는 1차원 푸리에 급수를 다룬다.

아래 그림은 눈밭의 나무 사진에서 줄기를 지나는 한 행을 512픽셀 길이로 뽑은 것이다. 이 행을 주파수가 낮은 cosine부터 4개, 16개, 64개까지 더하면 원래 밝기에 점점 가까워진다.

{% include plot.html src="fourier-series/row" w=736 h=430 mw=350 mh=860 alt="나무 줄기를 지나는 한 행의 밝기와, 그 밝기를 cosine 4개, 16개, 64개의 합으로 나타낸 그래프" text="나무 사진의 한 행과 푸리에 급수의 부분합. 회색은 원래 밝기, 파란색은 부분합이다." %}

식을 유도하고 숫자로 확인한 내용은 다음과 같다.

1. 푸리에 계수는 제곱 오차를 가장 작게 만드는 계수이다. 항을 더 추가해도 이미 구한 계수는 바뀌지 않는다.
2. 에지가 있는 신호의 계수는 $$1/n$$에 비례해 감소하고, 값은 이어지지만 기울기가 끊어진 신호의 계수는 $$1/n^2$$에 비례해 감소한다.
3. 항을 유한하게 더하면 에지 양쪽에서 밝기 차이의 8.95%만큼 값이 벗어난다. 항을 늘려도 이 비율은 줄지 않는다. 같은 원리로 bicubic 보간은 에지에서 7.4%(Pillow) 또는 11.1%(OpenCV, PyTorch)만큼 벗어난다.
4. 에지로 이루어진 신호에서는 사용하는 주파수 범위를 두 배로 늘릴 때마다 PSNR이 3.01 dB 오른다. 실제 사진에서는 평균 3.4 dB(고양이)와 2.1 dB(나무)였다.

## 공간 주파수

밝기가 cosine으로 변하는 신호는 세 값으로 정해진다.

$$f(x) = A\cos(2\pi u x + \phi)$$

$$A$$는 진폭, $$\phi$$는 위상, $$u$$는 공간 주파수이다. 공간 주파수의 단위는 cycles/pixel이고, 한 번 반복되는 데 걸리는 길이인 주기는 $$1/u$$픽셀이다. 폭이 $$T$$픽셀인 행에서 정확히 $$n$$번 반복되는 cosine의 주파수는 $$u=n/T$$이다. $$T=512$$이면 $$n=4$$의 주기는 128픽셀이고 주파수는 0.0078 cycles/pixel이다. $$n=64$$의 주기는 8픽셀이고 주파수는 0.125 cycles/pixel이다.

{% include plot.html src="fourier-series/waves" w=736 h=300 mw=350 mh=660 alt="512픽셀 안에서 4번, 16번, 64번 반복되는 줄무늬 영상과 그 밝기 그래프" text="512픽셀 안에서 4번, 16번, 64번 반복되는 cosine을 영상과 그래프로 나타낸 것" %}

밝기가 천천히 변하는 눈밭과 하늘은 낮은 주파수로 나타낼 수 있고, 줄기의 경계나 잔가지를 나타내려면 높은 주파수가 필요하다.

cosine과 sine을 따로 다루면 식이 길어지므로 복소 지수를 사용한다. Euler 공식 $$e^{i\theta}=\cos\theta+i\sin\theta$$에서 다음 관계가 나온다.

$$\cos\theta=\frac{e^{i\theta}+e^{-i\theta}}{2},\qquad \sin\theta=\frac{e^{i\theta}-e^{-i\theta}}{2i}$$

실수 cosine 하나는 주파수가 $$+u$$인 복소 지수와 $$-u$$인 복소 지수의 합이다. 영상의 스펙트럼이 원점에 대해 대칭으로 나오는 이유가 여기에 있다. 주기가 $$T$$인 함수를 나타내는 기본 함수는 다음과 같다.

$$\varphi_n(x)=e^{i2\pi nx/T},\qquad n=0,\pm1,\pm2,\dots$$

사진의 한 행은 길이가 유한하고 반복되지 않는다. 푸리에 급수에서는 이 행이 좌우로 계속 반복된다고 놓는다. 이 가정이 결과에 주는 영향은 뒤에서 사진으로 확인한다.

## 직교성

한 주기에서 두 함수의 내적을 다음과 같이 정의한다. $$g^*$$는 $$g$$의 켤레 복소수이다.

$$\langle f,g\rangle=\frac1T\int_0^T f(x)\,g^*(x)\,dx$$

기본 함수 두 개의 내적은 지수끼리 합쳐져 하나의 복소 지수를 적분하는 식이 된다.

$$\langle\varphi_n,\varphi_m\rangle=\frac1T\int_0^T e^{i2\pi(n-m)x/T}\,dx$$

$$n=m$$이면 적분하는 함수가 1이므로 값은 1이다. $$n\ne m$$이면 그대로 적분한다.

$$\begin{aligned}\langle\varphi_n,\varphi_m\rangle&=\frac1T\left[\frac{T}{i2\pi(n-m)}e^{i2\pi(n-m)x/T}\right]_0^T\\[6pt]&=\frac{e^{i2\pi(n-m)}-1}{i2\pi(n-m)}=0\end{aligned}$$

$$n-m$$이 정수여서 $$e^{i2\pi(n-m)}=1$$이기 때문이다. 두 경우를 합치면 $$\langle\varphi_n,\varphi_m\rangle=\delta_{nm}$$이다. 주파수가 다른 기본 함수는 서로 직교하고, 각각의 크기는 1이다.

이 성질은 주파수가 $$1/T$$의 정수배일 때만 성립한다. $$n=3$$과 $$m=3.5$$에 해당하는 두 함수의 내적은 0이 아니고 크기가 $$2/\pi\approx0.64$$이다. 신호의 주파수가 $$1/T$$의 정수배가 아닐 때 스펙트럼이 여러 주파수로 퍼지는 현상(spectral leakage)이 여기서 나온다.

## 계수 유도

### 투영

$$f$$를 기본 함수의 합으로 나타낼 수 있다고 놓는다.

$$f(x)=\sum_{n=-\infty}^{\infty}c_n\,e^{i2\pi nx/T}$$

양변과 $$\varphi_m$$의 내적을 구하면 오른쪽에서 $$n=m$$인 항만 남는다.

$$\langle f,\varphi_m\rangle=\sum_n c_n\langle\varphi_n,\varphi_m\rangle=\sum_n c_n\,\delta_{nm}=c_m$$

따라서 계수는 신호와 기본 함수의 내적이다.

$$c_n=\frac1T\int_0^T f(x)\,e^{-i2\pi nx/T}\,dx$$

$$n=0$$이면 지수가 1이므로 $$c_0$$는 평균 밝기이다.

### 최소제곱

위 유도는 $$f$$를 무한한 합으로 나타낼 수 있다는 가정에서 시작했다. 유한한 항으로 $$f$$를 근사하는 문제로 바꾸면 이 가정이 필요 없다. $$2N+1$$개의 항에 임의의 계수 $$a_n$$을 붙이고 제곱 오차의 평균을 $$E$$라고 한다.

$$E(a)=\frac1T\int_0^T\Big\vert f(x)-\sum_{\vert n\vert\le N}a_n\varphi_n(x)\Big\vert^2dx$$

제곱을 전개한다. $$f$$와 $$\varphi_n$$의 내적은 $$c_n$$이고, $$\varphi$$끼리의 내적은 직교성 때문에 $$n=m$$일 때만 남는다. 아래 두 식에서 $$\sum_n$$은 $$\vert n\vert\le N$$인 항의 합이다.

$$E(a)=\lVert f\rVert^2-\sum_n\left(a_n^*c_n+a_nc_n^*\right)+\sum_n\vert a_n\vert^2$$

$$\vert a_n-c_n\vert^2=\vert a_n\vert^2-a_n^*c_n-a_nc_n^*+\vert c_n\vert^2$$이므로 완전제곱으로 묶을 수 있다.

$$E(a)=\lVert f\rVert^2-\sum_n\vert c_n\vert^2+\sum_n\vert a_n-c_n\vert^2$$

$$a$$가 들어 있는 항은 마지막 합뿐이고 0보다 작아질 수 없다. 그래서 $$a_n=c_n$$일 때 오차가 가장 작다. 무작위 신호와 무작위 계수를 넣어 양변의 값이 일치하는 것을 확인했다.

이 식에서 두 가지를 더 알 수 있다. 첫째, 항마다 따로 최소화되므로 $$c_n$$은 $$N$$과 관계가 없다. $$N$$을 늘려도 이미 구한 계수는 그대로 쓴다. 다항식으로 근사할 때는 $$1,x,x^2,\dots$$이 서로 직교하지 않아 차수를 올릴 때마다 모든 계수를 다시 구해야 한다. 둘째, 가장 작은 오차는 $$\lVert f\rVert^2-\sum\vert c_n\vert^2$$이다. 이 값은 뒤에서 PSNR을 계산할 때 사용한다.

### 진폭과 위상

밝기는 실수이므로 $$c_{-n}=c_n^*$$이다. $$+n$$과 $$-n$$ 항을 묶으면 실수 cosine 하나가 된다.

$$\begin{aligned}&c_ne^{i2\pi nx/T}+c_n^*e^{-i2\pi nx/T}\\[4pt]&=2\,\mathrm{Re}\left(c_ne^{i2\pi nx/T}\right)\\[4pt]&=2\vert c_n\vert\cos\left(\frac{2\pi nx}{T}+\arg c_n\right)\end{aligned}$$

따라서 신호 전체는 평균 밝기와 cosine의 합이다.

$$f(x)=c_0+\sum_{n=1}^{\infty}2\vert c_n\vert\cos\left(\frac{2\pi nx}{T}+\arg c_n\right)$$

$$n$$번째 cosine의 진폭은 $$2\vert c_n\vert$$이고 위상은 $$\arg c_n$$이다.

신호를 오른쪽으로 $$d$$픽셀 옮긴 $$f(x-d)$$의 계수는 $$y=x-d$$로 바꾸어 적분하면 구해진다. $$f$$가 주기 함수이므로 적분 구간이 옮겨져도 값은 같다.

$$\begin{aligned}&\frac1T\int_0^T f(x-d)\,e^{-i2\pi nx/T}dx\\[4pt]&=\frac1T\int_0^T f(y)\,e^{-i2\pi n(y+d)/T}dy\\[4pt]&=c_n\,e^{-i2\pi nd/T}\end{aligned}$$

진폭은 그대로이고 위상만 $$n$$에 비례해 바뀐다. 물체가 어디에 있는지에 대한 정보는 진폭이 아니라 위상에 들어 있다.

## 에지의 푸리에 계수

에지가 있는 가장 단순한 신호로 사각 펄스를 사용한다. 배경 밝기는 $$B$$이고, 폭이 $$w$$인 구간만 $$J$$만큼 밝다. 펄스의 중심을 원점에 놓으면 다음과 같이 적분된다.

$$\begin{aligned}c_n&=\frac1T\int_{-w/2}^{w/2}J\,e^{-i2\pi nx/T}dx\\[4pt]&=\frac JT\cdot\frac{e^{-i\pi nw/T}-e^{i\pi nw/T}}{-i2\pi n/T}\\[4pt]&=\frac{J\sin(\pi nw/T)}{\pi n},\qquad n\ne0\end{aligned}$$

배경 $$B$$는 $$n\ne0$$인 기본 함수와 직교하므로 $$c_0=B+Jw/T$$에만 들어간다.

설명을 위해 $$B=50$$, $$J=150$$, $$T=512$$, $$w=256$$으로 정한다. 배경 밝기가 50이고 펄스의 밝기가 200인 신호이다. $$c_0=125$$이고, $$w/T=1/2$$이라서 짝수 $$n$$의 계수는 0이다. 홀수 $$n$$의 진폭 $$2\vert c_n\vert$$는 $$300/(\pi n)$$이므로 $$n=1$$에서 95.5, $$n=3$$에서 31.8, $$n=5$$에서 19.1, $$n=31$$에서 3.1이다.

{% include plot.html src="fourier-series/partial-sums" w=736 h=430 mw=350 mh=640 alt="사각 펄스를 N이 1, 3, 9, 31인 부분합으로 나타낸 그래프와 각 항의 진폭" text="사각 펄스(회색)와 부분합(파란색). 아래는 각 항의 진폭이고 점선은 \(2J/(\pi n)\)이다." %}

부분합은 에지 바로 옆에서 원래 밝기인 200과 50을 벗어난다. $$N$$을 늘리면 벗어나는 구간은 에지 쪽으로 좁아지지만 높이는 거의 그대로이다. 이 높이를 구하려면 부분합을 다른 형태로 써야 한다.

## 부분합과 Dirichlet kernel

$$N$$까지의 부분합 $$S_N$$에 계수의 정의를 넣고 합과 적분의 순서를 바꾼다. 합이 유한하므로 순서를 바꿀 수 있다.

$$\begin{aligned}S_N(x)&=\sum_{\vert n\vert\le N}c_n\,e^{i2\pi nx/T}\\[4pt]&=\frac1T\int_0^Tf(y)\sum_{\vert n\vert\le N}e^{i2\pi n(x-y)/T}dy\\[4pt]&=\frac1T\int_0^Tf(y)\,D_N(x-y)\,dy\end{aligned}$$

$$D_N(x)=\sum_{n=-N}^{N}e^{i2\pi nx/T}$$

높은 주파수를 버리는 계산은 원래 신호를 $$D_N$$과 합성곱하는 계산과 같다. $$D_N$$을 Dirichlet kernel이라고 한다. $$r=e^{i2\pi x/T}$$로 놓으면 등비수열의 합이므로 닫힌 식으로 정리된다.

$$\begin{aligned}D_N&=r^{-N}\,\frac{r^{2N+1}-1}{r-1}\\[4pt]&=\frac{r^{N+1/2}-r^{-(N+1/2)}}{r^{1/2}-r^{-1/2}}\\[4pt]&=\frac{\sin\left((2N+1)\pi x/T\right)}{\sin(\pi x/T)}\end{aligned}$$

두 번째 등호는 분자와 분모에 $$r^{-1/2}$$를 곱한 것이고, 세 번째 등호는 분자와 분모를 각각 $$2i$$로 나누어 sine으로 바꾼 것이다.

중심의 값은 $$D_N(0)=2N+1$$이다. 한 주기의 평균은 $$n=0$$ 항만 남아 1이다. 처음으로 0이 되는 위치는 $$x=T/(2N+1)$$이고, 그다음 구간에서는 음수가 된다. 중심 근처에서 $$D_N$$은 $$\sin t/t$$ 모양이고 최솟값이 $$-0.217$$이므로, 첫 번째 음수 구간의 깊이는 중심 값의 21.7%이다.

## Gibbs 현상

앞의 사각 펄스에서 부분합이 200을 얼마나 넘는지 계산한다. 왼쪽 에지에서 잰 거리를 $$t$$라고 하면 부분합은 홀수 항의 sine만 남는다. $$N=2K-1$$이면 항은 $$K$$개이다. $$\theta=2\pi t/T$$로 쓴다.

$$S_N(t)=B+\frac J2+\frac{2J}{\pi}\sum_{k=0}^{K-1}\frac{\sin(2k+1)\theta}{2k+1}$$

미분하면 분모의 $$2k+1$$이 없어지고 cosine의 합이 된다.

$$\begin{aligned}S_N'(t)&=\frac{4J}{T}\sum_{k=0}^{K-1}\cos(2k+1)\theta\\[4pt]&=\frac{2J}{T}\cdot\frac{\sin2K\theta}{\sin\theta}\end{aligned}$$

두 번째 등호는 다음 항등식을 $$k=0$$부터 $$K-1$$까지 더해 얻는다. 이웃한 항끼리 지워지고 $$\sin2K\theta$$만 남는다.

$$2\sin\theta\cos(2k+1)\theta=\sin(2k+2)\theta-\sin2k\theta$$

$$t>0$$에서 도함수가 처음 0이 되는 위치가 첫 번째 최댓값이다. $$2K\theta=4\pi Kt/T=\pi$$에서 다음 값이 나온다.

$$t_{\max}=\frac{T}{4K}=\frac{T}{2(N+1)}$$

이 위치를 $$S_N$$에 넣고 $$u_k=(2k+1)\pi/(2K)$$로 놓는다. $$2k+1=2Ku_k/\pi$$이므로 합은 다음과 같이 바뀐다.

$$S_N(t_{\max})=B+\frac J2+\frac J\pi\sum_{k=0}^{K-1}\frac{\sin u_k}{u_k}\cdot\frac\pi K$$

$$u_k$$는 $$[0,\pi]$$를 $$K$$등분한 구간의 중점이고 $$\pi/K$$는 구간의 폭이다. $$K$$가 커지면 이 합은 적분이 된다.

$$\begin{aligned}S_N(t_{\max})&\to B+\frac J2+\frac J\pi\int_0^\pi\frac{\sin u}{u}\,du\\[4pt]&=B+\frac J2+\frac{1.85194}{\pi}J\\[4pt]&=B+1.08949\,J\end{aligned}$$

펄스의 밝기는 $$B+J$$이므로 부분합은 에지 높이의 8.95%만큼 더 올라간다. 에지 반대쪽에서는 대칭으로 같은 크기만큼 내려간다. $$J=150$$이면 13.4만큼 벗어나 200이 213.4가 되고 50이 36.6이 된다. 이 현상을 Gibbs 현상이라고 한다. 1848년에 Wilbraham이 먼저 계산했고, 1898년과 1899년 Nature에 실린 Gibbs의 글로 알려졌다.

$$N$$이 유한할 때의 비율은 $$N=1$$에서 13.66%, $$N=3$$에서 10.02%, $$N=15$$에서 9.01%, $$N=63$$에서 8.95%이다. $$N$$이 커질수록 작아지지만 0이 아니라 8.95%로 수렴한다.

{% include plot.html src="fourier-series/gibbs" w=736 h=370 mw=350 mh=380 alt="에지 근처에서 N이 15, 31, 63인 부분합. 최댓값은 모두 213.4 근처이고 위치만 에지에 가까워진다" text="에지 근처의 부분합. N을 늘리면 최댓값의 위치는 에지에 가까워지지만 높이는 변하지 않는다." %}

최댓값의 위치는 cutoff 주파수 $$u_c=N/T$$로 쓰면 $$t_{\max}\approx1/(2u_c)$$이고, 뒤로 이어지는 진동의 주기는 $$1/u_c$$이다. cutoff가 0.25 cycles/pixel이면 에지에서 2픽셀 떨어진 곳이 가장 밝고, 4픽셀 간격으로 밝고 어두운 줄이 반복된다. 주파수를 한 값에서 잘라 낸 영상에서 보이는 ringing이 이것이다. ringing의 간격을 재면 어떤 주파수에서 잘렸는지 거꾸로 계산할 수 있다.

높이는 줄지 않지만 벗어나는 구간의 폭이 $$1/N$$에 비례해 줄어들기 때문에 MSE는 0으로 수렴한다. MSE가 작다는 것과 모든 위치에서 오차가 작다는 것은 다른 조건이다.

### Fejér 평균

$$S_N$$ 하나를 쓰는 대신 $$S_0,S_1,\dots,S_N$$을 평균하면 overshoot가 없어진다. $$c_n$$은 $$m\ge\vert n\vert$$인 $$S_m$$에만 들어 있으므로 $$N+1$$개 중에서 $$N+1-\vert n\vert$$개에 나온다.

$$\begin{aligned}\sigma_N(x)&=\frac1{N+1}\sum_{m=0}^{N}S_m(x)\\[4pt]&=\sum_{\vert n\vert\le N}\left(1-\frac{\vert n\vert}{N+1}\right)c_n\,e^{i2\pi nx/T}\end{aligned}$$

주파수를 $$N$$에서 한 번에 자르지 않고 가중치를 1에서 0까지 직선으로 줄이는 것과 같다. 대응하는 kernel은 Dirichlet kernel의 평균이다. $$\psi=\pi x/T$$로 놓고 다음 항등식을 $$m=0$$부터 $$N$$까지 더한다.

$$\begin{aligned}&2\sin\psi\sin(2m+1)\psi\\&=\cos2m\psi-\cos(2m+2)\psi\end{aligned}$$

이웃한 항이 지워져 닫힌 식이 나온다.

$$\begin{aligned}F_N(x)&=\frac{1}{N+1}\sum_{m=0}^{N}\frac{\sin(2m+1)\psi}{\sin\psi}\\[4pt]&=\frac{1}{N+1}\cdot\frac{1-\cos2(N+1)\psi}{2\sin^2\psi}\\[4pt]&=\frac1{N+1}\left(\frac{\sin(N+1)\psi}{\sin\psi}\right)^2\end{aligned}$$

제곱이므로 $$F_N\ge0$$이고 한 주기의 평균은 1이다. 그러면 $$\sigma_N(x)$$는 $$f$$의 값을 음수가 아닌 가중치로 평균한 것이어서 $$f$$의 최댓값을 넘거나 최솟값보다 작아질 수 없다.

대신 에지가 넓어진다. 에지의 10%에서 90%까지 올라가는 폭을 $$N=63$$에서 계산하면 부분합은 3.57픽셀, Fejér 평균은 8.56픽셀로 2.4배이다.

### Kernel의 부호와 overshoot

이 관계는 푸리에 급수가 아닌 필터에서도 성립한다. 전체 합이 1인 kernel $$h$$로 0에서 1로 바뀌는 에지를 필터링하면 결과는 kernel을 왼쪽부터 적분한 값이다.

$$s(x)=\int_{-\infty}^{x}h(y)\,dy,\qquad s'(x)=h(x)$$

$$h\ge0$$이면 $$s$$는 줄어드는 구간 없이 0에서 1까지 올라가므로 overshoot와 ringing이 생기지 않는다. $$h$$가 음수인 구간에서는 $$s$$가 감소한다. 좌우 대칭인 kernel에서 가장 바깥 구간이 음수이면 $$s$$는 0보다 작은 값으로 시작하고, 대칭에 의해 반대쪽에서는 1을 넘는다.

{% include plot.html src="fourier-series/kernels" w=736 h=430 mw=350 mh=400 alt="Dirichlet kernel과 Fejér kernel, 그리고 각각을 왼쪽부터 적분한 그래프" text="N = 8인 두 kernel(위)과 에지를 필터링한 결과(아래). 주황색은 kernel이 음수인 곳과, 결과가 0과 1을 벗어난 곳이다." %}

리사이즈에 쓰는 bicubic 보간에 적용한다. Keys의 bicubic kernel은 $$1<\vert x\vert<2$$에서 다음과 같고, $$a$$가 음수라서 이 구간의 값이 음수이다.

$$k(x)=a\left(\vert x\vert^3-5\vert x\vert^2+8\vert x\vert-4\right)$$

에지를 지난 첫 번째 밝은 픽셀과 그다음 픽셀 사이에서, 첫 번째 밝은 픽셀로부터 $$t$$만큼 떨어진 위치($$0\le t<1$$)의 값을 구한다. bicubic은 가까운 픽셀 4개를 쓰고 그중 어두운 픽셀은 거리가 $$1+t$$인 하나이다. $$\vert x\vert=1+t$$를 넣어 전개하면 가중치가 간단해진다.

$$\begin{aligned}&k(1+t)\\&=a\left[(1+t)^3-5(1+t)^2+8(1+t)-4\right]\\&=a\left(t^3-2t^2+t\right)\\&=a\,t(1-t)^2\end{aligned}$$

가중치의 합은 1이므로 밝은 픽셀 3개의 가중치 합은 $$1-k(1+t)=1+\vert a\vert\,t(1-t)^2$$이다. $$t(1-t)^2$$의 도함수 $$(1-t)(1-3t)$$는 $$t=1/3$$에서 0이 되고, 이때 값은 $$4/27$$이다.

$$\text{overshoot}_{\max}=\frac{4}{27}\vert a\vert$$

$$a=-0.5$$이면 7.41%, $$a=-0.75$$이면 11.11%이다. $$t=1/3$$은 3배로 확대할 때 실제로 계산되는 위치이다. 0에서 1로 바뀌는 에지를 각 라이브러리로 확대해 최댓값을 측정한 결과는 다음과 같다. $$a$$의 값은 각 라이브러리의 소스 코드에서 확인했다.

| 함수 | a | 계산한 최댓값 | 3배 확대 | 4배 확대 |
| --- | --- | --- | --- | --- |
| Pillow bicubic | -0.5 | 7.41% | 7.41% | 7.32% |
| PyTorch bicubic (antialias) | -0.5 | 7.41% | 7.41% | 7.32% |
| PyTorch bicubic (기본값) | -0.75 | 11.11% | 11.11% | 10.99% |
| OpenCV bicubic | -0.75 | 11.11% | 11.11% | 10.99% |
| Pillow Lanczos | | | 11.53% | 11.75% |
| OpenCV Lanczos | | | 12.43% | 12.64% |
| bilinear (세 가지 모두) | | 0% | 0% | 0% |

PyTorch는 `F.interpolate`이고, antialias는 `antialias=True`를 준 경우이다. bilinear는 kernel이 음수가 되지 않으므로 overshoot가 없다. 이름이 같은 bicubic이어도 $$a$$가 다르면 에지 주변의 값이 달라진다.

## 계수의 감소 속도

에지가 있을 때 계수가 $$1/n$$로 감소하는 것은 사각 펄스만의 성질이 아니다. $$f$$가 $$x_1,\dots,x_M$$에서 $$J_1,\dots,J_M$$만큼 끊어지고 그 사이에서는 매끄럽다고 놓는다. $$J_j$$는 오른쪽 값에서 왼쪽 값을 뺀 것이다. $$\omega=2\pi n/T$$로 쓰고 끊어진 점 사이의 구간마다 부분적분한다.

$$\begin{aligned}\int_{x_j}^{x_{j+1}}f\,e^{-i\omega x}dx&=\left[\frac{f(x)\,e^{-i\omega x}}{-i\omega}\right]_{x_j}^{x_{j+1}}\\[4pt]&\quad+\frac{1}{i\omega}\int_{x_j}^{x_{j+1}}f'\,e^{-i\omega x}dx\end{aligned}$$

모든 구간을 더하면 각 $$x_j$$에서 왼쪽 구간의 끝값과 오른쪽 구간의 시작값이 만나 $$J_j$$만 남는다.

$$c_n=\frac{1}{i2\pi n}\sum_{j=1}^{M}J_j\,e^{-i2\pi nx_j/T}+\frac{T}{i2\pi n}\,c_n[f']$$

$$c_n[f']$$는 끊어진 점을 빼고 미분한 함수의 푸리에 계수이다. 첫 번째 항은 $$1/n$$로 감소한다. 두 번째 항은 $$c_n[f']$$가 $$n$$이 커질수록 0에 가까워지므로 $$1/n$$보다 빨리 감소한다. 세 곳에서 끊어지고 구간마다 기울기가 다른 함수로 양변을 수치 적분해 값이 일치하는 것을 확인했다.

$$f$$에 끊어진 곳이 없으면 첫 번째 항이 없어진다. 그때는 같은 식을 $$f'$$에 한 번 더 적용한다. $$f'$$가 $$J'_j$$만큼 끊어지면 다음과 같다.

$$c_n\approx\frac{T}{(i2\pi n)^2}\sum_jJ'_j\,e^{-i2\pi nx_j/T}$$

같은 과정을 반복하면, $$p$$번 미분했을 때 처음으로 끊어지는 함수의 계수는 $$1/n^{p+1}$$에 비례해 감소한다.

{% include plot.html src="fourier-series/decay" w=736 h=420 mw=350 mh=720 alt="사각파, 삼각파, 포물선을 이어 붙인 파형과 각각의 푸리에 계수. 계수는 n의 1제곱, 2제곱, 3제곱에 반비례한다" text="값, 기울기, 2차 미분이 끊어진 세 신호와 그 계수의 크기" %}

실제 사진의 에지는 한 점에서 끊어지지 않고 몇 픽셀에 걸쳐 변한다. $$r$$픽셀에 걸쳐 직선으로 변하는 에지라면 $$f'$$는 높이가 $$J/r$$이고 폭이 $$r$$인 사각 펄스 두 개이고, 부호는 서로 반대이다. 앞에서 구한 사각 펄스의 적분을 넣고 정리하면 다음과 같다.

$$c_n=\frac{J\sin(\pi nw/T)}{\pi n}\cdot\frac{\sin(\pi nr/T)}{\pi nr/T}$$

앞부분은 끊어진 에지의 계수이고, 뒤에 곱해진 항이 에지 폭의 영향이다. 이 항은 $$u=n/T$$가 $$1/(\pi r)$$보다 충분히 작을 때 1에 가깝고, 그보다 크면 $$1/n$$로 감소해 전체가 $$1/n^2$$이 된다. $$r=3$$이면 바뀌는 지점은 약 0.11 cycles/pixel이다. 에지가 넓을수록 더 낮은 주파수부터 계수가 빨리 줄어들므로, 높은 주파수의 크기로 영상이 얼마나 흐린지 추정할 수 있다.

## Parseval 등식과 PSNR

최소제곱에서 구한 가장 작은 오차는 $$\lVert f\rVert^2-\sum_{\vert n\vert\le N}\vert c_n\vert^2$$였다. 제곱을 적분할 수 있는 함수에서는 $$N$$을 늘리면 이 오차가 0으로 수렴한다(증명은 생략한다). 그래서 다음 등식이 성립한다.

$$\frac1T\int_0^T\vert f(x)\vert^2dx=\sum_{n=-\infty}^{\infty}\vert c_n\vert^2$$

밝기에서 계산한 에너지와 계수에서 계산한 에너지가 같다는 뜻이다. $$N$$까지만 사용했을 때의 MSE는 사용하지 않은 계수의 에너지이다.

$$\mathrm{MSE}(N)=\sum_{\vert n\vert>N}\vert c_n\vert^2$$

에지가 있는 신호라면 앞 절의 첫 번째 항을 넣어 계산할 수 있다. $$\big\vert\sum_jJ_je^{-i2\pi nx_j/T}\big\vert^2$$을 여러 $$n$$에 대해 평균하면 서로 다른 에지의 곱은 부호가 바뀌면서 지워지고 $$\sum_jJ_j^2$$이 남는다. $$\sum_{n>N}1/n^2\approx1/N$$을 쓰면 다음 근사식이 된다.

$$\mathrm{MSE}(N)\approx2\sum_{n>N}\frac{\sum_jJ_j^2}{4\pi^2n^2}\approx\frac{\sum_jJ_j^2}{2\pi^2N}$$

사각 펄스는 에지가 두 개이므로 $$J^2/(\pi^2N)$$이다. MSE가 $$1/N$$에 비례하므로 $$N$$을 두 배로 늘리면 PSNR은 $$10\log_{10}2=3.01$$ dB 오른다.

| N | MSE | 근사식 | PSNR (dB) | 계수에 포함된 변동 |
| --- | --- | --- | --- | --- |
| 1 | 1065.5 | 2279.7 | 17.86 | 81.1% |
| 3 | 558.9 | 759.9 | 20.66 | 90.1% |
| 9 | 227.2 | 253.3 | 24.57 | 96.0% |
| 31 | 71.2 | 73.5 | 29.60 | 98.7% |
| 127 | 17.8 | 18.0 | 35.62 | 99.7% |

사진에도 같은 계산을 할 수 있다. 고양이 사진(460×460)과 나무 사진(512×512)을 회색조로 바꾸고 모든 행을 $$N$$까지의 부분합으로 나타낸 뒤 PSNR을 구했다.

{% include plot.html src="fourier-series/psnr" w=736 h=380 mw=350 mh=380 alt="N을 1에서 128까지 두 배씩 늘렸을 때 사각 펄스, 고양이 사진, 나무 사진의 PSNR" text="N에 따른 PSNR. 점선은 N이 두 배가 될 때 3.01 dB 오르는 기울기이다." %}

$$N=1$$에서 128까지 고양이 사진은 두 배마다 평균 3.4 dB, 나무 사진은 평균 2.1 dB 올랐다. 나무 사진의 증가가 느린 것은 잔가지 때문에 높은 주파수의 에너지가 많기 때문이다. $$\vert c_n\vert^2$$의 평균을 $$n$$에 대한 거듭제곱으로 맞추면 지수가 고양이 사진은 $$-2.1$$, 나무 사진은 $$-1.1$$이다. 에지만 있는 신호의 지수는 $$-2$$이다.

마지막 구간에서 증가가 빨라지는 것은 사진이 픽셀로 되어 있기 때문이다. 폭이 $$W$$픽셀이면 $$n$$은 $$W/2$$까지만 있으므로 남은 에너지는 $$1/N$$이 아니라 $$1/N-2/W$$에 비례한다. 고양이 사진에서 $$N$$을 64에서 128로 늘릴 때 이 식의 예상값은 5.1 dB이고 측정값은 5.8 dB이다.

## 사진에 적용한 결과

### 줄기를 지나는 한 행

첫 그림의 행에서 눈의 밝기는 중앙값이 193.3, 줄기는 69.2이고 줄기의 폭은 18픽셀이다. 이 행을 $$J=-124.1$$, $$w=18$$인 사각 펄스로 놓고 계산한 $$\vert c_n\vert$$와 사진에서 직접 구한 $$\vert c_n\vert$$를 비교했다.

| n | 사진 | 사각 펄스 |
| ---: | ---: | ---: |
| 1 | 3.76 | 4.35 |
| 5 | 4.08 | 4.14 |
| 10 | 3.76 | 3.53 |
| 15 | 2.85 | 2.62 |
| 20 | 1.57 | 1.59 |
| 28 | 0.17 | 0.07 |
| 33 | 0.57 | 0.58 |
| 40 | 1.04 | 0.95 |
| 50 | 0.75 | 0.54 |

밝기 차이와 폭이라는 두 숫자만으로 $$n=50$$까지의 계수가 대체로 맞는다. 사각 펄스의 계수는 $$n=T/w=28.4$$에서 처음 0이 되고, 사진에서도 $$n=50$$까지 중에서 $$n=29$$의 값이 0.11로 가장 작다. 반대로 스펙트럼에서 값이 0에 가까워지는 위치를 찾으면 물체의 폭을 $$T/n$$으로 구할 수 있다.

### 사진 전체

고양이 사진의 모든 행에 같은 계산을 적용했다. 가로 방향으로만 계산했기 때문에 흐려지는 방향도 가로뿐이다.

{% include plot.html src="fourier-series/photo" w=736 h=545 mw=350 mh=390 alt="고양이 사진의 모든 행을 부분합과 Fejér 평균으로 나타낸 결과" text="고양이 사진의 각 행을 N까지의 부분합과 Fejér 평균으로 나타낸 결과" %}

$$N=32$$의 부분합에서는 모니터 왼쪽 경계 옆에 세로 줄무늬가 보인다. 에지에서 생긴 ringing이다. Fejér 평균에는 줄무늬가 없지만 전체가 더 흐리다. 회색조에서 계산한 PSNR은 부분합이 30.39 dB, Fejér 평균이 26.68 dB이다. 부분합은 같은 주파수 범위에서 MSE를 가장 작게 하는 근사이므로 PSNR은 항상 더 높다. PSNR이 높다고 해서 줄무늬 같은 artifact가 적은 것은 아니다.

### 양 끝의 밝기 차이

푸리에 급수는 행이 반복된다고 놓기 때문에 왼쪽 끝과 오른쪽 끝의 밝기가 다르면 그 경계도 에지가 된다. 고양이 사진은 양 끝의 밝기 차이가 평균 49.7이다. $$N=32$$에서 양 끝 8픽셀의 MSE는 260.6이고 나머지 부분은 52.2이다.

행을 좌우로 뒤집어 이어 붙이면 이어지는 곳의 밝기가 같아져서 이 에지가 없어진다. 같은 개수의 계수를 사용했을 때 고양이 사진의 PSNR은 $$N=32$$에서 30.39 dB에서 30.98 dB로, $$N=128$$에서 40.49 dB에서 41.87 dB로 올랐다. 양 끝의 차이가 평균 11.9로 작은 나무 사진은 25.03 dB와 25.02 dB로 차이가 없었다. 뒤집어 이어 붙인 신호는 좌우 대칭이라 cosine 항만 남는다. JPEG에서 사용하는 DCT가 이 방법이다.

## 구현

계수와 부분합을 정의 그대로 NumPy로 계산한다. 픽셀 값만 있으므로 적분은 평균으로 바꾼다.

```python
import numpy as np

def fourier_coef(f, N):
    """길이가 T인 신호의 계수 c_n, n = -N..N"""
    T = len(f)
    n = np.arange(-N, N + 1)
    basis = np.exp(-2j * np.pi * np.outer(n, np.arange(T)) / T)
    return n, basis @ f / T

def partial_sum(n, c, x, T, fejer=False):
    """x 위치에서 부분합 또는 Fejér 평균을 계산한다"""
    weight = 1 - np.abs(n) / (n.max() + 1) if fejer else 1.0
    basis = np.exp(2j * np.pi * np.outer(x, n) / T)
    return (basis @ (weight * c)).real

T = 512
f = np.where((np.arange(T) >= 128) & (np.arange(T) < 384), 200.0, 50.0)
fine = np.arange(0, T, 0.05)

for N in (7, 31, 127):
    n, c = fourier_coef(f, N)
    s = partial_sum(n, c, np.arange(T), T)
    psnr = 10 * np.log10(255 ** 2 / np.mean((f - s) ** 2))
    peak = partial_sum(n, c, fine, T).max()
    peak_fejer = partial_sum(n, c, fine, T, fejer=True).max()
    print(f"N={N:3d} PSNR {psnr:.2f} max {peak:.1f} Fejer {peak_fejer:.1f}")

n, c = fourier_coef(f, 127)
print(np.allclose(c, np.fft.fft(f)[n] / T))
```

```
N=  7 PSNR 23.61 max 213.8 Fejer 194.1
N= 31 PSNR 29.66 max 213.5 Fejer 198.5
N=127 PSNR 36.67 max 215.1 Fejer 199.6
True
```

`np.fft.fft`는 같은 합을 빠르게 계산하고, 길이로 나누지 않는 점만 다르다. 평균으로 계산한 계수는 적분으로 구한 계수와 완전히 같지는 않다. 사각 펄스에서는 분모의 $$\pi n$$이 $$T\sin(\pi n/T)$$로 바뀐다. $$n=31$$에서는 0.6% 크고 $$n=127$$에서는 10.9% 크다. 그래서 $$N=127$$의 PSNR과 최댓값이 앞에서 적분으로 구한 35.62 dB, 213.4와 조금 다르다. 이 차이는 신호를 픽셀 간격으로 표본화했기 때문에 생기며, 표본화와 aliasing을 정리할 때 다룬다.

## 모델을 만들 때 주의할 점

bicubic이나 Lanczos로 확대한 결과는 입력의 범위를 벗어난다. 입력이 $$[0,1]$$이어도 PyTorch의 기본 bicubic 출력은 $$-0.11$$에서 $$1.11$$까지 나올 수 있다. 초해상도 모델에서 bicubic으로 확대한 영상을 출력에 더하는 구조라면 이 값이 그대로 들어간다. loss를 계산하기 전에 clamp를 하는지, 평가할 때만 하는지를 정해 두어야 한다. 축소할 때도 마찬가지이다. 에지의 위치를 바꾸어 가며 1/4로 줄였을 때 Pillow의 `BICUBIC`은 최대 4.3%, OpenCV의 `INTER_CUBIC`은 9.4% 벗어났고 `INTER_AREA`는 벗어나지 않았다. 학습 데이터와 배포 환경에서 다른 라이브러리로 리사이즈하면 에지 주변의 입력이 달라진다.

주파수 영역에서 0과 1로 된 mask를 곱해 높은 주파수를 제거하면 $$S_N$$과 같은 계산이 되어 에지마다 ringing이 생긴다. 저주파와 고주파를 나누는 모듈이나 전처리에서는 가중치를 완만하게 줄이는 mask를 사용하면 ringing을 줄일 수 있다. Fejér 가중치는 ringing을 없애지만 에지가 2.4배 넓어진다.

L2 loss와 PSNR은 높은 주파수의 오차를 작게 반영한다. 앞의 사각 펄스에서 $$n>127$$인 계수를 모두 버려도 MSE에 남는 것은 전체 변동의 0.3%이고 PSNR은 35.6 dB이다. 복원 모델의 출력이 약간 흐려도 PSNR이 크게 떨어지지 않는 이유 중 하나이다.

좌표를 $$\cos(2\pi nx/T)$$와 $$\sin(2\pi nx/T)$$로 바꾸어 입력하는 Fourier feature도 같은 식으로 해석할 수 있다. 여기에 선형층 하나를 붙이고 L2 loss로 학습하면 최적해는 $$N$$까지의 부분합이다. $$N=31$$로 사각 펄스를 gradient descent로 학습한 결과 가중치는 푸리에 계수로 수렴했고 예측의 최댓값은 213.5였다. 이 loss의 Hessian은 직교성 때문에 대각행렬이고 $$n\ge1$$에서 값이 모두 같아서, 학습률 0.5에서 모든 주파수의 오차가 매 step 절반으로 줄었다. 좌표를 그대로 입력한 MLP는 낮은 주파수를 먼저 학습하는데(Tancik 외, 2020), 이 차이는 L2 loss가 아니라 모델의 구조에서 온다.

## 정리

푸리에 급수의 계수는 신호와 복소 지수의 내적이고, 제곱 오차를 가장 작게 하는 계수이다. 계수가 줄어드는 속도는 신호가 얼마나 매끄러운지로 정해진다. 에지가 있으면 $$1/n$$로 천천히 줄어들기 때문에 주파수를 어디에서 자르더라도 오차가 남는다. 그 오차는 에지 주변에 ringing으로 나타나고, 높이는 에지 높이의 8.95%이다.

ringing은 kernel에 음수인 구간이 있기 때문에 생기며 bicubic과 Lanczos 보간에서도 같은 방식으로 계산할 수 있다. 사진은 반복되는 신호가 아니므로 다음 글에서는 주기를 무한히 늘려 푸리에 변환을 유도한다.

## 참고 문헌

- H. Wilbraham, On a certain periodic function, The Cambridge and Dublin Mathematical Journal 3, 198-201, 1848
- J. W. Gibbs, Fourier's Series, Nature 59, [200](https://doi.org/10.1038/059200b0), 1898 및 [606](https://doi.org/10.1038/059606a0), 1899
- E. Hewitt, R. E. Hewitt, [The Gibbs-Wilbraham phenomenon: An episode in Fourier analysis](https://doi.org/10.1007/BF00330404), Archive for History of Exact Sciences 21, 129-160, 1979
- L. Fejér, [Untersuchungen über Fouriersche Reihen](https://eudml.org/doc/158116), Mathematische Annalen 58, 51-69, 1904
- R. G. Keys, [Cubic convolution interpolation for digital image processing](https://ieeexplore.ieee.org/document/1163711), IEEE Transactions on Acoustics, Speech, and Signal Processing 29(6), 1153-1160, 1981
- M. Tancik 외, [Fourier Features Let Networks Learn High Frequency Functions in Low Dimensional Domains](https://arxiv.org/abs/2006.10739), NeurIPS 2020
- bicubic 계수의 출처: Pillow [Resample.c](https://github.com/python-pillow/Pillow/blob/main/src/libImaging/Resample.c), OpenCV [resize.cpp](https://github.com/opencv/opencv/blob/4.x/modules/imgproc/src/resize.cpp), PyTorch [UpSample.h](https://github.com/pytorch/pytorch/blob/main/aten/src/ATen/native/UpSample.h)
