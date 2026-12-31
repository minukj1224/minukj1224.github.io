---
layout: post
title: "[논문리뷰] MambaVision: A Hybrid Mamba-Transformer Vision Backbone"
date: 2025-06-29 20:57:00 +0900
categories: [논문리뷰]
tags: [Backbone, Image Classification, Mamba, Vision Transformer, CVPR 2025]
excerpt: "MambaVision 논문 리뷰. Mamba의 selective scan을 이미지에 맞게 고친 mixer와 self-attention을 한 stage 안에 차례로 배치한 backbone을 제안한 논문으로, 수식 유도와 공개 코드의 초기값, 연산량 분석을 함께 정리했다."
math: true
---

> CVPR 2025. [[논문 링크](https://arxiv.org/abs/2407.08083)] [[Github](https://github.com/NVlabs/MambaVision)]  
> 저자: Ali Hatamizadeh, Jan Kautz (NVIDIA)  
> 출판일: 2024년 7월 10일 (arXiv)  
> 리뷰 기준: arXiv v2 (2025년 3월 25일), 공식 코드 2025년 6월 11일 버전

## 소개

Mamba는 앞에서 본 token의 정보를 고정된 크기의 상태에 모으면서 시퀀스를 처리하는 state space model(SSM)이다. token이 늘어도 연산량은 선형으로만 늘어난다. 이미지에 쓸 때는 두 가지가 문제가 된다. 한 방향으로 진행하기 때문에 뒤에 오는 token을 참조할 수 없고, 이미지를 한 줄로 펼치면 위아래로 붙어 있는 patch가 시퀀스에서는 한 행만큼 떨어진다. Vim은 두 방향, VMamba는 네 방향으로 scan해서 이 문제를 줄였지만 scan을 여러 번 하는 만큼 처리량이 낮아진다.

MambaVision은 한 방향으로 한 번만 scan한다. 대신 stage 3과 4의 앞 절반에는 이미지에 맞게 고친 Mamba mixer를, 뒤 절반에는 self-attention을 두고 전역 정보는 self-attention으로 처리한다. ImageNet-1K에서 MambaVision-T는 Top-1 82.3%에 A100 기준 초당 6,298장, MambaVision-B는 84.2%에 3,670장이다.

공개된 가중치로 모델을 실행하지는 않았다. 공식 코드를 분석해서 파라미터와 연산량을 다시 계산했고, 두 mixer를 직접 구현해서 작은 모델을 학습했다. 확인한 내용은 다음과 같다.

1. 공개 코드는 Mamba가 정한 시간 간격의 초기값을 덮어쓴다. 모든 채널의 $$\Delta$$가 $$\ln 2$$에서 시작하고, 이때 상태에 저장된 값은 token 하나를 지날 때마다 절반 이하로 줄어든다.
2. 논문의 detection FLOPs는 공개된 설정의 연산량과 다르다. 1280×800 입력에서 MambaVision-T의 backbone은 논문의 값으로 계산하면 91G인데, 공개 설정으로는 636G다.
3. 처리량이 높은 이유는 FLOPs가 적어서가 아니다. Swin-T와 FLOPs가 4.4G로 같은데 처리량은 2.3배다. 곱셈의 83%는 convolution과 MLP에 있고 selective scan은 0.3%다.
4. mixer 순서를 비교한 표의 파라미터 수는 서로 같을 수 없다. 마지막 1/4만 self-attention으로 두면 31.8M이 아니라 30.6M이다.
5. VMamba의 detection 결과가 비교 표에 빠져 있다. 같은 Mask R-CNN 1× 조건에서 box AP는 VMamba-T가 47.3, MambaVision-T가 46.4다.

## 전체 구조 (식 1, 6)

입력 크기가 224×224일 때 MambaVision-T의 구성은 다음과 같다. 채널과 블록 수는 공식 코드의 값이다.

| 단계 | 출력 크기 | 채널 | 구성 |
|---|---|---|---|
| stem | 56×56 | 80 | stride 2인 3×3 convolution 2개 |
| stage 1 | 56×56 | 80 | 잔차 convolution 블록 1개 |
| stage 2 | 28×28 | 160 | 잔차 convolution 블록 3개 |
| stage 3 | 14×14 | 320 | MambaVision mixer 4개, self-attention 4개 |
| stage 4 | 7×7 | 640 | MambaVision mixer 2개, self-attention 2개 |

stage 사이에서는 stride 2인 3×3 convolution으로 해상도를 절반으로 줄이고 채널을 두 배로 늘린다. stage 1과 2의 블록은 3×3 convolution 두 개로 된 잔차 블록이다.

$$
\begin{aligned}
\hat{\mathbf z} &= \mathrm{GELU}(\mathrm{BN}(\mathrm{Conv}_{3\times3}(\mathbf z))) \\
\mathbf z &= \mathrm{BN}(\mathrm{Conv}_{3\times3}(\hat{\mathbf z})) + \mathbf z
\end{aligned}
$$

해상도가 높은 앞의 두 stage에는 GPU에서 빠른 일반 convolution을 쓰고, token이 196개 이하로 줄어든 뒤에만 SSM과 attention을 쓴다. stage 3과 4의 블록은 mixer와 MLP로 구성된다.

$$
\begin{aligned}
\hat X^{n} &= \mathrm{Mixer}(\mathrm{Norm}(X^{n-1})) + X^{n-1} \\
X^{n} &= \mathrm{MLP}(\mathrm{Norm}(\hat X^{n})) + \hat X^{n}
\end{aligned}
$$

$$N$$개의 블록 중 앞의 $$N/2$$개는 MambaVision mixer, 뒤의 $$N/2$$개는 self-attention이다. $$N$$이 홀수이면 코드는 MambaVision mixer를 하나 더 둔다.

### 파라미터와 연산량

코드의 층 구성으로 파라미터와 곱셈 수를 직접 세었다.

| 모델 | 블록 수 | 첫 채널 | 파라미터 (논문) | 파라미터 (계산) | FLOPs (논문) | 곱셈 (계산) |
|---|---|---|---|---|---|---|
| T | 1, 3, 8, 4 | 80 | 31.8M | 31.79M | 4.4G | 4.47G |
| T2 | 1, 3, 11, 4 | 80 | 35.1M | 35.10M | 5.1G | 5.12G |
| S | 3, 3, 7, 5 | 96 | 50.1M | 50.14M | 7.5G | 7.50G |
| B | 3, 3, 10, 5 | 128 | 97.7M | 97.69M | 15.0G | 14.98G |
| L | 3, 3, 10, 5 | 196 | 227.9M | 227.96M | 34.9G | 34.88G |
| L2 | 3, 3, 12, 5 | 196 | 241.5M | 241.55M | 37.5G | 37.54G |

파라미터는 논문과 일치한다. 곱셈은 $$QK^\top$$과 이 행렬을 $$V$$에 곱하는 계산을 빼고 세었을 때 논문의 값과 맞는다. 두 계산을 넣으면 B는 15.19G, L2는 37.92G가 되어 맞지 않는다. 논문의 FLOPs에는 attention 행렬의 곱셈이 빠져 있다는 뜻이다. 224×224에서는 T에서 0.11G 차이라 문제가 되지 않지만, 해상도가 높으면 차이가 커진다.

논문의 Table S.2를 보고 구현하면 다른 모델이 된다. 이 표에는 T의 채널이 160, 320, 640, 1280으로, stage 4의 블록이 4개와 4개로 적혀 있다. 그대로 계산하면 198M이다. 채널은 downsample을 거친 뒤의 값을 적은 것으로 보이며, 구현할 때는 코드의 값을 따라야 한다.

## State space model (식 2, 3, 4, 5)

### 이산화

SSM은 연속 시간의 선형 미분방정식에서 출발한다. $$h(t) \in \mathbb{R}^{M}$$은 상태, $$x(t)$$와 $$y(t)$$는 입력과 출력이다.

$$
h'(t) = \mathbf A h(t) + \mathbf B x(t), \qquad y(t) = \mathbf C h(t)
$$

입력이 $$\Delta$$ 동안 일정하다고 놓고(zero-order hold) 이산화하면 다음과 같다.

$$
\bar{\mathbf A} = e^{\Delta \mathbf A}, \qquad \bar{\mathbf B} = (\Delta \mathbf A)^{-1}(e^{\Delta \mathbf A} - \mathbf I)\,\Delta \mathbf B, \qquad \bar{\mathbf C} = \mathbf C
$$

$$
h(t) = \bar{\mathbf A} h(t-1) + \bar{\mathbf B} x(t), \qquad y(t) = \bar{\mathbf C} h(t)
$$

Mamba에서 $$\mathbf A$$는 대각 행렬이고 원소가 음수다. $$\mathbf A = -\mathrm{diag}(a_1, \dots, a_M)$$으로 쓰면 상태마다 따로 계산할 수 있다.

$$
\bar A_n = e^{-a_n \Delta}, \qquad \bar B_n = \frac{1 - e^{-a_n \Delta}}{a_n} B_n = \underbrace{\frac{1 - e^{-a_n \Delta}}{a_n \Delta}}_{r_n} \Delta B_n
$$

$$a_n$$의 초기값은 $$n$$이고 코드의 상태 수는 $$M = 8$$이다. 코드가 사용하는 `mamba_ssm`의 `selective_scan_fn`은 $$\bar B_n = \Delta B_n$$으로 계산한다. $$r_n$$을 1로 둔 것이고, $$a_n\Delta$$가 작을 때만 식 3과 같다. $$\Delta = 0.01$$이면 $$r_n$$은 0.96과 1 사이지만 $$\Delta = 0.69$$이면 $$r_1 = 0.72$$, $$r_8 = 0.18$$이다.

### 가중치 행렬로 펼친 식

$$\bar{\mathbf A}, \bar{\mathbf B}$$가 상수이면 출력은 길이 $$T$$인 kernel과의 convolution이 된다.

$$
\bar{\mathbf K} = (\mathbf C \bar{\mathbf B},\ \mathbf C \bar{\mathbf A} \bar{\mathbf B},\ \dots,\ \mathbf C \bar{\mathbf A}^{T-1} \bar{\mathbf B}), \qquad y = x * \bar{\mathbf K}
$$

Mamba는 $$\Delta, \mathbf B, \mathbf C$$를 token마다 입력에서 계산하므로(selectivity) 이 식을 그대로 쓸 수 없다. 식 4를 반복해서 대입하면 $$k$$번째 출력은 다음과 같다. $$D$$는 입력을 그대로 더하는 계수다.

$$
y_k = \sum_{j=1}^{k} w_{kj}\, x_j + D x_k
$$

$$
w_{kj} = \sum_{n=1}^{M} C_{k,n}\, B_{j,n}\, \Delta_j \exp\Big(-a_n \sum_{i=j+1}^{k} \Delta_i\Big)
$$

무작위 값을 넣어 scan의 결과와 비교하니 차이는 약 $$2 \times 10^{-14}$$이었다. attention과 비교하면 두 가지가 다르다. $$j \gt k$$인 가중치가 모두 0인 하삼각 행렬이고, 두 token 사이에 있는 $$\Delta$$의 합이 커질수록 가중치가 지수적으로 작아진다.

### 참조할 수 있는 token의 수

MambaVision mixer에는 scan 앞에 kernel 크기 3인 convolution이 있어서 블록 하나를 지날 때마다 다음 token을 한 칸씩 더 볼 수 있다. 블록 $$m$$개를 지난 $$k$$번째 token은 $$\min(T, k+m)$$개를 참조하므로 전체 평균 비율은 다음과 같다.

$$
\rho(m) = \frac{1}{T^2}\left[\frac{(T-m)(T-m+1)}{2} + m(T-m) + mT\right]
$$

$$T = 196$$, $$m = 4$$이면 $$\rho = 0.523$$이다. 첫 번째 token은 mixer 네 개를 지나도 196개 중 5개만 참조한다. 양수 가중치로 구조만 구현해서 센 값도 같았다. scan 한 방향으로는 블록을 늘려도 절반을 크게 넘지 못하고, 나머지 절반은 self-attention이 있어야 볼 수 있다.

## 시간 간격의 초기값

$$\Delta$$는 scan이 얼마나 먼 token까지 기억하는지를 정한다. 입력에서 계산하는 식은 다음과 같다.

$$
\Delta_k = \mathrm{softplus}(\mathbf W_\Delta \mathbf d_k + \mathbf b)
$$

Mamba는 $$\Delta$$가 0.001과 0.1 사이에 로그 균등분포로 놓이도록 $$\mathbf b$$를 정하고, 다른 초기화 함수가 이 값을 바꾸지 못하게 `_no_reinit` 표시를 붙인다. MambaVision의 mixer도 같은 코드로 시작한다. 그런데 모델을 만든 뒤 호출하는 `_init_weights`가 이 표시를 확인하지 않고 모든 `nn.Linear`의 가중치를 표준편차 0.02로, bias를 0으로 다시 채운다. `dt_proj`도 `nn.Linear`이므로 $$\mathbf b = 0$$이 된다.

$$
\Delta = \mathrm{softplus}(0) = \ln 2 = 0.693, \qquad \bar A_n = e^{-n \ln 2} = 2^{-n}
$$

가장 느리게 줄어드는 상태도 token 하나를 지날 때마다 절반이 된다. 224×224 입력의 stage 3에서 바로 위에 있는 patch는 14칸 앞의 token이다. $$n = 1$$인 상태에서 $$d$$칸 앞의 token에 남는 비율 $$e^{-d\Delta}$$를 두 초기값으로 비교했다. Mamba의 $$\Delta$$는 분포의 중앙값 0.01을 넣었다.

| 거리 $$d$$ | Mamba ($$\Delta = 0.01$$) | 공개 코드 ($$\Delta = 0.693$$) |
|---|---|---|
| 1칸 (옆 patch) | 0.99 | 0.5 |
| 7칸 | 0.93 | 0.008 |
| 14칸 (바로 위 patch) | 0.87 | 0.00006 |

Mamba의 초기값에서는 바로 위 patch의 정보가 87% 남아 있지만, 공개 코드의 초기값에서는 같은 행의 이웃 몇 개만 남는다. 학습하면서 $$\Delta$$가 작아질 수는 있다. 공개된 가중치에서 어떤 값이 되었는지는 확인하지 못했다.

초기화만 고쳐서는 원래 값으로 돌아가지 않는다. 코드는 `self.dt_proj(dt)`로 bias를 한 번 더하고, `selective_scan_fn`에 `delta_bias`로 같은 bias를 다시 넘긴다. Mamba의 원래 코드는 앞의 계산에서 가중치만 곱하기 때문에 bias가 한 번만 더해진다. 목표로 한 시간 간격이 $$\Delta_0$$이면 $$e^{b} = e^{\Delta_0} - 1$$이므로 두 번 더한 값은 다음과 같다.

$$
\mathrm{softplus}(2b) = \ln\big(1 + (e^{\Delta_0} - 1)^2\big) \approx \Delta_0^2
$$

$$\Delta_0 = 0.01$$을 의도했다면 실제로는 0.0001에서 시작한다. Mamba의 초기값을 쓰려면 `_init_weights`에서 `_no_reinit`을 확인하도록 고치고 bias도 한 번만 더해야 한다.

## MambaVision mixer (식 7)

Mamba의 mixer에서 바꾼 것은 세 가지다. 앞쪽 token만 보던 causal convolution을 일반 convolution으로 바꾸고, SSM이 없는 대칭 분기를 추가하고, 두 분기를 곱하는(gating) 대신 이어 붙인다.

$$
\begin{aligned}
X_1 &= \mathrm{Scan}(\sigma(\mathrm{Conv}(\mathrm{Linear}(C, \tfrac{C}{2})(X_{in})))) \\
X_2 &= \sigma(\mathrm{Conv}(\mathrm{Linear}(C, \tfrac{C}{2})(X_{in}))) \\
X_{out} &= \mathrm{Linear}(\tfrac{C}{2}, C)(\mathrm{Concat}(X_1, X_2))
\end{aligned}
$$

$$\sigma$$는 SiLU이고 convolution은 kernel 크기 3인 depthwise 1D convolution이다. 이어 붙인 결과는 채널이 $$C$$이므로 마지막 층은 $$\mathrm{Linear}(C, C)$$여야 한다. 논문의 Algorithm 1과 코드는 모두 $$C$$에서 $$C$$로 가는 층을 쓰고 있어서 식의 표기만 잘못되었다.

논문은 대칭 분기가 SSM의 순차적 제약 때문에 잃는 정보를 보충한다고 설명한다. 이 분기가 볼 수 있는 범위는 시퀀스에서 바로 앞과 바로 뒤의 token이다. 이미지에서는 좌우 이웃에 해당하고, 아래쪽 행의 정보는 이 분기로도 들어오지 않는다.

### Self-attention과의 비용 비교

상태 수를 8, $$\Delta$$를 만드는 중간 차원을 $$C/16$$으로 놓고 두 mixer의 파라미터를 세면 다음과 같다.

$$
P_{MV} = 2.0625\,C^2 + 16C, \qquad P_{SA} = 4C^2 + 4C
$$

token이 $$N$$개일 때 곱셈 수는 다음과 같다. selective scan은 token, 채널, 상태마다 9번으로 세었다.

$$
F_{MV} = N(2.0625\,C^2 + 47C), \qquad F_{SA} = N(4C^2 + 2NC)
$$

| 채널 | token | $$P_{MV}$$ | $$P_{SA}$$ | $$F_{MV}$$ | $$F_{SA}$$ | $$F_{SA}/F_{MV}$$ |
|---|---|---|---|---|---|---|
| 320 | 196 | 0.216M | 0.411M | 44M | 105M | 2.4 |
| 640 | 49 | 0.855M | 1.641M | 43M | 83M | 1.9 |
| 320 | 4,000 | 0.216M | 0.411M | 0.90G | 11.9G | 13.1 |

$$C$$가 크면 파라미터는 약 1.9배 차이다. attention 행렬의 곱셈 $$2N^2C$$는 $$N \gt 2C$$일 때 나머지보다 커진다. 224×224에서는 $$N = 196 \lt 640$$이라 비중이 작지만, 1280×800 이미지의 stage 3은 $$N = 4000$$이라 대부분을 차지한다.

## Self-attention과 배치 순서 (식 8)

stage 3과 4의 뒤쪽 블록은 일반적인 multi-head self-attention이다.

$$
\mathrm{Attention}(Q, K, V) = \mathrm{Softmax}\left(\frac{QK^\top}{\sqrt{d_h}}\right) V
$$

논문은 $$d_h$$를 head의 수라고 적었지만 코드는 head 하나의 차원으로 나눈다. MambaVision-T의 stage 3은 head가 8개이고 head 하나의 차원이 40이다. window 크기는 stage 3이 14, stage 4가 7이어서 224×224 입력에서는 feature map 전체를 한 번에 본다. Swin의 relative position bias 같은 위치 정보는 없고, 이동한 window도 쓰지 않는다.

### 작은 모델에서의 비교

블록 순서와 $$\Delta$$의 초기값이 미치는 영향을 작은 모델로 살펴봤다. 48×48로 줄인 Imagenette(10개 클래스, 학습 이미지 9,469장)를 convolution 세 층으로 token 36개로 만들고, 채널이 64인 블록 8개를 쌓아 8 epoch 학습했다. mixer는 공개 코드의 구조대로 직접 구현했다. M은 MambaVision mixer, S는 self-attention이고 정확도는 seed 3개의 평균과 표준편차다.

| 블록 순서 | $$\Delta$$의 초기값 | 파라미터 | Top-1 |
|---|---|---|---|
| MMMMMMMM | 공개 코드 | 0.250M | 72.6 ± 0.6 |
| MMMMMMMM | Mamba | 0.250M | 72.5 ± 0.5 |
| MMMMSSSS | 공개 코드 | 0.279M | 73.1 ± 0.7 |
| MMMMSSSS | Mamba | 0.279M | 73.2 ± 0.8 |
| SSSSMMMM | 공개 코드 | 0.279M | 73.5 ± 0.5 |
| SSSSSSSS | 해당 없음 | 0.307M | 73.5 ± 0.6 |

self-attention이 들어간 네 구성은 73.1~73.5%로 차이가 seed 사이의 편차보다 작고, mixer만 쓴 두 구성은 0.8%쯤 낮다. MMMMSSSS가 SSSSMMMM보다 낫다는 결과는 나오지 않았다. seed 사이의 편차가 0.5~0.8%라서 Table 5에 있는 0.8% 차이를 확인하거나 반박할 수 있는 규모는 아니다.

$$\Delta$$의 초기값에 따른 정확도 차이도 없었다. 학습을 마친 모델에서 $$\Delta$$의 중앙값은 공개 코드로 초기화하면 0.60~0.87, Mamba의 방식으로 초기화하면 0.005~0.016이다. 두 경우 모두 시작한 값 근처에 남아 있고, 짧은 학습으로는 초기값의 차이가 없어지지 않는다. 정확도가 달라지지 않은 것은 token이 36개뿐이라 먼 token까지 기억할 필요가 적었기 때문으로 추정한다.

## 고해상도 입력의 window

### 공개 설정의 연산량

detection과 segmentation에서는 feature map이 window보다 크다. 코드는 feature map의 높이와 너비가 window의 배수가 되도록 0을 채운 다음 정사각형 window로 나눈다. window가 feature map보다 커도 window 크기까지 0을 채운다. 채운 token을 attention에서 가리는 mask는 없다.

논문은 모든 모델이 stage 3과 4에서 14와 7을 쓴다고 적었다. 공개된 Cascade Mask R-CNN 설정은 T, S, B 모두 112와 56이다. 1280×800 이미지의 stage 3은 50×80이므로 token 4,000개를 112×112의 12,544개로 늘려서 계산한다. backbone의 곱셈 수를 세 가지 방식으로 구했다.

| 모델 | 이미지 크기 그대로, attention 곱셈 제외 | 이미지 크기 그대로 | 공개 설정 (112, 56) |
|---|---|---|---|
| T | 91G | 135G | 636G |
| S | 153G | 193G | 711G |
| B | 306G | 392G | 1,521G |

논문의 Table 2에서 MambaVision-T의 전체 FLOPs는 740G다. 같은 head를 쓰는 ConvNeXt-T는 전체가 741G이고 backbone이 이 해상도에서 약 92G이므로 나머지 부분은 약 649G다. 여기에 91G를 더하면 740G가 된다. 논문의 값은 첫 번째 열로 계산되었고, 공개 설정으로 계산하면 전체가 약 1,285G다. T의 backbone 636G 중 459G가 self-attention이다.

segmentation 설정은 모델마다 다르다. T와 B는 64와 32인데 S는 160과 56이다. 512×512 입력의 stage 3은 32×32이므로 S는 token 1,024개를 25,600개로 늘린다. S의 backbone 곱셈은 이미지 크기 그대로 계산하면 42G지만 이 설정에서는 1,950G가 된다. 더 큰 모델인 B는 301G다. S의 설정을 그대로 가져다 쓸 때는 window 크기부터 확인해야 한다.

### window를 14와 7로 둘 때

논문에 적힌 대로 14와 7을 쓰면 연산량은 103G로 줄지만 window 사이의 연결이 없어진다. stage 3의 14칸과 stage 4의 7칸은 원본에서 모두 224픽셀이고 경계의 위치도 같다. window를 옮기지 않으므로 다른 window의 정보는 convolution으로만 들어온다.

672×672 입력에서 출력이 참조하는 픽셀의 범위를 gradient로 확인했다. 가중치를 모두 양수로 둔 구조만의 결과다.

| 위치 | window 14, 7 | window 112, 56 |
|---|---|---|
| stage 3, 가운데 window의 token | 가로세로 153~503픽셀 (27%) | 전체 |
| stage 4, 가운데 window의 token | 가로세로 0~503픽셀 (56%) | 전체 |

가운데 window는 224~447픽셀이다. stage 4의 token은 왼쪽과 위쪽 window를 전부 참조하지만, 오른쪽과 아래쪽으로는 56픽셀까지만 참조한다. stride 2인 downsample convolution이 왼쪽 위의 이웃 token 하나만 추가로 보기 때문이다. 공개 설정이 큰 window를 쓴 이유를 논문은 설명하지 않지만, 이 연결 문제 때문으로 추정된다.

## 실험 결과

### Image Classification (Table 1)

ImageNet-1K 결과에서 크기가 비슷한 모델을 골랐다. 마지막 열은 FLOPs와 처리량을 곱한 값으로, GPU가 1초에 처리한 곱셈의 수다.

| 모델 | 파라미터 | FLOPs | 처리량 (장/초) | Top-1 | 초당 곱셈 |
|---|---|---|---|---|---|
| Swin-T | 28.3M | 4.4G | 2,758 | 81.3 | 12.1T |
| ConvNeXt-T | 28.6M | 4.5G | 3,196 | 82.0 | 14.4T |
| VMamba-T | 30.0M | 4.9G | 1,282 | 82.6 | 6.3T |
| MambaVision-T | 31.8M | 4.4G | 6,298 | 82.3 | 27.7T |
| FasterViT-1 | 53.4M | 5.3G | 4,188 | 83.2 | 22.2T |
| MambaVision-S | 50.1M | 7.5G | 4,700 | 83.3 | 35.3T |
| ConvNeXt-B | 88.6M | 15.4G | 1,485 | 83.8 | 22.9T |
| VMamba-B | 89.0M | 15.4G | 645 | 83.9 | 9.9T |
| FasterViT-2 | 75.9M | 8.7G | 3,161 | 84.2 | 27.5T |
| MambaVision-B | 97.7M | 15.0G | 3,670 | 84.2 | 55.1T |

정확도가 같은 FasterViT-2와 비교하면 MambaVision-B는 FLOPs가 1.7배인데 처리량은 16% 높다. 연산량을 줄인 것이 아니라 GPU가 빠르게 처리하는 연산으로 채운 결과다. MambaVision-T의 곱셈 4.47G를 종류별로 나누면 다음과 같다.

| 연산 | 곱셈 | 비율 |
|---|---|---|
| MLP | 1.93G | 43% |
| convolution (stem, stage 1과 2, downsample) | 1.80G | 40% |
| self-attention의 Linear | 0.48G | 11% |
| MambaVision mixer | 0.26G | 6% |

mixer 안에서 selective scan만 따로 세면 0.01G로 전체의 0.3%다. 처리량은 CPU나 NPU에서 다시 측정해야 한다. 일반 convolution과 행렬 곱의 효율이 A100만큼 높지 않은 장치에서는 FLOPs가 큰 만큼 순위가 달라질 수 있다.

### Object Detection과 Segmentation (Table 2, 3)

Cascade Mask R-CNN을 3× 일정으로 학습한 COCO 결과다. FasterViT의 두 행은 논문의 표에 없는 값이라 [FasterViT 논문](https://arxiv.org/abs/2306.06189)에서 옮겼다.

| Backbone | FLOPs | box AP | mask AP |
|---|---|---|---|
| Swin-T | 745G | 50.4 | 43.7 |
| ConvNeXt-T | 741G | 50.4 | 43.7 |
| MambaVision-T | 740G | 51.1 | 44.3 |
| Swin-S | 838G | 51.9 | 45.0 |
| ConvNeXt-S | 827G | 51.9 | 45.0 |
| FasterViT-2 |  | 52.1 | 45.2 |
| MambaVision-S | 828G | 52.3 | 45.2 |
| Swin-B | 982G | 51.9 | 45.0 |
| ConvNeXt-B | 964G | 52.7 | 45.6 |
| FasterViT-3 |  | 52.4 | 45.4 |
| MambaVision-B | 964G | 52.8 | 45.7 |

FasterViT 논문은 detection의 FLOPs를 적지 않아 비워 두었다. T에서는 0.7 높고, B에서는 ConvNeXt-B와 0.1 차이다. FLOPs 열은 앞에서 계산한 대로 공개 설정의 연산량이 아니다. 논문은 detection과 segmentation의 추론 속도를 보고하지 않는다.

ADE20K에서 UperNet으로 학습한 결과에는 ConvNeXt와 VMamba가 빠져 있다. [VMamba 논문](https://arxiv.org/abs/2401.10166)의 표에서 같은 single-scale 값을 옮겨 함께 정리했다.

| 크기 | Swin | ConvNeXt | VMamba | MambaVision |
|---|---|---|---|---|
| T | 44.5 | 46.0 | 47.9 | 46.0 |
| S | 47.6 | 48.7 | 50.6 | 48.2 |
| B | 48.1 | 49.1 | 51.0 | 49.1 |

Swin보다는 0.6~1.5 높지만 ConvNeXt와는 같거나 0.5 낮고, VMamba보다는 1.9~2.4 낮다.

## Ablation Study

### Mixer 구성 (Table 4)

MambaVision-T에서 Mamba의 mixer를 단계별로 바꾼 결과다. detection은 Mask R-CNN 1× 일정이다.

| 구성 | Top-1 | box AP | mask AP | mIoU |
|---|---|---|---|---|
| causal convolution, 대칭 분기 없음 | 80.5 | 44.8 | 40.4 | 44.2 |
| 일반 convolution, 대칭 분기 없음 | 80.9 | 45.0 | 40.8 | 44.7 |
| 일반 convolution, 대칭 분기, gating | 81.3 | 45.3 | 41.0 | 45.7 |
| 일반 convolution, 대칭 분기, concat | 82.3 | 46.4 | 41.8 | 46.0 |

가장 큰 변화는 gating을 concat으로 바꾼 것으로 Top-1이 1.0% 오른다. 두 분기의 폭이 $$C/2$$로 같다면 concat은 마지막 Linear의 입력을 두 배로 늘리므로 mixer마다 $$C^2/2$$개의 파라미터가 추가된다. T에서는 0.61M이다. 표에 파라미터 수가 없어서 이 차이를 맞추었는지는 알 수 없다.

본문의 설명과 표의 값이 몇 군데 다르다. 본문은 첫 행의 Top-1을 80.9%, mask AP를 40.2로 적었고 표는 80.5와 40.4다. concat으로 얻은 mIoU 향상은 본문에서 0.9지만 표에서는 0.3이다.

### 블록 순서 (Table 5)

stage 3과 4에서 self-attention(S)과 MambaVision mixer(M)의 순서를 바꾼 결과다. 마지막 두 열은 코드의 T 구성에서 블록만 바꾸어 직접 계산한 값이다.

| 순서 | Top-1 | 파라미터 (논문) | 파라미터 (계산) | 곱셈 (계산) |
|---|---|---|---|---|
| 무작위 | 81.3 | 31.8M |  |  |
| SSSSMMMM | 81.5 | 31.8M | 31.79M | 4.58G |
| SMSMSMSM | 81.4 | 31.8M | 31.79M | 4.58G |
| MSMSMSMS | 81.6 | 31.8M | 31.79M | 4.58G |
| MMMMMMSS | 81.9 | 31.8M | 30.62M | 4.41G |
| MMMMSSSS | 82.3 | 31.8M | 31.79M | 4.58G |

무작위 순서는 self-attention의 수를 알 수 없어 비워 두었다. 곱셈은 attention 행렬까지 포함했다. self-attention을 $$N/4$$로 줄이면 stage 3에서 두 개, stage 4에서 한 개가 mixer로 바뀐다. $$P_{SA} - P_{MV}$$를 더하면 1.18M이 줄어들기 때문에 채널을 늘리지 않았다면 31.8M이 될 수 없다.

모든 블록이 self-attention이거나 모든 블록이 MambaVision mixer인 결과도 없다. 같은 채널에서 계산하면 각각 34.14M과 29.44M이다. 두 기준이 있어야 섞어서 얻는 이득과 self-attention 자체의 이득을 나눌 수 있다.

## 한계와 의문점

- VMamba와의 비교: 분류에서는 VMamba를 비교하지만 detection과 segmentation의 표에서는 뺐다. Mask R-CNN 1× 조건에서 VMamba-T의 box AP와 mask AP는 47.3과 42.7이고, Table 4의 MambaVision-T는 46.4와 41.8이다. 같은 조건의 ConvNeXt-T는 44.2와 40.1이다. scan을 네 방향으로 하는 VMamba는 느리지만 dense prediction에서는 더 정확하다.
- 처리량의 측정 조건: VMamba 논문도 A100과 batch 128로 처리량을 측정했다. 이 논문에서 VMamba-T는 1,686장, ConvNeXt-T는 1,198장으로 VMamba-T가 1.4배 빠르다. MambaVision의 표에서는 1,282장과 3,196장으로 VMamba-T가 2.5배 느리다. 두 표를 섞어서 비교하면 안 된다.
- 학습 방법: 공개된 학습 설정은 MESA를 사용한다. 학습 중인 모델의 출력을 EMA 모델의 출력에 맞추는 KL divergence를 loss에 더하는 방법이다. 전체 epoch의 25%(B는 30%)가 지난 뒤에 켜고, 가중치는 T가 0.5, S와 B가 1.0, L이 6.0이다. 같은 연구진의 FasterViT 논문은 부록에 이 방법을 썼다고 밝혔지만 MambaVision 논문에는 없다. Swin이나 ConvNeXt와의 차이에 학습 방법이 얼마나 기여했는지 알 수 없다.
- FLOPs 설명: 본문은 MambaVision-B의 FLOPs가 MaxViT-B보다 56% 적다고 적었다. Table 1의 15.0G와 23.4G로 계산하면 36%다.
- L2의 처리량: L에서 stage 3의 블록만 10개에서 12개로 늘린 모델이고 FLOPs는 7% 많다. 처리량은 2,190장에서 1,021장으로 절반 이하가 된다. T에서 T2로 블록을 3개 늘렸을 때는 5%만 줄었다. 논문에는 이유가 없다.

## 실무 적용 시 고려사항

- 고해상도 입력: window를 feature map 크기에 맞추면 0을 채우지 않아도 된다. 아래 코드는 window가 feature map보다 크면 feature map 전체를 직사각형 window 하나로 쓴다. T의 backbone 곱셈은 1280×800에서 636G가 135G로 줄어든다. 채운 token이 attention에 들어가지 않으므로 공개된 detection 가중치에 그대로 적용하면 출력이 달라진다. fine-tuning을 시작할 때부터 적용해야 한다.

```python
import torch.nn.functional as F

def to_tokens(x, window):
    B, C, H, W = x.shape
    wh, ww = min(window, H), min(window, W)
    ph, pw = -H % wh, -W % ww
    Hp, Wp = H + ph, W + pw
    x = F.pad(x, (0, pw, 0, ph)).view(B, C, Hp // wh, wh, Wp // ww, ww)
    tokens = x.permute(0, 2, 4, 3, 5, 1).reshape(-1, wh * ww, C)
    return tokens, (B, H, W, Hp // wh, Wp // ww, wh, ww)

def to_map(tokens, info):
    B, H, W, nh, nw, wh, ww = info
    x = tokens.view(B, nh, nw, wh, ww, -1).permute(0, 5, 1, 3, 2, 4)
    return x.reshape(B, -1, nh * wh, nw * ww)[:, :, :H, :W]
```

- 코드 확인: 위 함수는 224×224 입력처럼 window로 나누어떨어지는 크기에서 공식 코드의 window 분할과 같은 결과를 내고, 50×80 크기의 feature map을 token 4,000개로 바꾸었다가 원래대로 복원하는 것까지 확인했다.
- scan 순서의 변화: 해상도를 바꾸면 위쪽 patch까지의 거리도 바뀐다. stage 3에서 224×224 입력은 14칸이지만 가로 1280픽셀 입력은 80칸, 공개 설정은 112칸이다. $$\Delta$$가 그대로이면 위쪽 행에서 전달되는 정보가 줄어든다. 해상도를 크게 바꿀 때는 분류 가중치를 그대로 쓰지 말고 fine-tuning해야 한다.
- 배포: selective scan은 `mamba_ssm`의 CUDA 연산이라 ONNX로 그대로 내보낼 수 없다. PyTorch 연산으로 쓴 반복문으로 바꿔야 하고, 224×224 입력의 stage 3은 token마다 순서대로 196번 반복한다. 변환이 중요한 환경에서는 convolution과 attention만으로 구성한 모델이 다루기 쉽다.
- 라이선스: 코드는 NVIDIA Source Code License-NC, 가중치는 CC BY-NC-SA 4.0이라 상업적으로 사용할 수 없다.

## 결론

MambaVision은 고해상도 단계는 convolution으로, 저해상도 단계는 한 방향 scan과 self-attention으로 나누어 A100에서 높은 처리량을 얻은 backbone이다. 분류에서는 비슷한 정확도의 모델보다 확실히 빠르다. 이 속도는 selective scan보다 convolution과 MLP의 비중이 크다는 점에서 나온다.

detection의 FLOPs는 공개 설정의 연산량이 아니므로 그대로 받아들이기 어렵다. dense prediction 정확도는 표에 없는 VMamba보다 낮고 ConvNeXt와 비슷하다. 분류나 특징 추출을 224×224에서 빠르게 처리할 때 적합하고, 고해상도에 쓸 때는 window 처리와 실제 추론 시간을 먼저 확인해야 한다.
