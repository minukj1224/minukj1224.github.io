---
layout: post
title: "[논문리뷰] Neural Collapse by Design: Learning Class Prototypes on the Hypersphere"
date: 2026-12-20 13:36:00 +0900
redirect_from:
  - /논문리뷰/2026/12/19/NC-by-Design/
categories:
  - 논문리뷰
tags:
  - Classification
  - Representation Learning
  - Neural Collapse
  - Contrastive Learning
  - Long-Tailed Recognition
  - ICML 2026
excerpt: "Neural Collapse by Design 논문 리뷰. 정규화한 softmax를 class 방향 대신 batch 샘플 방향으로 계산하는 NTCE와 NONL을 제안하고 supervised contrastive learning의 class 평균을 분류기로 사용하는 ICML 2026 논문으로, 수식 유도와 long-tail 조건에서 직접 학습한 비교를 함께 정리했다."
math: true
---

> ICML 2026. [[논문 링크](https://arxiv.org/abs/2605.20302)] [[Github](https://github.com/pakoromilas/nc_by_design)]  
> 저자: Panagiotis Koromilas, Theodoros Giannakopoulos, Mihalis A. Nicolaou, Yannis Panagakis (University of Athens, NCSR Demokritos, University of Cyprus, The Cyprus Institute, Archimedes AI)  
> 출판일: 2026년 5월 19일 (arXiv v1)  
> 리뷰 기준: arXiv v2 (2026년 5월 21일), 공개 코드 2026년 5월 21일 커밋

## 소개

분류 모델을 cross-entropy로 오래 학습하면 마지막 층의 특징이 class마다 한 점으로 모이고, class 평균은 서로 같은 각도를 이루며, 분류기의 가중치는 class 평균과 같은 방향을 향한다. 이 현상을 Neural Collapse(NC)라고 한다. 이론의 최적해는 이 구조지만 실제 학습은 그 상태까지 도달하지 못한다. 논문의 측정에서 cross-entropy로 학습한 CIFAR-100 모델의 class 평균은 effective rank가 57.1로 이론값 99보다 작다.

논문은 특징과 분류기 가중치를 모두 단위 벡터로 만들고 두 가지를 제안한다. 첫째는 loss다. NormFace는 샘플 하나를 K개의 class prototype과 비교하는 softmax다. 이를 prototype 하나와 batch의 M개 샘플을 비교하는 softmax로 바꾼 것이 NTCE이고, 그 분모에서 같은 class의 샘플을 제외한 것이 NONL이다. 둘째는 supervised contrastive learning(SCL)의 분류기다. Linear probing을 학습하지 않고 투영 특징의 class 평균을 그대로 가중치로 사용한다. ResNet-50의 ImageNet-1K 정확도는 cross-entropy의 75.4%에서 NTCE의 76.7%로, 8개 데이터의 전이 학습 평균은 67.0에서 NONL의 70.7로 높아졌다.

이 글에서는 식 1~6과 두 정리를 직접 유도하고 공개 코드와 비교했다. 논문의 ResNet은 학습하지 않았다. 대신 공개된 ViT의 고정 특징 위에 작은 투영 층을 학습해 long-tail 조건에서 loss를 비교했다. 확인한 내용은 다음과 같다.

1. 세 loss의 하한은 하나의 양으로 정리되고, 등호는 정리 4.1과 같이 simplex ETF에서 성립한다. K개의 단위 벡터가 모두 같은 각도로 가장 멀리 떨어진 구조다.
2. 최적해는 같지만 최적해 근처의 기울기가 다르다. NormFace와 NTCE의 기울기에는 1에서 정답 확률을 뺀 값이 곱해지고 NONL에는 이 인자가 없다. 그래서 NONL의 이점은 낮은 온도에서 나타난다. CIFAR-100에서 NormFace와의 차이는 τ = 0.1에서 1.9점이고 0.3 이상에서는 0.6점 이하다.
3. 실험에 사용한 ResNet의 특징은 마지막 ReLU 때문에 0 이상이다. 이 제약에서는 class 평균이 서로 직교하는 것이 최적이고, prototype과 class 평균의 거리 제곱은 0이 아니라 class 10개에서 0.103, 100개에서 0.010이다. 논문의 측정값은 0.08~0.12와 0.01이다. 고정 ETF 분류기에서도 예측 0.586과 측정값 0.58, 0.59가 일치한다.
4. NTCE와 NONL이 학습하는 점수에는 이론상 class 비율이 들어 있지 않다. 고정 특징으로 실험하면 세 loss의 정확도는 균형 데이터에서 같고, 불균형 비율 0.01에서는 NormFace보다 NTCE가 3.9점, NONL이 1.7점 높다. 그러나 NormFace에 logit adjustment를 더하면 7.5점 높아진다.
5. SCL의 loss는 어떤 특징에서도 샘플마다 class 평균 분류기의 loss보다 크거나 같다. 정리 4.2는 이 부등식에서 바로 나온다. 논문의 증명은 최솟값이 없는 보조 loss를 사용한다.
6. 공개 코드는 GPU마다 loss를 따로 계산한다. 전체 batch가 2,048이어도 NTCE의 prototype은 256개의 샘플과 비교된다.
7. Class 안의 붕괴를 재는 effective rank는 분산의 크기를 반영하지 않으며 1보다 작아질 수 없다.
8. CIFAR-100의 5회 반복에서 NONL은 cross-entropy보다 1.2점 높다. ImageNet-1K에서는 batch 2,048일 때 cross-entropy보다 0.4점 낮고 4,096 이상에서 높다.

## 정규화한 softmax와 두 가지 변형 (식 1, 3~5)

Cross-entropy는 다음과 같다(식 1).

$$
\mathcal L_{\text{CE}}=-\frac1M\sum_{i=1}^{M}\log\frac{\exp(z_i^\top w_{y_i}+b_{y_i})}{\sum_{c=1}^{K}\exp(z_i^\top w_c+b_c)}
$$

모든 샘플을 맞게 분류한 상태에서 가중치와 bias에 1보다 큰 수를 곱하면 각도는 그대로인데 loss는 줄어든다. 따라서 loss가 0에 가까워져도 특징과 가중치의 각도가 NC 구조에 가까워졌다고 볼 수 없다. NormFace는 특징과 가중치를 단위 벡터 $$u_i=z_i/\lVert z_i\rVert$$, $$\hat w_c=w_c/\lVert w_c\rVert$$로 바꾸고 bias를 없애 크기의 자유도를 제거한다. NTCE와 NONL은 여기에서 분모만 바꾼 식이다(식 3~5).

$$
\begin{aligned}
\mathcal L_{\text{NormFace}}&=-\frac1M\sum_{i=1}^{M}\log\frac{\exp(u_i^\top\hat w_{y_i}/\tau)}{\sum_{c=1}^{K}\exp(u_i^\top\hat w_c/\tau)}\\
\mathcal L_{\text{NTCE}}&=-\frac1M\sum_{i=1}^{M}\log\frac{\exp(\hat w_{y_i}^\top u_i/\tau)}{\sum_{j=1}^{M}\exp(\hat w_{y_i}^\top u_j/\tau)}\\
\mathcal L_{\text{NONL}}&=-\frac1M\sum_{i=1}^{M}\log\frac{\exp(\hat w_{y_i}^\top u_i/\tau)}{\sum_{j:\,y_j\ne y_i}\exp(\hat w_{y_i}^\top u_j/\tau)}
\end{aligned}
$$

점수를 $$S_{jc}=u_j^\top\hat w_c/\tau$$로 쓰면 행이 샘플이고 열이 class인 M×K 행렬이 된다. NormFace는 행마다 softmax를 계산하고, NTCE는 정답 class의 열에서 softmax를 계산한다. NONL의 분모에는 정답 샘플이 없으므로 이 비율은 확률이 아니고 loss는 음수가 될 수 있다.

논문은 비교 대상이 K개의 prototype에서 M개의 샘플로 늘어난다고 설명한다. Anchor 하나를 기준으로 하면 맞지만, batch 전체에서 사용하는 점수의 수가 늘어나는 것은 아니다. NormFace는 M×K개의 점수를 모두 사용하고, NTCE와 NONL은 batch에 나타난 class의 열만 사용한다. Class를 균등하게 뽑을 때 나타나는 class 수의 기댓값은 $$K(1-(1-1/K)^M)$$이다. K = 1000이면 M = 256에서 226개, M = 2048에서 871개다. Batch에 없는 class의 prototype은 NTCE와 NONL에서 gradient를 받지 않는다.

## 세 loss의 최적해 (정리 4.1)

정리 4.1은 균형 데이터에서 세 loss의 최적해가 모두 NC 구조라는 내용이다. 논문은 NormFace에는 기존 결과를 인용하고, NTCE와 NONL은 class 평균에 대한 contrastive loss로 바꾼 뒤 기존 결과를 적용한다. 여기서는 세 loss를 한 번에 다루는 하한을 유도했다.

### 공통 하한

Class마다 n개의 샘플이 있는 batch(M = nK)에서 class c에 속한 u의 평균을 $$\mu_c$$, 그 평균을 $$\bar\mu$$, prototype의 평균을 $$\bar w$$라 하고 다음 두 양을 정의한다.

$$
A=\frac1K\sum_{c=1}^{K}(\mu_c-\bar\mu)^\top(\hat w_c-\bar w),\qquad \beta=\frac{K}{(K-1)\tau}
$$

NormFace에서 샘플 i의 loss는 $$\log\big(1+\sum_{c\ne y_i}\exp(u_i^\top(\hat w_c-\hat w_{y_i})/\tau)\big)$$이다. 지수함수가 볼록하므로 K−1개 항의 합은 지수를 평균해 계산한 값의 K−1배 이상이다. 평균한 지수는 $$-\beta\,u_i^\top(\hat w_{y_i}-\bar w)$$이다. $$\log(1+(K-1)e^{t})$$도 t에 대해 볼록하므로 샘플에 대한 평균도 지수 안으로 옮길 수 있다. NTCE와 NONL은 같은 class의 샘플에 먼저 볼록성을 적용해 $$\mu_c$$로 바꾸고 열 방향으로 같은 계산을 반복한다.

$$
\begin{aligned}
\mathcal L_{\text{NormFace}}&\ge\log\left(1+(K-1)e^{-\beta A}\right)\\
\mathcal L_{\text{NTCE}}&\ge\log n+\log\left(1+(K-1)e^{-\beta A}\right)\\
\mathcal L_{\text{NONL}}&\ge\log\left(n(K-1)\right)-\beta A
\end{aligned}
$$

세 하한은 모두 A가 커지면 작아진다. A의 최댓값은 Cauchy-Schwarz 부등식으로 구한다.

$$
A\le\sqrt{\frac1K\sum_{c}\lVert\mu_c-\bar\mu\rVert^2}\,\sqrt{\frac1K\sum_{c}\lVert\hat w_c-\bar w\rVert^2}\le1
$$

A = 1이 되려면 $$\lVert\mu_c\rVert=1$$, $$\bar\mu=\bar w=0$$, $$\mu_c=\hat w_c$$여야 한다. $$\lVert\mu_c\rVert=1$$은 class c의 특징이 모두 같다는 뜻이다. 여기에 볼록 부등식의 등호 조건을 더하면 서로 다른 prototype의 내적이 모두 같고 그 값은 $$-1/(K-1)$$이다. 이 구조가 simplex ETF이고, 특징의 차원이 K−1 이상이면 존재한다.

무작위로 만든 특징과 prototype 4,000쌍에서 세 부등식을 계산했을 때 어긋난 경우는 없었고, simplex ETF에서는 등호가 성립했다. 세 loss는 최적해가 같고 하한이 A에만 의존한다. 따라서 실험에서 나타나는 세 loss의 차이는 최적해로 설명할 수 없고, 학습 중의 gradient와 유한한 데이터에서 원인을 찾아야 한다.

### 특징이 0 이상일 때의 최적해

정리 4.1은 특징이 임의의 방향을 가질 수 있다고 가정한다. 공개 코드는 torchvision ResNet의 마지막 block 출력에 average pooling을 적용하고 이를 정규화해 u로 사용한다. 마지막 block이 ReLU로 끝나므로 u의 모든 성분은 0 이상이고, class 평균 사이의 내적도 0 이상이다. 내적이 $$-1/(K-1)$$인 simplex ETF는 만들 수 없다.

내적이 모두 0 이상이면 $$\lVert\bar\mu\rVert^2\ge\frac{1}{K^2}\sum_c\lVert\mu_c\rVert^2$$이므로 A의 최댓값이 작아진다.

$$
A\le\sqrt{\frac1K\sum_{c}\lVert\mu_c\rVert^2-\lVert\bar\mu\rVert^2}\le\sqrt{1-\frac1K},\qquad \beta A\le\frac1\tau\sqrt{\frac{K}{K-1}}
$$

등호는 class 평균이 서로 직교하고 $$\hat w_c$$가 $$\mu_c-\bar\mu$$와 같은 방향일 때 성립한다. Prototype은 simplex ETF가 되지만 class 평균과는 방향이 다르다.

$$
\mu_c^\top\hat w_c=\sqrt{1-\frac1K},\qquad \lVert\mu_c-\hat w_c\rVert^2=2-2\sqrt{1-\frac1K}
$$

특징을 자유 변수로 두고 ReLU를 적용한 뒤 세 loss를 직접 최소화한 결과도 같았다. K = 10, τ = 0.3에서 세 loss 모두 위의 하한과 소수점 다섯째 자리까지 일치했고, class 평균의 내적은 0, prototype의 내적은 −0.111, 거리 제곱은 0.1026이었다. ReLU를 제거하면 내적은 둘 다 −0.111이고 거리는 0이 된다.

학습한 모델에서도 예측에 가까운 값이 나온다. 뒤의 long-tail 절에서 설명하는 고정 특징 실험을 균형 데이터와 τ = 0.5로 학습하고 투영 출력에 ReLU를 적용하면, 거리 제곱은 NormFace 0.131, NTCE 0.128, NONL 0.122이고 class 평균의 내적은 약 0.02다. ReLU가 없으면 세 loss 모두 0.000과 −0.111이다. 검증 정확도는 각각 84.4~84.6%와 85.1~85.2%로 차이가 작다.

같은 제약은 가중치를 고정한 비교 방법에도 적용된다. 공개 코드의 ETF + DR은 무작위 직교 행렬로 만든 simplex ETF를 분류기 가중치로 고정한다. 가중치 성분의 절반이 음수이므로 0 이상인 단위 벡터가 가질 수 있는 최대 cosine은 $$\lVert\max(\hat w_c,0)\rVert$$이고, 평균은 약 $$1/\sqrt2$$이다. 거리 제곱은 약 0.586보다 작아질 수 없다.

두 예측을 논문 Table 3의 Weight Align과 비교했다. 논문은 이 값의 이론적 최적값을 0으로 적었다. 본문의 식은 샘플과 가중치의 거리지만, class 안의 분산이 남아 있는 SCL에서도 class 평균을 가중치로 사용하면 0.00이므로 공개 코드가 계산하는 class 평균과 가중치의 거리로 보인다(추정).

| 분류기 가중치 | K | 0 이상인 특징의 최적값 | 논문의 측정값 |
|---|---|---|---|
| 학습 | 10 | 0.103 | NormFace 0.12, NTCE 0.08, NONL 0.11 |
| 학습 | 100 | 0.010 | NormFace 0.01, NTCE 0.01, NONL 0.01 |
| 고정 ETF | 10 | 0.586 | ETF + DR 0.58 |
| 고정 ETF | 100 | 0.587 | ETF + DR 0.59 |

네 조건 모두 측정값이 0이 아니라 이 예측에 가깝다. NTCE의 0.08이 예측보다 작은 것은 0.103이 거리의 최솟값이 아니라 loss가 최소일 때의 거리이기 때문이다. 남은 거리는 학습이 부족해서가 아니라 특징의 부호 제약에서 나온 것으로 볼 수 있다. 특히 ETF + DR의 0.58은 정렬에 실패한 값이 아니라 이 구조에서 가능한 최솟값에 해당한다. 논문은 ReLU의 영향을 SCL에 대해서만 언급한다. 그러나 공개 코드에서 SCL의 투영 head는 선형 층으로 끝나 음수를 출력할 수 있고, 제약을 받는 쪽은 encoder 출력을 바로 사용하는 분류기 loss다.

### 온도와 정답 확률

하한에서 정답 class의 softmax 확률은 $$p^*=1/(1+(K-1)e^{-\beta})$$이다. NC 구조에 도달한 모델의 확률은 온도와 class 수만으로 정해진다.

| K | τ = 0.07 | 0.1 | 0.2 | 0.3 | 0.5 | 1.0 |
|---|---|---|---|---|---|---|
| 10 | 1.000 | 1.000 | 0.966 | 0.819 | 0.506 | 0.252 |
| 100 | 1.000 | 0.996 | 0.612 | 0.227 | 0.071 | 0.027 |
| 1000 | 0.999 | 0.957 | 0.130 | 0.027 | 0.007 | 0.003 |

공개 설정 파일에서 ImageNet-1K의 분류기 loss에 사용하는 온도는 0.2다. 이때 $$p^*$$는 0.130이고 NormFace의 loss는 2.04보다 작아질 수 없다. ReLU 제약을 반영한 $$\sqrt{K/(K-1)}/\tau$$를 사용해도 0.130으로 같다. 이 온도로 학습한 모델의 softmax 출력을 확신도로 사용하려면 추론용 온도를 따로 정해야 한다.

## Gradient와 학습되는 점수

### 점수에 대한 gradient

세 loss를 점수 $$S_{jc}$$로 미분하면 다음과 같다. $$p(c\mid j)$$는 행의 softmax, $$q(j\mid c)$$는 열의 softmax, $$q^-(j\mid c)$$는 같은 class의 샘플을 제외한 열의 softmax이고, $$n_c$$는 batch에 있는 class c의 샘플 수다.

$$
\begin{aligned}
M\frac{\partial\mathcal L_{\text{NormFace}}}{\partial S_{jc}}&=p(c\mid j)-\mathbb 1[y_j=c]\\
M\frac{\partial\mathcal L_{\text{NTCE}}}{\partial S_{jc}}&=n_c\,q(j\mid c)-\mathbb 1[y_j=c]\\
M\frac{\partial\mathcal L_{\text{NONL}}}{\partial S_{jc}}&=n_c\,q^-(j\mid c)\,\mathbb 1[y_j\ne c]-\mathbb 1[y_j=c]
\end{aligned}
$$

NTCE에서 같은 class의 샘플 가운데 비중이 $$1/n_c$$보다 큰 샘플은 gradient가 양수이므로 자기 prototype에서 멀어진다. 논문이 alignment와 uniformity의 충돌이라고 부르는 항이다. NONL은 같은 class의 샘플을 모두 같은 세기로 당긴다. 한 열에 같은 class의 샘플이 3개, 다른 class의 샘플이 3개 있을 때를 τ = 0.2로 계산했다. 유사도는 설명을 위해 임의로 정한 값이다.

| 샘플 | 유사도 | NTCE | NONL |
|---|---|---|---|
| 같은 class | 0.9 | 0.967 | −1 |
| 같은 class | 0.7 | −0.276 | −1 |
| 같은 class | 0.4 | −0.839 | −1 |
| 다른 class | 0.3 | 0.098 | 1.996 |
| 다른 class | 0.1 | 0.036 | 0.734 |
| 다른 class | −0.1 | 0.013 | 0.270 |

NTCE의 gradient는 대부분 같은 class 안에서 유사도를 같게 만드는 데 사용되고, 이 예에서 다른 class를 미는 힘은 NONL의 20분의 1이다. NONL은 다른 class를 강하게 밀지만, 이미 prototype에 가까운 샘플의 gradient도 줄어들지 않고 class 안의 유사도를 맞추는 항이 없다.

### 최적 구조에 가까워질 때의 기울기

세 loss의 최적해는 같지만 그 근처의 기울기는 다르다. 앞에서 구한 하한을 A로 미분하면 다음과 같다. 모든 각도가 대칭인 구성에서는 하한이 실제 loss와 같으므로 이 값이 loss의 기울기다.

$$
\begin{aligned}
\text{NormFace, NTCE}:\quad&\frac{\partial\mathcal L}{\partial A}=-\beta\,(1-p(A)),\qquad p(A)=\frac{1}{1+(K-1)e^{-\beta A}}\\
\text{NONL}:\quad&\frac{\partial\mathcal L}{\partial A}=-\beta
\end{aligned}
$$

p(A)는 정답 class의 softmax 확률이다. 온도가 낮으면 구조가 완성되기 전에 p(A)가 1에 가까워지므로 NormFace와 NTCE에서는 A를 키우는 기울기가 없어진다. NONL에는 이 인자가 없다. K = 100, A = 0.7에서 두 기울기의 비는 τ = 0.07일 때 247, 0.1일 때 13, 0.3일 때 1.1이다. 이 분석대로라면 NONL의 이점은 낮은 온도에서만 나타나야 한다.

고정 특징 실험의 결과는 이 예측과 같았다. 균형 데이터로 같은 횟수만큼 학습했을 때 class 평균과 prototype의 거리 제곱은 τ = 0.5에서 세 loss 모두 0.000이고, τ = 0.1에서는 NormFace 0.071, NTCE 0.216, NONL 0.000이다. 정확도에서도 같은 경향이 나타나는지는 Ablation Study에서 확인했다.

분모에서 정답 항을 빼면 1 − p가 없어지는 성질은 논문이 인용한 decoupled contrastive learning(DCL)이 self-supervised loss에서 보고한 것과 같다. 논문은 NONL이 빨리 수렴하는 이유를 분모에 있는 같은 class의 샘플이 만드는 충돌로 설명한다. NormFace의 분모에는 다른 샘플이 없으므로 NormFace와의 차이는 이 충돌이 아니라 1 − p로 설명된다. 온도가 수렴에 미치는 영향은 논문이 향후 과제로 남긴 부분이다.

### 점수에 포함되는 class 비율

데이터가 충분히 많고 점수 함수에 제한이 없다고 가정하면 각 loss를 최소로 만드는 점수를 구할 수 있다. a(x)와 b(c)는 loss가 정하지 않는 임의의 함수다.

$$
\begin{aligned}
S_{\text{NormFace}}(x,c)&=\log p(c\mid x)+a(x)\\
S_{\text{NTCE}}(x,c)&=\log p(c\mid x)-\log p(c)+b(c)\\
S_{\text{NONL}}(x,c)&=\log\frac{p(c\mid x)}{1-p(c\mid x)}-\log\frac{p(c)}{1-p(c)}+b(c)
\end{aligned}
$$

NormFace의 점수에는 class 비율 p(c)가 포함되고 NTCE와 NONL에는 포함되지 않는다. Softmax의 점수에 log p(c)를 더해 학습하는 logit adjustment도 $$\log p(c\mid x)-\log p(c)$$를 학습한다. 불균형 데이터로 학습하고 균형 데이터로 평가할 때 유리한 점수다.

대신 NTCE와 NONL에는 b(c)가 남는다. 한 열의 모든 점수에 같은 값을 더해도 loss가 변하지 않으므로, class끼리 점수를 비교할 때 필요한 기준이 loss에서 정해지지 않는다. 균형 데이터의 최적해에서는 대칭이어서 문제가 없지만 불균형 데이터에서는 보장이 없다. 이 차이가 실제 정확도에 어떻게 나타나는지는 실험 결과의 long-tail 절에서 확인했다.

## SCL과 class 평균 분류기 (식 2, 6, 정리 4.2)

SCL은 두 augmentation을 합친 2M개의 투영 특징 $$a_i$$에 대해, 같은 class의 다른 샘플 C(i)를 positive로 사용한다(식 2).

$$
\mathcal L_{\text{SCL}}=-\frac1{2M}\sum_{i=1}^{2M}\frac1{\lvert C(i)\rvert}\sum_{l\in C(i)}\log\frac{\exp(a_i^\top a_l/\tau)}{\sum_{j\ne i}\exp(a_i^\top a_j/\tau)}
$$

논문은 batch의 class 평균 $$\hat\mu_c$$를 prototype으로 사용하는 loss를 정의하고(식 6), 균형 데이터에서 두 loss의 최적해 집합이 같다고 증명한다(정리 4.2). $$n_c$$는 class c의 샘플 수다.

$$
\mathcal L_{\text{proto}}=-\frac1{2M}\sum_{i=1}^{2M}\log\frac{\exp(a_i^\top\hat\mu_{y_i}/\tau)}{-\exp(a_i^\top\hat\mu_{y_i}/\tau)+\sum_{c=1}^{K}n_c\exp(a_i^\top\hat\mu_c/\tau)}
$$

### 샘플마다 성립하는 부등식

샘플 i가 속한 class의 크기를 n, $$s=a_i^\top\hat\mu_{y_i}$$라 하면 자기 자신을 뺀 같은 class 샘플과의 평균 유사도 s'는 s보다 크지 않다.

$$
s'=\frac{ns-1}{n-1}=s-\frac{1-s}{n-1}\le s
$$

SCL의 분자는 s'로 정리된다. 분모에는 class별로 볼록 부등식을 적용한다.

$$
\begin{aligned}
\ell_i^{\text{SCL}}&\ge\log\Big(n-1+\sum_{c\ne y_i}n_c\,e^{(a_i^\top\hat\mu_c-s')/\tau}\Big)\\
&\ge\log\Big(n-1+\sum_{c\ne y_i}n_c\,e^{(a_i^\top\hat\mu_c-s)/\tau}\Big)=\ell_i^{\text{proto}}
\end{aligned}
$$

어떤 특징에서도 샘플마다 SCL의 loss가 class 평균 분류기의 loss보다 크거나 같다. Class 수나 균형 여부를 가정하지 않았고 투영 차원과도 관계없다. 논문은 SCL이 학습 과정 전체에서 class 평균 prototype을 향한다고 설명하는데, 최솟값의 위치만 말하는 정리 4.2보다 이 부등식이 그 설명에 직접적인 근거가 된다.

균형 batch에서 $$\ell_i^{\text{proto}}$$의 평균에 앞 절의 계산을 적용하면 하한은 $$\log(n-1+n(K-1)e^{-\beta})$$이고 simplex ETF에서만 등호가 성립한다. SCL도 이 구조에서 같은 값이 되므로 두 loss의 최적해는 같다.

### 논문의 증명에서 확인한 부분

논문은 다른 방법으로 증명한다. 분모에서 자기 항 대신 상수 $$e^{1/\tau}$$을 뺀 보조 loss를 만들어 두 loss의 공통 하한으로 사용하고, 세 loss의 최솟값이 simplex ETF에서 모두 같다고 적었다. 그런데 이 보조 loss에는 최솟값이 없다. 특징이 class 평균에서 떨어지면 분모가 0에 가까워지거나 음수가 되기 때문이다.

K = 2, class당 4개, τ = 0.1인 예에서 $$a_i^\top\hat\mu_{y_i}$$가 변할 때의 값을 계산했다. Simplex ETF는 이 값이 1인 경우다.

| 자기 class 평균과의 유사도 | SCL | Prototype loss | 논문의 보조 loss |
|---|---|---|---|
| 1.0 | 1.099 | 1.099 | 1.099 |
| 0.95 | 1.125 | 1.099 | 0.855 |
| 0.90 | 1.195 | 1.099 | 0.248 |
| 0.87 | 1.254 | 1.099 | −1.107 |
| 0.8614 | 1.273 | 1.099 | −6.744 |
| 0.85 | 1.299 | 1.099 | 정의되지 않음 |

보조 loss의 최솟값에 의존하는 단계는 그대로는 성립하지 않는다. 정리 4.2의 결론은 위의 부등식으로 증명되므로 달라지지 않는다.

### 적용 조건

SCL의 투영 head는 128차원을 출력한다. K = 1000의 simplex ETF에는 999차원이 필요하므로 ImageNet-1K의 SCL에는 정리 4.2가 가정한 최적 구조가 존재하지 않는다. 샘플별 부등식은 이 경우에도 성립한다. 또 식 6의 prototype은 batch 안의 class 평균이고 크기가 1보다 작을 수 있지만, 공개 코드의 고정 prototype(FP)은 학습 데이터 전체의 평균을 단위 벡터로 정규화한 값이다.

## Neural Collapse 지표

논문은 effective rank를 $$\exp(-\sum_i p_i\log p_i)$$, $$p_i=\sigma_i/\sum_j\sigma_j$$로 정의한다. σ는 공분산의 특이값이다. Table 3의 CIFAR-10/100 값 가운데 일부를 옮겼다.

| Loss | Class 안 (낮을수록 좋음) | Class 평균 (최적 9/99) | Weight Align | Instance Align |
|---|---|---|---|---|
| CE | 22.5 / 96.4 | 8.6 / 57.1 | 0.59 / 0.83 | 0.69 / 1.05 |
| ETF + DR | 9.0 / 18.4 | 8.9 / 94.8 | 0.58 / 0.59 | 0.59 / 0.61 |
| NormFace | 10.5 / 13.6 | 9.0 / 96.2 | 0.12 / 0.01 | 0.14 / 0.06 |
| NTCE | 9.0 / 12.6 | 9.0 / 99.0 | 0.08 / 0.01 | 0.10 / 0.05 |
| NONL | 4.0 / 11.4 | 9.0 / 99.0 | 0.11 / 0.01 | 0.16 / 0.06 |
| SCL + FP | 4.5 / 7.5 | 9.0 / 66.7 | 0.00 / 0.00 | 0.10 / 0.34 |

Class 평균의 rank와 정렬은 정규화한 세 loss가 cross-entropy보다 이론값에 훨씬 가깝다. Class 안의 effective rank는 해석에 주의가 필요하다. 논문은 이 값의 최적값을 0으로 적고 0에 가까워지면 붕괴한 것으로 설명한다. 그러나 특이값을 합으로 나누므로 공분산에 상수를 곱해도 값이 같고, 확률분포의 엔트로피에 지수를 취한 값이라 1보다 작아질 수 없다.

직접 계산하면 class 안의 분산을 0.354에서 $$3.5\times10^{-13}$$으로 줄여도 effective rank는 41.364로 같았고, 분산이 1.0이어도 한 방향에만 퍼져 있으면 1.001이었다. 이 지표는 분산의 크기가 아니라 분산이 퍼진 방향의 수를 잰다. NONL은 이 값이 가장 낮지만 샘플의 정렬 오차(Instance Align)는 NTCE보다 작지 않다. 붕괴의 정도를 비교하려면 class 안 분산과 class 사이 분산의 비율을 함께 보고해야 한다.

## 공개 코드에서 확인한 내용

NTCE와 NONL은 batch 안의 샘플끼리 비교하므로 GPU 사이에 특징을 모으는지가 중요하다. 공개 코드의 학습 루프는 각 GPU의 특징만으로 loss를 계산하고, 모든 GPU의 특징을 모으는 연산은 평가 지표를 구할 때만 사용한다. 논문의 ImageNet-1K 설정은 GPU 8개에 256장씩이다. 따라서 NTCE의 분모는 2,048개가 아니라 256개이고, 이는 class 수 1,000보다 적다. SCL도 같은 방식이다. Class 1,000개에서 GPU당 256장을 뽑으면 같은 class의 다른 이미지가 하나도 없을 확률이 샘플마다 77%이고, 이때 positive는 자기 이미지의 다른 augmentation뿐이다.

Batch 크기 실험인 Table 11도 이 조건에서 해석해야 한다. Batch를 2,048에서 4,096으로 늘리면 NTCE의 정확도가 76.0%에서 76.7%로 0.7점 높아지는데, 다른 샘플을 사용하지 않는 NormFace도 75.6%에서 76.4%로 0.8점 높아진다. NTCE의 상승을 비교 샘플이 늘어난 효과로 볼 근거가 없다. 큰 batch에서 사용한 GPU 수는 적혀 있지 않다.

그 밖에 재현할 때 필요한 내용은 다음과 같다.

- README는 NTCE와 NONL에 `--normalize --symmetric`을 함께 사용하도록 안내한다. 설정 파일의 기본값은 `false`이고, `--symmetric`이 빠지면 NONL의 분모는 식 5가 아니라 샘플의 행에서 정답이 아닌 prototype을 더한 값이 된다.
- `main_ce.py`가 불러오는 `imbalance_cifar` 모듈이 저장소에 없어 README의 첫 명령이 import에서 실패한다.
- CIFAR 설정 파일은 500 epoch, batch 256이고 논문은 1,000 epoch, batch 512다. ImageNet-100의 SCL 설정도 350 epoch, batch 128, learning rate 0.2로 논문의 500, 1,024, 0.8과 다르다.
- ImageNet-1K의 온도는 논문의 E절에 0.1, E.3절에 분류기 loss 0.2와 SCL 0.1로 다르게 적혀 있다. 설정 파일은 E.3절과 같다.

## 실험 결과

### 분류 정확도

CIFAR는 ResNet-18을 1,000 epoch, ImageNet은 ResNet-50을 500 epoch 학습했다(Table 1). CIFAR는 온도 11개 가운데 최고값이고, ImageNet-1K는 batch 2,048, 4,096, 8,192 가운데 최고값이다.

| Loss | CIFAR-10 | CIFAR-100 | ImageNet-100 | ImageNet-1K |
|---|---|---|---|---|
| CE | 94.6 | 72.1 | 84.4 | 75.4 |
| ETF + DR | 94.4 | 72.1 | 84.5 | 75.4 |
| NormFace | 94.8 | 72.4 | 84.4 | 76.4 |
| NTCE | 94.7 | 72.9 | 84.7 | 76.7 |
| NONL | 94.9 | 73.6 | 84.9 | 76.5 |

ImageNet-1K에서 cross-entropy 대비 상승폭은 1.0~1.3점이고, 그 가운데 1.0점은 정규화만 적용한 NormFace에서 나온다. NTCE와 NormFace의 차이는 0.3점이다. Cross-entropy의 75.4%는 torchvision이 90 epoch 학습으로 공개한 ResNet-50의 76.13%보다 낮다. Augmentation과 학습 길이가 달라 직접 비교할 수는 없지만, 기준값을 더 조정했을 때도 1점의 차이가 유지되는지는 이 표로 알 수 없다.

SCL에서는 고정 prototype이 linear probing과 CIFAR-10, CIFAR-100, ImageNet-1K에서 같고(95.0, 73.9, 75.1), ImageNet-100에서 84.8%보다 높은 86.8%다. 분류기 학습 90 epoch이 학습 데이터의 특징 추출 한 번으로 바뀐다. SCL의 ImageNet-1K 75.1%는 SupCon 원 논문이 batch 6,144와 AutoAugment로 보고한 78.7%보다 3.6점 낮다.

### 전이 학습과 ImageNet-C

ImageNet-1K에서 학습한 encoder를 고정하고 8개 데이터에서 선형 분류기를 학습한 결과는 평균 67.0(CE), 54.6(ETF + DR), 68.7(NormFace), 68.3(NTCE), 70.7(NONL)이다. NONL의 상승폭 3.7점 가운데 41%는 25.9에서 38.1로 높아진 Cars 하나에서 나온다. Cars를 제외한 7개 데이터의 평균은 CE 72.81, NormFace 74.31, NTCE 74.01, NONL 75.36이고 CE와 NONL의 차이는 2.54점이다. 논문의 5.5%는 상대 비율이다.

ImageNet-C의 mCE는 CE 80.1, NormFace 77.8, NTCE 77.6, NONL 77.8로 정규화한 세 loss가 비슷하다. ImageNet-C 원 논문의 ResNet-50은 clean error 23.9%, mCE 76.7로, 이 표의 다섯 모델보다 mCE가 낮다.

### Long-tail 분류

Class별 샘플 수를 지수적으로 줄인 CIFAR로 학습한 결과다(Table 6). 비율은 샘플이 가장 적은 class와 가장 많은 class의 샘플 수 비다.

| Loss | CIFAR-10-LT 0.1 | 0.02 | 0.01 | CIFAR-100-LT 0.1 | 0.02 | 0.01 |
|---|---|---|---|---|---|---|
| CE | 88.1 | 76.8 | 70.2 | 55.5 | 41.5 | 37.4 |
| ETF + DR | 88.0 | 77.8 | 71.3 | 54.4 | 40.6 | 36.2 |
| NormFace | 88.0 | 79.0 | 74.3 | 54.6 | 40.1 | 35.9 |
| NTCE | 88.8 | 80.8 | 77.3 | 56.8 | 43.7 | 39.0 |
| NONL | 89.2 | 80.5 | 76.3 | 57.4 | 44.7 | 40.0 |

NONL은 여섯 조건에서 cross-entropy보다 1.1~6.1점 높다. 논문은 NC 구조가 소수 class의 분리를 유지하기 때문이라고 설명한다. 그러나 최적해가 같은 NormFace는 CIFAR-100-LT의 세 조건에서 cross-entropy보다 0.9~1.5점 낮다. NTCE와 NormFace의 차이는 CIFAR-10-LT에서 0.8, 1.8, 3.0점으로 불균형이 심할수록 커진다. 구조가 아니라 앞에서 본 class 비율의 제거가 원인일 수 있다.

이를 확인하기 위해 작은 실험을 했다. 개 품종 10개로 이루어진 Imagewoof의 이미지에서 ImageNet-21k로 학습한 ViT-S/16의 8번째 block 출력을 추출했다. Class token과 patch 평균을 이어 붙인 768차원 특징이다. 그 위에 은닉 256, 출력 64차원의 투영 층과 prototype 10개를 학습했다. Class별 샘플 수는 같은 방식으로 줄이고 균형 검증 데이터로 평가했다. 표의 값은 5회 반복의 평균이다. 온도는 0.005~2.0 범위에서 loss마다 정확도가 가장 높은 값을 선택해 괄호에 적었고, 이 값은 모두 탐색 범위의 안쪽에 있다. Logit adjustment(LA)는 학습할 때 softmax 점수에 log p(c)를 더하는 방법이다. 사전 학습 데이터에 같은 품종이 들어 있으므로 절대값이 아니라 loss 사이의 차이만 비교한다.

| Loss | 균형 | 비율 0.1 | 비율 0.01 | 비율 0.01의 소수 class 3개 |
|---|---|---|---|---|
| CE | 84.0 | 76.6 | 56.9 | 18.6 |
| CE + LA | 84.0 | 78.8 | 64.8 | 39.6 |
| NormFace | 85.5 (1.0) | 75.8 (0.05) | 55.0 (0.05) | 15.9 |
| NormFace + LA | 85.5 (1.0) | 78.6 (0.1) | 62.5 (0.05) | 33.1 |
| NTCE | 85.5 (1.0) | 77.3 (0.1) | 58.9 (0.1) | 22.6 |
| NONL | 85.5 (1.0) | 76.5 (0.01) | 56.7 (0.01) | 20.7 |

균형 데이터에서는 정규화한 세 loss의 차이가 0.1점 이내다. 최적해가 같다는 앞의 분석과 맞는다. 불균형 조건에서는 논문과 같은 방향으로 NTCE와 NONL이 NormFace보다 높고, 비율 0.01에서 차이는 3.9점과 1.7점이다. 그러나 NormFace에 logit adjustment를 더한 효과가 비율 0.1에서 2.8점, 0.01에서 7.5점으로 더 크다.

이론대로라면 NTCE의 점수에는 class 비율이 없으므로 더 보정할 필요가 없다. 실제로는 비율 0.01에서 학습이 끝난 점수에서 log p(c)를 빼면 58.9%가 67.2%로 높아진다. 유한한 데이터로 학습한 점수는 여전히 다수 class로 치우쳐 있다.

NONL은 온도에 민감하다. 비율 0.01에서 NormFace의 최적 온도인 0.05를 사용하면 51.0%로 NormFace보다 4.0점 낮다. 학습된 구조도 균형 데이터에서와 다르다. 최고 정확도를 낸 τ = 0.01의 모델에서 샘플이 가장 적은 세 class의 평균 특징은 서로의 cosine이 0.87로 거의 같은 방향을 향한다(NormFace 0.03, NTCE −0.05). 소수 class가 분리된 구조를 유지해 정확도가 높아진다는 설명과 맞지 않는다.

입력을 ViT 마지막 층의 특징으로 바꿔도 비율 0.01에서 NormFace 86.6%, NTCE 88.0%, NormFace + LA 90.2%로 순서가 같았다. NONL은 시험한 가장 낮은 온도인 0.005에서 86.2%로 NormFace와 차이가 없었다.

Encoder를 고정한 작은 실험이므로 논문의 수치와 직접 비교할 수는 없다. 그러나 long-tail의 이점을 NC 구조의 효과로 설명하려면 logit adjustment와 비교해야 하는데 논문에는 이 비교가 없다. Logit adjustment 원 논문은 ResNet-32에서 비율 0.01의 정확도를 CIFAR-10-LT 72.8%에서 77.7%로, CIFAR-100-LT 38.4%에서 43.9%로 높였다. 이 논문의 NONL은 각각 70.2%에서 76.3%, 37.4%에서 40.0%다.

## Ablation Study

### 온도

CIFAR-100에서 온도에 따른 정확도(Table 9)와 앞에서 구한 $$p^*$$를 함께 정리했다.

| τ | 0.07 | 0.1 | 0.2 | 0.3 | 0.4 | 0.5 | 1.0 |
|---|---|---|---|---|---|---|---|
| $$p^*$$ (K = 100) | 1.000 | 0.996 | 0.612 | 0.227 | 0.112 | 0.071 | 0.027 |
| NormFace | 71.7 | 71.7 | 72.0 | 72.4 | 63.6 | 52.0 | 27.6 |
| NTCE | 72.0 | 71.7 | 72.9 | 71.4 | 64.0 | 52.3 | 28.2 |
| NONL | 73.2 | 73.6 | 72.5 | 71.6 | 63.4 | 52.6 | 26.8 |

세 loss 모두 τ = 0.4부터 정확도가 급격히 낮아진다. Cross-entropy의 72.1%보다 높은 온도는 NormFace와 NTCE가 각각 하나, NONL이 세 개다. 다만 0.07~0.3 안에서 정확도가 변하는 폭은 NormFace 0.7점, NTCE 1.5점, NONL 2.0점으로 NONL이 가장 크다. CIFAR-10에서는 τ = 0.7까지 대부분 94%대를 유지하고 0.8부터 86% 수준이 된다. Class가 많을수록 낮은 온도가 필요하다는 논문의 관찰은 $$p^*$$가 K에 따라 빠르게 작아지는 것과 방향이 같다.

NONL과 NormFace의 차이는 τ = 0.07, 0.1, 0.2에서 1.5, 1.9, 0.5점이고, 표에 옮기지 않은 온도까지 포함하면 0.3 이상에서는 −2.4~0.6점이다. 앞에서 구한 기울기의 비가 1에 가까워지는 온도부터 이점이 없어진다. 고정 특징 실험의 균형 데이터에서도 두 loss의 차이는 τ = 0.05에서 1.3점, 0.1에서 0.9점이고 0.2 이상에서는 0.1점 이내였다. 다만 CIFAR-10에서는 NONL이 0.1과 0.2에서 0.4점 높고 0.07에서는 1.7점 낮다. 최적 구조에 더 가까이 가는 것이 항상 정확도를 높이지는 않는다.

### 반복 실험

온도를 고정하고 seed를 바꾼 5회 반복에서 CIFAR-100의 정확도는 CE 72.16±0.20, NormFace 72.32±0.17, NTCE 72.78±0.21, NONL 73.38±0.28이다. 표준편차로 계산한 t 값은 CE와 NormFace 사이가 1.4, NormFace와 NTCE, NTCE와 NONL 사이가 각각 3.8이다. 크기를 없애는 것만으로 생긴 차이는 반복 편차 안에 있고, 분모를 바꾼 두 단계의 차이는 편차보다 크다. CIFAR-10에서는 네 loss가 94.52~94.84로 모두 0.32점 안에 있다.

### Batch 크기

ImageNet-1K에서 batch 2,048의 정확도는 CE 75.4, NormFace 75.6, NTCE 76.0, NONL 75.0이다. NONL은 이 크기에서 cross-entropy보다 낮고, 4,096에서 76.2, 8,192에서 76.5가 된다. Batch를 키우기 어려운 환경에서는 NTCE나 NormFace가 안전하다.

### 투영 head

SCL에서 투영 head를 제거하면 CIFAR-100의 고정 prototype은 73.9에서 71.4로, ImageNet-1K는 75.1에서 70.1로 낮아진다. 고정 prototype의 정확도는 투영 head를 사용한 학습을 전제로 한 결과다.

## 한계와 의문점

첫째, 정리가 세 loss를 구별하지 못한다. 최적해가 같으므로 NTCE와 NONL의 이점은 최적해에 도달하는 과정에서 찾아야 하는데, 논문은 수렴 속도와 온도별 정확도를 측정했지만 온도에 따라 loss 사이의 차이가 달라지는 이유는 분석하지 않았다. ReLU가 있는 ResNet에서는 정리 4.1의 가정도 성립하지 않는다.

둘째, long-tail의 이점을 NC 구조로 설명하는 근거가 부족하다. 최적해가 같은 NormFace는 CIFAR-100-LT에서 cross-entropy보다 낮고, class 비율을 직접 보정하는 logit adjustment가 비교 대상에 없다. ETF + DR의 원 논문은 CIFAR-100-LT 비율 0.01에서 cross-entropy 43.0%, ETF + DR 45.3%를 보고했는데(함께 실린 CIFAR-10-LT 값으로 보아 mixup을 적용한 조건), 이 논문에서는 37.4%와 36.2%로 순서가 반대다.

셋째, 비교 조건이 고르지 않다. 정규화한 loss는 온도 11개 가운데 최고값을, cross-entropy는 한 가지 설정의 값을 보고한다. 온도는 검증 데이터의 정확도로 선택했고, ImageNet-1K의 batch 크기도 같은 방식이다. 고정한 온도의 반복 실험은 CIFAR에만 있다.

넷째, 비교 샘플의 수가 성능의 원인인지 확인할 수 없다. 공개 코드가 GPU마다 loss를 계산하므로 표의 batch 크기는 분모의 크기와 다르다. GPU 사이에 특징을 모은 경우와 모으지 않은 경우의 비교가 필요하다.

## 실무 적용 시 고려사항

세 loss는 특징, prototype, 정답만 있으면 계산할 수 있다. 다음 코드는 모든 GPU의 특징을 모아 식 3~5를 계산한다. `weight`는 DDP로 감싼 모델의 forward 출력으로 함께 반환해야 gradient가 동기화된다.

```python
import torch
import torch.distributed as dist
import torch.nn.functional as F
from torch.distributed.nn.functional import all_gather

def prototype_loss(z, weight, y, tau, kind="ntce", log_prior=None):
    """z: (M, d) 특징, weight: (K, d) prototype, y: (M,) 정답
    log_prior: 학습 데이터의 class별 log 비율 (K,), NormFace에만 사용"""
    u, w = F.normalize(z, dim=1), F.normalize(weight, dim=1)
    if kind == "normface":              # 샘플별 loss라 모을 필요가 없다
        s = (u @ w.T).float() / tau
        return F.cross_entropy(s if log_prior is None else s + log_prior, y)
    if dist.is_available() and dist.is_initialized():
        # 모든 GPU의 특징을 모은다. gradient도 원래 GPU로 전달된다
        u, y = torch.cat(all_gather(u)), torch.cat(all_gather(y))
    s = (u @ w.T).float() / tau
    pos = s.gather(1, y[:, None])[:, 0]
    if kind == "nonl":                  # 분모에서 같은 class를 뺀다
        s = s.masked_fill(F.one_hot(y, len(w)).bool(), float("-inf"))
    return (torch.logsumexp(s, 0)[y] - pos).mean()
```

CPU 프로세스 2개로 시험했을 때 gradient는 한 프로세스에서 전체 batch를 계산한 결과와 같았다(최대 차이 1.2e-7). 특징을 모으지 않고 프로세스마다 계산하면 무작위 입력의 작은 모델에서 encoder gradient의 상대 차이가 NTCE 0.55, NONL 0.66이었고, NormFace는 차이가 없었다.

적용할 때 확인할 내용은 다음과 같다.

- 불균형 데이터에서는 loss를 바꾸기 전에 logit adjustment를 먼저 비교한다. 코드의 `log_prior`에 class별 log 비율을 넣으면 되고, 위의 실험에서는 NTCE와 NONL보다 효과가 컸다.
- 온도는 loss와 데이터 조건마다 다시 탐색한다. 위의 실험에서 최적 온도는 균형 데이터에서 세 loss 모두 1.0이었지만, 비율 0.01에서는 NormFace 0.05, NTCE 0.1, NONL 0.01이었다.
- 추론에서 class만 필요하면 특징의 정규화를 생략할 수 있다. $$\lVert z\rVert$$로 나누어도 점수의 순서가 같으므로, $$\hat w_c$$를 저장한 bias 없는 선형 층 하나로 배포하면 된다. 연산량은 기존 분류기와 같다.
- Softmax 출력을 확신도로 사용하려면 검증 데이터로 추론용 온도를 다시 정해야 한다. τ = 0.2, K = 1000으로 학습한 모델의 정답 확률은 최적해에서도 0.13이다.
- 고정 prototype은 분류기 학습을 없애지만 추론에 투영 head가 필요하다. ResNet-50에서 선형 분류기는 2.05M개, 투영 head와 prototype은 4.59M개의 파라미터를 사용한다.
- NC 지표를 기록한다면 ReLU로 끝나는 backbone에서는 class 평균에서 전체 평균을 뺀 뒤 prototype과 비교해야 최적값이 0이 된다.

## 결론

이 논문은 분류기의 가중치와 특징을 단위 구 위에 두고, softmax를 샘플 방향으로 계산하는 NTCE와 NONL을 제안한다. CIFAR-100의 반복 실험에서 NONL은 cross-entropy보다 1.2점 높고, ImageNet-1K에서는 정규화만으로 1.0점, NTCE로 0.3점이 더해진다. SCL의 class 평균을 분류기로 사용하는 방법은 linear probing과 같거나 높은 정확도를 특징 추출 한 번으로 얻는다. 이 방법의 근거는 샘플마다 성립하는 부등식으로 더 간단하게 보일 수 있다.

이론의 설명은 구분해서 받아들일 필요가 있다. 세 loss의 최적해는 같고, NONL의 이점은 낮은 온도에서 기울기가 없어지지 않는 성질로 설명된다. ReLU로 끝나는 ResNet에서는 최적해 자체가 논문의 구조와 다르다. 공개 코드는 GPU마다 loss를 따로 계산하고, long-tail 실험에는 class 비율을 보정한 기준이 빠져 있다. 적용할 때는 NormFace와 logit adjustment를 기준으로 두고 온도를 함께 탐색해 비교하는 것이 좋다.
