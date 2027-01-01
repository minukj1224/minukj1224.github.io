---
layout: post
title: "[논문리뷰] Energy-based Out-of-distribution Detection (Energy OOD)"
date: 2025-11-22 16:30:00 +0900
categories:
  - 논문리뷰
tags:
  - Classification
  - OOD Detection
  - NeurIPS 2020
excerpt: "Energy OOD 논문 리뷰. 분류기의 logit에서 계산한 energy로 학습하지 않은 종류의 입력을 찾는 논문으로, 수식 유도와 공개 가중치로 다시 계산한 결과를 함께 정리했다."
math: true
---

> NeurIPS 2020. [[논문 링크](https://arxiv.org/abs/2010.03759)] [[Github](https://github.com/wetliu/energy_ood)]  
> 저자: Weitang Liu, Xiaoyun Wang, John D. Owens, Yixuan Li (UC San Diego, UC Davis, University of Wisconsin-Madison)  
> 출판일: 2020년 10월 8일 (arXiv)  
> 리뷰 기준: arXiv v4 (2021년 4월 26일), 공식 코드 2021년 8월 28일 버전

## 소개

분류기는 어떤 이미지가 들어와도 학습한 class 가운데 하나를 고른다. CIFAR-10으로 학습한 network에 집 번호 사진을 넣으면 비행기나 자동차 같은 10개 class의 확률이 나오고, 그 확률이 0.99까지 올라가기도 한다. 학습 데이터와 같은 분포에서 온 입력을 in-distribution(ID), 그렇지 않은 입력을 out-of-distribution(OOD)이라고 하고, 둘을 구분하는 문제를 OOD detection이라고 한다. 제품의 결함을 찾는 [anomaly detection](https://minukj1224.github.io/%EB%85%BC%EB%AC%B8%EB%A6%AC%EB%B7%B0/2025/06/12/MVTec-AD-2/)과 달리 class 이름이 붙은 학습 데이터가 있고, 이미 학습한 분류기의 출력으로 판정한다. 기본 방법은 softmax 확률의 최댓값(maximum softmax probability, MSP)이 낮으면 OOD로 보는 것이다.

이 논문은 MSP 대신 logit의 logsumexp를 점수로 쓴다. 통계물리의 free energy와 같은 꼴이라 energy score라고 부른다. 학습된 분류기의 출력만 있으면 되고 정해야 할 하이퍼파라미터가 없다. CIFAR-10으로 학습한 WideResNet에서 ID의 95%가 통과하도록 임계값을 잡았을 때 OOD가 통과하는 비율(FPR95)이 여섯 데이터셋 평균 51.04%에서 33.01%로 줄었다. OOD 예시 이미지를 쓸 수 있으면 energy에 직접 loss를 적용해 fine-tuning하고, 이때의 FPR95는 3.32%다.

공식 저장소에는 학습된 분류기 여섯 개의 가중치가 들어 있다. 이 글에서는 WideResNet을 계산하는 코드를 직접 작성해 이 가중치로 logit을 구하고 점수를 비교했다. 새로 학습하지는 않았다. 기본 분류기의 test error는 CIFAR-10에서 5.16%, CIFAR-100에서 24.04%로 논문과 같았다. OOD 이미지는 논문의 여섯 데이터셋 대신 CIFAR-100, COCO, MNIST, 무작위 noise를 썼다. 확인한 내용은 다음과 같다.

1. Weight decay로 학습한 분류기의 energy는 softmax 확률만으로 계산된다. Class weight의 합이 0이 되기 때문이다. 이때 energy score는 2019년의 Outlier Exposure 논문에 나온 점수와 같고, 공개 가중치에서 두 값의 차이는 0.0001보다 작다.
2. Energy와 max logit은 거의 같은 점수이다. 두 값의 차이는 MSP에 음의 로그를 적용한 값이고, 확신하는 입력에서는 0에 가깝다.
3. OOD를 95% 기각해야 하는 조건에서는 MSP가 energy보다 낫다. 두 점수의 ROC 곡선이 교차하므로 FPR95의 기준을 반대로 잡으면 순위가 바뀐다. CIFAR-100과 COCO 이미지가 여기에 해당한다.
4. Energy가 입력의 밀도와 일치한다는 주장은 일반적으로 성립하지 않는다. Class가 정규분포인 경우에 두 값의 차이를 식으로 구했다. 공개된 CIFAR-100 분류기는 무작위 noise에 ID와 같은 수준의 energy를 준다.
5. NLL loss가 ID 이미지의 energy를 항상 낮추지는 않는다. 정답 확률이 확률 제곱의 합보다 클 때만 낮아진다.
6. 온도를 크게 높인 energy score는 logit의 분산을 재는 점수가 된다. float32로 계산하면 온도 1,000에서 ID 이미지 10,000장의 점수가 85가지 값으로 줄어든다.

## Energy score (식 1~4, 7)

### 정의

Energy-based model은 입력 $$x$$와 출력 $$y$$의 조합마다 energy라는 실수 $$E(x,y)$$를 정하고, energy가 낮을수록 확률이 높다고 본다. 이 관계를 Gibbs 분포로 쓰면 식 1이고, 분모의 로그에 $$-T$$를 곱한 값이 free energy인 식 2다. $$T$$는 온도다.

$$
p(y \mid x) = \frac{e^{-E(x,y)/T}}{\int_{y'} e^{-E(x,y')/T}} = \frac{e^{-E(x,y)/T}}{e^{-E(x)/T}}, \qquad
E(x) = -T\log\int_{y'} e^{-E(x,y')/T}
$$

분류기는 입력을 logit $$K$$개 $$f_1(x),\ldots,f_K(x)$$로 바꾸고 softmax로 확률을 만든다. 식 3이다.

$$
p(y \mid x) = \frac{e^{f_y(x)/T}}{\sum_{i=1}^{K} e^{f_i(x)/T}}
$$

식 1과 비교하면 $$E(x,y) = -f_y(x)$$로 둘 수 있고, free energy는 softmax의 분모로 쓸 수 있다. 이것이 식 4의 energy다.

$$
E(x;f) = -T\log\sum_{i=1}^{K} e^{f_i(x)/T}
$$

Network는 그대로 두고 이미 계산한 logit에서 값 하나를 더 구한다. 논문은 ID의 점수가 더 크도록 부호를 바꾼 $$-E$$를 점수로 쓰고, 임계값 $$\tau$$보다 크면 ID로 판정한다. 식 7이며 1이 ID다.

$$
g(x;\tau,f) =
\begin{cases}
0 & \text{if } -E(x;f) \le \tau \\
1 & \text{if } -E(x;f) \gt \tau
\end{cases}
$$

$$\tau$$는 ID 데이터의 95%가 통과하는 값으로 정한다. 공개된 CIFAR-10 분류기에 test set을 넣으면 $$-E$$의 평균은 11.23이고 $$\tau$$는 7.22다.

### MSP, max logit과의 관계

논문 3.2절은 $$T=1$$일 때 MSP의 로그를 energy로 쓴다. $$f^{\max}$$는 가장 큰 logit이다.

$$
\log\max_y p(y \mid x) = f^{\max}(x) - \log\sum_{i} e^{f_i(x)} = E(x;f) + f^{\max}(x)
$$

ID 이미지에서는 $$f^{\max}$$가 커지고 $$E$$가 작아지므로 두 변화가 서로 상쇄되고, 그래서 MSP가 OOD detection에 맞지 않는다는 것이 논문의 설명이다. Figure 2의 예에서 CIFAR-10 이미지와 SVHN 이미지의 MSP는 1.0과 0.99로 비슷하지만 $$-E$$는 11.19와 7.11로 차이가 난다.

같은 식을 $$-E$$에 대해 정리하면 energy score의 구성을 알 수 있다. $$m$$은 logit이 가장 큰 class다.

$$
-E(x;f) = f^{\max}(x) + d(x), \qquad
d(x) = -\log\max_y p(y \mid x) = \log\Big(1 + \sum_{i \neq m} e^{f_i - f^{\max}}\Big)
$$

Energy score는 max logit에 $$d$$를 더한 값이다. $$d$$는 0보다 크고 $$\log K$$ 이하이며, MSP가 0.99이면 0.010, 0.5이면 0.693, class 10개의 확률이 모두 같으면 2.303이다. MSP는 $$d$$만 쓰고 max logit 점수는 $$f^{\max}$$만 쓰며 energy는 둘을 더한다. Figure 2의 SVHN 이미지는 $$f^{\max} = 7.11 + \log 0.99 = 7.10$$이므로 energy score의 거의 전부가 max logit이다.

공개된 CIFAR-10 분류기에서도 그렇다. Test set에서 $$d$$의 중앙값은 0.00014, 평균은 0.029이고 92.9%의 이미지가 0.1보다 작다. $$-E$$의 표준편차는 2.24이므로 energy score의 순서는 대부분 max logit이 정한다.

### 온도의 극한

온도가 0에 가까워지면 $$-E$$는 $$f^{\max}$$가 된다. 온도가 커지면 logit의 평균 $$\bar{f}$$와 분산으로 전개할 수 있다.

$$
-E(x;f) = T\log K + \bar{f} + \frac{\mathrm{Var}(f)}{2T} + O(T^{-2})
$$

첫 항은 모든 입력에 같으므로 순서에 영향을 주지 않는다. 온도가 아주 높으면 energy score는 logit의 평균을 재고, 평균이 모든 입력에서 같으면 분산을 잰다.

Softmax에 온도를 적용하는 [ODIN](https://arxiv.org/abs/1706.02690)의 점수도 같은 방법으로 전개된다. ODIN은 $$T=1000$$을 쓴다.

$$
\max_y p(y \mid x;T) = \frac{1}{\sum_i e^{(f_i - f^{\max})/T}} \approx \frac{1}{K}\Big(1 + \frac{f^{\max} - \bar{f}}{T}\Big)
$$

입력에 더하는 작은 변화를 빼고 보면 ODIN은 max logit에서 logit의 평균을 뺀 값으로 순서를 정한다. 다음 절에서 보듯이 일반적인 분류기에서는 $$\bar{f}$$가 0이므로 ODIN의 점수도 max logit과 같은 순서가 된다.

## 학습이 energy에 주는 영향 (식 5, 6)

### NLL loss의 gradient

논문은 분류기를 학습하면 ID 데이터의 energy가 내려간다고 설명한다. 식 5의 negative log-likelihood(NLL) loss를 $$E(x,y) = -f_y(x)$$로 바꿔 쓰면 식 6이다.

$$
\mathcal{L}_{nll} = \mathbb{E}_{(x,y)\sim P^{in}}\left[-\log\frac{e^{f_y(x)/T}}{\sum_{j=1}^{K} e^{f_j(x)/T}}\right]
= \mathbb{E}_{(x,y)\sim P^{in}}\left[\frac{1}{T}E(x,y) + \log\sum_{j=1}^{K} e^{-E(x,j)/T}\right]
$$

이미지 하나에 대한 gradient는 다음과 같다. 논문의 중간 단계에는 합 기호 안의 $$E(x,j)$$가 $$E(x,y)$$로 적혀 있지만 마지막 줄은 맞다.

$$
\frac{\partial \mathcal{L}_{nll}}{\partial \theta} = \frac{1}{T}\left(\frac{\partial E(x,y)}{\partial \theta}\big(1 - p(y \mid x)\big) - \sum_{j \neq y}\frac{\partial E(x,j)}{\partial \theta}\,p(j \mid x)\right)
$$

Gradient의 반대 방향으로 움직이면 정답 class의 energy는 내려가고 나머지 class의 energy는 올라간다. 논문은 free energy가 정답 class의 energy로 근사되므로 함께 내려간다고 본다. 두 변화의 방향이 반대이므로 합을 직접 계산했다. $$T=1$$이고 logit이 gradient의 반대 방향으로 움직인다고 하면 logit의 변화는 $$\dot{f}_y = 1 - p_y$$, $$\dot{f}_j = -p_j$$이고, energy score의 변화는 다음과 같다.

$$
-\dot{E} = \sum_{i} p_i\,\dot{f}_i = p_y - \sum_{i} p_i^2 = \sum_{i} p_i\,(p_y - p_i)
$$

정답 class의 확률이 가장 크면 마지막 식의 모든 항이 0 이상이므로 energy가 내려간다. 그렇지 않으면 올라갈 수 있다. 정답 확률이 0.1이고 다른 한 class의 확률이 0.9이면 $$0.1 - 0.82 = -0.72$$다. 학습 초기에 열 class의 확률이 모두 0.1이면 변화가 0이고, 정답 확률이 0.99가 된 뒤에는 0.0099로 작다. 이 식은 무작위 logit 20,000개로 수치 미분해 확인했다.

NLL loss는 class 사이의 logit 차이를 키우는 loss이고 energy는 그 과정에서 함께 변한다. Energy가 어느 값까지 내려가는지, OOD 이미지의 energy가 얼마인지는 이 loss에 들어 있지 않다.

### Logit에 더한 상수

모든 logit에 같은 값 $$c(x)$$를 더하면 softmax 확률과 NLL loss는 그대로이지만 energy score는 $$c(x)$$만큼 변한다.

$$
\mathcal{L}_{nll}(f + c) = \mathcal{L}_{nll}(f), \qquad -E(x;f+c) = -E(x;f) + c
$$

확률이 똑같은 두 분류기의 energy가 다를 수 있으므로 NLL loss만으로는 energy가 정해지지 않는다. 실제 학습에서는 weight decay가 이 상수를 0으로 만든다. 마지막 층을 $$f_i = w_i^{\top}z + b_i$$로 쓰면 $$w_i$$의 gradient는 정답 class에서 $$(p_y-1)z$$, 나머지에서 $$p_i z$$이고, 모든 class에 대해 더하면 0이다. 그래서 합 $$s = \sum_i w_i$$에는 weight decay만 작용한다. Momentum이 $$\mu$$, weight decay가 $$\delta$$, learning rate가 $$\eta_t$$인 SGD에서 $$s$$의 크기는 지수적으로 줄어든다.

$$
\lVert s_{end} \rVert \approx \lVert s_{0} \rVert \exp\Big(-\frac{\delta}{1-\mu}\sum_{t}\eta_t\Big), \qquad \lVert s_0 \rVert \approx \sqrt{K/3}
$$

$$\sqrt{K/3}$$은 PyTorch의 기본 초기화에서 나오는 값이다. Outlier Exposure(OE) 논문은 같은 구조의 기본 분류기를 100 epoch, 0.1에서 시작하는 cosine learning rate, weight decay 0.0005로 학습했다. 공식 코드의 기본값인 momentum 0.9와 batch 128을 함께 넣으면 지수는 -9.775이고 $$s$$는 처음의 0.0057%로 줄어든다. 이 설정으로 계산한 $$\lVert s \rVert$$와 공개 가중치에서 잰 값은 거의 같다.

| 분류기 | CIFAR-10 계산 | CIFAR-10 측정 | CIFAR-100 계산 | CIFAR-100 측정 |
|---|---|---|---|---|
| NLL로 학습 | 0.000104 | 0.000099 | 0.000328 | 0.000304 |
| OE로 fine-tuning | 0.000103 | 0.000098 | 0.000325 | 0.000304 |
| Energy로 fine-tuning | 해당 없음 | 5.06 | 해당 없음 | 19.82 |

OE의 loss도 logit에 상수를 더한 결과가 같으므로 합이 0에 머문다. Energy에 직접 적용하는 loss는 그렇지 않아서 합이 커진다.

### Softmax 확률로 쓴 energy

Bias의 합도 같은 이유로 0이 되므로 NLL과 weight decay로 학습한 분류기는 모든 입력에서 logit의 평균이 0이다. 이 조건을 $$\log p_i = f_i + E(x;f)$$에 넣고 모든 class에 대해 평균하면 energy score가 softmax 확률만으로 표현된다. $$U$$는 모든 class의 확률이 $$1/K$$인 균등분포다.

$$
-E(x;f) = -\frac{1}{K}\sum_{i=1}^{K}\log p(i \mid x) = H(U;p)
$$

오른쪽은 균등분포와 softmax 확률 사이의 cross entropy다. 이 점수는 [Outlier Exposure](https://arxiv.org/abs/1812.04606) 논문의 부록 E에 MSP보다 나은 점수로 이미 나와 있고, 이 논문의 공식 코드에도 `--use_xent` 옵션으로 남아 있다. 공개된 기본 분류기와 OE 분류기 네 개에 이미지를 넣어 두 값을 비교했더니 차이는 최대 0.00008이었고 FPR95는 소수 둘째 자리까지 같았다.

논문은 가장 큰 logit만큼 이동한 softmax 점수보다 원래의 logit이 더 유용한 정보를 준다고 설명한다. 일반적인 분류기에서는 softmax 확률에도 그 정보가 모두 남아 있고, MSP가 최댓값 하나만 쓰는 것이다. 나머지 class의 확률이 얼마나 작은지를 함께 쓰면 energy와 같은 점수가 된다.

### 입력의 밀도와의 관계

초록은 energy가 입력의 확률 밀도와 이론적으로 일치한다고 설명하고, 결론에는 증명되었다는 표현(provably aligned)이 있다. arXiv v3까지는 근거로 다음 식이 있었다.

$$
p(x) = \frac{e^{-E(x;f)/T}}{\int_{x} e^{-E(x;f)/T}}, \qquad \log p(x) = -\frac{E(x;f)}{T} - \log Z
$$

v4에서는 이 식이 빠지고 앞에서 정리한 NLL gradient 설명으로 바뀌었다. 초록과 결론의 문장은 그대로 남았다. 위 식은 energy로 밀도를 하나 정의한 것이고, 그 밀도가 데이터의 밀도와 같다는 내용은 NLL 학습에 들어 있지 않다.

차이를 정확히 계산할 수 있는 경우가 있다. Class마다 평균이 $$\mu_i$$이고 공분산 $$\Sigma$$가 같은 정규분포이며 class의 비율이 $$\pi_i$$이면, 다음 logit이 정확한 class 확률을 준다.

$$
f_i(x) = \mu_i^{\top}\Sigma^{-1}x - \tfrac{1}{2}\mu_i^{\top}\Sigma^{-1}\mu_i + \log\pi_i
$$

이 logit의 energy와 데이터의 밀도를 비교하면 다음과 같다. $$C$$는 입력과 무관한 상수다.

$$
\log p(x) = -E(x;f) - \tfrac{1}{2}x^{\top}\Sigma^{-1}x + C
$$

분류에는 필요 없어서 logit에서 사라진 이차항만큼 어긋난다. 1차원에서 평균이 2와 -2, 분산이 1이고 비율이 같은 두 class로 계산하면 차이가 분명하다.

| $$x$$ | $$\log p(x)$$ | MSP | $$-E(x;f)$$ |
|---|---|---|---|
| 0 | -2.92 | 0.5000 | -2.00 |
| 2 | -1.61 | 0.9997 | 1.31 |
| 4 | -3.61 | 1.0000 | 5.31 |
| 8 | -19.61 | 1.0000 | 13.31 |

밀도는 $$x=2$$에서 가장 크고 멀어질수록 작아지지만, energy score는 계속 커져서 학습 데이터에서 멀리 떨어진 $$x=8$$을 가장 확실한 ID로 판정한다. 이 논문의 저자 Yixuan Li가 참여한 후속 연구 [GEM](https://arxiv.org/abs/2112.00787)도 같은 예를 들어 energy score가 밀도와 일치하지 않는다고 적고, 이차항을 포함한 점수를 제안한다.

실제 분류기에서도 반례를 찾을 수 있다. 픽셀마다 0~255의 무작위 값을 넣은 noise 2,000장의 $$-E$$ 평균은 CIFAR-100 분류기에서 14.29로 ID의 14.25와 같은 수준이고, FPR95는 100%다. CIFAR-10 분류기에서는 87.65%다. MSP도 99.10%와 72.85%로 이 입력을 거의 찾지 못한다.

## Energy-bounded learning (식 8~10)

### Loss

기본 분류기의 energy는 OOD를 구분하도록 학습된 값이 아니다. 논문은 OOD 예시를 모은 데이터 $$D_{out}^{train}$$을 쓸 수 있을 때 energy에 직접 loss를 적용한다. $$F$$는 softmax 출력이고 $$\lambda$$는 0.1이다.

$$
\min_{\theta}\ \mathbb{E}_{(x,y)\sim D_{in}^{train}}\big[-\log F_y(x)\big] + \lambda L_{energy}
$$

$$
\begin{aligned}
L_{energy} &= \mathbb{E}_{x_{in}\sim D_{in}^{train}}\big(\max(0,\ E(x_{in}) - m_{in})\big)^2 \\
&\quad + \mathbb{E}_{x_{out}\sim D_{out}^{train}}\big(\max(0,\ m_{out} - E(x_{out}))\big)^2
\end{aligned}
$$

ID 이미지는 energy가 $$m_{in}$$보다 높을 때, OOD 이미지는 $$m_{out}$$보다 낮을 때만 loss를 받는다. 두 energy의 차이만 벌리는 loss도 시험했지만 값 자체가 안정되지 않아 margin을 둘로 나눴다고 각주에 적혀 있다. 학습된 분류기에서 시작해 10 epoch 동안 fine-tuning하며, 초기 learning rate는 0.001이고 batch는 ID 128장과 OOD 256장이다.

### OE loss와의 차이

Energy를 logit으로 미분하면 $$\partial E/\partial f_i = -p_i$$이므로 이미지 하나의 gradient는 다음과 같다.

$$
\frac{\partial L_{energy}}{\partial f_i} =
\begin{cases}
-2\,(E - m_{in})\,p_i & \text{ID},\ E \gt m_{in} \\
+2\,(m_{out} - E)\,p_i & \text{OOD},\ E \lt m_{out}
\end{cases}
$$

ID에서는 확률이 높은 class의 logit을 올리고 OOD에서는 내린다. 모든 class에 대해 더하면 $$-2(E - m_{in})$$처럼 0이 아닌 값이 남는다. 비교 대상인 OE는 OOD의 softmax 확률이 균등분포가 되도록 학습하고, 이미지 하나의 gradient는 $$p_i - 1/K$$라서 합이 0이다. OE는 logit의 차이만 줄이고 energy loss는 logit의 절대 크기까지 정한다. 앞의 표에서 energy로 fine-tuning한 분류기만 class weight의 합이 커진 이유다.

Fine-tuning한 CIFAR-10 분류기에서 energy score를 logit의 평균과 $$H(U;p)$$로 나누면 평균이 차지하는 부분은 크지 않다.

| 이미지 | $$-E$$ | logit의 평균 | $$H(U;p)$$ | 기본 분류기의 $$-E$$ |
|---|---|---|---|---|
| CIFAR-10 test (ID) | 24.95 | 4.12 | 20.84 | 11.23 |
| CIFAR-100 test | 10.53 | 2.41 | 8.12 | 7.54 |
| COCO 장면 | 6.74 | 1.48 | 5.26 | 6.95 |

ID와 COCO 장면의 차이 18.21 가운데 logit의 평균에서 나온 것은 2.64로 14%이다. 나머지는 softmax 확률에도 나타난다. 차이가 벌어진 것은 ID의 energy score가 11.23에서 24.95로 커졌기 때문이고, COCO 장면의 점수는 6.95에서 6.74로 거의 그대로다.

$$\lambda = 0.1$$은 작아 보이지만 fine-tuning을 시작할 때는 energy loss가 전체 loss의 대부분이다. 기본 분류기에 CIFAR-10 test set을 넣으면 식 9의 ID 항은 143.4이고 $$\lambda$$를 곱하면 14.3이다. NLL loss는 0.19에 지나지 않는다. Fine-tuning이 끝난 분류기에서는 ID 항이 11.9이고, loss를 받는 이미지는 24.8%다.

### Margin의 값

본문 4.1절에는 $$m_{in}$$을 {-3, -5, -7}에서, $$m_{out}$$을 {-15, -19, -23, -27}에서 골랐다고 적혀 있다. 두 기호가 서로 바뀐 것이다. 부록 B의 최적값은 $$m_{in}$$이 CIFAR-10에서 -23, CIFAR-100에서 -27이고 $$m_{out}$$은 둘 다 -5이며, 공식 실행 스크립트와 Figure 4(b)도 이 값을 쓴다. ID의 energy가 OOD보다 낮아야 하므로 부록의 값이 맞다.

## 실험 결과

### 평가 방법

분류기는 파라미터가 2.24M개인 WideResNet-40-2다. OOD 데이터셋마다 이미지 2,000장을 무작위로 고르는 평가를 10번 반복해 평균한다. 지표는 세 가지이고 ID를 positive로 둔다. FPR95는 ID의 95%가 통과하는 임계값에서 통과한 OOD의 비율이다.

AUPR은 ID와 OOD의 비율에 영향을 받는다. ID가 10,000장이고 OOD가 2,000장이므로 점수를 무작위로 주어도 AUPR은 83.3%다. Table 2의 CIFAR-10 결과가 모두 97% 이상인 데는 이 비율의 영향이 있다. OE 논문은 반대로 OOD를 positive로 두어 무작위 점수의 AUPR이 16.7%이고, MSP의 평균은 59.16%다. 두 논문의 AUPR과 FPR95는 서로 비교할 수 없다.

### 점수만 바꾼 결과

Table 1, 4, 5에서 MSP와 energy를 비교한 값이다. 칸마다 MSP / energy 순서로 적었고 단위는 %다.

| OOD 데이터 | CIFAR-10 FPR95 | CIFAR-10 AUROC | CIFAR-100 FPR95 | CIFAR-100 AUROC |
|---|---|---|---|---|
| Textures | 59.28 / 52.79 | 88.50 / 85.22 | 83.29 / 79.41 | 73.34 / 76.28 |
| SVHN | 48.49 / 35.59 | 91.89 / 90.96 | 84.59 / 85.82 | 71.44 / 73.99 |
| Places365 | 59.48 / 40.14 | 88.20 / 89.89 | 82.84 / 80.56 | 73.78 / 75.44 |
| LSUN-Crop | 30.80 / 8.26 | 95.65 / 98.35 | 66.54 / 35.32 | 83.79 / 93.53 |
| LSUN-Resize | 52.15 / 27.58 | 91.37 / 94.24 | 82.42 / 79.47 | 75.38 / 79.23 |
| iSUN | 56.03 / 33.68 | 89.83 / 92.62 | 82.80 / 81.04 | 75.46 / 78.91 |
| 평균 | 51.04 / 33.01 | 90.90 / 91.88 | 80.41 / 73.60 | 75.53 / 79.56 |

초록의 18.03% 감소는 CIFAR-10의 FPR95 평균이 51.04%에서 33.01%로 내려간 차이(%p)이고, 비율로는 35%다. Textures와 SVHN에서는 FPR95가 내려갔지만 AUROC는 3.28%p와 0.93%p 낮아졌다. AUPR의 평균도 97.92에서 97.83으로 조금 낮다.

CIFAR-100에서는 평균 6.81%p가 줄었는데 LSUN-Crop 하나가 그 가운데 5.20%p를 차지한다. 나머지 다섯 데이터셋만 평균하면 1.93%p이고, SVHN에서는 energy가 1.23%p 나쁘다.

### 다른 방법과 비교

Table 2의 여섯 데이터셋 평균이다. OE와 energy fine-tuning은 80 Million Tiny Images를 OOD 예시로 쓰고, 나머지 네 방법은 학습된 분류기를 그대로 쓴다.

| 방법 | CIFAR-10 FPR95 | CIFAR-10 AUROC | CIFAR-100 FPR95 | CIFAR-100 AUROC |
|---|---|---|---|---|
| MSP | 51.04 | 90.90 | 80.41 | 75.53 |
| ODIN | 35.71 | 91.09 | 74.64 | 77.43 |
| Mahalanobis | 37.08 | 93.27 | 54.04 | 84.12 |
| Energy | 33.01 | 91.88 | 73.60 | 79.56 |
| OE fine-tuning | 8.53 | 98.30 | 58.10 | 85.19 |
| Energy fine-tuning | 3.32 | 98.92 | 47.55 | 88.46 |

ODIN과 energy의 차이는 CIFAR-10에서 2.70%p, CIFAR-100에서 1.04%p로 작다. 앞에서 구한 것처럼 둘 다 max logit에 가까운 점수이므로 예상할 수 있는 결과다. 중간층 feature의 거리를 쓰는 Mahalanobis는 AUROC가 두 데이터셋 모두 energy보다 높고, CIFAR-100의 FPR95는 OE로 fine-tuning한 분류기보다도 낮다.

Energy fine-tuning은 두 데이터셋 모두에서 OE보다 좋다. CIFAR-100의 차이 10.55%p 가운데 6.16%p는 SVHN 하나에서 나온다. ID test error는 CIFAR-10에서 5.16%가 4.87%로, CIFAR-100에서 24.04%가 24.58%로 바뀌어 분류 성능은 거의 유지된다.

### 공개 가중치로 계산한 결과

직접 준비한 OOD 이미지로 같은 비교를 했다. ID는 CIFAR-10 test set 10,000장이다. COCO 장면은 val2017에서 동물과 탈것이 주석에 없는 2,897장을 32×32로 줄인 것이고, COCO 조각은 같은 이미지에서 32×32를 그대로 잘라 낸 것이다. MNIST는 2,500장이며 CIFAR-100은 test set 전체다. 먼저 기본 분류기의 FPR95다.

| 점수 | CIFAR-100 | COCO 장면 | COCO 조각 | MNIST |
|---|---|---|---|---|
| MSP | 62.91 | 57.06 | 43.53 | 54.04 |
| Softmax, $$T=1000$$ | 50.57 | 40.39 | 28.65 | 16.80 |
| Max logit | 50.57 | 40.39 | 28.68 | 16.80 |
| $$H(U;p)$$ | 50.46 | 39.56 | 28.27 | 15.08 |
| Energy | 50.46 | 39.56 | 28.27 | 15.08 |

두 번째 줄은 ODIN에서 입력을 바꾸는 단계를 뺀 점수다. MSP를 제외한 네 점수의 차이는 MNIST에서 1.72%p로 가장 크고, 나머지 세 이미지에서는 1%p보다 작다. 논문의 개선은 energy라는 형태보다 logit의 크기를 쓴 데서 나온다.

AUROC는 차이가 더 작다. MSP와 energy가 CIFAR-100에서 87.83과 87.08, COCO 장면에서 89.76과 90.77, COCO 조각에서 92.60과 93.62다. CIFAR-100의 87.08은 Table 3에 적힌 0.87과 같다. Table 3은 이 값을 JEM 같은 hybrid 모델과 비교하면서 같은 분류기의 MSP는 싣지 않았는데, 직접 계산하면 MSP가 0.88로 조금 더 높다. Table 3의 SVHN도 Table 1의 MSP가 energy보다 높다.

Fine-tuning한 분류기의 FPR95는 다음과 같다. 괄호 안은 판정에 쓴 점수다.

| 분류기 (점수) | CIFAR-100 | COCO 장면 | COCO 조각 | MNIST |
|---|---|---|---|---|
| OE (MSP) | 35.59 | 16.43 | 6.94 | 13.56 |
| OE (energy) | 34.24 | 12.70 | 4.73 | 7.36 |
| Energy fine-tuning (energy) | 30.03 | 6.80 | 2.45 | 16.84 |

논문의 표는 첫 줄과 셋째 줄을 비교한다. OE 분류기도 점수를 energy로 바꾸면 좋아지므로 COCO 장면의 차이 9.63%p 가운데 3.73%p는 점수의 차이다. 나머지 5.90%p가 loss를 바꾼 효과다. MNIST에서는 OE가 더 좋다.

### ROC 곡선의 교차

Textures와 SVHN처럼 FPR95는 energy가 낮은데 AUROC는 MSP가 높으면 두 ROC 곡선은 반드시 교차한다. 한쪽 곡선이 모든 구간에서 위에 있으면 면적도 커야 하기 때문이다. OE 논문은 FPR95를 OOD의 95%를 찾아내는 임계값에서 잘못 기각되는 ID의 비율로 정의한다. 이 정의로 다시 계산하면 순위가 바뀐다.

| 점수 | CIFAR-100 | COCO 장면 | COCO 조각 | MNIST |
|---|---|---|---|---|
| MSP | 43.06 | 34.63 | 25.37 | 23.62 |
| Max logit | 56.37 | 42.54 | 31.09 | 11.96 |
| Energy | 56.63 | 42.45 | 31.06 | 11.62 |

자연 이미지 세 종류에서는 MSP가 5.7~13.6%p 낮다. 이미지를 무작위로 다시 고르는 bootstrap 300회로 구한 차이의 표준편차는 1.7%p 이하이므로 우연으로 보기 어렵다. CIFAR-100으로 ROC 곡선을 그리면 OOD 통과율이 20% 이하인 구간에서는 MSP가, 30% 이상인 구간에서는 energy가 ID를 더 많이 통과시킨다. OOD를 엄격하게 막아야 하는 용도에서는 논문의 FPR95가 낮은 점수가 더 나쁠 수 있다.

### 후속 벤치마크의 결과

[OpenOOD v1.5](https://arxiv.org/abs/2306.09301)는 여러 방법을 같은 조건에서 비교했다. ID와 비슷한 near-OOD와 차이가 큰 far-OOD로 나눈 AUROC를 옮겼다. 칸마다 near / far 순서다.

| 점수 | CIFAR-10 | CIFAR-100 | ImageNet-200 | ImageNet-1K |
|---|---|---|---|---|
| MSP | 88.03 / 90.73 | 80.27 / 77.76 | 83.34 / 90.13 | 76.02 / 85.23 |
| Max logit | 87.52 / 91.10 | 81.05 / 79.67 | 82.90 / 91.11 | 76.46 / 89.57 |
| Energy | 87.58 / 91.21 | 80.91 / 79.77 | 82.50 / 90.86 | 75.89 / 89.47 |

Energy는 far-OOD에서 네 데이터셋 모두 MSP보다 높고, near-OOD에서는 CIFAR-100을 제외하면 낮다. Max logit과 energy의 차이는 여덟 값 모두 0.57 이하다.

## Ablation Study

Figure 4(a)는 온도를 1에서 1,000까지 올린 결과다. 여섯 데이터셋 모두 온도가 높으면 FPR95가 커지고, 논문은 $$T=1$$을 쓰면 정할 값이 없다는 근거로 삼는다. 공개된 CIFAR-10 분류기로 같은 실험을 하면 온도가 높을 때의 값이 logit의 분산을 점수로 쓴 값과 같아진다.

| 점수 | CIFAR-100 | COCO 장면 | COCO 조각 | MNIST |
|---|---|---|---|---|
| Energy, $$T=1$$ | 50.46 | 39.56 | 28.27 | 15.08 |
| Energy, $$T=10$$ | 60.91 | 47.70 | 36.76 | 9.16 |
| Energy, $$T=100$$ | 65.38 | 52.64 | 41.49 | 9.20 |
| Energy, $$T=1000$$ | 66.15 | 53.57 | 42.56 | 9.48 |
| Logit의 분산 | 66.16 | 53.54 | 42.53 | 9.48 |

Logit의 평균이 0이라 전개식의 분산 항만 남은 결과다. MNIST에서만 온도를 높이면 FPR95가 작아진다. 위 값은 float64로 계산했다. 공식 코드처럼 float32의 `torch.logsumexp`로 계산하면 $$T=1000$$에서 $$T\log K$$가 2,303이고 이 크기에서 표현할 수 있는 간격은 0.00024인데, 분산 항의 표준편차는 0.003에 지나지 않는다. ID 이미지 10,000장의 점수가 85가지 값만 갖게 되고 COCO 장면의 FPR95는 54.75%로 더 커진다. Figure 4(a)에서 온도 200 이후에 곡선이 조금씩 더 올라가는 데는 이 오차가 섞여 있을 가능성이 있다.

Figure 4(b)는 margin을 바꾼 결과다. $$m_{out}$$을 -3, -5, -7로 바꿔도 가장 좋은 FPR95는 비슷하다. $$m_{in}$$은 -30에서 -20 사이가 가장 좋고, -100 이하로 내리면 FPR95가 약 39%보다 커진다. 기본 분류기의 energy 평균이 -11.23이므로 그 1.8~2.7배인 값이 적당하고, 지나치게 낮추면 학습이 잘되지 않는다.

## 한계와 의문점

- 밀도와의 일치: v4의 본문에는 energy가 데이터의 밀도와 일치한다는 근거가 없고, 정규분포의 예에서는 성립하지 않는다. Energy score가 좋은 이유를 밀도로 설명하기는 어렵다.
- 점수의 새로움: 일반적인 분류기에서 energy score는 2019년에 나온 $$H(U;p)$$와 같다. OE 논문을 비교 대상으로 쓰면서 이 점수는 비교하지 않았다.
- 지표의 선택: 개선 폭은 주로 FPR95로 설명한다. AUROC의 평균 차이는 CIFAR-10에서 0.98%p이고, OOD를 95% 기각하는 조건에서는 순위가 바뀔 수 있다.
- Fine-tuning 데이터: 80 Million Tiny Images는 제작자들이 2020년 6월 29일에 [배포를 중단](https://groups.csail.mit.edu/vision/TinyImages/)했다. CIFAR-10과 CIFAR-100도 이 데이터에서 고른 이미지라서 ID와 크기, 화질이 비슷한 OOD 예시를 쓴 결과다. 다른 분야에서 이런 데이터 없이 같은 효과가 나는지는 논문에 없다.
- 반복 실험: Fine-tuning은 seed 하나로 한 번만 했다. 평가의 10번 반복은 OOD 이미지를 다시 고른 것이라 학습의 편차는 알 수 없다.
- 수치의 불일치: Energy fine-tuning의 CIFAR-10 test error가 Table 2에는 4.87%, 본문에는 4.98%로 적혀 있다. 공개 가중치로 재면 4.78%다. CIFAR-100은 24.58%로 적혀 있고 공개 가중치는 24.30%다.
- LSUN-Resize: [CSI](https://arxiv.org/abs/2007.08176) 논문은 이 데이터셋에 잘못된 크기 변환이 만든 noise가 있어 픽셀 통계만으로 구분된다고 지적했다.

## 실무 적용 시 고려사항

### 점수 선택

OOD 통과율과 ID 기각률 가운데 무엇을 고정할지에 따라 좋은 점수가 달라지므로, 검증용 OOD 이미지를 모아 두 경우를 모두 재는 것이 안전하다. 다음 함수는 logit 두 묶음으로 세 점수를 비교한다.

```python
import numpy as np

def neg_energy(f):
    top = f.max(1)
    return top + np.log(np.exp(f - top[:, None]).sum(1))

SCORES = {
    "msp": lambda f: f.max(1) - neg_energy(f),
    "max logit": lambda f: f.max(1),
    "energy": neg_energy,
}

def compare(id_logit, ood_logit, rate=0.95):
    for name, score in SCORES.items():
        a = score(id_logit.astype(np.float64))
        b = score(ood_logit.astype(np.float64))
        passed = (b > np.quantile(a, 1 - rate)).mean()
        rejected = (a <= np.quantile(b, rate)).mean()
        print(f"{name:10s}{passed:8.4f}{rejected:8.4f}")

compare(id_logit, ood_logit)
# msp         0.5709  0.3472
# max logit   0.4042  0.4256
# energy      0.3956  0.4247
```

첫 번째 숫자는 ID의 95%를 통과시킬 때 통과하는 OOD의 비율이고, 두 번째는 OOD의 95%를 기각할 때 함께 기각되는 ID의 비율이다. 출력은 공개된 CIFAR-10 분류기에 CIFAR-10 test set과 COCO 장면을 넣은 값이고, 분위수를 보간해서 앞의 표와 0.1%p 안에서 다르다. `msp`는 확률의 로그라서 확률이 1에 가까운 이미지도 구분한다.

### 적용할 때 확인할 것

- 오분류 검출: 학습한 class이지만 예측이 틀린 이미지를 찾으려면 MSP를 쓴다. 맞은 이미지와 틀린 이미지를 구분하는 AUROC가 CIFAR-10에서 MSP 93.36, energy 86.20이고 CIFAR-100에서 86.80과 78.61이다.
- 임계값: 분류기를 바꾸면 logit의 크기가 달라지므로 임계값을 다시 정한다. 공개 가중치에서도 fine-tuning 전후로 7.22에서 14.19로 바뀌었다. ID 검증 이미지가 1,000장이면 통과율 95%의 표준편차는 0.69%p다.
- NPU 배포: Max logit은 지수와 로그가 필요 없고 결과는 energy와 거의 같다. 양자화한 모델에서는 softmax를 떼고 logit을 출력하는 편이 간단하다.
- 마지막 층: Class weight의 합이 0에 가까운지 확인한다. Energy loss처럼 logit의 절대 크기에 작용하는 loss로 학습하면 0이 아니고, softmax 확률만 저장해 두면 energy를 다시 계산할 수 없다.
- Sigmoid 출력: Detection처럼 class마다 sigmoid를 쓰는 모델에는 식 4가 맞지 않는다. 출력 하나를 0과 $$f_i$$ 두 logit의 softmax로 보면 class별 energy score는 $$\log(1+e^{f_i})$$이고, [JointEnergy](https://arxiv.org/abs/2109.14162)는 이 값을 모든 class에 대해 더한다.
- 온도: $$T=1$$을 쓴다. 온도를 수백 이상으로 올리는 실험은 float64로 계산한다.
- 라이선스: 공식 코드와 가중치는 Apache-2.0이다.

## 결론

이 논문은 학습된 분류기의 logit에서 logsumexp를 계산하는 것만으로 MSP보다 OOD를 더 잘 구분할 수 있음을 보였다. 추가 학습이나 데이터가 필요 없고, OOD 예시가 있으면 같은 값을 loss로도 쓸 수 있다.

다만 energy가 밀도와 일치하기 때문이라는 설명은 식으로 뒷받침되지 않는다. 일반적인 분류기에서 energy score는 $$H(U;p)$$와 같고 max logit과 거의 같으므로, 개선의 대부분은 확률의 최댓값 대신 logit의 크기를 쓴 데서 나온다. OOD를 엄격하게 막아야 하는 용도에서는 MSP가 나은 경우도 있어 두 점수를 함께 확인해야 한다.
