---
layout: post
title: "[논문리뷰] MambaQuant: Quantizing the Mamba Family with Variance Aligned Rotation Methods"
date: 2025-09-04 07:11:00 +0900
categories:
  - 논문리뷰
tags:
  - Quantization
  - Post-Training Quantization
  - Mamba
  - ICLR 2025
excerpt: "MambaQuant 논문 리뷰. KLT와 smoothing을 결합한 rotation으로 Mamba를 8비트로 양자화하는 논문으로, 수식 유도와 LocalVim-T로 rotation의 효과를 잰 실험을 함께 정리했다."
math: true
---

> ICLR 2025. [[논문 링크](https://arxiv.org/abs/2501.13484)]  
> 저자: Zukang Xu, Yuxuan Yue, Xing Hu, Zhihang Yuan, Zixu Jiang, 외 5명 (Houmo AI, Harbin Institute of Technology, Nanjing University, Southeast University)  
> 출판일: 2025년 1월 23일 (arXiv)  
> 리뷰 기준: arXiv v3 (2025년 3월 11일)

## 소개

Mamba는 sequence 길이에 비례하는 연산으로 긴 입력을 처리하는 state space model(SSM)이다. Vision Mamba(Vim)처럼 이미지 backbone으로도 쓰인다. 그런데 양자화에는 약하다. Vim-T를 8비트로 단순하게 양자화하면 ImageNet 정확도가 76.1%에서 37.4%로 떨어지고, 언어 모델에서 잘 동작하는 QuaRot을 써도 59.3%이다.

MambaQuant는 원인을 channel마다 크게 다른 분산에서 찾는다. Hadamard 변환으로 값을 섞어도 분산이 고르지 않다는 점을 보이고 두 가지 rotation을 제안한다. Weight에 미리 합칠 수 있는 곳에는 KLT를 결합한 Hadamard 변환을, 추론 중에 곱해야 하는 곳에는 smoothing을 결합한 Hadamard 변환을 쓴다. Vim-T의 8비트 정확도는 75.6%가 된다.

공식 코드는 확인하지 못해 논문만으로 식을 풀었고, 필요한 실험은 Vim의 scan 순서를 바꾼 LocalVim-T의 공개 가중치로 했다. 확인한 내용은 다음과 같다.

1. Hadamard 변환 뒤에 분산이 고르지 않은 원인은 channel 사이의 상관이다. 상관이 없으면 분산이 몇천 배 달라도 변환 뒤에는 정확히 같아진다.
2. 분산을 똑같이 맞추어도 오차가 더 줄지는 않는다. LocalVim-T의 `in_proj`에서는 KLT를 더해도 Hadamard만 쓴 것보다 나아지지 않았다.
3. Matmul에 쓰는 16차원 rotation은 hidden channel 사이의 차이를 줄이지 못한다. LocalVim-T에서 오차는 0.8 dB만 줄었고, hidden channel마다 scale을 두면 11.4 dB 줄었다.
4. 분산을 똑같이 맞추는 smoothing 계수는 출력 오차를 가장 작게 하는 값이 아니다. 최적값은 분산과 weight의 크기를 함께 써야 나온다.
5. PScan에 더한 보정은 초기 상태가 0인 Mamba와 Vim에서 결과를 바꾸지 않는다. B를 만드는 weight만 나누면 충분하다.
6. 추가 연산 0.91%는 Mamba-2.8b의 값이다. 같은 식으로 세면 Vim-T에서는 16.6%이다.

## 전체 구조 (식 3~6)

Mamba block은 입력 $$x$$를 state와 gate 두 갈래로 나눈다. State 쪽은 depthwise conv와 SiLU를 지나 $$x'$$가 되고, 여기서 SSM의 파라미터를 만든다.

$$
\Delta=\mathrm{Softplus}(\mathrm{LoRA}(x')),\quad \bar{A}=e^{A\odot\Delta},\quad \bar{B}=(x'W_B)\odot\Delta,\quad C=x'W_C
$$

이 값으로 상태 $$h(t)$$를 차례로 갱신하고, 출력에 gate를 곱해 `out_proj`에 넣는다.

$$
h(t)=\bar{A}h(t-1)+\bar{B}x'(t),\qquad y_{ssm}(t)=C\,h(t),\qquad y_{out}=(y_{ssm}\odot z)W_o
$$

$$h(t)$$를 모든 시점에 대해 구하는 부분이 PScan이고, 그 출력과 $$C$$의 곱이 matmul이다. $$h(t)$$는 hidden channel마다 상태를 16개씩 가진 배열이다. Vim-T의 hidden channel은 384개이다.

논문이 양자화하기 어렵다고 본 곳은 gate를 만드는 `in_proj`의 weight, `out_proj`의 입력, matmul의 입력인 $$h(t)$$이다. 위치마다 다른 변환을 쓴다 (그림 4~6).

| 위치 | 변환 | 적용 방법 |
|---|---|---|
| Block 사이 (`out_proj`의 출력, `in_proj`의 입력) | KLT + Hadamard | Weight에 미리 곱한다. 모든 block이 같은 행렬을 쓴다 |
| Δ를 만드는 두 선형층 사이 | KLT + Hadamard | Weight에 미리 곱한다 |
| `out_proj`의 입력 | Smoothing + Hadamard | 추론할 때 Hadamard를 곱한다 |
| Matmul의 입력 h(t)와 C | Smoothing + Hadamard | 추론할 때 h(t)에 곱하고, C 쪽은 weight에 합친다 |

부록의 표 7에 적힌 양자화 대상은 선형층, conv, matmul의 입력이다. PScan의 recursion과 SiLU, 지수 함수는 여기에 없어 부동소수점으로 계산하는 것으로 보인다. 비전 모델에는 calibration으로 범위를 고정하는 static 방식을, 언어 모델에는 dynamic 방식을 쓴다.

## 양자화 오차와 crest factor (식 7)

$$b$$비트 균일 양자화는 최솟값과 최댓값으로 scale $$s$$와 zero point $$z$$를 정한다.

$$
\hat{x}=\Big(\mathrm{clamp}\Big(\Big\lfloor\frac{x}{s}\Big\rceil+z,\,0,\,2^b-1\Big)-z\Big)\cdot s
$$

$$
s=\frac{\max(x)-\min(x)}{2^b-1},\qquad z=\frac{-\min(x)}{s}
$$

반올림 오차를 균등 분포로 보면 분산은 $$s^2/12$$이다. 범위가 $$\pm M$$으로 대칭이면 신호의 에너지에 대한 오차의 비율은 다음과 같다.

$$
\frac{s^2/12}{\mathbb{E}[x^2]}=\frac{\kappa^2}{3(2^b-1)^2},\qquad \kappa=\frac{M}{\sqrt{\mathbb{E}[x^2]}}
$$

$$\kappa$$는 최댓값을 RMS로 나눈 crest factor이다. 직교 행렬을 곱해도 에너지는 변하지 않으므로 rotation이 바꾸는 것은 $$\kappa$$뿐이다. 8비트에서 신호 대 오차의 비(SQNR)는 $$\kappa=4$$이면 40.9 dB, $$\kappa=65$$이면 16.6 dB이다. 이 글의 비교는 모두 이 값을 기준으로 한다.

## Hadamard 변환의 한계 (식 8, 9)

$$m\times m$$ Hadamard 행렬 $$H$$의 원소는 모두 $$\pm1/\sqrt{m}$$이다. 한 channel에 몰린 큰 값을 $$m$$개 channel에 나누어 최댓값을 줄인다. 공분산이 $$\mathbf{C}=K\Lambda K^\top$$인 입력에 $$H$$를 곱하면 공분산과 $$l$$번째 channel의 분산은 다음과 같다.

$$
\mathbf{C}_{XH}=H^\top K\Lambda K^\top H,\qquad (\mathbf{C}_{XH})_{ll}=\sum_{j=1}^{m}\Big(\sum_{i=1}^{m}H_{il}K_{ij}\Big)^2\lambda_j
$$

논문은 이 값이 $$l$$마다 다르므로 고정된 직교 변환으로는 분산을 맞출 수 없다고 설명한다. $$K$$를 쓰지 않고 $$\mathbf{C}$$로 바로 전개하면 원인을 알 수 있다. $$H_{il}^2=1/m$$이므로 다음과 같다.

$$
(\mathbf{C}_{XH})_{ll}=\frac{1}{m}\mathrm{tr}(\mathbf{C})+\sum_{i\neq j}H_{il}H_{jl}\mathbf{C}_{ij}
$$

첫 항은 모든 channel에서 같다. 차이는 둘째 항, 곧 channel 사이의 공분산에서만 생긴다. 서로 상관이 없는 channel이라면 원래의 분산이 얼마나 다르든 변환 뒤에는 모두 평균값이 된다. 분산이 최대 3,634배 차이 나는 64차원 대각 공분산으로 계산하면 변환 뒤의 비는 1.000이다.

차이의 크기도 닫힌 식으로 나온다. Sylvester 방식의 $$H$$에서는 두 행을 원소마다 곱하면 번호가 두 행 번호의 XOR인 행이 된다. 그래서 XOR가 같은 channel 쌍의 공분산이 함께 더해진다.

$$
\frac{1}{m}\sum_{l}\Big((\mathbf{C}_{XH})_{ll}-\frac{\mathrm{tr}(\mathbf{C})}{m}\Big)^2=\frac{1}{m^2}\sum_{d\neq0}g(d)^2,\qquad g(d)=\sum_{i}\mathbf{C}_{i,\,i\oplus d}
$$

부록 A.3은 4×4 행렬로 이 현상을 보인다. 같은 행렬로 다시 계산한 분산은 다음과 같다.

| 변환 | 열마다의 분산 | 최대 / 최소 |
|---|---|---|
| 없음 | 6.00, 6.67, 8.67, 20.67 | 3.4 |
| Hadamard | 1.83, 30.50, 7.50, 2.17 | 16.6 |
| KLT + Hadamard | 10.50, 10.50, 10.50, 10.50 | 1.0 |

상관이 큰 이 예제에서는 Hadamard 변환이 분산의 차이를 오히려 키운다. 논문에는 Hadamard 뒤의 셋째 값이 8.75로 적혀 있다. 그러면 분산의 합이 43.25가 되어 변환 전의 42.00과 맞지 않으므로 잘못 적힌 값이다.

## KLT를 결합한 rotation (식 10~13)

고유벡터 행렬 $$K$$를 먼저 곱하면 channel 사이의 상관이 없어진다. 그 상태에서는 앞에서 본 것처럼 Hadamard 변환이 분산을 정확히 같게 만든다.

$$
H_K=KH,\qquad \mathbf{C}_{XH_K}=H^\top K^\top K\Lambda K^\top KH=H^\top\Lambda H
$$

$$
(\mathbf{C}_{XH_K})_{ll}=\sum_{j=1}^{m}H_{jl}^2\lambda_j=\frac{1}{m}\sum_{j=1}^{m}\lambda_j
$$

$$H_K$$도 직교 행렬이다. 앞 층의 weight에 $$H_K$$를, 다음 층의 weight에 $$H_K^\top$$를 곱해 두면 출력은 그대로이고 추론 중의 연산도 늘지 않는다.

다만 $$K$$ 하나는 공분산 하나에만 맞는다. 그림 4(b)를 보면 residual connection으로 이어진 모든 block이 embedding부터 head까지 같은 $$H_K$$를 쓴다. Block마다 공분산이 다르므로 분산이 정확히 같아지는 것은 $$K$$를 구한 공분산뿐이고, 입력과 weight의 분산을 동시에 맞출 수도 없다. 논문은 어느 층의 무엇으로 $$K$$를 구했는지 적지 않았다.

LocalVim-T의 `in_proj` 입력으로 네 경우를 비교했다. 분산의 비는 channel 사이의 최대 / 최소를 block 20개에서 구한 중앙값이고, SQNR은 weight를 곱한 출력에서 잰 값의 평균이다.

| `in_proj` 입력의 변환 | 분산의 비 | Crest factor | 출력 SQNR (dB) |
|---|---|---|---|
| 없음 | 34.8 | 12.3 | 34.6 |
| Hadamard | 3.6 | 4.7 | 41.5 |
| KLT + Hadamard, block마다 | 1.0 | 4.8 | 41.4 |
| KLT + Hadamard, 모든 block이 공유 | 2.4 | 4.9 | 41.2 |

Hadamard만으로 오차가 6.9 dB 줄었고 KLT를 더한 이득은 없었다. 분산을 완전히 같게 만들어도 crest factor가 그대로이기 때문이다. 논문에서는 Vim-T†의 정확도가 33.9%에서 47.7%로 올랐으므로 모델에 따라 다르겠지만, KLT의 효과는 분산이 아니라 crest factor로 확인하는 편이 정확하다.

## Smoothing을 결합한 rotation (식 14~16)

`out_proj`의 입력은 gate를 원소마다 곱한 값이라 앞 층의 weight에 rotation을 미리 넣을 수 없다. 추론할 때 곱해야 하는데, $$K$$는 원소가 모두 채워진 행렬이라 384×384 곱셈이 더 든다. 논문은 KLT 대신 channel마다 scale을 나누는 smoothing을 쓰고, 빠른 알고리즘이 있는 Hadamard 변환만 추론 중에 계산한다.

SiLU는 입력에 곱한 scale을 그대로 내보내지 못하므로 S-SiLU로 바꾼다.

$$
\text{S-SiLU}(x,s)=x\odot\sigma(s\odot x)
$$

$$W_g'=W_g\oslash s_{out}$$, $$W_o'=s_{out}\odot W_o$$로 두면 출력이 바뀌지 않는다.

$$
\text{S-SiLU}(xW_g',s_{out})=\frac{xW_g}{s_{out}}\odot\sigma(xW_g)=\frac{\mathrm{SiLU}(xW_g)}{s_{out}}
$$

$$
y_{out}=\big[y_{ssm}\odot\text{S-SiLU}(xW_g',s_{out})\big]W_o'
$$

### Smoothing 계수의 최적값

논문은 $$s$$를 구하는 방법을 적지 않고, 분산을 고르게 하는 것이 목적이라고만 설명한다. 출력의 오차를 기준으로 계산하면 분산을 똑같이 맞추는 값은 최적이 아니다.

입력 channel의 RMS를 $$\sigma_i$$, 다음 weight에서 그 channel에 해당하는 벡터의 norm을 $$w_i$$라고 한다. Hadamard 변환 뒤의 crest factor가 일정하다고 보면 오차의 분산은 변환된 입력의 평균 에너지에 비례하고, 역변환하면 모든 channel에 고르게 나뉜다. 출력의 오차는 다음에 비례한다.

$$
E(s)=\Big(\sum_i\frac{\sigma_i^2}{s_i^2}\Big)\Big(\sum_i s_i^2w_i^2\Big)\ \ge\ \Big(\sum_i\sigma_iw_i\Big)^2
$$

Cauchy-Schwarz 부등식이고, 등호는 $$s_i^2=\sigma_i/w_i$$일 때 성립한다. SmoothQuant에서 $$\alpha=0.5$$로 둔 식과 같은 형태이다. 분산을 똑같이 맞추는 $$s_i=\sigma_i$$는 $$\alpha=1$$에 해당한다. $$w_i$$가 모두 같으면 이때의 $$E$$는 smoothing을 하지 않은 $$s_i=1$$과 정확히 같다. 두 경우 모두 $$m\sum_i\sigma_i^2w^2$$이다.

LocalVim-T의 `out_proj` 입력으로 확인한 결과는 다음과 같다.

| `out_proj` 입력의 변환 | 분산의 비 | Crest factor | 출력 SQNR (dB) |
|---|---|---|---|
| 없음 | 2,330 | 78.4 | 20.2 |
| 99.99% 지점에서 clipping | 2,330 | 28.4 | 19.1 |
| Smoothing만 (α = 0.5) | 53 | 54.3 | 22.1 |
| Hadamard | 2.4 | 8.4 | 34.4 |
| KLT + Hadamard, block마다 | 1.0 | 9.5 | 32.4 |
| Smoothing (α = 0.5) + Hadamard | 2.3 | 9.0 | 35.2 |
| Smoothing (α = 1) + Hadamard | 2.1 | 10.7 | 31.9 |

줄어든 오차의 대부분인 14.2 dB는 Hadamard 변환에서 나온다. $$\alpha=0.5$$의 smoothing은 여기에 0.8 dB를 더하고, 분산을 똑같이 맞춘 $$\alpha=1$$은 2.5 dB를 잃는다. KLT로 분산을 똑같이 맞춘 경우도 Hadamard만 쓴 것보다 나쁘다.

### PScan과 식 16

Matmul에서는 $$h(t)$$를 $$s_{mm}$$으로 나누고 $$C$$에 $$s_{mm}$$을 곱한다. $$A$$가 대각이어서 상태 16개는 서로 섞이지 않으므로 나눗셈이 recursion을 그대로 통과한다.

$$
\frac{h(t)}{s_{mm}}=\bar{A}(t)\,\frac{h(t-1)}{s_{mm}}+\frac{\bar{B}(t)}{s_{mm}}\,x'(t)
$$

$$B$$를 만드는 weight를 $$s_{mm}$$으로 나누면 된다. 논문은 여기에 첫 시점의 지수를 바꾸는 보정을 더했다 (식 16).

$$
A\Delta(1)-\ln s_{mm}\quad\Longrightarrow\quad e^{A\Delta(1)-\ln s_{mm}}=\frac{\bar{A}(1)}{s_{mm}}
$$

$$\bar{A}(1)$$은 $$h(0)$$에만 곱해진다. Mamba와 Vim은 $$h(0)=0$$에서 시작하므로 이 보정은 아무 영향이 없다. 무작위 입력으로 계산해도 $$B$$만 나눈 결과와 보정까지 한 결과가 완전히 같았다. 밖에서 구한 초기 상태를 넣을 때만 필요하다.

### Matmul에서 rotation의 한계

$$h(t)$$와 $$C$$가 함께 쓰는 축은 상태 16개뿐이라 rotation도 이 축에서만 할 수 있다.

$$
y_d=\sum_{n=1}^{16}h_{d,n}C_n=\sum_{n=1}^{16}(hH)_{d,n}(CH)_n
$$

Hidden channel $$d$$마다 따로 섞이므로 두 가지 한계가 있다. 첫째, channel마다의 에너지가 변하지 않는다. 둘째, 최댓값은 $$\sqrt{16}$$배까지만 줄어든다.

$$
\sum_n (hH)_{d,n}^2=\sum_n h_{d,n}^2,\qquad \max_n\lvert(hH)_{d,n}\rvert\ \ge\ \frac{\lVert h_d\rVert}{\sqrt{16}}\ \ge\ \frac{\max_n\lvert h_{d,n}\rvert}{4}
$$

SQNR로는 12 dB가 상한이고, 큰 값이 상태 하나에 몰려 있을 때만 얻는다. 큰 값이 특정 hidden channel에 몰려 있으면 효과가 없다.

LocalVim-T의 $$h(t)$$가 이 경우이다. Block 20개의 중앙값으로 보면 에너지의 최대 / 중앙값은 hidden channel 384개 사이에서 312배, 상태 16개 사이에서 8.7배이다. 한편 matmul에서 더하는 축은 상태뿐이라 hidden channel마다 다른 scale을 써도 된다. 출력 $$y_d$$에 그 scale을 한 번 곱하면 된다.

| h(t)의 양자화 | Scale의 수 | 출력 SQNR (dB) |
|---|---|---|
| 그대로 | 1 | 20.0 |
| Hadamard | 1 | 20.8 |
| Smoothing (α = 0.5) + Hadamard | 1 | 21.2 |
| Hidden channel마다 scale | 384 | 31.4 |
| Hidden channel마다 scale + Hadamard | 384 | 33.1 |

논문의 방법으로는 오차가 1.2 dB 줄고, hidden channel마다 scale을 두면 11.4 dB 줄어든다. 정수 연산에서는 출력에 scale을 한 번 곱하는 과정이 원래 있으므로 추가 연산도 없다.

## 추가 비용 (식 37, 38)

Smoothing 계수는 Mamba-2.8b의 block 64개에서 (5,120 + 16) × 64 = 328,704개로 파라미터의 0.012%이다. 추론 중의 Hadamard 변환은 원소마다 $$\log_2$$만큼의 덧셈이 필요하다. Token 1,024개를 처리할 때의 비율은 다음과 같다.

$$
\frac{(1024\times5120\times16\times\log_2 16+1024\times5120\times\log_2 5120)\times64}{2.8\times10^{12}}\approx0.91\%
$$

더해지는 25.6G 가운데 21.5G(84%)가 matmul의 rotation이다. 이 비율은 모델이 작을수록 커진다. 선형층의 연산은 hidden channel 수의 제곱에 비례하고 Hadamard 변환은 거의 1제곱에 비례하기 때문이다. 같은 식을 다른 모델에 적용했다.

| 모델 | 전체 곱셈 | Matmul의 rotation | `out_proj`의 rotation | 추가 비율 |
|---|---|---|---|---|
| Mamba-2.8b | 2,850G | 21.47G | 4.13G | 0.9% |
| Mamba-370m | 385G | 6.44G | 1.11G | 2.0% |
| Vim-B | 19.6G | 0.93G | 0.08G | 5.1% |
| Vim-S | 5.3G | 0.46G | 0.04G | 9.5% |
| Vim-T | 1.5G | 0.23G | 0.02G | 16.6% |

덧셈을 곱셈과 같은 비용으로 센 논문의 방식을 따랐다. 양자화하기 전의 값에 적용하는 변환이라 이 덧셈은 8비트가 아니라 부동소수점으로 해야 한다. 실제 구현에서는 비율이 더 커질 수 있다. 5,120과 384는 2의 거듭제곱이 아니어서 빠른 알고리즘만으로 계산할 수 없다. QuaRot의 공개 코드는 이런 크기에서 40차나 12차 Hadamard 행렬을 직접 곱하므로, `out_proj`의 변환은 원소마다 식의 12.3번과 8.6번이 아니라 47번과 17번의 연산이 필요하다.

## 실험 결과

비전 모델의 정확도이다 (표 1). Vim은 ImageNet, Mamba-3d는 UCF-101에서 쟀고, †는 이미지를 더 촘촘하게 나누어 추가로 학습한 모델이다.

| 비트 | 방법 | Vim-T | Vim-T† | Vim-S | Vim-B | Mamba-2d S | Mamba-3d |
|---|---|---|---|---|---|---|---|
| FP16 | 원래 모델 | 76.1 | 78.3 | 80.5 | 80.3 | 81.7 | 89.6 |
| W8A8 | RTN | 37.4 | 32.4 | 68.8 | 52.2 | 80.3 | 87.9 |
| W8A8 | SmoothQuant | 37.7 | 32.3 | 68.7 | 52.1 | 80.3 | 87.9 |
| W8A8 | QuaRot | 59.3 | 57.4 | 73.8 | 73.8 | 80.8 | 88.0 |
| W8A8 | MambaQuant | 75.6 | 77.8 | 80.3 | 80.1 | 81.2 | 89.0 |
| W4A8 | RTN | 26.3 | 25.0 | 66.1 | 46.2 | 40.6 | 86.1 |
| W4A8 | QuaRot | 52.7 | 48.5 | 72.0 | 72.8 | 80.1 | 86.9 |
| W4A8 | MambaQuant | 72.1 | 73.7 | 79.4 | 79.8 | 80.4 | 88.4 |

RTN은 최솟값과 최댓값으로 범위를 정하고 반올림만 한 결과이다. 8비트에서 MambaQuant의 하락은 0.2~0.6점이다. Mamba-ND는 RTN만으로도 1.4~1.7점밖에 떨어지지 않아 Vim만큼 어려운 모델이 아니다.

언어 모델은 데이터셋 다섯 개의 평균 정확도이다 (표 2).

| 비트 | 방법 | 370m | 790m | 1.4b | 2.8b |
|---|---|---|---|---|---|
| FP16 | 원래 모델 | 50.9 | 54.8 | 58.6 | 62.2 |
| W8A8 | RTN | 45.7 | 44.9 | 53.9 | 58.4 |
| W8A8 | QuaRot | 48.8 | 51.6 | 56.9 | 59.3 |
| W8A8 | MambaQuant | 50.0 | 53.8 | 58.3 | 62.1 |
| W4A8 | RTN | 36.2 | 35.4 | 51.6 | 54.8 |
| W4A8 | QuaRot | 43.4 | 40.0 | 53.8 | 58.5 |
| W4A8 | MambaQuant | 43.9 | 45.8 | 54.3 | 58.5 |

Weight를 4비트로 줄이면 3.7~9.0점 떨어지고, 2.8b에서는 QuaRot과 같다.

## Ablation Study

두 rotation을 차례로 더한 결과이다 (표 3, 4). KLT의 이득은 같은 자리에 Hadamard만 쓴 경우와, smoothing의 이득은 online Hadamard만 쓴 경우와 비교할 수 있다.

| 구성 (W8A8) | Vim-T† | Mamba-790m |
|---|---|---|
| RTN | 32.4 | 44.2 |
| Offline Hadamard | 33.9 | 50.8 |
| Offline KLT + Hadamard | 47.7 | 51.3 |
| 위 + online Hadamard | 69.7 | 51.8 |
| 위 + online smoothing + Hadamard | 77.8 | 53.3 |

Vim-T†에서 가장 크게 오른 것은 online Hadamard를 더했을 때의 22.0점이다. 논문은 이 이득이 `out_proj`와 matmul 가운데 어디에서 나왔는지 나누지 않았다. 앞의 계산에서는 matmul의 rotation이 추가 연산의 대부분이면서 효과는 작았으므로 중요한 비교이다.

LocalVim-T의 모든 입력을 8비트로 양자화하고 rotation의 구성만 바꾸어 비교했다. Weight는 양자화하지 않았고, calibration에는 20장, 평가에는 20개 class의 ImageNet 검증 이미지 200장을 썼다. 200장의 정확도는 표준 오차가 3점쯤이라, 원래 모델의 출력 분포와의 KL divergence를 함께 적었다.

| `in_proj`, `out_proj`의 입력 | h(t)의 양자화 | Top-1 | 예측 일치 | KL divergence |
|---|---|---|---|---|
| 변환 없음 | 변환 없음 | 74.0 | 90.5 | 0.133 |
| Hadamard | Hadamard | 77.0 | 91.0 | 0.062 |
| KLT, smoothing + Hadamard | Smoothing + Hadamard | 76.0 | 85.0 | 0.109 |
| 변환 없음 | Hidden channel마다 scale | 80.5 | 93.5 | 0.052 |
| Hadamard | Hidden channel마다 scale | 78.5 | 96.5 | 0.021 |
| KLT, smoothing + Hadamard | Hidden channel마다 scale | 79.5 | 95.5 | 0.020 |
| 원래 모델 | 원래 모델 | 78.0 | 100 | 0 |

예측 일치는 원래 모델과 같은 class를 고른 이미지의 비율이다. 셋째 줄이 논문의 구성이다. `in_proj`에는 모든 block이 공유하는 KLT와 Hadamard를, `out_proj`와 matmul에는 $$\alpha=0.5$$의 smoothing과 Hadamard를 썼다. KLT를 구하는 입력과 smoothing 계수는 논문에 적혀 있지 않아 직접 정한 것이므로 논문의 구현과 다를 수 있다.

결과를 가장 크게 바꾼 것은 $$h(t)$$의 scale이다. 다른 변환 없이 이것만 써도 KL이 0.133에서 0.052로 줄고, Hadamard까지 쓰면 0.021이 된다. $$h(t)$$를 hidden channel마다 양자화한 뒤에는 KLT와 smoothing을 더해도 차이가 없었다 (짝지은 t 값 0.9). 논문의 구성이 Hadamard만 쓴 것보다 나쁘게 나온 것은 smoothing 계수를 $$C$$가 넘겨받기 때문으로 추정한다. $$C$$의 SQNR은 42.1 dB에서 40.9 dB로 낮아졌는데 $$h(t)$$는 19.5 dB와 19.3 dB로 나아지지 않았다.

Calibration 이미지의 수는 두 방식에 반대로 작용한다. Tensor 전체의 최솟값과 최댓값은 이미지가 늘수록 넓어지기만 한다. 변환 없는 구성에서 100장을 쓰면 KL이 0.187로 더 커졌다 (짝지은 t 값 3.7). Hidden channel마다 범위를 정할 때는 이미지가 적으면 새 입력의 값이 범위를 벗어난다. Matmul 80곳의 출력 SQNR을 검증 이미지 20장으로 잰 평균은 다음과 같다.

| Calibration 이미지 | 5장 | 10장 | 20장 | 50장 | 100장 |
|---|---|---|---|---|---|
| Tensor 하나의 범위 (dB) | 21.3 | 20.6 | 19.8 | 19.3 | 18.8 |
| Hidden channel마다 범위 (dB) | 25.0 | 28.1 | 30.8 | 32.3 | 33.0 |
| Channel 쪽이 더 나쁜 곳 | 22 | 4 | 0 | 0 | 0 |

## 한계와 의문점

- 4비트 weight의 하락: 서론은 비전 모델에서 약 1%라고 적었지만 Vim-T는 4.0점, Vim-T†는 4.6점 떨어진다.
- 표 사이의 불일치: 같은 조건인데 본문의 표 1, 2와 부록의 표 5, 6에서 값이 다른 곳이 13개이다. Vim-S†의 RTN은 68.8과 72.8로 4점 차이가 난다. 제안 방법의 값은 최대 0.6점 다르므로 결론은 바뀌지 않는다. 표 3의 38.9에 적힌 상승폭 3.9도 13.9가 맞다.
- Calibration 데이터: ImageNet의 test set에서 뽑은 128장을 썼다고 적혀 있다. 평가에 쓴 이미지로 범위를 정했다면 실제보다 유리한 결과이다.
- 분산이라는 기준: 논문은 분산이 같아지는 것을 목표로 삼았다. 오차를 정하는 것은 crest factor와 다음 weight의 크기이고, LocalVim-T에서는 분산을 똑같이 맞춘 변환이 Hadamard만 쓴 것보다 낫지 않았다.
- Baseline의 차이: 같은 Vim-T를 8비트로 양자화해도 논문마다 값이 크게 다르다. 무엇을 양자화하는지가 다르기 때문이다. QMamba는 †를 쓴 모델의 값이다.

| 논문 | 양자화 대상 | 원래 정확도 | Min/max | SmoothQuant | 제안 방법 |
|---|---|---|---|---|---|
| MambaQuant | 선형층, conv, matmul | 76.1 | 37.4 | 37.7 | 75.6 |
| PTQ4VM (WACV 2025) | 선형층 | 76.1 | 57.8 | 74.7 | 75.8 |
| QMamba | SSM 내부 포함 | 78.3 | 1.4 | 없음 | 65.2 |

- Token 사이의 차이: rotation은 channel 축에서만 섞으므로 token마다 크기가 다른 문제는 그대로 남는다. PTQ4VM은 Vim의 CLS token이 이미지 token보다 훨씬 작다고 보고했고, CLS token만 FP16으로 두면 57.8%가 73.6%로 회복된다. LocalVim-T의 `out_proj`에서도 Hadamard를 쓴 뒤 전체 SQNR은 34.1 dB인데 CLS token만 보면 22.3 dB이다. 논문은 이 문제를 다루지 않는다.
- 그림 2(d)~(f): hidden channel 384개의 분산이 online 변환 뒤에 고르게 바뀐 그림이다. 부록에 적힌 16차원 rotation은 상태 16개를 합친 channel의 에너지를 바꾸지 않으므로 이 그림과 맞지 않는다. 상태 하나만 그렸을 가능성이 있지만 논문만으로는 확인할 수 없다.

## 실무 적용 시 고려사항

- Matmul의 입력: rotation보다 hidden channel마다 scale을 두는 방법을 먼저 시도하는 것이 좋다. Matmul은 channel마다 따로 계산되므로 depthwise conv의 per-channel 양자화처럼 출력에 곱하는 상수만 달라진다. Calibration 이미지는 20장 이상을 쓴다. 5장으로는 matmul 80곳 가운데 22곳이 tensor 하나의 범위를 쓴 것보다 나빴다.

```python
import torch


def channel_range(hs):
    # hs: calibration에서 모은 h(t)의 list, (B, L, D, N)
    lo = torch.stack([h.amin((0, 1, 3)) for h in hs]).amin(0)
    hi = torch.stack([h.amax((0, 1, 3)) for h in hs]).amax(0)
    lo, hi = lo.clamp(max=0), hi.clamp(min=0)
    scale = ((hi - lo) / 255).clamp(min=1e-8)
    return scale, (-lo / scale).round()             # (D,), (D,)


def matmul_int8(h, C, scale, zero, c_scale):
    q = (h / scale[:, None] + zero[:, None]).round().clamp(0, 255)
    c = (C / c_scale).round().clamp(-127, 127)      # C: (B, L, N)
    y = torch.einsum("bldn,bln->bld", q - zero[:, None], c)
    return y * (scale * c_scale)                    # channel마다 한 번
```

- 변환을 고르는 기준: 층마다 crest factor와, weight를 곱한 뒤의 SQNR을 먼저 잰다. LocalVim-T에서는 Hadamard 변환만으로 `in_proj`와 `out_proj`의 이득을 거의 다 얻었다. KLT는 이득이 확인될 때만 더해도 된다.
- Smoothing 계수: $$\alpha=0.5$$에서 시작한다. 분산을 똑같이 맞추는 $$\alpha=1$$은 Hadamard만 쓴 것보다 나빴다.
- Clipping: Mamba의 큰 값은 잘라도 되는 잡음이 아니다. 모든 입력을 99.99% 지점에서 자르면 LocalVim-T의 정확도가 78.0%에서 61.5%로 떨어졌다.
- 작은 모델의 비용: online Hadamard는 부동소수점 덧셈이고 Vim-T에서는 전체 연산의 16.6%에 해당한다. 정수 연산만 지원하는 NPU에서는 이 변환과 PScan을 따로 처리해야 한다. PScan의 곱셈은 지수 함수를 빼고도 Vim-T 전체의 11.7%이다.
- RMSNorm의 gain: block 사이의 rotation을 weight에 합치려면 RMSNorm이 channel마다 곱하는 gain을 먼저 `in_proj`의 weight로 옮겨야 한다. RMS로 나누는 부분은 rotation과 순서를 바꿀 수 있지만 gain은 바꿀 수 없다.

## 결론

MambaQuant는 Hadamard 변환 하나로 해결되지 않던 Mamba의 8비트 양자화를 원래 정확도에 가깝게 끌어올렸다. 어디에 어떤 변환을 넣을 수 있는지 정리한 부분, 특히 gate와 PScan을 지나 smoothing을 weight에 합치는 방법이 유용하다.

설명의 근거인 분산은 오차를 정하는 양이 아니다. LocalVim-T를 출력 오차로 다시 재면 `in_proj`와 `out_proj`에서는 Hadamard 변환이 이득의 대부분이었고, KLT와 smoothing을 더한 효과는 최종 출력에서 확인되지 않았다. Matmul에서는 rotation보다 hidden channel마다 scale을 두는 간단한 방법이 훨씬 효과가 컸다.
