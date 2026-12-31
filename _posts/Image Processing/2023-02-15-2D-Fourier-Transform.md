---
layout: post
title: "[영상처리] 2차원 푸리에 변환"
date: 2023-02-15 22:36:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Frequency Analysis
  - Fourier Transform
excerpt: "사진의 2차원 스펙트럼을 읽는 방법을 회전, 투영, 경계의 식으로 정리했다. 진폭과 위상을 바꾼 결과를 식으로 설명하고, 문서 영상의 기울기를 스펙트럼으로 구했다."
math: true
redirect_from:
  - /영상처리/2026/01/14/2D-Fourier-Transform/
---

## 소개

[이산 푸리에 변환](/영상처리/2023/02/02/DFT/)과 [FFT 알고리즘](/영상처리/2023/02/12/FFT/)에서는 영상의 한 행만 변환했다. 영상에는 가로, 세로, 비스듬한 방향의 변화가 함께 있으므로 두 방향을 같이 변환해야 한다. 아래는 두 사진과 2차원 스펙트럼의 크기이다. 밝을수록 값이 크고 가운데가 주파수 0이다.

{% include plot.html src="fourier-2d/spectra" w=736 h=215 mw=350 mh=400 alt="고양이 사진과 나무 사진, 그리고 각각의 2차원 스펙트럼. 고양이의 스펙트럼에는 가로와 세로 방향의 밝은 선이 있고 나무의 스펙트럼에는 조금 기울어진 세로선이 있다" text="사진과 2차원 DFT의 로그 진폭. 가운데가 주파수 0이고 가장자리로 갈수록 주파수가 높다." %}

두 스펙트럼은 가운데가 밝고, 선이 몇 개 있다. 고양이의 스펙트럼에는 가로선과 세로선이 있고, 나무의 스펙트럼에는 조금 기울어진 선이 있다. 이 글에서는 이런 무늬가 어디에서 오는지 식으로 계산한다. 확인한 내용은 다음과 같다.

1. 영상을 회전하면 스펙트럼도 같은 각도로 회전한다. 디지털 영상을 45도 회전하면 표현할 수 있는 주파수의 17%가 Nyquist 주파수를 넘어 alias가 된다.
2. 고양이 스펙트럼의 세로선은 사진의 위와 아래를 이어 붙인 경계에서 생긴 것이다. 가로선은 커튼과 모니터의 세로 에지에서 온다. 경계의 영향만 분리하면 세로선만 없어진다.
3. 두 사진의 진폭과 위상을 바꾸어 넣으면 위상을 가져온 사진의 모양이 보인다. 그 사진과의 상관계수는 진폭만으로 계산할 수 있고, 계산한 값과 잰 값이 모두 0.755이다.
4. 나무 사진의 power spectrum은 주파수의 2.3제곱, 고양이 사진은 3.0제곱에 반비례한다. 표준편차가 25인 잡음을 더하면 0.1 cycles/pixel 부근부터 잡음이 신호보다 크다.
5. 글자 줄이 기울어진 문서 영상의 각도를 FFT 한 번으로 구했다. 30장에서 오차의 rms는 0.015도이다.

## 2차원 파동

$$x$$는 오른쪽, $$y$$는 아래쪽으로 증가하는 위치이고 $$u$$와 $$v$$는 각 방향의 주파수이다. 2차원 푸리에 변환은 영상을 $$e^{i2\pi(ux+vy)}$$의 합으로 나타낸다. 이 파동의 모양을 먼저 확인한다. $$(u,v)$$를 극좌표로 쓴다.

$$u=\rho\cos\varphi,\qquad v=\rho\sin\varphi$$

$$ux+vy=\rho\,(x\cos\varphi+y\sin\varphi)$$

괄호 안은 $$\varphi$$ 방향으로 잰 거리이다. 값은 $$\varphi$$ 방향으로만 변하고 그와 수직인 방향으로는 일정하다. 즉 방향이 $$\varphi$$이고 파장이 $$1/\rho$$인 줄무늬이다.

{% include plot.html src="fourier-2d/waves" w=736 h=225 mw=350 mh=410 alt="세로 줄무늬 A, 가로 줄무늬 B, 비스듬한 줄무늬 C와 주파수 평면에서의 위치" text="64×64 영상의 줄무늬와 주파수 평면의 위치. \(l\)은 가로, \(k\)는 세로로 반복되는 횟수이다. 실수인 줄무늬는 원점에 대칭인 두 점이 된다." %}

줄무늬 C는 가로로 8번, 세로로 6번 반복된다. 주파수는 $$u=8/64$$, $$v=6/64$$이고 $$\rho=10/64=0.156$$이다. 줄무늬 사이의 거리는 6.4픽셀이며 가로로 재면 8픽셀, 세로로 재면 10.7픽셀이다. 방향은 $$\varphi=36.9$$도이다. 스펙트럼의 한 점은 이런 줄무늬 하나의 세기이고, 원점에서의 거리는 줄무늬의 촘촘한 정도, 원점에서 본 방향은 밝기가 변하는 방향이다.

## 행과 열의 DFT

영상 $$f(x,y)$$의 변환은 다음과 같다.

$$F(u,v)=\iint f(x,y)\,e^{-i2\pi(ux+vy)}\,dx\,dy$$

$$H\times W$$ 영상 $$x[m,n]$$의 DFT는 $$u=l/W$$, $$v=k/H$$에서 계산한 합이다.

$$X[k,l]=\sum_{m=0}^{H-1}\sum_{n=0}^{W-1}x[m,n]\,e^{-i2\pi\left(\frac{km}H+\frac{ln}W\right)}$$

지수가 두 지수의 곱이므로 안쪽 합을 먼저 계산할 수 있다.

$$\begin{aligned}R[m,l]&=\sum_{n=0}^{W-1}x[m,n]\,e^{-i2\pi ln/W}\\[4pt]X[k,l]&=\sum_{m=0}^{H-1}R[m,l]\,e^{-i2\pi km/H}\end{aligned}$$

$$R$$은 행마다 계산한 DFT이다. 모든 행을 변환한 뒤 그 결과의 열을 변환하면 된다. 행렬로 쓰면 $$X=F_H\,x\,F_W$$이다. 2×2 영상으로 확인한다.

$$\begin{pmatrix}1&2\\3&4\end{pmatrix}\to\begin{pmatrix}3&-1\\7&-1\end{pmatrix}\to\begin{pmatrix}10&-2\\-4&0\end{pmatrix}$$

첫 화살표는 행의 DFT이고 둘째 화살표는 열의 DFT이다. 곱셈의 수는 FFT를 $$H$$개의 행과 $$W$$개의 열에 적용하므로 $$\frac{HW}2(\log_2H+\log_2W)$$이다.

1차원에서 구한 성질은 그대로 성립한다. 역변환에는 $$1/(HW)$$를 곱하고, 에너지 등식은 $$\sum\vert X\vert^2=HW\sum\vert x\vert^2$$이다. 위의 예에서는 $$100+4+16=120$$과 $$4\times30=120$$이 같다. 픽셀이 실수이면 $$X[H-k,W-l]=X[k,l]^*$$이다. 스펙트럼은 원점에 대칭이고, `rfft2`는 $$H\times(W/2+1)$$개만 계산한다.

DFT의 결과는 주파수 0이 왼쪽 위 모서리에 있다. 가운데로 옮기는 `fftshift`는 변환하기 전에 픽셀에 $$(-1)^{m+n}$$을 곱하는 것과 같다. $$(-1)^{m+n}=e^{i\pi(m+n)}$$이 주파수를 각 방향으로 1/2만큼 옮기기 때문이다.

## 회전과 배율

영상의 좌표를 행렬 $$A$$로 바꾼 $$g(\mathbf r)=f(A\mathbf r)$$의 변환을 구한다. $$\mathbf r=(x,y)$$, $$\mathbf w=(u,v)$$이고 $$\mathbf s=A\mathbf r$$로 치환한다.

$$\begin{aligned}G(\mathbf w)&=\int f(A\mathbf r)\,e^{-i2\pi\mathbf w\cdot\mathbf r}\,d\mathbf r\\[4pt]&=\frac1{\vert\det A\vert}\int f(\mathbf s)\,e^{-i2\pi\mathbf w\cdot A^{-1}\mathbf s}\,d\mathbf s\\[4pt]&=\frac1{\vert\det A\vert}F(A^{-T}\mathbf w)\end{aligned}$$

마지막 줄은 $$\mathbf w\cdot A^{-1}\mathbf s=(A^{-T}\mathbf w)\cdot\mathbf s$$를 이용했다. 영상이 $$A$$로 바뀌면 스펙트럼은 $$A^{-T}$$로 바뀐다.

- 회전: 회전 행렬은 $$A^{-T}=A$$이므로 스펙트럼도 같은 각도로 회전한다.
- 배율: 가로를 $$a$$배로 좁히면 스펙트럼은 가로로 $$a$$배 넓어진다.
- 기울임: 가로로 기울이면 스펙트럼은 세로 방향으로 기울어진다.

회전에는 주의할 점이 있다. 픽셀로 표현할 수 있는 주파수는 $$\vert u\vert\le0.5$$, $$\vert v\vert\le0.5$$인 정사각형이고 모서리의 주파수는 $$\rho=0.707$$이다. 정사각형을 회전하면 모서리가 원래 정사각형 밖으로 나간다. 45도에서 겹치는 부분은 정팔각형이고 넓이는 다음과 같다.

$$2(\sqrt2-1)=0.828$$

나머지 17.2%의 주파수는 회전한 뒤 Nyquist 주파수를 넘는다. 예를 들어 $$(0.4,0.4)$$인 줄무늬는 $$\rho=0.566$$이어서 45도 회전하면 $$(0.566,0)$$이 되어야 하는데, 픽셀로는 [표본화와 Aliasing](/영상처리/2023/01/26/Sampling-and-Aliasing/)에서 구한 대로 $$0.566-1=-0.434$$로 나타난다. OpenCV의 `INTER_LANCZOS4`로 회전한 결과에서도 봉우리가 0.4375에 있었다. 어느 각도에서도 안전한 주파수는 반지름이 0.5인 원 안이고 넓이는 $$\pi/4=78.5\%$$이다. 고양이와 나무 사진에서 45도 회전할 때 alias가 되는 에너지는 각각 0.006%와 0.2%로 작다. 촘촘한 무늬나 작은 글자가 많은 영상에서는 이보다 클 수 있다.

## 투영과 단면

$$v=0$$에서 변환을 계산하면 세로 방향의 적분이 먼저 된다.

$$F(u,0)=\int\left(\int f(x,y)\,dy\right)e^{-i2\pi ux}\,dx$$

영상을 세로로 모두 더한 1차원 신호의 변환이 2차원 변환의 가로축이다. DFT에서도 $$X[0,l]$$은 열마다 더한 값의 DFT이다. 회전 성질을 쓰면 다른 방향에서도 성립한다. $$\varphi$$ 방향으로 $$t$$만큼 떨어진 직선을 따라 더한 값을 $$p_\varphi(t)$$라고 하면 다음과 같다.

$$\int p_\varphi(t)\,e^{-i2\pi\rho t}\,dt=F(\rho\cos\varphi,\rho\sin\varphi)$$

투영의 변환은 스펙트럼에서 원점을 지나는 직선 위의 값이다. CT가 여러 방향의 투영으로 단면 영상을 만드는 근거가 되는 식이다.

에지가 스펙트럼에 만드는 무늬도 이 식으로 알 수 있다. 밝기가 직선을 경계로 $$J$$만큼 바뀌는 영상은 에지에 수직인 방향으로만 변한다. 스펙트럼은 그 방향의 직선 위에만 있고, 크기는 [푸리에 변환](/영상처리/2023/01/15/Fourier-Transform/)에서 구한 계단의 변환에 따라 $$J/(2\pi\rho)$$로 감소한다. 나무 사진에서 눈 언덕의 경계는 왼쪽 부분이 약 6도 기울어져 있고, 스펙트럼에서 에너지가 가장 큰 직선은 세로축에서 약 7도 기울어져 있다. 언덕의 경계가 이 선을 만든다.

투영의 에너지는 직선 위의 에너지와 같다.

$$\int\vert p_\varphi(t)\vert^2dt=\int\vert F(\rho\cos\varphi,\rho\sin\varphi)\vert^2d\rho$$

주파수 0을 빼면 왼쪽은 투영의 분산에 해당한다. 어느 방향의 투영이 가장 크게 변하는지 알고 싶을 때 영상을 여러 번 회전할 필요 없이 스펙트럼 하나에서 직선마다 에너지를 더하면 된다.

## 경계와 십자 무늬

DFT는 영상이 가로와 세로로 반복된다고 보고 계산한다. 위와 아래의 밝기가 다르면 이어 붙인 곳에 가로 에지가 생기고, 스펙트럼에는 세로선이 나타난다. 고양이 사진에서 맨 위 행과 맨 아래 행의 차이는 rms로 93.9, 왼쪽 끝과 오른쪽 끝의 차이는 74.2이다. 이웃한 픽셀의 차이 7.6보다 훨씬 크다.

window를 곱하면 경계의 영향이 줄지만 가장자리의 내용도 함께 없어진다. Moisan은 영상을 주기 성분 $$p$$와 매끄러운 성분 $$s$$로 나누는 방법을 제안했다. $$p$$는 내부에서 이웃한 픽셀의 차이가 원본과 같고, 이어 붙인 경계에서는 차이가 없도록 정한다. 이웃한 네 픽셀과의 차이를 더하는 연산을 두 가지로 놓는다. $$\Delta$$는 영상 안에 있는 이웃만 더하고, $$\Delta_c$$는 반대쪽 끝의 픽셀까지 이웃으로 보고 더한다. 위의 조건은 $$\Delta_cp=\Delta x$$이다. $$s=x-p$$를 넣으면 다음 식이 된다.

$$\Delta_cs=\Delta_cx-\Delta x=b$$

$$b$$는 가장자리 픽셀에서만 0이 아니다. 맨 위 행에서는 $$x[H-1,n]-x[0,n]$$이고 맨 아래 행에서는 부호가 반대이다. 왼쪽 열과 오른쪽 열도 같은 방법으로 계산해 더한다. $$\Delta_c$$는 이동한 영상의 합이므로 DFT로 풀 수 있다. 위아래로 한 픽셀씩 이동한 두 항이 $$2\cos(2\pi k/H)$$가 된다.

$$S[k,l]=\frac{B[k,l]}{2\cos\frac{2\pi k}H+2\cos\frac{2\pi l}W-4}$$

분모는 $$k=l=0$$에서만 0이고 이때 $$S[0,0]=0$$으로 둔다. FFT 두 번이면 계산이 끝난다.

{% include plot.html src="fourier-2d/cross" w=736 h=520 mw=350 mh=590 alt="고양이 사진과 매끄러운 성분, 주기 성분, 그리고 각각의 스펙트럼. 매끄러운 성분의 스펙트럼은 십자 모양이고 주기 성분의 스펙트럼에서는 세로선이 없어졌다" text="원본을 매끄러운 성분과 주기 성분으로 나눈 결과. 매끄러운 성분에는 128을 더해 표시했다." %}

매끄러운 성분의 스펙트럼이 십자 무늬이다. 이것을 뺀 주기 성분에서는 세로선이 없어지고 가로선은 남는다. 0.2에서 0.5 cycles/pixel 사이에서 세로축의 평균 에너지는 같은 거리에 있는 다른 계수의 81배에서 3.2배로 줄었고, 가로축은 39배로 그대로이다. 세로선은 경계가 만든 것이고 가로선은 사진에 있는 커튼과 모니터의 세로 에지에서 온 것이다. 스펙트럼만 보고는 둘을 구분할 수 없으므로 주파수 특징을 해석하기 전에 경계의 영향을 먼저 분리하는 것이 좋다.

## 진폭과 위상

$$X[k,l]=\vert X\vert e^{i\theta_X}$$의 진폭은 줄무늬의 세기이고 위상은 줄무늬의 위치이다. 두 사진의 진폭과 위상을 바꾸어 역변환했다.

{% include plot.html src="fourier-2d/phase" w=736 h=235 mw=350 mh=430 alt="나무의 진폭과 고양이의 위상으로 만든 영상에는 고양이가 보이고, 고양이의 진폭과 나무의 위상으로 만든 영상에는 나무가 보인다. 위상만 남기면 고양이의 윤곽이 보이고 진폭만 남기면 형태가 없다" text="진폭과 위상을 바꾼 결과. 오른쪽 두 장은 진폭을 모두 1로 둔 경우와 위상을 모두 0으로 둔 경우이고 대비를 조절했다." %}

위상을 가져온 사진의 모양이 보인다. Oppenheim과 Lim이 1981년에 정리한 실험과 같은 결과이다. 이 결과를 식으로 계산할 수 있다. 사진 $$x$$의 위상과 사진 $$y$$의 진폭으로 만든 영상을 $$z$$라고 한다. $$Z=\vert Y\vert e^{i\theta_X}$$이므로 $$x$$와 $$z$$의 내적은 다음과 같다. 두 영상의 평균은 0이다.

$$\sum_{m,n}x\,z=\frac1{HW}\sum_{k,l}X^*Z=\frac1{HW}\sum_{k,l}\vert X\vert\,\vert Y\vert$$

위상이 같아서 모든 항이 양수이다. 에너지 등식으로 나누면 상관계수가 된다.

$$r=\frac{\sum\vert X\vert\,\vert Y\vert}{\sqrt{\sum\vert X\vert^2\,\sum\vert Y\vert^2}}$$

두 진폭의 모양이 비슷할수록 1에 가깝다. 사진의 진폭은 대부분 낮은 주파수에서 크고 높은 주파수에서 작으므로 서로 비슷하다. 고양이와 나무 사진의 진폭을 넣으면 0.755이고, 만든 영상에서 직접 구한 상관계수도 두 경우 모두 0.755이다. 진폭을 준 사진과의 상관계수는 -0.04와 0.27이었다. 위상이 다르면 더하는 항의 부호가 섞여 상쇄된다. 나무의 진폭 대신 단순한 $$1/\rho$$를 사용해도 고양이 사진과의 상관계수는 0.746이다.

진폭을 모두 1로 두면 상관계수가 0.12로 낮아진다. 원래 작던 높은 주파수가 낮은 주파수와 같은 크기가 되기 때문이며, 그림에서는 윤곽만 남는다.

## Power Spectrum

사진의 진폭이 어떤 비율로 감소하는지 계산한다. $$\vert X\vert^2/(HW)$$를 원점에서의 거리 $$\rho$$마다 평균한 값을 $$S(\rho)$$라고 한다. 이 값을 주파수 평면에서 적분하면 픽셀의 분산이다.

자연 영상의 통계가 배율에 따라 달라지지 않는다고 가정한다. 멀리서 찍은 사진과 가까이에서 찍은 사진의 대비가 비슷하다는 가정이다. 영상을 절반 크기로 줄인 $$g(\mathbf r)=f(2\mathbf r)$$의 변환은 $$G(\mathbf w)=F(\mathbf w/2)/4$$이다. 넓이가 1/4이 되는 것을 고려하면 다음과 같다.

$$S_g(\rho)=\frac{\vert F(\rho/2)\vert^2/16}{HW/4}=\frac14S_f(\rho/2)$$

통계가 같으면 $$S_g=S_f$$이므로 $$S(\rho/2)=4S(\rho)$$이고, 이 조건을 만족하는 식은 $$S(\rho)=c/\rho^2$$이다. 이때 주파수가 두 배가 되는 구간마다 분산이 같다.

$$\int_{\rho_0}^{2\rho_0}\frac c{\rho^2}\,2\pi\rho\,d\rho=2\pi c\ln2$$

$$\rho_0$$이 없어진다. Field는 1987년에 자연 영상의 진폭이 대체로 $$1/\rho$$로 감소한다는 측정 결과를 발표했다. 두 사진에서 경계의 영향을 뺀 뒤 계산했다.

{% include plot.html src="fourier-2d/power" w=736 h=330 mw=350 mh=330 alt="고양이와 나무 사진의 power spectrum. 두 선 모두 주파수가 높아질수록 직선에 가깝게 감소하고, 잡음의 수평선과 0.1 부근에서 만난다" text="거리 \(\rho\)마다 평균한 power spectrum. 두 축은 로그 눈금이고 점선은 \(1/\rho^2\)이다." %}

0.01에서 0.3 cycles/pixel까지 직선으로 맞춘 기울기는 나무 사진이 -2.3, 고양이 사진이 -3.0이다. 구간마다 표준편차를 계산하면 차이가 더 분명하다.

| 주파수 구간 | 나무 | 고양이 |
|---|---|---|
| 1/32~1/16 | 5.0 | 11.9 |
| 1/16~1/8 | 4.8 | 8.0 |
| 1/8~1/4 | 5.1 | 5.5 |
| 1/4~1/2 | 5.1 | 3.3 |

나무 사진은 네 구간의 표준편차가 거의 같아서 배율 불변의 가정과 맞는다. 고양이 사진은 높은 주파수로 갈수록 작다. 털이 있는 부분을 빼면 모니터와 커튼처럼 밝기 변화가 적은 배경이 많기 때문으로 보인다.

분산이 $$\sigma^2$$인 백색 잡음의 power spectrum은 모든 주파수에서 $$\sigma^2$$이다. $$\sigma=25$$이면 나무 사진은 0.10, 고양이 사진은 0.13 cycles/pixel부터 잡음이 신호보다 크다. $$\sigma=50$$이면 0.05와 0.08로 낮아진다. $$S=c/\rho^2$$이면 두 값이 만나는 주파수는 $$\sqrt c/\sigma$$이므로 잡음이 두 배가 되면 볼 수 있는 주파수의 범위가 절반이 된다.

## 문서 영상의 기울기

투영과 단면의 식을 문서 영상에 적용한다. 글자 줄과 나란한 방향으로 더하면 줄과 여백이 번갈아 나와 투영의 분산이 가장 크다. 스펙트럼에서는 줄에 수직인 직선 위에 에너지가 모인다.

글자를 그려 1000×800 문서 영상을 만들고, 회전한 뒤 표준편차가 10인 잡음을 더했다. 줄 간격은 30픽셀이다. Hann window를 곱해 FFT를 한 번 계산하고, 세로축에서 ±15도 안의 직선마다 에너지를 더했다. 각도가 조금 바뀌면 원점에서 먼 점이 더 많이 움직이므로 에너지에 $$\rho^2$$을 곱해서 더한다. 미분의 변환이 $$i2\pi\rho$$를 곱한 것이므로 이 값은 투영을 미분한 신호의 에너지에 비례한다.

{% include plot.html src="fourier-2d/skew" w=736 h=290 mw=350 mh=480 alt="3.7도 기울어진 문서 영상과 스펙트럼의 가운데 부분, 각도에 따른 직선 위의 에너지. 에너지는 -3.66도에서 가장 크다" text="기울어진 문서 영상, 스펙트럼의 가운데 부분, 직선의 각도에 따른 에너지. 에너지는 최댓값으로 나누었다." %}

스펙트럼의 가운데를 지나는 밝은 점들이 줄 간격의 정수배 주파수이다. 문서가 세 가지이고 각도가 -12도에서 9.9도까지 10가지인 30장에서 오차의 rms는 0.015도, 최댓값은 0.038도이다. $$\rho^2$$을 곱하지 않으면 rms가 0.028도로 커진다. 폭 800픽셀에서 0.015도는 높이 0.2픽셀에 해당한다. OCR 전처리로 쓰기에 충분한 정확도이다. 실제 스캔 문서에는 표의 선이나 그림이 있어서 글자 영역만 남기고 계산해야 할 수 있다.

## 구현

2차원 DFT와 투영, 45도 회전의 alias를 확인한다.

```python
import cv2
import numpy as np

rng = np.random.default_rng(0)
x = rng.normal(size=(6, 8))
h, w = x.shape

def dft_matrix(n):
    return np.exp(-2j * np.pi * np.outer(np.arange(n), np.arange(n)) / n)

X = np.fft.fft2(x)
sign = (-1.0) ** np.add.outer(np.arange(h), np.arange(w))
print("rows and columns", np.allclose(dft_matrix(h) @ x @ dft_matrix(w), X))
print("fftshift        ", np.allclose(np.fft.fft2(x * sign),
                                      np.fft.fftshift(X)))
print("projection      ", np.allclose(np.fft.fft(x.sum(axis=0)), X[0]))

# 주파수가 (0.4, 0.4)인 줄무늬를 45도 회전한다
n = np.arange(256) - 128
stripe = np.cos(2 * np.pi * (0.4 * n[None] + 0.4 * n[:, None]))
turn = cv2.getRotationMatrix2D((128, 128), 45, 1)
out = cv2.warpAffine(stripe, turn, (256, 256), flags=cv2.INTER_LANCZOS4)
part = out[64:192, 64:192] * np.outer(np.hanning(128), np.hanning(128))
k, l = np.unravel_index(np.abs(np.fft.rfft2(part)).argmax(), (128, 65))
print(f"u: expected 0.566, measured {l / 128:.4f}")
```

```
rows and columns True
fftshift         True
projection       True
u: expected 0.566, measured 0.4375
```

다음은 매끄러운 성분을 구하는 함수와 위상을 바꾼 영상의 상관계수이다.

```python
def smooth_component(x):
    h, w = x.shape
    b = np.zeros_like(x)
    b[0] += x[-1] - x[0]
    b[-1] += x[0] - x[-1]
    b[:, 0] += x[:, -1] - x[:, 0]
    b[:, -1] += x[:, 0] - x[:, -1]
    cy = 2 * np.cos(2 * np.pi * np.arange(h) / h)
    cx = 2 * np.cos(2 * np.pi * np.arange(w) / w)
    d = cy[:, None] + cx - 4
    d[0, 0] = 1
    S = np.fft.fft2(b) / d
    S[0, 0] = 0
    return np.fft.ifft2(S).real

def edge_gap(x):
    return np.sqrt(np.mean((x[0] - x[-1]) ** 2))

def corr(a, b):
    return np.corrcoef(a.ravel(), b.ravel())[0, 1]

def texture(sigma):
    a = cv2.GaussianBlur(rng.normal(size=(300, 320)), (0, 0), sigma)
    a = a[20:276, 30:286]
    return (a - a.mean()) / a.std()

a, b = texture(3), texture(6)
p = a - smooth_component(a)
print(f"top-bottom gap {edge_gap(a):.2f} -> {edge_gap(p):.2f}")

A, B = np.fft.fft2(a), np.fft.fft2(b)
z = np.fft.ifft2(np.abs(B) * np.exp(1j * np.angle(A))).real
r = (np.abs(A) * np.abs(B)).sum()
r /= np.sqrt((np.abs(A) ** 2).sum() * (np.abs(B) ** 2).sum())
print(f"formula {r:.4f}, with a {corr(a, z):.4f}, with b {corr(b, z):.4f}")
```

```
top-bottom gap 1.50 -> 0.17
formula 0.6659, with a 0.6659, with b 0.0442
```

마지막은 문서의 기울기를 구하는 함수이다. 단어를 검은 사각형으로 그린 영상에서 확인한다.

```python
def estimate_skew(gray, limit=15, step=0.02, size=2048):
    h, w = gray.shape
    x = (gray.mean() - gray) * np.outer(np.hanning(h), np.hanning(w))
    power = np.abs(np.fft.fftshift(np.fft.fft2(x, (size, size)))) ** 2
    angle = np.arange(-limit, limit + step / 2, step)
    t = np.deg2rad(angle)
    r = np.arange(0.015, 0.25, 0.5 / size) * size
    u = size / 2 + np.outer(np.sin(t), r)
    v = size / 2 + np.outer(np.cos(t), r)
    line = cv2.remap(power.astype(np.float32), u.astype(np.float32),
                     v.astype(np.float32), cv2.INTER_LINEAR)
    return angle[(line @ r ** 2).argmax()]

page = np.full((1000, 800), 255.0)
for y in range(80, 900, 30):
    x0 = 80
    while x0 < 660:
        length = int(rng.integers(20, 80))
        page[y:y + 14, x0:x0 + length] = 30
        x0 += length + 8

for deg in (-7.3, -1.0, 0.4, 5.1):
    turn = cv2.getRotationMatrix2D((399.5, 499.5), deg, 1)
    img = cv2.warpAffine(page, turn, (800, 1000), borderValue=255)
    img = img + rng.normal(0, 10, img.shape)
    print(f"{deg:5.1f} -> {estimate_skew(img):.2f}")
```

```
 -7.3 -> -7.30
 -1.0 -> -1.00
  0.4 -> 0.36
  5.1 -> 5.06
```

## 모델을 만들 때 주의할 점

주파수 mask는 번호가 아니라 cycles/pixel로 만든다. 480×640 영상에서 $$\sqrt{k^2+l^2}<48$$인 원을 남기면 세로로는 0.1, 가로로는 0.075 cycles/pixel까지 통과한다. `np.fft.fftfreq`로 $$k/H$$와 $$l/W$$를 구해 거리를 계산하면 방향에 따라 달라지지 않는다. `fftshift`를 하지 않은 결과에서는 낮은 주파수가 네 모서리에 있고, `rfft2`에서는 왼쪽 열의 위와 아래에 있다. 가운데나 왼쪽 위만 남기면 다른 필터가 된다.

`rfft2`와 `irfft2`를 함께 쓸 때는 출력 크기를 지정해야 한다. 폭이 225인 배열을 `rfft2`로 변환하면 폭이 113이 되고, 크기를 주지 않은 `irfft2`는 폭 224인 배열을 반환한다. 짝수와 홀수를 구분할 정보가 없기 때문이다. `s=x.shape[-2:]`를 넣으면 된다.

특징맵 전체에 FFT를 적용하는 층은 반대쪽 끝의 픽셀을 이웃으로 사용한다. 고양이 사진처럼 위와 아래의 내용이 다르면 특징에 십자 성분이 들어간다. 가장자리에서 결과가 이상하면 reflect padding을 하거나 매끄러운 성분을 빼고 비교해 볼 수 있다.

FDA는 두 도메인의 낮은 주파수 진폭만 바꾸어 segmentation 모델을 다른 도메인에 맞추는 방법이다. 위상을 유지하므로 물체의 위치와 label이 그대로이다. 공식 코드는 짧은 변에 $$\beta$$를 곱해 내림한 값을 $$b$$라고 하고, 주파수 0에서 가로와 세로로 $$b$$ 이내인 계수의 진폭을 바꾼다. 448×448 영상에서 $$\beta=0.01$$이면 $$b=4$$이므로 계수는 81개이고 전체의 0.04%이다. 고양이 사진에 나무 사진의 진폭을 이만큼 넣으면 평균 밝기가 89에서 175로 바뀌지만 원본과의 상관계수는 0.82로 유지된다.

회전 augmentation을 많이 쓰면서 촘촘한 무늬를 구분해야 하는 모델이라면 회전하기 전에 $$\rho>0.5$$인 성분을 줄이는 것이 안전하다. 직물이나 반도체 패턴의 결함 검출처럼 무늬의 주기 자체가 정보인 경우에는 회전 뒤의 alias가 실제 결함과 비슷하게 보일 수 있다.

## 정리

2차원 스펙트럼의 한 점은 한 방향으로 변하는 줄무늬이다. 영상을 회전하면 스펙트럼도 회전하고, 투영의 변환은 스펙트럼의 단면이다. 가로와 세로의 십자 무늬에는 이어 붙인 경계의 영향이 섞여 있으므로 분리해서 보아야 한다. 물체의 모양은 주로 위상이 정하고, 진폭은 사진마다 비슷하게 $$1/\rho$$에 가깝게 감소한다.

다음 글에서는 이웃한 픽셀에 가중치를 곱해 더하는 합성곱이 주파수에서는 곱셈이 된다는 합성곱 정리를 유도한다.

## 참고 문헌

- R. N. Bracewell, [Strip Integration in Radio Astronomy](https://www.publish.csiro.au/ph/PH560198), Australian Journal of Physics 9(2), 198-217, 1956
- A. V. Oppenheim, J. S. Lim, The Importance of Phase in Signals, Proceedings of the IEEE 69(5), 529-541, 1981
- D. J. Field, Relations Between the Statistics of Natural Images and the Response Properties of Cortical Cells, Journal of the Optical Society of America A 4(12), 2379-2394, 1987
- L. Moisan, [Periodic Plus Smooth Image Decomposition](https://doi.org/10.1007/s10851-010-0227-1), Journal of Mathematical Imaging and Vision 39(2), 161-179, 2011
- Y. Yang, S. Soatto, [FDA: Fourier Domain Adaptation for Semantic Segmentation](https://arxiv.org/abs/2004.05498), CVPR 2020. [공식 코드](https://github.com/YanchaoYang/FDA)
