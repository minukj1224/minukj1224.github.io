---
layout: post
title: "[논문리뷰] YOLO-Master: MOE-Accelerated with Specialized Transformers for Enhanced Real-time Detection"
date: 2026-12-27 17:24:00 +0900
redirect_from:
  - /논문리뷰/2026/12/29/YOLO-Master/
categories:
  - 논문리뷰
tags:
  - Object Detection
  - YOLO
  - Mixture of Experts
  - Model Architecture
  - CVPR 2026
excerpt: "YOLO-Master 논문 리뷰. YOLO backbone에 Mixture-of-Experts를 적용한 CVPR 2026 논문으로, 수식 유도와 공개 코드 분석을 함께 정리했다."
math: true
---

> CVPR 2026. [[논문 링크](https://arxiv.org/abs/2512.23273)] [[Github](https://github.com/Tencent/YOLO-Master)]  
> 저자: Xu Lin, Jinlong Peng, Zhenye Gan, Jiawen Zhu, Jun Liu (Tencent Youtu Lab, Singapore Management University)  
> 출판일: 2025년 12월 29일 (arXiv)  
> 리뷰 기준: arXiv v2 (2025년 12월 30일), 공식 저장소 main 브랜치 (2026년 12월 17일 커밋)

## 소개

YOLO 계열 detector는 입력 이미지의 복잡도와 관계없이 모든 레이어를 같은 방식으로 통과시킨다. 객체가 하나뿐인 이미지와 수백 개의 객체가 밀집한 이미지에 같은 연산을 사용한다. 단순한 입력에는 연산이 남고 복잡한 입력에는 부족하다는 지적은 오래됐지만, 실시간 detector에서 이 문제를 직접 다룬 연구는 많지 않았다.

YOLO-Master는 LLM에서 널리 쓰이는 Mixture-of-Experts(MoE)를 YOLO에 적용해, 이미지마다 다른 expert 조합이 동작하게 한다. COCO에서 nano 모델이 42.4 mAP, 1.62ms를 기록했다. YOLOv13-N보다 0.8 높고, 논문의 주장으로는 17.8% 빠르다.

이 글에서는 논문의 수식 13개를 모두 전개하고, load balancing loss의 gradient를 직접 유도했다. 공개 코드와 비교 대상 논문(YOLOv12, YOLOv13)도 함께 확인했다. 그 결과 논문만으로는 알 수 없는 내용이 몇 가지 나왔다.

1. Soft Top-K와 Hard Top-K가 만드는 가중치는 수식상 같은 값이다.
2. Load balancing loss는 선택된 expert 사이의 균형만 맞추고, 선택되지 않는 expert를 다시 사용하게 하지는 못한다.
3. K가 고정이기 때문에 입력에 따라 달라질 수 있는 연산량은 모델 전체의 약 6%다.
4. "17.8% 빠르다"의 비교 수치는 서로 다른 논문에서 가져온 값이다.

## 전체 구조

YOLOv12-N을 기반으로, backbone의 각 스테이지 뒤에 ES-MoE(Efficient Sparse MoE) 블록을 하나씩 추가한다. 블록 하나의 동작은 세 단계다.

1. 라우터가 입력 feature map을 보고 expert E개에 점수를 매긴다.
2. 점수 상위 K개의 expert만 계산한다.
3. 계산한 expert의 출력을 점수 비율대로 가중합한다.

논문의 기본값은 E=4, K=2다.

이후 계산에 사용할 예시를 먼저 정한다. 이미지 두 장이 있고, 어떤 ES-MoE 블록의 라우터가 expert 4개에 아래 점수(logit)를 출력했다고 가정한다. 설명을 위해 임의로 정한 값이다.

- 이미지 A (객체가 적은 단순한 장면): 2.0, 1.0, 0.5, −1.0
- 이미지 B (객체가 밀집한 복잡한 장면): −0.5, 0.3, 1.2, 1.0

## Expert 구조 (식 3)

Expert의 구조는 단순하다. Depthwise separable conv 하나가 expert 하나다.

$$
\mathrm{Expert}_i(X) = \mathrm{DWconv}_{k_i,\ C_{in} \to C_{out}}(X)
$$

Expert 사이의 차이는 커널 크기 $$k_i$$뿐이다. 논문에는 3, 5, 7, …이라고만 적혀 있고, 공개 코드에서는 expert가 4개일 때 3, 5, 7, 9를 사용한다. Receptive field가 서로 다른 expert를 두는 설계다.

### 파라미터 수

Expert 하나의 파라미터 수를 직접 계산했다. 채널 수 C=128(공개된 nano 모델의 가운데 두 블록이 이 값이다), 입출력 채널이 같다고 하면 expert 하나의 파라미터는 depthwise $$k^2 C$$와 pointwise $$C^2$$의 합이다. 코드상 bias는 없고, BN은 계산에서 제외했다.

| 커널 | depthwise | pointwise | 합계 |
|---|---|---|---|
| 3×3 | 1,152 | 16,384 | 17,536 |
| 5×5 | 3,200 | 16,384 | 19,584 |
| 7×7 | 6,272 | 16,384 | 22,656 |
| 9×9 | 10,368 | 16,384 | 26,752 |

같은 채널의 일반 3×3 conv는 9 × 128 × 128 = 147,456개다. 7×7 expert도 그 6분의 1보다 작다. 파라미터의 대부분을 pointwise가 차지하기 때문에, 커널을 3에서 9로 키워도 전체는 1.5배 정도만 증가한다.

### 연산량

연산량도 같은 방식으로 계산할 수 있다. Stride가 1이면 출력 위치 하나당 곱셈 수가 파라미터 수와 같으므로, feature map 크기 H×W를 곱하면 된다.

$$
\mathrm{MACs} = HW \sum_{i \in T_K} \big(k_i^2 C + C^2\big)
$$

공개된 nano 설정 파일에서 ES-MoE 블록은 backbone에 네 개 들어간다. 640×640 입력 기준으로 각 블록의 채널 수와 해상도를 구해 블록별로 계산했다. BN과 activation은 제외했고, M은 곱셈 100만 회다.

| 블록 | C | H×W | Expert 4개 전부 | 가장 작은 2개 (3, 5) | 가장 큰 2개 (7, 9) |
|---|---|---|---|---|---|
| 1 | 64 | 160×160 | 688.1M | 265.4M (38.6%) | 422.7M (61.4%) |
| 2 | 128 | 80×80 | 553.8M | 237.6M (42.9%) | 316.2M (57.1%) |
| 3 | 128 | 40×40 | 138.4M | 59.4M (42.9%) | 79.1M (57.1%) |
| 4 | 256 | 20×20 | 121.7M | 55.9M (46.0%) | 65.7M (54.0%) |
| 합계 |  |  | 1,502.0M | 618.3M (41.2%) | 883.7M (58.8%) |

K=2이면 어떤 조합이 선택되든 MoE 블록의 연산량은 expert를 전부 계산할 때의 41~59%가 된다. 연산량이 가장 작은 조합과 가장 큰 조합의 비율은 일반식으로 정리된다.

$$
\frac{(7^2 + 9^2)\,C + 2C^2}{(3^2 + 5^2)\,C + 2C^2} = \frac{130 + 2C}{34 + 2C} = \frac{C + 65}{C + 17}
$$

C=64이면 1.59배, 128이면 1.33배, 256이면 1.18배다. 채널이 넓어질수록 pointwise 항 $$C^2$$의 비중이 커져서, 커널 선택에 따른 차이는 줄어든다. 네 블록을 합치면 1.43배다. 이 값은 뒤의 한계 분석에서 다시 사용한다.

## Routing Network (식 1, 5, 6)

라우터는 feature map $$X \in \mathbb{R}^{C \times H \times W}$$에 global average pooling을 적용해 C차원 벡터 P를 만들고, 1×1 conv 두 개를 통과시킨다.

$$
\Lambda = \mathrm{Conv}^{\,C_{red} \to E}_{1\times1}\Big(\mathrm{SiLU}\big(\mathrm{Conv}^{\,C \to C_{red}}_{1\times1}(P)\big)\Big), \qquad C_{red} = \max(C/8,\ 8)
$$

출력 logit $$\Lambda$$에 softmax를 적용하면 expert별 가중치가 된다.

$$
\Omega'_i = \frac{e^{\Lambda_i}}{\sum_{j=1}^{E} e^{\Lambda_j}}
$$

논문은 같은 가중치를 3.1절에서는 w로, 3.4절에서는 Ω로 표기한다. 식 1과 식 6은 같은 식이다.

이미지 A에 적용하면 $$e^{2.0}=7.389$$, $$e^{1.0}=2.718$$, $$e^{0.5}=1.649$$, $$e^{-1.0}=0.368$$이고 합이 12.124다. 각각을 합으로 나누면 (0.610, 0.224, 0.136, 0.030)이다. 이미지 B는 같은 방식으로 (0.076, 0.169, 0.415, 0.340)이다.

라우터의 비용은 작다. C=128이면 $$C_{red}=16$$이므로 가중치가 128×16 + 16×4 = 2,112개, bias를 포함해도 2,132개다. 3×3 expert 하나의 8분의 1 수준이다. 또한 GAP 이후에 수행되는 연산이라 H×W가 곱해지지 않는다. 같은 채널 폭인 블록 2의 553.8M과 비교하면 2,112는 무시할 수 있는 크기다.

여기서 확인해 둘 점이 있다. GAP를 거친다는 것은 라우터가 이미지 한 장에 대해 블록당 한 번만 결정을 내린다는 뜻이다. 픽셀이나 영역마다 다른 expert를 선택하는 구조가 아니다. 논문 2.3절에는 "단순한 영역은 expert를 적게 사용하고 복잡한 영역은 더 많은 용량을 사용한다"는 문장이 있지만, 수식상 라우팅 단위는 영역이 아니라 이미지다. 토큰마다 라우팅하는 LLM의 MoE와 다른 점이다.

## Top-K Routing (식 7~10)

논문이 핵심 기여로 제시하는 것이 "학습 시에는 Soft Top-K, 추론 시에는 Hard Top-K"를 사용하는 단계별 라우팅이다. 이름만 보면 학습 시에는 여러 expert를 연속적인 가중치로 섞고 추론 시에만 상위 K개로 제한하는 것처럼 읽힌다. 수식을 전개해 실제로 그런지 확인했다.

학습 시(식 7, 8)에는 상위 K개 위치만 1인 마스크 $$M_K$$를 곱하고 다시 정규화한다. 3.1절 본문에는 Soft Top-K가 모든 expert에 연속적인 가중치를 준다고 적혀 있지만, 식 8은 마스크로 상위 K개만 남긴다. 여기서는 식을 기준으로 해석했다.

$$
\Omega^{train}_i = \frac{\Omega'_i \, M_{K,i}}{\sum_{j=1}^{E} \Omega'_j \, M_{K,j} + \epsilon}
$$

추론 시(식 9)에는 상위 K개의 logit만 선택해 그 안에서 softmax를 적용한다. 선택되지 않은 expert의 가중치는 0이다.

$$
\Omega^{infer}_i = \frac{e^{\Lambda_i}}{\sum_{j \in I_K} e^{\Lambda_j}} \qquad (i \in I_K)
$$

식 10은 학습 중에는 식 8을, 추론 중에는 식 9를 사용한다는 조건식이다.

### Soft Top-K와 Hard Top-K의 동치

식 8의 분자와 분모에 있는 $$\Omega'$$는 모두 같은 분모 $$Z = \sum_{j=1}^{E} e^{\Lambda_j}$$를 가진다. 따라서 약분된다.

$$
\Omega^{train}_i = \frac{e^{\Lambda_i}/Z}{\sum_{j \in I_K} e^{\Lambda_j}/Z} = \frac{e^{\Lambda_i}}{\sum_{j \in I_K} e^{\Lambda_j}} = \Omega^{infer}_i
$$

$$\epsilon$$을 제외하면 두 식은 같은 값이다. 예시로 확인하면, 이미지 A에서 상위 두 개는 expert 1과 2다.

- 식 8로 계산하면 0.610 / (0.610 + 0.224) = 0.731, 나머지 하나는 0.269
- 식 9로 계산하면 7.389 / (7.389 + 2.718) = 0.731, 나머지 하나는 0.269

두 결과가 같다. 이미지 B는 expert 3과 4가 선택되고, 어느 식으로 계산해도 (0.550, 0.450)이다.

### Top-K의 gradient

가중치 값이 같다면 Soft Top-K를 두는 이유는 gradient일 것이다. 논문도 gradient 흐름을 유지하기 위해 사용한다고 설명한다. 식 8을 logit으로 미분해 확인했다. 마스크는 순위가 바뀌지 않는 한 상수이므로, 선택된 expert 안에서의 softmax 미분과 같다.

$$
\frac{\partial \Omega^{train}_i}{\partial \Lambda_j} =
\begin{cases}
\Omega^{train}_i \big(\delta_{ij} - \Omega^{train}_j\big) & i, j \in I_K \\
0 & \text{otherwise}
\end{cases}
$$

이미지 A에 적용한 결과는 다음과 같다.

- Expert 1의 가중치를 자신의 logit으로 미분하면 0.731 × (1 − 0.731) = 0.197
- Expert 2의 logit으로 미분하면 −0.731 × 0.269 = −0.197
- Expert 3 또는 4의 logit으로 미분하면 0

마스크 없이 softmax만 사용했다면 세 번째 값은 −0.610 × 0.136 = −0.083이다. 마스크가 있으면 이 값이 0이 된다. 선택되지 않은 expert의 logit은 해당 이미지에서 gradient를 받지 못한다. Soft Top-K가 gradient를 전달하는 범위는 선택된 K개 사이로 한정된다. 이 성질은 뒤의 load balancing loss 분석에서 중요하다.

### 학습과 추론의 실제 차이

Soft와 Hard의 실제 차이는 공개 코드에서 확인할 수 있다. 학습 시에는 expert 4개를 모두 계산한 뒤 가중치를 곱해 더한다. 선택되지 않은 expert에는 0이 곱해진다. 추론 시에는 선택된 expert만 계산한다. 즉 가중치 값이 다른 것이 아니라, 선택되지 않은 expert를 실제로 실행하는지 여부가 다르다. 코드 주석에도 Hard Top-K가 Soft Top-K의 마스킹 후 재정규화와 수치상 동일하다고 적혀 있다.

## Expert 출력의 가중합 (식 2, 4)

선택된 expert의 출력을 가중합하고 정규화한 것이 블록의 출력이다.

$$
Y = \mathrm{Norm}\Big(\sum_{i \in T_K} w_i \cdot \mathrm{Expert}_i(X)\Big)
$$

이미지 A의 경우 3×3 expert와 5×5 expert의 출력이 0.731 대 0.269로 합쳐지고, 이미지 B의 경우 7×7과 9×9가 0.550 대 0.450으로 합쳐진다. 코드에서 Norm은 BatchNorm과 SiLU다. 식 4는 같은 내용을 전체 expert에 대한 합으로 쓴 것으로, 선택되지 않은 expert의 가중치가 0이므로 식 2와 같다.

A와 B의 값은 설명을 위한 예시다. 실제로 어떤 장면에서 어떤 커널이 선택되는지는 논문에 제시되지 않는다. 이 부분은 뒤에서 다시 다룬다.

## Load Balancing Loss (식 11~13)

MoE를 별도의 제약 없이 학습하면 라우터가 학습 초반에 성능이 좋았던 일부 expert에만 높은 가중치를 주게 된다. 나머지 expert는 학습 기회를 얻지 못해 끝까지 사용되지 않는다. 이를 막기 위해 expert를 고르게 사용하도록 유도하는 load balancing loss를 추가한다.

$$
\mathcal{L}_{Total} = \mathcal{L}_{YOLO} + \lambda_{LB} \cdot \mathcal{L}_{LB}, \qquad \mathcal{L}_{YOLO} = \mathcal{L}_{cls} + \mathcal{L}_{loc} + \mathcal{L}_{DFL}
$$

$$
\mathcal{L}_{LB} = \frac{1}{E}\sum_{i=1}^{E}\Big(\mu_i - \frac{1}{E}\Big)^2
$$

$$\mu_i$$는 배치 전체에서 expert i에 할당된 가중치의 비율이다. 논문 식 12에는 공간 위치 (h, w)에 대한 합이 분자와 분모에 포함되어 있다. 그런데 라우터 출력이 E×1×1이므로 가중치는 모든 위치에서 같다. H×W가 약분되고 배치 평균만 남는다.

$$
\mu_i = \frac{1}{B}\sum_{n=1}^{B} \Omega^{train,(n)}_i
$$

### Loss 값의 범위

예시의 이미지 A와 B가 하나의 배치(B=2)라고 하면 다음과 같다.

$$
\mu = \Big(\tfrac{0.731 + 0}{2},\ \tfrac{0.269 + 0}{2},\ \tfrac{0 + 0.550}{2},\ \tfrac{0 + 0.450}{2}\Big) = (0.366,\ 0.134,\ 0.275,\ 0.225)
$$

목표값 0.25와의 차이를 제곱해 평균한다.

$$
\mathcal{L}_{LB} = \tfrac{1}{4}\big(0.116^2 + 0.116^2 + 0.025^2 + 0.025^2\big) \approx 0.0070
$$

다른 경우의 값도 계산했다 (E=4).

| 상황 | $$\mu$$ | $$\mathcal{L}_{LB}$$ |
|---|---|---|
| 균등 | (0.25, 0.25, 0.25, 0.25) | 0 |
| 약한 불균형 | (0.4, 0.3, 0.2, 0.1) | 0.0125 |
| Expert 2개만 사용 | (0.5, 0.5, 0, 0) | 0.0625 |
| Expert 1개만 사용 | (1, 0, 0, 0) | 0.1875 |

상한은 식에서 바로 유도된다. $$\sum_i \mu_i = 1$$이므로 제곱합을 전개하면 교차항이 정리된다.

$$
\sum_{i=1}^{E}\Big(\mu_i - \frac{1}{E}\Big)^2 = \sum_{i=1}^{E}\mu_i^2 - \frac{1}{E} \ \le\ 1 - \frac{1}{E}
\quad\Longrightarrow\quad
\mathcal{L}_{LB} \le \frac{E-1}{E^2}
$$

E=4이면 3/16 = 0.1875다. 불균형이 가장 심한 경우에도 0.2보다 작은 값이다.

### Loss의 gradient

$$\mathcal{L}_{LB}$$를 이미지 n의 logit $$\Lambda^{(n)}_j$$로 미분한다. Chain rule에 따라 $$\partial \mathcal{L}_{LB} / \partial \mu_i = \tfrac{2}{E}(\mu_i - \tfrac{1}{E})$$, $$\partial \mu_i / \partial \Omega^{(n)}_i = \tfrac{1}{B}$$, 그리고 앞에서 구한 softmax 미분을 곱한다.

$$
\frac{\partial \mathcal{L}_{LB}}{\partial \Lambda^{(n)}_j}
= \sum_{i \in I_K} \frac{2}{E}\Big(\mu_i - \frac{1}{E}\Big) \cdot \frac{1}{B} \cdot \Omega^{(n)}_i\big(\delta_{ij} - \Omega^{(n)}_j\big)
$$

$$\sum_{i \in I_K} \Omega^{(n)}_i = 1$$을 이용하면 $$\tfrac{1}{E}$$ 항이 소거되어 다음과 같이 정리된다.

$$
\frac{\partial \mathcal{L}_{LB}}{\partial \Lambda^{(n)}_j}
= \frac{2}{EB}\, \Omega^{(n)}_j \big(\mu_j - \bar{\mu}^{(n)}\big), \qquad
\bar{\mu}^{(n)} = \sum_{i \in I_K} \Omega^{(n)}_i \mu_i \qquad (j \in I_K)
$$

선택되지 않은 expert의 logit에 대해서는 0이다. $$\bar{\mu}$$는 해당 이미지에서 선택된 expert들의 사용률을 가중평균한 값이다. 사용률이 이보다 높은 expert의 logit은 낮추고, 낮은 expert의 logit은 높이는 방향으로 작용한다. K=2인 경우에는 더 간단해진다.

$$
\frac{\partial \mathcal{L}_{LB}}{\partial \Lambda_a} = \frac{2}{EB}\,\Omega_a \Omega_b\,(\mu_a - \mu_b) = -\frac{\partial \mathcal{L}_{LB}}{\partial \Lambda_b}
$$

이미지 A에 적용하면 (2/8) × 0.731 × 0.269 × (0.366 − 0.134) = 0.0114다. Expert 1의 logit에 대해 +0.0114, expert 2의 logit에 대해 −0.0114, expert 3과 4에 대해서는 0이다. Gradient descent를 적용하면 expert 1의 logit은 감소하고 expert 2의 logit은 증가한다. 이미지 B에서는 expert 3과 4 사이에서 ±0.0031이다. 유도한 식은 수치 미분으로 검증했고 같은 값을 얻었다.

이 식에서 두 가지를 알 수 있다.

첫째, $$\mathcal{L}_{LB}$$는 이미 선택된 expert 사이의 균형만 조정한다. 선택되지 않은 expert의 logit에는 영향을 주지 않는다.

둘째, 이 loss만으로는 벗어날 수 없는 지점이 존재한다. 모든 이미지가 expert 1과 2만 선택하는 경우를 생각하면, gradient는 $$\mu_1 - \mu_2$$에 비례하므로 두 expert의 사용률이 0.5로 같아지는 순간 정확히 0이 된다. 이때 $$\mu = (0.5, 0.5, 0, 0)$$이고 loss는 0.0625로 0이 아니다. Expert 3과 4는 전혀 사용되지 않지만 $$\mathcal{L}_{LB}$$는 더 이상 gradient를 만들지 않는다. 수치로 확인한 결과 이 지점에서 logit 네 개의 gradient가 모두 0이었다.

실제 학습에서는 라우터가 모든 이미지에 공유되는 네트워크이고 detection loss도 logit을 변화시키므로, 순위가 바뀌어 사용되지 않던 expert가 다시 선택될 가능성은 있다. 그러나 "load balancing loss가 expert collapse를 방지한다"는 논문의 설명은 수식만 보면 부분적으로만 성립한다. 선택되는 expert 사이의 불균형은 줄이지만, 전혀 선택되지 않는 expert를 다시 사용하게 만드는 항은 없다. Sparse MoE를 제안한 Shazeer et al.(2017)이 logit에 노이즈를 더하는 noisy top-k gating을 사용한 것도 이 문제 때문이다. 이 논문에는 노이즈에 대한 언급이 없고, 공개 코드에서 ES-MoE가 사용하는 라우터에도 노이즈 항이 없다. 저장소의 다른 라우터 구현에는 노이즈 항이 있다.

### 구현에서의 차이 (GShard loss)

현재 공개 코드는 식 13의 MSE 대신 GShard 방식인 $$E \sum_i \mu_i^2$$를 사용한다. 상한 유도에 사용한 전개를 적용하면 두 식의 관계를 얻을 수 있다.

$$
E \sum_{i=1}^{E} \mu_i^2 = E\Big(\sum_{i=1}^{E}\big(\mu_i - \tfrac{1}{E}\big)^2 + \tfrac{1}{E}\Big) = E^2 \cdot \mathcal{L}_{LB} + 1
$$

상수 1을 더하고 $$E^2$$을 곱한 형태이므로 최소점과 gradient가 0이 되는 지점은 같다. 차이는 gradient 크기가 $$E^2$$배라는 점이다. E=4이면 16배다. 논문 ablation의 λ=1.5가 어느 식을 기준으로 한 값인지는 논문만으로 알 수 없다. 논문의 λ 값을 그대로 사용할 경우 이 16배 차이를 고려해야 한다.

## 실험 결과

N 스케일 모델을 다섯 개 데이터셋에서 비교한 결과다 (논문 Table 1). mAP는 mAP50:95다.

| 모델 | COCO | VOC | VisDrone | KITTI | SKU-110K | 지연시간(ms) |
|---|---|---|---|---|---|---|
| YOLOv10-N | 38.5 | 60.6 | 18.7 | 66.0 | 57.4 | 1.84 |
| YOLOv11-N | 39.4 | 61.0 | 18.5 | 67.8 | 57.4 | 1.50 |
| YOLOv12-N | 40.6 | 60.7 | 18.3 | 67.6 | 57.4 | 1.64 |
| YOLOv13-N | 41.6 | 60.7 | 17.5 | 67.7 | 57.5 | 1.97 |
| YOLO-Master-N | 42.4 | 62.1 | 19.6 | 69.2 | 58.2 | 1.62 |

YOLOv13-N과의 차이는 COCO +0.8, VOC +1.4, VisDrone +2.1, KITTI +1.5, SKU-110K +0.7이다. 작은 객체가 많은 드론 영상(VisDrone)에서 차이가 가장 크다. 기반 모델인 YOLOv12-N과 비교하면 COCO에서 +1.8이다.

다른 태스크의 결과는 다음과 같다.

| 태스크 | YOLOv12 | YOLO-Master | 차이 | 출처 |
|---|---|---|---|---|
| ImageNet 분류, N (Top-1) | 71.7 | 76.6 | +4.9 | Table 3 |
| COCO 세그멘테이션, N (mask mAP) | 32.8 | 35.6 | +2.8 | Table 4 |
| COCO detection, S (box mAP) | 48.0 | 49.1 | +1.1 | Table 2 |

## Ablation Study

Ablation 표의 mAP는 60~62 범위다. 수치 범위로 보면 VOC 기준으로 추정되지만, 어느 데이터셋인지 명시한 문장은 본문에서 찾지 못했다.

가장 중요한 결과는 ES-MoE의 삽입 위치다 (Table 5).

| ES-MoE 위치 | Params(M) | mAP |
|---|---|---|
| 없음 | 2.63 | 60.8 |
| Neck에만 | 2.49 | 58.2 |
| Backbone에만 | 2.66 | 62.1 |
| 둘 다 | 2.76 | 54.9 |

Backbone에만 넣으면 +1.3이지만, neck에도 함께 넣으면 ES-MoE가 없는 모델보다 5.9 낮아진다. 저자들은 backbone과 neck의 라우터가 서로 충돌하는 gradient를 만들기 때문이라고 설명하지만, 이 설명을 검증한 실험은 없다. 원인과 별개로, MoE 블록을 많이 넣는다고 성능이 오르지 않는다는 점은 분명하다. 참고로 3.1절의 설명과 Figure 2에는 ES-MoE가 backbone과 neck 양쪽에 들어가는 것으로 나오지만, 이 ablation에 따라 최종 설정은 backbone에만 사용한다. 공개된 nano 설정 파일도 backbone에만 넣는다.

Expert 수는 2개일 때 61.0, 4개일 때 62.3, 8개일 때 62.0이다 (Table 6). 8개로 늘리면 파라미터가 2.76M에서 3.68M으로 33% 증가하고 mAP는 0.3 낮아진다.

K에 대한 결과는 다음과 같다 (Table 7, expert 4개).

| K | 계산하지 않는 expert 비율 | mAP50 | mAP |
|---|---|---|---|
| 1 | 75% | 81.1 | 61.3 |
| 2 | 50% | 81.9 | 61.8 |
| 3 | 25% | 81.6 | 61.8 |
| 4 | 0% | 81.6 | 61.9 |

본문은 K=2가 최적이라고 설명한다. 그러나 mAP만 보면 expert를 모두 사용하는 K=4가 61.9로 0.1 높다. K=2는 mAP50이 가장 높고 expert의 절반을 계산하지 않아도 되는 설정이다. "정확도 손실이 거의 없이 expert의 절반을 생략할 수 있다"가 더 정확한 요약이다.

마지막은 loss 조합이다 (Table 8). DFL을 사용하면서 λ를 0.5 또는 1.0으로 두면 61.9, λ를 1.5로 높이면 61.4로 낮아진다. DFL을 제거하고 λ=1.5로 두면 62.2가 되어 이를 최종 설정으로 선택했다. 저자들은 DFL과 MoE loss의 gradient가 충돌한다는 가설을 제시한다. 다만 최고 설정과 기본 설정의 차이는 0.3이다.

## 한계와 의문점

### 고정된 K와 동적 연산량 배분

초록은 장면 복잡도에 따라 연산 자원을 동적으로 배분한다고 설명한다. 그러나 수식에서 K는 고정이다. 단순한 이미지든 복잡한 이미지든 expert는 항상 K개가 계산된다. 입력에 따라 달라지는 것은 expert의 개수가 아니라 종류다.

연산량이 달라질 수 있는 범위는 앞의 표에서 구할 수 있다. Nano 모델의 MoE 블록 네 개를 합치면 연산량이 가장 작은 조합이 618.3M, 가장 큰 조합이 883.7M이므로 차이는 265.4M, 비율로는 1.43배가 최대다. 모델 전체와 비교하면, 공식 저장소에 기재된 nano 모델의 연산량은 8.7 GFLOPs다. Ultralytics는 곱셈 수에 2를 곱해 FLOPs로 계산하므로 곱셈 기준으로는 약 4,350M이다. 따라서 입력에 따라 달라질 수 있는 연산량은 모델 전체의 약 6%다. 수식 기준으로 보면 연산량 조절보다는 입력에 맞는 커널 조합 선택에 가깝다.

코드에는 논문에 없는 장치가 하나 있다. 현재 공개 코드의 추론 경로에는 임계값(`dynamic_threshold`, 기본값 0.4)이 있어서, 두 번째 expert의 가중치가 0.4보다 작으면 첫 번째 expert만 실행한다. K=2에서 두 번째 expert의 가중치는 두 logit의 차이 Δ만으로 결정되므로, 이 조건을 logit 차이로 바꿔 쓸 수 있다.

$$
\Omega_{2nd} = \frac{1}{1 + e^{\Delta}} \ge 0.4 \iff \Delta \le \ln\frac{0.6}{0.4} = \ln 1.5 \approx 0.405
$$

상위 두 logit의 차이가 0.405 이하일 때만 expert 두 개를 모두 실행한다는 의미다. 예시에 적용하면 이미지 A는 차이가 1.0이므로 expert 하나만 실행되고, 이미지 B는 0.2이므로 두 개 모두 실행된다. 이 경로까지 포함하면 최솟값은 네 블록 모두 3×3 expert 하나만 실행하는 경우의 287.0M이고, 달라질 수 있는 연산량은 모델 전체의 약 14%로 늘어난다. 초록의 설명에 더 가까운 동작이지만 논문에는 이 내용이 없다. 또한 이 경로에서는 학습 시(두 expert를 가중합)와 추론 시(하나만 사용)의 출력이 달라지는데, 그 영향을 측정한 실험도 논문에는 없다.

### 라우팅 결과 분석의 부재

"장면에 따라 다른 expert를 사용한다"는 것이 논문의 핵심 주장이지만, 어떤 장면에서 어떤 expert가 선택되었는지 보여주는 그림이나 통계가 없다. 정성 비교(Figure 4)는 검출 결과만 비교한다. 객체가 밀집한 장면에서 실제로 큰 커널이 선택되는지, 데이터셋과 무관하게 비슷한 조합이 선택되는지는 확인할 수 없다. 앞에서 본 것처럼 $$\mathcal{L}_{LB}$$에는 사용되지 않는 expert를 다시 선택되게 하는 항이 없으므로, expert별 사용률 통계가 더욱 필요하다.

### 속도 비교 수치의 출처

"YOLOv13-N보다 17.8% 빠르다"는 (1.97 − 1.62) / 1.97로 계산 자체는 맞다. 표의 수치 출처를 확인했다. YOLOv10-N부터 YOLOv12-N까지 세 행은 COCO mAP, mAP50, 지연시간이 YOLOv12 논문의 표와 같고, YOLOv13-N 행은 YOLOv13 논문의 표와 같다.

문제는 YOLOv13 논문의 같은 표에 있는 YOLOv12-N이 40.1 mAP, 1.83ms라는 점이다. YOLOv12 논문에서는 40.6 mAP, 1.64ms였다. 두 논문의 측정 환경이나 모델 버전이 달랐다는 의미다. YOLOv13 논문 안에서만 비교하면 v13-N은 v12-N보다 7.7% 느리다. YOLO-Master 논문은 측정 장비를 명시하지 않고 "YOLOv12와 같은 설정(FP16, 배치 1)"이라고만 적었다. 비교 모델들을 같은 장비에서 다시 측정했는지는 논문만으로 알 수 없다. 17.8%는 직접 측정하기 전까지 참고 수치로 보는 것이 적절하다.

### FLOPs 비교

Table 1에는 N 스케일의 파라미터 수와 FLOPs가 없다. 공식 저장소의 모델 표에 따르면 공개된 ES-MoE-N 모델은 2.68M, 8.7 GFLOPs다. YOLOv12-N은 2.6M, 6.5 GFLOPs이고 YOLOv13-N은 2.5M, 6.4 GFLOPs다(각 논문 기준). 파라미터는 비슷하지만 FLOPs는 34~36% 많다.

S 스케일은 논문 Table 2에 직접 나온다. YOLO-Master-S가 28.6 GFLOPs, YOLOv13-S가 20.8 GFLOPs로 37.5% 많다. mAP 1.1 향상에 연산량이 3분의 1 이상 추가로 사용되었다.

분류 결과도 같은 이유로 해석에 주의가 필요하다. Nano 규모에서 Top-1 4.9%p는 큰 차이지만, Table 3에는 파라미터 수와 FLOPs가 없다. 같은 연산량에서 얻은 차이인지 표만으로는 판단할 수 없다.

### 표 사이의 수치 차이

Ablation 표마다 기본 설정에 해당하는 행의 수치가 조금씩 다르다. Backbone에만 넣은 설정이 62.1(Table 5), expert 4개가 62.3(Table 6), K=2가 61.8(Table 7), 최종 loss 설정이 62.2(Table 8)다. 파라미터 수도 Table 5에서는 2.66M, Table 6에서는 2.76M이다. 표마다 실험 조건이 달랐을 수 있지만 그에 대한 설명은 없고, 반복 실험이나 표준편차도 없다.

이 점이 중요한 이유는, 유사한 설정의 수치가 0.5 범위에서 변하는데 DFL 제거(+0.3)나 K 선택(0.1 차이) 같은 결론이 그 범위 안에 있기 때문이다. Ablation은 경향을 참고하는 용도로 보고, 소수점 첫째 자리의 차이에는 큰 의미를 두기 어렵다.

### 제목과 본문의 차이

제목은 "MoE-Accelerated with Specialized Transformers"인데, 본문에서 expert로 사용하는 것은 모두 depthwise separable conv다. arXiv v2 본문에는 transformer 기반 expert에 대한 설명이 없다. 저장소에는 2026년 6월에 Mixture-of-Transformers 모듈이 추가되었다. 논문 공개 후 약 반년 뒤다.

## 실무 적용 시 고려사항

먼저 배포다. 이미지마다 다른 분기를 실행하는 모델이 TensorRT에서 어떻게 동작하는지는 논문에 없어서 코드를 확인했다. 공개 코드 기준으로, 선택된 expert만 계산하는 경로는 PyTorch eager 추론에서만 동작한다. ONNX로 export하거나 TorchScript로 trace하면 expert 4개를 모두 계산하는 dense 경로를 사용한다. 코드에 그렇게 명시되어 있다. 앞의 표 기준으로 41~59%가 아니라 100%, 즉 1,502.0M을 모두 계산한다는 의미다. 라우터와 expert를 따로 export하고 호스트에서 분기하는 별도의 export 방법이 있다고 적혀 있지만 사용해 보지는 않았다. TensorRT로 배포할 경우 sparse 실행에 따른 속도 향상은 기대하기 어려우므로, dense 그래프 기준으로 지연시간을 직접 측정해야 한다. 논문의 1.62ms가 어느 경로로 측정한 값인지도 논문에는 나오지 않는다.

양자화도 검토가 필요하다. 논문의 지연시간은 FP16 기준이고 INT8 결과는 없다. 라우터가 logit 순위로 expert를 선택하는 구조이므로, 순위 차이가 작은 입력에서는 양자화 오차로 선택이 바뀔 가능성이 있다. 임계값 경로를 사용한다면 logit 차이가 0.405 근처인 입력도 같은 문제가 있다. 이는 추측이며 실험으로 확인해야 한다. 라우터 부분만 FP16으로 유지하는 mixed precision을 먼저 시도해 볼 만하다.

라이선스는 AGPL-3.0이다. Ultralytics 기반이기 때문이다. 제품에 적용하기 전에 확인이 필요하다.

학습 설정은 600 epoch, 배치 256, 입력 640×640, SGD와 cosine 스케줄이다. Nano 모델이라도 학습 비용이 작지 않다.

설정을 그대로 사용한다면 backbone에만, expert 4개, K=2다. Neck에는 넣지 않는다. 학습 중에는 expert별 사용률을 기록해 확인하는 것이 좋다. 네 개 중 두 개만 사용되고 있다면 앞에서 분석한 gradient가 0인 지점에 해당한다.

## 결론

YOLO-Master는 YOLO에 MoE를 적용할 수 있다는 것과, backbone에만 적용해야 한다는 것을 실험으로 보여준 논문이다. 구조가 단순해서 다른 YOLO 계열 모델에도 적용하기 쉽다.

다만 "입력에 따라 연산량이 달라진다"와 "17.8% 빠르다"는 논문의 수치만으로는 확인되지 않는다. Load balancing loss도 gradient를 유도해 보면 논문의 설명보다 역할이 제한적이다. 구조는 참고할 만하지만, 속도와 연산량은 실제 사용할 데이터와 장비에서 직접 측정해 확인해야 한다.
