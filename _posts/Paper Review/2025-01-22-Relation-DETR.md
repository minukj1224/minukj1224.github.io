---
layout: post
title: "[논문리뷰] Relation DETR: Exploring Explicit Position Relation Prior for Object Detection"
date: 2025-01-22 22:49:00 +0900
categories:
  - 논문리뷰
tags:
  - Object Detection
  - DETR
  - Transformer
  - ECCV 2024
excerpt: "Relation DETR 논문 리뷰. 상자 사이의 위치 관계를 decoder self-attention의 bias로 더해 DETR의 수렴을 앞당긴 ECCV 2024 논문으로, 수식 유도와 공개 가중치 분석을 함께 정리했다."
math: true
---

> ECCV 2024 (Oral). [[논문 링크](https://arxiv.org/abs/2407.11699)] [[Github](https://github.com/xiuqhou/Relation-DETR)]  
> 저자: Xiuquan Hou, Meiqin Liu, Senlin Zhang, Ping Wei, Badong Chen, Xuguang Lan (Xi'an Jiaotong University, Zhejiang University)  
> 출판일: 2024년 7월 16일 (arXiv)  
> 리뷰 기준: arXiv v1 (2024년 7월 16일), 공식 저장소 2024년 11월 24일 커밋

## 소개

DETR 계열 검출기는 NMS를 쓰지 않는다. Decoder의 self-attention이 query끼리 비교해 물체마다 예측 하나만 높은 점수를 갖게 만들어야 한다. 그런데 self-attention은 두 query의 상자가 얼마나 겹치는지를 직접 입력받지 않는다. 겹치는 상자끼리 비교해야 한다는 규칙까지 학습 데이터에서 배워야 하고, 논문은 이것을 DETR의 수렴이 느린 원인 가운데 하나로 본다.

Relation DETR은 decoder layer가 예측한 상자로 모든 query 쌍의 상대 위치를 계산하고, 이것을 다음 layer의 attention logit에 bias로 더한다. 추가되는 파라미터는 520개다. 학습할 때는 이 bias를 쓰지 않는 query를 1,500개 더 두고 one-to-many 매칭으로 학습해 positive를 늘린다. 논문은 이 구조를 contrast relation pipeline이라고 부른다.

COCO val2017에서 ResNet-50으로 12 epoch 학습한 결과는 51.7 AP다. 저자가 같은 조건에서 다시 학습한 DINO는 49.9 AP다 (Table 1).

식 1~12를 풀고, 공식 코드를 읽고, 공개된 checkpoint의 relation 가중치를 분석했다. 확인한 내용은 다음과 같다.

1. Relation이 직접 높이는 AP는 0.3~0.4%p다. DINO와의 차이 1.8%p에서 나머지는 VariFocal loss와 contrast pipeline에서 나온다.
2. 위치 상관 지표 MC는 무관한 상자를 모아도 0.62가 나온다. COCO의 실제 값은 0.65이므로 이 지표만으로 물체 사이의 위치 관계를 입증하기는 어렵다.
3. Relation bias를 끄면 중복 검출이 이미지당 1.1개에서 5.4개로 늘어난다. 공개 가중치로 COCO 이미지 160장을 추론한 결과다.
4. Bias가 가장 큰 head는 주로 query 자신을 본다. 중복을 없애는 역할은 bias가 그 3분의 1인 다른 head가 맡는다.
5. Relation encoder는 1차원 함수 32개의 합과 같다. sin과 cos를 작은 table로 바꿔도 검출 결과가 거의 같다.
6. DDQ-DETR과의 차이는 표에 적힌 1.0%p보다 작다. 비교에 쓴 50.7은 DDQ 논문의 최종 모델이 아니라 중간 단계의 값이다.

## 전체 구조

ResNet-50, 4-scale 설정의 추론 순서는 다음과 같다.

1. Backbone의 C3~C5와 여기에 stride 2 convolution을 한 번 더 적용한 feature까지 4개 scale을 만들고, deformable attention을 쓰는 encoder 6층을 통과시킨다.
2. Encoder 출력의 모든 위치에서 class와 상자를 예측하고, 점수가 높은 900개의 상자를 decoder의 초기 상자로 쓴다.
3. Decoder는 6층이다. 각 층은 self-attention, 이미지 feature에 대한 cross-attention, FFN으로 이루어지고, 층마다 상자를 갱신한다.
4. 1층의 self-attention에는 relation이 없다. 초기 상자와 1층이 예측한 상자로 relation을 계산해 2층에 더하고, 이후에도 직전 두 단계의 상자를 쓴다. 따라서 relation은 2~6층에 다섯 번 들어간다.
5. 마지막 층의 예측에서 점수가 높은 300개를 출력한다. NMS는 없다.

학습할 때는 decoder에 세 종류의 query가 들어간다.

| Query | 개수 | Relation bias | 정답 할당 |
|---|---|---|---|
| Matching | 900 | 사용 | 정답 하나에 query 하나 |
| Denoising | 최대 약 200 | 사용 | 노이즈를 더하기 전의 정답 |
| Hybrid | 1,500 | 사용하지 않음 | 정답 하나에 query 6개 |

Denoising query에도 relation이 더해진다는 점은 논문에 없고 코드에서 확인했다. Matching query와 denoising query를 이어 붙인 뒤 전체 쌍의 relation을 계산하고, 서로 보면 안 되는 쌍은 $$-\infty$$로 막는다.

## Macroscopic Correlation (식 1)

논문은 방법을 제안하기 전에 물체의 위치 사이에 관계가 있는지를 지표로 확인한다. 이미지에 있는 상자 N개의 좌표 $$b = [x, y, w, h]$$를 4차원 벡터로 보고, 모든 쌍의 Pearson 상관계수의 절댓값을 평균한다.

$$
\mathrm{MC} = \frac{\sum_i \sum_{j \ne i} \left\lvert \mathrm{Pearson}(b_i, b_j) \right\rvert}{N(N-1)}
$$

논문은 9개 데이터셋에서 MC가 1에 가까운 쪽에 모여 있으므로 위치 관계가 통계적으로 의미 있다고 해석한다 (Figure 1). 이 해석이 맞으려면 관계가 없을 때 MC가 얼마인지를 알아야 하는데, 논문에는 그 값이 없다.

### 관계가 없을 때의 MC

원소가 n개인 두 벡터를 독립인 정규분포에서 뽑으면 표본 상관계수 r의 확률밀도는 다음과 같다.

$$
f(r) \propto (1 - r^2)^{\frac{n-4}{2}}, \qquad -1 \le r \le 1
$$

상자는 원소가 4개이므로 지수가 0이 되고, r은 -1과 1 사이에서 균등분포를 따른다. 절댓값의 평균은 0.5다.

$$
n = 4: \quad f(r) = \frac{1}{2}, \qquad \mathbb{E}\lvert r \rvert = \int_{-1}^{1} \frac{\lvert r \rvert}{2}\, dr = \frac{1}{2}
$$

관계가 전혀 없는 벡터에서도 0이 아니라 0.5가 기준이다. 상자 좌표에서는 기준이 더 올라간다. x, y는 이미지 크기까지 커지고 w, h는 그보다 작아서, 대부분의 상자가 앞의 두 원소는 크고 뒤의 두 원소는 작은 같은 모양을 갖기 때문이다. x, y를 0~600에서, w, h를 0~200에서 독립으로 뽑으면 평균이 0.60이고, w, h의 범위를 0~60으로 줄이면 0.71이다. 물체가 작은 데이터셋에서는 위치 관계와 상관없이 MC가 높게 나온다.

### COCO에서 계산한 값

COCO val2017에서 상자가 2개 이상인 이미지 4,359장으로 계산했다. 비교를 위해 전체 상자를 섞은 뒤 이미지마다 같은 개수씩 다시 나누었다. 이렇게 만든 묶음에는 서로 다른 이미지의 상자가 들어 있다.

| 이미지당 상자 수 | 실제 이미지 | 상자를 섞은 경우 |
|---|---|---|
| 2 | 0.615 | 0.630 |
| 3~5 | 0.613 | 0.623 |
| 6~10 | 0.660 | 0.622 |
| 11~20 | 0.708 | 0.623 |
| 21 이상 | 0.723 | 0.625 |
| 전체 | 0.651 | 0.624 |

실제 이미지와 섞은 묶음의 차이는 0.027이다. MC 값 하나로 둘을 구분할 때의 AUROC는 0.55다. 상자가 6개 이상이면 차이가 나타나지만, 5개 이하에서는 섞은 쪽이 오히려 높다. MC가 0.6을 넘는다는 사실만으로는 위치 관계가 있다고 할 수 없고, 데이터셋끼리 MC를 비교할 때는 섞은 값과의 차이를 봐야 한다.

## Position Relation Encoder (식 2~5)

### 상대 위치의 표현 (식 2)

상자 $$b_i$$와 $$b_j$$의 상대 위치는 4차원 벡터로 나타낸다. x, y는 중심 좌표이고 i는 query, j는 key 쪽이다.

$$
e(b_i, b_j) = \left[ \log\!\left(\frac{\lvert x_i - x_j \rvert}{w_i} + 1\right),\ \log\!\left(\frac{\lvert y_i - y_j \rvert}{h_i} + 1\right),\ \log\frac{w_i}{w_j},\ \log\frac{h_i}{h_j} \right]
$$

네 원소를 $$e_1, \dots, e_4$$로 적는다. 모든 원소가 같은 축의 길이 비율이므로 이미지를 이동하거나 확대해도 값이 같다. 가로와 세로의 배율이 달라도 변하지 않는다. 따라서 이미지 크기로 정규화한 좌표를 쓰든 pixel 좌표를 쓰든 결과가 같고, 무작위 상자 1,000쌍에 축마다 다른 배율과 이동을 적용해 확인했다.

식 2는 Relation Networks(CVPR 2018)의 geometry feature를 고친 것이다. 원래 식은 1을 더하지 않은 $$\log(\lvert x_i - x_j \rvert / w_i)$$라서 중심이 같으면 음의 무한대가 된다. 1을 더하면 같은 상자에서 $$e = 0$$이 된다.

e는 비대칭이다. 거리를 query 상자의 크기로 나누기 때문이다. 한 변이 100인 상자와 20인 상자의 중심이 x축으로 50만큼 떨어져 있으면, 큰 상자에서 본 $$e_1$$은 $$\log 1.5 = 0.41$$이고 작은 상자에서 본 $$e_1$$은 $$\log 3.5 = 1.25$$다.

### IoU와의 관계

IoU도 두 상자의 상대적인 위치와 크기로만 정해지므로 e의 함수로 쓸 수 있다. 크기가 같은 두 상자에서는 식이 간단하다. 한 축의 이동 거리와 길이의 비가 $$e^{e_1} - 1$$이므로 겹치는 비율은 $$2 - e^{e_1}$$이다.

$$
I = (2 - e^{e_1})(2 - e^{e_2}), \qquad \mathrm{IoU} = \frac{I}{2 - I}
$$

x축으로만 이동하면 $$\mathrm{IoU} = 2e^{-e_1} - 1$$이 된다. 무작위 상자 2,000쌍에서 두 식 모두 직접 계산한 IoU와 일치했다.

| IoU | 0.9 | 0.7 | 0.5 | 0.3 | 0 |
|---|---|---|---|---|---|
| $$e_1$$ | 0.051 | 0.163 | 0.288 | 0.431 | 0.693 |

상자가 조금이라도 겹치는 구간은 $$e_1$$이 0에서 0.693까지다. 중복 검출을 다루려면 encoder가 이 좁은 구간을 구분해야 한다.

### Sinusoidal Encoding (식 3, 4)

e의 원소마다 주파수가 다른 sin과 cos를 8쌍씩 계산해 16차원으로 만든다. 네 원소를 합치면 64차원이다. T = 10000, $$d_{re}$$ = 16, s = 100이다.

$$
\mathrm{Embed}(e, 2k) = \sin\!\left(\frac{s\,e}{T^{2k/d_{re}}}\right), \qquad \mathrm{Embed}(e, 2k+1) = \cos\!\left(\frac{s\,e}{T^{2k/d_{re}}}\right)
$$

k번째 주파수의 파장을 e의 단위로 구하면 다음과 같다.

$$
\lambda_k = \frac{2\pi}{s}\, T^{k/8}, \qquad k = 0, \dots, 7
$$

| k | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|---|
| 파장 | 0.063 | 0.20 | 0.63 | 1.99 | 6.28 | 19.9 | 62.8 | 199 |
| 진폭 제곱의 비중 (R50, 12 epoch) | 0.00 | 0.00 | 0.02 | 0.17 | 0.30 | 0.19 | 0.15 | 0.15 |

배율 s가 없으면 가장 짧은 파장이 6.28이어서 0~0.693 구간을 거의 구분하지 못한다. s = 100은 이 구간에 짧은 파장을 배치하는 역할을 한다. 다만 학습된 가중치에서 파장 0.063과 0.20의 비중은 매우 작다. 공개된 checkpoint 8개에서 모두 두 파장의 진폭 제곱을 합해도 전체의 1%가 되지 않는다. s를 10 정도로 줄여도 표현력은 거의 같을 것으로 추정한다.

### 선형 변환과 ReLU (식 5)

64차원 벡터를 선형 변환해 head마다 값 하나를 얻는다. M = 8이므로 파라미터는 64×8 + 8 = 520개이고, 다섯 층이 같은 가중치를 공유한다.

$$
\mathrm{Rel}(b, b) = \max\left(\epsilon,\ W\,\mathrm{Embed}(b, b) + B\right)
$$

W를 원소별로 나누어 쓰면 구조가 드러난다. Head m의 값은 네 원소에 각각 적용하는 1차원 함수의 합이다.

$$
\mathrm{Rel}_m(e) = \max\!\left(\epsilon,\ B_m + \sum_{c=1}^{4} f_{m,c}(e_c)\right), \qquad f_{m,c}(t) = \sum_{k=0}^{7} \left[ \alpha_{mck} \sin\frac{st}{T^{k/8}} + \beta_{mck} \cos\frac{st}{T^{k/8}} \right]
$$

함수는 8개 head × 4개 원소로 32개뿐이다. 두 원소를 함께 보는 항은 없다. 그래도 겹침을 표현하기에는 알맞은 형태다. 이 값은 softmax의 지수에 들어가므로 attention 가중치에서는 네 함수의 곱이 되고, 겹치는 넓이도 x축과 y축에서 겹치는 길이의 곱이기 때문이다.

논문은 $$\epsilon$$을 두는 이유를 지수를 취한 뒤 gradient가 사라지는 것을 막기 위해서라고 설명한다. 공식 코드의 $$\epsilon$$은 0, 즉 ReLU다. Relation Networks에서는 이 값이 $$\omega_G \exp(\omega_A)$$처럼 곱해지므로 0이면 attention이 사라진다. Relation DETR에서는 logit에 더해지고 $$\exp(0) = 1$$이므로 0이어도 attention이 사라지지 않는다. Gradient가 사라지는 곳은 오히려 ReLU다. 선형 변환의 결과가 모든 쌍에서 음수가 된 head는 gradient가 0이 되어 더 학습되지 않는다.

### 학습된 bias

공개된 ResNet-50 12 epoch checkpoint의 가중치에 크기가 같은 두 상자를 대입했다. Head 번호는 코드처럼 0부터 센다.

| 상대 위치 | IoU | head 1 | head 2 | head 3 | head 4 | head 7 |
|---|---|---|---|---|---|---|
| 같은 상자 | 1 | 17.9 | 6.1 | 4.1 | 4.9 | 1.4 |
| x축으로 0.1w | 0.82 | 16.9 | 5.9 | 4.4 | 5.0 | 1.2 |
| x축으로 w/3 | 0.50 | 13.8 | 4.3 | 5.1 | 4.8 | 1.1 |
| x축으로 w | 0 | 10.8 | 1.9 | 3.8 | 3.5 | 1.7 |
| x축 2w, y축 2h | 0 | 0 | 0 | 0 | 0 | 0.7 |

Head 0, 5, 6은 표의 모든 경우에 0이다. Head 1~4는 겹치는 상자에서 크고, 두 축 모두 상자 크기의 두 배만큼 떨어지면 0이 된다. Head 7은 값이 작고 위치에 따른 변화도 작다. 모양은 head마다 다르다. Head 1은 같은 위치에서 가장 크고 빠르게 줄어든다. IoU가 0.5인 상자보다 4.2가 크므로 attention 가중치로는 65배다. Head 3은 IoU 0.5 부근에서 가장 크고, head 4는 겹치는 구간에서 거의 일정하다.

같은 방법으로 공개된 checkpoint 8개를 비교했다. 상한은 e가 가질 수 있는 모든 값에서 ReLU에 들어가는 값의 최댓값이다. 상한이 1보다 작은 head는 사실상 쓰이지 않는다.

| Checkpoint | 가장 큰 head의 값 (같은 상자) | 상한이 1 미만인 head 수 |
|---|---|---|
| ResNet-50, 12 epoch | 17.9 | 2 |
| ResNet-50, 24 epoch | 10.8 | 1 |
| Swin-L, 12 epoch | 26.9 | 3 |
| Swin-L, 24 epoch | 32.0 | 3 |
| DINO + relation | 18.8 | 1 |
| DAB-Deformable-DETR + relation | 22.6 | 0 |
| DN-Deformable-DETR + relation | 14.6 | 0 |
| ResNet-50, SA-Det-100k | 22.3 | 3 |

8개 가운데 7개에서 head 하나의 bias가 다른 head의 두 배를 넘는다. 상한이 1 미만인 head의 가중치는 표준편차가 0.06~0.08로 PyTorch 초기값의 0.072와 비슷하다. 학습 초기에 모든 쌍에서 음수가 되어 gradient가 끊긴 것으로 추정한다. 직접 학습한다면 ReLU를 softplus로 바꾸거나 B를 양수로 초기화해 볼 만하다.

### 연산량과 메모리

파라미터는 520개지만 메모리는 query 수의 제곱에 비례한다. N = 900이면 쌍이 81만 개이고, 64차원 embedding은 FP32로 이미지 한 장, 층 하나에 207 MB다.

$$
900^2 \times 64 \times 4\ \mathrm{byte} = 207\ \mathrm{MB}, \qquad 900^2 \times 64 \times 8 = 0.41\ \mathrm{GMACs}
$$

다섯 층의 연산량을 합하면 2.1 GMACs다. 학습할 때는 embedding을 gradient 없이 계산하지만, W의 gradient를 구하려면 embedding 자체를 저장해야 한다. Denoising query까지 1,100개면 층마다 310 MB, 다섯 층에서 이미지 한 장에 1.5 GB다. Mixed precision을 쓰면 절반이 된다. 논문에는 메모리와 추론 시간이 나오지 않는다.

## Progressive Attention Refinement (식 6~8)

Relation은 decoder의 self-attention에 더해진다. $$l$$번째 층의 query를 $$Q^l$$, encoder 출력을 Z라고 하면 한 층의 계산은 다음과 같다.

$$
\mathrm{Attn}_{\mathrm{self}}(Q^l) = \mathrm{Softmax}\!\left( \mathrm{Rel}(b^{l-1}, b^l) + \frac{\mathrm{Que}(Q^l)\,\mathrm{Key}(Q^l)^\top}{\sqrt{d_{model}}} \right) \mathrm{Val}(Q^l)
$$

$$
Q^{l+1} = \mathrm{FFN}\!\left(Q^l + \mathrm{Attn}_{\mathrm{cross}}\left(\mathrm{Attn}_{\mathrm{self}}(Q^l), \mathrm{Key}(Z), \mathrm{Val}(Z)\right)\right)
$$

$$
b^{l+1} = \mathrm{MLP}(Q^{l+1}), \qquad c^{l+1} = \mathrm{Linear}(Q^{l+1})
$$

기존 decoder와 다른 부분은 Rel 항 하나다. 층마다 상자가 갱신되므로 bias도 다시 계산한다. 식 6의 분모는 $$\sqrt{d_{model}}$$로 적혀 있지만 구현은 PyTorch의 multi-head attention이므로 head 차원의 제곱근 $$\sqrt{32}$$로 나눈다.

### 두 단계의 상자를 쓰는 의미

Rel의 행은 직전 상자 $$b^{l-1}$$, 열은 현재 상자 $$b^l$$이다. 그래서 대각 원소는 정확히 0인 e가 아니라, query 하나의 상자가 한 층에서 얼마나 움직였는지를 나타낸다. COCO 이미지 160장에서 점수가 높은 50개 query의 직전 상자와 현재 상자의 IoU 중앙값을 쟀다.

| Relation이 들어가는 층 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|
| 직전 상자와 현재 상자의 IoU | 0.904 | 0.945 | 0.969 | 0.987 | 0.995 |

2층에서도 0.9 정도이고 뒤로 갈수록 1에 가까워진다. 수렴한 모델에서는 현재 상자만 써서 계산한 relation과 거의 같다는 뜻이다. 논문에는 두 방식을 비교한 결과가 없다.

### Bias의 크기와 attention 비율

더한 bias가 attention을 얼마나 바꾸는지는 softmax에서 바로 구할 수 있다. 어떤 집합에 원래 $$\rho$$만큼의 attention이 가고 있을 때 그 집합의 logit에만 $$\Delta$$를 더하면 비율은 다음과 같이 바뀐다.

$$
\rho' = \frac{\rho\, e^{\Delta}}{\rho\, e^{\Delta} + 1 - \rho}
$$

점수가 높은 query 주변에는 IoU 0.5 이상으로 겹치는 다른 query가 평균 13개 있었다. 자신까지 14개이고 900개의 1.6%다. 학습 초기처럼 query-key logit이 모두 비슷하면 이 14개가 받는 attention도 1.6%다.

| $$\Delta$$ | 0 | 2 | 4 | 6 | 8 |
|---|---|---|---|---|---|
| 겹치는 query가 받는 비율 | 1.6% | 10.5% | 46% | 86% | 98% |

파라미터 520개만으로 겹치는 query에 attention을 모을 수 있다. 기존 decoder는 같은 일을 하려면 query embedding에 상자 위치를 담고, 가까운 위치끼리 내적이 커지도록 $$256 \times 256$$ 크기의 투영 행렬을 학습해야 한다. 학습 초반에 수렴이 빠른 이유를 이것으로 설명할 수 있다고 추정한다.

## Contrast Relation Pipeline (식 9~12)

### 구조

One-to-one 매칭은 중복이 없는 예측을 만들지만 positive가 적다. COCO에는 이미지당 물체가 평균 7.3개 있으므로 matching query 900개 가운데 positive는 0.8%다. Contrast pipeline은 학습할 때 query를 한 묶음 더 두고 one-to-many로 매칭한다.

$$
\mathrm{Attn}_{\mathrm{self}}(Q_m^l) = \mathrm{Softmax}\!\left( \mathrm{Rel}(b^{l-1}, b^l) + \frac{\mathrm{Que}(Q_m)\,\mathrm{Key}(Q_m)^\top}{\sqrt{d_{model}}} \right) \mathrm{Val}(Q_m)
$$

$$
\mathrm{Attn}_{\mathrm{self}}(Q_h^l) = \mathrm{Softmax}\!\left( \frac{\mathrm{Que}(Q_h)\,\mathrm{Key}(Q_h)^\top}{\sqrt{d_{model}}} \right) \mathrm{Val}(Q_h)
$$

Matching query $$Q_m$$은 900개, hybrid query $$Q_h$$는 1,500개다. 두 묶음은 같은 decoder를 따로 통과하고 relation은 $$Q_m$$에만 더한다. Hybrid 쪽은 정답 g를 K = 6번 복제한 $$\tilde{g}$$와 Hungarian 매칭을 하므로 물체 하나에 query 6개가 배정된다.

$$
\mathcal{L}_m = \sum_{l=1}^{L} \mathcal{L}_{\mathrm{Hungarian}}(p_m^l, g), \qquad \mathcal{L}_h = \sum_{l=1}^{L} \mathcal{L}_{\mathrm{Hungarian}}(p_h^l, \tilde{g})
$$

이미지당 positive가 층마다 7.3개에서 44개를 더해 51개가 된다. H-DETR의 hybrid matching과 query 수, K가 모두 같고, 다른 점은 한쪽에만 relation을 넣는다는 것이다. 한 물체에 상자를 여러 개 예측해야 하는 묶음에는 중복을 억제하는 bias가 필요 없다는 판단이다. 이름에 contrast가 들어가지만 contrastive loss는 쓰지 않는다. Hybrid 쪽에도 relation을 넣은 경우와 비교한 결과는 논문에 없다.

### 학습 비용

Hybrid query는 추론할 때 쓰지 않으므로 추론 속도에는 영향이 없다. 학습 비용은 늘어난다. Denoising query를 200개로 잡으면 decoder가 처리하는 query는 1,100개에서 2,600개로 2.4배가 되고, self-attention의 쌍은 2.9배가 된다.

$$
\frac{1100^2 + 1500^2}{1100^2} = \frac{1.21\,\mathrm{M} + 2.25\,\mathrm{M}}{1.21\,\mathrm{M}} = 2.9
$$

## 분류 Loss

논문은 VariFocal loss를 썼다고만 적고 식은 싣지 않았다. 공식 코드의 계산을 식으로 옮기면 다음과 같다. p는 sigmoid 출력, q는 매칭된 예측 상자와 정답 상자의 IoU이고 gradient를 끊는다.

$$
\mathcal{L}_{\mathrm{cls}} =
\begin{cases}
-q\left[ q \log p + (1 - q)\log(1 - p) \right] & \text{positive} \\
-(1 - \alpha)\, \hat{p}^{\gamma} \log(1 - p) & \text{negative}
\end{cases}
$$

$$\hat{p}$$는 gradient를 끊은 p이고 $$\alpha = 0.25$$, $$\gamma = 2$$다. Logit z로 미분하면 식이 간단해진다.

$$
\frac{\partial \mathcal{L}_{\mathrm{cls}}}{\partial z} =
\begin{cases}
q\,(p - q) & \text{positive} \\
0.75\, p^3 & \text{negative}
\end{cases}
$$

Positive의 gradient는 p = q에서 0이 된다. DINO가 쓰는 focal loss에서는 positive의 목표가 항상 1이지만, 여기서는 상자의 IoU가 목표다. 점수가 IoU를 따라가므로 같은 물체의 여러 후보 가운데 상자가 정확한 것이 위로 오고, 높은 IoU 기준의 AP가 오른다. 이 loss는 relation과 무관한 기존 방법이고, 아래 ablation에서 보듯이 성능 향상의 상당 부분을 차지한다.

## 실험 결과

### COCO (Table 1, 2)

학습 설정은 AdamW, learning rate $$10^{-4}$$, weight decay $$10^{-4}$$, batch 10이다. ∗는 저자가 다시 학습한 값이다.

| 모델 | Backbone | Epoch | AP | AP50 | AP75 | APS | APM | APL |
|---|---|---|---|---|---|---|---|---|
| DINO∗ | ResNet-50 | 12 | 49.9 | 67.4 | 54.5 | 33.9 | 53.5 | 63.8 |
| Rank-DETR | ResNet-50 | 12 | 50.4 | 67.9 | 55.2 | 33.6 | 53.8 | 64.2 |
| DDQ-DETR | ResNet-50 | 12 | 50.7 | 68.1 | 55.7 | | | |
| Relation-DETR | ResNet-50 | 12 | 51.7 | 69.1 | 56.3 | 36.1 | 55.6 | 66.1 |
| DINO | ResNet-50 | 24 | 50.4 | 68.3 | 54.8 | 33.3 | 53.7 | 64.8 |
| DDQ-DETR | ResNet-50 | 24 | 52.0 | 69.5 | 57.2 | 35.2 | 54.9 | 65.9 |
| Relation-DETR | ResNet-50 | 24 | 52.1 | 69.7 | 56.6 | 36.1 | 56.0 | 66.5 |
| DINO | Swin-L | 12 | 56.8 | 75.4 | 62.3 | 41.1 | 60.6 | 73.5 |
| Rank-DINO | Swin-L | 12 | 57.6 | 76.0 | 63.4 | 41.6 | 61.4 | 73.8 |
| Relation-DETR | Swin-L | 12 | 57.8 | 76.1 | 62.9 | 41.2 | 62.1 | 74.4 |

ResNet-50 12 epoch에서는 모든 지표가 표에서 가장 높다. 학습을 24 epoch으로 늘리면 Relation-DETR은 0.4%p만 오르고 DDQ-DETR과의 차이는 0.1%p로 줄어든다. AP75는 DDQ-DETR이 0.6%p 높다. Swin-L에서도 Rank-DINO보다 AP가 0.2%p 높고 AP75는 0.5%p 낮다. 학습이 짧을 때 이점이 크고, 충분히 학습하면 다른 방법과 비슷해진다.

### 수렴 속도 (Figure 4)

논문은 2 epoch 만에 40 AP를 넘는다고 강조한다. 곡선의 값이 표로 나오지 않아 PDF에 들어 있는 벡터 그림의 좌표를 축 눈금에 맞춰 읽었다.

| Epoch | 1 | 2 | 3 | 4 | 6 | 8 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|
| DINO | 28.5 | 36.1 | 40.2 | 42.4 | 45.2 | 46.4 | 47.3 | 49.7 | 50.2 |
| Relation-DETR | 34.4 | 40.8 | 42.9 | 44.7 | 46.9 | 48.5 | 49.3 | 51.5 | 51.7 |
| 차이 | 5.9 | 4.7 | 2.7 | 2.3 | 1.7 | 2.1 | 2.0 | 1.8 | 1.5 |

차이는 1 epoch에서 가장 크고 3 epoch부터는 1.5~2.7%p다. 40 AP를 처음 넘는 시점은 Relation-DETR이 2 epoch, DINO가 3 epoch이다. 같은 그림에서 DN-Deformable-DETR은 5, DAB-Deformable-DETR은 6, Deformable-DETR은 7 epoch이다. 그림에서 읽은 DINO의 마지막 값 50.2는 Table 1의 49.9와 다르다. 이 곡선은 VariFocal loss와 hybrid query까지 포함한 전체 모델의 것이므로, 수렴이 빨라진 원인을 relation 하나로 돌릴 수는 없다.

Figure 4의 오른쪽 precision-recall 곡선에서 같은 방법으로 AP를 계산하면 IoU 기준이 엄격한 쪽에서 차이가 더 크다.

| IoU 기준 | 0.5 | 0.75 | 0.85 | 0.95 |
|---|---|---|---|---|
| DINO | 67.5 | 54.4 | 39.9 | 9.7 |
| Relation-DETR | 69.0 | 56.1 | 42.2 | 12.0 |
| 차이 | 1.5 | 1.7 | 2.3 | 2.2 |

### 결함 검출 (Table 3, 4)

산업용 표면 결함 데이터셋 두 개에서도 비교했다. 이미지는 CSD가 393장, MSSD가 962장이다.

| 모델 | CSD AP | CSD AP75 | MSSD AP | MSSD AP75 |
|---|---|---|---|---|
| Deformable-DETR | 43.7 | 36.6 | 33.0 | 32.0 |
| DN-Deformable-DETR | 49.9 | 51.2 | 45.6 | 44.9 |
| DINO | 53.0 | 55.5 | 51.0 | 52.5 |
| Salience-DETR | 53.2 | 55.1 | 55.4 | 61.9 |
| Relation-DETR | 54.4 | 56.0 | 57.4 | 63.6 |

데이터가 적은 조건에서 구조로 넣은 사전 지식이 더 도움이 된다는 것이 논문의 해석이다. MSSD에서는 DINO보다 6.4%p 높다. 본문은 AP75에서 두 번째로 좋은 DINO보다 11.1%p 높다고 적었지만, 표에서 두 번째는 Salience-DETR(61.9)이고 차이는 1.7%p다.

### SA-Det-100k (Table 8)

SA-1B에서 고른 10만 장 규모의 데이터셋으로 class 구분 없이 물체를 찾는 실험이다. VariFocal loss를 쓴 DINO가 43.7 AP, Relation-DETR이 45.0 AP다. 기준 모델에도 VariFocal loss를 넣었으므로 1.3%p는 relation과 contrast pipeline의 효과다.

## Ablation Study

### 구성 요소 (Table 5, 7)

Table 5의 화살표는 바로 윗줄과 비교한 값이어서 각 요소의 효과로 읽으면 안 된다. Table 7에는 VariFocal loss 없이 relation과 contrast pipeline을 넣은 결과가 있다. 두 표를 합치면 요소를 더하는 순서에 따른 차이를 계산할 수 있다. 모두 ResNet-50, 12 epoch이다.

| VFL | Relation | Contrast | AP | AP50 | AP75 | 출처 |
|---|---|---|---|---|---|---|
| X | X | X | 49.9 | 67.4 | 54.5 | Table 5, 7 |
| X | O | X | 50.3 | 68.1 | 55.0 | Table 5, 7 |
| X | O | O | 51.2 | 68.7 | 55.6 | Table 7 |
| O | X | X | 50.9 | 68.2 | 55.3 | Table 5 |
| O | O | X | 51.2 | 68.5 | 55.7 | Table 5 |
| O | O | O | 51.7 | 69.1 | 56.3 | Table 5 |

| 더하는 요소 | VFL이 없을 때 | VFL이 있을 때 |
|---|---|---|
| Relation | +0.4 | +0.3 |
| Contrast (relation이 있는 상태에서) | +0.9 | +0.5 |

VariFocal loss의 효과는 DINO에 바로 넣으면 1.0%p, relation과 contrast까지 있는 모델에 넣으면 0.5%p다. Contrast pipeline과 VariFocal loss는 효과가 일부 겹친다. Relation의 효과는 순서와 관계없이 0.3~0.4%p로 가장 작다. 본문에는 VFL 기준 모델에 relation을 넣으면 APS, APM, APL이 1.2, 1.0, 1.3%p 오른다고 적혀 있는데, 이 값은 contrast pipeline까지 더한 마지막 줄과의 차이다. Relation만 더한 차이는 0.4, 0.3, 0.7%p다.

Table 7에는 relation 없이 hybrid query만 넣은 결과도 있다. DINO의 AP가 49.9에서 49.5로 떨어졌다. 논문은 이것을 relation이 있어야 one-to-many 학습이 효과를 낸다는 근거로 든다.

### 다른 DETR에 적용 (Table 6)

| 모델 | 기준 AP | Relation 추가 | 차이 |
|---|---|---|---|
| Deformable-DETR | 45.4 | 47.0 | +1.6 |
| DAB-Deformable-DETR | 46.3 | 48.3 | +2.0 |
| DN-Deformable-DETR | 47.2 | 47.3 | +0.1 |
| DINO | 49.9 | 50.3 | +0.4 |

효과는 denoising 학습이 없는 두 모델에서 1.6~2.0%p이고, denoising 학습이 있는 두 모델에서 0.1~0.4%p다. Denoising도 매칭을 안정시켜 초기 수렴을 앞당기는 방법이므로 해결하는 문제가 겹치는 것으로 추정한다. 이미 denoising을 쓰는 최신 DETR에 relation만 추가하면 큰 향상을 기대하기 어렵다.

### 추론할 때 relation을 바꾼 결과

학습된 모델이 relation을 어디에 쓰는지 확인하려고 공개된 ResNet-50 12 epoch 가중치로 추론하면서 bias만 바꾸었다. COCO val2017에서 무작위로 고른 160장이고, 추론 코드는 직접 작성했다. 중복은 점수가 0.3 이상인 검출 가운데 점수가 더 높은 같은 class의 상자와 IoU가 0.7 이상인 것의 이미지당 개수다.

| 추론할 때의 bias | AP | NMS를 추가한 AP | 이미지당 검출 | 이미지당 중복 |
|---|---|---|---|---|
| 그대로 | 54.5 | 54.7 | 15.0 | 1.05 |
| 모두 제거 | 50.9 | 52.5 | 17.6 | 5.36 |
| Head 1만 사용 | 53.7 | 54.5 | 20.2 | 4.33 |
| Head 1만 제거 | 51.6 | 51.9 | 11.7 | 1.28 |
| Head 2만 제거 | 54.0 | 54.4 | 18.1 | 3.36 |
| Head 3, 4 제거 | 54.5 | 54.6 | 16.1 | 1.25 |
| 2층에서만 사용 | 52.0 | 53.2 | 17.9 | 5.31 |
| 2층에서만 제거 | 54.2 | 54.3 | 14.9 | 1.12 |

Bias를 모두 제거하면 중복이 5배로 늘고 AP는 3.6%p 떨어진다. 여기에 NMS를 추가해도 52.5까지만 회복된다. 중복을 지워도 2%p 정도가 남으므로, bias는 중복 제거 외에 class 점수와 상자를 정하는 데에도 쓰이고 있다.

두 역할은 서로 다른 head가 맡는다. 점수가 높은 50개 query에서 head 1과 head 2가 어디를 보는지 측정했다. 겹치는 query는 IoU가 0.5 이상인 다른 query다.

| Decoder 층 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|
| Head 1, 자기 자신 | 63% | 76% | 81% | 78% | 50% |
| Head 1, 겹치는 query | 37% | 24% | 18% | 20% | 27% |
| Head 2, 자기 자신 | 31% | 20% | 17% | 15% | 10% |
| Head 2, 겹치는 query | 63% | 52% | 41% | 21% | 19% |

Bias가 가장 큰 head 1은 다섯 층 모두에서 attention을 자기 자신에게 가장 많이 준다. 이 head의 bias를 제거하면 AP가 2.9%p 떨어지지만 중복은 1.28개로 거의 그대로다. 다른 query와 섞이지 않게 자신의 정보를 유지하는 역할로 해석할 수 있다. Head 2는 bias가 head 1의 3분의 1이지만 2~4층에서 겹치는 query에 주는 비율이 head 1의 두 배 안팎이다. 이 head 하나만 제거해도 중복이 1.05개에서 3.36개로 늘어난다. 중복을 억제하려면 겹치는 query와 점수를 비교해야 하므로 역할에 맞는 결과다.

Relation을 2층에서만 쓰면 중복은 5.31개로, 모두 제거했을 때의 5.36개와 거의 같다. 중복 제거는 3층 이후에서 이루어진다.

이 실험은 bias가 있는 상태로 학습한 모델에서 bias를 뺀 것이다. 3.6%p는 모델이 bias에 의존하는 정도이고, 학습할 때 relation을 넣어서 얻는 이득은 Table 5의 0.3%p다. 이미지가 160장이므로 AP의 절대값은 Table 1과 비교할 수 없다.

## 한계와 의문점

### 비교에 쓴 기준값

초록은 DINO보다 2.0%p 높다고 하지만 Table 1의 차이는 1.8%p다. DINO 논문에 실린 12 epoch, 4-scale 값은 49.0이고, 여기서 재면 2.7%p다. 36 epoch DINO의 51.2는 5-scale 모델의 값이고, 조건이 같은 4-scale 모델은 50.9다.

저자가 다시 학습한 DINO가 원 논문보다 0.9%p 높은 이유는 논문에 없다. 공식 코드는 ResNet-50을 torchvision의 V2 가중치로 초기화한다. ImageNet top-1이 80.9%로, 예전부터 쓰던 V1의 76.1%보다 높다. 이 차이가 원인 가운데 하나라고 추정한다. 표에서 ∗가 없는 방법은 다른 논문의 값을 옮긴 것이므로 초기 가중치가 다를 수 있다.

DDQ-DETR의 50.7은 DDQ 논문의 Table 3에서 denoising query와 P2 feature를 더하기 전의 값이다. 같은 논문의 Table 7에는 51.3이 있고, 두 가지를 모두 더한 5-scale 모델은 12 epoch에 52.1이다. 51.3을 얻은 epoch은 적혀 있지 않은데, 12 epoch이라면 Relation-DETR과의 차이는 0.4%p다.

### 논문에 없는 모듈

공식 코드의 Relation-DETR에는 논문이 설명하지 않는 모듈이 두 개 있다. Encoder의 입력과 여섯 층의 출력을 이어 붙여 하나로 합치는 memory fusion(파라미터 525,312개)과, query feature로 위치 embedding의 크기를 조절하는 query scale(131,584개)이다. 520개인 relation encoder보다 훨씬 크다. Table 5의 기준 모델에 이 모듈이 들어 있는지 적혀 있지 않아서, 향상의 일부가 여기서 나왔을 가능성을 배제할 수 없다.

### Relation이 구분하지 못하는 것

Relation은 상자의 위치와 크기만 본다. 겹친 두 상자가 같은 물체의 중복인지, 실제로 겹쳐 있는 두 물체인지는 query feature가 구분해야 한다. 논문도 실패 사례로 가려진 물체와 밀집한 물체를 들고, 가림과 의미를 반영하는 relation을 남은 과제로 적었다.

## 실무 적용 시 고려사항

이미 쓰고 있는 DETR 계열 모델을 개선한다면 VariFocal loss를 먼저 시도하는 편이 낫다. Loss 한 곳만 바꾸면 되고 Table 5에서 효과가 가장 컸다. Relation은 추가 비용이 작지만, denoising 학습을 이미 쓰는 모델에서는 0.1~0.4%p 정도를 예상해야 한다. Hybrid query는 추론 비용이 없는 대신 학습 메모리가 늘어난다. 학습 epoch을 줄여야 하거나 데이터가 수백 장에서 수천 장인 결함 검출이라면 세 가지를 모두 넣어 볼 만하다.

배포할 때는 relation encoder의 메모리를 줄일 수 있다. 앞에서 본 것처럼 head마다 1차원 함수 네 개를 더하는 구조이므로, 학습이 끝난 뒤에는 함수를 table로 저장하고 선형 보간하면 된다. 64차원 embedding을 만들지 않아도 된다.

```python
import torch
import torch.nn.functional as F


def build_table(weight, step=0.1, lim=7.0, scale=100.0):
    """1x1 convolution 가중치를 원소별 1차원 table로 바꾼다."""
    w = weight.reshape(8, 4, 8, 2)  # head, 원소, 주파수, (sin, cos)
    n = round(2 * lim / step) + 1
    grid = torch.arange(n) * step - lim
    div = 10000 ** (torch.arange(8) / 8)
    p = scale * grid[:, None] / div  # (n, 8)
    table = torch.einsum("nk,hck->chn", p.sin(), w[..., 0])
    return table + torch.einsum("nk,hck->chn", p.cos(), w[..., 1])


def relation_bias(src, tgt, table, bias, step=0.1, lim=7.0, eps=1e-5):
    """src, tgt는 (N, 4) cxcywh, 반환값은 (8, N, N)."""
    s, t = src[:, None], tgt[None]
    xy = (s[..., :2] - t[..., :2]).abs() / (s[..., 2:] + eps)
    wh = (s[..., 2:] + eps) / (t[..., 2:] + eps)
    e = torch.cat([xy + 1, wh], dim=-1).log()  # 식 2
    u = (e.clamp(-lim, lim) + lim) / step
    j = u.long().clamp(max=table.shape[-1] - 2)
    r = u - j
    out = bias[:, None, None]
    for c in range(4):
        low = table[c][:, j[..., c]]
        high = table[c][:, j[..., c] + 1]
        out = out + low + (high - low) * r[..., c]
    return F.relu(out)
```

간격을 0.1로 하면 table은 $$8 \times 4 \times 141 = 4512$$개 값이다. 이 table로 앞의 160장을 추론한 결과 AP는 54.5에서 54.3으로, 이미지당 중복은 1.05개에서 1.06개로 거의 같았다. 간격을 0.25로 넓히면 AP는 54.5, 중복은 1.15개다. 간격이 0.1일 때 AP가 0.2%p 낮은 것은 IoU 기준 0.75에서 160장에 하나뿐인 소화전의 상자가 기준을 넘지 못했기 때문이다. 이 class를 빼면 AP75의 차이는 0.03%p다.

공식 저장소에는 ONNX로 내보내는 스크립트(`tools/pytorch2onnx.py`)가 있다. Sin과 cos에 들어가는 각도가 최대 700 정도여서 FP16에서 오차가 걱정될 수 있는데, 실제 상자 쌍으로 계산해 보니 bias의 오차는 최대 0.12였다. 각도가 큰 짧은 파장의 비중이 작기 때문이다. 가장 짧은 두 파장을 아예 빼고 추론해도 AP는 54.4다. NMS는 넣지 않아도 된다. 160장에서 IoU 0.7의 NMS를 추가했을 때 AP는 54.5에서 54.7로 거의 같았다. 코드와 가중치는 Apache-2.0이다.

## 결론

Relation DETR은 상자의 상대 위치를 self-attention의 bias로 넣어 DETR의 수렴을 앞당긴 논문이다. 파라미터는 520개뿐이고, 풀어 보면 겹침의 정도를 표현하기에 알맞은 1차원 함수의 합이다. 학습된 모델에서는 head 하나가 query 자신의 정보를 유지하고, 다른 head 하나가 겹치는 query를 보면서 중복을 억제한다. 이 bias를 끄면 중복 검출이 5배로 늘어난다.

다만 COCO에서 얻은 향상의 대부분은 VariFocal loss와 one-to-many 학습에서 나온다. Relation만의 효과는 0.3~0.4%p이고, 학습이 길어지거나 denoising을 쓰면 더 작아진다. 위치 관계의 근거로 제시한 MC도 기준값 없이 해석하기 어렵다. 이 논문에서 가져올 것은 새로운 최고 성능보다, 구조로 알고 있는 규칙을 적은 비용으로 attention에 넣는 방법이다.
