---
layout: post
title: "[논문리뷰] BinaryAttention: One-Bit QK-Attention for Vision and Diffusion Transformers"
date: 2026-04-28 22:02:00 +0900
redirect_from:
  - /논문리뷰/2026/04/09/BinaryAttention/
categories:
  - 논문리뷰
tags:
  - Quantization
  - Vision Transformer
  - Diffusion Transformer
  - CVPR 2026
excerpt: "BinaryAttention 논문 리뷰. Attention의 query와 key를 부호만 남겨 1비트로 양자화한 CVPR 2026 논문으로, 수식 유도와 공개 코드 분석을 함께 정리했다."
math: true
---

> CVPR 2026. [[논문 링크](https://arxiv.org/abs/2603.09582)] [[Github](https://github.com/EdwardChasel/BinaryAttention)]  
> 저자: Chaodong Xiao, Zhengqiang Zhang, Lei Zhang (The Hong Kong Polytechnic University, OPPO Research Institute)  
> 출판일: 2026년 3월 10일 (arXiv)  
> 리뷰 기준: arXiv v1 (2026년 3월 10일), 공식 저장소 2026년 3월 17일 커밋

## 소개

Vision Transformer(ViT)의 attention은 token 수의 제곱에 비례하는 행렬곱을 두 번 수행한다. Query와 key로 $$N \times N$$ 크기의 logit을 만드는 곱과, softmax를 거친 weight를 value에 곱하는 곱이다. 입력 해상도가 커지면 이 두 곱이 연산량의 대부분을 차지한다. 기존 attention 양자화는 query와 key를 8비트나 4비트로 줄였다. BinaryAttention은 query와 key에서 부호만 남겨 내적을 XNOR와 popcount로 계산하고, attention weight와 value는 8비트 정수로 양자화한다.

논문은 full precision(FP)으로 학습된 모델에서 시작해 quantization-aware training(QAT)을 300 epoch 진행한다. ImageNet-1K top-1은 T/S/B에서 72.88/80.24/82.04%로, 원래 DeiT의 72.2/79.8/81.8%보다 높다 (Table 1). A100에서 측정한 attention kernel의 속도는 FlashAttention2의 약 2배다 (Figure 3).

이전에 정리한 [APHQ-ViT](https://minukj1224.github.io/%EB%85%BC%EB%AC%B8%EB%A6%AC%EB%B7%B0/2026/01/05/APHQ-ViT/)와는 양자화하는 대상과 방법이 다르다. APHQ-ViT는 보정용 이미지 1,024장으로 모델 전체의 weight와 activation을 3~4비트로 줄인다. BinaryAttention은 attention의 행렬곱 두 개만 양자화하고 ImageNet 학습 데이터 전체로 다시 학습한다. Weight는 양자화하지 않으므로 모델 파일의 크기는 줄지 않는다.

이 글에서는 논문의 식을 모두 전개하고 공개 코드를 확인했다. 확인한 내용은 다음과 같다.

1. Theorem 1은 query와 key를 하나씩 짝지은 표본의 채널 공분산에 대한 식이다. Attention이 쓰는 임의의 쌍에서는 부호 내적이 두 vector의 각도로 정해지고, head dimension 64에서 표준편차 0.096의 오차가 붙는다.
2. Scale $$\mu_q\mu_k$$는 logit의 제곱 오차를 최소로 하지만 key의 순위는 바꾸지 못한다. Scale을 $$\pi/2$$배로 키우면 attention의 균일화는 없어지는데, 원래 분포와의 차이는 더 커진다.
3. 식 7과 공개 코드는 softmax를 거친 weight를 1/255 단위로 반올림한다. Token이 510개 이상이면 균일한 attention의 출력이 0이 된다. 논문의 Algorithm 1은 다른 방식으로 양자화해서 이 문제가 없다.
4. 표의 OPs는 INT8 곱셈을 1/4로 세어야 재현되고, 이 계수는 논문에 없다. 224×224 입력의 DeiT-B에서 줄어드는 OPs는 3.4%다.
5. Kernel 속도 2배는 head dimension 128에서 측정한 값이고 DeiT의 head dimension은 64다. 모델 전체의 배속은 patch 크기 8에서 1024×1024 입력일 때 1.51배, 256×256 입력일 때 0.95배다.
6. Bias를 추가하면서 늘어난 메모리는 layer마다 int64로 저장한 위치 index의 크기와 0.3% 이내로 같다. Index 하나를 공유하면 1/12로 줄어든다.
7. FP 모델보다 높은 정확도는 300 epoch의 추가 학습과 relative position bias를 포함한 값이다. 같은 조건으로 학습한 FP 모델의 결과는 논문에 없다.
8. Table 6의 RMSE 0.42와 0.51은 softmax를 거친 weight에서는 나올 수 없는 값이다. Token 197개에서 상한이 0.10이다.

## Attention과 양자화의 기본 식

### Uniform quantization과 binary quantization

논문은 번호가 없는 양자화 식 두 개에서 시작한다. Uniform quantization은 값을 scale $$s$$로 나눠 반올림하고 zero point $$z$$를 더한다.

$$
\tilde{x} = \lceil x / s \rfloor + z, \qquad \hat{x} = s\,(\tilde{x} - z)
$$

Binary quantization은 부호와 scale 하나만 남긴다. 부호 함수는 0 이상을 1로, 나머지를 -1로 바꾼다.

$$
\hat{x} = \alpha\,\mathrm{sign}(x)
$$

논문은 $$\alpha$$를 최적 scale이라고 부르고 식은 적지 않았다. 제곱 오차를 $$\alpha$$로 미분하면 구할 수 있다.

$$
\frac{\partial}{\partial \alpha} \lVert x - \alpha\,\mathrm{sign}(x) \rVert_2^2 = 2\alpha d - 2 \sum_{c=1}^{d} \lvert x_c \rvert = 0
\quad\Longrightarrow\quad
\alpha^{*} = \frac{1}{d} \sum_{c=1}^{d} \lvert x_c \rvert
$$

최적 scale은 절댓값의 평균이고, 이때 남는 제곱 오차는 $$\lVert x \rVert_2^2 - d\,(\alpha^{*})^2$$다. $$x$$가 평균 0인 가우시안이면 $$\alpha^{*} = \sigma\sqrt{2/\pi}$$이므로 에너지의 $$1 - 2/\pi$$, 즉 36.3%가 오차로 남는다. SQNR로는 4.40 dB다.

### Softmax attention의 두 해석 (식 1~3)

식 1은 표준 softmax attention이다.

$$
y_i = \sum_{j=1}^{N} P_{ij}\,v_j, \qquad
P_{ij} = \frac{\exp(q_i^\top k_j / \sqrt{d})}{\sum_{l=1}^{N} \exp(q_i^\top k_l / \sqrt{d})}
$$

논문은 $$q_i$$와 $$k_j$$를 L2 정규화한 경우(QK-Norm)를 가정하고 이 식을 두 가지로 바꿔 쓴다. 길이가 1이면 $$q_i^\top k_j = 1 - \lVert q_i - k_j \rVert_2^2 / 2$$이고, 모든 key에 공통인 상수는 softmax의 분모와 약분된다.

$$
P_{ij} \propto \exp\left(-\lVert q_i - k_j \rVert_2^2 / \tau\right), \qquad
P_{ij} \propto \exp\left(\cos\theta_{ij} / \tau\right)
$$

앞의 식이 식 2, 뒤의 식이 식 3이다. 두 식의 $$\tau$$는 서로 다른 값이다. Logit을 $$T$$로 나누는 attention에서 식 3의 $$\tau$$는 $$T$$이고 식 2의 $$\tau$$는 $$2T$$다.

DeiT는 QK-Norm을 쓰지 않는다. Key의 길이가 서로 다르면 $$\lVert k_j \rVert_2^2$$가 key마다 달라 약분되지 않으므로 식 2가 성립하지 않는다. 반면 부호만 남긴 vector의 길이는 항상 $$\sqrt{d}$$다. Binary attention에서는 두 해석이 가정 없이 성립하고, 그 대신 key의 길이가 logit에 주던 영향이 없어진다.

### Hamming distance (식 4)

$$s_i = \mathrm{sign}(q_i)$$, $$t_j = \mathrm{sign}(k_j)$$로 쓴다. 두 vector에서 부호가 다른 채널의 수가 Hamming distance $$\lVert s_i - t_j \rVert_H$$다. 부호가 같은 채널은 내적에 1을, 다른 채널은 -1을 더한다.

$$
S_{ij} = s_i^\top t_j = \left(d - \lVert s_i - t_j \rVert_H\right) - \lVert s_i - t_j \rVert_H = d - 2\,\lVert s_i - t_j \rVert_H
$$

모든 key에 공통인 상수 $$d$$를 약분하면 식 4가 된다.

$$
P_{ij} \propto \exp\left(-\lVert s_i - t_j \rVert_H / \tau\right)
$$

두 vector의 길이가 모두 $$\sqrt{d}$$이므로 논문은 이 내적을 $$d\cos\theta$$로도 쓴다. 이때의 $$\theta$$는 q와 k가 아니라 부호 vector s와 t 사이의 각도다.

XNOR로 부호가 같은 채널을 1로 만들고 popcount로 그 개수 $$a$$를 세면 내적은 $$2a - d$$이므로 곱셈이 필요 없다. 내적은 $$-d$$부터 $$d$$까지 2 간격의 값이므로 $$d + 1$$가지다. DeiT의 head dimension은 64이므로 logit은 65가지 값만 가질 수 있다. 서로 독립인 가우시안 q와 k로 계산하면, 한 query에 대한 token 197개의 logit은 평균 21가지 값으로 나뉜다. 값이 같은 key 사이에서는 순위를 구분할 수 없다.

## 1비트 내적이 보존하는 정보 (Theorem 1)

### Theorem 1의 증명

Theorem 1은 q와 k가 평균 0인 결합 가우시안일 때 두 부호 vector의 외적에 대한 식이다.

$$
\mathbb{E}\left[s\,t^\top\right] = \frac{2}{\pi} \arcsin C, \qquad C = D_q^{-1/2}\,\Sigma_{qk}\,D_k^{-1/2}
$$

$$\Sigma_{qk}$$는 q와 k의 공분산이고, $$D_q$$와 $$D_k$$는 각각의 채널별 분산을 대각에 놓은 행렬이다. Arcsin은 원소마다 적용한다. 외적의 원소 하나는 q의 한 채널과 k의 한 채널로 정해진다. 두 채널을 각각의 표준편차로 나눈 값을 $$x$$와 $$y$$, 상관계수를 $$\rho$$로 쓰면 부호의 곱의 기댓값은 $$4P(x \ge 0, y \ge 0) - 1$$이다. 이 확률을 극좌표로 적분한다.

$$
P(x \ge 0, y \ge 0) = \frac{1}{2\pi\sqrt{1-\rho^2}} \int_0^{\pi/2} \int_0^{\infty} \exp\left(-\frac{R^2 (1 - \rho \sin 2\theta)}{2(1-\rho^2)}\right) R\,dR\,d\theta
$$

반지름 방향의 적분은 $$(1-\rho^2)/(1-\rho\sin 2\theta)$$이고, 이를 각도로 적분하면 다음과 같다.

$$
\int_0^{\pi/2} \frac{d\theta}{1 - \rho \sin 2\theta} = \frac{\pi/2 + \arcsin\rho}{\sqrt{1-\rho^2}}
$$

모두 곱하면 $$1 - \rho^2$$가 들어간 항이 약분된다.

$$
P(x \ge 0, y \ge 0) = \frac{1}{4} + \frac{\arcsin\rho}{2\pi}, \qquad
\mathbb{E}\left[\mathrm{sign}(x)\,\mathrm{sign}(y)\right] = \frac{2}{\pi}\arcsin\rho
$$

논문의 증명에는 밀도 함수의 분모가 $$2\pi\sqrt{1-\rho}$$로 적혀 있는데, $$2\pi\sqrt{1-\rho^2}$$의 오기다. 적힌 대로 계산하면 확률이 $$\sqrt{1+\rho}$$배가 되어 $$\rho = 0.5$$에서 0.333이 아니라 0.408이 나온다. 마지막 결과는 맞다.

### Theorem 1이 다루는 대상

Theorem 1의 왼쪽은 query와 key를 하나씩 짝지은 표본에 대한 $$d \times d$$ 행렬이다. Attention이 쓰는 값은 모든 query와 모든 key 사이의 $$N \times N$$ 내적이다. 논문은 공분산 행렬과 Gram 행렬 $$QK^\top$$의 0이 아닌 고유값이 같다는 성질로 둘을 연결한다. 이 성질은 맞지만 고유값이 attention의 출력을 정하지는 않는다. Q와 K가 모두 $$2 \times 2$$ 단위행렬이면 $$QK^\top$$의 고유값은 1과 1이다. K와 V의 두 행을 똑같이 맞바꾸면 attention의 출력은 그대로인데 고유값은 1과 -1이 된다. 고유값은 몇 번째 query와 몇 번째 key를 짝지었는지에 따라 달라지고, attention에는 그런 짝이 없다.

보존되는 값도 공분산 $$\Sigma_{qk}$$ 자체가 아니라 상관계수에 arcsin을 적용한 값이다. 채널별 분산 $$D_q$$와 $$D_k$$는 부호를 취하면서 사라진다.

### 임의의 query와 key 쌍

쌍 하나의 부호 내적은 두 vector 사이의 각도로 설명할 수 있다. 각도가 $$\theta$$인 두 vector의 방향이 좌표축에 대해 무작위이면 한 채널에서 부호가 다를 확률은 $$\theta/\pi$$다. SimHash에서 쓰는 식과 같다.

$$
\mathbb{E}\left[\frac{s^\top t}{d}\right] = 1 - \frac{2\theta}{\pi} = \frac{2}{\pi}\arcsin(\cos\theta)
$$

기댓값은 각도가 커질수록 단조롭게 감소하므로 평균적으로는 cosine similarity의 순위가 유지된다. 남는 문제는 분산이다. 서로 독립인 q와 k에서 $$s^\top t/d$$의 분산은 $$1/d$$이고, 이 중 각도로 설명되는 부분은 약 $$(4/\pi^2)/d$$다. 나머지는 각도와 무관한 오차다.

$$
\mathrm{Var}\left[\frac{s^\top t}{d} \,\middle\vert\, \theta\right] \approx \frac{1}{d}\left(1 - \frac{4}{\pi^2}\right) = \frac{0.595}{d}
$$

두 vector가 직각에 가까울 때의 값이고, $$d = 64$$이면 표준편차가 0.096이다. Cosine similarity가 0.8인 쌍에서도 0.089로 크게 줄지 않는다. Cosine similarity가 0인 key와 0.1인 key의 기댓값 차이는 0.064로 이 표준편차보다 작다. 아래는 같은 query에 대해 cosine similarity가 0인 key와 $$\delta$$인 key의 순위가 부호 내적에서 뒤집힐 확률이다. 무작위 방향의 vector로 계산했고, 두 내적이 같은 경우는 절반만 셌다.

| $$\delta$$ | $$d = 64$$ | $$d = 128$$ |
| --- | --- | --- |
| 0.1 | 32.0% | 25.2% |
| 0.2 | 17.3% | 9.1% |
| 0.3 | 7.8% | 2.2% |
| 0.5 | 0.7% | 0.03% |

유사도가 비슷한 key끼리는 순위가 자주 바뀌고, 차이가 큰 key는 구분된다. 학습된 q와 k의 방향은 무작위가 아니므로 이 표가 실제 모델의 오차는 아니다. 학습으로 방향을 맞추지 않고 부호만 남겼을 때의 기준값이다.

## BinaryAttention의 구성

### Scaled binary representation (식 5)

식 5는 부호에 scale을 곱한다.

$$
s_i = \mu_q\,\mathrm{sign}(q_i), \qquad t_j = \mu_k\,\mathrm{sign}(k_j)
$$

본문은 $$\mu_q$$와 $$\mu_k$$를 token과 channel 축에 대한 q와 k의 평균이라고 설명한다. 그대로 평균을 쓰면 평균이 0에 가까운 feature에서 logit이 모두 0에 가까워진다. 공개 코드는 절댓값의 평균을 쓴다. 앞에서 구한 최적 scale $$\alpha^{*}$$와 같은 형태이고, 이미지와 head마다 값이 하나다.

$$\alpha^{*}$$는 vector 하나의 오차를 최소로 하는 값이다. 두 scale의 곱이 내적에 대해서도 최적인지는 따로 계산해야 한다. 각 채널의 분포가 0을 중심으로 대칭이고 q와 k가 독립일 때, $$q^\top k$$를 $$\beta\,\mathrm{sign}(q)^\top\mathrm{sign}(k)$$로 근사하는 최적의 $$\beta$$는 다음과 같다.

$$
\beta^{*} = \frac{\mathbb{E}\left[(q^\top k)\,(\mathrm{sign}(q)^\top \mathrm{sign}(k))\right]}{\mathbb{E}\left[(\mathrm{sign}(q)^\top \mathrm{sign}(k))^2\right]} = \frac{d\,\mathbb{E}\lvert q_c \rvert\,\mathbb{E}\lvert k_c \rvert}{d} = \mu_q \mu_k
$$

서로 다른 채널의 곱은 기댓값이 0이므로 분자에는 같은 채널의 $$\mathbb{E}[\lvert q_c \rvert \lvert k_c \rvert]$$만 $$d$$개 남고, 분모는 $$d$$다. 따라서 독립인 쌍에서는 $$\mu_q\mu_k$$가 logit의 제곱 오차를 최소로 한다. 그래도 오차는 크다. 가우시안에서 원래 logit과의 상관계수는 $$2/\pi = 0.637$$이고, 오차의 에너지는 $$1 - 4/\pi^2$$, 즉 59.5%로 SQNR은 2.26 dB다. 같은 조건에서 q와 k를 INT8로 양자화하면 약 35 dB다.

실제로 유사한 쌍의 logit은 더 많이 줄어든다. 채널마다 상관계수가 $$c$$인 쌍에서 1비트 logit과 원래 logit의 기댓값을 비교하면 다음과 같다.

$$
\frac{\mathbb{E}\left[\mu_q\mu_k\,\mathrm{sign}(q)^\top\mathrm{sign}(k)\right]}{\mathbb{E}\left[q^\top k\right]} = \frac{4}{\pi^2}\cdot\frac{\arcsin c}{c}
$$

이 비율은 $$c$$가 0에 가까울 때 0.405, 0.5일 때 0.424, 1일 때 0.637이다. 제곱 오차를 최소로 하는 scale은 오차가 큰 만큼 logit을 작게 만든다.

### Attention의 균일화와 scale

논문은 1비트 양자화의 문제로 크기 정보의 손실과 attention 분포의 균일화를 든다. 균일화의 정도는 계산할 수 있다. 독립인 가우시안 q와 k에서 logit의 표준편차는 $$2/\pi$$배로 줄어든다. 아래는 $$N = 197$$, $$d = 64$$에서 유효 token 수 $$1/\sum_j P_{ij}^2$$의 평균이다. 이 값이 $$N$$이면 완전히 균일한 attention이고 1이면 token 하나에 집중한 attention이다. 마지막 열은 1비트 logit에 $$\pi/2$$를 곱해 표준편차를 원래대로 맞춘 경우다.

| FP logit의 표준편차 | FP | 1비트 | 1비트, scale $$\pi/2$$배 |
| --- | --- | --- | --- |
| 0.5 | 154.1 | 178.2 | 154.1 |
| 1 | 80.0 | 133.0 | 79.6 |
| 2 | 18.3 | 51.6 | 18.1 |

Scale을 키우면 균일화는 없어진다. 그러나 원래 attention에 가까워지지는 않는다. 표준편차가 1일 때 FP 분포와의 total variation distance는 0.297에서 0.328로 커진다. $$\mu_q\mu_k$$는 이미지와 head마다 하나인 값이라 key의 순위를 바꾸지 못한다. Scale이 조절하는 것은 softmax의 temperature이고, 부호를 취하면서 생긴 순위의 오차는 그대로 남는다.

$$\mu_q$$는 q의 크기에 비례하므로 q와 k가 커지는 방향으로 학습되면 temperature는 bias 없이도 조절된다. 균일화는 bias가 필요한 이유로 충분하지 않다.

### Bias enhancement (식 6)

식 6은 logit에 bias를 더한다.

$$
S_{ij} = \mu_q \mu_k\, s_i^\top t_j / \sqrt{d} + b_{ij}
$$

식 5의 $$s_i$$에는 이미 $$\mu_q$$가 곱해져 있으므로, 식 6의 $$s_i$$와 $$t_j$$는 식 4에서 쓴 부호 vector로 읽어야 한다. 공개 코드는 scale을 한 번만 곱한다.

논문은 $$b_{ij}$$로 학습 가능한 dense 행렬이나 위치, 문맥에 따라 달라지는 값을 쓸 수 있다고 설명하고, 실험에서는 relative position bias를 쓴다. 공개 코드의 bias table은 head마다 $$(2H-1)(2W-1)+3$$개의 파라미터를 갖는다. $$H$$와 $$W$$는 patch의 세로와 가로 개수이고, 3은 class token용이다. 14×14 patch에서는 head마다 732개이고, layer와 head가 각각 12개인 DeiT-B에서는 105,408개다. 384×384 입력에서는 318,528개로 전체 파라미터의 0.37%다.

Relative position bias는 입력 이미지와 무관한 값이다. 부호를 취하면서 사라진 q와 k의 관계를 복원하는 항이 아니라 위치에 대한 prior를 더하는 항이다. 이 항은 FP attention에도 똑같이 더할 수 있다. 정확도 향상이 1비트 양자화를 보완한 결과인지 위치 정보를 추가한 결과인지는 FP 모델에 같은 bias를 넣은 실험이 있어야 구분할 수 있는데, 논문에는 이 실험이 없다.

### Attention weight와 value의 양자화 (식 7)

식 7은 나머지 행렬곱을 정수로 바꾼다.

$$
\tilde{P}_{ij} = \lceil 255\,P_{ij} \rfloor, \qquad \tilde{v}_j = \lceil v_j / \delta_v \rfloor, \qquad y_i = \sum_{j=1}^{N} \frac{\delta_v}{255}\,\tilde{P}_{ij}\,\tilde{v}_j
$$

Attention weight는 0과 1 사이의 값이므로 unsigned 8비트와 고정 scale 1/255를 쓴다. Value는 channel마다 다른 scale $$\delta_v$$를 쓴다. 공개 코드의 $$\delta_v$$는 이미지, head, channel마다 token 축에서 구한 절댓값의 최댓값을 127로 나눈 값이다.

고정 scale에서는 1/510 이하인 weight가 0이 된다. Weight의 합은 1이므로 token이 많을수록 각각의 weight는 작아진다. 모든 weight가 $$1/N$$인 균일한 attention에서 $$N = 197$$이면 255/197 = 1.29가 1로 반올림되어 weight의 합이 0.773이 된다. $$N$$이 510 이상이면 모든 weight가 0이 되고 출력도 0이다.

Supplement의 Algorithm 1은 계산 방법이 다르다. 행의 최댓값 $$m_i$$를 뺀 $$\exp(S_{ij} - m_i)$$에 255를 곱해 정수로 바꾸고, 마지막에 반올림하기 전의 합으로 나눈다. 가장 큰 weight가 항상 255가 되므로 token 수가 늘어도 반올림 간격이 상대적으로 커지지 않는다. 두 방식을 가우시안 logit으로 비교했다. $$d = 64$$, logit의 표준편차는 1, value는 독립 가우시안이고 value의 양자화는 제외했다.

| N | 식 7에서 0이 되는 weight | 식 7의 weight 합 | 식 7의 출력 상대 오차 | Algorithm 1의 출력 상대 오차 |
| --- | --- | --- | --- | --- |
| 197 | 32.0% | 0.974 | 0.143 | 0.008 |
| 577 | 73.2% | 0.753 | 0.368 | 0.011 |
| 1,025 | 88.6% | 0.520 | 0.531 | 0.013 |
| 4,097 | 99.5% | 0.082 | 0.878 | 0.018 |

Logit의 표준편차가 2이면 weight가 일부 token에 집중되므로 $$N = 4097$$에서 식 7의 오차가 0.215로 작아지지만, Algorithm 1의 0.032보다는 크다.

공개 코드의 학습과 평가는 식 7을 그대로 구현한다. 224×224 입력의 197개 token에서는 차이가 작다. Detection의 global attention처럼 4,096개 token을 쓰면 어느 방식인지에 따라 결과가 달라진다. 논문은 detection과 segmentation에 쓴 방식을 적지 않았고, 해당 코드도 공개되어 있지 않다.

### Algorithm 1의 표기

Algorithm 1은 FlashAttention2처럼 attention을 block 단위로 계산한다. Key block $$j$$를 처리할 때마다 행의 최댓값을 갱신하고, 그때까지 누적한 합 $$l$$과 출력 $$O$$를 새 최댓값에 맞춰 다시 scaling한다.

$$
\begin{aligned}
l_{ij} &= e^{m_{i,j-1} - m_{ij}}\,l_{i,j-1} + \mathrm{rowsum}(\hat{P}_{ij}) \\
O_{ij} &= \mathrm{diag}\left(e^{m_{i,j-1} - m_{ij}}\right) O_{i,j-1} + 255\,\hat{P}_{ij} \tilde{V}_j
\end{aligned}
$$

논문의 16번째 줄은 출력 쪽의 diag에 역행렬 기호를 붙였다. 적힌 대로 계산하면 $$l$$과 $$O$$를 서로 반대 방향으로 scaling한다. Logit이 (0, 1), value가 (1, 0)이고 block 크기가 1이면 softmax 출력은 0.269인데, 역행렬을 쓰면 1.987이 나온다. 같은 표기가 FlashAttention2 논문의 Algorithm 1에도 있고, SageAttention 논문의 식에는 역행렬이 없다. 10번째 줄에는 식 6의 $$1/\sqrt{d}$$가 빠져 있다. Kernel 코드가 공개되지 않았으므로 Algorithm 1을 보고 구현한다면 두 줄을 고쳐야 한다.

## 학습 방법

### Straight-through estimator의 gradient

부호 함수의 미분은 0을 제외한 모든 점에서 0이므로 straight-through estimator(STE)를 쓴다. 공개 코드의 STE는 $$\lvert x \rvert \le 1$$인 원소에만 gradient를 통과시킨다. Scale $$\mu$$는 상수로 취급하지 않고 $$x$$의 함수로 미분한다. $$\hat{x} = \mu(x)\,\mathrm{sign}(x)$$, $$g = \partial L/\partial \hat{x}$$, 한 head의 원소 수를 $$n = Nd$$로 쓰면 gradient는 다음과 같다.

$$
\frac{\partial L}{\partial x_c} = \mu\,g_c\,\mathbf{1}\left[\lvert x_c \rvert \le 1\right] + \mathrm{sign}(x_c)\cdot\frac{1}{n}\sum_{e=1}^{n} g_e\,\mathrm{sign}(x_e)
$$

첫째 항은 원소마다 다르다. 둘째 항은 $$\mu$$를 거쳐 온 gradient이고, 모든 원소에서 크기가 같으며 부호만 $$x_c$$를 따른다. 둘째 항은 유한 차분으로도 확인했다. $$\lvert x_c \rvert$$가 1보다 큰 원소에는 둘째 항만 남는다. 이 항은 모든 원소의 절댓값을 함께 늘리거나 줄이므로, 특정 원소의 부호를 바꿔야 하는지에 대한 정보는 담고 있지 않다.

가우시안 기준으로 q의 표준편차가 0.5이면 95.4%, 1이면 68.3%, 2이면 38.3%의 원소가 첫째 항을 받는다. 앞에서 계산한 것처럼 attention의 균일화를 줄이려면 q와 k가 커져야 하는데, 커질수록 부호를 학습할 수 있는 원소의 비율은 줄어든다. 임계값 1은 $$\mu$$와 무관한 고정값이고 논문에는 이 설정이 나오지 않는다.

### Self-distillation

논문은 같은 구조의 FP 모델을 teacher로 쓰는 self-distillation을 적용하고, 이 방법이 부호가 정렬된 유사도를 보장한다고 설명한다. README의 설정대로 실행했을 때 공개 코드의 loss는 다음과 같다.

$$
L = \frac{1}{2}\,L_{\mathrm{cls}}(z) + \frac{1}{2}\,\mathrm{CE}\left(z,\ \arg\max_{c}\, z^{\mathrm{teacher}}_{c}\right)
$$

$$z$$는 분류 logit이다. Teacher가 예측한 class를 label로 쓰는 hard distillation이고, q, k, attention weight를 teacher와 비교하는 항은 없다. 부호의 정렬이 좋아졌다면 분류 loss를 거친 간접적인 결과다.

Distillation을 쓰는 조건도 문서마다 다르다. README는 tiny에서 끄고 small과 base에서 켜는 것이 기본이라고 안내한다. Table 5는 T 모델의 72.88%를 distillation을 켠 결과로 적었다.

### 학습 설정

224×224 모델은 AdamW로 300 epoch 학습한다. Batch size는 1024, learning rate는 $$10^{-4}$$, weight decay는 0.02, warm-up은 5 epoch이다. 384×384 모델은 여기서 30 epoch을 더 학습한다. 최소 learning rate는 논문이 $$10^{-5}$$, README의 명령이 $$5 \times 10^{-6}$$이다. Detection은 ViTDet, segmentation은 UPerNet으로 학습한다. DiT와 SiT는 pretrained 모델에서 시작해 S/2는 200K, XL/2는 4000K iteration을 더 학습한다.

## 연산량, 속도, 메모리

### OPs의 재현

논문은 연산량을 OPs = BOPs/64 + FLOPs로 정의한다. INT8 곱셈을 몇 OPs로 세는지는 적혀 있지 않다. Embedding dimension을 $$D$$로 쓰면 FP 모델의 layer 하나는 $$12ND^2 + 2N^2D$$번의 곱셈을 한다. 앞의 항은 q, k, v projection 3, 출력 projection 1, MLP 8을 더한 값이고, 뒤의 항은 $$QK^\top$$와 $$PV$$다. 두 행렬곱의 비용이 각각 $$c_{QK}$$배, $$c_{PV}$$배가 되면 $$L$$개 layer에서 줄어드는 양은 다음과 같다.

$$
\Delta = L N^2 D \left[ (1 - c_{QK}) + (1 - c_{PV}) \right]
$$

1비트를 정의대로 1/64, INT8을 1/4로 놓으면 표의 값이 재현된다. SageAttention은 QK만 INT8이므로 $$\Delta = 0.75\,LN^2D$$이고, BinaryAttention은 $$1.734\,LN^2D$$다.

| 모델, 입력 | $$LN^2D$$ | SageAttention 계산 | 논문 | BinaryAttention 계산 | 논문 |
| --- | --- | --- | --- | --- | --- |
| DeiT-B, 224×224 | 0.36G | 0.27G | 0.3G | 0.62G | 0.6G |
| DeiT-B, 384×384 | 3.07G | 2.30G | 2.2G | 5.32G | 5.2G |
| ViTDet-B, 1024×1024 | 57.4G | 43.1G | 43G | 99.6G | 100G |
| UPerNet-B, 512×2048 | 154.6G | 116.0G | 115G | 268.2G | 270G |
| DiT-XL/2, 256×256 | 2.11G | 1.59G | 1.5G | 3.67G | 3.6G |

논문 열은 표의 OPs에서 FP 모델과의 차이를 구한 값이다. ViTDet은 기본 설정대로 12개 layer 중 4개를 4,096개 token의 global attention, 8개를 14×14 window attention(padding을 포함해 window 25개)으로 계산했다. INT8을 FP와 같은 1로 세면 ViTDet-B의 감소량이 56.5G가 되어 표와 맞지 않는다.

전체 OPs의 감소율은 224×224의 DeiT-B에서 3.4%, 384×384에서 9.4%, ViTDet-B(Mask R-CNN)에서 12.7%, DiT-XL/2에서 3.0%다. 모든 layer가 4,096개 token을 쓰는 512×2048 segmentation의 T 모델에서 30.0%로 가장 크다. 남은 두 행렬곱의 OPs는 94.1%가 INT8인 $$PV$$에서 나온다.

### Kernel 속도 (Figure 3, Table 8)

A100의 최대 연산 속도는 FP16 312 TFLOPS, INT8 624 TOPS, 1비트 4992 TOPS다. $$QK^\top$$와 $$PV$$의 연산량이 같으므로 FP16 attention에 대한 배속의 이론값은 다음과 같다.

$$
\frac{1}{0.5/16 + 0.5/2} = 3.56
$$

논문은 이 값을 3.5배로 적었다. 이 계산에서 시간의 88.9%는 $$PV$$가 차지하고, $$QK^\top$$의 비용이 0이 되어도 배속은 4를 넘지 않는다. 아래는 Figure 3의 측정값이다. 단위는 TOPS이고 head dimension은 128이다.

| Sequence 길이 | 1K | 2K | 4K | 8K | 16K | 32K |
| --- | --- | --- | --- | --- | --- | --- |
| FlashAttention2 | 150 | 178 | 197 | 201 | 201 | 200 |
| SageAttention | 212 | 241 | 279 | 281 | 281 | 280 |
| BinaryAttention | 285 | 344 | 394 | 399 | 401 | 402 |
| BinaryAttention의 배속 | 1.90 | 1.93 | 2.00 | 1.99 | 2.00 | 2.01 |

초록은 2배보다 빠르다고 적었는데, 표에서 2배를 넘는 길이는 32K뿐이다. Table 8의 latency는 FlashAttention2 175.3 ms, SageAttention 124.6 ms, BinaryAttention 88.2 ms로 1.99배다.

Head dimension도 확인이 필요하다. [NVIDIA의 GTC 2020 발표 자료](https://developer.download.nvidia.com/video/gputechconf/gtc/2020/presentations/s21745-developing-cuda-kernels-to-push-tensor-cores-to-the-absolute-limit-on-nvidia-a100.pdf)에 따르면 A100의 1비트 행렬곱 명령은 16×8×256 크기를 한 번에 처리한다. 마지막 256이 내적의 길이이므로 head dimension이 256보다 작으면 나머지 비트에 넣을 데이터가 없다. 남는 자리를 0으로 채운다고 가정하면 $$QK^\top$$의 배속은 16배가 아니라 $$16d/256$$배이고, 전체 배속의 상한은 $$d = 128$$에서 3.2배, DeiT의 $$d = 64$$에서 2.67배가 된다. Kernel 코드로 확인한 내용이 아닌 추정이며, $$d = 64$$의 측정값은 논문에 없다.

이론값은 실제 속도와 차이가 있다. SageAttention의 이론값은 $$1/(0.5/2 + 0.5) = 1.33$$배인데 측정값은 1.35~1.42배로 더 높다. FlashAttention2의 200 TOPS는 FP16 최대 속도의 64%다. 최대 연산 속도의 비율만으로는 kernel의 배속을 예측하기 어렵다.

### 모델 전체의 속도 (Figure 4)

모델 전체의 연산량에서 두 행렬곱이 차지하는 비율은 다음과 같다.

$$
f = \frac{2N^2D}{12ND^2 + 2N^2D} = \frac{N}{N + 6D}
$$

두 행렬곱이 $$s$$배 빨라지고 시간이 연산량에 비례하면 전체 배속은 $$1/(1 - f + f/s)$$다. 논문은 patch 크기 8인 ViT로 처리량을 측정했고 모델 크기는 적지 않았다. 그래서 $$D$$가 384, 768, 1024인 경우를 모두 계산했다. $$s$$는 Figure 3에서 길이가 가장 가까운 값이다.

| 입력 | N | 계산값 (D = 384 / 768 / 1024) | BinaryAttention 측정 | SageAttention 측정 |
| --- | --- | --- | --- | --- |
| 256×256 | 1,024 | 1.17 / 1.09 / 1.07 | 0.95 | 0.93 |
| 384×384 | 2,304 | 1.32 / 1.19 / 1.15 | 1.05 | 0.98 |
| 512×512 | 4,096 | 1.47 / 1.31 / 1.25 | 1.12 | 1.00 |
| 720×720 | 8,100 | 1.63 / 1.46 / 1.39 | 1.29 | 1.05 |
| 1024×1024 | 16,384 | 1.78 / 1.64 / 1.57 | 1.51 | 1.15 |

모든 해상도에서 측정값이 계산값보다 낮고, 256×256에서는 FlashAttention2보다 느리다. 논문은 저해상도에서 느린 이유를 양자화 overhead로 설명한다. Table 8에서 q, k, v의 양자화는 4.7 ms로 kernel 시간의 5.3%다.

ImageNet의 표준 설정인 224×224 입력과 patch 크기 16에서는 token이 197개다. 이때 $$f$$는 T/S/B에서 14.6/7.9/4.1%이고, 두 행렬곱의 비용이 0이 되어도 전체 배속은 1.17/1.09/1.04배를 넘지 않는다. Table 1의 224×224 모델에서는 속도 이득을 기대하기 어렵다.

### Bias의 메모리 (Table 7)

Table 7은 DeiT-T의 메모리를 512×512와 1024×1024 입력에서 비교한다.

| 방법 | Top-1 (%) | 512×512 | 1024×1024 |
| --- | --- | --- | --- |
| FlashAttention2 | 72.2 | 1705M | 5304M |
| SageAttention | 72.11 | 1705M | 5304M |
| BinaryAttention (dense bias) | 72.88 | 3246M | 29904M |
| BinaryAttention (decomposable bias) | 72.97 | 1706M | 5307M |

Dense bias를 쓰면 1024×1024에서 메모리가 5.6배가 된다. 공개 코드에서 메모리를 많이 쓰는 것은 bias table이 아니라 `relative_position_index`다. Token 쌍마다 table의 몇 번째 값을 쓸지 저장한 $$(N+1) \times (N+1)$$ 크기의 int64 배열이고, layer마다 따로 등록되어 있다. 12개 layer를 합치면 $$12\,(N+1)^2 \times 8$$ byte다.

표에는 patch 크기가 없다. Figure 4와 같은 patch 크기 8로 계산하면 512×512에서 1,537 MiB, 1024×1024에서 24,579 MiB다. 표의 증가분 1541M, 24600M과 0.3% 이내로 같다. Patch 크기 16으로 계산하면 96 MiB와 1,537 MiB라서 맞지 않는다. 이 index는 모든 layer에서 값이 같으므로 하나만 저장해 공유하면 128 MiB와 2,048 MiB로 줄어든다.

Decomposable bias는 공간 방향별 bias의 합으로 만든 값이다. 메모리는 두 해상도에서 1M과 3M 늘어나고, top-1은 dense bias보다 0.09%p 높다. 공개 코드에는 dense bias만 있다.

## 실험 결과

### ImageNet-1K (Table 1)

각 칸은 top-1(%) / OPs다.

| 방법 | T | S | B | B, 384×384 |
| --- | --- | --- | --- | --- |
| DeiT (FP) | 72.2 / 1.2G | 79.8 / 4.6G | 81.8 / 17.6G | 83.1 / 55.4G |
| SageAttention | 72.11 / 1.2G | 79.82 / 4.5G | 81.83 / 17.3G | 82.89 / 53.2G |
| BinaryAttention | 72.88 / 1.1G | 80.24 / 4.3G | 82.04 / 17.0G | 83.64 / 50.2G |
| PTQ4ViT (W8A8) | 71.6 / 0.3G | 79.5 / 1.2G | 81.5 / 4.5G | 83.0 / 14.2G |
| SageAttention + PTQ4ViT | 71.63 / 0.4G | 79.38 / 1.3G | 81.58 / 4.8G | 82.98 / 16.5G |
| BinaryAttention + PTQ4ViT | 72.61 / 0.3G | 79.81 / 1.2G | 81.91 / 4.4G | 83.55 / 13.5G |

BinaryAttention은 네 모델에서 FP DeiT보다 0.68/0.44/0.24/0.54%p 높다. SageAttention은 학습된 모델에 바로 적용하는 방법이라 FP와 거의 같은 값이 나온다. BinaryAttention은 300 epoch을 다시 학습한 결과이므로 두 방법의 정확도 차이에는 학습의 효과가 섞여 있다.

이미 W8A8로 양자화한 모델에서는 OPs의 이득이 더 작다. $$QK^\top$$가 1/4에서 1/64로 바뀌는 만큼만 줄기 때문이다. 224×224의 DeiT-B에서 이 값은 0.08G이고, 표에서도 PTQ4ViT 4.5G와 BinaryAttention + PTQ4ViT 4.4G의 차이가 0.1G다.

APHQ-ViT 글에서 정리한 W4/A4의 top-1은 DeiT-T/S/B에서 66.66/76.40/80.21%다. BinaryAttention + PTQ4ViT보다 낮지만 weight까지 4비트이고 학습 데이터 전체를 쓰지 않는다. 모델 크기를 줄이는 목적이라면 BinaryAttention은 대안이 되지 않는다.

같은 1.1G의 linear attention 모델 중 FLatten-T와 InLine-T는 74.1%와 74.5%로 BinaryAttention-T보다 높다. 논문은 이 모델들이 attention의 구조를 바꾸는 방법이라 참고용으로 비교했다고 설명한다.

### Detection과 segmentation (Table 2, 3)

COCO는 box AP / mask AP이고 ADE20K는 single-scale / multi-scale mIoU다.

| Backbone | Mask R-CNN | OPs | Cascade Mask R-CNN | OPs | ADE20K | OPs |
| --- | --- | --- | --- | --- | --- | --- |
| DeiT-T | 41.11 / 37.26 | 338G | 46.39 / 39.90 | 595G | 39.82 / 40.68 | 227G |
| BinaryAttention-T | 41.29 / 37.26 | 313G | 46.64 / 40.12 | 570G | 39.93 / 40.89 | 159G |
| DeiT-S | 45.49 / 40.87 | 440G | 49.44 / 42.52 | 696G | 44.67 / 46.01 | 744G |
| BinaryAttention-S | 45.86 / 41.01 | 390G | 49.63 / 42.72 | 647G | 44.75 / 45.95 | 610G |
| DeiT-B | 47.99 / 42.98 | 785G | 50.21 / 43.49 | 1041G | 46.86 / 47.74 | 2654G |
| BinaryAttention-B | 48.28 / 43.24 | 685G | 50.16 / 43.49 | 941G | 47.76 / 48.37 | 2384G |

Box AP는 여섯 비교 중 다섯에서 0.18~0.37 높고, Cascade Mask R-CNN의 B에서 0.05 낮다. 논문은 B 모델이 큰 물체에서 조금 낮고 Cascade Mask R-CNN에서도 비슷하다고 설명한다. Mask R-CNN의 B에서는 큰 물체의 box AP가 64.04에서 63.44로 낮아지는 것이 맞다. Cascade Mask R-CNN의 B는 반대로 큰 물체가 65.56에서 66.26으로 높아지고 작은 물체가 33.29에서 32.90으로 낮아진다. 물체 크기에 따른 일관된 경향으로 보기는 어렵다.

Segmentation에서는 B의 single-scale mIoU가 0.90 높아 차이가 가장 크다. T와 S는 0.11과 0.08 높다.

### 이미지 생성 (Table 4)

ImageNet 256×256의 결과 중 일부다. cfg는 classifier-free guidance scale이다.

| 모델, cfg | 방법 | Step | FID | sFID | Precision | Recall |
| --- | --- | --- | --- | --- | --- | --- |
| DiT-S/2, 1.25 | FlashAttention2 | 400K | 54.73 | 10.21 | 0.42 | 0.57 |
| DiT-S/2, 1.25 | BinaryAttention | 200K | 49.76 | 10.40 | 0.45 | 0.57 |
| DiT-XL/2, 1.25 | FlashAttention2 | 7000K | 3.22 | 5.28 | 0.76 | 0.62 |
| DiT-XL/2, 1.25 | BinaryAttention | 4000K | 4.26 | 6.33 | 0.72 | 0.65 |
| DiT-XL/2, 1.50 | FlashAttention2 | 7000K | 2.27 | 4.60 | 0.83 | 0.57 |
| DiT-XL/2, 1.50 | BinaryAttention | 4000K | 2.19 | 5.01 | 0.80 | 0.61 |
| SiT-XL/2, 1.50 | FlashAttention2 | 7000K | 2.15 | 4.60 | 0.81 | 0.60 |
| SiT-XL/2, 1.50 | BinaryAttention | 4000K | 2.21 | 4.89 | 0.79 | 0.61 |

Step의 의미가 두 방법에서 다르다. FlashAttention2의 step은 처음부터 학습한 양이고, BinaryAttention의 step은 pretrained 모델에서 시작해 추가로 학습한 양이다. 논문은 pretrained 모델의 step을 적지 않았다. 표의 FP 모델에서 시작했다면 누적 step은 S/2가 600K, XL/2가 11000K다. DiT 논문에서 guidance가 없는 XL/2의 FID는 400K step의 19.47에서 7000K step의 9.62까지 계속 낮아진다. S/2의 FID가 낮아진 데에는 추가 학습의 효과가 포함되어 있을 가능성이 크다.

XL/2에서는 cfg 1.25의 FID가 3.22에서 4.26으로 높아지고, cfg 1.50에서는 DiT가 0.08 낮고 SiT가 0.06 높다. sFID는 S/2와 XL/2, DiT와 SiT, 두 cfg를 조합한 여덟 비교에서 모두 BinaryAttention이 더 높다. FID만으로 FP 모델과 같은 품질이라고 판단하기는 어렵다.

이 실험은 token이 256개라 연산량의 이득도 작다. XL/2에서 두 행렬곱의 비율은 3.6%이고 OPs는 118.6G에서 115.0G로 줄어든다.

## Ablation Study

### Scale, bias, self-distillation (Table 5)

ImageNet-1K top-1(%)이다.

| Scale | Bias | Distillation | DeiT-T | DeiT-S | DeiT-B |
| --- | --- | --- | --- | --- | --- |
| FP 모델 | | | 72.2 | 79.8 | 81.8 |
| - | - | - | 71.95 | 79.59 | 81.10 |
| O | - | - | 72.42 | 79.81 | 81.33 |
| O | - | O | 72.44 | 79.97 | 81.99 |
| O | O | O | 72.88 | 80.24 | 82.04 |

Scale을 넣으면 T/S/B에서 0.47/0.22/0.23%p 높아진다. Scale이 없으면 logit은 부호 내적을 $$\sqrt{d}$$로 나눈 값이라 독립인 쌍에서 표준편차가 1로 고정되고, q와 k의 크기로 temperature를 조절할 수 없다. Distillation의 효과는 0.02/0.16/0.66%p로 B에서 가장 크고, bias의 효과는 0.44/0.27/0.05%p로 T에서 가장 크다.

논문은 bias가 작은 모델에서 더 효과적인 이유를 제한된 dimension이 attention pattern의 다양성을 줄이기 때문이라고 설명한다. DeiT의 head dimension은 T, S, B가 모두 64이고 head의 수가 3, 6, 12로 다르다. Head 하나가 가질 수 있는 logit 값의 수와 부호 내적의 오차는 세 모델에서 같다. 논문의 설명은 head dimension이 아니라 head의 수에 대한 것으로 읽어야 한다.

### 학습 epoch (Table 9)

Bias를 쓰지 않은 모델의 top-1(%)이다.

| Epoch | DeiT-T | DeiT-S | DeiT-B |
| --- | --- | --- | --- |
| FP 모델 | 72.2 | 79.8 | 81.8 |
| 100 | 71.98 | 79.44 | 81.80 |
| 300 | 72.44 | 79.97 | 81.99 |

100 epoch에서는 T와 S가 FP보다 0.22%p와 0.36%p 낮고 B는 같다. 300 epoch의 값은 Table 5에서 scale과 distillation을 쓴 행과 같다. Bias가 없으면 100 epoch의 학습으로는 FP보다 높은 정확도가 나오지 않는다.

### Attention pattern (Table 6)

Table 6은 DeiT-B에서 FlashAttention2와 BinaryAttention의 attention pattern을 비교한 결과다. Precision은 weight가 큰 상위 100개 token이 일치하는 비율이다.

| Layer | CosSim | Relative L1 | RMSE | Precision |
| --- | --- | --- | --- | --- |
| 0 | 0.9186 | 0.4840 | 0.4165 | 0.7716 |
| 6 | 0.8740 | 0.7353 | 0.5084 | 0.7301 |

논문은 앞의 세 지표를 어떤 값으로 계산했는지 적지 않았다. Softmax를 거친 weight라면 RMSE에 상한이 있다. 합이 1이고 음수가 없는 두 행 $$p$$와 $$\hat{p}$$에 대해 다음이 성립한다.

$$
\mathrm{RMSE}^2 = \frac{1}{N} \lVert p - \hat{p} \rVert_2^2 = \frac{1}{N}\left(\lVert p \rVert_2^2 + \lVert \hat{p} \rVert_2^2 - 2\,p^\top \hat{p}\right) \le \frac{2}{N}
$$

$$N = 197$$이면 RMSE는 0.101을 넘을 수 없다. 표의 0.4165와 0.5084는 softmax weight에 일반적인 RMSE의 정의를 적용한 값일 수 없다. SageAttention 논문은 이름이 같은 세 지표를 attention의 출력으로 정의하므로 같은 정의를 따랐을 가능성이 있다.

Precision은 기준값과 함께 해석해야 한다. 197개 중 100개를 무작위로 고르면 일치율이 0.51이다. 학습 없이 부호만 남긴 경우를 계산하면 독립 가우시안에서 0.72다. 이 값은 분포에 따라 달라진다. 설명을 위해 임의로 정한 조건에서, 채널별 표준편차를 $$e^{-c/16}$$으로 줄이면 0.62이고 q와 k의 rank를 8로 제한하면 0.89다. 0.77과 0.73이 QAT로 얻은 값인지 판단하려면 QAT 전의 FP 모델에 부호만 적용한 결과가 함께 있어야 한다.

## 한계와 의문점

### FP 모델과 다른 학습 조건

표의 FP 모델은 공개된 DeiT의 결과이고, BinaryAttention은 그 weight에서 300 epoch을 더 학습하면서 relative position bias와 distillation을 추가한 결과다. FP 모델을 같은 조건으로 학습했을 때의 정확도는 논문에 없다.

DeiT 논문에서 참고할 수 있는 값이 있다. DeiT-B는 distillation이 없을 때 400 epoch 이후 정확도가 포화되고, DeiT-B를 teacher로 쓴 distillation은 81.8%를 81.9%로 높인다. B 모델에서는 학습 기간과 distillation의 영향이 작을 수 있다. 반면 relative position bias는 FP 모델에서도 효과가 보고되어 있다. Swin Transformer 논문의 Swin-T에서는 절대 위치 embedding만 쓴 80.5%가 relative position bias를 더하면 81.3%가 된다. BinaryAttention이 FP attention보다 정확하다고 결론 내리려면 같은 bias와 epoch으로 학습한 FP 모델이 필요하다.

### 공개 코드의 범위

2026년 3월 17일 커밋 기준으로 저장소에는 ImageNet 분류의 학습과 평가 코드가 있다. 정확도는 부호와 scale을 float으로 곱하는 fake quantization으로 계산한다. A100용 CUDA kernel, detection, segmentation, 이미지 생성 코드와 decomposable bias는 없다. Figure 3, Figure 4, Table 7, Table 8의 측정은 공개된 코드로 재현할 수 없다.

식 7과 Algorithm 1의 weight 양자화가 서로 다른 점도 확인이 필요하다. 공개 코드로 학습한 모델을 Algorithm 1의 kernel로 추론하면 학습 때와 다른 반올림이 적용된다. Token이 197개일 때는 차이가 작지만 논문에 두 방식을 비교한 결과는 없다.

### 보고되지 않은 항목

- Head dimension 64에서 측정한 kernel 속도
- FP 모델에 같은 relative position bias를 추가한 정확도
- Attention weight와 value의 INT8 양자화를 제외한 정확도
- Figure 4에 사용한 ViT의 모델 크기
- $$QK^\top$$와 $$PV$$를 모두 INT8로 계산하는 attention과의 속도 비교
- 반복 학습의 표준편차

## 실무 적용 시 고려사항

효과는 token 수로 먼저 판단할 수 있다. 두 행렬곱이 전체 연산량의 절반이 되는 token 수는 $$N = 6D$$로, $$D = 384$$에서 2,304개, $$D = 768$$에서 4,608개다. Patch 크기 16이면 각각 768×768과 약 1,086×1,086 입력이다. 224×224 분류 모델에는 이득이 거의 없고, 고해상도 detection과 segmentation에서 global attention을 쓰는 모델이 적용 대상이다.

INT8 런타임을 이미 쓰고 있다면 비교 기준이 달라진다. A100의 최대 속도 비율로 계산하면 두 행렬곱을 모두 INT8로 처리하는 attention은 FP16의 2배다. BinaryAttention의 3.56배는 여기에 비하면 1.78배이고, head dimension 64에서 $$QK^\top$$가 4배만 빨라진다고 가정하면 1.33배다.

1비트 행렬곱을 지원하는 kernel도 필요하다. 공개 코드는 $$\mu\,\mathrm{sign}(x)$$를 float tensor로 만들어 곱하므로 그대로 export하면 연산이 줄지 않는다. 부호 함수와 value 양자화는 `torch.autograd.Function`으로 구현되어 있고 ONNX symbolic 정의가 없다. $$\mu_q$$, $$\mu_k$$, $$\delta_v$$는 이미지마다 계산하는 값이라, 고정 scale만 지원하는 NPU에서는 보정 데이터로 정한 상수로 바꿨을 때의 정확도를 따로 확인해야 한다.

고해상도에서는 세 가지를 바꾸는 것이 좋다. Attention weight는 식 7 대신 Algorithm 1처럼 행의 최댓값 기준으로 양자화한다. `relative_position_index`는 layer 사이에서 공유한다. Relative position bias는 메모리가 거의 늘지 않는 decomposable 형태를 먼저 검토한다.

학습 epoch 수는 DeiT를 처음부터 학습할 때와 같은 300이다. 100 epoch으로 줄이면 bias가 없을 때 T/S/B가 71.98/79.44/81.80%다. 저장소의 라이선스는 Apache 2.0이다.

## 결론

BinaryAttention은 query와 key를 부호만 남겨도 QAT를 거치면 DeiT의 정확도가 유지되고, attention kernel이 FlashAttention2보다 약 2배 빨라진다는 것을 보였다. 부호 내적의 기댓값이 각도의 단조 함수라는 성질이 이 방법의 근거다. Head dimension 64에서는 개별 쌍의 오차가 크고, scale은 temperature를 조절할 뿐 순위의 오차를 줄이지 못한다. 논문은 이 오차를 300 epoch의 QAT로 보완했고, 학습 없이 부호만 남긴 모델의 정확도는 보고하지 않았다.

FP attention보다 정확하다는 결과는 추가 학습과 relative position bias의 효과를 분리한 실험이 없어 그대로 받아들이기 어렵다. 속도의 이득도 token 수에 따라 크게 달라진다. 224×224 분류에서는 OPs가 3.4% 줄고, patch 크기 8의 1024×1024 입력에서 모델 전체가 1.51배 빨라진다. Token이 수천 개 이상이고 1비트 행렬곱 kernel을 쓸 수 있는 경우에 검토할 만한 방법이다.
