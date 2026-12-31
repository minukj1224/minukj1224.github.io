---
layout: post
title: "[영상처리] Total Variation"
date: 2024-01-09 23:19:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Total Variation
  - Denoising
  - Deblurring
excerpt: "화소 차이의 제곱 대신 절댓값을 줄이면 에지가 남는 이유를 계산하고, 밝은 영역의 대비가 얼마나 줄어드는지 유도했다. 쌍대 문제와 ADMM으로 푸는 방법, 흔들린 사진의 복원, 가중치를 정하는 방법을 정리했다."
math: true
redirect_from:
  - /영상처리/2026/02/24/Total-Variation/
---

## 소개

[Bilateral filter](/영상처리/2023/10/22/Edge-Preserving-Filters/)와 [non-local means](/영상처리/2023/12/02/Non-Local-Means/)는 화소마다 이웃의 가중 평균을 구한다. Total variation(TV)을 쓰는 방법은 영상 전체에 대한 식을 하나 세우고, 그 값을 가장 작게 하는 영상을 구한다. 식은 입력과의 차이에 인접한 화소끼리의 차이를 더한 것이다. 표준편차가 20인 잡음을 더한 고양이 사진에서 인접한 화소의 차이를 제곱해서 더한 결과와 절댓값으로 더한 결과를 비교했다.

{% include plot.html src="tv/hook" w=736 h=215 mw=350 mh=400 alt="잡음이 있는 고양이 사진을 두 가지 식으로 처리한 결과. 차이의 제곱을 쓴 결과는 윤곽이 흐리고 잡음이 얼룩으로 남아 있다. total variation의 결과는 눈의 윤곽이 또렷하고 털이 여러 개의 평평한 조각으로 나뉘어 있으며 수염이 보이지 않는다" text="PSNR은 앞의 세 장이 순서대로 22.5, 30.0, 32.8dB이다. 두 방법 모두 PSNR이 가장 높은 가중치를 썼다." %}

제곱을 쓰면 에지가 흐려지고 잡음이 얼룩으로 남는다. 절댓값을 쓰면 에지는 남지만 털처럼 밝기가 조금씩 변하는 곳이 평평한 조각으로 바뀌고 수염처럼 가는 선이 사라진다. 이 글에서는 이런 차이가 생기는 이유를 계산하고 식을 푸는 방법을 유도한다. 확인한 내용은 다음과 같다.

1. TV에는 에지의 높이만 들어가고 폭은 들어가지 않는다. 차이의 제곱은 폭에 반비례하므로 에지를 넓게 펴는 쪽이 유리하다.
2. 밝은 영역의 밝기는 $$\lambda$$에 둘레/넓이를 곱한 만큼 줄어든다. 폭이 $$w$$인 선은 $$2\lambda/w$$, 반지름이 $$r$$인 원은 $$2\lambda/r$$이다.
3. 흔들린 고양이 사진을 복원했을 때 PSNR은 Wiener filter가 35.7dB, TV가 39.2dB였다. TV는 흔들림 때문에 완전히 사라진 주파수도 일부 되돌린다.
4. 가장 좋은 $$\lambda$$는 잡음의 표준편차에 비례한다. 사진 두 장에서 $$0.8\sigma$$와 $$1.0\sigma$$ 사이였다.

## 차이의 제곱과 절댓값

입력을 $$y$$, 구하는 영상을 $$x$$라고 한다. 화소 $$i$$에서 오른쪽 화소와의 차이를 $$a_i$$, 아래쪽 화소와의 차이를 $$b_i$$라고 하고 둘을 묶어 $$\nabla x_i=(a_i,b_i)$$로 쓴다. TV는 이 벡터의 길이를 모두 더한 값이다.

$$\mathrm{TV}(x)=\sum_i\vert\nabla x_i\vert=\sum_i\sqrt{a_i^2+b_i^2}$$

방향과 관계없이 길이를 재므로 isotropic TV라고 부른다. 계산이 간단한 $$\vert a_i\vert+\vert b_i\vert$$를 더하는 방식은 anisotropic TV이다. Rudin, Osher, Fatemi가 1992년에 잡음 제거에 TV를 사용했고, 지금은 보통 다음 식으로 쓴다.

$$\hat x=\arg\min_x\ \frac12\sum_i(x_i-y_i)^2+\lambda\,\mathrm{TV}(x)$$

높이가 $$h$$이고 $$w$$화소에 걸쳐 일정하게 변하는 에지를 생각한다. 인접한 화소의 차이는 $$h/w$$이고 이런 차이가 $$w$$개 있다.

$$\begin{aligned}\sum\left(\frac hw\right)^2&=\frac{h^2}w\\[4pt]\sum\left\vert\frac hw\right\vert&=h\end{aligned}$$

높이가 100인 에지가 한 화소에서 변하면 제곱의 합은 10,000이고, 열 화소에 걸쳐 변하면 1,000이다. 제곱을 쓰면 에지를 넓게 펼수록 값이 작아진다. 절댓값의 합은 두 경우 모두 100이다. TV로는 폭을 구분하지 못하므로 에지의 모양은 입력과의 차이를 나타내는 첫 항이 정한다.

잡음은 두 식을 모두 크게 만든다. 화소마다 독립인 잡음의 표준편차가 $$\sigma$$이면 인접한 화소의 차이는 표준편차가 $$\sqrt2\sigma$$인 Gaussian이고, 절댓값의 평균은 여기에 $$\sqrt{2/\pi}$$를 곱한 $$2\sigma/\sqrt\pi$$이다. 가로와 세로를 더한 anisotropic TV는 화소마다 $$4\sigma/\sqrt\pi\approx2.26\sigma$$가 된다. 고양이 사진의 anisotropic TV는 화소당 7.1이었고 $$\sigma=20$$인 잡음을 더하면 46.9로 커졌다. 나무 사진에서는 2.7에서 45.8로 커졌다. TV를 줄이면 주로 잡음이 줄어드는 이유이다.

## 제곱을 쓰면 선형 필터가 된다

차이의 제곱을 쓴 식은 미분해서 바로 풀 수 있다. 인접한 화소의 차이를 구하는 연산을 행렬 $$D$$로 쓴다.

$$\begin{aligned}&\min_x\ \frac12\Vert x-y\Vert^2+\frac\lambda2\Vert Dx\Vert^2\\[4pt]&\Rightarrow\quad x-y+\lambda D^{\mathsf T}Dx=0\end{aligned}$$

영상이 주기적으로 반복된다고 하면 $$D$$는 주파수마다 정해진 수를 곱하는 연산이다. [미분 필터](/영상처리/2023/05/21/Derivative-Filters/)에서 구한 것처럼 (−1, 1)의 응답은 크기가 $$2\sin\pi u$$이므로 해는 다음과 같다.

$$X(u,v)=\frac{Y(u,v)}{1+4\lambda\,(\sin^2\pi u+\sin^2\pi v)}$$

영상의 내용과 관계없이 모든 위치에 같은 low-pass filter를 적용한다. $$\lambda=1$$이면 가장 높은 주파수 $$u=v=1/2$$이 1/9로 줄어든다. 이 식은 [Wiener filter](/영상처리/2023/09/22/Wiener-Filter/)에서 흐림이 없고 $$S_n/S_x=4\lambda(\sin^2\pi u+\sin^2\pi v)$$인 경우와 같다. 낮은 주파수에서는 $$4\pi^2\lambda\rho^2$$에 가까우므로 사진의 파워 스펙트럼을 $$1/\rho^2$$로 가정한 셈이다. 에지와 잡음에 같은 주파수가 들어 있으면 둘을 따로 처리할 수 없다.

## 1차원 신호에서 구한 해

절댓값은 0에서 미분할 수 없다. $$\vert s\vert$$의 기울기는 $$s$$가 양수이면 1, 음수이면 −1이고, $$s=0$$에서는 −1과 1 사이의 값을 모두 기울기로 볼 수 있다. 이 값을 subgradient라고 한다. 1차원 신호에서 $$\vert x_{i+1}-x_i\vert$$의 기울기를 $$p_i$$라고 하면 최소가 되는 조건은 다음과 같다.

$$x_i-y_i+\lambda\,(p_{i-1}-p_i)=0$$

$$x_{i+1}>x_i$$이면 $$p_i=1$$, $$x_{i+1}<x_i$$이면 $$p_i=-1$$이고, 두 값이 같으면 $$p_i$$는 −1과 1 사이의 값이다. 값이 $$c$$로 같은 화소가 $$a$$번째부터 $$b$$번째까지 $$w$$개 이어져 있을 때 이 조건을 모두 더하면 구간 안쪽의 $$p_i$$는 지워지고 양 끝만 남는다.

$$c=\frac1w\sum_{i=a}^by_i+\frac\lambda w\,(p_b-p_{a-1})$$

평평한 구간의 값은 입력의 평균에 양 끝의 부호로 정해지는 값을 더한 것이다.

| 구간의 높이 | $$p_{a-1}$$ | $$p_b$$ | 평균과의 차이 |
|---|---|---|---|
| 양쪽보다 높음 | 1 | −1 | $$-2\lambda/w$$ |
| 양쪽보다 낮음 | −1 | 1 | $$+2\lambda/w$$ |
| 증가하는 중간 | 1 | 1 | 0 |
| 감소하는 중간 | −1 | −1 | 0 |

구간 안에서는 입력을 평균하므로 잡음의 표준편차가 $$1/\sqrt w$$로 줄어든다. 대신 밝은 구간은 어두워지고 어두운 구간은 밝아진다. 폭이 좁을수록 많이 변하고, 변하는 양이 구간의 높이보다 크면 이웃한 구간과 합쳐져 사라진다.

{% include plot.html src="tv/signal" w=736 h=290 mw=350 mh=540 alt="계단과 경사가 있는 1차원 신호의 잡음 제거. 차이의 제곱을 쓴 결과는 평평한 곳에 잡음이 남고 계단의 모서리가 둥글다. total variation의 결과는 계단이 또렷하고 평평한 곳에 잡음이 거의 없지만 경사가 여러 개의 작은 계단으로 바뀐다" text="표준편차가 6인 잡음을 더한 신호. 두 방법 모두 원본과의 오차가 가장 작은 \(\lambda\)를 썼고, RMS 오차는 순서대로 3.8과 1.9이다." %}

경사가 있는 곳은 계단으로 바뀐다. 증가하기만 하거나 감소하기만 하는 신호의 TV는 처음 값과 끝 값의 차이이다. 매끄러운 경사와 계단의 TV가 같으므로 TV는 둘을 구분하지 않고, 잡음이 있으면 입력에 더 가까운 계단이 선택된다. 위 신호에서는 경사가 있는 60화소가 15개의 평평한 구간으로 바뀌었다. 이 현상을 staircasing이라고 한다. 고양이의 털이 여러 조각으로 나뉘어 보이는 것도 같은 이유이다.

## 둘레와 넓이의 비

2차원에서도 같은 방법으로 계산할 수 있다. 값이 같은 영역 $$R$$의 화소를 모두 더하면 안쪽의 항은 지워지고 경계의 항만 남는다. 영역이 주변보다 밝고 둘레가 $$P$$, 넓이가 $$A$$이면 영역의 값은 다음과 같다.

$$c=\frac1A\sum_{i\in R}y_i-\lambda\frac PA$$

폭이 $$w$$인 긴 띠의 둘레/넓이는 $$2/w$$이고, 반지름이 $$r$$인 원에서는 $$2\pi r/\pi r^2=2/r$$이다. Strong과 Chan은 2003년에 영역의 밝기가 변하는 양이 영역의 크기에 반비례하고 에지의 위치는 거의 바뀌지 않는다는 것을 증명했다.

{% include plot.html src="tv/loss" w=736 h=290 mw=350 mh=540 alt="밝은 막대의 폭과 밝은 원의 반지름에 따른 밝기 감소. 폭이나 반지름이 작을수록 많이 줄어들고, 계산한 값이 유도한 식의 곡선과 겹친다" text="높이가 100인 막대와 원에 \(\lambda=30\)을 적용한 결과. 점선은 유도한 식이다." %}

막대에서는 식과 정확히 같다. 원에서는 반지름이 5 이상이면 식과의 차이가 1보다 작고, 반지름이 3이면 식의 20보다 큰 23.4가 줄었다. 작은 원은 화소로 정확히 나타낼 수 없기 때문이다.

고양이 사진에는 $$\lambda=18$$을 썼다. 폭이 1화소인 선은 대비가 36, 3화소인 선은 12만큼 줄어든다. 한 화소 폭의 선은 주변과의 차이가 36보다 작으면 사라진다. 화소 하나로 된 점은 차이가 $$(2+\sqrt2)\lambda\approx61$$보다 커야 남는다. 수염과 털이 없어진 이유이다. 영역의 모양도 바뀐다. 한 변이 20화소이고 높이가 100인 정사각형에 $$\lambda=30$$을 적용하면 변의 가운데는 94가 되는데 네 모서리는 70에서 82까지 줄어든다. 둘레에 비해 넓이가 작은 부분이 더 많이 줄어들어 모서리가 둥글어진다.

## 쌍대 문제로 풀기

절댓값이 있어서 원래 식은 한 번의 계산으로 풀 수 없다. 벡터 $$g$$의 길이는 길이가 1 이하인 벡터 $$p$$와 내적한 값 가운데 가장 큰 값이다.

$$\vert g\vert=\max_{\vert p\vert\le1}\ p\cdot g$$

화소마다 $$p_i$$를 하나씩 두면 절댓값이 없는 식이 된다.

$$\min_x\max_{\vert p_i\vert\le1}\ \frac12\Vert x-y\Vert^2+\lambda\sum_ip_i\cdot\nabla x_i$$

둘째 항은 $$\lambda\,x\cdot D^{\mathsf T}p$$로 쓸 수 있으므로 $$p$$를 고정하고 $$x$$로 미분하면 $$x=y-\lambda D^{\mathsf T}p$$이다. 이 값을 대입한다.

$$\begin{aligned}&\frac{\lambda^2}2\Vert D^{\mathsf T}p\Vert^2+\lambda\,(y-\lambda D^{\mathsf T}p)\cdot D^{\mathsf T}p\\[4pt]&=\lambda\,y\cdot D^{\mathsf T}p-\frac{\lambda^2}2\Vert D^{\mathsf T}p\Vert^2\\[4pt]&=\frac12\Vert y\Vert^2-\frac12\Vert y-\lambda D^{\mathsf T}p\Vert^2\end{aligned}$$

$$p$$는 이 값을 가장 크게 해야 하므로 $$\vert p_i\vert\le1$$이라는 조건에서 $$\Vert y-\lambda D^{\mathsf T}p\Vert^2$$을 가장 작게 하면 된다. 제곱으로만 된 식이라 gradient를 구할 수 있고, 조건은 화소마다 따로 맞추면 된다. $$p$$에 대한 gradient는 $$-\lambda D(y-\lambda D^{\mathsf T}p)=-\lambda Dx$$이다. 이 식의 이차항은 $$\frac{\lambda^2}2\Vert D^{\mathsf T}p\Vert^2$$이고, $$\Vert D^{\mathsf T}p\Vert^2$$은 $$\Vert p\Vert^2$$의 8배를 넘지 않는다. 앞에서 본 $$4(\sin^2\pi u+\sin^2\pi v)$$의 최댓값이 8이기 때문이다. 따라서 gradient의 반대 방향으로 $$1/(8\lambda^2)$$배만큼 움직이면 값이 항상 줄어든다.

$$\begin{aligned}x&=y-\lambda D^{\mathsf T}p\\[4pt]q&=p+\frac1{8\lambda}Dx\\[4pt]p_i&\leftarrow\frac{q_i}{\max(1,\vert q_i\vert)}\end{aligned}$$

마지막 줄은 길이가 1을 넘은 벡터를 1로 줄이는 투영이다. Chambolle이 2004년에 쌍대 문제로 푸는 방법을 제안했고, Beck과 Teboulle은 2009년에 이전 두 번의 $$p$$로 다음 위치를 예측해 더 빨리 수렴하게 했다. 쌍대 문제의 값과 최솟값의 차이는 반복 횟수 $$k$$에 대해 $$1/k$$로 줄어들고, 예측을 넣으면 $$1/k^2$$로 줄어든다.

언제 멈출지도 계산으로 정할 수 있다. 원래 식의 값에서 쌍대 문제의 값을 빼면 다음과 같다.

$$G=\lambda\sum_i\left(\vert\nabla x_i\vert-p_i\cdot\nabla x_i\right)$$

$$G$$는 해에서 0이고 다른 곳에서는 양수이다. 원래 식에 $$\frac12\Vert x-y\Vert^2$$이 들어 있으므로 $$\frac12\Vert x-\hat x\Vert^2\le G$$도 성립한다. 답을 몰라도 화소당 RMS 오차가 $$\sqrt{2G/N}$$보다 작다는 것을 알 수 있다. $$N$$은 화소의 수이다. 고양이 사진에서 10, 50, 200번 반복했을 때 이 값은 5.5, 1.1, 0.19였고 실제 오차는 1.7, 0.14, 0.007이었다.

## 흔들린 사진의 복원

흐림 $$h$$가 있으면 첫 항이 바뀐다.

$$\min_x\ \frac12\Vert h*x-y\Vert^2+\lambda\,\mathrm{TV}(x)$$

$$x$$에 합성곱이 적용되어 앞의 방법처럼 $$x$$를 바로 구할 수 없다. 기울기를 $$z=\nabla x$$라는 변수로 따로 두고 $$x$$와 $$z$$를 번갈아 구한다. 두 변수의 차이에 $$\frac\rho2\Vert\nabla x-z+u\Vert^2$$을 더하고, 남은 차이를 $$u$$에 더해 나간다. ADMM이라고 부르는 방법이며, Goldstein과 Osher가 2009년에 제안한 split Bregman도 이 문제에서는 같은 계산이다.

$$x$$를 구하는 단계는 모두 제곱이라 주파수마다 나눗셈으로 풀린다. $$D$$의 응답을 $$\hat D=(\hat D_x,\hat D_y)$$라고 하면 다음과 같다.

$$X=\frac{H^*Y+\rho\,\hat D^*\!\cdot(Z-U)}{\vert H\vert^2+\rho\,\vert\hat D\vert^2}$$

Wiener filter의 분모에서 $$S_n/S_x$$가 있던 자리에 $$\rho\vert\hat D\vert^2$$이 들어간 형태이다. $$z$$를 구하는 단계는 화소마다 따로 풀린다. $$g=\nabla x+u$$라고 하면 $$\lambda\vert z\vert+\frac\rho2\vert z-g\vert^2$$을 가장 작게 하는 $$z$$는 $$g$$와 방향이 같다. 길이를 $$s$$라고 하면 $$\lambda+\rho(s-\vert g\vert)=0$$에서 $$s=\vert g\vert-\lambda/\rho$$이고, 이 값이 음수이면 0이다.

$$z=\max\left(1-\frac\lambda{\rho\,\vert g\vert},\ 0\right)g$$

[Wavelet 변환](/영상처리/2023/03/25/Wavelet-Transform/)에서 계수에 적용한 soft threshold를 기울기에 적용한 것이다. 마지막으로 $$u\leftarrow g-z$$로 바꾼다. $$\rho$$는 답을 바꾸지 않고 수렴하는 속도만 바꾼다. 앞의 잡음 제거를 이 방법으로 풀면 20번 반복한 뒤의 RMS 오차가 $$\rho$$가 0.5, 2, 10일 때 각각 0.55, 0.20, 1.83이었다.

{% include plot.html src="tv/conv" w=736 h=300 mw=350 mh=300 alt="반복 횟수에 따라 식의 값이 최솟값에 가까워지는 정도. 투영 경사 하강법이 가장 느리고, 가속한 방법은 10번 이후부터 빨라지며, ADMM은 처음부터 가장 작다" text="고양이 사진의 잡음 제거(\(\sigma=20\), \(\lambda=18\))에서 식의 값과 최솟값의 상대 차이. ADMM은 \(\rho=1.8\)이다." %}

Wiener filter 글과 같은 조건으로 복원해 PSNR(dB)을 비교했다. 표준편차 2인 Gaussian 흐림과 가로 9화소의 흔들림이고 잡음의 표준편차는 1이다. TV의 $$\lambda$$는 원본과 비교해 고른 값으로, Gaussian 흐림에서 0.06, 흔들림에서 0.1이다.

| | 흐린 사진 | Wiener | TV |
|---|---|---|---|
| 고양이, Gaussian | 28.9 | 32.9 | 35.1 |
| 고양이, 흔들림 | 29.2 | 35.7 | 39.2 |
| 나무, Gaussian | 34.7 | 36.3 | 37.5 |
| 나무, 흔들림 | 35.7 | 38.4 | 42.1 |

{% include plot.html src="tv/deblur" w=736 h=215 mw=350 mh=400 alt="가로로 흔들린 고양이 사진을 복원한 결과. Wiener filter의 결과는 윤곽이 돌아왔지만 털에 잡음이 보인다. total variation의 결과는 잡음이 없고 윤곽이 더 또렷하며 수염 일부가 보인다" text="9화소 흔들린 고양이 사진의 복원. PSNR은 앞의 세 장이 순서대로 29.2, 35.7, 39.2dB이다." %}

원본의 스펙트럼을 그대로 넣은 Wiener filter는 네 경우에 33.4, 37.4, 36.5, 38.9dB였다. 선형 필터로 얻을 수 있는 가장 좋은 결과보다 TV가 높다. 선형 필터는 입력의 주파수마다 정해진 수를 곱하므로 $$H=0$$인 주파수를 복원할 수 없다. 9화소 흔들림에서는 가로 주파수 1/9, 2/9, 3/9, 4/9가 여기에 해당한다.

{% include plot.html src="tv/spec" w=736 h=290 mw=350 mh=290 alt="가로 주파수에 따른 복원 오차. Wiener filter의 오차는 1/9, 2/9, 3/9, 4/9에서 1에 가깝게 올라가고, total variation의 오차는 같은 주파수에서도 매끄럽게 이어지며 전체에서 더 작다" text="흔들린 고양이 사진의 복원 결과와 원본의 스펙트럼을 비교한 상대 오차. 1이면 그 주파수를 전혀 복원하지 못한 것이다. 점선은 \(H=0\)인 주파수이다." %}

TV의 오차는 이 네 주파수에서 0.35, 0.50, 0.71, 0.82이다. 사라진 주파수의 값을 입력에서 직접 얻은 것은 아니다. 에지 하나에는 모든 주파수가 정해진 비율로 들어 있어서, 남아 있는 주파수로 에지의 위치와 높이를 찾으면 나머지 주파수의 값도 정해진다. 사진에 평평한 영역과 에지가 많을 때 맞는 추정이고, 작은 무늬가 많은 곳에서는 맞는다는 보장이 없다.

## λ를 정하는 방법

밝기를 $$a$$배 하면 TV도 $$a$$배가 된다. 잡음을 $$\sigma$$로 나누고 $$\lambda/\sigma$$를 쓰면 결과도 $$\sigma$$로 나눈 것과 같으므로, 평평한 영역에 남는 잡음의 비율은 $$\lambda/\sigma$$만으로 정해진다. 잡음만 있는 영상에서 결과의 표준편차를 $$\sigma$$로 나눈 값은 다음과 같다.

| $$\lambda/\sigma$$ | 0.25 | 0.5 | 0.7 | 0.9 | 1.0 | 1.5 |
|---|---|---|---|---|---|---|
| 남은 잡음 | 0.61 | 0.32 | 0.17 | 0.08 | 0.05 | 0.01 |

$$\lambda=\sigma$$ 근처에서 평평한 영역의 잡음이 거의 없어지고, 더 키우면 대비만 줄어든다. 사진에서 PSNR이 가장 높은 $$\lambda$$도 고양이에서 0.8~0.9$$\sigma$$, 나무에서 0.9~1.0$$\sigma$$였다. 이때의 PSNR(dB)을 non-local means와 비교했다.

| 고양이, $$\sigma$$ | 10 | 20 | 30 |
|---|---|---|---|
| 차이의 제곱 | 33.1 | 30.0 | 28.4 |
| TV | 36.2 | 32.8 | 30.8 |
| Non-local means | 36.7 | 33.4 | 31.5 |

| 나무, $$\sigma$$ | 10 | 20 | 30 |
|---|---|---|---|
| 차이의 제곱 | 35.5 | 33.5 | 32.4 |
| TV | 39.8 | 36.7 | 35.2 |
| Non-local means | 40.1 | 36.5 | 34.6 |

털이 많은 고양이 사진에서는 TV가 0.5~0.7dB 낮고, 하늘과 눈이 넓은 나무 사진에서는 잡음이 클 때 TV가 더 높다.

TV를 인접한 화소의 차이가 Laplacian 분포를 따른다는 가정으로 해석하기도 한다. 차이의 절댓값의 평균을 $$m$$이라고 하면 이 해석에서 $$\lambda=\sigma^2/m$$이다. 고양이 사진은 $$m=3.6$$이므로 $$\sigma=20$$에서 $$\lambda=112$$가 되지만, anisotropic TV에서 실제로 가장 좋은 값은 16이었다. 인접한 차이가 서로 독립이라는 가정이 사진과 맞지 않기 때문으로 보인다. 이 해석은 식의 형태를 설명할 뿐이고 $$\lambda$$를 정하는 데는 쓸 수 없다.

Rudin 등은 $$\lambda$$를 직접 정하지 않고 입력과 결과의 차이(잔차)의 분산이 $$\sigma^2$$이 되게 했다. 이 조건으로 구한 $$\lambda$$는 고양이에서 1.74$$\sigma$$, 나무에서 1.27$$\sigma$$이고, PSNR은 31.2와 36.2dB로 가장 좋은 값보다 1.6dB와 0.5dB 낮다. [Non-local means](/영상처리/2023/12/02/Non-Local-Means/)에서 유도한 SURE로 이유를 설명할 수 있다. 화소당 잔차의 제곱을 $$r$$이라고 하면 다음과 같다.

$$\mathrm{MSE}\approx r-\sigma^2+\frac{2\sigma^2}N\sum_i\frac{\partial\hat x_i}{\partial y_i}$$

고양이 사진의 가장 좋은 $$\lambda$$에서 MSE는 34, $$r$$은 343으로 $$\sigma^2=400$$보다 작다. 결과에 잡음이 조금 남아 있으면 그만큼 잔차에서 빠지기 때문이다. 그래서 잔차의 분산을 $$\sigma^2$$에 맞추면 $$\lambda$$가 필요한 것보다 커진다.

1차원에서는 미분의 합을 바로 셀 수 있다. 폭이 $$w$$인 구간의 값은 입력 $$w$$개의 평균에 상수를 더한 것이므로 $$\partial\hat x_i/\partial y_i=1/w$$이고, 한 구간에서 더하면 1이다. 따라서 미분의 합은 평평한 구간의 수와 같다. Tibshirani와 Taylor가 2011년에 일반적인 형태로 증명한 결과이다. 200화소 신호로 확인하면 구간이 28개이고, 입력을 조금씩 바꿔 구한 미분의 합도 28.0이었다. 사진에서는 non-local means에서 쓴 방법대로 무작위 영상으로 추정했다.

{% include plot.html src="tv/lambda" w=736 h=290 mw=350 mh=540 alt="고양이와 나무 사진에서 가중치에 따른 실제 평균 제곱 오차와 SURE. 두 값이 거의 겹치고 0.9에서 1.05 사이에서 가장 작다. 잔차의 분산으로 정한 가중치는 두 사진 모두 이보다 크다" text="\(\sigma=20\)일 때 \(\lambda\)에 따른 MSE와 SURE. 점선은 잔차의 분산이 \(\sigma^2\)이 되는 \(\lambda\)이다." %}

SURE가 가장 작은 $$\lambda$$는 고양이에서 0.9$$\sigma$$, 나무에서 1.05$$\sigma$$이고, 이때의 MSE는 가장 작은 값과 0.2 이하로 차이가 났다.

## 구현

쌍대 문제를 푸는 코드이다. `grad_t`는 `grad`의 전치이고, 영상의 끝에서는 차이를 0으로 둔다. 오차의 상한도 함께 돌려준다.

```python
import numpy as np
from skimage import data, restoration

rng = np.random.default_rng(0)

def grad(x):
    return (np.diff(x, axis=1, append=x[:, -1:]),
            np.diff(x, axis=0, append=x[-1:]))

def grad_t(p, q):
    p, q = p.copy(), q.copy()
    p[:, -1], q[-1] = 0, 0
    return -np.diff(p, axis=1, prepend=0) - np.diff(q, axis=0, prepend=0)

def tv_denoise(y, lam, n=100):
    p = q = a = b = np.zeros_like(y)
    t = 1.0
    for _ in range(n):
        gx, gy = grad(y - lam * grad_t(a, b))
        u, v = a + gx / (8 * lam), b + gy / (8 * lam)
        m = np.maximum(1, np.hypot(u, v))
        u, v = u / m, v / m
        t2 = (1 + np.sqrt(1 + 4 * t * t)) / 2
        a, b = u + (t - 1) / t2 * (u - p), v + (t - 1) / t2 * (v - q)
        p, q, t = u, v, t2
    x = y - lam * grad_t(p, q)
    gx, gy = grad(x)
    gap = lam * np.sum(np.hypot(gx, gy) - p * gx - q * gy)
    return x, np.sqrt(2 * gap / y.size)

def psnr(a, b):
    return 10 * np.log10(255 ** 2 / np.mean((a - b) ** 2))

x = data.camera().astype(float)
y = x + rng.normal(0, 20, x.shape)
out, bound = tv_denoise(y, 18)
ref = restoration.denoise_tv_chambolle(y, 18, eps=1e-6, max_num_iter=1000)
print(f"PSNR {psnr(y, x):.2f} -> {psnr(out, x):.2f}")
print(f"skimage {psnr(ref, x):.2f}, "
      f"RMS difference {np.sqrt(np.mean((out - ref) ** 2)):.2f}, "
      f"bound {bound:.2f}")

bar = np.zeros((64, 200))
bar[:, 90:94] = 100
s = tv_denoise(bar, 30, 3000)[0]
print(f"bar {s[32, 92] - s[32, 10]:.1f}, "
      f"formula {100 - 2 * 30 / 4 - 30 / 90:.1f}")
```

```
PSNR 22.10 -> 29.51
skimage 29.52, RMS difference 0.13, bound 0.49
bar 84.7, formula 84.7
```

두 결과의 차이가 상한보다 작다. skimage의 `denoise_tv_chambolle`에서 `weight`는 이 글의 $$\lambda$$와 같다. 마지막 줄은 폭이 4화소이고 높이가 100인 막대의 결과이다. 식의 마지막 항은 폭이 90화소인 배경이 밝아지는 양이다.

흔들린 사진은 ADMM으로 복원한다.

```python
def tv_deblur(y, H, lam, rho, n=150):
    v, u = [np.exp(2j * np.pi * np.fft.fftfreq(s)) - 1 for s in y.shape]
    D = [u[None], v[:, None]]
    F, iF = np.fft.fft2, lambda a: np.fft.ifft2(a).real
    den = np.abs(H) ** 2 + rho * sum(np.abs(d) ** 2 for d in D)
    HY, r = np.conj(H) * F(y), np.zeros((2, *y.shape))
    w = r.copy()
    for _ in range(n):
        q = sum(np.conj(d) * F(a) for d, a in zip(D, r - w))
        X = (HY + rho * q) / den
        g = np.stack([iF(d * X) for d in D]) + w
        m = np.maximum(np.hypot(*g), 1e-12)
        r = np.maximum(1 - lam / rho / m, 0) * g
        w = g - r
    return iF(X)

k = np.zeros(x.shape)
k[0, np.arange(-4, 5)] = 1 / 9
H = np.fft.fft2(k)
y = np.fft.ifft2(H * np.fft.fft2(x)).real + rng.normal(0, 1, x.shape)
wiener = max(psnr(np.fft.ifft2(np.conj(H) * np.fft.fft2(y) /
                               (np.abs(H) ** 2 + K)).real, x)
             for K in np.logspace(-4, -1, 13))
print(f"blurred {psnr(y, x):.2f}, constant K {wiener:.2f}, "
      f"TV {psnr(tv_deblur(y, H, 0.1, 0.02), x):.2f}")
```

```
blurred 24.74, constant K 29.85, TV 33.04
```

## 모델을 만들 때 주의할 점

TV loss라는 이름의 코드가 실제로는 제곱을 쓰는 경우가 있다. Johnson 등의 style transfer 논문은 출력을 매끄럽게 하려고 TV를 더하는데, 저자가 공개한 `fast-neural-style`의 `TotalVariation.lua`는 인접한 화소의 차이를 그대로 gradient로 돌려준다. 이것은 $$\frac12\sum(a_i^2+b_i^2)$$의 gradient이고, 절댓값이라면 gradient가 차이의 부호나 $$\nabla x_i/\vert\nabla x_i\vert$$여야 한다. 제곱을 쓰면 앞에서 본 것처럼 출력의 에지가 흐려진다. TensorFlow의 `tf.image.total_variation`은 절댓값의 합을 쓴다.

가중치는 식을 평균으로 쓰는지 합으로 쓰는지, 화소의 범위가 얼마인지에 따라 달라진다. 밝기가 0~1인 영상에서 $$\mathrm{mean}((x-y)^2)+\alpha\,\mathrm{mean}(\vert\nabla x\vert)$$를 쓰면 이 글의 $$\lambda$$는 0~255 단위로 $$127.5\alpha$$이다. $$\alpha=0.1$$이면 $$\lambda=12.8$$이고, 폭이 3화소인 선의 대비가 8.5만큼 줄어든다.

해상도가 바뀌면 $$\lambda$$도 바꿔야 한다. 같은 장면의 해상도가 두 배가 되면 첫 항은 화소의 수에 따라 4배가 되고 TV는 둘레에 따라 2배가 되므로 $$\lambda$$를 두 배로 키워야 같은 결과가 나온다. 화소를 2×2로 복사한 영상에 anisotropic TV를 적용하면 $$2\lambda$$에서는 RMS 차이가 0.006이고 같은 $$\lambda$$에서는 5.0이었다. Godard 등은 깊이 추정 모델의 여러 해상도 출력에 smoothness loss를 쓰면서 해상도가 $$1/r$$인 출력의 가중치를 $$0.1/r$$로 두었다. 비율이 같다.

가는 물체가 중요한 문제에서는 TV를 약하게 쓰거나 위치마다 다르게 준다. 깊이나 mask에 TV loss를 더하면 기둥, 전선, 균열처럼 폭이 좁은 영역의 값이 $$2\lambda/w$$만큼 주변에 가까워진다. Godard 등은 입력 영상의 기울기가 큰 곳에서 가중치를 $$e^{-\vert\nabla I\vert}$$로 줄여 물체의 경계에서 깊이가 변할 수 있게 했다.

$$\sqrt{a^2+b^2}$$은 0에서 미분할 수 없으므로 $$\sqrt{a^2+b^2+\beta^2}$$을 쓰는 경우가 많다. 이 식의 기울기는 0 근처에서 $$1/\beta$$의 비율로 변하고 $$D^{\mathsf T}D$$의 최댓값이 8이므로, 경사 하강법은 learning rate가 $$\beta/(4\lambda)$$보다 작아야 수렴한다. 평평한 영상에 작은 잡음을 넣고 확인하면 이 값의 0.9배에서는 잡음이 0으로 줄었고, 1.1배에서는 줄지 않고 진동했다. $$\beta=0.001$$이고 $$\lambda=1$$이면 learning rate가 0.00025보다 작아야 한다. $$\beta$$를 아주 작게 두면 TV에 가까워지지만 출력에 작은 진동이 남기 쉽다.

anisotropic TV는 둘레를 가로와 세로 방향의 길이로 잰다. 반지름이 $$r$$인 원의 둘레가 $$2\pi r$$이 아니라 $$8r$$이 되어 1.27배로 계산된다. 고양이 사진의 잡음 제거에서는 $$\lambda$$를 각각 맞추면 두 방식의 PSNR이 32.8dB로 같았다. 방식을 바꿀 때 $$\lambda$$를 그대로 두지만 않으면 된다.

## 정리

인접한 화소의 차이를 절댓값으로 더하면 에지의 폭이 식에 들어가지 않아 에지가 남는다. 그 대신 평평한 영역의 값이 둘레/넓이에 비례해 주변에 가까워지므로 가는 선과 작은 점이 먼저 사라지고, 경사는 계단으로 바뀐다. 식은 쌍대 문제나 ADMM으로 풀고, 흐림이 있어도 주파수마다의 나눗셈과 soft threshold를 반복하면 된다. $$\lambda$$는 잡음의 표준편차와 비슷한 값에서 시작해 SURE로 고를 수 있다.

## 참고 문헌

- L. I. Rudin, S. Osher, E. Fatemi, Nonlinear Total Variation Based Noise Removal Algorithms, Physica D 60, 259-268, 1992
- D. Strong, T. Chan, Edge-preserving and Scale-dependent Properties of Total Variation Regularization, Inverse Problems 19(6), S165-S187, 2003
- A. Chambolle, An Algorithm for Total Variation Minimization and Applications, Journal of Mathematical Imaging and Vision 20, 89-97, 2004
- A. Beck, M. Teboulle, Fast Gradient-Based Algorithms for Constrained Total Variation Image Denoising and Deblurring Problems, IEEE Transactions on Image Processing 18(11), 2419-2434, 2009
- T. Goldstein, S. Osher, The Split Bregman Method for L1-Regularized Problems, SIAM Journal on Imaging Sciences 2(2), 323-343, 2009
- R. J. Tibshirani, J. Taylor, The Solution Path of the Generalized Lasso, The Annals of Statistics 39(3), 1335-1371, 2011
- J. Johnson, A. Alahi, L. Fei-Fei, Perceptual Losses for Real-Time Style Transfer and Super-Resolution, ECCV, 2016, [arXiv 1603.08155](https://arxiv.org/abs/1603.08155)
- C. Godard, O. Mac Aodha, G. J. Brostow, Unsupervised Monocular Depth Estimation with Left-Right Consistency, CVPR, 2017, [arXiv 1609.03677](https://arxiv.org/abs/1609.03677)
