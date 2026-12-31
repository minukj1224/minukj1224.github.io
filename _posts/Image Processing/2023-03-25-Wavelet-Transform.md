---
layout: post
title: "[영상처리] Wavelet 변환"
date: 2023-03-25 15:20:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Frequency Analysis
  - Image Compression
  - Image Denoising
excerpt: "완전 복원 조건에서 Daubechies 필터의 값을 유도하고, 에지가 있는 영상에서 wavelet과 푸리에 변환의 근사 오차가 줄어드는 속도를 비교했다. 계수를 줄여 잡음을 제거하는 방법과 정수 변환도 정리했다."
math: true
redirect_from:
  - /영상처리/2026/01/25/Wavelet-Transform/
---

## 소개

[DCT와 JPEG 압축](/영상처리/2023/03/13/DCT-and-JPEG/)에서 품질을 낮추면 하늘이 8×8 블록 모양의 계단으로 바뀌었다. JPEG 2000은 블록을 나누지 않고 영상 전체에 wavelet 변환을 적용한다. 아래 그림은 같은 나무 사진을 두 방식으로 5.4 KB가 되게 저장한 결과이다. PSNR은 JPEG가 35.3 dB, JPEG 2000이 39.9 dB이다.

{% include plot.html src="wavelet/jp2" w=736 h=215 mw=350 mh=400 alt="나무 사진의 일부, JPEG로 저장한 결과, 같은 크기의 JPEG 2000으로 저장한 결과, 3단계 Haar 변환의 계수. JPEG는 하늘이 블록 모양의 계단이 되었고 JPEG 2000에는 블록이 없다. Haar 계수는 나무 부분에서만 크다" text="5.4 KB로 저장한 나무 사진의 일부와 같은 부분의 Haar 변환. 계수는 색이 진할수록 크다. JPEG는 품질 10이고, Huffman 부호를 이 영상에 맞게 만들어 앞 글의 11.4 KB보다 작다." %}

마지막 그림이 wavelet 변환의 계수이다. 왼쪽 위의 작은 사진은 화소를 평균한 축소 영상이고, 나머지는 세 가지 크기로 계산한 밝기의 차이이다. 큰 계수는 나무에만 모여 있다. 확인한 내용은 다음과 같다.

1. 저역 필터와 고역 필터의 출력을 두 칸에 하나씩만 남겨도 원래 신호를 정확히 복원할 수 있다. 저역 필터의 응답이 $$\vert H(u)\vert^2+\vert H(u+\frac12)\vert^2=2$$를 만족하면 된다.
2. 직선인 신호에서 고역 출력이 0이라는 조건을 더하면 길이 4인 필터의 값이 모두 정해진다. Daubechies의 D4 필터이다.
3. 에지가 있는 영상을 큰 계수 $$M$$개로 근사하면 제곱 오차가 wavelet은 $$1/M$$로, 푸리에 변환은 $$1/\sqrt M$$로 감소한다.
4. 계수를 줄여 잡음을 제거한 결과는 영상을 한 화소만 옮겨도 달라진다. 64가지 위치의 결과를 평균하면 고양이 사진에서 Haar 변환의 PSNR이 29.1 dB에서 32.1 dB로 높아졌다.

## 위치와 주파수의 범위

[푸리에 변환](/영상처리/2023/01/15/Fourier-Transform/)에서 신호의 폭과 스펙트럼의 폭을 곱한 값은 $$1/(4\pi)$$보다 작을 수 없었다. 계수 하나가 맡는 위치의 범위를 줄이면 주파수의 범위는 넓어진다. DFT, 블록 DCT, wavelet 변환은 이 범위를 나누는 방법이 다르다.

{% include plot.html src="wavelet/tiling" w=736 h=265 mw=350 mh=160 alt="가로축이 위치, 세로축이 주파수인 평면을 나눈 모양. DFT는 가로로 긴 띠 16개, 블록 DCT는 같은 크기의 정사각형 16개, wavelet은 주파수가 높을수록 좁고 긴 칸이다" text="계수 16개가 위치와 주파수를 나누는 방법. 칸 하나가 계수 하나이고 넓이는 모두 같다." %}

DFT의 계수는 신호 전체를 사용하므로 에지 하나가 모든 계수에 영향을 준다. 블록 DCT는 모든 주파수에서 같은 폭을 쓴다. 8화소보다 천천히 변하는 하늘도 블록마다 따로 저장해야 한다. Wavelet 변환은 높은 주파수에서 폭을 좁게, 낮은 주파수에서 넓게 잡는다. 에지는 좁은 칸으로, 하늘은 넓은 칸으로 나타낸다.

## Haar 변환

가장 간단한 wavelet 변환은 이웃한 두 값의 합과 차를 구하는 것이다.

$$a=\frac{x[0]+x[1]}{\sqrt2},\qquad d=\frac{x[0]-x[1]}{\sqrt2}$$

$$\sqrt2$$로 나누면 $$(x[0],x[1])$$을 회전한 것과 같아 제곱합이 유지된다. 길이가 $$N$$인 신호를 두 개씩 묶어 계산하면 $$a$$와 $$d$$가 $$N/2$$개씩 나온다. $$a$$에 같은 계산을 반복하면 2, 4, 8화소 단위의 차이를 차례로 얻는다. $$j$$번 반복한 결과를 풀어 쓰면 다음과 같다.

$$a_j[n]=2^{-j/2}\sum_{m=0}^{2^j-1}x[2^jn+m]$$

$$d_j[n]$$은 같은 구간에서 앞쪽 절반의 합에서 뒤쪽 절반의 합을 빼고 $$2^{-j/2}$$를 곱한 값이다. 단계마다 길이가 절반이 되므로 계산량은 $$N+N/2+N/4+\cdots<2N$$에 비례한다. FFT의 $$N\log_2N$$보다 적다.

길이가 1024이고 333번부터 776번까지만 1인 신호를 변환했다. 오차는 큰 계수만 남기고 복원했을 때의 제곱 오차를 신호의 제곱합으로 나눈 값이다.

| 변환 | 0이 아닌 계수 | 16개로 근사한 오차 | 32개로 근사한 오차 |
|---|---|---|---|
| DFT | 1021개 | 2.43% | 1.18% |
| 8점 DCT | 71개 | 71.2% | 42.3% |
| Haar, 7단계 | 19개 | 0.14% | 0% |

Haar 변환에서는 단계마다 에지가 들어 있는 구간의 $$d$$만 0이 아니다. 에지가 두 개이므로 단계마다 두 개를 넘지 않는다. 8점 DCT는 값이 1인 블록마다 평균을 저장해야 하므로 계수가 적으면 오차가 크다.

## 필터 뱅크와 완전 복원

길이가 $$L$$인 저역 필터 $$h$$와 고역 필터 $$g$$를 사용하는 변환으로 넓힌다.

$$\begin{aligned}a[n]&=\sum_kh[k]\,x[2n+k]\\[4pt]d[n]&=\sum_kg[k]\,x[2n+k]\end{aligned}$$

Haar 변환은 $$h=(1,1)/\sqrt2$$, $$g=(1,-1)/\sqrt2$$인 경우이다. 두 칸에 하나씩만 남기므로 계수는 $$a$$와 $$d$$를 합해 $$N$$개이다. 변환이 직교 변환이면 역변환은 전치 행렬이고, 같은 필터로 복원한다.

$$\begin{aligned}x[m]=\ &\sum_na[n]\,h[m-2n]\\[4pt]&+\sum_nd[n]\,g[m-2n]\end{aligned}$$

직교 변환이 되려면 먼저 $$h$$를 두 칸씩 옮긴 것들이 서로 직교하고 크기가 1이어야 한다.

$$\sum_kh[k]\,h[k+2m]=\begin{cases}1&m=0\\0&m\ne0\end{cases}$$

왼쪽은 $$h$$의 autocorrelation에서 짝수 칸의 값만 고른 것이다. Autocorrelation의 스펙트럼은 $$\vert H(u)\vert^2$$이다. [표본화와 Aliasing](/영상처리/2023/01/26/Sampling-and-Aliasing/)에서처럼 홀수 칸을 0으로 바꾸면 스펙트럼은 $$u$$에서의 값과 $$u+\frac12$$에서의 값을 평균한 것이 된다. 오른쪽의 스펙트럼은 모든 주파수에서 1이다. 따라서 조건은 다음과 같다.

$$\vert H(u)\vert^2+\vert H(u+\tfrac12)\vert^2=2$$

이 조건을 만족하는 $$h$$가 있으면 고역 필터는 순서를 뒤집고 부호를 번갈아 바꾸어 만든다.

$$g[n]=(-1)^nh[L-1-n]$$

$$m\ne0$$에서도 조건이 성립하려면 $$L$$은 짝수여야 한다. 홀수이면 $$L-1$$칸 옮긴 내적이 양 끝 값의 곱이 되어 0이 아니다. $$L$$이 짝수일 때 $$g$$와 두 칸씩 옮긴 $$h$$의 내적은 더하는 순서를 뒤집으면 부호만 바뀐다. 그러므로 내적은 0이다. 응답의 크기는 $$\vert G(u)\vert=\vert H(u+\frac12)\vert$$이고, 모든 주파수에서 $$\vert H\vert^2+\vert G\vert^2=2$$이다.

복원식을 스펙트럼으로 쓰면 두 칸에 하나만 남겨서 생긴 aliasing이 없어지는 과정이 보인다.

$$\begin{aligned}\hat X(u)=\ &\tfrac12\left(\vert H(u)\vert^2+\vert G(u)\vert^2\right)X(u)\\[4pt]&+\tfrac12\,C(u)\,X(u+\tfrac12)\\[8pt]C(u)=\ &H(u)\overline{H(u+\tfrac12)}+G(u)\overline{G(u+\tfrac12)}\end{aligned}$$

첫 줄은 $$X(u)$$이고 둘째 줄이 aliasing이다. 위에서 정한 $$g$$를 넣으면 $$G(u)\overline{G(u+\frac12)}=-H(u)\overline{H(u+\frac12)}$$이므로 $$C(u)=0$$이다. $$a$$와 $$d$$에 각각 들어 있는 aliasing이 더해지면서 없어지는 것이다. $$a$$만 사용하면 aliasing이 남는다.

{% include plot.html src="wavelet/filters" w=736 h=280 mw=350 mh=720 alt="Haar, D4, sym8 필터의 응답. 저역과 고역의 제곱을 더하면 항상 2이고 sym8의 경계가 가장 가파르다. Haar의 φ와 ψ는 계단 모양이고 D4의 φ와 ψ는 길이가 3이며 뾰족한 부분이 있다" text="저역 필터(실선)와 고역 필터(점선)의 응답을 제곱한 값, 그리고 Haar와 D4의 \(\varphi\)와 \(\psi\). sym8은 길이가 16인 필터이다." %}

저역 필터를 여러 번 반복해 적용하면 합쳐진 필터의 모양이 일정한 함수에 가까워진다. 이 함수를 scaling 함수 $$\varphi$$라고 하고, 마지막에 고역 필터를 한 번 적용한 것을 wavelet $$\psi$$라고 한다. 두 함수는 폭이 절반인 $$\varphi$$를 더해서 만들 수 있다.

$$\begin{aligned}\varphi(t)&=\sqrt2\sum_nh[n]\,\varphi(2t-n)\\[4pt]\psi(t)&=\sqrt2\sum_ng[n]\,\varphi(2t-n)\end{aligned}$$

## Vanishing moment와 Daubechies 필터

Haar 필터의 $$d$$는 값이 일정한 구간에서 0이지만, 기울기가 1인 직선에서는 모두 $$-0.71$$이다. 밝기가 서서히 변하는 부분에서도 $$d$$가 0이 되려면 다음 조건이 필요하다.

$$\sum_ng[n]\,n^k=0,\qquad k=0,1,\dots,p-1$$

이 조건을 만족하면 $$p-1$$차 이하의 다항식에서 $$d$$가 0이고, vanishing moment가 $$p$$개라고 한다. $$G(u)$$가 $$u=0$$에서 $$p$$차의 영점을 가진다는 뜻이므로 $$H(u)$$는 $$u=\frac12$$에서 $$p$$차의 영점을 가진다. $$z=e^{-i2\pi u}$$로 쓰면 $$H$$가 $$(1+z)^p$$로 나누어진다는 조건이다.

$$p=2$$이고 길이가 4이면 남는 인수는 일차식이다.

$$H=\sqrt2\left(\frac{1+z}2\right)^{\!2}(\alpha+\beta z)$$

$$H(\frac12)=0$$이므로 앞의 조건에서 $$\vert H(0)\vert^2=2$$이고 $$\alpha+\beta=1$$이다. 식을 전개하면 필터의 값이 나온다.

$$h=\frac{\sqrt2}4\,(\alpha,\ 2\alpha+\beta,\ \alpha+2\beta,\ \beta)$$

두 칸 옮긴 것과의 내적을 0으로 놓는다.

$$\begin{aligned}0&=\alpha(\alpha+2\beta)+(2\alpha+\beta)\beta\\[4pt]&=(\alpha+\beta)^2+2\alpha\beta=1+2\alpha\beta\end{aligned}$$

합이 1이고 곱이 $$-\frac12$$인 두 수는 $$(1\pm\sqrt3)/2$$이다. 둘을 바꾸면 필터의 순서만 뒤집힌다. 하나를 넣으면 D4 필터이다.

$$4\sqrt2\,h=\left(1+\sqrt3,3+\sqrt3,3-\sqrt3,1-\sqrt3\right)$$

값은 0.4830, 0.8365, 0.2241, $$-0.1294$$이다. 응답은 $$\vert H\vert^2=2\cos^4(\pi u)\left(1+2\sin^2(\pi u)\right)$$이고, Haar는 $$2\cos^2(\pi u)$$이다. $$p$$를 늘리면 같은 방법으로 길이가 $$2p$$인 필터를 얻는다.

$$p$$가 크면 매끄러운 구간의 계수가 작아진다. 신호를 다항식으로 전개하면 $$p$$차 미만의 항이 없어지므로 $$j$$단계의 계수는 $$2^{j(p+1/2)}$$에 비례한다. $$\sin$$ 신호로 계산하면 단계가 하나 내려갈 때 Haar는 2.8배, D4는 5.7배, $$p=4$$인 필터는 22.6배씩 작아졌다. 대신 필터가 길어져 에지에 걸치는 계수가 늘어난다. 앞의 신호에서 0이 아닌 계수는 Haar가 19개, D4가 47개, $$p=4$$인 필터가 90개이다.

영상에서는 필터가 대칭이면 경계를 뒤집어 이어 붙일 수 있어 편리하다. 그런데 유한한 길이에서 직교이면서 대칭인 필터는 사실상 Haar뿐이다. $$h$$의 짝수 번째 값과 홀수 번째 값의 스펙트럼을 $$H_0$$, $$H_1$$이라고 하면 완전 복원 조건은 $$\vert H_0\vert^2+\vert H_1\vert^2=1$$과 같다. $$h$$가 대칭이면 홀수 번째 값은 짝수 번째 값을 뒤집은 것이므로 두 크기가 같고, 모든 주파수에서 $$1/\sqrt2$$이다. 길이가 유한하고 응답의 크기가 일정한 필터는 0이 아닌 값이 하나뿐이다. 따라서 $$h$$에는 같은 값 두 개만 남는다.

JPEG 2000의 손실 압축은 직교 조건을 포기하고 길이가 9와 7인 대칭 필터를 쓴다. CDF 9/7이라고 하며, 복원할 때는 다른 필터를 사용한다. 그래도 직교에 가까워서 고양이와 나무 사진에서 계수를 1~20% 남겼을 때 버린 계수의 제곱합이 화소 오차의 제곱합의 0.84~0.98배였다.

## 2차원 변환과 근사 오차

영상에서는 가로로 한 번, 세로로 한 번 적용한다. 두 방향 모두 저역인 부분을 LL이라고 하고, 다음 단계는 LL에만 적용한다. 소개의 그림에서 각 단계의 오른쪽 위는 가로 방향의 변화, 왼쪽 아래는 세로 방향의 변화, 오른쪽 아래는 두 방향 모두 고역인 부분이다.

직교 변환에서는 버린 계수의 제곱합이 화소 오차의 제곱합과 같다. 계수를 $$M$$개만 남긴다면 절댓값이 큰 것부터 남기는 것이 가장 좋다. 밝기 차이가 $$A$$이고 길이가 $$\ell$$화소인 에지가 있고 나머지는 매끄러운 영상에서 오차 $$\varepsilon$$을 계산한다. $$j$$단계의 계수는 $$2^j$$화소마다 하나씩 있으므로 에지에 걸치는 것은 약 $$\ell2^{-j}$$개이고, 크기는 약 $$A2^j$$이다. 크기가 $$T$$보다 큰 계수만 남긴다.

$$\begin{aligned}M&\approx\sum_{2^j>T/A}\ell\,2^{-j}\ \propto\ \frac{\ell A}{T}\\[4pt]\varepsilon&\approx\sum_{2^j<T/A}\ell\,2^{-j}\,(A2^j)^2\ \propto\ \ell AT\end{aligned}$$

$$T$$를 없애면 $$\varepsilon\propto\ell^2A^2/M$$이다.

푸리에 변환에서는 에지의 영향이 높은 주파수까지 퍼진다. [푸리에 급수](/영상처리/2023/01/12/Fourier-Series/)에서 불연속이 있는 신호의 계수는 $$1/k$$로 감소했다. 제곱해서 더하면 크기가 $$\rho$$보다 큰 주파수의 에너지는 $$1/\rho$$에 비례한다. 에지의 방향이 여러 가지이면 그 안쪽의 계수를 모두 남겨야 하고, 계수의 수는 $$\rho^2$$에 비례한다. 따라서 $$\varepsilon\propto1/\sqrt M$$이다. DCT도 같다.

4096×4096 영상에 반지름이 1300화소인 원을 그려 확인했다. $$M$$을 500에서 4000으로 늘리며 잰 지수는 Haar 변환이 $$-1.04$$, DFT가 $$-0.50$$이었다. 사진에서는 다음과 같다.

{% include plot.html src="wavelet/mterm" w=736 h=310 mw=350 mh=580 alt="남긴 계수의 비율에 따른 PSNR. 나무 사진에서는 CDF 9/7과 Haar가 전체 DCT보다 항상 높고 차이가 점점 커진다. 8×8 DCT는 2% 아래에서 급격히 떨어지고 4% 위에서는 wavelet과 비슷하다" text="큰 계수만 남기고 복원한 PSNR. 나무는 512×512, 고양이는 320×320 크기이다." %}

사진에는 매끄러운 부분과 질감도 있으므로 지수가 위의 값과 같지는 않다. 계수를 0.5%에서 20%로 늘릴 때 나무 사진의 지수는 CDF 9/7이 $$-1.31$$, 전체 DCT가 $$-0.54$$이고, 고양이 사진은 $$-1.45$$와 $$-1.02$$이다.

8×8 DCT는 남긴 계수가 $$1/64$$보다 적으면 블록의 평균도 저장하지 못한다. 계수가 많으면 wavelet과 비슷하다. 파일로 저장해도 크기가 작을수록 차이가 크다. 아래는 752×1008 크기의 나무 사진이다.

| 파일 크기 (KB) | 3.9 | 5.4 | 9.4 | 20.4 | 64 |
|---|---|---|---|---|---|
| JPEG (dB) | 30.8 | 35.3 | 38.5 | 42.4 | 48.9 |
| JPEG 2000 (dB) | 38.6 | 39.9 | 42.7 | 46.9 | 51.5 |

JPEG 2000은 계수를 부호화하는 방법도 다르므로 이 차이가 모두 변환에서 나온 것은 아니다.

## Soft threshold와 잡음 제거

표준편차가 $$\sigma$$인 백색 잡음은 직교 변환을 해도 모든 계수에 표준편차 $$\sigma$$로 섞인다. 영상의 에너지는 적은 수의 큰 계수에 모인다. 작은 계수를 0으로 만들면 잡음은 대부분 없어지고 영상은 대부분 남는다. 관측한 계수를 $$y$$, 잡음이 없는 계수를 $$s$$라고 하고 다음 값을 최소로 하는 $$s$$를 찾는다.

$$\frac12(y-s)^2+T\vert s\vert$$

$$s>0$$이면 미분이 0인 위치는 $$s=y-T$$이고, $$s<0$$이면 $$s=y+T$$이다. $$\vert y\vert\le T$$이면 두 경우 모두 처음에 정한 부호와 맞지 않으므로 $$s=0$$에서 최소이다.

$$\hat s=\operatorname{sign}(y)\max(\vert y\vert-T,\,0)$$

이 함수를 soft threshold라고 한다. $$T$$를 정하는 방법 두 가지를 비교했다.

첫째는 잡음이 거의 남지 않도록 크게 정하는 것이다. 계수가 $$N$$개이고 $$T=\sigma\sqrt{2\ln N}$$이면, 정규 분포의 꼬리 확률의 상한을 $$N$$배 해서 $$T$$를 넘는 잡음이 있을 확률의 상한을 얻는다.

$$N\sqrt{\frac2\pi}\,\frac\sigma T\,e^{-T^2/(2\sigma^2)}=\frac1{\sqrt{\pi\ln N}}$$

$$N=2^{18}$$이면 0.160이고, 난수로 세어 본 확률은 0.140이었다. 320×320 영상이면 $$T=4.8\sigma$$이므로 고양이의 털처럼 약한 계수도 함께 없어진다.

둘째는 제곱 오차를 최소로 하는 것이다. $$s$$가 표준편차 $$\tau$$인 Laplace 분포를 따른다고 놓고 $$T$$마다 제곱 오차의 기댓값을 적분했다. 오차가 최소인 $$T$$는 $$\sigma^2/\tau$$에 가깝다.

| $$\tau/\sigma$$ | 0.25 | 0.5 | 1 | 2 | 4 |
|---|---|---|---|---|---|
| 최적 $$T/\sigma$$ | 3.37 | 1.77 | 0.96 | 0.53 | 0.29 |
| $$\sigma/\tau$$ | 4 | 2 | 1 | 0.5 | 0.25 |
| 최소 오차 | 0.062 | 0.227 | 0.527 | 0.786 | 0.922 |
| $$\sigma^2/\tau$$의 오차 | 0.062 | 0.229 | 0.528 | 0.786 | 0.924 |
| $$\sqrt2\sigma^2/\tau$$의 오차 | 0.062 | 0.243 | 0.575 | 0.804 | 0.925 |

최적 $$T$$는 오차가 가장 작은 $$T$$이다. 아래 두 행은 $$T$$를 각각 $$\sigma^2/\tau$$와 $$\sqrt2\sigma^2/\tau$$로 정했을 때의 오차이고, 오차는 모두 $$\sigma^2$$으로 나누었다. Chang 등은 $$T=\sigma^2/\tau$$를 대역마다 적용하는 방법을 BayesShrink라고 했다. $$\tau$$는 관측한 계수의 분산이 $$\tau^2+\sigma^2$$이라는 관계로 구한다. 위의 최소화 문제를 Laplace 분포의 MAP 추정으로 풀면 $$T=\sqrt2\sigma^2/\tau$$인데, 제곱 오차는 이보다 작은 $$T$$에서 최소가 된다. $$\sigma$$를 모르면 첫 단계의 두 방향 모두 고역인 대역에서 $$\vert d\vert$$의 중앙값을 0.6745로 나누어 추정한다. 두 사진에 $$\sigma=25$$인 잡음을 넣었을 때 25.2와 24.8이 나왔다.

두 칸에 하나만 남기는 변환은 신호를 한 칸 옮기면 계수가 달라진다. 높이가 100인 계단에서 Haar의 $$d$$는 에지의 위치가 짝수인지 홀수인지에 따라 0이거나 70.7이다. 같은 에지라도 위치에 따라 남기도 하고 없어지기도 한다. Coifman과 Donoho는 신호를 여러 칸 옮기며 같은 처리를 하고 되돌려 평균하는 방법을 제안했다. 가로와 세로로 0~7화소씩 옮긴 64가지 결과를 평균했다. $$\sigma=25$$에서 잰 PSNR은 다음과 같다.

| 방법 | 고양이 | 나무 |
|---|---|---|
| 잡음이 있는 영상 | 20.2 dB | 20.2 dB |
| Gaussian filter | 30.5 dB | 33.0 dB |
| sym8, $$T=\sigma\sqrt{2\ln N}$$ | 26.8 dB | 32.0 dB |
| Haar, BayesShrink | 29.1 dB | 33.0 dB |
| sym8, BayesShrink | 30.9 dB | 33.8 dB |
| Haar, 64가지 평균 | 32.1 dB | 34.7 dB |
| sym8, 64가지 평균 | 31.8 dB | 34.2 dB |

Gaussian filter의 폭은 원본과 비교해 PSNR이 가장 높은 값을 골랐다.

{% include plot.html src="wavelet/denoise" w=736 h=215 mw=350 mh=400 alt="잡음이 있는 고양이 얼굴, Gaussian filter, sym8 soft threshold, 위치를 옮겨 평균한 결과. Gaussian filter에는 얼룩이 남고 soft threshold에는 가로와 세로 방향의 짧은 줄이 생긴다. 평균한 결과는 얼룩과 줄이 모두 적다" text="고양이 사진의 잡음 제거. 셋째는 sym8, 넷째는 Haar 변환이고 둘 다 BayesShrink를 사용했다." %}

평균하기 전에는 Haar가 sym8보다 낮고, 평균한 뒤에는 더 높다. Haar는 에지에 걸치는 계수가 적은 대신 위치에 따른 변화가 큰데, 평균하면 이 단점이 줄어들기 때문으로 보인다.

## Lifting과 정수 변환

필터를 합성곱으로 계산하지 않고 두 단계의 덧셈으로 계산할 수도 있다. 홀수 칸을 양옆의 짝수 칸으로 예측해 차이를 $$d$$로 두고, 그 차이로 짝수 칸을 보정한다.

$$\begin{aligned}d[n]&=x[2n+1]-\left\lfloor\frac{x[2n]+x[2n+2]}2\right\rfloor\\[4pt]a[n]&=x[2n]+\left\lfloor\frac{d[n-1]+d[n]+2}4\right\rfloor\end{aligned}$$

첫 식은 직선에서 0이므로 vanishing moment가 두 개이다. 둘째 식은 반올림을 빼고 보면 $$a$$의 평균을 $$x$$의 평균과 같게 만든다. 식을 풀면 저역 필터는 $$(-1,2,6,2,-1)/8$$, 고역 필터는 $$(-1,2,-1)/2$$이고, 5/3 변환이라고 한다.

역변환은 둘째 식에서 $$x[2n]$$을 먼저 구하고 첫 식에서 $$x[2n+1]$$을 구한다. 이때 더하고 뺀 값은 변환할 때와 같은 값이므로 반올림이 있어도 정확히 복원된다. JPEG 2000의 무손실 모드가 이 변환을 사용한다.

| | 나무, 752×1008 | 고양이, 344×344 |
|---|---|---|
| 화소 값의 엔트로피 | 5.48비트 | 7.56비트 |
| 4단계 5/3 변환 뒤의 엔트로피 | 2.23비트 | 3.12비트 |
| PNG, Pillow의 `optimize=True` | 237 KB | 48.7 KB |
| 무손실 JPEG 2000 | 205 KB | 43.1 KB |

더하고 빼는 값은 어떤 함수로 계산해도 된다. 입력을 둘로 나누고 한쪽으로 계산한 값을 다른 쪽에 더하는 구조는 NICE의 additive coupling layer와 같다. NICE에서는 이 함수가 신경망이다.

## 구현

D4 필터를 만들고 변환과 역변환을 확인한다.

```python
import numpy as np
import pywt

def highpass(h):
    return h[::-1] * (-1.0) ** np.arange(len(h))

def dwt(x, h):
    i = 2 * np.arange(len(x) // 2)[:, None] + np.arange(len(h))
    return x[i % len(x)] @ h, x[i % len(x)] @ highpass(h)

def idwt(a, d, h):
    x = np.zeros(2 * len(a))
    i = 2 * np.arange(len(a))[:, None] + np.arange(len(h))
    np.add.at(x, i % len(x), a[:, None] * h + d[:, None] * highpass(h))
    return x

haar = np.ones(2) / np.sqrt(2)
r = np.sqrt(3)
d4 = np.array([1 + r, 3 + r, 3 - r, 1 - r]) / (4 * np.sqrt(2))
print("D4 = db2", np.allclose(d4, pywt.Wavelet("db2").rec_lo))

noise = np.random.default_rng(0).normal(size=64)
step = np.zeros(1024)
step[333:777] = 1
for name, h in (("Haar", haar), ("D4", d4)):
    a, d = dwt(noise, h)
    error = np.abs(idwt(a, d, h) - noise).max()
    a, count = step, 0
    for level in range(7):
        a, d = dwt(a, h)
        count += np.sum(np.abs(d) > 1e-10)
    count += np.sum(np.abs(a) > 1e-10)
    print(f"{name}: error {error:.0e}, nonzero {count} of 1024")
```

```
D4 = db2 True
Haar: error 4e-16, nonzero 19 of 1024
D4: error 9e-16, nonzero 47 of 1024
```

BayesShrink와 위치를 옮겨 평균하는 방법은 PyWavelets로 구현한다. 경계는 뒤집어 이어 붙인다.

```python
import cv2
from skimage import data

def soft(c, t):
    return np.sign(c) * np.maximum(np.abs(c) - t, 0)

def bayes_shrink(y, wavelet, sigma, level=4):
    approx, *details = pywt.wavedec2(y, wavelet, level=level)
    out = [approx]
    for bands in details:
        var = [max(np.mean(c ** 2) - sigma ** 2, 1e-9) for c in bands]
        out.append(tuple(soft(c, sigma ** 2 / np.sqrt(v))
                         for c, v in zip(bands, var)))
    return pywt.waverec2(out, wavelet)[:y.shape[0], :y.shape[1]]

def shift_average(y, wavelet, sigma, n=8):
    h, w = y.shape
    out = np.zeros(y.shape)
    for i in range(n):
        for j in range(n):
            p = np.pad(y, ((i, 16), (j, 16)), mode="reflect")
            out += bayes_shrink(p, wavelet, sigma)[i:i + h, j:j + w]
    return out / n ** 2

def psnr(a, b):
    return 10 * np.log10(255 ** 2 / np.mean((a - b) ** 2))

x = data.camera().astype(float)
y = x + np.random.default_rng(0).normal(0, 25, x.shape)
diagonal = pywt.dwt2(y, "sym8")[1][2]
print(f"estimated sigma {np.median(np.abs(diagonal)) / 0.6745:.1f}")
blur = [psnr(cv2.GaussianBlur(y, (0, 0), s), x)
        for s in np.arange(0.5, 4, 0.1)]
print(f"noisy {psnr(y, x):.1f} dB, best Gaussian {max(blur):.1f} dB")
for name in ("haar", "sym8"):
    print(f"{name}: BayesShrink {psnr(bayes_shrink(y, name, 25), x):.1f} dB,",
          f"64 shifts {psnr(shift_average(y, name, 25), x):.1f} dB")
```

```
estimated sigma 25.8
noisy 20.2 dB, best Gaussian 27.3 dB
haar: BayesShrink 27.0 dB, 64 shifts 28.7 dB
sym8: BayesShrink 27.7 dB, 64 shifts 28.3 dB
```

마지막은 정수 lifting과, Haar 변환을 pixel unshuffle로 계산하는 코드이다.

```python
def lift(x):
    even, odd = x[::2], x[1::2]
    d = odd - (even + np.append(even[1:], even[-1])) // 2
    a = even + (np.insert(d[:-1], 0, d[0]) + d + 2) // 4
    return a, d

def unlift(a, d):
    even = a - (np.insert(d[:-1], 0, d[0]) + d + 2) // 4
    odd = d + (even + np.append(even[1:], even[-1])) // 2
    return np.stack([even, odd], axis=1).ravel()

row = data.camera()[100].astype(int)
print("5/3 exact", np.array_equal(unlift(*lift(row)), row))

def unshuffle(x):
    h, w = x.shape
    return x.reshape(h // 2, 2, w // 2, 2).transpose(1, 3, 0, 2) \
            .reshape(4, h // 2, w // 2)

K = np.array([[1, 1, 1, 1], [1, 1, -1, -1],
              [1, -1, 1, -1], [1, -1, -1, 1]]) / 2
LL, details = pywt.dwt2(x, "haar", mode="periodization")
same = np.tensordot(K, unshuffle(x), axes=1)
print("K K^T = I", np.allclose(K @ K.T, np.eye(4)))
print("Haar = K * unshuffle", np.allclose(same, np.stack([LL, *details])))
```

```
5/3 exact True
K K^T = I True
Haar = K * unshuffle True
```

## 모델을 만들 때 주의할 점

Downsampling을 Haar 변환으로 바꾸면 정보를 버리지 않는다. 그런데 위의 코드처럼 Haar 변환은 pixel unshuffle 뒤에 고정된 4×4 직교 행렬을 곱한 것이다. 바로 뒤에 1×1 합성곱이 있으면 pixel unshuffle을 쓴 모델도 같은 함수를 표현할 수 있다. 두 방법의 성능을 비교할 때는 표현력이 아니라 초기값과 대역을 나누어 처리하는 구조의 차이로 보아야 한다.

$$a$$만 다음 층으로 넘기면 aliasing이 남는다. Haar의 LL은 2×2 average pooling의 두 배이다. 주파수가 0.3, 0.35, 0.4인 성분이 저역 필터를 통과하는 비율은 Haar가 0.59, 0.45, 0.31이고 CDF 9/7이 0.55, 0.26, 0.07이다. 가는 무늬가 있는 영상에서는 긴 필터가 낫다.

작은 결함을 찾는 모델에서는 위치에 따른 변화도 확인해야 한다. 값이 1인 2×2 결함을 Haar 변환하면 격자에 맞을 때 LL이 2이고, 가로나 세로로 한 화소 어긋나면 1, 두 방향 모두 어긋나면 0.5이다. 같은 결함의 응답이 네 배까지 다르다. 2×2 average pooling도 같다. 입력을 한 화소씩 옮겨 네 번 추론하고 점수의 최댓값을 비교하면 이 영향을 확인할 수 있다.

직교 wavelet 계수로 계산한 L2 손실은 화소로 계산한 L2 손실과 같다. 대역마다 가중치를 다르게 주지 않으면 추가할 이유가 없다. L1 손실은 회전하면 값이 달라지므로 같지 않다.

양자화할 모델에서는 값의 범위에 주의한다. 직교 필터의 LL은 단계마다 최댓값이 두 배가 된다. 8비트 영상을 3단계 변환하면 LL의 범위는 0~2040이고, 고역 계수는 대부분 0에 가깝다. 하나의 scale로 양자화하면 고역의 정보가 없어지므로 대역마다 scale을 따로 정하거나 LL을 평균으로 정규화해야 한다.

Receptive field를 넓히는 데에도 쓸 수 있다. MWCNN은 U-Net의 pooling과 upsampling을 wavelet 변환과 역변환으로 바꾼 복원 모델이다. 크기를 줄일 때 버리는 값이 없고, 단계가 하나 늘 때마다 3×3 합성곱이 입력에서 차지하는 범위가 두 배가 된다. 대신 채널이 네 배로 늘어나므로 바로 뒤의 합성곱으로 채널을 줄인다.

## 정리

Wavelet 변환은 두 필터로 신호를 나누고 두 칸에 하나씩만 남기는 계산을 반복한 것이다. 완전 복원 조건과 vanishing moment 조건만으로 D4 필터의 값이 정해진다. 에지가 있는 영상에서는 큰 계수가 에지 주변에만 있으므로 같은 수의 계수로 푸리에 변환보다 작은 오차를 얻는다. 위치에 따라 계수가 달라지는 것이 단점이고, 여러 위치의 결과를 평균하면 줄어든다.

다음 글부터는 화소에 직접 적용하는 필터를 다룬다.

## 참고 문헌

- S. G. Mallat, A Theory for Multiresolution Signal Decomposition: The Wavelet Representation, IEEE Transactions on Pattern Analysis and Machine Intelligence 11(7), 674-693, 1989
- I. Daubechies, Orthonormal Bases of Compactly Supported Wavelets, Communications on Pure and Applied Mathematics 41(7), 909-996, 1988
- D. L. Donoho, I. M. Johnstone, Ideal Spatial Adaptation by Wavelet Shrinkage, Biometrika 81(3), 425-455, 1994
- R. R. Coifman, D. L. Donoho, Translation-Invariant De-Noising, Wavelets and Statistics, Lecture Notes in Statistics 103, Springer, 1995
- W. Sweldens, The Lifting Scheme: A Construction of Second Generation Wavelets, SIAM Journal on Mathematical Analysis 29(2), 511-546, 1998
- S. G. Chang, B. Yu, M. Vetterli, Adaptive Wavelet Thresholding for Image Denoising and Compression, IEEE Transactions on Image Processing 9(9), 1532-1546, 2000
- A. Skodras, C. Christopoulos, T. Ebrahimi, The JPEG 2000 Still Image Compression Standard, IEEE Signal Processing Magazine 18(5), 36-58, 2001
- L. Dinh, D. Krueger, Y. Bengio, NICE: Non-linear Independent Components Estimation, ICLR Workshop, 2015, [arXiv 1410.8516](https://arxiv.org/abs/1410.8516)
- P. Liu, H. Zhang, K. Zhang, L. Lin, W. Zuo, Multi-level Wavelet-CNN for Image Restoration, CVPR Workshops, 2018, [arXiv 1805.07071](https://arxiv.org/abs/1805.07071)
