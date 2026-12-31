---
layout: post
title: "[논문리뷰] Exploring Intrinsic Normal Prototypes within a Single Image for Universal Anomaly Detection (INP-Former)"
date: 2026-03-07 22:11:00 +0900
redirect_from:
  - /논문리뷰/2026/03/04/INP-Former/
categories:
  - 논문리뷰
tags:
  - Anomaly Detection
  - Multi-Class UAD
  - Few-Shot
  - DINOv2
  - CVPR 2025
excerpt: "INP-Former 논문 리뷰. Test 이미지 한 장에서 정상 prototype을 추출하고, 이 prototype만 참조하는 decoder로 feature를 복원하는 CVPR 2025 논문으로, 수식 유도와 공개 코드 분석을 함께 정리했다."
math: true
---

> CVPR 2025. [[논문 링크](https://arxiv.org/abs/2503.02424)] [[Github](https://github.com/luow23/INP-Former)]  
> 저자: Wei Luo, Yunkang Cao, Haiming Yao, Xiaotian Zhang, Jianan Lou, Yuqi Cheng, Weiming Shen, Wenyong Yu (Tsinghua University, Huazhong University of Science and Technology)  
> 출판일: 2025년 3월 4일 (arXiv)  
> 리뷰 기준: arXiv v2 (2025년 7월 1일), 공식 저장소 2025년 7월 5일 커밋

## 소개

Prototype 기반 anomaly detection은 학습 이미지의 정상 feature를 저장해 두고 test feature와 비교한다. PatchCore가 대표적이다. 저장된 prototype은 test 이미지와 맞지 않을 수 있다. Few-shot에서는 정상 이미지 몇 장으로 같은 제품의 외형 변화를 모두 담지 못한다. Multi-class에서는 한 class의 정상 prototype이 다른 class의 이상과 비슷할 수 있다.

INP-Former는 prototype을 test 이미지 자체에서 추출한다. 이상이 있는 이미지에도 정상 영역이 남아 있으므로 그 영역의 feature를 기준으로 쓰는 방식이다. 논문은 이 prototype을 INP(Intrinsic Normal Prototype)라고 부른다. 구성 요소는 네 가지다. INP Extractor는 learnable token 6개로 이미지 feature를 모아 INP를 만든다. INP Coherence Loss는 정상 feature가 가장 가까운 INP와 가까워지게 한다. INP-Guided Decoder는 INP만 key와 value로 써서 feature를 복원한다. Soft Mining Loss는 복원이 덜 된 지점의 gradient를 키운다.

Multi-class 설정의 image-level AUROC(I-AUROC)는 MVTec-AD 99.7, VisA 98.9, Real-IAD 90.5다 (Table 2). 같은 구조를 single-class와 few-shot 설정에도 사용한다.

전체 틀은 [Dinomaly](https://minukj1224.github.io/%EB%85%BC%EB%AC%B8%EB%A6%AC%EB%B7%B0/2026/02/26/Dinomaly/)를 이어받았고 README도 이를 밝힌다. 이 글은 Dinomaly와 달라진 부분을 중심으로 정리했다. 논문의 식 1~4를 전개하고 공개 코드를 확인한 내용은 다음과 같다.

1. Decoder attention의 출력은 INP에서 나온 vector 72개(INP 6개 × head 12개)의 음이 아닌 결합에 bias를 더한 값이다. 첫 residual이 없으므로 각 token의 정보는 layer마다 이 계수 72개를 통해서만 다음으로 전달된다.
2. INP Coherence Loss의 gradient는 spherical k-means의 중심 갱신 방향과 같다. 가장 가까운 INP로 한 번도 선택되지 않은 INP는 이 loss에서 gradient를 받지 않는다.
3. INP에 이상 feature가 비율 $$\beta$$로 섞이면 이상과 정상의 거리 차이는 $$(1-2\beta)$$에 비례해 줄고, $$\beta = 1/2$$에서 0이 된다.
4. Soft Mining Loss는 복원 방향을 바꾸는 성분만 보면 지점별 cosine distance의 4제곱 합을 줄이는 것과 같다 ($$\gamma = 3$$).
5. Table 1의 attention 연산량 감소율은 99.3%지만 FFN과 projection까지 포함한 decoder layer 전체로는 28.6%다. 비교 대상을 Dinomaly의 Linear Attention으로 바꾸면 17.6%다.
6. 코드의 layer 정의로 계산한 parameter는 139.86M, linear layer의 MACs는 97.91G로 논문의 139.8M, 98.0G와 0.1% 이내로 맞는다. 이 값에는 attention 행렬곱이 들어 있지 않다.
7. 학습 iteration은 MVTec-AD에서 45,200회로 Dinomaly의 4.5배, VisA에서 10.8배, Real-IAD에서 9.1배다.
8. VisA의 pixel-level AP는 Dinomaly보다 2.0 낮다. 이 차이는 pcb2와 pcb3 두 class에서 나온다.

## 전체 구조

입력 이미지를 448×448로 resize한 뒤 392×392로 center crop한다. Encoder는 DINOv2-R로 사전학습한 ViT-Base/14이고 학습하지 않는다. Patch token은 28×28 = 784개다. Encoder의 3~10번째 layer 출력 8개를 사용한다.

처리 순서는 다음과 같다.

1. 8개 layer의 feature를 합쳐 $$F_Q \in \mathbb{R}^{N\times C}$$를 만든다 ($$N=784$$, $$C=768$$).
2. INP Extractor가 $$F_Q$$에서 INP $$P \in \mathbb{R}^{M\times C}$$를 추출한다 ($$M=6$$).
3. Bottleneck(MLP 하나)이 $$F_Q$$를 변환해 decoder 입력을 만든다.
4. Decoder layer 8개가 $$P$$를 참조하며 feature를 복원한다.
5. Encoder의 3~6번째, 7~10번째 layer를 각각 한 group으로 묶고, decoder의 두 group과 지점별 cosine distance를 구한다. 두 map의 평균이 anomaly map이고, 상위 1%의 평균이 image score다.

Dinomaly와의 차이는 다음과 같다. 학습 설정은 두 논문과 코드에서 확인한 값이다.

| 항목 | Dinomaly | INP-Former |
|---|---|---|
| Bottleneck의 Dropout | 0.2 (Real-IAD 0.4) | 0 |
| Decoder attention | Linear Attention (token 사이) | INP를 key, value로 쓰는 cross attention |
| Attention의 residual | 있음 | 없음 |
| Loss의 gradient 조절 | 하위 90% 지점에 0.1배 | $$(d/\bar{d})^3$$배 |
| 추가 loss | 없음 | INP Coherence Loss (가중치 0.2) |
| Learning rate | 2e-3 | 1e-3 |
| 학습 길이 | 10,000 또는 50,000 iteration | 200 epoch |

Dinomaly에서 기여가 가장 컸던 Noisy Bottleneck이 INP-Former에는 없다. Decoder가 입력을 그대로 통과시키는 문제(identity mapping)를 Dinomaly는 noise와 attention의 형태로 억제하고, INP-Former는 decoder가 참조할 수 있는 정보를 INP로 제한해서 억제한다.

## INP Extractor (식 1)

Learnable token $$T \in \mathbb{R}^{M\times C}$$를 query로, $$F_Q$$를 key와 value로 쓰는 cross attention이다.

$$
\begin{aligned}
F_Q &= \mathrm{sum}(\{f_Q^{1},\dots,f_Q^{L}\}) \\
Q &= TW^{Q},\quad K = F_QW^{K},\quad V = F_QW^{V} \\
T' &= \mathrm{Attention}(Q,K,V) + T \\
P &= \mathrm{FFN}(T') + T'
\end{aligned}
$$

코드(`Aggregation_Block`)는 표준 ViT block과 같은 구성이다. Softmax attention에 head는 12개이고, query와 key, value에 LayerNorm을 적용한다.

논문은 $$F_Q$$를 합이라고 쓰지만 코드는 평균을 쓴다. $$L=8$$이므로 두 값은 8배 차이다. Extractor는 입력에 LayerNorm을 적용하고 Coherence Loss는 cosine distance이므로 이 배율의 영향을 받지 않는다. 영향을 받는 곳은 LayerNorm 없이 $$F_Q$$를 입력받는 bottleneck이다. 직접 구현할 때는 코드대로 평균을 써야 한다.

$$P$$의 식에는 $$T$$가 두 번의 residual로 더해져 있다. $$T$$는 모든 학습 이미지에서 공유하는 parameter다. 따라서 INP는 test 이미지에서만 나온 값이 아니라 학습 데이터에서 배운 성분과 test 이미지에서 모은 성분의 합이다. 두 성분의 비중은 논문에 없다.

### 이상 feature가 섞인 INP

INP에 이상 영역의 feature가 섞이면 기준 자체가 이상 쪽으로 이동한다. 이 영향을 단순한 모형으로 계산했다. 정상 feature의 방향을 $$\mu_n$$, 이상 feature의 방향을 $$\mu_a$$라 하고(둘 다 단위 vector) cosine similarity를 $$c = \mu_n^{\top}\mu_a$$로 둔다. INP가 이상 feature를 비율 $$\beta$$로 섞은 값이라면 다음과 같다.

$$
p = (1-\beta)\,\mu_n + \beta\,\mu_a, \qquad \lVert p\rVert = \sqrt{(1-\beta)^2+\beta^2+2\beta(1-\beta)c}
$$

두 feature와 INP의 cosine distance는 다음과 같다.

$$
d_n = 1-\frac{(1-\beta)+\beta c}{\lVert p\rVert}, \qquad d_a = 1-\frac{(1-\beta)c+\beta}{\lVert p\rVert}
$$

두 식을 빼면 $$c$$에 대한 항이 묶인다.

$$
d_a - d_n = \frac{(1-2\beta)(1-c)}{\lVert p\rVert}
$$

차이는 $$1-2\beta$$에 비례해 줄고 $$\beta = 1/2$$에서 0이 된다. $$\beta$$가 1/2보다 크면 부호가 바뀌어 정상 영역의 거리가 더 커진다. $$c=0.3$$과 $$c=0.6$$에서 계산한 값이다.

| $$\beta$$ | $$d_a - d_n$$ ($$c=0.3$$) | $$d_a - d_n$$ ($$c=0.6$$) |
|---|---|---|
| 0 | 0.700 | 0.400 |
| 0.1 | 0.599 | 0.332 |
| 0.2 | 0.477 | 0.257 |
| 0.3 | 0.333 | 0.175 |
| 0.5 | 0.000 | 0.000 |

Attention이 모든 token을 같은 비중으로 모은다면 $$\beta$$는 이상 영역의 면적 비율과 같다. 작은 결함은 INP를 거의 바꾸지 못하고, 이상 영역이 이미지의 절반에 가까우면 구분이 어려워진다. 이 계산은 INP가 1개일 때의 결과다. INP가 여러 개면 가장 가까운 INP와의 거리를 쓰므로, INP 하나만 이상 영역을 대표해도 그 영역의 거리는 0에 가까워진다. 뒤에서 다룰 Transistor의 실패 사례가 이 경우에 해당한다.

## INP Coherence Loss (식 2)

각 token과 가장 가까운 INP의 cosine distance를 평균한 loss다. $$S$$는 cosine distance다.

$$
d_i = \min_{m\in\{1,\dots,M\}} S(F_Q(i),\,p_m), \qquad \mathcal{L}_c = \frac{1}{N}\sum_{i=1}^{N} d_i
$$

### Gradient

Token $$i$$의 단위 vector를 $$\hat{f}_i$$, INP의 단위 vector를 $$\hat{p}_m$$이라 하고, $$p_m$$이 가장 가까운 INP인 token의 집합을 $$S_m$$, 그 개수를 $$n_m$$이라 하면 $$\mathcal{L}_c$$는 INP별 합으로 나뉜다.

$$
\mathcal{L}_c = 1 - \frac{1}{N}\sum_{m}\sum_{i\in S_m}\hat{f}_i^{\top}\hat{p}_m = 1 - \sum_m \frac{n_m}{N}\,\bar{f}_m^{\top}\hat{p}_m, \qquad \bar{f}_m = \frac{1}{n_m}\sum_{i\in S_m}\hat{f}_i
$$

$$p_m$$으로 미분하면 정규화의 미분에서 projection 행렬이 나온다.

$$
\frac{\partial\mathcal{L}_c}{\partial p_m} = -\frac{n_m}{N}\,\frac{1}{\lVert p_m\rVert}\left(I-\hat{p}_m\hat{p}_m^{\top}\right)\bar{f}_m
$$

무작위 feature로 유한 차분과 비교했고 최대 차이는 $$10^{-9}$$보다 작았다. 이 식에서 세 가지를 알 수 있다.

첫째, 배정을 고정하면 gradient가 0이 되는 방향은 $$\hat{p}_m = \bar{f}_m/\lVert\bar{f}_m\rVert$$다. 단위 vector를 군집으로 나누고 중심을 평균 방향으로 갱신하는 spherical k-means와 같은 조건이다. 이때 loss는 $$1-\sum_m (n_m/N)\lVert\bar{f}_m\rVert$$이고, $$\lVert\bar{f}_m\rVert$$은 군집 안의 방향이 모여 있을수록 1에 가깝다. 다만 INP는 자유로운 변수가 아니라 extractor의 출력이므로, 실제로 갱신되는 것은 extractor의 parameter와 $$T$$다.

둘째, $$n_m = 0$$인 INP의 gradient는 0이다. 어떤 token에도 선택되지 않은 INP는 이 loss로 학습되지 않고 decoder를 거친 복원 loss로만 학습된다.

셋째, INP끼리 서로 다르게 만드는 항이 없다. 두 INP가 같은 값이면 loss는 INP가 5개일 때와 같다. 논문은 Fig. 7에서 INP들이 물체, 경계, 배경에 나뉘어 대응하는 것을 보이고, 이 다양성이 INP로 복원을 유도하는 설계에서 나온다고 설명한다. 위의 식과 맞는 설명이다.

Encoder는 고정이므로 이 loss가 feature 자체를 바꾸지는 않는다.

### 이상 영역을 제외하는 효과

논문은 $$\mathcal{L}_c$$가 INP의 이상 영역 포착을 줄인다고 설명하고 Fig. 4에 거리 map을 비교한다. 그런데 학습 이미지는 모두 정상이므로 학습 중에 이상 token이 입력되는 경우는 없다. 식 2가 요구하는 것은 모든 token이 어떤 INP와 가까워지는 것이다. 이상 token을 멀리 두라는 항은 없다.

식 2를 test 이미지에서 최소화한다고 가정하면 이상 영역에 INP를 배정하는 편이 유리한 경우가 생긴다. 정상 군집 두 개의 비율을 $$w_1$$, $$w_2$$, 중심 방향의 cosine similarity를 $$c_{12}$$라 하고 각 군집 안의 방향이 같다고 두면, 두 군집을 INP 하나로 대표할 때 늘어나는 loss는 다음과 같다.

$$
\Delta_{merge} = (w_1+w_2) - \sqrt{w_1^2+w_2^2+2w_1w_2c_{12}}
$$

비율 $$\alpha$$인 이상 영역에 INP를 배정하지 않을 때의 loss는 $$\alpha(1-c_a)$$다. $$c_a$$는 이상 feature와 가장 가까운 정상 INP의 cosine similarity다. $$w_1=w_2=0.1$$, $$c_{12}=0.9$$이면 $$\Delta_{merge} = 0.0051$$이고, $$c_a=0.3$$일 때 $$\alpha$$가 0.72%(token 약 5.7개)를 넘으면 INP를 이상 영역에 배정하는 쪽의 loss가 더 작다. $$c_{12}=0.7$$이면 경계는 2.2%(약 17.5개)다.

실제 추론에서는 식 2를 최적화하지 않는다. 정상 이미지로 학습한 extractor를 한 번 통과할 뿐이다. 따라서 INP가 이상 영역을 피하는 성질은 loss가 보장하는 것이 아니라, 정상 이미지로 학습한 query가 이상 token에 낮은 attention을 준다는 일반화에 의존한다. 이 계산은 $$M$$을 크게 하면 INP가 이상 token의 정보까지 담을 수 있다는 논문의 설명(Fig. 6, $$M=200$$에서 성능이 약간 하락)과도 맞는다.

## INP-Guided Decoder (식 3)

$$l$$번째 decoder layer는 다음과 같다.

$$
\begin{aligned}
Q_l &= f_D^{l-1}W_l^{Q},\quad K_l = PW_l^{K},\quad V_l = PW_l^{V} \\
A_l &= \mathrm{ReLU}(Q_lK_l^{\top}),\quad f' = A_lV_l \\
f_D^{l} &= \mathrm{FFN}(f') + f'
\end{aligned}
$$

일반적인 decoder layer와 두 가지가 다르다. Key와 value가 INP뿐이고, attention 출력에 입력을 더하는 첫 residual이 없다. 논문은 이 residual이 이상 feature를 다음 layer로 직접 전달하기 때문에 제거했다고 설명한다.

### 코드의 attention

코드(`Prototype_Attention`)에는 식 3에 없는 요소가 있다. Head마다 query와 key를 L2 정규화한 뒤 내적하고, 학습되는 scale $$s_h$$를 곱한 다음 ReLU를 적용한다. $$s_h$$는 head마다 하나이고 초깃값은 1이다.

$$
a_{i,h,m} = \mathrm{ReLU}\left(s_h\,\hat{q}_{i,h}^{\top}\hat{k}_{h,m}\right)
$$

Softmax가 없으므로 한 token의 계수 합은 1이 아니다. 모든 INP와의 cosine similarity가 음수인 head의 출력은 0이다($$s_h>0$$일 때). 각 계수의 크기는 $$\lvert s_h\rvert$$ 이하다.

### Token이 전달할 수 있는 정보

Head별 출력을 이어 붙인 뒤 output projection을 곱하는 과정을 풀어 쓴다. Head $$h$$에 해당하는 projection 행렬의 부분을 $$W^{O}_h$$, INP $$m$$의 value를 $$v_{h,m}$$, projection의 bias를 $$b$$라 하면 다음과 같다.

$$
y_i = b + \sum_{h=1}^{12}\sum_{m=1}^{6} a_{i,h,m}\,u_{h,m}, \qquad u_{h,m} = v_{h,m}W^{O}_h
$$

$$u_{h,m}$$은 이미지마다 정해지는 vector 72개이고 모든 token이 공유한다. Token마다 다른 것은 음이 아닌 계수 72개뿐이다. 768차원 출력 784개가 bias를 원점으로 하는 최대 72차원 공간 안에 있게 된다. 무작위 가중치로 784×768 출력 행렬의 평균을 빼고 rank를 계산하면 72이고, ViT-Small(head 6개)에서는 36이다.

입력 쪽에서도 확인할 수 있다. Head의 query는 64차원이고 INP의 key는 6개이므로, key 6개가 만드는 공간에 수직인 58차원 성분은 크기만 계수에 영향을 준다. 이 성분의 크기를 유지하고 방향을 무작위로 바꾸면 query는 크게 달라지지만 계수의 변화는 $$10^{-15}$$보다 작았다. Decoder에 들어온 token이 INP와의 유사도에 드러나지 않는 방향으로 달라지면 decoder 출력은 바뀌지 않는다. 그 차이는 encoder feature에만 남으므로 anomaly map에 나타난다.

첫 residual이 있으면 이 제한은 사라진다. 입력 token이 그대로 더해져 768차원 정보가 모두 전달되기 때문이다. Residual 제거가 구조의 핵심인 이유를 이 식으로 설명할 수 있다.

논문은 decoder의 출력이 정상 INP의 선형 결합임을 보장한다고 설명한다. 정확히는 attention의 출력 $$f'$$이 그렇다. $$f_D^l$$은 FFN을 거치므로 $$f'$$의 비선형 함수다. 이상 token의 계수 조합은 정상 token의 조합과 다를 수 있고, FFN이 그 조합에서 무엇을 출력하는지는 학습으로 정해진다. 구조가 보장하는 것은 token별 정보가 계수 72개로 제한된다는 점까지다.

### 연산량 (Table 1)

Table 1은 attention 행렬곱의 곱셈과 덧셈 횟수를 비교한다. $$N\times C$$와 $$C\times M$$ 행렬의 곱은 원소마다 곱셈 $$C$$번과 덧셈 $$C-1$$번이므로 $$NM(2C-1)$$회다. 같은 방식으로 표의 네 값이 그대로 나온다.

| 연산 | Self-attention | INP-Guided Attention |
|---|---|---|
| $$QK^{\top}$$ | $$N^2(2C-1)$$ = 943,496,960 | $$NM(2C-1)$$ = 7,220,640 |
| $$AV$$ | $$NC(2N-1)$$ = 943,509,504 | $$NC(2M-1)$$ = 6,623,232 |
| 합계 | 1,887,006,464 | 13,843,872 |

합계는 99.3% 줄어든다. Memory 표기(Q 2.30MB, INP의 K와 V 0.018MB)도 float32로 계산한 값과 일치한다.

이 비교에는 projection과 FFN이 빠져 있다. Decoder layer 전체의 MACs를 계산하면 다음과 같다. Head 차원은 $$d_h=64$$다. Dinomaly의 Linear Attention은 행렬곱이 $$2NCd_h$$이고 분모 계산은 제외했다.

$$
\begin{aligned}
\text{Self-attention:}&\quad 12NC^2 + 2N^2C = 6.493\text{G} \\
\text{Linear Attention:}&\quad 12NC^2 + 2NCd_h = 5.626\text{G} \\
\text{INP-Guided:}&\quad 10NC^2 + 2MC^2 + 2NMC = 4.639\text{G}
\end{aligned}
$$

Layer 전체로 보면 self-attention 대비 28.6%, Linear Attention 대비 17.6% 감소다. Linear Attention과 비교할 때 줄어드는 양은 대부분 행렬곱이 아니라 projection에서 나온다. Key와 value를 784개 token 대신 INP 6개에서만 계산하기 때문이다. 8개 layer에서 projection은 7.34G, 행렬곱은 0.56G 줄어든다.

## Soft Mining Loss (식 4)

지점별 cosine distance $$M^l(h,w)$$를 평균 $$u(M^l)$$로 나눈 비율의 거듭제곱을 gradient에 곱한다.

$$
w^{l}(h,w) = \left[\frac{M^{l}(h,w)}{u(M^{l})}\right]^{\gamma}, \qquad \hat{f}_D^{l}(h,w) = cg\left(f_D^{l}(h,w)\right)_{w^{l}(h,w)}
$$

$$
\mathcal{L}_{sm} = \frac{1}{L}\sum_{l=1}^{L}\left(1-\frac{vec(f_Q^{l})^{\top}vec(\hat{f}_D^{l})}{\lVert vec(f_Q^{l})\rVert\,\lVert vec(\hat{f}_D^{l})\rVert}\right), \qquad \mathcal{L}_{total} = \mathcal{L}_{sm}+\lambda\mathcal{L}_c
$$

$$cg(\cdot)_w$$는 값은 그대로 두고 gradient에만 $$w$$를 곱하는 연산이다. $$\gamma=3$$, $$\lambda=0.2$$를 사용한다. 코드에서 $$L$$은 layer 수 8이 아니라 group 수 2이고, 평균 $$u$$는 batch 전체(16장, 12,544개 지점)에서 group마다 구한다.

### 어떤 목적 함수를 줄이는가

[Dinomaly 글](https://minukj1224.github.io/%EB%85%BC%EB%AC%B8%EB%A6%AC%EB%B7%B0/2026/02/26/Dinomaly/)에서 정리한 것처럼 global cosine loss의 gradient는 지점 $$p$$에서 다음과 같다. $$a$$는 encoder, $$b$$는 decoder의 feature map을 편 vector다.

$$
g_p = -\frac{1}{\lVert a\rVert\,\lVert b\rVert}\left(a_p-\lambda_g b_p\right), \qquad \lambda_g = \frac{a^{\top}b}{\lVert b\rVert^2}
$$

이 gradient에서 $$b_p$$에 수직인 성분이 복원 방향을 바꾸고, $$b_p$$와 나란한 성분은 크기만 바꾼다. 지점별 cosine distance $$d_p = 1-\hat{a}_p^{\top}\hat{b}_p$$의 gradient는 $$b_p$$에 수직인 성분만 있다.

$$
\frac{\partial d_p}{\partial b_p} = -\frac{1}{\lVert b_p\rVert}\left(I-\hat{b}_p\hat{b}_p^{\top}\right)\hat{a}_p
$$

$$g_p$$의 수직 성분에서 $$\lambda_g b_p$$ 항은 사라지므로 두 식은 상수배 관계다.

$$
\left(I-\hat{b}_p\hat{b}_p^{\top}\right)g_p = \omega_p\,\frac{\partial d_p}{\partial b_p}, \qquad \omega_p = \frac{\lVert a_p\rVert\,\lVert b_p\rVert}{\lVert a\rVert\,\lVert b\rVert}
$$

여기에 $$(d_p/u)^{\gamma}$$를 곱하면 $$d_p^{\gamma}\,\partial d_p = \partial\left(d_p^{\gamma+1}\right)/(\gamma+1)$$이므로 다음 목적 함수의 gradient가 된다. $$\omega_p$$와 $$u$$는 상수로 취급한다.

$$
\mathcal{J} = \frac{1}{(\gamma+1)\,u^{\gamma}}\sum_p \omega_p\,d_p^{\gamma+1}
$$

$$\gamma=0$$이면 $$d_p$$의 가중 평균이고 $$\gamma=3$$이면 4제곱의 합이다. $$\gamma$$를 키우면 최댓값을 줄이는 쪽에 가까워진다. 무작위 feature에서 수정된 gradient의 수직 성분과 $$\mathcal{J}$$의 유한 차분을 비교했고 최대 차이는 $$10^{-8}$$보다 작았다.

$$u$$로 나누는 것은 학습 단계와 무관하게 가중치를 유지하는 역할을 한다. 모든 $$d_p$$가 0.1배로 줄어도 가중치는 그대로다. $$u$$ 없이 $$d_p^3$$만 곱하면 가중치는 0.001배가 된다.

### Gradient의 배분

지점별 gradient의 크기는 $$w=1$$일 때 $$\sqrt{d_p}$$에 비례한다 (norm 비율이 맞고 전체 cosine similarity가 1에 가까울 때). Soft Mining에서는 $$d_p^{3.5}$$에 비례한다. 평균의 절반인 지점과 2배인 지점을 비교하면 가중치는 0.125와 8이고, gradient 크기의 비는 다음과 같다.

| 방식 | 평균의 2배인 지점과 0.5배인 지점의 gradient 크기 비 |
|---|---|
| 조절 없음 | 2 |
| Loose Loss (0.5배인 지점만 0.1배로 줄어든 경우) | 20 |
| Soft Mining ($$\gamma=3$$) | 128 |

$$d_p$$가 지수 분포를 따른다고 가정하고 전체 gradient 크기의 합에서 상위 지점이 차지하는 비율을 계산했다. 논문에는 $$d_p$$의 분포가 없으므로 방식 사이의 비교에만 의미가 있다.

| 방식 | 상위 10% 지점의 비율 | 상위 1% 지점의 비율 |
|---|---|---|
| 조절 없음 | 20.3% | 2.7% |
| Loose Loss ($$k=90\%$$) | 71.8% | 9.4% |
| Soft Mining ($$\gamma=3$$) | 86.7% | 41.8% |

Loose Loss는 상위 10% 안에서는 가중치가 모두 같다. Soft Mining은 그 안에서도 오차가 가장 큰 지점에 gradient를 집중한다. 정상 학습 이미지에 라벨 오류나 먼지 같은 이상이 섞여 있으면 그 지점의 $$d_p$$가 크므로 Soft Mining이 가장 큰 가중치를 준다. 논문은 이 경우를 실험하지 않았다.

가중치의 평균은 1이 아니다. $$x^3$$이 볼록하므로 Jensen 부등식에서 $$E[w]\ge 1$$이고, 균등 분포에서 2, 지수 분포에서 6이다. $$d_p$$의 분포가 넓을수록 $$\mathcal{L}_{sm}$$의 gradient가 커지고 $$\lambda\mathcal{L}_c$$의 상대 비중은 작아진다. 코드는 전체 gradient norm을 0.1로 clipping한다. 이 값은 논문에 없다.

평균을 batch에서 구하므로 class 사이의 배분도 달라진다. 한 batch의 절반은 $$d_p$$의 평균이 0.02인 class, 나머지는 0.08인 class라면 $$u=0.05$$다. 각 class의 평균 지점이 받는 가중치는 0.064와 4.096으로 64배 차이다. 복원이 어려운 class의 학습이 우선되고, 쉬운 class의 gradient는 작아진다.

## Parameter 수와 연산량

코드의 layer 정의로 계산했다. Encoder block은 LayerScale을 포함해 $$12C^2+15C$$, bottleneck은 $$8C^2+5C$$, extractor block은 $$12C^2+13C$$, decoder block은 여기에 head별 scale 12개를 더한 값이다.

| 구성 | Parameter |
|---|---|
| Encoder (patch embedding + block 10개) | 71,346,432 |
| Bottleneck | 4,722,432 |
| INP token | 4,608 |
| INP Extractor | 7,087,872 |
| Decoder (block 8개) | 56,703,072 |
| 합계 | 139,864,416 |

합계는 Table S1의 139.8M과 0.1% 이내로 맞는다. 12개 block 중 실제로 실행되는 10개만 센 값이다. 같은 방식으로 계산한 ViT-Small과 ViT-Large는 35.13M, 361.74M이고 Table S4의 값은 35.1M, 361.7M이다. 학습되는 parameter는 68.5M이다. 배포용 checkpoint에는 실행되지 않는 block 2개(14.2M)도 들어 있다.

Linear layer와 patch embedding의 MACs만 세면 논문의 FLOPs와 0.2% 이내로 맞는다.

| 모델 | 입력 | 계산한 MACs | 논문의 FLOPs |
|---|---|---|---|
| ViT-Small | 224×224 | 8.10G | 8.1G |
| ViT-Small | 392×392 | 24.57G | 24.6G |
| ViT-Base | 224×224 | 32.27G | 32.3G |
| ViT-Base | 280×280 | 50.17G | 50.2G |
| ViT-Base | 392×392 | 97.91G | 98.0G |
| ViT-Large | 392×392 | 263.25G | 263.4G |

따라서 논문의 FLOPs에는 attention 행렬곱이 들어 있지 않다. ViT-Base에서 encoder의 행렬곱 9.56G와 extractor, decoder의 행렬곱 0.07G를 더하면 107.5G다. Table 1이 비교하는 행렬곱은 Table S1의 FLOPs에 반영되지 않는다.

Dinomaly와의 차이도 분해할 수 있다. 같은 방식으로 계산한 Dinomaly는 104.6G(논문 104.7G)다. 차이 6.69G는 key와 value의 projection 감소 7.34G, class token과 register token 5개를 decoder에서 뺀 0.31G, INP Extractor의 추가 비용 0.96G의 합이다. Encoder가 전체의 57.0%를 차지하므로 decoder만 바꿔서 줄일 수 있는 양은 제한된다.

논문에는 추론 시간이 없다. 효율 비교는 parameter와 FLOPs뿐이다.

## 실험 결과

Dataset은 MVTec-AD(15 class), VisA(12 class), Real-IAD(30 class)다. 지표는 image-level의 AUROC, AP, F1-max와 pixel-level의 AUROC, AP, F1-max, AUPRO다. Optimizer는 StableAdamW(learning rate 1e-3, weight decay 1e-4)이고 200 epoch 학습한다. 세 dataset의 hyperparameter는 같다.

Multi-class 결과다 (Table 2). 이전 방법은 MambaAD와 Dinomaly만 옮겼다.

| Dataset | Method | I-AUROC | I-AP | I-F1 | P-AUROC | P-AP | P-F1 | AUPRO |
|---|---|---|---|---|---|---|---|---|
| MVTec-AD | MambaAD | 98.6 | 99.6 | 97.8 | 97.7 | 56.3 | 59.2 | 93.1 |
| MVTec-AD | Dinomaly | 99.6 | 99.8 | 99.0 | 98.4 | 69.3 | 69.2 | 94.8 |
| MVTec-AD | INP-Former | 99.7 | 99.9 | 99.2 | 98.5 | 71.0 | 69.7 | 94.9 |
| VisA | MambaAD | 94.3 | 94.5 | 89.4 | 98.5 | 39.4 | 44.0 | 91.0 |
| VisA | Dinomaly | 98.7 | 98.9 | 96.2 | 98.7 | 53.2 | 55.7 | 94.5 |
| VisA | INP-Former | 98.9 | 99.0 | 96.6 | 98.9 | 51.2 | 54.7 | 94.4 |
| Real-IAD | MambaAD | 86.3 | 84.6 | 77.0 | 98.5 | 33.0 | 38.7 | 90.5 |
| Real-IAD | Dinomaly | 89.3 | 86.8 | 80.2 | 98.8 | 42.8 | 47.1 | 93.9 |
| Real-IAD | INP-Former | 90.5 | 88.1 | 81.5 | 99.0 | 47.5 | 50.3 | 95.0 |

Dinomaly 대비 향상은 Real-IAD에서 가장 크다. I-AUROC 1.2, P-AP 4.7이다. MVTec-AD의 I-AUROC 차이는 0.1이다. VisA는 image-level 지표가 높고 P-AP, P-F1, AUPRO는 2.0, 1.0, 0.1 낮다.

VisA의 P-AP를 class별로 비교하면(Table S15) pcb2가 47.0에서 31.2로, pcb3이 41.7에서 30.6으로 낮아졌다. 두 class의 차이 26.9를 12로 나누면 평균에서 2.24다. 나머지 10개 class는 평균 0.29 높다. 논문은 pcb2와 pcb3이 낮아진 이유를 다루지 않는다. Real-IAD에서는 30개 class 중 27개에서 P-AP가 높다.

Few-shot(4-shot) 결과다 (Table 3). Real-IAD의 비교 방법은 저자들이 공개 코드로 재현한 값이다.

| Method | MVTec-AD I-AUROC | MVTec-AD AUPRO | VisA I-AUROC | VisA AUPRO | Real-IAD I-AUROC | Real-IAD AUPRO |
|---|---|---|---|---|---|---|
| PatchCore | 88.8 | 84.3 | 85.3 | 84.9 | 66.0 | 68.6 |
| WinCLIP | 95.2 | 89.0 | 87.3 | 87.6 | 73.0 | 76.4 |
| PromptAD | 96.6 | 90.5 | 89.1 | 86.2 | 59.7 | 61.9 |
| INP-Former | 97.6 | 92.9 | 96.4 | 93.1 | 76.7 | 89.0 |

Shot 수를 줄이면 Real-IAD의 I-AUROC는 2-shot 70.6, 1-shot 67.5다. WinCLIP은 70.9와 69.4로 두 경우 모두 INP-Former보다 높다 (Table S6, S7). Real-IAD의 pixel-level 지표는 1-shot, 2-shot, 4-shot 모두 INP-Former가 높다. Dinomaly의 few-shot 결과는 비교에 없다.

Class별로 모델을 학습하는 single-class 결과다 (Table 4).

| Method | MVTec-AD I-AUROC | MVTec-AD P-AP | VisA I-AUROC | VisA P-AP | Real-IAD I-AUROC | Real-IAD P-AP |
|---|---|---|---|---|---|---|
| PatchCore | 99.1 | 56.1 | 95.1 | 40.1 | 89.4 | - |
| Dinomaly | 99.7 | 68.9 | 98.9 | 50.7 | 92.0 | 45.2 |
| INP-Former | 99.7 | 70.2 | 98.5 | 49.2 | 92.1 | 48.1 |

VisA에서는 Dinomaly보다 I-AUROC가 0.4, P-AP가 1.5 낮다. INP-Former 자신의 multi-class 결과(98.9, 51.2)보다도 낮다.

세 dataset의 57개 class를 모델 하나로 학습하면(Table S5) I-AUROC는 MVTec-AD 99.5, VisA 97.3, Real-IAD 89.8이다. Dataset별로 학습한 모델보다 0.2, 1.6, 0.7 낮다.

Real-IAD로 학습한 INP Extractor를 다른 dataset에 그대로 적용한 zero-shot 결과도 있다 (Table S8). Decoder는 쓰지 않고 가장 가까운 INP와의 거리를 anomaly map으로 쓴다. MVTec-AD에서 P-AUROC 88.0으로 WinCLIP(85.1)보다 높고, I-AUROC는 80.8로 WinCLIP(91.8)보다 낮다.

## Ablation Study

구성 요소별 결과다 (Table 5). INP는 INP Extractor와 INP-Guided Decoder를 함께 적용한 것이고, 첫 행은 세 요소가 모두 없는 baseline이다.

| Dataset | INP | $$\mathcal{L}_c$$ | $$\mathcal{L}_{sm}$$ | I-AUROC | P-AUROC | P-AP | AUPRO |
|---|---|---|---|---|---|---|---|
| MVTec-AD | - | - | - | 98.59 | 97.19 | 61.73 | 92.73 |
| MVTec-AD | O | - | - | 99.53 | 98.32 | 69.82 | 94.69 |
| MVTec-AD | O | O | - | 99.61 | 98.39 | 70.01 | 95.10 |
| MVTec-AD | O | O | O | 99.67 | 98.48 | 71.02 | 94.87 |
| VisA | - | - | - | 96.58 | 97.50 | 47.24 | 82.85 |
| VisA | O | - | - | 98.11 | 98.41 | 50.34 | 93.63 |
| VisA | O | O | - | 98.16 | 98.46 | 51.09 | 93.71 |
| VisA | O | O | O | 98.90 | 98.90 | 51.22 | 94.36 |

단계별 증가량을 계산하면 다음과 같다.

| 단계 | MVTec-AD I-AUROC | MVTec-AD P-AP | VisA I-AUROC | VisA P-AP |
|---|---|---|---|---|
| INP 추가 | +0.94 | +8.09 | +1.53 | +3.10 |
| $$\mathcal{L}_c$$ 추가 | +0.08 | +0.19 | +0.05 | +0.75 |
| $$\mathcal{L}_{sm}$$ 추가 | +0.06 | +1.01 | +0.74 | +0.13 |

대부분의 향상은 INP Extractor와 decoder에서 나온다. MVTec-AD I-AUROC 향상 1.08 중 87.0%, VisA 2.32 중 65.9%다. $$\mathcal{L}_c$$의 기여는 I-AUROC에서 0.08과 0.05다. Soft Mining Loss는 VisA의 I-AUROC를 0.74 높이고, MVTec-AD의 AUPRO는 0.23 낮춘다. 논문은 마지막 행에서 전체 성능이 올랐다고만 쓴다.

Table 5는 INP Extractor와 decoder를 나누지 않는다. 앞에서 유도한 것처럼 정보를 제한하는 것은 residual 제거와 key, value의 교체인데, 둘을 따로 검증한 결과가 없다. INP 대신 고정된 학습 token 6개를 key와 value로 쓴 결과가 있으면 test 이미지에서 prototype을 추출하는 것의 효과를 구분할 수 있지만, 이 비교도 없다. ReLU를 softmax로 바꾼 결과와 $$\gamma$$를 바꾼 결과도 논문에 없다.

INP 개수 $$M$$은 1, 4, 6, 8, 12, 200을 비교했다 (Fig. 6). 논문은 4개를 넘으면 성능이 안정되고 200개에서는 약간 떨어진다고 설명한다. 수치 표는 없다.

입력 크기와 encoder 크기에 따른 결과다 (Table S2, S4, MVTec-AD).

| Encoder | 입력 | I-AUROC | P-AP | AUPRO | Params | FLOPs |
|---|---|---|---|---|---|---|
| ViT-Base | R256-C224 | 99.3 | 64.2 | 92.7 | 139.8M | 32.3G |
| ViT-Base | R280 | 99.5 | 64.9 | 94.6 | 139.8M | 50.2G |
| ViT-Base | R392 | 99.6 | 69.1 | 95.6 | 139.8M | 98.0G |
| ViT-Base | R448-C392 | 99.7 | 71.0 | 94.9 | 139.8M | 98.0G |
| ViT-Small | R448-C392 | 99.2 | 69.1 | 94.3 | 35.1M | 24.6G |
| ViT-Large | R448-C392 | 99.8 | 72.1 | 95.6 | 361.7M | 263.4G |

R은 resize, C는 center crop 크기다. 입력을 줄이면 I-AUROC보다 P-AP가 크게 떨어진다. ViT-Small은 parameter와 FLOPs가 ViT-Base의 1/4이고 I-AUROC 차이는 0.5다. Real-IAD의 7개 지표 평균(mAD)은 ViT-Base 78.8, ViT-Small 78.4, Dinomaly(ViT-Base) 77.0이다 (Table S1).

## 한계와 의문점

### 학습 길이

INP-Former는 200 epoch, Dinomaly는 iteration 수로 학습 길이를 정한다. 코드의 batch size 16과 `drop_last=True`로 환산하면 다음과 같다. Real-IAD의 학습 이미지는 Dinomaly 논문의 36,465장으로 계산했다.

| Dataset | INP-Former | Dinomaly | 비율 |
|---|---|---|---|
| MVTec-AD | 45,200 | 10,000 | 4.5배 |
| VisA | 108,200 | 10,000 | 10.8배 |
| Real-IAD | 455,800 | 50,000 | 9.1배 |

논문에는 이 차이에 대한 언급이 없다. Dinomaly 논문은 iteration을 2배로 늘린 결과(Dinomaly↑)도 싣고 있다. VisA에서 I-AUROC 98.9, I-AP 99.0으로 INP-Former와 같고, Real-IAD에서는 I-AUROC 89.5, P-AP 43.3이다. 이 값과 비교하면 Real-IAD의 차이는 I-AUROC 1.0, P-AP 4.2로 줄지만 남아 있다. 같은 학습 길이에서의 비교는 두 논문 모두에 없다.

### 배경과 비슷한 논리적 이상

논문이 밝힌 한계는 Transistor의 misplaced 결함이다. 부품이 제자리에 없어 그 영역이 배경처럼 보이는 경우 INP Extractor가 해당 영역을 INP로 추출해 결함을 놓친다. Table S13에서 Transistor의 AUPRO는 79.0이다. Dinomaly(77.0)보다는 높고 UniAD(93.5), DiAD(90.0), MambaAD(87.0)보다 낮다. 전선의 위치가 바뀐 Cable의 결함은 배경과 차이가 커서 검출된다고 한다.

앞의 유도로 보면 INP 하나가 이상 영역을 대표하면 그 영역의 거리는 0에 가까워진다. 기준을 test 이미지 안에서만 찾는 방식은 있어야 할 것이 없는 결함을 판단할 정보가 부족하다. 논문은 저장된 prototype과 INP를 결합하는 것을 후속 과제로 제시한다.

### Pixel-level 지표의 재현

README에는 GT mask를 처리하는 방식에 오차가 있었고 이를 고쳤으므로 현재 코드로 얻는 pixel-level AP와 F1-max가 논문보다 약간 낮을 수 있다고 적혀 있다. 얼마나 낮아지는지는 적혀 있지 않다. 저장소의 `saved_results`에 있는 log 파일 16개는 모두 비어 있어 확인할 수 없다.

### 표와 본문의 불일치

MVTec-AD의 test 이미지를 논문은 이상 1,982장과 정상 498장으로 적었다. Dinomaly 논문은 이상 1,258장과 정상 467장, 합계 1,725장이다. Real-IAD의 학습 이미지도 이 논문은 36,645장, Dinomaly 논문은 36,465장이다. VisA의 P-AUROC는 Table 2에서 98.9, 본문에서 98.8이다. Ablation의 값이 98.90이므로 표가 맞는 것으로 보인다.

### 반복 실험

Seed를 바꾼 결과나 편차는 없다. 코드의 seed는 1로 고정돼 있다. Dinomaly 논문이 보고한 MVTec-AD I-AUROC의 seed 간 표준편차는 0.03이다. 이 값을 기준으로 하면 $$\mathcal{L}_c$$의 0.08과 $$\mathcal{L}_{sm}$$의 0.06은 편차의 2~3배 수준이다. Few-shot은 어떤 이미지를 고르는지에 따라 결과가 달라질 수 있는데, 코드는 무작위로 한 번 고른 이미지로 학습한다.

### 논문에 없는 구현

1. Decoder attention의 query와 key L2 정규화, head별 학습 scale.
2. Feature를 합치는 방식은 합이 아니라 평균이다.
3. 100 iteration warm-up 뒤 cosine으로 learning rate를 1e-4까지 낮춘다. AMSGrad를 켜고 gradient norm을 0.1로 clipping한다.
4. Anomaly map을 256×256으로 줄인 뒤 5×5 Gaussian filter($$\sigma=4$$)를 적용하고 상위 1%(655개 pixel)를 평균한다.
5. Few-shot 학습은 이미지 1장을 회전 11개, 이동 8개, 좌우 반전, grayscale로 늘려 원본을 포함해 22장으로 만든다. 저장소의 few-shot 코드는 class마다 모델을 만들지 않고 모든 class를 모델 하나로 학습한다. MVTec-AD 4-shot이면 60장이 1,320장이 된다.

## 실무 적용 시 고려사항

라이선스는 MIT다. Multi-class, few-shot, super-multi-class 가중치가 공개돼 있다. DINOv2 가중치의 라이선스는 해당 저장소에서 따로 확인해야 한다.

ONNX 변환 코드(`convert_onnx.py`)와 추론 코드(`inference_onnx.py`)가 있다. 사용할 때 다음을 확인해야 한다.

1. 추론 코드의 전처리가 학습과 다르다. 학습은 448×448로 resize한 뒤 392×392로 center crop하는데, `inference_onnx.py`는 원본을 nearest 보간으로 392×392에 바로 맞춘다. 물체가 학습 때의 0.875배 크기로 입력되고 보간 방식도 다르다. 공개 가중치를 쓴다면 학습과 같은 전처리로 고친 뒤 score를 비교해야 한다.
2. 입력 크기는 1×3×392×392로 고정돼 있다. Batch 크기를 바꾸려면 dynamic axes를 추가해야 한다.
3. Decoder attention은 L2 정규화, 행렬곱, ReLU로 구성되고 softmax가 없다. 정수 양자화에서는 L2 정규화의 나눗셈과 제곱근을 확인해야 한다. 양자화 결과는 논문과 저장소에 없다.

연산량을 줄여야 하면 ViT-Small이 첫 번째 선택지다. 24.6G FLOPs로 MVTec-AD I-AUROC 99.2, Real-IAD mAD 78.4다. 추론 시간은 직접 측정해야 한다.

적용 전에 결함의 유형과 면적을 확인해야 한다. 이 방법은 이미지 안에 정상 영역이 충분히 있다고 가정한다. 표면 전체가 변색되는 경우처럼 이상 영역이 넓으면 INP가 이상 feature로 만들어질 수 있다. 부품 누락이나 위치 이탈처럼 배경과 비슷해지는 결함도 놓칠 수 있다. 이런 결함이 중요하면 저장된 정상 prototype과 비교하는 방법을 함께 검증하는 편이 안전하다.

학습 데이터에 이상이 섞이지 않도록 관리해야 한다. Soft Mining Loss는 오차가 큰 지점에 3제곱으로 가중치를 주므로, 학습 이미지에 결함이 섞이면 그 지점을 복원하도록 학습될 수 있다. 제품별로 난이도가 다른 데이터를 한 모델로 학습할 때는 쉬운 제품의 성능이 떨어지지 않는지 class별 지표로 확인해야 한다.

Center crop으로 원본 면적의 76.6%만 사용한다. 가장자리의 결함이 중요하면 crop 없이 392×392로 resize하는 설정으로 학습할 수 있다. Table S2에서 이 설정의 I-AUROC는 99.6, P-AP는 69.1, AUPRO는 95.6이다.

## 결론

INP-Former는 test 이미지에서 정상 prototype 6개를 추출하고 decoder가 이 prototype만 참조하도록 만든 anomaly detection 모델이다. 첫 residual을 없앤 decoder에서 각 token의 정보는 layer마다 음이 아닌 계수 72개로 제한되고, INP와의 유사도에 드러나지 않는 차이는 복원되지 않는다. Dinomaly가 Dropout으로 얻은 효과를 구조의 제한으로 대신한 방법으로 볼 수 있다. Multi-class 설정에서 Real-IAD의 I-AUROC는 90.5, P-AP는 47.5로 Dinomaly보다 1.2, 4.7 높고, few-shot에도 같은 구조를 적용할 수 있다.

수치를 해석할 때 고려할 부분은 다음과 같다. 학습 iteration이 Dinomaly의 4.5배에서 10.8배인데 논문에는 언급이 없다. VisA의 pixel-level AP는 Dinomaly보다 2.0 낮고 그 원인은 pcb2와 pcb3이다. Attention 연산량 감소 99.3%는 행렬곱만 비교한 값이고 decoder layer 전체로는 28.6%다. INP Coherence Loss에는 이상 영역을 피하게 하는 항이 없고, INP가 정상 영역만 대표하는 성질은 정상 이미지로 학습한 extractor의 일반화에 의존한다. Transistor의 misplaced 결함은 이 가정이 맞지 않는 사례다.
