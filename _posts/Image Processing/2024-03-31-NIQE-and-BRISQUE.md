---
layout: post
title: "[영상처리] NIQE와 BRISQUE"
date: 2024-03-31 14:14:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Restoration
  - Image Quality
  - NIQE
  - BRISQUE
excerpt: "원본 없이 화질을 재는 NIQE와 BRISQUE의 식을 유도하고 직접 구현했다. 주변의 표준편차로 나눈 값이 정규분포에 가까워지는 이유와 분포를 맞추는 식을 풀었다. 잡음을 가장 잘 지운 영상이 가장 나쁜 점수를 받은 이유도 계산으로 확인했다."
math: true
---

## 소개

[PSNR과 SSIM](/영상처리/2024/03/07/PSNR-and-SSIM/)은 원본이 있어야 계산할 수 있다. 실제로 촬영한 영상에는 원본이 없다. NIQE와 BRISQUE는 영상 한 장만 받아서 화질을 숫자로 낸다. 둘 다 낮을수록 좋고, super-resolution과 영상 복원 논문의 표에 자주 나온다.

두 지표로 잡음 제거 방법을 비교해 보았다. 960×960 나무 사진에 표준편차 15의 잡음을 더하고 [non-local means](/영상처리/2023/12/02/Non-Local-Means/), [BM3D](/영상처리/2023/12/10/BM3D/), [Plug-and-Play 복원](/영상처리/2024/02/14/Plug-and-Play/)에서 쓴 신경망 DRUNet 등 다섯 가지 방법으로 지웠다. 마지막 줄은 DRUNet의 결과에 표준편차 2의 잡음을 다시 더한 것이다.

{% include plot.html src="niqe/hook" w=736 h=215 mw=350 mh=400 alt="눈밭 위의 나무 사진의 가운데 부분. Gaussian filter로 잡음을 지운 결과는 흐리고 얼룩이 남아 있다. DRUNet의 결과와 거기에 약한 잡음을 더한 결과는 원본과 거의 구별되지 않는다" text="네 영상의 가운데 부분이다. 지표는 영상 전체에서 계산했다." %}

| 영상 | PSNR (dB) | NIQE | BRISQUE |
|:--|--:|--:|--:|
| 원본 | | 6.75 | 40.5 |
| Gaussian filter | 35.2 | 8.57 | 63.4 |
| Total variation | 37.6 | 8.68 | 40.5 |
| Non-local means | 39.7 | 10.88 | 25.1 |
| BM3D | 40.6 | 8.09 | 59.4 |
| DRUNet | 41.8 | 10.66 | 94.1 |
| DRUNet + 잡음 | 39.0 | 9.53 | 26.7 |

1. PSNR이 가장 높은 DRUNet의 BRISQUE가 가장 나빴다. 약한 잡음을 다시 더하면 PSNR은 약 3 dB 떨어지는데 BRISQUE는 94.1에서 26.7로 좋아졌다.
2. 두 지표는 주변의 평균과 표준편차로 정규화한 값의 분포를 숫자 몇 개로 줄이고, 깨끗한 사진들의 분포와 비교한다. 원본과 얼마나 같은지는 재지 않는다.
3. 평평한 영역이 많은 사진, 작은 영상, 일반 사진이 아닌 영상은 깨끗해도 값이 크다. 같은 종류의 정상 영상으로 기준을 다시 만들면 약한 잡음과 흐림이 훨씬 뚜렷하게 구별되었다.

## 주변의 표준편차로 나누기

두 지표는 같은 특징에서 출발한다. 화소 $$i$$마다 주변의 가중 평균 $$\mu_i$$와 표준편차 $$\sigma_i$$를 구해서 밝기를 정규화한다.

$$\hat I_i=\frac{I_i-\mu_i}{\sigma_i+1}$$

가중치 $$w$$는 표준편차가 7/6인 7×7 Gaussian이다. 논문에서는 $$\hat I$$를 MSCN(mean subtracted contrast normalized) 계수라고 부른다.

{% include plot.html src="niqe/maps" w=736 h=215 mw=350 mh=400 alt="나무 사진과 평균을 뺀 값, 국소 표준편차, MSCN 계수. 평균을 뺀 값은 나무에서만 크고 눈밭에서는 거의 0이다. MSCN 계수는 나무와 눈밭의 크기가 비슷해진다" text="평균을 뺀 값은 나무에서만 크다. 표준편차로 나누면 나무와 눈밭의 값이 비슷한 크기가 된다." %}

나누는 이유는 사진의 통계에 있다. 평균만 뺀 값 $$d=I-\mu$$의 분포는 0에서 높고 꼬리가 길다. 평평한 곳에서는 거의 0이고 에지에서만 크기 때문이다. 이런 분포를 화소마다 분산 $$z$$가 다른 정규분포로 나타낼 수 있다. $$u$$는 표준정규분포를 따르고 $$z$$와 독립이다.

$$d=\sqrt z\,u$$

$$E[u^4]=3$$이므로 $$d$$의 첨도는 다음과 같다.

$$\kappa=\frac{E[d^4]}{E[d^2]^2}=3\,\frac{E[z^2]}{E[z]^2}\ge3$$

$$z$$의 분산이 0 이상이어서 부등호가 성립하고, 등호는 모든 화소의 분산이 같을 때이다. 거꾸로 $$d$$를 $$\sqrt z$$로 나누면 $$u$$가 남아 정규분포가 된다. $$\sigma_i$$는 $$\sqrt z$$를 주변 화소에서 추정한 값이다.

{% include plot.html src="niqe/hist" w=736 h=300 mw=350 mh=330 alt="나무 사진에서 평균을 뺀 값과 MSCN 계수의 확률밀도를 로그 눈금으로 그린 그래프. 평균을 뺀 값은 가운데가 높고 꼬리가 표준편차의 여섯 배까지 거의 줄지 않는다. MSCN 계수는 정규분포에 훨씬 가깝고, 국소 표준편차가 5보다 큰 화소만 모으면 꼬리가 정규분포보다 짧다" text="나무 사진의 값을 각각의 표준편차로 나누어 비교했다." %}

나무 사진에서 $$d$$의 첨도는 118이었고 MSCN 계수의 첨도는 4.2였다. 고양이 사진에서는 68에서 5.0으로 줄었다. $$\sigma_i$$가 5보다 큰 화소만 모으면 2.7과 2.9로 3보다 조금 작다.

3보다 작아지는 것은 $$\mu$$와 $$\sigma$$를 자기 자신이 들어 있는 창에서 구하기 때문이다. 가운데 화소의 가중치를 $$w_0$$, 가운데 값과 평균의 차이를 $$a$$라고 한다. 가중 평균이 $$\mu$$가 되려면 나머지 화소의 평균은 $$\mu$$에서 반대쪽으로 $$w_0a/(1-w_0)$$만큼 떨어져 있어야 한다. 제곱의 평균은 평균의 제곱보다 작을 수 없으므로 창 안의 분산은 다음을 만족한다.

$$\begin{aligned}\sigma^2&\ge w_0a^2+(1-w_0)\Bigl(\frac{w_0a}{1-w_0}\Bigr)^2\\[4pt]&=\frac{w_0}{1-w_0}\,a^2\end{aligned}$$

따라서 계수의 크기에 상한이 있다. $$w_0=0.117$$을 넣으면 2.74이다.

$$\vert\hat I\vert\lt\sqrt{\frac{1-w_0}{w_0}}=2.74$$

정규분포라면 화소 1,000개 중 6개가 이 값을 넘는다. 분모의 1을 빼고 백색 잡음을 정규화해 보면 가장 큰 값이 2.53이고 첨도는 2.33이었다.

분모의 1은 0으로 나누지 않으려고 더한 값이지만 결과에 영향을 준다. $$\sigma_i$$가 1보다 작은 평평한 영역에서는 $$\hat I$$가 0 근처로 모인다. 나무 사진은 화소의 82%, 고양이 사진은 59%가 여기에 속한다. COCO 사진 20장에서는 이 비율의 중앙값이 5.5%였다.

## 분포를 숫자 두 개로 줄이기

왜곡이 생기면 $$\hat I$$의 분포가 달라진다.

{% include plot.html src="niqe/shape" w=736 h=290 mw=350 mh=300 alt="나무 사진의 원본과 세 가지 왜곡에서 MSCN 계수의 확률밀도. 잡음을 더하면 넓고 평평해지고, 흐리게 하면 좁아진다. JPEG로 압축하면 0에서 매우 높고 나머지는 낮다" text="잡음과 Gaussian filter의 표준편차는 10과 2, JPEG 품질은 10이다." %}

이 모양을 일반화된 정규분포(GGD)로 나타낸다. $$\alpha$$가 모양, $$\beta$$가 폭이다.

$$p(x)=\frac{\alpha}{2\beta\,\Gamma(1/\alpha)}\exp\Bigl(-\Bigl(\frac{\vert x\vert}{\beta}\Bigr)^\alpha\Bigr)$$

$$\alpha=2$$이면 정규분포, 1이면 Laplace 분포이고, 작을수록 가운데가 높고 꼬리가 길다. 값을 맞추는 데는 적률을 쓴다. $$t=(x/\beta)^\alpha$$로 바꾸면 적분이 Gamma 함수가 된다.

$$\int_0^\infty x^k e^{-(x/\beta)^\alpha}dx=\frac{\beta^{k+1}}{\alpha}\,\Gamma\Bigl(\frac{k+1}\alpha\Bigr)$$

$$E\vert x\vert^k=\beta^k\,\frac{\Gamma((k+1)/\alpha)}{\Gamma(1/\alpha)}$$

$$k=1$$과 $$k=2$$를 조합하면 $$\beta$$가 없어진다.

$$r(\alpha)=\frac{(E\vert x\vert)^2}{E[x^2]}=\frac{\Gamma(2/\alpha)^2}{\Gamma(1/\alpha)\,\Gamma(3/\alpha)}$$

Laplace 분포에서 1/2, 정규분포에서 $$2/\pi=0.637$$이고, $$\alpha$$가 커지면 균등분포의 값인 3/4에 다가간다. $$\alpha$$에 따라 커지기만 하는 함수라서, 영상에서 구한 비율과 같은 값을 표에서 찾으면 된다. 공개된 구현들은 $$\alpha$$를 0.2부터 10까지 0.001 간격으로 만든 표를 쓴다.

## 이웃한 화소의 곱

값 하나의 분포만으로는 화소가 배열된 순서를 알 수 없다. 화소를 뒤섞어도 히스토그램은 같다. 그래서 이웃한 두 계수의 곱을 가로, 세로, 두 대각선 방향으로 구한다. 곱의 평균을 분산으로 나누면 이웃한 값의 상관이다.

백색 잡음에서는 이 값을 계산할 수 있다. 분산이 1인 잡음 $$n$$에서 평균을 뺀 값은 $$n_i-\sum_jw_jn_{i+j}$$이다. 가로 이웃의 가중치를 $$w_1$$이라고 하고, 가중치를 가로로 $$h$$칸 옮겨 자신과 곱해 더한 값을 $$R_h$$라고 하면 분산 $$V_0$$과 가로 이웃의 공분산 $$V_1$$은 다음과 같다.

$$\begin{gathered}V_0=1-2w_0+R_0=0.824\\[4pt]V_1=-2w_1+R_1=-0.114\end{gathered}$$

상관은 $$V_1/V_0=-0.138$$이다. 잡음 자체는 이웃끼리 관계가 없지만, 주변의 평균을 빼면서 이웃의 값도 함께 빼기 때문에 음수가 된다. 화소 400만 개로 확인한 상관도 -0.138이었고, 표준편차로 나눈 뒤에는 -0.134였다. 반대로 흐린 영상에서는 이웃끼리 비슷해 양수가 된다.

| 나무 사진 | $$\alpha$$ | 분산 | 가로 이웃의 상관 |
|:--|--:|--:|--:|
| 원본 | 1.34 | 0.105 | 0.10 |
| 잡음 | 2.92 | 0.649 | -0.13 |
| 흐림 | 0.76 | 0.025 | 0.35 |
| JPEG | 0.23 | 0.121 | 0.58 |

곱의 분포는 0을 기준으로 대칭이 아니다. 그래서 왼쪽과 오른쪽의 폭이 다른 분포(AGGD)를 쓴다.

$$p(x)=\frac{\nu}{(\beta_l+\beta_r)\,\Gamma(1/\nu)}\begin{cases}e^{-(-x/\beta_l)^\nu}&x\lt0\\[4pt]e^{-(x/\beta_r)^\nu}&x\ge0\end{cases}$$

앞의 적분을 양쪽에 따로 쓰면 적률이 나온다.

$$\begin{gathered}E\vert x\vert=\frac{\beta_l^2+\beta_r^2}{\beta_l+\beta_r}\cdot\frac{\Gamma(2/\nu)}{\Gamma(1/\nu)}\\[4pt]E[x^2]=\frac{\beta_l^3+\beta_r^3}{\beta_l+\beta_r}\cdot\frac{\Gamma(3/\nu)}{\Gamma(1/\nu)}\end{gathered}$$

$$\gamma=\beta_l/\beta_r$$로 정리하면 앞에서 구한 $$r$$에 비율 하나가 곱해진 식이 된다.

$$\frac{(E\vert x\vert)^2}{E[x^2]}\cdot\frac{(\gamma^3+1)(\gamma+1)}{(\gamma^2+1)^2}=r(\nu)$$

음수인 값의 제곱 평균은 $$\beta_l^2\,\Gamma(3/\nu)/\Gamma(1/\nu)$$, 양수인 값은 $$\beta_l$$ 대신 $$\beta_r$$이므로 두 제곱 평균의 비에서 $$\gamma$$를 먼저 얻는다. 그다음 표에서 $$\nu$$를 찾는다. 곱의 평균도 같은 값들로 나온다.

$$\eta=E[x]=(\beta_r-\beta_l)\,\frac{\Gamma(2/\nu)}{\Gamma(1/\nu)}$$

$$\nu=0.8$$, $$\beta_l=0.3$$, $$\beta_r=0.7$$인 표본 40만 개를 만들어 이 순서로 구하면 0.802, 0.302, 0.707이 나온다.

특징은 계수 자체에서 두 개, 네 방향의 곱에서 $$(\nu,\eta,\beta_l,\beta_r)$$ 네 개씩 모두 18개이다. 영상을 절반으로 줄여 한 번 더 구하면 36개가 된다.

## NIQE

NIQE는 영상을 96×96 블록으로 나누어 블록마다 특징을 구하고, 그 평균 $$m$$과 공분산 $$C$$로 영상을 나타낸다. 깨끗한 사진들에서 미리 구한 $$m_1,C_1$$과 이 영상의 $$m_2,C_2$$ 사이의 거리가 NIQE이다.

$$\begin{gathered}D=\sqrt{\delta^\top\bar C^{-1}\delta}\\[4pt]\delta=m_1-m_2,\quad\bar C=\frac{C_1+C_2}2\end{gathered}$$

사람이 매긴 점수도, 왜곡된 영상도 쓰지 않는다. 기준을 만들 때는 초점이 맞지 않은 배경을 빼려고 $$\sigma_i$$의 블록 평균이 큰 블록만 쓴다. 공식 코드의 기본값은 그 사진에서 가장 큰 값의 0.75배이다.

이 거리의 뜻은 두 집합을 나누는 직선에서 찾을 수 있다. 특징을 가중치 $$v$$로 더해 숫자 하나로 만들면 두 집합의 평균은 $$v^\top\delta$$만큼 떨어지고, 분산의 평균은 $$v^\top\bar Cv$$이다. Cauchy–Schwarz 부등식을 쓰면 다음과 같다.

$$\begin{aligned}(v^\top\delta)^2&=\bigl((\bar C^{1/2}v)^\top(\bar C^{-1/2}\delta)\bigr)^2\\[4pt]&\le(v^\top\bar Cv)(\delta^\top\bar C^{-1}\delta)\end{aligned}$$

$$\max_v\frac{(v^\top\delta)^2}{v^\top\bar Cv}=D^2$$

NIQE가 4라면, 특징 36개를 가장 잘 구별되게 섞었을 때 이 영상의 블록들이 깨끗한 사진의 블록들에서 표준편차의 4배만큼 떨어져 있다는 뜻이다. 두 정규분포 사이의 Bhattacharyya 거리는 $$D^2/8$$에 공분산의 차이를 재는 항을 더한 값이다. NIQE에는 이 항이 없어서 평균이 같으면 공분산이 달라도 0이 된다.

생성 모델을 평가하는 FID도 평균과 공분산으로 두 집합을 비교한다. FID는 신경망의 특징을 쓰고, 공분산으로 나누지 않는 대신 공분산의 차이를 더한다.

## BRISQUE

BRISQUE는 영상 전체에서 같은 방식으로 특징 36개를 구하고, 사람이 매긴 점수를 맞히는 함수를 학습한다. 특징을 -1에서 1 사이로 맞춘 벡터를 $$f$$라고 하면 RBF kernel을 쓴 support vector regression은 다음 모양이다.

$$q=\sum_sc_s\exp(-g\Vert f-f_s\Vert^2)+b$$

OpenCV와 함께 배포되는 모델은 LIVE 데이터베이스로 학습한 것이고 $$g=0.05$$, support vector $$f_s$$가 774개이다. 결과는 0에서 100 사이로 자른다.

점수를 학습했으므로 학습한 왜곡에 맞춰진다. 데이터베이스마다 다시 학습해도 결과가 고르지 않다. Zhang 등이 정리한 표에서 사람의 점수와의 순위 상관은 LIVE에서 0.939, CSIQ에서 0.746, TID2013에서 0.604였고, 실제로 촬영한 왜곡을 모은 LIVE Challenge에서 0.608이었다.

## 왜곡의 세기와 값

COCO 사진 12장에 세 가지 왜곡을 다섯 단계로 더했다. 잡음의 표준편차는 2, 5, 10, 20, 40, 흐림은 0.5, 1, 2, 3, 5픽셀이고 JPEG 품질은 70, 40, 20, 10, 5이다.

{% include plot.html src="niqe/level" w=736 h=300 mw=350 mh=560 alt="왜곡의 단계에 따른 NIQE와 BRISQUE의 중앙값. 두 지표 모두 단계가 올라가면 커진다. NIQE는 잡음에서 3.7에서 14.2까지, JPEG에서 9.1까지 커진다. 첫 단계에서는 원본보다 낮은 경우가 있다" text="둘 다 낮을수록 좋다." %}

왜곡이 커지면 두 값이 모두 커진다. 사진 한 장 안에서 단계와 값의 순위 상관은 평균 0.95에서 1.0이었다. 약한 왜곡은 구별하지 못했다. 품질 70으로 압축한 사진의 NIQE는 3.31로 원본의 3.71보다 좋았고, 표준편차 2의 잡음을 더한 사진의 BRISQUE는 12.2로 원본의 18.2보다 좋았다. 소수점 아래의 차이로 방법의 순서를 정하기는 어렵다.

구현도 확인해야 한다. BasicSR의 시험 영상에서 직접 구현한 NIQE는 5.71이고 기준값은 5.73이다. Y 채널을 정수로 반올림하지 않으면 5.62가 된다. 공식 코드처럼 RGB를 바로 회색으로 바꾸는 경우와 Y 채널을 쓰는 경우도 사진에 따라 0.35까지 달랐다.

## 잡음을 잘 지운 영상의 점수

DRUNet의 점수가 나빴던 이유는 정규화한 값의 분포에서 보인다.

| 영상 | $$\alpha$$ | 분산 | $$\sigma_i$$의 중앙값 |
|:--|--:|--:|--:|
| 나무 원본 | 1.34 | 0.105 | 0.61 |
| DRUNet | 0.44 | 0.041 | 0.11 |
| DRUNet + 잡음 | 2.65 | 0.348 | 1.95 |
| COCO 20장 | 2.01 | 0.316 | 4.37 |

눈밭과 하늘의 약한 밝기 변화가 사라지면서 $$\hat I$$가 0으로 모였다. 앞의 표에서 흐린 영상이 변한 방향과 같다. 표준편차 2의 잡음을 더하면 두 값이 COCO 사진에 가까워지고 BRISQUE가 좋아진다.

잡음을 지우면 분산이 줄어드는 것은 추정의 성질이다. 원본을 $$X$$, 관측을 $$Y$$라고 하면 제곱 오차를 가장 작게 하는 답은 조건부 평균 $$E[X\mid Y]$$이고, 원본의 분산은 다음과 같이 나뉜다.

$$\mathrm{Var}(X)=\mathrm{Var}(E[X\mid Y])+E[\mathrm{Var}(X\mid Y)]$$

복원한 값의 분산은 원본보다 평균 제곱 오차만큼 작다. 관측으로 알 수 없는 약한 변화는 여러 가능성의 평균인 평평한 값이 된다. DRUNet은 절댓값 오차로 학습했으므로 정확히 이 경우는 아니지만 방향은 같았다. $$\sigma_i^2$$의 평균이 나무 사진에서 17.2에서 13.9로, 고양이 사진에서 29.5에서 27.2로 줄었다.

지표를 좋게 만들기는 쉽다. Total variation의 결과에 표준편차 1의 잡음을 더하면 NIQE가 8.68에서 6.51로 내려가 원본의 6.75보다 좋은 값이 된다. BRISQUE도 40.5에서 13.8이 되었고 PSNR은 0.4 dB만 떨어졌다. 두 지표가 늘 같이 움직이지도 않았다. 고양이 사진의 DRUNet 결과에 표준편차 2의 잡음을 더하면 BRISQUE는 80.1에서 14.5로 좋아졌지만 NIQE는 8.17에서 9.21로 나빠졌다.

Blau와 Michaeli는 원본과의 오차를 줄이는 것과 분포를 맞추는 것이 서로 충돌한다는 것을 증명했다. 2018년의 PIRM super-resolution 대회는 그래서 RMSE의 구간을 나누고, 구간마다 NIQE와 다른 지표를 평균한 값으로 순위를 정했다. 원본이 있는 실험이라면 NIQE와 BRISQUE를 PSNR이나 SSIM과 함께 적어야 한다.

## 영상의 크기와 종류

블록이 적으면 깨끗한 사진도 NIQE가 커진다. 이 영상의 블록이 기준 분포에서 그대로 나왔다고 해도 블록 $$N$$개의 평균 $$m_2$$에는 분산 $$C_1/N$$의 오차가 있다. $$\bar C\approx C_1$$이면 거리의 기댓값은 다음과 같다.

$$E[D^2]\approx\mathrm{tr}\Bigl(C_1^{-1}\,\frac{C_1}N\Bigr)=\frac{36}N$$

$$N=100$$이면 $$D=0.6$$이고 $$N=16$$이면 1.5이다. 공식 기준 분포에서 표본을 뽑아 계산하면 0.62와 1.81이었고, 블록이 네 개뿐이면 4.0이었다. 블록이 적으면 $$C_2$$의 rank가 $$N-1$$뿐이라 나머지 방향에서 $$\bar C$$가 $$C_1$$의 절반이 되고, 그만큼 $$D$$가 커진다.

COCO 사진 20장에서 잘라 낸 영상도 같은 경향이었다. 192×192로 자르면 NIQE의 중앙값이 6.54, 288×288은 4.71, 384×384는 4.00이고 전체 영상은 3.71이었다. 크기가 다른 영상의 NIQE는 비교하지 않아야 한다.

일반 사진이 아닌 영상도 값이 크다. scikit-image에 들어 있는 벽돌과 자갈, 달 표면 영상으로 확인했다. 오른쪽 두 열은 영상의 왼쪽 절반으로 $$m_1,C_1$$을 다시 만들고 오른쪽 절반을 평가한 값이다.

| 영상 | 공식 기준 원본 | 공식 기준 잡음 | 새 기준 원본 | 새 기준 잡음 |
|:--|--:|--:|--:|--:|
| 벽돌 | 9.48 | 11.34 | 6.43 | 47.65 |
| 자갈 | 4.33 | 5.00 | 2.74 | 9.65 |
| 달 | 9.11 | 10.98 | 1.90 | 32.58 |

잡음의 표준편차는 5이다. 공식 기준에서는 깨끗한 벽돌 영상이 9.48로, 표준편차 10의 잡음을 더한 COCO 사진(7.8)보다 나빴다. 잡음을 더해도 조금밖에 변하지 않는다. 같은 종류의 영상으로 기준을 만들면 잡음을 더했을 때 3.5배에서 17배로 커졌다.

기준을 만드는 과정은 짧다. 다음 코드는 원래 크기의 특징 18개만 쓰고, 블록을 겹쳐서 수를 늘린다.

```python
import cv2
import numpy as np
from scipy.special import gamma as G
from skimage import data

A = np.arange(0.2, 10, 0.001)
R = G(2 / A) ** 2 / (G(1 / A) * G(3 / A))

def mscn(I):
    blur = lambda a: cv2.GaussianBlur(a, (7, 7), 7 / 6)
    m = blur(I)
    return (I - m) / (np.sqrt(np.maximum(blur(I * I) - m * m, 0)) + 1)

def aggd(x):
    l = np.sqrt(np.mean(x[x < 0] ** 2))
    r = np.sqrt(np.mean(x[x > 0] ** 2))
    g = l / r
    q = np.mean(np.abs(x)) ** 2 / np.mean(x ** 2)
    q *= (g ** 3 + 1) * (g + 1) / (g ** 2 + 1) ** 2
    a = A[np.argmin(np.abs(R - q))]
    s = np.sqrt(G(1 / a) / G(3 / a))
    return a, l * s, r * s

def features(b):
    a, l, r = aggd(b)
    f = [a, (l + r) / 2]
    for s in ((0, 1), (1, 0), (1, 1), (1, -1)):
        a, l, r = aggd(b * np.roll(b, s, (0, 1)))
        f += [a, (r - l) * G(2 / a) / G(1 / a), l, r]
    return f

def fit(I, size=96, step=24):
    M = mscn(np.float64(I))
    h, w = M.shape
    F = np.array([features(M[y:y + size, x:x + size])
                  for y in range(0, h - size + 1, step)
                  for x in range(0, w - size + 1, step)])
    return F.mean(0), np.cov(F, rowvar=False)

def distance(p, q):
    d = p[0] - q[0]
    C = (p[1] + q[1]) / 2 + 1e-4 * np.eye(len(d))
    return np.sqrt(d @ np.linalg.solve(C, d))

img = data.gravel()
good, test = img[:, :256], img[:, 256:]
ref = fit(good)
rng = np.random.default_rng(0)
noise = np.clip(test + rng.normal(0, 5, test.shape), 0, 255)
jpeg = cv2.imdecode(cv2.imencode('.jpg', test,
                    [cv2.IMWRITE_JPEG_QUALITY, 10])[1], 0)
for name, v in (('같은 조건', test), ('잡음', noise),
                ('흐림', cv2.GaussianBlur(test, (0, 0), 1)),
                ('JPEG', jpeg)):
    print(name, round(distance(ref, fit(np.round(v))), 2))
```

```
같은 조건 1.67
잡음 7.07
흐림 24.89
JPEG 9.6
```

촬영 조건이 일정한 장비라면 정상 영상 몇 장으로 이런 기준을 만들어 초점이나 잡음의 변화를 확인하는 데 쓸 수 있다. 물체의 결함을 찾는 용도로는 맞지 않다. 블록 전체의 통계만 보므로 자갈 영상에 길이 40픽셀, 폭 3픽셀의 어두운 선을 그어도 거리는 1.67에서 1.79까지만 커졌다.

## 정리

- NIQE와 BRISQUE는 주변의 평균과 표준편차로 정규화한 값의 분포를 특징 36개로 줄여서 비교한다. 사진에서 이 값은 정규분포에 가깝고, 왜곡마다 다른 방향으로 벗어난다.
- NIQE는 깨끗한 사진과의 거리이고 BRISQUE는 사람의 점수를 학습한 회귀이다.
- PSNR과 순서가 다를 수 있다. 잡음을 지우면서 약한 밝기 변화까지 없어지면 점수가 나빠질 수 있고, 약한 잡음을 더하면 좋아지기도 한다.
- 값을 비교하려면 영상의 크기와 구현이 같아야 한다. 일반 사진이 아니면 같은 종류의 정상 영상으로 기준을 다시 만드는 편이 낫다.

## 참고 문헌

- A. Mittal, A. K. Moorthy, A. C. Bovik, No-Reference Image Quality Assessment in the Spatial Domain, IEEE Transactions on Image Processing 21(12), 4695-4708, 2012
- A. Mittal, R. Soundararajan, A. C. Bovik, Making a "Completely Blind" Image Quality Analyzer, IEEE Signal Processing Letters 20(3), 209-212, 2013
- W. Zhang, K. Ma, J. Yan, D. Deng, Z. Wang, Blind Image Quality Assessment Using a Deep Bilinear Convolutional Neural Network, IEEE Transactions on Circuits and Systems for Video Technology 30(1), 36-47, 2020
- Y. Blau, T. Michaeli, The Perception-Distortion Tradeoff, CVPR 2018
- Y. Blau, R. Mechrez, R. Timofte, T. Michaeli, L. Zelnik-Manor, The 2018 PIRM Challenge on Perceptual Image Super-Resolution, ECCV Workshops 2018
- K. Zhang, Y. Li, W. Zuo, L. Zhang, L. Van Gool, R. Timofte, Plug-and-Play Image Restoration with Deep Denoiser Prior, IEEE Transactions on Pattern Analysis and Machine Intelligence 44(10), 6360-6376, 2022
