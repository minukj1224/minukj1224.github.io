---
layout: post
title: "[영상처리] 합성곱 정리"
date: 2023-02-18 21:11:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Frequency Analysis
  - Convolution
excerpt: "합성곱이 주파수에서 곱셈이 되는 이유를 유도하고 FFT로 계산할 때 필요한 padding을 구했다. 학습된 ResNet-50에서 합성곱 층의 norm을 계산하고, 위상 상관으로 두 사진의 이동도 구했다."
math: true
redirect_from:
  - /영상처리/2026/01/17/Convolution-Theorem/
---

## 소개

사진에 61×61 평균 필터를 적용하려면 픽셀마다 3,721개의 값을 더해야 한다. 합성곱 정리를 사용하면 사진과 필터를 각각 FFT로 변환해 곱한 다음 역변환하면 된다. 아래는 이 방법의 결과와 `cv2.filter2D`의 결과를 비교한 것이다.

{% include plot.html src="convolution/wrap" w=736 h=215 mw=350 mh=400 alt="고양이 사진, FFT를 곱해 흐리게 만든 결과, filter2D의 결과, 두 결과의 차이. 차이는 네 가장자리에만 있다" text="61×61 평균 필터를 적용한 결과와 차이. 파란색은 FFT의 결과가 더 밝은 곳, 주황색은 더 어두운 곳이다." %}

안쪽은 같지만 가장자리 30픽셀은 다르다. FFT의 결과에서 위쪽 가장자리가 밝은 것은 사진 아래에 있는 흰 꼬리가 섞였기 때문이다. 이 글에서는 합성곱 정리를 유도하고 이 차이가 생기는 조건과 없애는 방법을 계산한다. 확인한 내용은 다음과 같다.

1. DFT를 곱하면 영상의 반대쪽 끝이 이어진 원형 합성곱이 된다. kernel의 폭이 $$K$$이면 달라지는 열은 $$K-1$$개뿐이고, 0을 $$K-1$$픽셀 붙이면 보통의 합성곱과 같아진다.
2. 연산량으로 계산하면 7×7보다 큰 kernel은 FFT가 유리하지만 OpenCV에서 잰 시간으로 추정하면 17×17 부근이 분기점이다. PyTorch의 31×31 depthwise 합성곱은 CPU에서 FFT보다 46배 오래 걸렸다.
3. 합성곱 층의 norm은 weight를 행렬로 펼쳐 구한 norm의 1배에서 $$K$$배 사이이다. 학습된 ResNet-50의 3×3 층 16개에서는 1.7배에서 2.8배였다.
4. 두 사진이 어긋난 거리는 스펙트럼의 위상으로 구할 수 있다. 다른 사진이 겹쳐 있어도 위치를 찾았고, 겹친 사진이 없을 때의 오차는 0.012픽셀이었다.

## 합성곱

필터가 선형이고 위치에 따라 달라지지 않는다고 가정하면 계산식이 하나로 정해진다. $$n=0$$에서만 1이고 나머지에서 0인 신호를 $$\delta[n]$$이라고 한다. 모든 신호는 $$\delta$$를 옮긴 신호의 합이다.

$$x[n]=\sum_mx[m]\,\delta[n-m]$$

$$\delta[n]$$을 입력했을 때의 출력을 $$h[n]$$이라고 한다. 위치에 따라 달라지지 않으므로 $$\delta[n-m]$$의 출력은 $$h[n-m]$$이고, 선형이므로 전체 출력은 이들을 $$x[m]$$배해 더한 값이다.

$$y[n]=\sum_mx[m]\,h[n-m]$$

이 합이 합성곱이고 $$y=x*h$$로 쓴다. $$x$$의 길이가 $$N$$, $$h$$의 길이가 $$K$$이면 $$y$$의 길이는 $$N+K-1$$이다. $$x=(1,2,3,4)$$와 $$h=(1,2,1)$$로 계산한다.

$$\begin{aligned}y[0]&=1\cdot1=1\\[2pt]y[1]&=1\cdot2+2\cdot1=4\\[2pt]y[2]&=1\cdot1+2\cdot2+3\cdot1=8\\[2pt]y[3]&=2\cdot1+3\cdot2+4\cdot1=12\\[2pt]y[4]&=3\cdot1+4\cdot2=11\\[2pt]y[5]&=4\cdot1=4\end{aligned}$$

딥러닝의 합성곱 층과 `cv2.filter2D`는 kernel을 뒤집지 않는다.

$$y[n]=\sum_mw[m]\,x[n+m]$$

이 계산은 상관(correlation)이고 $$h[m]=w[-m]$$인 합성곱과 같다. 학습하는 kernel은 뒤집혀 있어도 문제가 없지만, 정해진 kernel을 층에 넣거나 층을 FFT로 바꿀 때는 뒤집어야 한다.

합성곱은 순서를 바꾸어도 되고 묶는 방법을 바꾸어도 된다. 활성화 함수 없이 이어진 3×3 층 두 개는 두 kernel을 합성곱한 5×5 kernel 하나와 같다.

## 합성곱 정리

연속 신호 $$x(s)$$와 $$h(s)$$의 합성곱을 변환한다.

$$\begin{aligned}Y(u)&=\int\left(\int x(s)\,h(t-s)\,ds\right)e^{-i2\pi ut}\,dt\\[4pt]&=\int x(s)\left(\int h(t-s)\,e^{-i2\pi ut}\,dt\right)ds\\[4pt]&=\int x(s)\,e^{-i2\pi us}\,H(u)\,ds=X(u)\,H(u)\end{aligned}$$

둘째 줄은 적분의 순서를 바꾼 것이고, 셋째 줄은 [푸리에 변환](/영상처리/2023/01/15/Fourier-Transform/)에서 구한 이동의 성질이다. 적분을 합으로 바꾸면 픽셀 신호에서도 같은 식이 된다.

$$\begin{aligned}X_s(u)&=\sum_nx[n]\,e^{-i2\pi un}\\[4pt]Y_s(u)&=X_s(u)\,H_s(u)\end{aligned}$$

합성곱은 이웃한 픽셀을 섞는 계산이지만 주파수에서는 같은 주파수의 값끼리 곱하는 계산이다. 필터는 주파수마다 크기를 $$\vert H_s(u)\vert$$배로 바꾸고 위상을 옮긴다. 입력에 없던 주파수는 만들지 않는다.

반대로 두 신호를 픽셀마다 곱하면 주파수에서 합성곱이 된다. $$x[n]\,z[n]$$의 DFT는 다음과 같다.

$$\frac1N\sum_{j=0}^{N-1}X[j]\,Z[(k-j)\bmod N]$$

[이산 푸리에 변환](/영상처리/2023/02/02/DFT/)에서 Hann window를 곱한 DFT를 이웃한 세 값으로 계산한 것이 이 식이다. Hann window의 DFT는 $$Z[0]=N/2$$, $$Z[\pm1]=-N/4$$만 0이 아니다. 픽셀마다 값을 곱하는 계산은 새로운 주파수를 만든다. ReLU도 픽셀마다 0이나 1을 곱하는 것과 같으므로 합성곱 층이 만들 수 없는 주파수를 만든다.

## 원형 합성곱

DFT는 $$X_s(u)$$를 $$u=k/N$$에서 계산한 값이므로 $$X[k]H[k]=Y_s(k/N)$$이다. [이산 푸리에 변환](/영상처리/2023/02/02/DFT/)에서 주파수를 $$1/N$$ 간격으로 뽑아 역변환하면 신호가 $$N$$픽셀마다 반복되어 더해진다는 것을 구했다.

$$\begin{aligned}&\frac1N\sum_{k=0}^{N-1}X[k]\,H[k]\,e^{i2\pi kn/N}\\[4pt]&=\sum_{m=-\infty}^{\infty}y[n+mN]\end{aligned}$$

$$y$$의 길이는 $$N+K-1$$이므로 $$N$$을 넘는 $$K-1$$개의 값이 앞으로 돌아와 더해진다.

{% include plot.html src="convolution/circular" w=736 h=190 mw=350 mh=230 alt="선형 합성곱 1, 4, 8, 12, 11, 4에서 뒤의 11과 4가 앞의 1과 4에 더해져 길이 4의 원형 합성곱 12, 8, 8, 12가 된다" text="길이 4의 DFT를 곱한 결과. 길이 6인 합성곱의 뒤쪽 두 값이 앞의 두 값에 더해진다." %}

앞의 예를 DFT로 계산한다. $$x$$의 DFT는 $$(10,-2+2i,-2,-2-2i)$$이고, 0을 하나 붙인 $$(1,2,1,0)$$의 DFT는 $$(4,-2i,0,2i)$$이다. 곱은 $$(40,\,4+4i,\,0,\,4-4i)$$이고 역변환하면 $$(12,8,8,12)$$이다. 그림의 아래 줄과 같다. 이렇게 신호의 끝과 처음이 이어진 합성곱을 원형 합성곱이라고 한다.

$$\sum_{j=0}^{N-1}x[j]\,h[(n-j)\bmod N]$$

두 신호의 뒤에 0을 붙여 길이를 $$M$$으로 늘리면 겹치는 값이 줄어든다. 필요한 길이는 어떤 출력을 사용하는지에 따라 다르다.

- 합성곱 전체를 구하려면 $$M\ge N+K-1$$이다.
- 가운데 $$N$$개만 필요하면 앞의 $$(K-1)/2$$개는 버리므로 $$M\ge N+(K-1)/2$$이면 된다.
- 0을 붙이지 않아도 $$N-K+1$$개의 값은 정확하다.

맨 앞의 예는 셋째 경우이다. $$K=61$$이어서 네 가장자리의 30픽셀, 전체의 24%가 달라졌다. 이 부분에서 `filter2D`와의 차이는 rms로 23.2이고 안쪽의 차이는 10⁻¹² 이하이다. `filter2D`는 가장자리를 거울처럼 접어서 채운다. FFT로 같은 결과를 얻으려면 이 방법으로 먼저 영상을 늘린 뒤 셋째 경우처럼 정확한 부분만 남기면 된다.

## 파동과 순환 행렬

원형 합성곱은 $$T_{nj}=h[(n-j)\bmod N]$$인 행렬의 곱이다. 각 행은 위의 행을 한 칸 옮긴 것이다. 파동 $$\phi_k[n]=e^{i2\pi kn/N}$$을 곱한다.

$$\begin{aligned}(T\phi_k)[n]&=\sum_{j}h[j]\,e^{i2\pi k(n-j)/N}\\[4pt]&=e^{i2\pi kn/N}\sum_jh[j]\,e^{-i2\pi kj/N}\\[4pt]&=H[k]\,\phi_k[n]\end{aligned}$$

파동은 모양이 그대로이고 $$H[k]$$배만 된다. 고유벡터는 kernel과 관계없이 항상 파동이고 고유값이 kernel의 DFT이다. DFT 행렬 $$F$$로 쓰면 다음과 같다.

$$T=F^{-1}\,\mathrm{diag}(H[0],\ldots,H[N-1])\,F$$

$$F/\sqrt N$$은 벡터의 크기를 바꾸지 않으므로 $$T$$의 특이값은 $$\vert H[k]\vert$$이고, 필터가 입력을 키우는 최대 비율은 $$\max_k\vert H[k]\vert$$이다. 전치 행렬 $$T^T$$는 kernel을 뒤집은 합성곱이고 고유값이 $$H[k]^*$$이다. 합성곱의 역전파와 transposed convolution이 이 계산이다.

## 합성곱 층의 Norm

채널이 여러 개인 층에도 같은 방법을 적용한다. 출력 채널이 $$c_o$$개, 입력 채널이 $$c_i$$개이고, kernel의 위치 $$(a,b)$$에 있는 weight를 $$c_o\times c_i$$ 행렬 $$A[a,b]$$로 쓴다. $$N\times N$$ 특징맵의 원형 합성곱은 주파수마다 행렬을 하나씩 곱하는 계산이다.

$$\hat A[k,l]=\sum_{a,b}A[a,b]\,e^{-i2\pi(ka+lb)/N}$$

층 전체의 특이값은 모든 $$(k,l)$$에서 구한 $$\hat A[k,l]$$의 특이값을 모은 것이다. Sedghi 등이 2019년에 이 방법으로 합성곱 층의 특이값을 계산했다. norm은 그중 가장 큰 값이다.

GAN에서 많이 쓰는 spectral normalization은 weight를 $$c_o\times c_iK^2$$ 행렬 $$\bar A$$로 펼쳐 norm을 구한다. 두 norm의 관계를 계산한다. $$e^{-i2\pi(ka+lb)/N}$$을 곱한 단위행렬 $$K^2$$개를 세로로 쌓은 행렬을 $$E$$라고 하면 $$\hat A[k,l]=\bar AE$$이고 $$E^HE=K^2I$$이다. $$E$$는 벡터의 크기를 $$K$$배로 만드므로 상한이 나온다.

$$\Vert\hat A[k,l]\Vert\le K\,\Vert\bar A\Vert$$

하한은 에너지 등식으로 구한다. 크기가 1인 벡터 $$q$$를 왼쪽에 곱하고 모든 주파수에서 평균한다.

$$\begin{aligned}\frac1{N^2}\sum_{k,l}\Vert q^T\hat A[k,l]\Vert^2&=\sum_{a,b}\Vert q^TA[a,b]\Vert^2\\[4pt]&=\Vert q^T\bar A\Vert^2\end{aligned}$$

$$q$$를 오른쪽이 $$\Vert\bar A\Vert^2$$이 되는 방향으로 놓는다. 평균이 $$\Vert\bar A\Vert^2$$이므로 이보다 작지 않은 주파수가 있다.

$$\Vert\bar A\Vert\le\max_{k,l}\Vert\hat A[k,l]\Vert\le K\,\Vert\bar A\Vert$$

3×3 평균 필터는 펼친 행렬의 norm이 1/3이고 실제 norm은 주파수 0에서 1이므로 상한인 3배에 해당한다. Sobel filter는 3.46과 8로 2.3배이다. ImageNet으로 학습한 ResNet-50의 3×3 층에서도 비율을 계산했다.

{% include plot.html src="convolution/norm" w=736 h=280 mw=350 mh=280 alt="ResNet-50의 3x3 합성곱 층 16개에서 실제 norm을 펼친 행렬의 norm으로 나눈 값. 1.7에서 2.8 사이이고 모두 난수 층의 값 1.5보다 크다" text="ResNet-50의 3×3 층 16개에서 계산한 비율. 주황 선은 난수로 만든 256채널 층의 값이다." %}

비율은 1.70에서 2.82 사이이고 중앙값은 2.4이다. 정규분포 난수로 만든 층은 1.5이다. 16개 중 11개에서 주파수 0의 norm이 가장 컸다. 학습된 층에 낮은 주파수를 키우는 kernel이 많아 평균 필터에 가까워졌기 때문으로 보인다.

실제 층은 가장자리에 0을 붙인다. 이 계산은 더 큰 원형 합성곱의 행렬에서 일부 행과 열만 남긴 것이므로 norm이 더 커지지 않는다.

## 계산량

$$K\times K$$ kernel을 직접 계산하면 픽셀마다 곱셈과 덧셈이 $$2K^2$$번 필요하다. FFT의 연산량은 [FFT 알고리즘](/영상처리/2023/02/12/FFT/)에서 구한 $$5N\log_2N$$으로 계산한다. $$M\times M$$ 영상은 $$N=M^2$$이고 실수이므로 절반이다.

$$\frac12\cdot5M^2\log_2M^2=5M^2\log_2M$$

kernel의 변환을 미리 구해 두면 변환과 역변환을 한 번씩 하고, 복소수 $$M^2/2$$개를 곱한다. 복소수 곱셈 하나는 실수 연산 6번이다. 픽셀마다 필요한 연산은 다음과 같다.

$$10\log_2M+3$$

kernel의 크기가 들어 있지 않다. $$M=1024$$이면 103번이고 $$2K^2=103$$이 되는 크기는 $$K=7.2$$이다. CPU 스레드 하나로 실제 시간을 쟀다.

{% include plot.html src="convolution/time" w=736 h=320 mw=350 mh=620 alt="kernel 크기에 따른 계산 시간. filter2D는 13픽셀부터 일정하고, PyTorch의 depthwise 합성곱은 15픽셀에서 갑자기 느려진다. FFT의 시간은 kernel 크기와 관계없이 일정하다" text="kernel 크기에 따른 시간. 왼쪽의 FFT는 SciPy, 오른쪽의 FFT는 torch.fft로 계산했고 kernel을 변환하는 시간도 넣었다. 세로축은 로그 눈금이다." %}

`cv2.filter2D`는 11×11에서 5.2 ms이고 13×13에서 16.1 ms이다. OpenCV의 코드를 보면 `float32` 영상에서 kernel의 픽셀 수가 130 이상일 때 DFT로 계산하도록 되어 있다. 그 뒤로는 시간이 일정하다. SciPy로 직접 만든 FFT 합성곱은 12.5 ms이다. 직접 계산의 시간이 $$K^2$$에 비례한다고 보면 17×17 부근까지는 직접 계산이 더 빠르다. 연산량으로 구한 7×7보다 큰 것은 연속한 픽셀을 한꺼번에 곱하는 계산이 CPU에 잘 맞기 때문으로 보인다.

PyTorch에서는 56×56 크기의 96채널 특징맵에 depthwise 합성곱을 적용했다. 13×13은 1.3 ms인데 15×15는 31.8 ms로 25배이다. 연산량은 1.33배만 늘었으므로 kernel의 크기에 따라 사용하는 구현이 달라지는 것으로 보인다. 31×31에서는 154 ms이고 FFT로 계산하면 3.3 ms이다.

영상 전체를 한 번에 변환할 필요는 없다. $$M\times M$$ 블록으로 나누고 0을 붙이지 않은 채 계산하면 블록마다 가로와 세로로 $$M-K+1$$개의 값이 정확하다. 이웃한 블록을 $$K-1$$픽셀 겹치면 빠지는 픽셀이 없다. overlap-save라고 하는 방법이고, 출력 픽셀마다 필요한 연산은 다음과 같다.

$$\left(10\log_2M+3\right)\left(\frac M{M-K+1}\right)^2$$

| 블록 $$M$$ | 64 | 128 | 256 | 512 | 1024 |
|---|---|---|---|---|---|
| $$K=15$$ | 103 | 92 | 93 | 98 | 106 |
| $$K=31$$ | 223 | 125 | 106 | 105 | 109 |
| $$K=63$$ | 64,512 | 275 | 145 | 120 | 117 |

직접 계산하면 $$K=15$$에서 450번, 31에서 1,922번, 63에서 7,938번이다. kernel보다 8배쯤 큰 블록이면 최솟값에 가깝다.

## 상관과 위상 상관

두 신호의 상관 $$c[d]=\sum_nx[n]\,y[n+d]$$는 $$x$$를 뒤집어 $$y$$와 합성곱한 것이다. 실수 신호를 뒤집으면 DFT가 켤레가 되므로 다음 식이 나온다.

$$C[k]=X[k]^*\,Y[k]$$

$$y$$가 $$x$$를 $$d_0$$픽셀 옮긴 신호이면 $$Y[k]=X[k]e^{-i2\pi kd_0/N}$$이다.

$$C[k]=\vert X[k]\vert^2e^{-i2\pi kd_0/N}$$

이 값을 역변환하면 $$d_0$$에서 가장 크므로 이동한 거리를 알 수 있다. $$C$$를 크기로 나누면 $$e^{-i2\pi kd_0/N}$$만 남고, 역변환은 $$d_0$$에서만 1인 신호이다. Kuglin과 Hines가 1975년에 제안한 위상 상관이다.

크기로 나누는 것이 언제 유리한지 계산한다. $$C$$에 가중치 $$G[k]$$를 곱한다고 놓는다. $$y$$에는 옮겨진 $$x$$ 외에 다른 성분이 섞여 있고 그 power spectrum을 $$S[k]$$라고 한다. $$d_0$$에서 더해지는 값은 $$\sum G\vert X\vert^2$$에 비례하고, 섞인 성분이 만드는 값의 분산은 $$\sum G^2\vert X\vert^2S$$에 비례한다. Cauchy-Schwarz 부등식을 쓴다.

$$\frac{\left(\sum_kG\,\vert X\vert^2\right)^2}{\sum_kG^2\,\vert X\vert^2S}\le\sum_k\frac{\vert X\vert^2}{S}$$

등호가 되는 조건은 $$G\propto1/S$$이다. 섞인 성분이 백색 잡음이면 $$S$$가 일정하므로 $$G=1$$, 즉 교차 상관이 가장 좋다. 유리에 비친 장면이나 앞을 가린 물체처럼 섞인 성분도 사진이면 [2차원 푸리에 변환](/영상처리/2023/02/15/2D-Fourier-Transform/)에서 본 것처럼 $$S$$가 $$\vert X\vert^2$$과 비슷한 모양이다. 이때는 $$G=1/\vert X\vert^2$$이고 위상 상관이 된다.

나무 사진의 같은 부분을 최대 20픽셀 옮겨 256×256 영상 두 장을 만들고, 한쪽에 백색 잡음이나 고양이 사진을 더했다. 나무 영상의 표준편차는 22이다. 조건마다 600번 반복해 오차가 1픽셀을 넘은 비율을 구했다.

| 더한 성분 | 표준편차 | 교차 상관 | 위상 상관 |
|---|---|---|---|
| 백색 잡음 | 40 | 0% | 0% |
| 백색 잡음 | 80 | 0% | 5.3% |
| 고양이 사진 | 40 | 6.3% | 0% |
| 고양이 사진 | 80 | 38.2% | 0% |

계산한 대로 섞인 성분에 따라 유리한 방법이 반대이다. 아래는 표준편차가 40인 고양이 사진을 더한 경우이다.

{% include plot.html src="convolution/shift" w=736 h=225 mw=350 mh=380 alt="나무 사진과, 이동한 뒤 고양이 사진이 겹친 나무 사진. 교차 상관은 넓게 퍼져 있고 가장 밝은 곳이 실제 위치와 다르다. 위상 상관은 실제 위치에 점 하나만 있다" text="두 사진과 상관의 값. 실제 이동은 주황 원의 위치인 가로 34, 세로 20픽셀이다. 위상 상관의 점은 보기 쉽게 키웠다." %}

교차 상관의 최댓값은 가로 -26, 세로 12픽셀로 틀렸고, 위상 상관의 최댓값은 정확하다.

정수보다 작은 이동은 남은 위상으로 구한다. 정수 이동을 맞추고 겹치는 부분만 잘라 $$C$$를 다시 계산하면 위상은 $$-2\pi(ud_x+vd_y)$$인 평면이다. 높은 주파수에는 alias와 잡음이 많으므로 0.2 cycles/pixel 이하에서만 크기를 가중치로 하여 평면을 맞춘다.

$$\min_{d_x,d_y}\sum_{u,v}\vert C\vert\left(\arg C+2\pi(ud_x+vd_y)\right)^2$$

$$d_x$$와 $$d_y$$로 미분하면 2×2 연립방정식이 된다. 나무 사진을 1/8로 줄이기 전에 자르는 위치를 바꾸어 1/8픽셀 단위로 이동한 두 장을 만들었다. 한쪽은 밝기를 0.6배로 낮추고 30을 더했고, 두 장에 모두 표준편차가 3인 잡음을 넣었다. 300번 반복한 오차의 rms이다.

| 방법 | 오차 (픽셀) |
|---|---|
| 위상 상관의 최댓값 위치 | 0.292 |
| 이웃한 두 값의 비율로 보정 | 0.085 |
| `cv2.phaseCorrelate` | 0.057 |
| 위상을 평면으로 맞춤 | 0.012 |

둘째 줄은 이산 푸리에 변환 글의 $$\beta=r/(1+r)$$이고, OpenCV는 최댓값 주변 5×5의 무게중심을 사용한다. 두 방법은 모든 주파수를 같은 비중으로 쓰기 때문에 잡음과 alias의 영향을 더 받는다.

## 구현

`cv2.filter2D`와 같은 결과를 FFT로 계산한다. 가장자리를 접어 $$K-1$$만큼 늘린 영상을 그대로 변환하고, 원형 합성곱에서 정확한 부분만 남긴다.

```python
import cv2
import numpy as np

x = np.array([1, 2, 3, 4])
h = np.array([1, 2, 1])
X, H = np.fft.fft(x), np.fft.fft(h, 4)
print("linear  ", np.convolve(x, h))
print("circular", np.fft.ifft(X * H).real)

def fft_filter2d(x, kernel):
    k = len(kernel)
    padded = np.pad(x, k // 2, mode="reflect")
    size = padded.shape
    X = np.fft.rfft2(padded)
    H = np.fft.rfft2(kernel[::-1, ::-1], size)
    return np.fft.irfft2(X * H, size)[k - 1:, k - 1:]

rng = np.random.default_rng(0)
img = rng.uniform(0, 255, size=(300, 400))
for k in (3, 31, 61):
    kernel = rng.normal(size=(k, k))
    diff = fft_filter2d(img, kernel) - cv2.filter2D(img, -1, kernel)
    print(f"K={k}: max difference {np.abs(diff).max():.0e}")
```

```
linear   [ 1  4  8 12 11  4]
circular [12.  8.  8. 12.]
K=3: max difference 7e-13
K=31: max difference 9e-12
K=61: max difference 2e-11
```

다음은 합성곱 층의 norm을 구하는 함수이다. 작은 층에서는 전체 행렬을 직접 만들어 특이값을 비교한다.

```python
def conv_norm(weight, n=32):
    """weight: (출력 채널, 입력 채널, K, K)"""
    A = np.fft.fft2(weight, (n, n)).transpose(2, 3, 0, 1)
    return np.linalg.svd(A, compute_uv=False).max()

def flat_norm(weight):
    return np.linalg.norm(weight.reshape(len(weight), -1), 2)

def full_matrix(weight, n):
    out_ch, in_ch = weight.shape[:2]
    cols = []
    for i in range(in_ch * n * n):
        x = np.zeros((in_ch, n, n))
        x.flat[i] = 1
        y = np.zeros((out_ch, n, n))
        for (o, c, a, b), w in np.ndenumerate(weight):
            y[o] += w * np.roll(x[c], (a, b), (0, 1))
        cols.append(y.ravel())
    return np.array(cols).T

small = rng.normal(size=(3, 2, 3, 3))
print(f"full matrix {np.linalg.norm(full_matrix(small, 8), 2):.6f}",
      f"by FFT {conv_norm(small, 8):.6f}")

sobel = np.array([[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]])
layers = {
    "3x3 mean": np.full((1, 1, 3, 3), 1 / 9),
    "Sobel": sobel[None, None],
    "random, 64 ch": rng.normal(size=(64, 64, 3, 3)) / 24,
}
for name, w in layers.items():
    print(f"{name:14s} flat {flat_norm(w):.2f}  conv {conv_norm(w):.2f}",
          f" ratio {conv_norm(w) / flat_norm(w):.2f}")
```

```
full matrix 8.190817 by FFT 8.190817
3x3 mean       flat 0.33  conv 1.00  ratio 3.00
Sobel          flat 3.46  conv 8.00  ratio 2.31
random, 64 ch  flat 1.33  conv 2.03  ratio 1.53
```

마지막은 두 영상의 이동을 구하는 함수이다. 난수로 만든 무늬를 8배 해상도에서 옮긴 뒤 줄여서 정답을 알고 있는 두 장을 만들었다.

```python
def cross_spectrum(a, b):
    w = [0.5 - 0.5 * np.cos(2 * np.pi * np.arange(n) / n) for n in a.shape]
    w = np.outer(*w)
    A = np.fft.fft2((a - a.mean()) * w)
    B = np.fft.fft2((b - b.mean()) * w)
    return A.conj() * B

def estimate_shift(a, b, limit=0.2):
    """b가 a에서 옮겨진 거리 (세로, 가로)"""
    h, w = a.shape
    C = cross_spectrum(a, b)
    corr = np.fft.ifft2(C / (np.abs(C) + 1e-9)).real
    dy, dx = np.unravel_index(corr.argmax(), corr.shape)
    dy, dx = int(dy), int(dx)
    dy, dx = dy - h * (dy > h // 2), dx - w * (dx > w // 2)
    # 정수 이동을 맞추고 겹치는 부분만 남긴다
    a = a[max(0, -dy):h - max(0, dy), max(0, -dx):w - max(0, dx)]
    b = b[max(0, dy):h - max(0, -dy), max(0, dx):w - max(0, -dx)]
    C = cross_spectrum(a, b)
    v = np.fft.fftfreq(a.shape[0])[:, None]
    u = np.fft.fftfreq(a.shape[1])[None]
    use = np.hypot(u, v) < limit
    f = np.stack(np.broadcast_arrays(v, u), axis=-1)[use]
    weight = np.abs(C[use])
    left = f.T @ (f * weight[:, None])
    right = f.T @ (weight * -np.angle(C[use]) / (2 * np.pi))
    return np.array([dy, dx]) + np.linalg.solve(left, right)

big = sum(s * cv2.GaussianBlur(rng.normal(size=(2400, 2400)), (0, 0), s)
          for s in (4, 8, 16, 32))
big = 128 + 40 * big / big.std()
for y, x in ((0, 3), (-20, 41), (123, -78)):
    a = big[200:2248, 200:2248]
    b = big[200 - y:2248 - y, 200 - x:2248 - x]
    a, b = [cv2.resize(i, (256, 256), interpolation=cv2.INTER_AREA)
            for i in (a, b)]
    a = a + rng.normal(0, 3, a.shape)
    b = 0.6 * b + 30 + rng.normal(0, 3, b.shape)
    dy, dx = estimate_shift(a, b)
    print(f"true {y / 8:8.3f} {x / 8:8.3f}  estimated {dy:8.3f} {dx:8.3f}")
```

```
true    0.000    0.375  estimated    0.004    0.376
true   -2.500    5.125  estimated   -2.496    5.121
true   15.375   -9.750  estimated   15.371   -9.750
```

## 모델을 만들 때 주의할 점

GFNet은 특징맵 전체를 FFT로 변환해 학습한 가중치를 곱한다. 특징맵과 크기가 같은 kernel의 원형 합성곱이므로 왼쪽 끝의 특징과 오른쪽 끝의 특징이 이웃처럼 섞인다. 가중치의 개수도 확인할 필요가 있다. 14×14 특징맵에서 채널마다 14×8개의 복소수, 실수로 224개를 학습하는데, 14×14 실수 kernel은 196개의 값으로 정해진다. 출력을 가중치로 미분한 행렬의 rank를 계산하면 196이고, 나머지 28개 방향으로는 가중치를 바꾸어도 출력이 같다.

큰 kernel을 쓰는 모델은 연산량이 아니라 배포할 환경의 시간으로 비교해야 한다. RepLKNet은 31×31 depthwise 합성곱을 사용한다. 위의 측정에서 PyTorch CPU의 시간은 13×13과 15×15 사이에서 25배 늘었다. 다른 엔진에서는 이 경계가 다를 수 있으므로 kernel을 정하기 전에 크기를 바꾸면서 층 하나의 시간을 재는 것이 좋다.

큰 영상을 타일로 나누어 추론할 때 필요한 겹침은 overlap-save와 같다. receptive field가 $$R$$픽셀이면 이웃한 타일을 $$R-1$$픽셀 겹치고 테두리의 $$(R-1)/2$$픽셀을 버린다. 계산량은 $$(M/(M-R+1))^2$$배가 된다. 3×3 합성곱 5층($$R=11$$)을 128×128 타일로 추론해 한 번에 추론한 결과와 비교했다. 겹치지 않으면 오차가 출력 표준편차의 35%이고, 8픽셀을 겹치면 1.7%, 10픽셀을 겹치면 0이다. attention, global pooling, instance normalization처럼 영상 전체를 사용하는 층이 있으면 겹침을 늘려도 같아지지 않는다.

층의 Lipschitz 상수를 제한하려고 spectral normalization을 쓴다면 앞에서 구한 비율을 고려해야 한다. PyTorch의 `spectral_norm`은 합성곱의 weight를 2차원으로 펼쳐 계산하므로 3×3 층의 실제 norm은 1이 아니라 최대 3이다. 층마다 2.4배씩 차이가 나면 10층에서 전체의 상한은 6,000배 넘게 달라진다. `conv_norm`으로 구한 값으로 나누면 이 차이를 없앨 수 있다. `n`이 클수록 주파수를 촘촘하게 확인한다.

`float32` FFT로 합성곱을 계산하면 오차의 크기가 영상 전체에서 비슷하다. 밝은 영역이 10,000이고 어두운 영역이 0.05인 영상에 9×9 Gaussian filter를 적용하면 어두운 영역의 상대 오차가 1%이다. 직접 계산하면 10⁻⁶ 이하이다. RAW나 HDR 영상처럼 값의 범위가 넓으면 직접 계산하거나 `float64`를 사용한다.

`estimate_shift`는 전처리 코드를 검사할 때도 쓸 수 있다. 나무 사진을 `x[::2, ::2]`와 `INTER_AREA`로 각각 절반으로 줄이면 두 결과는 0.25픽셀 어긋나야 한다. 측정한 값은 0.24픽셀이다. 학습과 배포의 resize가 다르거나 decoder의 업샘플링이 어긋났을 때 눈으로 구분하기 어려운 차이를 찾을 수 있다.

## 정리

선형이고 위치에 따라 달라지지 않는 필터는 합성곱이고, 합성곱은 주파수마다 $$H$$를 곱하는 계산이다. DFT를 곱한 결과는 영상의 양 끝이 이어진 원형 합성곱이므로 $$K-1$$픽셀을 늘리거나 버려야 한다. 원형 합성곱의 고유벡터가 파동이라는 성질로 합성곱 층의 norm을 구할 수 있고, 두 영상의 위상을 비교하면 어긋난 거리를 1픽셀보다 훨씬 작은 오차로 구할 수 있다.

필터를 주파수마다 곱하는 값으로 볼 수 있으므로 원하는 $$H$$를 먼저 정하고 필터를 만들 수도 있다. 다음 글에서는 주파수 영역에서 필터를 설계하고, 이때 생기는 ringing을 계산한다.

## 참고 문헌

- T. G. Stockham Jr., High-Speed Convolution and Correlation, AFIPS Spring Joint Computer Conference, 229-233, 1966
- C. D. Kuglin, D. C. Hines, The Phase Correlation Image Alignment Method, IEEE International Conference on Cybernetics and Society, 163-165, 1975
- H. Sedghi, V. Gupta, P. M. Long, [The Singular Values of Convolutional Layers](https://arxiv.org/abs/1805.10408), ICLR 2019
- T. Miyato, T. Kataoka, M. Koyama, Y. Yoshida, [Spectral Normalization for Generative Adversarial Networks](https://arxiv.org/abs/1802.05957), ICLR 2018
- Y. Rao, W. Zhao, Z. Zhu, J. Lu, J. Zhou, [Global Filter Networks for Image Classification](https://arxiv.org/abs/2107.00645), NeurIPS 2021
- X. Ding, X. Zhang, Y. Zhou, J. Han, G. Ding, J. Sun, [Scaling Up Your Kernels to 31x31: Revisiting Large Kernel Design in CNNs](https://arxiv.org/abs/2203.06717), CVPR 2022
