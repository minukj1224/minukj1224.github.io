---
layout: post
title: "[논문리뷰] Logit Standardization in Knowledge Distillation"
date: 2024-04-26 08:12:00 +0900
categories:
  - 논문리뷰
tags:
  - Knowledge Distillation
  - Temperature
  - Softmax
  - CVPR 2024
excerpt: "Logit Standardization 논문 리뷰. 이미지마다 logit을 표준화해 teacher와 student가 temperature를 따로 갖게 하는 지식 증류 논문으로, 수식 유도와 공개 teacher로 계산한 결과를 함께 정리했다."
math: true
---

> CVPR 2024. [[논문 링크](https://arxiv.org/abs/2403.01427)] [[Github](https://github.com/sunshangquan/logit-standardization-kd)]  
> 저자: Shangquan Sun, Wenqi Ren, Jingzhi Li, Rui Wang, Xiaochun Cao (Institute of Information Engineering CAS, University of Chinese Academy of Sciences, Sun Yat-sen University)  
> 출판일: 2024년 3월 3일 (arXiv)  
> 리뷰 기준: arXiv v1 (2024년 3월 3일), 공식 코드 2024년 4월 16일 버전

## 소개

지식 증류(KD)는 teacher의 출력 확률을 student가 따라 하도록 학습하는 방법이다. 두 모델의 logit을 같은 temperature로 나눈 뒤 softmax를 적용하고 KL divergence를 줄인다. 이 논문은 두 모델이 temperature를 공유할 이유가 없다고 설명한다. 공유하면 작은 student가 teacher의 logit 크기까지 맞춰야 하고, 이것이 불필요한 제약이라는 주장이다.

제안하는 방법은 loss를 계산하기 전에 이미지마다 logit을 평균 0, 표준편차 1로 바꾸는 것이다. 코드로 두 줄이면 되고 KD, CTKD, DKD, MLKD에 모두 붙일 수 있다. CIFAR-100의 14개 조합에서 KD의 정확도가 평균 1.28%p 높아진다.

논문과 공식 코드를 읽고, 공개된 teacher 가중치 3개를 CIFAR-100 test set에서 실행해 논문의 설명을 확인했다. 공식 저장소의 학습 로그도 표와 비교했다. 논문의 student 학습은 재현하지 않았고, 고정된 특징 위의 선형 student로 작은 실험을 했다. 확인한 내용은 다음과 같다.

1. 표준화에서 평균을 빼는 단계는 학습에 영향을 주지 않는다. Softmax에서 약분되므로 표준편차로 나누는 단계만 효과가 있다.
2. Ablation 표의 네 열은 수식으로 두 종류의 loss이다. 같은 loss인 두 열의 정확도가 최대 3.3%p까지 다르게 적혀 있다.
3. 표준화한 KD는 logit의 Pearson 상관을 높이는 loss와 거의 같다. 상관을 먼저 loss로 쓴 DIST가 비교표에 없고, 겹치는 다섯 조합의 평균은 DIST가 0.36%p 높다.
4. KD loss는 student logit의 크기를 정하지 못한다. 공개 로그의 ResNet8×4는 76%를 맞히면서 test cross-entropy가 3.9이다.
5. Learning rate를 낮추면 logit의 크기가 함께 줄어든다. 평형 조건을 유도했고, 공개 로그와 직접 학습한 선형 student에서 확인했다.
6. Class가 두 개이면 teacher의 정보를 전달하지 못한다. 표준화한 logit이 항상 1과 -1이기 때문이다.
7. Temperature를 자유롭게 정해도 된다는 유도에는 오류가 있다. 승수는 조건식으로 정해지고, 공개 teacher 3개에서는 test 이미지의 72~79%에서 무한대가 된다.

## Temperature와 softmax

### KD의 loss (식 1~3)

이미지 $$x$$에 대한 student와 teacher의 logit을 $$z,v\in\mathbb R^K$$로 쓴다. $$K$$는 class의 수이다. Temperature가 $$T$$이면 student의 확률은 다음과 같고, teacher의 확률 $$q(v)$$도 같은 식이다.

$$
q(z)_k=\frac{\exp(z_k/T)}{\sum_m\exp(z_m/T)}
$$

KD는 두 확률의 KL divergence를 줄인다.

$$
\mathcal L_{KL}=\sum_kq(v)_k\log\frac{q(v)_k}{q(z)_k},\qquad
\frac{\partial\mathcal L_{KL}}{\partial z}=\frac1T\big(q(z)-q(v)\big)
$$

논문은 이 loss와 cross-entropy $$-\sum_kq(v)_k\log q(z)_k$$가 이론적으로는 같지만, $$q(v)$$의 entropy 항 때문에 gradient가 달라진다고 적었다. 이 설명은 맞지 않다. Teacher와 $$T$$가 고정되어 있으면 entropy 항은 $$z$$에 대해 상수이므로 두 loss의 gradient는 같다. CTKD처럼 $$T$$를 학습할 때만 $$q(v)$$가 변하므로 차이가 생긴다.

### Entropy 최대화로 유도한 temperature (식 4~8)

논문은 softmax를 제약이 있는 entropy 최대화의 해로 유도한다. 확률의 합이 1이고, logit의 기댓값이 정답 class $$y$$의 logit과 같다는 두 조건을 둔다.

$$
\max_q\ -\sum_kq_k\log q_k\quad\text{s.t.}\quad\sum_kq_k=1,\qquad\sum_kv_kq_k=v_y
$$

두 조건의 라그랑주 승수를 $$\alpha_1,\alpha_2$$로 쓰고 $$q_k$$로 미분해 0으로 두면 softmax가 나온다.

$$
-1-\log q_k+\alpha_1+\alpha_2v_k=0
\ \Longrightarrow\
q_k=\frac{\exp(\alpha_2v_k)}{\sum_m\exp(\alpha_2v_m)}
$$

Student에는 조건 $$\sum_kz_kq(z)_k=\sum_kz_kq(v)_k$$를 하나 더 둔다. 승수 두 개의 합을 $$\beta$$로 쓰면 형태가 같은 식이 된다.

$$
q(z)_k=\frac{\exp(\beta z_k)}{\sum_m\exp(\beta z_m)}
$$

$$\alpha_2=\beta=1/T$$이면 기존의 KD이다. 논문은 조건식에 승수가 나타나지 않으므로 승수를 식으로 정할 수 없고, 따라서 teacher와 student가 다른 값을 쓰거나 이미지마다 다른 값을 써도 된다고 결론을 내린다.

### 승수는 조건식으로 정해진다

이 결론은 유도에서 나오지 않는다. 구한 softmax를 둘째 조건에 대입하면 승수가 정해지기 때문이다. 기댓값을 $$\alpha$$로 미분하면 분산이 된다.

$$
E(\alpha)=\sum_kv_kq_k(\alpha),\qquad
\frac{dE}{d\alpha}=\sum_kv_k^2q_k-\Big(\sum_kv_kq_k\Big)^2=\mathrm{Var}_q[v]\ \ge0
$$

$$E(\alpha)$$는 계속 증가하고 $$\alpha=0$$에서 logit의 평균 $$\bar v$$, $$\alpha\to\infty$$에서 최댓값이 된다. 따라서 $$E(\alpha)=v_y$$의 해는 정답 logit의 위치로 하나만 정해진다. 공개된 teacher 3개를 CIFAR-100 test 이미지 10,000장에 적용해 해를 구했다.

| 정답 logit의 위치 | $$\alpha$$ | ResNet56 (%) | WRN-40-2 (%) | ResNet32×4 (%) |
|---|---|---|---|---|
| 최댓값 (맞게 예측한 이미지) | 무한대 | 72.41 | 75.61 | 79.42 |
| 평균과 최댓값 사이 | 양수 | 27.31 | 24.04 | 20.28 |
| 평균보다 작음 | 음수 | 0.28 | 0.35 | 0.30 |

맞게 예측한 이미지에서는 조건을 만족하는 분포가 one-hot뿐이다. 즉 논문의 조건을 그대로 쓰면 temperature는 대부분 0이고 일부는 음수가 된다. 식 7의 두 조건도 일반적으로 함께 성립하지 않는다. 같은 기댓값이 $$z_y$$이면서 $$\sum_kz_kq(v)_k$$여야 하기 때문이다.

Temperature를 따로 정해도 된다는 결론 자체는 문제가 없다. 조건의 우변을 임의의 값 $$c$$로 두면 $$c$$마다 $$\alpha$$가 하나씩 대응한다. 즉 temperature의 선택은 기댓값을 얼마로 둘지에 대한 설계이고, 유도에서 얻은 자유도가 아니다.

## Temperature를 공유할 때의 문제 (식 9~12)

Temperature가 다른 일반적인 경우를 쓰려고 논문은 logit의 이동량과 크기를 나타내는 $$a$$와 $$b$$를 둔다.

$$
q(z;a_S,b_S)_k=\frac{\exp[(z_k-a_S)/b_S]}{\sum_m\exp[(z_m-a_S)/b_S]}
$$

학습이 끝나 두 분포가 같아졌다고 가정한다. 두 class $$i,j$$의 확률비를 비교하고 $$j$$에 대해 평균하면 식 9가 된다.

$$
\frac{z_i-z_j}{b_S}=\frac{v_i-v_j}{b_T}
\ \Longrightarrow\
\frac{z_i-\bar z}{b_S}=\frac{v_i-\bar v}{b_T}
$$

양변을 제곱해 $$i$$에 대해 평균하면 표준편차의 관계를 얻는다.

$$
\frac{\sigma(z)}{\sigma(v)}=\frac{b_S}{b_T}
$$

$$b_S=b_T$$이면 $$z=v+\Delta$$이고 $$\sigma(z)=\sigma(v)$$이다. Student는 teacher의 logit을 상수 차이까지 맞추고 표준편차도 같게 해야 한다. 분류에 필요한 것은 class 사이의 순서와 상대적인 간격이므로, 작은 student에게는 지나친 조건이라는 것이 논문의 설명이다.

## Logit Standardization

### Z-score와 전체 loss (Algorithm 1, 2)

논문은 $$a$$를 평균, $$b$$를 표준편차에 비례하게 정한다. 기본 temperature $$\tau$$는 두 모델이 공유한다.

$$
\mathcal Z(x;\tau)=\frac{x-\bar x}{\tau\,\sigma(x)}
$$

이렇게 하면 식 12의 관계가 항상 성립하므로 student의 표준편차가 자유로워진다. 전체 loss는 다음과 같다. $$q$$는 표준화한 logit의 softmax이고, CE에는 원래의 logit을 사용한다.

$$
\mathcal L=\lambda_{CE}\,\mathcal L_{CE}\big(y,\mathrm{softmax}(z)\big)+\lambda_{KD}\,\tau^2\,\mathcal L_{KL}\big(q(v)\,\Vert\,q(z)\big)
$$

공식 코드의 기본값은 $$\tau=2$$, $$\lambda_{KD}=9$$, $$\lambda_{CE}=0.1$$이다. 논문은 표준화한 logit이 평균 0, 표준편차 $$1/\tau$$이고 순서가 유지되며 범위가 $$\pm\sqrt{K-1}/\tau$$로 제한된다고 정리한다. 마지막 성질은 다음과 같이 확인할 수 있다. $$\tau=1$$일 때 한 원소가 $$h$$이면 나머지 $$K-1$$개의 합은 $$-h$$이고, 제곱합은 모두 같은 값일 때 가장 작다.

$$
h^2+\frac{h^2}{K-1}\le\sum_k\mathcal Z_k^2=K
\ \Longrightarrow\
\lvert h\rvert\le\sqrt{K-1}
$$

Figure 2의 예시는 이 방법의 동기를 보여 준다. Class가 4개이고 teacher의 logit은 (1, 4, 3, 2)이다.

| Student의 logit | 예측 | KL, 표준화 전 | KL, 표준화 후 |
|---|---|---|---|
| (1, 2.8, 3, 2) | 틀림 | 0.1749 | 0.0995 |
| (0.1, 0.4, 0.3, 0.2) | 맞음 | 0.3457 | 0 |

둘째 student는 teacher의 logit을 10분의 1로 줄인 것이어서 순서와 상대적인 간격이 완전히 같다. 그런데 표준화하지 않으면 예측이 틀린 첫째 student의 loss가 더 작다. 직접 계산해도 같은 값이 나온다. 다만 0.0995는 표준편차를 $$K-1$$로 나누어 구했을 때의 값이고, 논문의 식대로 $$K$$로 나누면 0.1347이다. 공식 코드도 PyTorch의 기본값인 $$K-1$$을 사용한다.

### 평균을 빼는 단계의 효과

Softmax는 모든 logit에 같은 값을 더해도 변하지 않는다. 표준편차도 이동에 영향을 받지 않는다. 따라서 평균을 빼거나 빼지 않거나 확률이 같다.

$$
\mathrm{softmax}\Big(\frac{z-\bar z}{\tau\sigma(z)}\Big)=\mathrm{softmax}\Big(\frac{z}{\tau\sigma(z)}\Big)
$$

두 식은 $$z$$의 함수로서 같으므로 gradient도 같다. 논문도 4.2절에서 이동량 $$a$$가 약분된다고 적었다. 이 방법이 실제로 바꾸는 것은 표준편차로 나누는 부분 하나이다.

평균은 표준화하지 않아도 0이 된다. 마지막 선형 층의 class별 가중치를 $$w_k$$, 입력 특징을 $$f$$로 쓴다. CE와 KL은 모두 $$z$$에 대한 gradient의 합이 0이다.

$$
\sum_k\frac{\partial\mathcal L}{\partial z_k}=\sum_k(q_k-p_k)=0
\ \Longrightarrow\
\sum_k\frac{\partial\mathcal L}{\partial w_k}=\sum_k\frac{\partial\mathcal L}{\partial z_k}\,f=0
$$

Class 평균 $$\bar w$$에는 loss의 gradient가 전달되지 않고 weight decay만 작용한다. CIFAR-100의 공식 설정으로 계산하면 $$\bar w$$는 학습이 끝날 때 초깃값의 $$e^{-30}$$배로 줄어든다. 공개된 teacher의 가중치에서 직접 확인했다.

| Teacher | 가중치의 RMS | $$\bar w$$의 RMS | Logit 평균 |
|---|---|---|---|
| ResNet56 | 0.24 | $$1.7\cdot10^{-7}$$ | $$-9.5\cdot10^{-6}$$ |
| WRN-40-2 | 0.17 | $$1.1\cdot10^{-7}$$ | $$-7.4\cdot10^{-7}$$ |
| ResNet32×4 | 0.11 | $$1.6\cdot10^{-7}$$ | $$5.6\cdot10^{-6}$$ |

$$\bar w$$는 float32의 반올림 오차 수준이다. 논문은 평균이 0이라는 가정이 실제로는 성립하지 않는다고 적었지만, 이 teacher들에서는 사실상 정확히 성립한다. Figure 5a는 큰 teacher일수록 logit 평균이 0에 가깝다고 해석하는데, 가로축의 단위가 $$10^{-5}$$이다. 모델 크기의 성질이 아니라 반올림 오차를 그린 것이다.

### 표준편차로 나누는 단계의 효과

표준편차로 나누는 것은 이미지마다 다른 temperature $$T=\tau\sigma$$를 쓰는 것과 같다. Teacher 3개의 표준편차와 soft label을 측정했다.

| 항목 | ResNet56 | WRN-40-2 | ResNet32×4 |
|---|---|---|---|
| 표준편차의 평균 | 3.90 | 2.94 | 2.14 |
| 표준편차의 5~95% 구간 | 2.96~4.95 | 2.16~3.80 | 1.52~2.86 |
| $$\tau=2$$에 해당하는 평균 $$T$$ | 7.8 | 5.9 | 4.3 |
| Soft label의 최댓값, $$T=4$$ | 0.265 | 0.246 | 0.188 |
| Soft label의 최댓값, 표준화 | 0.065 | 0.098 | 0.146 |
| 정답 여부의 AUROC, 표준편차 | 0.579 | 0.560 | 0.587 |
| 정답 여부의 AUROC, $$T=1$$ | 0.854 | 0.862 | 0.868 |
| 정답 여부의 AUROC, $$T=4$$ | 0.818 | 0.814 | 0.821 |
| 정답 여부의 AUROC, 표준화 | 0.835 | 0.854 | 0.866 |

작은 teacher일수록 logit이 크다. 같은 $$T=4$$를 쓰면 ResNet56의 soft label이 ResNet32×4보다 뚜렷하지만, 정확도는 ResNet56이 7.0%p 낮다. 표준화하면 정확한 teacher의 soft label이 더 뚜렷해져 순서가 바로잡힌다. ResNet32×4에서는 $$\tau=2$$가 기존의 $$T=4$$와 거의 같다.

표준화하면 표준편차에 담긴 정보는 없어진다. 잃는 것이 많지는 않다. 표의 마지막 네 행은 teacher의 예측이 맞은 이미지와 틀린 이미지를 구분하는 AUROC이다. 표준편차만 쓰면 0.56~0.59로 거의 구분하지 못하고, soft label의 최댓값은 표준화한 쪽이 $$T=4$$보다 잘 구분하고 $$T=1$$에 가깝다. 이미지마다 다른 logit의 크기는 teacher의 확신을 잘 나타내지 않으므로, 없애는 것이 합리적이다. 이 분석은 논문에 없지만 제안한 방법을 지지하는 결과이다.

### Pearson 상관과의 관계

표준화한 logit을 $$\hat z,\hat v$$로 쓴다. $$\tau$$가 크면 softmax를 1차식으로 근사할 수 있다. 평균이 0이므로 $$q_k\approx\frac1K(1+\hat z_k/\tau)$$이고, 이 식을 KL divergence에 넣으면 제곱 오차가 남는다.

$$
\tau^2\mathcal L_{KL}\ \approx\ \frac{1}{2K}\sum_k(\hat v_k-\hat z_k)^2
=1-\frac1K\sum_k\hat v_k\hat z_k=1-\rho(v,z)
$$

$$\hat v$$와 $$\hat z$$의 제곱합이 모두 $$K$$이므로 마지막 등호가 성립하고, $$\rho$$는 두 logit의 Pearson 상관계수이다. 즉 표준화한 KD loss는 $$\tau$$가 클 때 logit의 상관을 높이는 loss와 같다. 실제 teacher의 logit으로 비교했다. ResNet56을 student, WRN-40-2를 teacher로 두면 $$1-\rho$$의 평균은 0.2315이다.

| $$\tau$$ | 1 | 2 | 3 | 4 | 8 |
|---|---|---|---|---|---|
| $$\tau^2\mathcal L_{KL}$$의 평균 | 0.309 | 0.281 | 0.258 | 0.249 | 0.238 |
| 이미지별 $$1-\rho$$와의 상관계수 | 0.633 | 0.873 | 0.961 | 0.983 | 0.997 |

기본값 $$\tau=2$$에서는 상관 loss보다 21% 크다. 큰 logit을 더 중요하게 반영하는 고차항이 남아 있기 때문이다. $$\tau=4$$부터는 차이가 작다.

Pearson 상관을 KD에 쓰는 방법은 NeurIPS 2022의 DIST가 제안했다. DIST는 softmax 출력의 상관을 이미지 안의 class 사이와 batch 안의 이미지 사이에서 각각 계산한다. 이 논문도 student가 teacher의 순서만 맞추면 충분하다는 근거로 DIST를 인용하지만, 두 loss의 관계를 설명하지 않고 비교표에도 넣지 않았다.

## Gradient와 logit의 크기

### Student logit에 대한 gradient

표준화가 학습에 주는 영향은 gradient에서 분명해진다. $$\hat z$$를 $$z$$로 미분한 행렬을 곱하면 다음 식을 얻는다. 식 안의 $$q$$는 표준화한 logit의 softmax이고 $$\mathbf 1$$은 모든 원소가 1인 벡터이다.

$$
\frac{\partial(\tau^2\mathcal L_{KL})}{\partial z}
=\frac{\tau}{\sigma(z)}\Big(I-\frac{\mathbf 1\mathbf 1^\top}{K}-\frac{\hat z\hat z^\top}{K}\Big)\big(q(z)-q(v)\big)
$$

가운데 행렬은 $$\mathbf 1$$과 $$\hat z$$ 방향의 성분을 제거하는 투영이다. 유한 차분과 비교해 차이가 $$10^{-10}$$ 이하인 것을 확인했다. 이 식에서 세 가지를 알 수 있다.

- Logit의 크기: gradient가 $$z$$와 수직이므로 KD loss는 student logit의 크기를 바꾸는 방향으로 작용하지 않는다.
- Gradient의 크기: $$1/\sigma(z)$$에 비례한다. Logit이 작아지면 gradient가 커지고, logit이 크면 작아진다. 논문이 $$\lambda_{KD}$$를 크게 두는 이유 중 하나로 든 내용이다.
- 자유도: 일반적인 softmax는 logit의 차이 $$K-1$$개를 학습하지만, 표준화하면 $$K-2$$개만 남는다.

### Class가 두 개인 경우

셋째 성질 때문에 $$K=2$$이면 학습할 것이 남지 않는다. 표준화한 logit이 입력과 관계없이 항상 1과 -1이기 때문이다.

$$
\mathcal Z(z)=\Big(\frac{z_1-z_2}{\lvert z_1-z_2\rvert},\ \frac{z_2-z_1}{\lvert z_1-z_2\rvert}\Big)
$$

두 모델의 예측이 같으면 loss가 0이고, 다르면 loss는 양수의 상수이며 gradient는 0이다. 정상과 불량을 구분하는 이진 분류에서는 이 방법이 teacher의 정보를 전달하지 못한다. 논문의 실험은 class가 100개와 1,000개인 데이터뿐이어서 이 문제가 드러나지 않는다.

### Student의 확률

KD loss가 크기를 정하지 않으므로 student logit의 크기는 가중치가 0.1인 CE와 weight decay, 모델의 구조가 정한다. 공식 저장소에 있는 KD+Ours 학습 로그 14개에서 마지막 epoch의 test cross-entropy를 읽었다. 100개 class를 균일하게 예측하면 4.61이고, 공개된 teacher 3개는 0.88~1.18이다.

| Teacher | Student | 정확도 (%) | Test cross-entropy |
|---|---|---|---|
| WRN-40-2 | ResNet8×4 | 76.69 | 3.98 |
| ResNet32×4 | ResNet8×4 | 76.28 | 3.88 |
| ResNet32×4 | WRN-16-2 | 75.82 | 2.48 |
| VGG13 | VGG8 | 74.50 | 1.84 |
| VGG13 | MobileNetV2 | 69.09 | 1.56 |
| WRN-40-2 | MobileNetV2 | 69.35 | 1.32 |
| ResNet50 | MobileNetV2 | 69.03 | 1.28 |
| 나머지 조합 | 7개 | 71.22~77.98 | 1.01~1.25 |

ResNet8×4는 76%를 맞히면서 확률은 균일한 예측에 가깝다. 공개 노트북에 저장된 출력에서도 이 student의 logit 표준편차는 평균 0.237이다. 표준편차가 이 정도이면 확률의 상한은 9.7%이다.

$$
p_{\max}\le\frac{1}{1+(K-1)\exp\big(-K\sigma/\sqrt{K-1}\big)}
$$

정확도에는 문제가 없지만 확률을 그대로 쓸 수 없는 모델이다. 논문은 logit의 크기가 자유로워진 것을 장점으로만 설명하고, 확률이 어떻게 되는지는 다루지 않는다.

### Learning rate와 logit의 크기

ResNet8×4의 cross-entropy는 처음부터 높지 않다. 공식 설정은 150 epoch에서 learning rate를 10분의 1로 낮추는데, 로그를 보면 그 직후에 정확도가 크게 오르고 cross-entropy도 함께 올라간다.

| Epoch | 100 | 149 | 151 | 160 | 180 | 240 |
|---|---|---|---|---|---|---|
| 정확도 (%), teacher ResNet32×4 | 58.51 | 58.66 | 74.23 | 75.40 | 74.53 | 76.28 |
| Cross-entropy, teacher ResNet32×4 | 2.30 | 2.32 | 2.41 | 3.09 | 3.83 | 3.88 |
| 정확도 (%), teacher WRN-40-2 | 65.38 | 63.48 | 73.75 | 75.44 | 74.91 | 76.69 |
| Cross-entropy, teacher WRN-40-2 | 2.63 | 2.64 | 2.72 | 3.23 | 3.77 | 3.98 |

이 변화는 loss의 성질로 설명할 수 있다. 마지막 선형 층의 가중치와 bias를 묶어 $$\theta$$로 쓴다. $$\theta$$를 몇 배 해도 표준화한 KD loss는 같으므로, gradient는 $$\theta$$와 수직이고 그 크기는 $$\lVert\theta\rVert$$에 반비례한다.

$$
\mathcal L(c\,\theta)=\mathcal L(\theta)
\ \Longrightarrow\
\theta\cdot\nabla\mathcal L(\theta)=0,\qquad
\lVert\nabla\mathcal L(\theta)\rVert=\frac{\lVert\tilde g\rVert}{\lVert\theta\rVert}
$$

$$\tilde g$$는 $$\lVert\theta\rVert=1$$일 때의 gradient이다. SGD를 한 번 적용하면 수직인 gradient는 $$\theta$$의 크기를 늘리고 weight decay는 줄인다. Learning rate를 $$\eta$$, weight decay를 $$\lambda$$로 쓰면 두 효과가 같아지는 크기를 구할 수 있다.

$$
\lVert\theta_{t+1}\rVert^2\approx\lVert\theta_t\rVert^2-2\eta\lambda\lVert\theta_t\rVert^2+\frac{\eta^2\lVert\tilde g\rVert^2}{\lVert\theta_t\rVert^2}
\ \Longrightarrow\
\lVert\theta\rVert^4=\frac{\eta\,\lVert\tilde g\rVert^2}{2\lambda}
$$

Momentum이 $$\mu$$이면 $$\eta$$ 대신 $$\eta/(1-\mu)$$를 넣는다. 크기가 learning rate의 네제곱근에 비례하므로, learning rate를 10분의 1로 낮추면 평형의 크기는 0.56배가 된다. 평형에 접근하는 시간 상수는 $$1/(4\eta\lambda)$$번의 갱신이다. 공식 설정의 둘째 구간에서는 10,000번, 약 13 epoch이다. 로그의 cross-entropy가 30 epoch에 걸쳐 올라가는 것과 맞는다. Batch normalization 앞의 가중치에서 [알려진 성질](https://arxiv.org/abs/1706.05350)과 원리가 같다.

작은 실험으로 확인했다. CIFAR-100 test 이미지 10,000장을 반으로 나누어, ResNet56의 64차원 특징을 입력으로 받는 선형 층을 5,000장으로 학습하고 나머지로 평가했다. Teacher는 ResNet32×4이고 learning rate 일정과 갱신 횟수(약 19만 번)는 공식 설정에 맞췄다. KD loss만 쓰면 첫 구간에서 $$\lVert\theta\rVert$$가 22.4로 유지되고, 측정한 $$\tilde g$$로 계산한 평형값은 23.8이다. 둘째 구간이 끝날 때의 크기는 식으로 계산하면 14.9, 측정하면 14.7이다. Logit의 표준편차는 3.51에서 2.03으로 줄었다.

같은 student를 여러 loss로 학습한 결과는 다음과 같다. 따로 적지 않으면 CE의 가중치는 0.1이다. 보정 $$T$$는 평가 이미지의 절반에서 cross-entropy가 가장 작아지는 temperature이고, 나머지 절반에서 cross-entropy를 계산했다.

| Loss | 정확도 (%) | 표준편차 | CE | 보정 $$T$$ | 보정 후 CE |
|---|---|---|---|---|---|
| CE만 사용 | 66.26 | 4.44 | 1.412 | 1.48 | 1.278 |
| KD, $$T=4$$, 가중치 0.9 | 71.34 | 2.41 | 1.057 | 1.16 | 1.041 |
| KD, $$T=2$$, 가중치 9 | 70.80 | 2.79 | 1.118 | 1.25 | 1.077 |
| 표준화, $$\tau=2$$, 가중치 9 | 71.30 | 1.91 | 1.040 | 0.94 | 1.037 |
| 위와 같고 평균을 빼지 않음 | 71.30 | 1.91 | 1.040 | 0.94 | 1.037 |
| 표준화, $$\tau=2$$, 가중치 1 | 71.34 | 1.62 | 1.077 | 0.78 | 1.021 |
| 표준화, CE의 가중치 1 | 71.48 | 2.13 | 1.022 | 1.03 | 1.022 |
| 표준화, CE를 쓰지 않음 | 71.32 | 2.03 | 1.040 | 1.01 | 1.040 |
| Pearson 상관, 가중치 9 | 71.08 | 1.90 | 1.071 | 0.78 | 1.017 |

평균을 빼거나 빼지 않은 두 실험은 측정한 모든 값이 소수점 넷째 자리까지 같다. KD를 쓴 여덟 실험의 정확도는 0.7%p 안에 있어서, 한 번씩 학습한 결과로는 순서를 정하기 어렵다. 이 student에서는 logit의 크기가 ResNet8×4처럼 작아지지 않았다. 공개 로그에는 가중치의 크기가 없으므로 ResNet8×4에서도 같은 원리로 logit이 작아졌다는 해석은 추정이고, ResNet8×4에서만 정도가 심한 이유는 로그로 알 수 없다.

### Class의 수와 기본 temperature

표준화한 logit의 최댓값은 $$\sqrt{K-1}$$을 넘지 못하므로, soft label의 확률에도 상한이 있다.

$$
q_{\max}=\frac{1}{1+(K-1)\exp\big(-\frac{K}{\tau\sqrt{K-1}}\big)}
$$

| Class의 수 | $$\tau=1$$ | $$\tau=2$$ | $$\tau=3$$ | $$\tau=4$$ |
|---|---|---|---|---|
| 3 | 0.807 | 0.591 | 0.504 | 0.459 |
| 10 | 0.757 | 0.370 | 0.252 | 0.204 |
| 100 | 0.996 | 0.606 | 0.224 | 0.111 |
| 1,000 | 1.000 | 1.000 | 0.974 | 0.732 |

상한은 나머지 class의 logit이 모두 같을 때의 값이다. 실제 teacher에서는 표준화한 logit의 최댓값이 평균 3.9~5.6이어서 확률이 더 낮다. Class가 10개이면 $$\tau=2$$에서 아무리 확실한 이미지도 soft label이 0.37을 넘지 못한다. 논문의 $$\tau=2$$는 class가 100개와 1,000개인 데이터에 맞춘 값이므로 class의 수가 다르면 다시 정해야 한다.

## 실험 결과

### CIFAR-100 (Table 1, Table 2)

논문의 두 표에서 KD와 DKD, 그리고 student의 성능이 가장 좋은 feature 기반 방법을 정리했다. 마지막 열은 FitNet, AT, RKD, CRD, OFD, ReviewKD, SimKD, CAT-KD 중 가장 높은 값이다.

| Teacher | Student | KD | KD+Ours | 차이 | DKD | DKD+Ours | Feature 기반 최고 |
|---|---|---|---|---|---|---|---|
| ResNet32×4 | ShuffleNetV2 | 74.45 | 75.56 | 1.11 | 77.07 | 77.37 | 78.41 |
| ResNet32×4 | WRN-16-2 | 74.90 | 75.26 | 0.36 | 75.70 | 76.19 | 77.17 |
| ResNet32×4 | WRN-40-2 | 77.70 | 77.92 | 0.22 | 78.46 | 78.95 | 79.29 |
| WRN-40-2 | ResNet8×4 | 73.97 | 77.11 | 3.14 | 75.56 | 76.75 | 75.38 |
| WRN-40-2 | MobileNetV2 | 68.36 | 69.23 | 0.87 | 69.28 | 70.01 | 71.28 |
| VGG13 | MobileNetV2 | 67.37 | 68.61 | 1.24 | 69.71 | 69.98 | 70.37 |
| ResNet50 | MobileNetV2 | 67.35 | 69.02 | 1.67 | 70.35 | 70.45 | 71.36 |
| ResNet32×4 | ResNet8×4 | 73.33 | 76.62 | 3.29 | 76.32 | 77.01 | 78.08 |
| VGG13 | VGG8 | 72.98 | 74.36 | 1.38 | 74.68 | 74.81 | 74.89 |
| WRN-40-2 | WRN-40-1 | 73.54 | 74.37 | 0.83 | 74.81 | 74.89 | 75.09 |
| WRN-40-2 | WRN-16-2 | 74.92 | 76.11 | 1.19 | 76.24 | 76.39 | 76.12 |
| ResNet56 | ResNet20 | 70.66 | 71.43 | 0.77 | 71.97 | 72.32 | 71.89 |
| ResNet110 | ResNet32 | 73.08 | 74.17 | 1.09 | 74.11 | 74.29 | 73.92 |
| ResNet110 | ResNet20 | 70.67 | 71.48 | 0.81 | 71.06 | 71.85 | 71.46 |

KD는 14개 조합에서 모두 좋아진다. 평균 1.28%p인데, student가 ResNet8×4인 두 조합이 3%p를 넘고 이 둘을 제외하면 0.96%p이다. 이 두 조합은 앞에서 test cross-entropy가 가장 높았던 조합이기도 하다. 다른 방법에 붙였을 때의 평균 이득은 CTKD 0.93%p, DKD 0.42%p, MLKD 0.42%p이다.

KD+Ours가 표준화하지 않은 DKD보다 높은 조합은 4개이고 평균은 0.29%p 낮다. 논문은 KD+Ours가 가장 좋은 feature 기반 방법과 비슷하다고 설명한다. 조합마다 가장 좋은 방법과 비교하면 3개에서만 높다.

### 공개된 로그와 표의 비교

저장소에는 CIFAR-100의 표에 있는 학습 로그가 54개 있다. 논문은 모든 결과가 4회 실행의 평균이라고 설명하고, 로그는 조합마다 한 번의 실행이다. 표의 값에서 로그의 최고 정확도와 마지막 epoch의 정확도를 빼서 평균했다.

| 방법 | 로그 수 | 표의 값 - 최고 정확도 | 표의 값 - 마지막 정확도 |
|---|---|---|---|
| KD+Ours | 14 | -0.25 | 0.04 |
| CTKD+Ours | 14 | -0.24 | 0.09 |
| DKD+Ours | 14 | -0.06 | 0.24 |
| MLKD+Ours | 12 | -0.02 | 0.37 |

방법마다 집계 기준이 다른 것으로 보인다. KD+Ours는 마지막 epoch의 정확도에 가깝고, MLKD+Ours는 최고 정확도에 가깝다. MLKD+Ours는 12개 중 5개가 로그 한 개의 최고 정확도와 소수점 둘째 자리까지 같다. 4회의 평균이라면 나오기 어려운 결과이다(추정). Test set에서 가장 높은 epoch을 고르면 마지막 epoch보다 0.3~0.4%p 높게 나오는데, MLKD에서 보고한 평균 이득 0.42%p와 비슷한 크기이다. 비교 대상인 MLKD의 값이 어떤 기준으로 집계되었는지는 논문에 없다.

### DIST와의 비교

DIST 논문의 CIFAR-100 실험은 teacher의 정확도와 학습 일정이 같으므로 값을 나란히 놓을 수 있다. DIST의 값은 그 논문의 표에서 가져왔다.

| Teacher | Student | KD | DIST | KD+Ours |
|---|---|---|---|---|
| WRN-40-2 | WRN-40-1 | 73.54 | 74.73 | 74.37 |
| ResNet56 | ResNet20 | 70.66 | 71.75 | 71.43 |
| ResNet32×4 | ResNet8×4 | 73.33 | 76.31 | 76.62 |
| ResNet50 | MobileNetV2 | 67.35 | 68.66 | 69.02 |
| ResNet32×4 | ShuffleNetV2 | 74.45 | 77.35 | 75.56 |

다섯 조합의 평균은 DIST가 73.76%, KD+Ours가 73.40%이다. 상관을 직접 loss로 쓰는 방법이 2년 먼저 비슷한 성능을 얻었으므로 비교표에 있어야 했다. DIST는 batch 안의 이미지 사이의 상관도 함께 사용하므로 두 방법의 차이를 표준화만의 효과로 해석할 수는 없다.

### ImageNet (Table 3)

ImageNet에서는 top-1 정확도를 다음과 같이 보고한다.

| 방법 | ResNet34 / ResNet18 | 표준화 후 | ResNet50 / MobileNetV1 | 표준화 후 |
|---|---|---|---|---|
| KD | 71.03 | 71.42 | 70.50 | 72.18 |
| CTKD | 71.38 | 71.81 | 71.16 | 72.92 |
| DKD | 71.70 | 71.88 | 72.05 | 72.85 |
| MLKD | 71.90 | 72.08 | 73.01 | 73.22 |

DIST는 같은 두 조합에서 72.07%와 73.24%를 보고했다. 표준화한 KD, CTKD, DKD보다 높고 MLKD+Ours와 거의 같다. 기준이 되는 KD의 설정도 다르다. 공식 설정 파일에서 KD는 $$T=1$$이고 두 loss의 가중치가 0.5이다. 표준화한 실험은 $$\tau=2$$, $$\lambda_{KD}=9$$를 쓰므로, 차이에는 표준화와 함께 temperature와 가중치를 바꾼 효과가 들어 있다.

## Ablation Study

### 표준화의 구성 요소 (Table 4)

ResNet32×4와 ResNet8×4, $$\tau=2$$에서 KD loss의 가중치와 표준화 방법을 바꾼 결과이다.

| $$\lambda_{KD}$$ | $$z$$ (KD) | $$z-\bar z$$ | $$z/\sigma(z)$$ | $$(z-\bar z)/\sigma(z)$$ |
|---|---|---|---|---|
| 0.9 | 73.60 | 73.37 | 73.79 | 74.14 |
| 3 | 74.38 | 74.33 | 75.86 | 76.11 |
| 6 | 74.45 | 74.82 | 76.44 | 76.56 |
| 9 | 73.33 | 73.94 | 76.30 | 76.62 |
| 12 | 68.29 | 71.56 | 76.49 | 76.56 |
| 15 | 65.34 | 62.01 | 76.42 | 76.61 |
| 18 | 63.45 | 61.31 | 76.18 | 76.33 |

앞에서 유도한 것처럼 첫째와 둘째 열, 셋째와 넷째 열은 각각 같은 loss이다. 두 열의 차이는 방법의 효과가 아니라 실행할 때마다 생기는 차이여야 한다. 첫 두 열은 $$\lambda_{KD}$$가 9 이하일 때 0.05~0.61%p, 12 이상일 때 2.1~3.3%p 다르다. 셋째와 넷째 열은 0.07~0.35%p 다르다.

셋째와 넷째 열에서는 제안한 방법이 일곱 번 모두 높다. 같은 loss의 무작위 차이라면 한쪽이 일곱 번 모두 높을 확률은 64분의 1이다. 실행 횟수나 집계 기준이 열마다 달랐을 가능성이 있다(추정). 어느 쪽이든 이 표에서 0.3%p 정도의 차이는 의미를 두기 어렵다. Table 1과 2에서 DKD와 MLKD에 붙인 28개 결과 중 11개는 이득이 이보다 작다.

표준편차로 나누는 효과는 분명하다. $$\lambda_{KD}$$가 3 이상이면 모두 1.4%p 이상 높고, 가중치를 키워도 학습이 불안정해지지 않는다. Gradient의 식으로 설명할 수 있다. Loss가 크기에 영향을 받지 않으므로, 한 번의 갱신이 크면 logit의 크기가 늘어나고 $$1/\sigma(z)$$ 때문에 다음 gradient가 작아진다.

기준 KD의 설정도 확인할 필요가 있다. Table 2의 KD 73.33%는 CRD 논문이 $$T=4$$, $$\lambda_{KD}=0.9$$로 학습해 보고한 값과 같다. 위 표의 $$\lambda_{KD}=9$$ 칸에도 같은 73.33이 적혀 있는데, 설정이 다른 두 값이 같은 이유는 설명이 없다. Table 4를 보면 표준화하지 않은 KD도 $$\tau=2$$, $$\lambda_{KD}=6$$에서 74.45%와 74.82%가 나온다. 같은 loss의 두 값을 평균한 74.64%를 기준으로 하면 표준화의 이득은 3.29%p가 아니라 2.0%p이다.

### Teacher의 크기 (Table 5)

Student를 WRN-16-2로 고정하고 teacher를 바꾼 결과이다.

| 방법 | VGG13 | WRN-28-2 | WRN-40-2 | WRN-16-4 | WRN-28-4 | ResNet50 |
|---|---|---|---|---|---|---|
| Teacher | 74.64 | 75.45 | 75.61 | 77.51 | 78.60 | 79.34 |
| KD | 74.93 | 75.37 | 74.92 | 75.79 | 75.04 | 75.36 |
| KD+Ours | 75.03 | 76.32 | 76.11 | 76.72 | 75.77 | 76.24 |
| DKD | 75.45 | 75.92 | 76.24 | 76.00 | 76.45 | 76.60 |
| DKD+Ours | 75.56 | 76.39 | 76.39 | 76.68 | 76.67 | 76.82 |

논문은 큰 teacher가 작은 student를 잘 가르치지 못하는 문제가 logit의 크기 차이에서 오고, 표준화로 완화된다고 설명한다. 모든 teacher에서 정확도가 높아지는 것은 맞다. 그러나 KD+Ours에서도 가장 좋은 teacher는 77.51%인 WRN-16-4이고, 79.34%인 ResNet50은 75.45%인 WRN-28-2보다 낮은 결과를 낸다. 정확한 teacher가 더 좋은 student를 만들지 못하는 현상은 남아 있다.

## 한계와 의문점

- 예시의 일반성: Figure 2는 표준화한 loss가 맞는 student를 더 낮게 평가한다는 예시이다. 반대의 예도 있다. Teacher의 logit이 (4, 3.9, 0, 0)일 때 예측이 틀린 (3.9, 4, 0, 0)의 loss는 0.0008이고, 맞은 (4, 1, 0.5, 0)의 loss는 0.2551이다. 이 loss가 재는 것은 정답 여부가 아니라 logit의 상관이다.
- 비교 대상: 수식이 가장 가까운 DIST를 인용하면서 비교하지 않았다. 표준화한 loss와 Pearson 상관 loss의 차이도 실험하지 않았다.
- Hyperparameter: 공개 로그의 파일 이름을 보면 $$(\tau,\lambda_{KD})$$가 조합마다 다르다. (2, 9)가 7개, (3, 9)가 5개이고 (4, 12)와 (3, 1)이 하나씩이다. 비교 대상인 KD는 모든 조합에서 $$T=4$$, 가중치 0.9로 고정한 값이다. 값을 어떤 데이터로 골랐는지는 설명이 없고, CIFAR-100에는 별도의 validation set이 없다.
- 확률의 품질: 정확도만 보고한다. 표준화하면 logit의 크기가 학습 설정에 따라 달라지는데, calibration이나 cross-entropy는 다루지 않았다.
- 실험의 범위: 모든 실험이 class가 100개 또는 1,000개인 분류이다. Class가 적은 데이터와 sigmoid를 쓰는 detector에서의 결과는 없다. 본문은 Vision Transformer 실험이 부록에 있다고 적었는데, 부록은 확인하지 않았다.

## 실무 적용 시 고려사항

- 이진 분류: 정상과 불량처럼 class가 두 개이면 사용할 수 없다. 기존의 temperature KD를 쓰거나, 불량의 종류를 나누어 class를 세 개 이상으로 만든다.
- Class의 수에 맞춘 $$\tau$$: soft label의 상한을 논문의 설정(100개, $$\tau=2$$)과 같게 하려면 class가 5개일 때 1.38, 10개일 때 1.27, 50개일 때 1.65, 200개일 때 2.48이다. 이 값 근처에서 탐색을 시작한다.
- 확률과 임계값: student의 확률을 임계값과 비교하는 시스템이라면 학습 후에 temperature scaling을 적용한다. ResNet8×4의 로그처럼 정확도가 높아도 확률이 모두 낮은 모델이 나올 수 있다.
- Learning rate 일정: 크기가 learning rate와 weight decay의 영향을 받으므로, 일정을 바꾸면 정확도가 같아도 확률의 분포가 달라진다. 다시 학습할 때마다 임계값을 확인한다.
- 공식 코드의 기본값: 저장소의 KD 설정은 `--logit-stand`를 쓰지 않아도 $$T=2$$, 가중치 9가 기본값이다. 논문의 KD 기준값을 재현하려면 $$T=4$$, 0.9로 바꿔야 한다.
- DKD와 함께 쓸 때: 공식 명령을 그대로 실행하면 `--base-temp`가 DKD의 temperature에 전달되지 않아 $$T=4$$가 유지된다. `BETA`도 이미 9를 곱한 `ALPHA`로 계산되어, DKD의 기본값 8에 9를 곱한 72가 아니라 81이 된다.

다음은 표준화한 KD loss와 temperature scaling의 구현이다. 평균을 빼는 단계는 생략했고, class가 두 개이면 오류를 낸다.

```python
import math
import torch
import torch.nn.functional as F


def scale(x, eps=1e-7):
    """이미지마다 표준편차로 나눈다. 평균은 softmax에서 없어진다."""
    return x / (x.std(-1, keepdim=True) + eps)


def zscore_kd(z, v, tau=2.0):
    """z는 student, v는 teacher의 logit (B, K)"""
    if z.shape[-1] < 3:
        raise ValueError("class가 2개이면 gradient가 0이다")
    log_q = F.log_softmax(scale(z) / tau, -1)
    p = F.softmax(scale(v.detach()) / tau, -1)
    return tau ** 2 * F.kl_div(log_q, p, reduction="batchmean")


@torch.no_grad()
def fit_temperature(z, y, lo=0.01, hi=20.0, steps=60):
    """검증 데이터의 CE가 가장 작은 temperature (황금분할 탐색)"""
    def ce(s):
        return F.cross_entropy(z.double() / math.exp(s), y)

    a, b = math.log(lo), math.log(hi)
    g = (math.sqrt(5) - 1) / 2
    for _ in range(steps):
        c, d = b - g * (b - a), a + g * (b - a)
        a, b = (a, d) if ce(c) < ce(d) else (c, b)
    return math.exp((a + b) / 2)
```

임의의 logit으로 확인하면 loss는 공식 구현과 같고(0.281169, $$\tau=2$$), gradient의 차이는 $$10^{-19}$$보다 작다. ResNet56 teacher의 test logit에 `fit_temperature`를 적용하면 1.615가 나오고 cross-entropy가 1.175에서 1.000으로 낮아진다.

## 결론

이 논문의 방법은 이미지마다 logit을 표준편차로 나누고 KD loss를 계산하는 것이다. 코드 몇 줄로 CIFAR-100의 14개 조합에서 평균 1.28%p가 높아지고, KD loss의 가중치를 크게 해도 학습이 안정적이다. 공개된 teacher로 계산해 보면 표준편차는 예측이 맞았는지를 거의 알려 주지 않으므로, 이 값을 없애는 선택은 타당하다.

논문의 설명 중 일부는 그대로 받아들이기 어렵다. 평균을 빼는 단계는 효과가 없고, temperature를 자유롭게 정할 수 있다는 유도에는 오류가 있으며, 수식이 거의 같은 DIST와의 비교가 없다. 실무에서는 class의 수와 확률의 크기를 먼저 확인해야 한다. Class가 두 개이면 쓸 수 없고, 확률을 사용하는 시스템이라면 temperature scaling이 필요하다.
