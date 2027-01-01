---
layout: post
title: "[논문리뷰] EfficientViM: Efficient Vision Mamba with Hidden State Mixer based State Space Duality"
date: 2025-12-05 19:18:00 +0900
categories:
  - 논문리뷰
tags:
  - Model Architecture
  - Mamba
  - Efficient Model
  - CVPR 2025
excerpt: "EfficientViM 논문 리뷰. SSD 층의 channel mixing을 이미지 token이 아니라 hidden state에서 계산하는 경량 백본 논문으로, 수식 유도와 공식 코드의 연산량, 지연 시간을 확인한 내용을 함께 정리했다."
math: true
---

> CVPR 2025. [[논문 링크](https://arxiv.org/abs/2411.15241)] [[Github](https://github.com/mlvlab/EfficientViM)]  
> 저자: Sanghyeok Lee, Joonmyung Choi, Hyunwoo J. Kim (Korea University, KAIST)  
> 출판일: 2024년 11월 22일 (arXiv)  
> 리뷰 기준: arXiv v2 (2025년 3월 22일), 공식 코드 2025년 4월 22일 버전

## 소개

Mamba를 비전에 적용한 모델은 token 수에 비례하는 연산량으로 이미지 전체의 정보를 섞는다. 그런데도 실제 속도는 잘 만든 CNN이나 attention 기반 경량 모델보다 느린 경우가 많다. EfficientViM은 Mamba2의 SSD(state space duality) 층에서 실행 시간이 긴 부분을 찾아 구조를 바꾼 경량 백본이다.

핵심은 계산하는 위치를 바꾸는 것이다. SSD 층은 token $$L$$개의 정보를 hidden state $$N$$개로 모았다가 다시 token으로 나눠 준다. 기존 층은 채널을 섞는 선형층과 gating을 token마다 계산한다. 논문은 이 계산을 hidden state로 옮기고 HSM-SSD(hidden state mixer based SSD)라고 부른다. $$N$$이 $$L$$보다 작으면 선형층의 연산이 그만큼 줄어든다. 여기에 stage마다 hidden state로 분류 logit을 만들어 더하는 multi-stage fusion과, 메모리 접근을 줄이는 single-head 구조를 더했다.

ImageNet-1K에서 EfficientViM-M2는 RTX 3090 기준 초당 17,005장을 처리하면서 75.8%의 정확도를 얻는다. 공식 저장소의 가중치는 Google Drive에 있어 이 글에서는 내려받지 않았고, 모델을 다시 학습하지도 않았다. 공식 코드의 층 구성에서 연산량을 직접 세고, token mixer를 따로 구현해 구조적 성질과 CPU 지연 시간을 확인했다. 확인한 내용은 다음과 같다.

1. 입력 선형층을 집계 뒤로 옮기는 것은 등식이고, 근사는 gate와 출력 선형층에만 있다. 근사하면서 잃는 것은 위치마다 다른 gate이다.
2. 출력 특징의 rank는 상태 수를 넘지 못한다. 직접 구현해 계산한 값은 세 stage에서 49, 25, 9였다.
3. 상태의 중요도에 더하는 학습 매개변수는 출력에 영향을 주지 않는다. Softmax에서 약분되어 gradient가 항상 0이다.
4. LayerScale의 계수가 sigmoid를 거치므로 학습을 시작할 때의 비율은 0.5이다. 마지막 BatchNorm을 0에서 시작하는 설정도 코드에서는 적용되지 않는다.
5. 학습 기간을 300 epoch로 맞추면 SHViT와의 정확도 차이는 0~0.2%p이다. 초록의 0.7%는 450 epoch와 300 epoch를 비교한 값이다.
6. NC-SSD로 바꾸면 FLOPs는 7.6% 늘지만 이미지 한 장의 시간은 74% 늘어난다. FLOPs만으로는 속도를 예측할 수 없다.
7. Ablation의 NC-SSD와 attention 모델에는 multi-stage fusion이 빠져 있다. 조건을 맞추면 근사로 잃는 정확도는 1.1%p와 1.0%p이다.

## SSM에서 HSM-SSD까지 (식 1~11)

### SSM과 SSD (식 1~3)

State space model은 입력 $$x(t)$$를 hidden state $$h(t)$$에 누적하고, hidden state에서 출력 $$y(t)$$를 읽는다.

$$
h'(t) = \hat A h(t) + \hat B x(t), \qquad y(t) = \hat C h(t)
$$

Mamba는 이 식을 이산화하고, $$\hat B$$, $$C$$, $$\Delta$$를 입력에서 선형층으로 만든다. Token이 $$L$$개, 채널이 $$D$$개, 상태가 $$N$$개일 때 $$\hat B, C \in \mathbb R^{L \times N}$$이고 $$\Delta \in \mathbb R^{L}$$이다.

$$
h_t = A_t h_{t-1} + B_t^{\top} x_t, \qquad y_t = C_t h_t, \qquad
A_t = e^{\Delta_t \hat A}, \quad B_t \approx \Delta_t \hat B_t
$$

Mamba2는 $$\hat A$$를 스칼라로 단순화했다. 그러면 점화식을 행렬 하나의 곱으로 쓸 수 있고, 이 관계를 SSD라고 부른다.

$$
y = \big(M \odot (C B^{\top})\big)\,x, \qquad
M_{ij} = \begin{cases} \prod_{k=j+1}^{i} a_k & i \gt j \\ 1 & i = j \\ 0 & i \lt j \end{cases}
$$

$$C B^{\top}$$는 attention의 query와 key의 곱에 해당하고, $$M$$은 softmax 대신 쓰는 가중치이다. $$M$$이 하삼각행렬이므로 각 token은 앞 순서의 token만 볼 수 있다. 문장에는 맞지만 순서가 없는 이미지에는 맞지 않는 제약이다.

### Non-causal SSD (식 4)

VSSD는 인과 제약을 없애고 $$M_{ij} = a_j$$로 바꾸었다. 모든 출력 token이 같은 가중치를 쓰므로 계산이 두 단계로 나뉜다.

$$
h = (a\mathbf 1_N^{\top} \odot B)^{\top} x = \sum_{i=1}^{L} a_i B_i^{\top} x_i, \qquad y = C h
$$

첫 단계는 모든 token을 중요도 $$a_i$$와 $$B_i$$로 가중해 상태 $$N$$개로 모으고, 둘째 단계는 token마다 $$C_i$$로 상태를 섞어 출력을 만든다. $$h \in \mathbb R^{N \times D}$$는 모든 token이 공유한다. Softmax가 없는 linear attention에 token별 가중치 $$a$$를 곱한 것과 같은 식이다.

### 비용이 큰 부분 (식 5~9)

실제 NC-SSD 층은 식 4의 앞뒤로 선형층과 depthwise convolution이 붙는다.

$$
\begin{aligned}
\hat B, C, \Delta, x, z &= \text{Linear}(x_{\text{in}}) \\
a, B &= \text{Discretization}(\hat a, \hat B, \Delta) \\
B, C, x &:= \text{DWConv}(B, C, x) \\
y &= \text{NC-SSD}(x, a, B, C) \\
x_{\text{out}} &= \text{Linear}(y \odot \sigma(z))
\end{aligned}
$$

$$x$$, $$z$$, $$x_{\text{out}}$$을 만드는 선형층은 각각 $$D \times D$$ 행렬을 token $$L$$개에 곱하므로 합이 $$3LD^2$$이다. $$\hat B$$와 $$C$$를 만들고 식 4를 계산하는 비용은 $$4LND$$이다. 두 비용의 비는 $$3D/4N$$이다. EfficientViM-M2의 마지막 stage처럼 $$D = 512$$, $$N = 9$$이면 선형층이 43배 크다. 논문이 선형층을 병목으로 지목한 근거이다.

### Hidden state에서 계산하기 (식 10, 11)

Depthwise convolution을 빼고 $$x = x_{\text{in}} W_{\text{in}}$$이라고 쓰면, 행렬곱의 결합법칙으로 선형층을 뒤로 미룰 수 있다.

$$
h = (a\mathbf 1_N^{\top} \odot B)^{\top}(x_{\text{in}} W_{\text{in}})
= \big((a\mathbf 1_N^{\top} \odot B)^{\top} x_{\text{in}}\big) W_{\text{in}} = h_{\text{in}} W_{\text{in}}
$$

Token을 먼저 모으고 나중에 채널을 섞어도 결과가 같다. 이 단계는 근사가 아니라 등식이고, 비용은 $$LD^2$$에서 $$ND^2$$로 줄어든다.

Gating과 출력 선형층에는 이 방법을 그대로 쓸 수 없다. $$\sigma(z)$$가 token마다 다른 비선형 함수이기 때문이다. 논문은 같은 연산 $$f$$를 $$h$$에 적용하는 것으로 근사한다.

$$
x_{\text{out}} = \big(Ch \odot \sigma(x_{\text{in}} W_z)\big) W_{\text{out}}
\approx C\big((h \odot \sigma(h_{\text{in}} W_z)) W_{\text{out}}\big) = C f(h)
$$

### 근사에서 달라지는 것

두 식의 차이를 $$i$$번째 token에 대해 쓰면 무엇을 잃는지 알 수 있다. $$z_i$$는 token의 gate 입력, $$\tilde z_n$$은 상태의 gate 입력이다.

$$
\begin{aligned}
(Ch)_i \odot \sigma(z_i) &= \sum_{n=1}^{N} C_{in}\, h_n \odot \sigma(z_i) \\
\big(C(h \odot \sigma(\tilde z))\big)_i &= \sum_{n=1}^{N} C_{in}\, h_n \odot \sigma(\tilde z_n)
\end{aligned}
$$

첫째 식에서 둘째 식을 빼면 다음과 같다.

$$
e_i = \sum_{n=1}^{N} C_{in}\, h_n \odot \big(\sigma(z_i) - \sigma(\tilde z_n)\big)
$$

NC-SSD의 gate는 위치마다 다른 채널을 고를 수 있지만 HSM-SSD의 gate는 상태마다 하나이다. 위치 $$i$$에서만 필요한 채널을 켜거나 끄는 기능이 사라진다. 차이가 0이 되려면 $$C_{in}$$이 0이 아닌 모든 상태에서 두 gate가 같아야 한다. 논문의 Proposition 1은 $$N = L$$이고 $$C$$가 대각행렬이면 두 식이 같다고 증명한다. Token 하나에 상태 하나가 대응해 $$\tilde z_i = z_i$$가 되는 경우이다. 논문도 입력에서 만든 $$C$$가 실제로 대각행렬이 되는 일은 없으므로, 이 명제는 두 연산의 관계를 이해하기 위한 것이라고 적었다.

출력의 rank에서도 같은 차이가 나타난다. $$x_{\text{out}} = C f(h)$$에서 $$C$$는 $$L \times N$$ 행렬이므로 다음이 성립한다.

$$
\text{rank}(x_{\text{out}}) \le N
$$

출력의 모든 채널은 $$C$$의 열 $$N$$개, 즉 $$N$$장의 공간 지도를 섞은 것이다. NC-SSD는 token마다 다른 gate를 곱하므로 이런 제한이 없다. 이 층을 무작위 가중치로 직접 구현해 계산하니 세 stage의 크기에서 출력의 rank는 상태 수와 같은 49, 25, 9였다.


## HSM-SSD 층의 구조 (식 14)

### 상태마다 다른 중요도

기존 SSD 계열은 multi-head를 쓴다. Head마다 중요도 $$a$$를 따로 두어 서로 다른 token에 주목하게 하는 방식이다. 논문은 multi-head에 필요한 reshape와 복사가 실행 시간의 4분의 1 가까이를 차지한다고 보고 single-head로 바꾸었다. 대신 중요도를 상태마다 따로 둔다. $$\Delta \in \mathbb R^{L \times N}$$, $$\hat a \in \mathbb R^{N}$$으로 만든 $$A \in \mathbb R^{L \times N}$$을 쓰고, 모으는 식은 다음과 같이 바뀐다.

$$
h_{\text{in}} = (A \odot B)^{\top} x_{\text{in}}
$$

공식 코드의 순서를 정리하면 다음과 같다. 입력 $$x_{\text{in}}$$은 channel 방향으로 LayerNorm을 거친 token이다.

1. 1×1 합성곱 하나로 $$B$$, $$C$$, $$\Delta$$를 만들고(출력 $$3N$$채널) 3×3 depthwise convolution을 적용한다.
2. $$\Delta$$에 학습하는 벡터를 더하고 token 방향으로 softmax를 적용해 $$A$$를 만든다.
3. $$(A \odot B)^{\top} x_{\text{in}}$$으로 상태 $$N$$개를 모은다.
4. 상태에 1×1 합성곱을 적용해 $$h$$와 $$z$$를 만들고, $$h \odot \text{SiLU}(z) + D_s h$$를 계산한 뒤 출력 선형층을 적용한다. $$D_s$$는 학습하는 스칼라이고 초기값은 1이다.
5. $$C$$를 곱해 token으로 되돌린다.

4번의 $$D_s h$$는 논문의 식과 Algorithm 1에 없는 항이다. Gate가 0에 가까워도 상태의 값이 일부 지나가게 한다.

### 결과에 영향을 주지 않는 매개변수

논문은 중요도를 만들 때 학습하는 $$\hat a$$를 쓴다고 설명한다. 코드에서는 2번 단계가 여기에 해당한다. 상태 $$n$$의 학습 매개변수를 $$\alpha_n$$이라고 쓰면 코드가 계산하는 값은 다음과 같다.

$$
A_{ln} = \frac{e^{\Delta_{ln} + \alpha_n}}{\sum_{l'=1}^{L} e^{\Delta_{l'n} + \alpha_n}}
= \frac{e^{\alpha_n} e^{\Delta_{ln}}}{e^{\alpha_n} \sum_{l'=1}^{L} e^{\Delta_{l'n}}}
= \frac{e^{\Delta_{ln}}}{\sum_{l'=1}^{L} e^{\Delta_{l'n}}}
$$

Softmax를 token 방향으로 적용하는데 $$\alpha_n$$은 모든 token에 같은 값을 더하므로 분자와 분모에서 사라진다. 출력은 $$\alpha_n$$과 관계가 없고 gradient는 항상 0이다. 직접 구현한 층에서 64비트로 계산한 $$\alpha$$의 gradient는 $$10^{-20}$$보다 작았고, $$\alpha$$를 임의의 값으로 바꿔도 출력의 차이는 $$10^{-15}$$보다 작았다.

원래 구조인 VSSD의 코드는 $$\hat a$$를 더하지 않고 곱한다. 중요도는 $$\text{softplus}(\Delta + b)\cdot e^{\alpha}$$이고 softmax도 쓰지 않으므로 $$\alpha$$가 head마다 크기를 정한다. EfficientViM이 softmax로 바꾸면서 이 매개변수의 역할이 없어진 것으로 보인다(추정). 개수가 적어 속도나 정확도에 미치는 영향은 없지만, 직접 구현하거나 다른 프레임워크로 옮길 때는 빼도 된다.

Softmax에는 다른 효과도 있다. 상태마다 가중치의 합이 1이므로 $$h_{\text{in}}$$은 token의 합이 아니라 $$B$$로 가중한 평균이다. 입력 해상도가 바뀌어 $$L$$이 늘어도 상태의 크기가 비례해서 커지지 않는다. 식 4의 합을 그대로 쓰면 해상도를 224×224에서 512×512로 올릴 때 더하는 token이 196개에서 1,024개로 5.2배가 되어 상태의 크기도 커진다.

## 전체 구조 (식 12, 13)

### 블록과 stage

Stem은 stride 2인 3×3 합성곱 네 층으로 해상도를 16분의 1로 줄인다. 224×224 입력이면 세 stage의 해상도는 14×14, 7×7, 4×4이다. 블록 하나는 depthwise convolution, HSM-SSD, depthwise convolution, FFN 순서이고 FFN의 확장 비율은 4이다. LayerNorm은 HSM-SSD 앞에만 쓰고 나머지는 모두 BatchNorm이다.

| 모델 | 블록 수 | 채널 | 상태 수 | 입력 |
|---|---|---|---|---|
| M1 | 2, 2, 2 | 128, 192, 320 | 49, 25, 9 | 224×224 |
| M2 | 2, 2, 2 | 128, 256, 512 | 49, 25, 9 | 224×224 |
| M3 | 2, 2, 2 | 224, 320, 512 | 49, 25, 9 | 224×224 |
| M4 | 3, 4, 2 | 224, 320, 512 | 64, 32, 16 | 256×256 |

각 층의 잔차 연결은 학습하는 비율로 입력과 출력을 섞는다. 논문은 LayerScale이라고 부르지만 코드의 식은 원래의 LayerScale과 다르다.

$$
x_{\text{out}} = (1 - \sigma(\alpha))\,x + \sigma(\alpha)\,g(x)
$$

$$\alpha$$의 초기값은 LayerScale에서 흔히 쓰는 $$10^{-4}$$이다. 원래의 LayerScale은 이 값을 그대로 곱해 학습 초기에 층의 영향을 거의 없앤다. 여기서는 sigmoid를 거치므로 시작할 때의 비율이 0.5이다. 블록 하나에 이런 연결이 네 번 있으므로, 블록 2개로 된 stage를 지나면 stage의 입력이 그대로 전달되는 비율은 $$0.5^8 = 1/256$$이다. 블록을 더 깊게 쌓으면 이 비율은 지수적으로 줄어든다.

초기화에도 확인할 점이 있다. Depthwise convolution과 FFN의 마지막 BatchNorm은 가중치를 0에서 시작하도록 `bn_weight_init=0`으로 지정되어 있다. 그런데 모델을 만드는 마지막 단계에서 호출하는 `_init_weights`가 모든 BatchNorm의 가중치를 다시 1로 바꾼다. 공식 코드로 학습을 시작하면 0에서 시작하는 초기화는 적용되지 않는다.

### Multi-stage hidden state fusion

각 stage의 마지막 블록이 만든 상태 $$h^{(s)}$$를 평균해 특징 벡터를 만들고, LayerNorm과 선형 분류기를 적용해 logit $$z^{(s)}$$를 얻는다. 마지막 특징 지도에서 얻은 원래 logit $$z^{(0)}$$까지 네 개를 학습하는 비율로 더한다.

$$
\hat h^{(s)} = \frac{1}{N}\sum_{i=1}^{N} h^{(s)}_i, \qquad
z = \sum_{s=0}^{S} \hat\beta^{(s)} z^{(s)}, \qquad
\hat\beta^{(s)} = \frac{e^{\beta^{(s)}}}{\sum_{i=0}^{S} e^{\beta^{(i)}}}
$$

상태는 token 방향의 평균이므로 이 분류기는 가중치를 학습하는 global average pooling과 비슷하다. 얕은 층에 분류 loss가 직접 전달되는 deep supervision의 효과도 있다. 분류기가 세 개 늘어 M2에서 매개변수가 0.90M 늘어나지만 연산은 0.9M 늘어나는 데 그친다.

### 연산량의 분포

공식 코드의 층 구성에서 매개변수와 곱셈-덧셈 수를 직접 세면 다음과 같다. 매개변수는 네 모델 모두 논문의 표와 반올림한 값까지 같다. 연산량은 논문보다 0.5~1.1% 적은데, 논문이 쓴 fvcore는 정규화 층의 연산도 더하기 때문이다.

| 모델 | 매개변수 | 전체 연산 | Stem | HSM-SSD | FFN | Downsampling | HSM-SSD의 비율 |
|---|---|---|---|---|---|---|---|
| M1 | 6.68M | 236.4M | 48.8M | 31.6M | 106.5M | 47.2M | 13.4% |
| M2 | 13.90M | 352.2M | 48.8M | 45.6M | 169.9M | 84.9M | 12.9% |
| M3 | 16.60M | 651.7M | 142.2M | 71.0M | 304.7M | 129.7M | 10.9% |
| M4 | 19.61M | 1105.0M | 185.8M | 164.4M | 585.1M | 163.2M | 14.9% |

M2에서 HSM-SSD가 차지하는 연산은 45.6M으로 전체의 13%이다. FFN이 48%, stage 사이의 downsampling이 24%, stem이 14%를 쓴다. Token mixer의 연산은 이미 적기 때문에 여기서 연산을 더 줄여도 전체 FLOPs에 미치는 영향은 작다. 속도의 차이가 어디에서 오는지는 ablation에서 다시 확인한다.

## 실험 결과

### ImageNet-1K 분류

처리량은 RTX 3090에서 batch size 256으로 측정한 값이다. 논문의 Table 3에서 정확도가 비슷한 모델을 골라 정리했다. EfficientViM은 300 epoch와 450 epoch의 정확도를 함께 적었다.

| 모델 | Epoch | 처리량(장/초) | Top-1(%) | 매개변수 | FLOPs |
|---|---|---|---|---|---|
| MobileNetV3-L 0.75 | 600 | 10,846 | 73.3 | 4.0M | 155M |
| SHViT-S1 | 300 | 19,868 | 72.8 | 6.3M | 241M |
| EfficientViM-M1 | 300 / 450 | 20,731 | 72.9 / 73.5 | 6.7M | 239M |
| MobileNetV3-L 1.0 | 600 | 9,493 | 75.2 | 5.4M | 217M |
| FastViT-T8 | 300 | 4,365 | 75.6 | 3.6M | 705M |
| SHViT-S2 | 300 | 15,899 | 75.2 | 11.4M | 366M |
| EfficientViM-M2 | 300 / 450 | 17,005 | 75.4 / 75.8 | 13.9M | 355M |
| EfficientViT-M5 | 300 | 11,105 | 77.1 | 12.4M | 522M |
| SHViT-S3 | 300 | 11,873 | 77.4 | 14.2M | 601M |
| EfficientViM-M3 | 300 / 450 | 11,952 | 77.6 / 77.9 | 16.6M | 656M |
| FastViT-T12 | 300 | 2,741 | 79.1 | 6.8M | 1419M |
| SHViT-S4 | 300 | 8,024 | 79.4 | 16.5M | 986M |
| EfficientViM-M4 | 300 / 450 | 8,170 | 79.4 / 79.6 | 19.6M | 1111M |

MobileNetV3, FastViT와 비교하면 차이가 크다. FLOPs가 가장 적은 MobileNetV3보다 M1과 M2가 1.8~1.9배 빠르다. 가장 가까운 경쟁 모델은 single-head attention을 쓰는 SHViT이다. 초록은 SHViT보다 최대 0.7% 높다고 적었는데, 이 값은 450 epoch를 학습한 M1과 300 epoch를 학습한 SHViT-S1의 차이이다. 학습 기간을 300 epoch로 맞추면 차이가 줄어든다.

| 비교 | 정확도 차이 (300 epoch) | 정확도 차이 (450 epoch) | 처리량 차이 |
|---|---|---|---|
| M1과 SHViT-S1 | +0.1 | +0.7 | +4.3% |
| M2와 SHViT-S2 | +0.2 | +0.6 | +7.0% |
| M3와 SHViT-S3 | +0.2 | +0.5 | +0.7% |
| M4와 SHViT-S4 | 0.0 | +0.2 | +1.8% |

같은 조건에서는 정확도가 0~0.2%p, 속도가 1~7% 앞선다. 비슷하거나 조금 나은 수준이다. Attention을 쓰지 않고도 SHViT와 같은 수준의 속도와 정확도를 얻었다는 점에 의미가 있다.

### 비전 Mamba와의 비교

같은 Mamba 계열과 비교하면 속도 차이가 분명하다(Table 4).

| 모델 | 처리량(장/초) | Top-1(%) | 매개변수 | FLOPs |
|---|---|---|---|---|
| Vim-T | 1,612 | 76.1 | 7.1M | 1500M |
| LocalVim-T | 593 | 76.2 | 8.0M | 1500M |
| EfficientVMamba-T | 2,763 | 76.5 | 6.0M | 800M |
| MSVMamba-N | 2,060 | 77.3 | 6.9M | 864M |
| EfficientVMamba-S | 1,350 | 78.7 | 11.0M | 1300M |
| MSVMamba-M | 1,527 | 79.8 | 11.9M | 1507M |
| EfficientViM-M2 | 17,005 | 75.8 | 13.9M | 355M |
| EfficientViM-M4 | 8,170 | 79.6 | 19.6M | 1111M |

M4는 MSVMamba-M보다 정확도가 0.2 낮고 5.4배 빠르다. FLOPs의 차이는 1.4배뿐이므로 나머지는 순차 scan이 없는 구조에서 나온 것으로 보인다(추정). 매개변수는 EfficientViM이 가장 많다.

본문의 설명과 표가 다른 곳이 있다. 본문은 M4가 MSVMamba-N과 EfficientVMamba-S보다 3.1%, 2.3% 높다고 썼지만 표의 값으로 계산한 차이는 2.3과 0.9이다.

### 고해상도와 dense prediction

COCO와 ADE20K에서는 512×512 입력으로 백본의 지연 시간을 측정했다(Table 6, 7).

| 백본 | 지연 시간(ms) | Mask R-CNN box / mask AP | RetinaNet AP | Semantic FPN mIoU |
|---|---|---|---|---|
| FastViT-SA12 | 1.63 | 38.9 / 35.9 | | 38.0 |
| EdgeViT-XXS | 0.94 | | 38.7 | 39.7 |
| SHViT-S4 | 0.52 | 39.0 / 35.9 | 38.8 | |
| EfficientViM-M4 | 0.45 | 39.3 / 35.8 | 38.8 | 41.3 |

빈칸은 논문의 표에 없는 조합이다. SHViT-S4보다 지연 시간이 13% 짧고 AP는 비슷하다. 본문에는 SHViT-S4보다 0.7 ms 줄었다고 되어 있지만 표의 값은 0.52 ms와 0.45 ms이므로 0.07 ms가 맞다. ADE20K에는 SHViT의 결과가 없다.

저장소에는 이 실험의 로그가 있다. RetinaNet은 AP 38.8, Semantic FPN은 mIoU 41.29로 논문과 같다. Mask R-CNN 로그는 box AP 39.7, mask AP 36.4로 논문의 39.3과 35.8보다 높다. 2025년 4월에 공개하면서 다시 학습한 결과로 보인다(추정).

해상도가 커질수록 차이가 벌어진다. 512×512로 fine-tuning한 M4는 초당 2,452장을 처리해 SHViT-S4보다 16% 빠르고 정확도는 81.9%로 0.1 낮다(Table B). 상태의 수를 고정하면 선형층의 비용 $$3ND^2$$이 해상도와 관계없이 일정하기 때문이다. M2의 층 구성에서 token mixer의 연산만 계산하면 다음과 같다.

| 입력 | Token 수 (stage 1, 2, 3) | HSM-SSD | NC-SSD | Self-attention |
|---|---|---|---|---|
| 224×224 | 196, 49, 16 | 45.6M | 78.2M | 107.6M |
| 512×512 | 1024, 256, 64 | 115.4M | 376.6M | 1,015M |
| 1024×1024 | 4096, 1024, 256 | 375.4M | 1,506M | 11,409M |

NC-SSD와의 차이는 224×224에서 1.7배이고 1024×1024에서 4.0배이다. 대신 상태 하나가 맡는 token이 늘어난다. 첫 stage의 상태 49개는 224×224에서 token 196개의 4분의 1이지만 1024×1024에서는 token 4,096개의 1.2%이다. 출력의 rank는 여전히 49 이하이므로, 고해상도에서 세밀한 위치 정보는 depthwise convolution과 잔차 연결이 맡아야 한다.

### CPU와 모바일

논문의 부록에는 GPU가 아닌 환경의 지연 시간도 있다(Table E). CPU는 EPYC 7742에서 batch size 16, 모바일은 iPhone 16에서 CoreML로 측정했다.

| 모델 | GPU | CPU | 모바일 | Top-1(%) |
|---|---|---|---|---|
| EfficientMod-XS | 0.19 ms | 33.1 ms | 0.9 ms | 78.3 |
| MobileFormer-508M | 0.22 ms | 29.7 ms | 2.1 ms | 79.3 |
| MobileOne-S4 | 0.33 ms | 79.9 ms | 1.0 ms | 79.4 |
| SHViT-S4 | 0.12 ms | 27.4 ms | 0.9 ms | 79.4 |
| EfficientViM-M4 | 0.12 ms | 32.1 ms | 1.0 ms | 79.6 |

CPU에서는 SHViT-S4의 지연 시간이 15% 짧고, MobileFormer-508M도 M4보다 빠르다. 논문은 입력을 2048×2048로 키우면 이전 방법보다 지연 시간이 iPhone 16에서 58%, CPU에서 20% 이상 짧아진다고 보고한다(Figure D). EfficientViM의 속도 이점은 주로 GPU와 고해상도 입력에서 나타난다.

논문의 표는 모델 전체의 시간이므로 token mixer의 차이는 따로 측정했다. M2의 세 stage 크기로 HSM-SSD, NC-SSD, self-attention을 구현해 ONNX로 변환하고, ONNX Runtime에서 스레드 1개와 batch size 1로 실행했다. NC-SSD는 VSSD의 공식 코드를 참고했고 self-attention은 head마다 채널이 64개인 구조이다. 표의 값은 stage마다 750번씩 실행한 중앙값을 블록 2개씩 합한 것이며, 두 번 반복한 결과의 차이는 3% 이내였다.

| 입력 | HSM-SSD | NC-SSD | Self-attention |
|---|---|---|---|
| 224×224 | 2.2 ms | 3.4 ms (1.6배) | 3.1 ms (1.4배) |
| 512×512 | 4.6 ms | 11.5 ms (2.5배) | 21.0 ms (4.6배) |

CPU에서도 HSM-SSD가 가장 빠르고 해상도가 커질수록 차이가 벌어진다. 다만 시간의 비는 앞에서 계산한 연산량의 비(224×224에서 1.7배와 2.4배, 512×512에서 3.3배와 8.8배)보다 작다. 224×224에서 token mixer를 바꿔 줄일 수 있는 시간은 이미지 한 장에 1 ms 정도이다.

## Ablation Study

M2를 기준으로 300 epoch를 학습한 결과이다(Table 9, C). 처리량의 역수로 이미지 한 장의 시간을 계산해 함께 적었다.

| 구성 | 처리량(장/초) | 장당 시간 | Top-1(%) | 매개변수 | FLOPs |
|---|---|---|---|---|---|
| 기본 (HSM-SSD) | 17,005 | 58.8 μs | 75.4 | 13.9M | 355M |
| NC-SSD | 9,786 | 102.2 μs | 76.2 | 13.0M | 382M |
| Self-attention | 13,038 | 76.7 μs | 76.1 | 13.6M | 416M |
| Multi-head | 15,703 | 63.7 μs | 75.5 | 13.9M | 352M |
| 상태마다 같은 중요도 | 17,081 | 58.5 μs | 75.2 | 13.9M | 352M |
| Fusion에 특징 지도 사용 | 17,041 | 58.7 μs | 75.3 | 13.4M | 355M |
| Fusion 없음 | 17,317 | 57.7 μs | 75.1 | 13.0M | 354M |
| 상태 수 9, 25, 49 | 16,476 | 60.7 μs | 75.4 | 14.0M | 407M |
| 상태 수 25, 25, 25 | 16,991 | 58.9 μs | 75.2 | 13.9M | 373M |

### FLOPs로 설명되지 않는 시간

HSM-SSD를 NC-SSD로 바꾸면 FLOPs는 7.6% 늘어나는 데 비해 장당 시간은 74% 늘어난다. 늘어난 27M의 연산이 나머지 연산과 같은 속도로 처리된다면 4.5 μs가 늘어야 하는데 실제로는 43.4 μs가 늘었다. Multi-head는 FLOPs가 오히려 0.8% 적은데도 8.3% 느리다. 선형층의 비용이 병목이라는 설명만으로는 이 차이를 설명할 수 없다. NC-SSD에는 channel $$D$$개 전체에 적용하는 depthwise convolution, head를 나누는 reshape, 추가 LayerNorm이 있고, 이런 연산의 메모리 접근이 시간의 대부분을 차지했을 것으로 보인다(추정). FLOPs가 비슷한 모델 사이에서는 실제 장비의 측정값으로 골라야 한다는 뜻이다.

### 비교 조건의 차이

NC-SSD와 self-attention의 정확도는 HSM-SSD보다 0.8과 0.7 높다. 그런데 매개변수 수를 계산해 보면 비교 조건이 같지 않다. 공식 코드의 나머지 층을 그대로 두고 token mixer만 바꾼 모델의 매개변수는 다음과 같다.

| Token mixer | Fusion 있음 | Fusion 없음 | 논문의 표 |
|---|---|---|---|
| NC-SSD | 13.90M | 13.00M | 13.0M |
| Self-attention | 14.48M | 13.58M | 13.6M |

두 모델 모두 multi-stage fusion을 뺀 값과 일치한다. Hidden state가 없는 attention에는 이 fusion을 쓸 수 없으므로 자연스러운 선택이지만, 기본 모델의 75.4%에는 fusion으로 얻은 0.3이 들어 있다. Fusion을 뺀 75.1%와 비교하면 HSM-SSD로 근사하면서 잃는 정확도는 NC-SSD 대비 1.1, self-attention 대비 1.0이다. 대신 장당 시간은 NC-SSD의 57%, self-attention의 75%이다.

논문의 주장은 같은 시간을 쓸 때의 정확도이다. 장당 83.7 μs인 M3는 77.6%(Table 9에는 77.5%)로, 102.2 μs인 NC-SSD 모델의 76.2%보다 높다. Token mixer의 표현력을 조금 포기하고 줄인 시간을 채널을 늘리는 데 쓰는 편이 낫다는 결과이다. 부록의 실험도 같은 방향이다. VSSD-T의 NC-SSD를 HSM-SSD로 바꾸면 처리량이 947에서 1,660으로 1.75배가 되고 정확도는 84.1%에서 82.7%로 떨어지는데, 크기를 줄인 VSSD-M(1,459장/초, 82.5%)보다는 빠르고 정확하다.

Multi-head의 정확도는 본문의 Table 9에 75.4, 부록의 Table C에 75.5로 다르게 적혀 있다. 모든 정규화를 BatchNorm으로 바꾸면 17,432장/초로 빨라지지만 학습이 발산했다. 상태 수를 9, 25, 49로 바꾸면 정확도는 같고 FLOPs가 15% 늘어난다. 부록은 깊은 stage일수록 상태를 늘리는 편이 낫다고 설명하지만, 기본 모델의 49, 25, 9는 줄어드는 순서이므로 반대로 적은 것으로 보인다(추정).

## 한계와 의문점

- SHViT와의 비교: 같은 epoch로 맞추면 정확도 차이가 0.2%p 이하이다. 반복 학습의 편차가 논문에 없으므로 이 차이가 학습마다 달라지는 범위를 넘는지는 알 수 없다.
- 매개변수: M4의 매개변수는 19.6M으로 정확도가 비슷한 경량 모델 가운데 가장 많다. 논문은 추론할 때의 최대 메모리가 EMO나 FastViT의 3분의 1 수준이라고 답하지만, 가중치 파일의 크기나 앱 용량이 제한된 환경에서는 여전히 단점이다.
- Ablation의 기준: NC-SSD와 attention은 fusion 없이, 기본 모델은 fusion을 넣어 비교한 것으로 보인다. 본문에 설명이 없어 매개변수 수로 확인해야 한다.
- 병목의 원인: 논문은 선형층의 비용을 주된 병목으로 설명하지만, NC-SSD와 비교한 표에서는 FLOPs보다 시간의 차이가 10배 가까이 크다. 연산별 실행 시간을 나눈 그림은 multi-head HSM-SSD에 대한 것뿐이다.
- 상태 수: 상태 수를 해상도에 맞춰 늘렸을 때의 결과가 없다. Detection과 segmentation에서도 분류를 학습할 때의 상태 수(M4는 64, 32, 16)를 그대로 쓴다.
- 공간 정보: 출력의 rank가 상태 수를 넘지 못하므로 작은 물체가 많은 이미지에서 불리할 수 있다. RetinaNet의 소형 물체 AP는 22.1로 SHViT-S4의 22.0과 비슷해, 적어도 이 비교에서는 손실이 드러나지 않았다.

## 실무 적용 시 고려사항

### 적용할 때 확인할 것

- 정사각형이 아닌 입력: 분류용 코드는 token 수의 제곱근으로 높이와 너비를 구하므로 정사각형 입력만 받는다. 직사각형 입력이 필요하면 `H`와 `W`를 인자로 받는 detection용 코드를 쓴다.
- 입력 해상도: 224×224에서는 SHViT와 속도가 비슷하고 512×512 이상에서 차이가 커진다. 작은 입력만 쓰는 분류 모델이라면 바꿀 이유가 크지 않다.
- 실행 환경: 처리량은 RTX 3090에서 batch size 256으로 측정한 값이다. CPU나 모바일에서 batch size 1로 쓸 계획이라면 직접 측정해야 한다.
- 추론용 모델: 모든 합성곱 뒤의 BatchNorm은 합성곱에 합칠 수 있다. HSM-SSD 안의 1×1 합성곱에는 정규화가 없어 그대로 둔다.
- 학습하지 않는 매개변수: HSM-SSD의 `A`는 gradient가 항상 0이다. 학습되지 않는 층을 찾는 점검 코드가 오류로 보고할 수 있으므로 미리 제외한다.

### HSM-SSD 구현

아래는 공식 코드의 HSM-SSD를 입력의 높이와 너비에 관계없이 쓸 수 있게 정리한 것이다. 출력에 영향을 주지 않는 `A`는 뺐다. 공식 코드의 구조를 옮긴 층에 같은 가중치를 넣고 비교했을 때 출력의 차이는 $$10^{-15}$$보다 작았다.

```python
import torch
from torch import nn
import torch.nn.functional as F


class HSMSSD(nn.Module):
    """token을 상태 n개로 모아 채널을 섞은 뒤 token으로 되돌린다."""

    def __init__(self, dim, n):
        super().__init__()
        self.n = n
        self.proj = nn.Conv2d(dim, 3 * n, 1, bias=False)
        self.dw = nn.Conv2d(3 * n, 3 * n, 3, padding=1,
                            groups=3 * n, bias=False)
        self.hz = nn.Linear(dim, 2 * dim, bias=False)
        self.out = nn.Linear(dim, dim, bias=False)
        self.skip = nn.Parameter(torch.ones(1))

    def forward(self, x):
        b, c, h, w = x.shape
        B, C, dt = self.dw(self.proj(x)).flatten(2).split(self.n, 1)
        A = dt.softmax(-1)                          # token 방향
        s = (A * B) @ x.flatten(2).transpose(1, 2)  # (b, n, c)
        s, z = self.hz(s).chunk(2, -1)
        s = self.out(s * F.silu(z) + self.skip * s)
        return (s.transpose(1, 2) @ C).view(b, c, h, w)


layer = HSMSSD(256, 25)
x = torch.randn(1, 256, 12, 20)
print(layer(x).shape)
# torch.Size([1, 256, 12, 20])
print(sum(p.numel() for p in layer.parameters()))
# 216484
```

공식 코드의 같은 층은 매개변수가 216,509개이다. 차이 25개가 학습되지 않는 `A`의 크기이다.

## 결론

EfficientViM은 SSD 층에서 채널을 섞는 계산을 token에서 hidden state로 옮겨, token 수에 비례하던 선형층의 비용을 상태 수에 비례하도록 바꾸었다. 같은 Mamba 계열과 비교하면 정확도가 비슷한 모델보다 5배 이상 빠르고, 입력 해상도가 커질수록 이점이 늘어난다.

SHViT와 같은 조건에서 비교하면 224×224 분류에서는 차이가 작다. Token mixer의 정확도만 보면 NC-SSD보다 낮지만, 줄인 시간을 채널을 늘리는 데 쓰면 같은 시간에서 더 정확하다. 512×512 이상의 입력을 GPU에서 처리하는 detection이나 segmentation의 백본으로 검토할 만하다.
