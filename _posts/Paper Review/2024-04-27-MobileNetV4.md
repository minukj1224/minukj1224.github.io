---
layout: post
title: "[논문리뷰] MobileNetV4: Universal Models for the Mobile Ecosystem"
date: 2024-04-27 15:52:00 +0900
categories:
  - 논문리뷰
tags:
  - Model Architecture
  - Mobile CNN
  - Neural Architecture Search
  - arXiv 2024
excerpt: "MobileNetV4 논문 리뷰. CPU, DSP, GPU, 가속기에서 모두 빠르게 실행되는 모바일 백본을 설계한 논문으로, 수식 유도와 층별 연산량 계산, CPU 지연 시간 측정을 함께 정리했다."
math: true
---

> arXiv 2024. [[논문 링크](https://arxiv.org/abs/2404.10518)] [[Github](https://github.com/tensorflow/models/blob/master/official/vision/modeling/backbones/mobilenet.py)]  
> 저자: Danfeng Qin, Chas Leichner, Manolis Delakis, Marco Fornoni, Shixin Luo 외 9명 (Google)  
> 출판일: 2024년 4월 16일 (arXiv)  
> 리뷰 기준: arXiv v1 (2024년 4월 16일), 공식 코드 2024년 4월 24일 버전

## 소개

모바일용 모델은 대개 한 종류의 하드웨어에서만 빠르다. 논문의 정리에 따르면 MobileNetV3은 CPU에서, FastViT는 Apple Neural Engine에서, EfficientViT는 GPU에서 빠르지만 다른 기기로 옮기면 순위가 내려간다. 기기마다 계산 속도와 메모리 대역폭의 비율이 달라서, 시간을 많이 쓰는 층도 달라지기 때문이다.

MobileNetV4(MNv4)는 이 비율을 변수로 두고 비율이 얼마이든 느려지지 않는 구조를 찾는다. 합성곱 블록을 일반화한 Universal Inverted Bottleneck(UIB), 가속기에 맞춘 attention인 Mobile MQA, 두 단계로 나눈 구조 탐색, 데이터셋을 섞는 distillation이 구성 요소이다. 다섯 모델의 ImageNet top-1은 73.8%에서 83.4%이고, 논문은 CPU, DSP, GPU, 가속기에서 대부분 Pareto 최적이라고 보고한다.

논문과 공식 코드를 읽고 다섯 모델의 연산량과 메모리 접근량을 층별로 계산했다. 논문의 그래프는 벡터 그림이어서 점의 좌표를 읽어 표와 비교했다. 지연 시간은 임의의 가중치로 서버 CPU에서 직접 측정했고, 학습은 재현하지 않았다. 확인한 내용은 다음과 같다.

1. Table 5의 MNv4 네 모델은 비교 모델과 다른 단위로 적혀 있다. 비교 모델은 백만과 십억 단위이고 MNv4는 2의 20제곱과 30제곱 단위여서, 단위를 맞추면 파라미터는 4.9%, 연산량은 7.4% 늘어난다.
2. Figure 1과 5의 비교 모델은 Table 5보다 느린 값으로 그려져 있다. Pixel 6 CPU에서 MobileNetV2는 24~34% 느리지만 MNv4는 표와 같다. 같은 묶음의 측정값끼리 비교하면 MNv4의 우위가 줄어든다.
3. Ridge point가 154를 넘으면 식 1의 예측 순위는 더 바뀌지 않는다. 논문이 DSP와 EdgeTPU에 맞춘 347.3과 433.8은 순위만으로 구별되지 않는다.
4. 식 1은 CPU의 지연 시간을 4~6% 오차로 예측하지만 EdgeTPU에는 맞지 않는다. EdgeTPU는 모든 모델에 0.7 ms의 고정 비용을 더해야 오차가 37%에서 6%로 줄어든다.
5. UIB에 DW를 더하면 연산량보다 시간이 더 크게 늘어난다. 가운데 DW는 연산량을 2.8% 늘리지만, 메모리가 한계인 기기에서 예측 시간은 54%, CPU의 INT8 실측 시간은 30% 늘어난다.
6. 초록의 39%는 attention 블록이 추가한 시간만 비교한 값이다. 모델 전체의 시간은 Pixel 8 EdgeTPU에서 5.8%, S23 GPU에서 8.3% 줄어든다.
7. 같은 CPU에서도 INT8로 바꾸면 모델의 순위가 달라진다. 1×1 합성곱은 빨라지지만 DW는 빨라지지 않아서, FP32로는 더 빠르던 MobileNetV3-L-1.5x가 INT8에서는 Conv-M보다 느렸다.

## Roofline 모델 (식 1)

### 층의 시간을 정하는 두 한계

한 층을 실행하려면 곱셈-덧셈(MAC)을 계산하고 가중치와 activation을 메모리에서 옮겨야 한다. 두 작업은 거의 동시에 진행되므로 느린 쪽이 시간을 정한다. 논문은 이 roofline 모델을 층마다 적용해 더한다.

$$
\begin{aligned}
\text{ModelTime}&=\sum_i\max\big(\text{MACTime}_i,\ \text{MemTime}_i\big) \\
\text{MACTime}_i&=\frac{\text{LayerMACs}_i}{\text{PeakMACs}},\qquad
\text{MemTime}_i=\frac{\text{WeightBytes}_i+\text{ActivationBytes}_i}{\text{PeakMemBW}}
\end{aligned}
$$

최대 계산 속도 $$\text{PeakMACs}$$를 메모리 대역폭 $$\text{PeakMemBW}$$로 나눈 값이 ridge point이다. 단위는 MACs/byte이다. 층 $$i$$의 연산량을 $$M_i$$, 옮기는 바이트 수를 $$B_i$$, ridge point를 $$R$$로 쓰면 식 1은 다음과 같이 정리된다.

$$
\text{ModelTime}=\frac{1}{\text{PeakMACs}}\sum_i\max\big(M_i,\ R\,B_i\big)
$$

기기의 특성은 $$R$$ 하나로 줄어든다. $$R$$이 같은 기기에서는 모델 사이의 시간 비율이 같다. $$R=0$$은 메모리가 무한히 빠른 경우여서 연산량만 세는 것과 같다. 논문은 느린 CPU를 5, 빠른 CPU를 50, 가속기를 500으로 두고 0에서 500까지 바꿔 가며 모델을 비교한다.

층이 어느 쪽에 묶이는지는 operational intensity $$I_i=M_i/B_i$$로 정해진다. $$I_i$$가 $$R$$보다 크면 계산이, 작으면 메모리가 한계이다.

### 층 종류별 operational intensity

논문은 층 종류에 따른 차이를 그래프로 보여 준다. 식으로 쓰면 원인이 드러난다. Kernel이 $$k$$, stride가 1, 픽셀 수가 $$n$$인 합성곱은 $$M=k^2c_\text{in}c_\text{out}n$$이고, INT8이면 $$B=k^2c_\text{in}c_\text{out}+(c_\text{in}+c_\text{out})n$$이다. $$B/M$$을 계산하면 세 항으로 나뉜다.

$$
\frac{1}{I_\text{conv}}=\frac{1}{n}+\frac{1}{k^2c_\text{in}}+\frac{1}{k^2c_\text{out}}
$$

Depthwise 합성곱(DW)은 $$M=k^2cn$$, $$B=k^2c+2cn$$이므로 다음과 같다.

$$
\frac{1}{I_\text{DW}}=\frac{1}{n}+\frac{2}{k^2}
$$

역수의 합이므로 가장 작은 값 하나가 전체를 제한한다.

- DW: 해상도와 채널 수가 아무리 커도 $$k^2/2$$를 넘지 못한다. 3×3이면 4.5, 5×5이면 12.5이다.
- 1×1 합성곱(PW): 해상도가 낮으면 픽셀 수가, 채널이 적으면 채널 수가 제한한다. 7×7 해상도에서는 채널이 아무리 많아도 49를 넘지 못한다.
- FC: $$n=1$$이어서 항상 1보다 작다.

실제 모델에 나오는 크기를 대입하면 다음과 같다.

| 층 | 해상도와 채널 | Operational intensity (MACs/byte) |
|---|---|---|
| 3×3 합성곱 | 14×14, 96에서 96 | 134.8 |
| PW | 14×14, 96에서 576 | 58.0 |
| PW | 7×7, 160에서 960 | 36.1 |
| PW | 56×56, 32에서 96 | 23.8 |
| DW 5×5 | 14×14 | 11.8 |
| DW 3×3 | 14×14 | 4.4 |
| FC | 1280에서 1000 | 0.998 |

Ridge point가 30 정도인 CPU에서 DW와 FC는 메모리에 묶이고 PW는 대부분 계산에 묶인다. Ridge point가 수백인 가속기에서는 모든 층이 메모리에 묶인다.

### Ridge point의 상한

같은 방법으로 모든 층의 operational intensity를 계산하면 MNv4에서 가장 큰 값은 Conv-M의 Fused IB에 있는 3×3 합성곱의 139.1이다. 논문의 Figure 6에 나오는 13개 모델(MobileNetV1, V2, V3과 MNv4-Conv)에서는 MobileNetV1-1.5x의 154.2가 가장 크다. $$R$$이 이 값보다 크면 모든 층에서 max의 둘째 항이 선택되어 시간이 전체 바이트 수에 비례한다.

$$
\text{ModelTime}=\frac{1}{\text{PeakMemBW}}\sum_iB_i\qquad\Big(R\ge\max_iI_i\Big)
$$

논문이 조사한 0~500 가운데 모델의 순위가 바뀔 수 있는 구간은 154까지이다. 논문의 Figure 6에서도 같은 결과가 나온다. Ridge point 347.3과 433.8로 계산한 두 예측값을 그림에서 읽어 나누면 비율이 13개 모델에서 모두 5.04~5.10이다. 한쪽이 다른 쪽의 상수배이므로 순위는 같다.

### 앞쪽 층과 마지막 층

MNv4의 설계 원칙은 계산이 많은 층과 메모리를 많이 쓰는 층을 네트워크의 양 끝에 나눠 두는 것이다. 앞쪽에는 3×3 합성곱과 Fused IB를 쓰고, 끝에는 모든 모델이 같은 크기의 FC를 쓴다. Fused IB는 채널을 늘리는 PW와 DW를 3×3 합성곱 하나로 합친 블록이다. Ridge point가 낮은 기기에서는 앞쪽 층만, 높은 기기에서는 끝쪽 층만 오래 걸리므로 두 비용이 함께 커지지 않는다.

Conv-M의 첫 블록으로 확인했다. 입력은 128×128×32, 출력은 64×64×48이고 채널을 4배로 늘린다. 시간은 식 1의 예측값이고 IB(inverted bottleneck)를 1로 두었다.

| 블록 | 연산량 (M) | 바이트 수 (M) | 시간, R = 0 | 시간, R = 31 | 시간, R ≥ 154 |
|---|---|---|---|---|---|
| IB | 97.0 | 5.98 | 1.00 | 1.00 | 1.00 |
| Fused IB | 176.2 | 1.81 | 1.82 | 0.94 | 0.30 |

Fused IB는 연산량이 1.8배이지만 옮기는 바이트는 30%이다. IB는 128×128 해상도에서 채널을 먼저 늘리므로 큰 activation을 쓰고 다시 읽어야 한다. 두 블록의 예측 시간은 ridge point 28.8에서 같아지고, 그보다 크면 Fused IB가 빠르다.

마지막 두 FC는 960×1280과 1280×1000으로 파라미터가 2.51M이다. Conv-S 전체 파라미터의 67%, Conv-M의 26%, Conv-L의 8%에 해당한다. 층 종류별로 예측 시간을 나누면 작은 모델이 이 비용을 더 크게 부담한다는 논문의 설명이 숫자로 확인된다.

| 모델 | 합성곱 (%), R = 31 | DW (%), R = 31 | FC (%), R = 31 | 합성곱 (%), R ≥ 154 | DW (%), R ≥ 154 | FC (%), R ≥ 154 |
|---|---|---|---|---|---|---|
| MobileNetV1 | 75.1 | 20.6 | 4.2 | 57.9 | 35.0 | 7.1 |
| MobileNetV2 | 60.3 | 32.8 | 6.9 | 56.3 | 36.1 | 7.6 |
| MobileNetV3-L | 50.0 | 24.5 | 25.5 | 45.0 | 26.9 | 28.1 |
| MNv4-Conv-S | 62.3 | 11.7 | 26.0 | 53.3 | 14.5 | 32.3 |
| MNv4-Conv-M | 80.1 | 13.9 | 5.9 | 66.3 | 23.6 | 10.1 |
| MNv4-Conv-L | 88.5 | 10.4 | 1.1 | 70.0 | 27.1 | 2.9 |

MobileNetV3-L의 FC에는 squeeze-and-excitation(SE)의 층이 포함되어 있다. MNv4는 SE를 쓰지 않는다.

## Universal Inverted Bottleneck

### 네 가지 형태 (Figure 4)

UIB는 MobileNetV2의 IB에 선택할 수 있는 DW 두 개를 둔 블록이다. 하나는 채널을 늘리는 PW의 앞에, 다른 하나는 두 PW의 사이에 있다. 두 DW를 쓰는지에 따라 네 형태가 된다.

| 형태 | 앞 DW | 가운데 DW | 기존 블록 |
|---|---|---|---|
| ExtraDW | O | O | 논문이 새로 제안 |
| IB | X | O | MobileNetV2 |
| ConvNext | O | X | ConvNeXt |
| FFN | X | X | ViT의 FFN |

공식 코드에서 앞 DW 뒤에는 BatchNorm만 있고 activation이 없다. 채널을 늘리는 PW와 가운데 DW 뒤에는 BatchNorm과 activation이 있고, 마지막 PW 뒤에는 BatchNorm만 있다.

두 PW는 네 형태가 공유하므로 구조 탐색에서 가중치 대부분을 함께 쓴다. 논문은 공유 비율을 95% 이상이라고 적었다. 채널 수를 $$c$$, 확장 비율을 $$e$$로 쓰면 PW의 파라미터는 $$2ec^2$$, 두 DW의 파라미터는 $$k^2(1+e)c$$이므로 공유 비율은 다음과 같다.

$$
\frac{2ec^2}{2ec^2+k^2(1+e)c}=\frac{1}{1+\dfrac{k^2(1+e)}{2ec}}
$$

채널이 많을수록 1에 가까워진다. Tables 10, 11, 13의 채널 수로 계산하면 모든 DW가 3×3일 때 Conv-S, M, L에서 95.2%, 97.5%, 98.7%이다. 모두 5×5이면 87.7%, 93.2%, 96.5%로 내려간다. 95% 이상이라는 설명은 Conv-S와 Conv-M에서는 3×3일 때만 맞는다.

### 네 형태의 비용

FFN의 연산량은 $$2ec^2n$$이다. 앞 DW를 더하면 연산량이 $$k^2/(2ec)$$만큼, 가운데 DW를 더하면 $$k^2/(2c)$$만큼 늘어난다. 바이트 수는 앞 DW가 $$k^2c+2cn$$, 가운데 DW가 그 $$e$$배를 더한다. 가운데 DW는 채널을 늘린 뒤에 적용하기 때문이다.

Conv-M의 중간 stage(16×16, 채널 160, 확장 비율 4, 3×3)에서 FFN을 1로 둔 비용은 다음과 같다. 실측은 같은 블록 4개를 쌓아 서버 CPU에서 측정한 값이고, 측정 조건은 뒤의 "CPU에서 측정한 roofline"에 적었다.

| 형태 | 연산량 | 예측, R = 31 | 예측, R ≥ 154 | FP32 실측 | INT8 실측 |
|---|---|---|---|---|---|
| FFN | 1.000 | 1.00 | 1.00 | 1.00 | 1.00 |
| ConvNext | 1.007 | 1.05 | 1.14 | 1.02 | 1.11 |
| IB | 1.028 | 1.20 | 1.54 | 1.10 | 1.30 |
| ExtraDW | 1.035 | 1.25 | 1.68 | 1.12 | 1.40 |

ExtraDW는 FFN보다 연산량이 3.5% 많지만 INT8로 실행하면 40% 느리다. 앞 DW의 비용은 작아서, IB를 ExtraDW로 바꿀 때 늘어나는 시간은 INT8 실측에서 8%이다. ExtraDW가 깊이와 receptive field를 적은 비용으로 늘린다는 논문의 설명과 맞는다.

### 선택된 블록 (Tables 10~14)

논문의 구조 표에서 블록 수를 세면 다음과 같다.

| 모델 | 입력 해상도 | ExtraDW | IB | ConvNext | FFN | Mobile MQA |
|---|---|---|---|---|---|---|
| Conv-S | 224 | 3 | 8 | 1 | 0 | 0 |
| Conv-M | 256 | 13 | 0 | 4 | 4 | 0 |
| Hybrid-M | 256 | 13 | 0 | 4 | 4 | 8 |
| Conv-L | 384 | 19 | 0 | 7 | 0 | 0 |
| Hybrid-L | 384 | 19 | 0 | 8 | 0 | 8 |

해상도를 줄이는 UIB는 다섯 모델에서 모두 ExtraDW이다. 기존 IB는 Conv-S에서만 선택됐다. 논문은 마지막 층들에 FFN과 ConvNext가 선택된다고 설명하는데, Conv-S의 마지막 네 블록은 모두 IB이다.

Hybrid-M은 Table 12와 공식 코드의 블록 구성이 몇 곳 다르다. Table 5의 파라미터 10.5M와 맞는 쪽은 코드이다. Table 12의 구조로 계산하면 10.6M가 된다.

## Mobile MQA (식 2)

### Key와 value의 공유

Multi-head self-attention(MHSA)은 head마다 query, key, value를 따로 만든다. Multi-query attention(MQA)은 query만 head마다 만들고 key와 value는 한 벌을 모든 head가 공유한다. 채널 수를 $$d$$, head 수를 $$h$$, head의 차원을 $$d/h$$로 쓰면 투영 행렬의 파라미터는 다음과 같다.

$$
P_\text{MHSA}=4d^2,\qquad P_\text{MQA}=2d^2+2d\cdot\frac{d}{h}=2d^2\Big(1+\frac{1}{h}\Big)
$$

Head가 8개이면 43.8%가 줄어든다. Query와 출력의 투영은 그대로이므로 head를 늘려도 절반 이하로는 줄지 않는다. 토큰 수가 $$n$$이면 연산량은 다음과 같다.

$$
M_\text{MHSA}=4nd^2+2n^2d,\qquad M_\text{MQA}=2nd^2\Big(1+\frac{1}{h}\Big)+2n^2d
$$

Attention 행렬을 만들고 곱하는 $$2n^2d$$는 줄지 않는다. MQA의 이득은 토큰 수가 채널 수보다 작을 때 크고, 모바일 모델의 마지막 stage가 이 조건에 맞는다. Conv-L의 마지막 stage(토큰 144개, 채널 512)에서 연산량은 172.2M에서 106.2M로 38% 줄어든다. 투영 네 개와 행렬곱 두 개가 옮기는 바이트 수는 2.27M에서 1.55M로 32% 줄어든다.

### 해상도 축소

Mobile MQA는 key와 value의 해상도만 줄인다.

$$
\begin{aligned}
\text{MobileMQA}(X)&=\text{Concat}(\text{attention}_1,\dots,\text{attention}_h)\,W^O \\
\text{attention}_j&=\text{softmax}\left(\frac{(XW^{Q_j})\,(SR(X)W^K)^T}{\sqrt{d_k}}\right)(SR(X)W^V)
\end{aligned}
$$

$$W^K$$와 $$W^V$$에 head 번호가 없는 것이 공유를 뜻한다. $$SR$$은 stride 2의 3×3 DW이거나 항등 함수이다. 논문은 기존 spatial reduction attention의 평균 풀링을 학습되는 필터로 바꾼 것이라고 설명한다. Query는 줄이지 않으므로 출력의 토큰 수는 입력과 같다.

공식 코드에서 확인한 세부 설정은 다음과 같다.

- 축소 위치: 해상도가 높은 stage(Hybrid-M의 16×16, Hybrid-L의 24×24)의 블록에만 적용하고 마지막 stage에서는 쓰지 않는다.
- 축소 필터: key용 DW와 value용 DW가 따로 있다. 식 2에는 같은 $$SR$$로 적혀 있다.
- Head: Hybrid-M은 64차원 4개, Hybrid-L은 24×24에서 48차원 8개, 12×12에서 64차원 8개이다.
- 정규화와 위치 정보: LayerNorm 대신 BatchNorm을 쓰고 position embedding은 없다.

### 39%의 기준 (Table 1)

Conv-L의 마지막 stage에 attention 블록 3개를 추가한 결과이다.

| 모델 | Top-1 (%) | 연산량 (G) | 파라미터 (M) | Pixel 7 EdgeTPU (ms) | Pixel 8 EdgeTPU (ms) | S23 GPU (ms) |
|---|---|---|---|---|---|---|
| Conv-L | 84.88 | 6.0 | 30.9 | 4.31 | 2.35 | 13.15 |
| MHSA 3개 추가 | 85.27 | 6.7 | 36.0 | 9.69 | 2.76 | 16.46 |
| MQA 3개 추가 | 85.24 | 6.5 | 34.7 | 5.16 | 2.60 | 15.10 |

Pixel 8 EdgeTPU에서 MHSA는 0.41 ms, MQA는 0.25 ms를 더한다. 0.41 ms가 0.25 ms로 줄어든 비율이 초록에 나오는 39%이다. 모델 전체의 시간은 2.76 ms에서 2.60 ms로 5.8% 줄고, S23 GPU에서는 8.3%, Pixel 7 EdgeTPU에서는 46.7% 줄어든다. 절약되는 시간은 attention 블록의 비중에 따라 달라진다.

파라미터의 차이는 위의 식으로 검산된다. 블록 3개의 차이는 $$3(P_\text{MHSA}-P_\text{MQA})=1{,}376{,}256$$이다. 표의 파라미터는 뒤에서 확인하듯 $$2^{20}$$ 단위이고, 나누면 1.31로 표의 차이 1.3과 같다.

### 축소의 효과 (Table 2)

Hybrid-M의 16×16 stage에서 key와 value를 줄인 결과이다. 지연 시간은 Samsung S23에서 측정했다.

| Key, value 축소 | Top-1 (%) | 연산량 (G) | CPU (ms) | GPU (ms) |
|---|---|---|---|---|
| 없음 | 80.77 | 1.285 | 15.8 | 7.4 |
| 있음 | 80.71 | 1.245 | 12.8 | 5.9 |

정확도가 0.06%p 낮아지는 대신 CPU 시간은 19%, GPU 시간은 20% 줄어든다. 논문은 23%와 25%로 적었는데, Table 1과 달리 시간의 감소율이 아니라 속도의 증가율이다. 연산량도 맞지 않는다. 공식 코드의 구조로 계산하면 블록 4개에서 0.116G가 줄어야 하지만 표의 차이는 0.040G이다.

## 구조 탐색

탐색에는 가중치를 공유하는 SuperNet에서 강화 학습으로 구조를 고르는 TuNAS를 쓴다. TuNAS는 공유된 가중치 때문에 작은 필터와 작은 확장 비율을 고르는 경향이 있다. 논문은 탐색을 두 단계로 나눠 이 문제를 줄인다.

- 1단계: 모든 블록을 확장 비율 4, 3×3 DW의 IB로 고정하고 채널 수를 찾는다.
- 2단계: 채널 수를 고정하고 두 DW의 유무와 kernel 크기(3×3, 5×5)를 찾는다.

2단계의 선택지는 DW마다 없음, 3×3, 5×5의 세 가지여서 블록당 9가지이다. Conv-M의 UIB 21개이면 $$9^{21}$$, 약 $$1.1\times10^{20}$$가지이다.

지연 시간의 목표로 쓴 기기는 Pixel 6과 7의 EdgeTPU뿐이다. 기기 사이의 상관이 높은 구성 요소만 탐색 공간에 넣으면, EdgeTPU에 맞춘 구조가 다른 기기에서도 빠르다는 것이 논문의 설명이다. 그룹 합성곱, SE, GELU, LayerNorm은 느리거나 잘 지원되지 않는 기기가 있어 제외했다.

탐색할 때의 학습 데이터도 바꿨다. ImageNet으로 SuperNet을 학습하면 결과가 augmentation과 정규화 설정에 민감하다. 논문은 JFT로 만든 오프라인 distillation 데이터셋으로 학습해 추가 augmentation을 없애고, 탐색을 750 epoch으로 늘렸다.

## 실험 결과

### ImageNet 분류 (Table 5)

Top-1 순으로 주요 모델을 옮겼다. 지연 시간의 단위는 ms이고, CPU와 EdgeTPU, DSP는 INT8로, GPU와 iPhone은 FP16으로 측정한 값이다. 값이 없는 칸은 "미측정", 기기가 모델을 지원하지 않는 칸은 "불가"로 적었다.

| 모델 | Top-1 (%) | 파라미터 (M) | 연산량 (G) | Pixel 6 CPU | Pixel 8 EdgeTPU | iPhone 13 | Pixel 4 DSP | S23 GPU |
|---|---|---|---|---|---|---|---|---|
| MobileNetV3L-0.5x | 69.2 | 2.7 | 0.1 | 2.4 | 0.8 | 0.45 | 3.5 | 2.1 |
| MobileOne-S0 | 71.4 | 2.1 | 0.3 | 4.2 | 0.7 | 0.5 | 2.9 | 1.7 |
| MobileNetV2 | 73.4 | 3.5 | 0.3 | 5.0 | 0.7 | 0.7 | 3.9 | 2.5 |
| MNv4-Conv-S | 73.8 | 3.8 | 0.2 | 2.4 | 0.7 | 0.6 | 2.4 | 2.0 |
| MobileNetV1 | 74.0 | 4.2 | 0.6 | 6.1 | 0.8 | 0.7 | 3.2 | 2.1 |
| FastViT-T8 | 75.6 | 3.6 | 0.7 | 49.3 | 1.3 | 0.7 | 불가 | 24.7 |
| MobileNetV2-1.5x | 76.8 | 6.8 | 0.7 | 9.3 | 0.9 | 1.0 | 5.6 | 3.3 |
| MobileNetV2-2.0x | 78.4 | 11.2 | 1.1 | 13.9 | 1.1 | 1.5 | 6.9 | 4.2 |
| MobileOne-S4 | 79.4 | 14.8 | 1.5 | 26.7 | 1.7 | 1.5 | 9.0 | 5.9 |
| FastViT-S12 | 79.8 | 8.8 | 1.8 | 83.0 | 1.8 | 1.6 | 불가 | 47.0 |
| MNv4-Conv-M | 79.9 | 9.2 | 1.0 | 11.4 | 1.1 | 1.1 | 7.3 | 4.1 |
| FastViT-SA12 | 80.6 | 10.9 | 1.9 | 86.5 | 2.0 | 1.6 | 불가 | 52.1 |
| MNv4-Hybrid-M | 80.7 | 10.5 | 1.2 | 14.3 | 1.5 | 미측정 | 불가 | 5.9 |
| FastViT-SA24 | 82.6 | 20.6 | 3.8 | 171.6 | 3.2 | 2.4 | 불가 | 107.5 |
| EfficientViT-B2 | 82.7 | 24.0 | 2.1 | 미측정 | 미측정 | 5.4 | 미측정 | 9.5 |
| MNv4-Conv-L | 82.9 | 31 | 5.9 | 59.9 | 2.4 | 3.0 | 20.8 | 13.2 |
| ConvNext-S | 83.1 | 50 | 8.7 | 314.9 | 3.7 | 미측정 | 불가 | 18.5 |
| MNv4-Hybrid-L | 83.4 | 35.9 | 7.2 | 87.6 | 3.8 | 미측정 | 불가 | 18.1 |
| FastViT-SA36 | 83.6 | 30.4 | 5.6 | 241.6 | 4.3 | 미측정 | 불가 | 138.1 |

Pixel 7 GPU와 S23 CPU까지 일곱 기기에서, Table 5의 전체 24개 모델로 Pareto front를 계산했다. MNv4의 측정값 31개 가운데 30개가 front에 있다. 예외는 Pixel 7 GPU의 Conv-M으로, Hybrid-M이 더 정확하면서 0.2 ms 빠르다. 대부분 Pareto 최적이라는 주장은 표로 확인된다.

다만 이 기준에서는 MobileNetV2-1.5x도 일곱 기기 모두에서 front에 있다. MNv4에는 73.8%와 79.9% 사이의 모델이 없어서 경쟁할 대상이 없기 때문이다. Hybrid 모델은 DSP에서 실행되지 않으므로 모든 기기에서 쓸 수 있는 것은 Conv 모델 세 개이다.

학습 조건도 함께 읽어야 한다. MobileNetV1, V2, V3은 저자들이 최근 학습 설정으로 다시 학습해 정확도가 0.3~3.4%p 오른 값이다. MNv4는 500 epoch을 학습했고 Conv-S만 9,600 epoch을 학습했다.

### Table 5의 단위

공식 코드의 블록 목록으로 파라미터와 연산량을 계산해 Table 5와 비교했다.

| 모델 | Table 5 파라미터 | 계산값 / $$10^6$$ | 계산값 / $$2^{20}$$ | Table 5 연산량 | 계산값 / $$10^9$$ | 계산값 / $$2^{30}$$ |
|---|---|---|---|---|---|---|
| MobileNetV2 | 3.5 | 3.47 | 3.31 | 0.3 | 0.301 | 0.280 |
| MobileNetV2-2.0x | 11.2 | 11.19 | 10.67 | 1.1 | 1.137 | 1.059 |
| MNv4-Conv-M | 9.2 | 9.65 | 9.20 | 1.0 | 1.080 | 1.006 |
| MNv4-Hybrid-M | 10.5 | 10.99 | 10.48 | 1.2 | 1.271 | 1.184 |
| MNv4-Conv-L | 31 | 32.44 | 30.94 | 5.9 | 6.376 | 5.938 |
| MNv4-Hybrid-L | 35.9 | 37.59 | 35.85 | 7.2 | 7.712 | 7.182 |

비교 모델은 $$10^6$$과 $$10^9$$으로, MNv4의 네 모델은 $$2^{20}$$과 $$2^{30}$$으로 나눈 값과 맞는다. Conv-S의 3.8M는 BatchNorm까지 포함해 $$10^6$$으로 나눈 3.77M와 맞는다. 같은 단위로 쓰면 Conv-L은 32.4M, 6.4G이다. 지연 시간에는 영향이 없지만 연산량으로 모델을 고를 때는 바로잡아야 한다.

### 그림과 표의 지연 시간

Figure 5는 Figure 1을 크게 그린 것이고 벡터 그림이다. 축의 눈금으로 좌표를 맞춰 점의 값을 읽으면 눈금과의 오차가 1% 이내이다. 부록 F의 Figure 6에도 같은 기기의 측정값이 있다. 세 곳의 지연 시간(ms)을 비교했다.

| 모델 | P6 CPU, Table 5 | P6 CPU, Figure 5 | P6 CPU, Figure 6 | P8 EdgeTPU, Table 5 | P8 EdgeTPU, Figure 5 | P8 EdgeTPU, Figure 6 |
|---|---|---|---|---|---|---|
| MobileNetV1 | 6.1 | 7.6 | 7.6 | 0.8 | 0.98 | 0.98 |
| MobileNetV2 | 5.0 | 6.3 | 6.3 | 0.7 | 0.98 | 0.98 |
| MobileNetV2-2.0x | 13.9 | 17.3 | 17.2 | 1.1 | 1.36 | 1.36 |
| MNv4-Conv-S | 2.4 | 2.4 | 2.8 | 0.7 | 0.74 | 0.85 |
| MNv4-Conv-M | 11.4 | 11.3 | 13.5 | 1.1 | 1.12 | 1.31 |
| MNv4-Conv-L | 59.9 | 59.4 | 71.5 | 2.4 | 2.34 | 3.14 |

P6과 P8은 Pixel 6과 Pixel 8이다. 비교 모델은 Figure 5와 Figure 6이 같고 Table 5보다 크다. MNv4는 Figure 5와 Table 5가 같고 Figure 6이 크다. 측정값이 두 묶음이고, Figure 1과 5에는 MNv4의 빠른 묶음과 비교 모델의 느린 묶음이 함께 들어간 것으로 보인다(추정). 논문에는 설명이 없다.

영향은 작지 않다. Pixel 6 CPU에서 MobileNetV2-2.0x의 시간은 Conv-M의 1.52배(Figure 5), 1.22배(Table 5), 1.28배(Figure 6)이다.

본문은 MNv4가 같은 정확도의 MobileNetV3보다 CPU와 EdgeTPU에서 2배 빠르다고 적었는데, Table 5에는 0.5x를 제외한 MobileNetV3이 없다. 그림에는 MobileNetV3-L의 1.0x와 1.5x가 있다. 두 점과 정확도가 같은 위치를 Conv-S와 Conv-M 사이에서 로그 보간해 비교하면, Figure 5에서도 MNv4는 Pixel 6 CPU에서 1.4~1.6배, EdgeTPU에서 1.3배 빠르다. 같은 묶음으로 보이는 Figure 6에서는 각각 1.2~1.4배, 1.1배이다.

### 식 1의 예측 오차

Figure 6의 13개 모델에 식 1을 직접 맞췄다. 층별 연산량과 바이트 수는 계산한 값을 쓰고, 계산 속도와 ridge point 두 값만 상대 오차가 최소가 되도록 정했다. 오차는 상대 오차의 제곱 평균 제곱근이다. 오른쪽 세 열은 모델마다 같은 고정 비용을 더한 경우이다.

| 기기 | Table 15의 R | 맞춘 R | 오차 (%) | 고정 비용 (ms) | 맞춘 R, 고정 비용 포함 | 오차 (%), 고정 비용 포함 |
|---|---|---|---|---|---|---|
| Pixel 6 CPU | 31.2 | 35 | 4.4 | -0.2 | 38 | 3.9 |
| S23 CPU | 39.7 | 43 | 6.4 | -0.2 | 47 | 5.6 |
| Pixel 4 DSP | 347.3 | 154 이상 | 24.2 | 1.2 | 154 이상 | 16.8 |
| Pixel 8 EdgeTPU | 433.8 | 130 | 36.6 | 0.7 | 60 | 6.1 |

CPU에서는 층의 크기만으로 지연 시간을 4~6% 오차로 예측한다. 논문이 맞춘 ridge point와도 가깝고 고정 비용은 필요하지 않다. EdgeTPU에서는 고정 비용 0.7 ms를 넣어야 맞는다. Figure 6에서 0.85 ms인 Conv-S는 시간의 80% 이상이 모델과 관계없는 비용이다. 부록 A에 적힌 탐색 목표는 Pixel 6 EdgeTPU에서 Conv-S 0.2 ms, Conv-M 0.6 ms인데 Table 5의 Pixel 8 값은 둘 다 0.5 ms 더 크다. 목표에는 고정 비용이 들어 있지 않은 것으로 보인다(추정).

이 차이는 모델의 비교에도 나타난다. 식 1로 예측한 속도의 배율과 Table 5의 배율이다.

| 비교 | 예측, R = 31 | Pixel 6 CPU | 예측, R ≥ 154 | Pixel 4 DSP | Pixel 8 EdgeTPU |
|---|---|---|---|---|---|
| MobileNetV2 / Conv-S | 1.93 | 2.08 | 2.17 | 1.62 | 1.00 |
| MobileNetV1 / Conv-S | 2.53 | 2.54 | 1.85 | 1.33 | 1.14 |
| MobileNetV2-2.0x / Conv-M | 1.21 | 1.22 | 1.52 | 0.95 | 1.00 |

CPU의 배율은 예측과 가깝다. 가속기에서는 예측보다 이득이 작다. Conv-M은 DSP와 EdgeTPU에서 MobileNetV2-2.0x보다 빠르지 않고, 비슷한 시간에 1.5%p 더 정확하다.

### COCO Object Detection (Table 6)

RetinaNet의 백본을 바꿔 384 해상도로 600 epoch을 학습한 결과이다.

| 백본 | AP | 연산량 (G) | 파라미터 (M) | Pixel 6 CPU (ms) |
|---|---|---|---|---|
| EfficientFormer-L1 | 29.5 | 6.54 | 12.77 | 84.3 |
| MobileNetV1-1.5x | 31.0 | 6.68 | 9.05 | 66.4 |
| MNv4-Conv-M | 32.6 | 5.06 | 9.79 | 51.3 |
| MobileNet Multi-AVG-1.5x | 32.7 | 5.42 | 9.51 | 58.1 |
| MobileNetV2-2.0x | 32.9 | 5.81 | 10.15 | 66.4 |
| MobileNetV3L-2.0x | 33.2 | 4.99 | 17.92 | 59.9 |
| MNv4-Hybrid-M | 34.0 | 5.62 | 11.15 | 60.5 |

Conv-M은 AP가 비슷한 Multi-AVG보다 시간이 12% 짧다. Hybrid-M은 MobileNetV3L-2.0x와 시간이 비슷하고 AP가 0.8 높다. 본문은 attention을 넣어 AP가 1.6 올랐다고 적었지만 표의 차이는 1.4이다.

### Distillation (Tables 7, 8)

Teacher는 EfficientNet-L2이고, 논문은 augmentation이 다른 데이터셋을 섞는 방법을 제안한다. D1은 ImageNet에 RandAugment, D2는 ImageNet에 강한 Mixup을 적용한 것이다. D3은 JFT에서 class마다 130K장씩 고른 데이터에 약한 RandAugment를 적용한 것이다. Student는 Conv-L이다.

| 데이터셋 | Top-1 (%), 400 epoch | Top-1 (%), 2,000 epoch |
|---|---|---|
| D1 | 83.8 | 미측정 |
| D2 (기존 방법) | 84.1 | 미측정 |
| D3 | 81.8 | 미측정 |
| D1 + D2 | 84.4 | 미측정 |
| D2 + D3 | 84.7 | 미측정 |
| D1 + D2 + D3 | 84.9 | 85.9 |

400 epoch에서 비교하면 ImageNet만 쓴 D1 + D2의 이득은 0.3%p이고, JFT까지 섞으면 0.8%p이다. 모델별 결과는 다음과 같다. 기존 방법으로 학습한 Conv-S는 논문에 없다.

| 모델 | ImageNet만 학습 (%) | 기존 distillation (%) | 제안 방법 (%) |
|---|---|---|---|
| Conv-S | 73.8 | 미측정 | 75.5 |
| Conv-M | 79.9 | 81.5 | 82.7 |
| Hybrid-M | 80.7 | 82.7 | 83.7 |
| Conv-L | 82.9 | 84.4 | 85.9 |
| Hybrid-L | 83.4 | 85.7 | 86.6 |

초록의 87%는 Hybrid-L을 JFT로 사전 학습한 뒤 이 방법을 적용한 값이다. JFT는 공개되지 않은 데이터이므로, 다른 모델과 비교할 때는 ImageNet만 학습한 값을 써야 한다.

## Ablation Study

구조 탐색 방법을 바꾼 두 실험이 있다. 먼저 탐색을 한 번에 한 경우와 두 단계로 나눈 경우이다(Table 3).

| 탐색 | 검증 정확도 (%) | 학습 정확도 (%) | Pixel 6 EdgeTPU (ms) |
|---|---|---|---|
| 1단계 | 81.26 | 74.64 | 3.85 |
| 2단계 | 81.48 | 78.24 | 3.67 |

두 단계로 나누면 정확도가 0.22%p 오르고 시간이 4.7% 줄어든다. 학습 정확도는 3.6%p 높아서, 더 짧은 시간에 용량이 큰 모델을 찾은 것으로 해석된다. 다음은 SuperNet을 학습하는 데이터를 바꾼 결과이다(Table 4).

| 탐색 데이터 | 검증 정확도 (%) | 학습 정확도 (%) | 연산량 (G) | 파라미터 (M) | Pixel 4 GPU (ms) | Pixel 6 CPU (ms) |
|---|---|---|---|---|---|---|
| ImageNet | 82.4 | 72.9 | 7.2 | 43.5 | 59.2 | 70.4 |
| JFT distillation | 82.3 | 74.0 | 6.2 | 34.4 | 51.0 | 67.3 |

정확도는 0.1%p 낮지만 파라미터가 21%, 연산량이 14% 작은 구조를 찾았다. 두 실험 모두 반복에 따른 편차를 보고하지 않아서, 0.1~0.2%p의 정확도 차이는 탐색의 우연일 수 있다.

## CPU에서 측정한 roofline

식 1이 실제 기기에서 얼마나 맞는지 확인했다. 여덟 모델을 블록 목록대로 만들어 임의의 가중치를 넣고, ONNX Runtime 1.20.1로 측정했다. CPU는 AVX-512를 지원하는 Xeon 2.1 GHz이고 스레드는 1개이다. INT8은 정적 양자화(QDQ 형식)이고 값은 중앙값이다.

| 모델 | FP32 (ms) | INT8 (ms) | INT8의 속도 배율 |
|---|---|---|---|
| MobileNetV1 | 9.86 | 4.72 | 2.1 |
| MobileNetV2 | 6.95 | 4.62 | 1.5 |
| MobileNetV2-2.0x | 21.17 | 10.37 | 2.0 |
| MobileNetV3-L | 8.15 | 7.14 | 1.1 |
| MobileNetV3-L-1.5x | 15.72 | 10.98 | 1.4 |
| MNv4-Conv-S | 4.24 | 2.75 | 1.5 |
| MNv4-Conv-M | 19.06 | 8.39 | 2.3 |
| MNv4-Conv-L | 99.13 | 36.62 | 2.7 |

MobileNetV3-L-1.5x는 Conv-M보다 FP32에서 시간이 18% 짧지만 INT8에서는 31% 길다. 연산별 시간을 보면 MobileNetV3-L은 INT8에서 40%를 합성곱이 아닌 연산에 쓴다. SE의 평균 풀링과 곱셈, hard-swish, 그 앞뒤의 자료형 변환이다. MNv4가 SE를 빼고 ReLU를 쓰는 이유가 CPU에서도 확인된다.

층별 시간을 기록해 처리 속도를 operational intensity에 따라 나눴다. MobileNetV1, V2, Conv-S, Conv-M의 합성곱과 FC 206개 층이고, intensity는 두 자료형을 비교하려고 모두 원소당 1바이트로 계산했다. 표의 값은 층별 속도의 중앙값이다.

| Intensity (MACs/byte) | 해당하는 층 | 층 수 | FP32 (GMAC/s) | INT8 (GMAC/s) |
|---|---|---|---|---|
| 2 미만 | FC, stride 2의 3×3 DW | 15 | 11 | 15 |
| 2~8 | 3×3 DW, stride 2의 5×5 DW | 51 | 23 | 15 |
| 8~16 | 5×5 DW, 채널이 적은 PW | 18 | 19 | 20 |
| 16~32 | PW, 각 모델의 첫 3×3 합성곱 | 15 | 49 | 115 |
| 32~64 | PW, 3×3 합성곱 1개 | 80 | 63 | 183 |
| 64 이상 | PW, 3×3 합성곱 2개 | 27 | 67 | 243 |

FP32는 intensity 32부터 속도가 거의 일정하고, INT8은 64를 넘어도 계속 오른다. MobileNetV3을 뺀 여섯 모델의 전체 시간에 식 1을 맞추면 ridge point는 원소당 23에서 64로, 최대 속도는 67 GMAC/s에서 221 GMAC/s로 커진다. 오차는 4.0%와 8.4%이다.

일반 합성곱은 평균 64 GMAC/s에서 167 GMAC/s로 빨라졌지만 DW는 21 GMAC/s에서 17 GMAC/s로 느려졌다. 그 결과 네 모델의 시간에서 DW가 차지하는 비중은 10%에서 28%로 커졌다. 같은 CPU라도 양자화하면 ridge point가 큰 기기에 가까워지는 것이다. DW의 속도는 라이브러리의 구현에 따라 달라지므로, 다른 실행 환경에서는 다시 측정해야 한다.

## 한계와 의문점

- 측정값의 일관성: Figure 1과 5의 비교 모델은 Table 5와 다른 값이다. Pareto 최적이라는 결론은 Table 5로도 유지되지만, MNv4와 비교 모델의 간격은 그림보다 표에서 작다.
- INT8 정확도: CPU와 가속기의 지연 시간은 INT8로 측정했지만 양자화한 모델의 정확도는 보고하지 않았다. 정확도와 지연 시간을 짝지은 그래프는 양자화로 정확도가 떨어지지 않는다고 가정한 것이다.
- Ridge point의 해석: Table 15의 347.3과 433.8은 모든 층이 메모리에 묶이는 구간의 값이어서, 이보다 작은 154를 넣어도 순위상관이 같다. 가속기의 실제 ridge point로 해석하기 어렵다.
- 가속기에서의 예측: 식 1은 층마다 입력과 출력을 모두 메모리에서 옮긴다고 가정한다. EdgeTPU처럼 칩 안에 메모리가 있으면 activation을 옮기지 않을 수 있다. 예측보다 이득이 작은 이유 중 하나로 보인다(추정).
- 확장 비율: 논문은 두 단계 모두 확장 비율을 4로 고정한다고 적었다. 그러나 Table 10의 Conv-S에는 2, 3, 4, 6이 섞여 있고 Conv-M에도 2와 6이 있다. 모두 4인 모델은 Conv-L과 Hybrid-L이다. 이 비율을 정한 방법은 설명이 없다.
- Hybrid-L의 activation: 논문은 GELU가 DSP에서 잘 지원되지 않는다며 ReLU 같은 단순한 구성 요소를 권하지만, 공식 코드의 Hybrid-L은 합성곱 블록에 GELU를 쓴다. 논문에는 이 차이가 적혀 있지 않다.
- 학습 설정: 공식 설정 파일의 Conv-L은 stochastic depth 0.2, Mixup과 CutMix 확률 0.2로 Table 9의 0.35, 0.3과 다르다. Hybrid-L의 설정 파일에는 top-1이 83.7%로 적혀 있고 논문은 83.4%이다.
- Distillation 설명: D1은 본문에서 ImageNet 500벌, Table 7에서 1,000벌로 다르게 적혀 있다.
- 비교 대상: 먼저 공개된 [RepViT](https://minukj1224.github.io/%EB%85%BC%EB%AC%B8%EB%A6%AC%EB%B7%B0/2024/03/29/RepViT/)와는 비교하지 않았다. RepViT 논문에서 M2.3은 22.9M, 4.5G로 83.3%이고 Conv-L은 32.4M, 6.4G로 82.9%이다. RepViT는 distillation을 쓴 값이고 측정 기기도 달라서 우열을 정하기는 어렵다.

## 실무 적용 시 고려사항

- Ridge point 측정: 대상 기기에서 모델 몇 개의 지연 시간을 재고 식 1을 맞추면 후보 모델을 실행하지 않고 걸러낼 수 있다. 위의 CPU에서는 모델 6개로 맞췄을 때 오차가 4~8%였다. 가속기에서는 고정 비용 항을 함께 넣어야 한다.
- 자료형: 배포할 자료형으로 측정해야 한다. 위의 CPU에서 MobileNetV1은 FP32로 MobileNetV2보다 42% 느렸지만 INT8에서는 차이가 2%였다.
- 작은 모델의 FC: Conv-S는 파라미터의 67%가 마지막 두 FC이다. 검출이나 분할의 백본으로 쓰면 이 층이 빠져 3.7M에서 1.2M로 줄어든다. Class가 적은 분류에 쓸 때도 960×1280 층이 필요한지 먼저 확인하는 것이 좋다.
- 블록 선택: 가속기에 배포할 때 해상도가 높은 stage에서는 PW로 채널을 늘리는 대신 Fused IB를, 채널이 많은 마지막 stage에서는 FFN과 ConvNext를 쓰는 것이 바이트 수가 적다.
- DSP: Hybrid 모델은 Hexagon DSP에서 실행되지 않았다. 여러 기기에 같은 모델을 배포한다면 Conv 모델을 고르는 편이 안전하다.

UIB 블록을 만들고 식 1의 예측 시간을 계산하는 코드이다. 출력은 앞의 비용 표에서 연산량과 예측 시간의 열과 같다.

```python
import torch
from torch import nn


class UIB(nn.Module):
    """k1: expansion 앞 DW의 kernel, k2: 뒤 DW의 kernel. 0이면 뺀다."""

    def __init__(self, cin, cout, k1=0, k2=3, s=1, e=4):
        super().__init__()
        c, m = int(cin * e), []

        def conv(i, o, k=1, s=1, g=1, act=False):
            m.append(nn.Conv2d(i, o, k, s, k // 2, groups=g, bias=False))
            m.append(nn.BatchNorm2d(o))
            if act:
                m.append(nn.ReLU())

        if k1:
            conv(cin, cin, k1, g=cin)
        conv(cin, c, act=True)
        if k2:
            conv(c, c, k2, s, c, act=True)
        conv(c, cout)
        self.body, self.skip = nn.Sequential(*m), s == 1 and cin == cout

    def forward(self, x):
        return x + self.body(x) if self.skip else self.body(x)


def roofline(model, x, rp):
    """식 1의 예측 시간. INT8 기준이고 단위는 MAC 하나의 시간이다."""
    t, hooks = [], []

    def hook(m, i, o):
        w, out = m.weight.numel(), o[0].numel()
        macs = w * out // m.weight.shape[0]
        t.append(max(macs, rp * (w + i[0][0].numel() + out)))

    for m in model.modules():
        if isinstance(m, (nn.Conv2d, nn.Linear)):
            hooks.append(m.register_forward_hook(hook))
    with torch.no_grad():
        model.eval()(x)
    for h in hooks:
        h.remove()
    return sum(t)


x = torch.randn(1, 160, 16, 16)
kinds = [(0, 0), (3, 0), (0, 3), (3, 3)]  # FFN, ConvNext, IB, ExtraDW
for rp in (0, 31, 200):
    t = [roofline(UIB(160, 160, *k), x, rp) for k in kinds]
    print(rp, [round(v / t[0], 2) for v in t])
# 0 [1.0, 1.01, 1.03, 1.04]
# 31 [1.0, 1.05, 1.2, 1.25]
# 200 [1.0, 1.14, 1.54, 1.68]
```

## 결론

MobileNetV4는 기기의 차이를 계산 속도와 메모리 대역폭의 비율 하나로 정리하고, 이 비율이 달라져도 느려지지 않도록 블록과 배치를 정한 모델이다. 층별로 계산해 보면 앞쪽의 Fused IB, DW의 위치, MQA의 선택이 모두 이 기준으로 설명된다. CPU의 지연 시간은 식 1만으로 4~6% 오차로 예측되었고, Table 5에서 MNv4는 31개 측정값 중 30개가 Pareto front에 있었다.

수치는 조심해서 읽어야 한다. Table 5의 파라미터와 연산량은 비교 모델과 단위가 다르고, 그림의 비교 모델은 표보다 느린 값이며, 39%와 87%에는 본문을 읽어야 알 수 있는 조건이 있다. 가속기에서는 고정 비용 때문에 예측만큼 빨라지지 않으므로, 모델을 고를 때는 대상 기기와 자료형으로 직접 측정해야 한다.
