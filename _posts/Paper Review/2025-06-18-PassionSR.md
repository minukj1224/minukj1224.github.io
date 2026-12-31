---
layout: post
title: "[논문리뷰] PassionSR: Post-Training Quantization with Adaptive Scale in One-Step Diffusion based Image Super-Resolution"
date: 2025-06-18 08:25:00 +0900
categories: [논문리뷰]
tags: [Quantization, Post-Training Quantization, Super-Resolution, Diffusion Model, CVPR 2025]
excerpt: "PassionSR 논문 리뷰. one-step diffusion 초해상도 모델의 UNet과 VAE를 8비트와 6비트로 양자화하는 논문으로, 수식 유도와 공식 코드 분석을 함께 정리했다."
math: true
---

> CVPR 2025. [[논문 링크](https://arxiv.org/abs/2411.17106)] [[Github](https://github.com/libozhu03/PassionSR)]  
> 저자: Libo Zhu, Jianze Li, Haotong Qin, Wenbo Li, Yulun Zhang 외 2명 (Shanghai Jiao Tong University, ETH Zürich, The Chinese University of Hong Kong, Max Planck Institute for Informatics)  
> 출판일: 2024년 11월 26일 (arXiv)  
> 리뷰 기준: arXiv v3 (2024년 12월 3일), 공식 코드 2025년 6월 9일 버전

## 소개

Stable Diffusion(SD)을 쓰는 초해상도 모델은 step을 하나로 줄여도 여전히 무겁다. [OSEDiff](https://arxiv.org/abs/2406.08177)는 UNet을 한 번만 계산하지만 파라미터가 1,303M이고 512×512 이미지 한 장에 4,523G번 연산한다. [SVDQuant](https://minukj1224.github.io/%EB%85%BC%EB%AC%B8%EB%A6%AC%EB%B7%B0/2025/02/13/SVDQuant/)처럼 확산 모델을 양자화하는 연구는 대부분 여러 step을 반복하는 모델을 대상으로 하고, VAE는 그대로 둔다. step이 하나뿐이면 UNet보다 VAE의 연산이 더 많으므로 둘을 함께 양자화해야 한다.

PassionSR은 OSEDiff에서 text prompt를 만드는 부분을 떼어 내고 UNet과 VAE를 8비트 또는 6비트로 양자화한다. 가중치는 그대로 두고 양자화 경계와 채널별 scale만 이미지 500쌍으로 조정한다. 8비트 모델은 파라미터가 238M, 연산이 1,060G로 줄고, RealSR의 PSNR은 25.67 dB로 양자화 전의 25.39 dB보다 높다.

수식을 유도하고 공식 코드를 읽으면서 확인한 내용은 다음과 같다.

1. 논문의 4배 가속은 비트 폭의 비로 계산한 값이고 측정한 시간이 아니다. 같은 식으로 계산하면 Table 3의 연산량이 모두 재현된다.
2. one-step 모델에서는 UNet 출력에 생긴 오차가 14.6배로 커져 복원 결과에 들어간다. SD의 noise schedule에서 바로 나오는 값이다.
3. 공개 코드는 가중치의 양자화 경계를 첫 이미지 4장에서 정하고, 그 뒤에 바뀐 scale을 반영하지 않는다. 작은 모델로 실험하면 경계를 다시 계산하는 것만으로 원본과의 PSNR이 5.6 dB 오른다.
4. 공개된 decoder 학습 코드는 논문과 달리 정답 이미지를 목표로 쓴다. 같은 실험의 8비트 모델을 이렇게 학습하면 정답과의 PSNR은 오르고 원본 출력과는 더 멀어진다.
5. 성능 저하가 1%보다 작다는 설명은 PSNR, SSIM, CLIP-IQA에만 맞는다. RealSR 8비트에서 LPIPS는 5.2%, NIQE는 27.0% 나빠졌다.
6. scale을 앞 층에 합칠 수 있다는 설명은 연산의 72%에 바로 적용되지 않는다. 입력이 SiLU를 지난 합성곱이기 때문이다.

## UNet과 VAE만 남긴 구조

OSEDiff는 저해상도 이미지를 VAE encoder로 압축해 latent $$Z_l$$을 만들고, UNet이 예측한 noise로 고해상도 latent $$Z_h$$를 구한 다음 VAE decoder로 이미지를 복원한다. UNet에 넣는 text prompt는 DAPE가 이미지에서 태그를 추출하고 CLIP text encoder가 embedding으로 바꿔 만든다. Table 1의 구성은 다음과 같고, 비율은 표의 값으로 계산했다.

| 구성 요소 | 파라미터 (M) | MACs (G) | MACs 비율 |
|---|---|---|---|
| UNet | 865.8 | 339.2 | 15.0% |
| VAE | 83.6 | 1,781.1 | 78.7% |
| DAPE | 160.3 | 126.6 | 5.6% |
| CLIP text encoder | 193.1 | 14.9 | 0.7% |
| 합계 | 1,302.8 | 2,261.8 | 100% |

논문은 VAE가 연산의 80%를 넘는다고 적었다. 표의 합계로 나누면 78.7%이고, DAPE와 CLIP을 떼어 낸 뒤에 84.0%가 된다. 입력 크기는 논문에 없지만, SD 2.1의 구조를 따라 512×512 출력에 필요한 곱셈을 직접 세면 VAE가 1,781.2G, UNet이 339.1G로 표와 맞는다. 이 숫자에는 attention의 행렬 곱이 빠져 있다. 따로 세면 VAE에 34.4G, UNet에 63.0G가 더 있다.

PassionSR은 빈 문자열을 CLIP에 넣어 얻은 embedding을 미리 계산해 두고 상수로 쓴다. 이 모델을 PassionSR-FP라고 부르며, 파라미터는 27.13%, 연산은 6.25% 줄어든다. prompt를 없앤 영향은 OSEDiff 논문에도 있다. DRealSR에서 prompt 없이 학습하면 PSNR이 27.92 dB에서 28.51 dB로 오르고 MUSIQ는 64.65에서 62.13으로 떨어진다. 만들어 내는 세부가 줄어 정답과의 거리는 가까워지고 무참조 지표는 나빠진 결과다. PassionSR의 표에서도 DRealSR의 PSNR이 25.57 dB에서 26.70 dB로 올랐다.

양자화한 모델의 연산량(Ops)은 다음 식으로 계산한 값과 일치한다.

$$
\text{Ops} = 2\sum_i \text{MACs}_i\cdot\frac{b_i}{32}
$$

$$b_i$$는 구성 요소 $$i$$의 비트 폭이다. UNet과 VAE가 모두 8비트이면 $$2\times 2120.4\times 8/32 = 1060.2$$로 Table 3의 1,060G가 나온다.

| 설정 | 비트 | 파라미터 (M) | Ops (G) | OSEDiff 대비 Ops 감소 |
|---|---|---|---|---|
| OSEDiff | 32 | 1,303 | 4,523 | 0% |
| PassionSR-FP | 32 | 949 | 4,240 | 6.25% |
| UNet만 양자화 | 8 | 300 | 3,732 | 17.50% |
| UNet만 양자화 | 6 | 246 | 3,689 | 18.44% |
| UNet과 VAE 양자화 | 8 | 238 | 1,060 | 76.56% |
| UNet과 VAE 양자화 | 6 | 178 | 795 | 82.42% |

곱셈의 횟수가 줄어든 것이 아니라 곱셈 한 번의 비용을 비트 폭에 비례한다고 보고 환산한 값이다. 논문 Figure 1의 4배 가속도 4,523을 1,060으로 나눈 4.27에서 나왔다. UNet만 양자화하면 17.5%밖에 줄지 않으므로, one-step 모델에서 VAE를 빼놓을 수 없다는 주장은 이 표로 확인된다.

## 균일 양자화와 STE (식 1, 2)

논문이 정리한 양자화 연산은 다음과 같다. $$s$$는 step, $$z$$는 zero point다.

$$
\hat{x} = Q(x, s, z) = s\cdot\text{Clip}\Big(\frac{x-z}{s},\, l,\, u\Big) + z
$$

식에는 정수로 반올림하는 연산이 빠져 있다. 적힌 그대로 계산하면 범위 안의 값이 변하지 않으므로 양자화가 아니다. 이어지는 문장에서 반올림을 미분할 수 없다고 설명하므로 Clip 안에 반올림이 있다고 읽어야 한다. 반올림의 gradient는 STE로 대신한다. 범위 안에서는 1, 밖에서는 0으로 두는 방법이다.

$$
\frac{\partial \hat{x}}{\partial x} \approx \begin{cases} 1 & x \in [l, u] \\ 0 & \text{otherwise} \end{cases}
$$

논문은 좌변을 loss의 미분으로 적었지만, 내용은 양자화 함수의 미분이다.

## Learnable Boundary Quantizer (식 3)

LBQ는 양자화 범위의 양 끝 $$B_l$$, $$B_u$$를 학습한다.

$$
X_c = \text{Clip}(X, B_l, B_u), \qquad \alpha = \frac{B_u - B_l}{2^N-1}, \qquad \beta = B_l
$$

$$
X_I = \Big\lfloor \frac{X_c - \beta}{\alpha} \Big\rceil, \qquad X_q = \alpha X_I + \beta
$$

LSQ는 step의 크기를 학습하고 LBQ는 두 경계를 학습한다. 경계가 어떤 신호로 움직이는지는 논문에 없어서 직접 구했다. $$n = 2^N-1$$, $$v = (X-B_l)/\alpha$$로 쓰고 반올림 오차를 $$e = X_I - v$$라고 하면, 범위 안의 값에 대해 다음이 성립한다. 반올림에는 STE를 적용한다.

$$
\frac{\partial X_q}{\partial B_u} = \frac{X_I}{n} + \alpha\cdot\Big(-\frac{v}{\alpha n}\Big) = \frac{e}{n}
$$

$$
\frac{\partial X_q}{\partial B_l} = -\frac{X_I}{n} + \alpha\cdot\Big(-\frac{1}{\alpha} + \frac{v}{\alpha n}\Big) + 1 = -\frac{e}{n}
$$

범위를 벗어나 잘린 값은 $$X \ge B_u$$에서 $$X_q = B_u$$, $$X \le B_l$$에서 $$X_q = B_l$$이므로 해당 경계에 대한 미분이 1이다. $$\lvert e\rvert \le 1/2$$이니 범위 안의 값이 주는 gradient는 8비트에서 0.0020, 6비트에서 0.0079를 넘지 못한다. 잘린 값 하나의 영향은 범위 안의 값보다 8비트에서 510배, 6비트에서 126배 이상 크다. 경계를 calibration 데이터의 최솟값과 최댓값 근처에서 시작하면 잘린 값이 거의 없으므로, 처음에 경계를 움직이는 신호는 부호가 섞인 작은 반올림 오차뿐이다.

코드의 양자화는 식 (3)과 한 곳이 다르다. $$B_l/\alpha$$를 반올림해 정수 zero point로 쓴다. 식 (3)을 그대로 쓰면 0이 정확히 표현되지 않는다. 예를 들어 범위가 $$[-1.3, 2.1]$$인 8비트에서 0은 0.0067이 된다. zero padding을 쓰는 합성곱에서는 0이 0으로 남아야 하므로 코드의 방식이 맞다.

## Learnable Equivalent Transformation (식 4~7)

확산 모델의 활성값은 채널마다 크기가 크게 다르다. 활성값을 tensor 하나에 step 하나로 양자화하면 step이 가장 큰 채널에 맞춰지고, 작은 채널은 몇 단계밖에 쓰지 못한다. LET은 입력 채널마다 scale $$s$$와 offset $$\delta$$를 두어 활성값을 고르게 만들고 가중치와 bias에서 이를 상쇄한다.

$$
\tilde{W} = s\odot W, \qquad \tilde{X} = (X-\delta)\oslash s, \qquad \tilde{B} = B + \delta W
$$

$$
Y_{fp} = \tilde{X}\tilde{W} + \tilde{B} = (X-\delta)W + B + \delta W = XW + B
$$

양자화하지 않으면 출력이 그대로이므로 같은 값을 계산하는 변환이다. 실제로는 변환한 값을 양자화해 $$Y_q = Q_a(\tilde{X})Q_w(\tilde{W}) + Q_w(\tilde{B})$$를 계산한다. 합성곱에도 채널 방향으로 똑같이 적용하고, attention에서는 Query와 Key가 서로 상쇄한다.

$$
\tilde{Q} = Q\oslash s, \qquad \tilde{K} = s\odot K, \qquad P_q = \text{Softmax}\big(Q_{a1}(\tilde{Q})\,Q_{a2}(\tilde{K}^\top)\big)
$$

### 채널별 양자화와의 관계

LET은 활성값을 채널별로 양자화하는 것과 같은 계산이다. $$\tilde{X}$$를 step $$\Delta$$로 양자화하고 $$\tilde{W}$$를 곱하면 다음과 같다.

$$
\sum_j \Delta\Big\lfloor \frac{x_j-\delta_j}{s_j\Delta} \Big\rceil s_j W_{jk} = \sum_j (s_j\Delta)\Big\lfloor \frac{x_j-\delta_j}{s_j\Delta} \Big\rceil W_{jk}
$$

오른쪽은 채널 $$j$$의 step이 $$s_j\Delta$$인 양자화다. 곱셈기에는 step이 하나인 정수를 넣으면서 채널마다 다른 step은 가중치 쪽에 미리 곱해 둔다. 난수로 두 식을 계산하면 차이가 $$10^{-14}$$보다 작다.

작은 채널이 쓰는 단계 수도 계산할 수 있다. 범위가 가장 큰 채널의 $$r$$배인 채널은 변환이 없으면 $$rn$$단계만 쓴다. scale을 활성값 범위의 $$p$$제곱에 비례하게 두면 $$r^{1-p}n$$단계로 늘어난다. 아래는 가중치의 크기가 채널마다 같다고 가정한 값이다.

| 채널 범위의 비 | 비트 | 변환 없음 | p=0.3 | p=0.5 | p=1 |
|---|---|---|---|---|---|
| 1/10 | 8 | 25.5 | 50.9 | 80.6 | 255 |
| 1/100 | 8 | 2.6 | 10.2 | 25.5 | 255 |
| 1/10 | 6 | 6.3 | 12.6 | 19.9 | 63 |
| 1/100 | 6 | 0.6 | 2.5 | 6.3 | 63 |

6비트에서 1/100 크기의 채널은 변환 없이는 한 단계도 채우지 못해 거의 0으로 양자화된다. 비트 폭이 낮을수록 작은 채널이 먼저 사라지므로 LET이 더 필요하다.

### scale의 초기값

scale을 키울수록 좋은 것은 아니다. 가중치에 $$s$$를 곱하면 한 출력 채널 안에서 가중치의 크기가 벌어지고, 이번에는 가중치의 양자화 오차가 커진다. 활성값의 채널별 범위를 $$a_j$$, 가중치의 채널별 크기를 $$\omega_j$$로 두고 출력 오차의 분산을 쓰면 다음과 같다.

$$
\frac{1}{12n^2}\Big[\max_k\Big(\frac{a_k}{s_k}\Big)^2\sum_j \omega_j^2 s_j^2 + c\,\max_k(\omega_k s_k)^2\sum_j \frac{\mathbb{E}[x_j^2]}{s_j^2}\Big]
$$

$$c$$는 가중치 범위의 정의에 따른 상수다. 첫 항은 활성값의 오차로, $$\max_k(a_k/s_k) \ge a_j/s_j$$이므로 $$\sum_j \omega_j^2a_j^2$$보다 작아질 수 없고 $$s_j \propto a_j$$일 때 최소가 된다. 둘째 항은 가중치의 오차로, 같은 방법으로 $$s_j \propto 1/\omega_j$$일 때 최소다. [SmoothQuant](https://arxiv.org/abs/2211.10438)의 초기값은 이 둘을 지수로 섞은 것이다.

$$
s_j^{\text{SmoothQuant}} = \frac{a_j^{\,p}}{\omega_j^{\,1-p}}, \qquad s_j^{\text{PassionSR}} = \Big(\frac{a_j}{\omega_j}\Big)^{p}
$$

논문은 SmoothQuant와 같은 초기화를 쓴다고 적었지만 코드의 식은 오른쪽과 같아서 지수가 다르다. 두 식은 $$p=0.5$$에서만 같고, 공개된 설정은 $$p=0.3$$이다. 코드의 식은 $$p=0$$에서 $$s=1$$이 되므로, $$p$$는 두 최적점 사이의 비율이 아니라 변환의 세기에 해당한다.

### 초기화 순서

공개 코드는 calibration 이미지를 4장씩 넣어 초기값을 정한다. scale은 매번 새 값을 10%씩 섞는 이동 평균으로 갱신하고, 양자화 경계는 첫 4장의 최솟값과 최댓값으로 정한다. 경계도 이동 평균으로 갱신하는 함수가 있지만, LET을 넣은 층은 이 함수를 켜는 메서드를 덮어써서 실행되지 않는다. 따라서 가중치 $$s\odot W$$의 경계는 첫 4장의 scale로 계산한 값에 머물고, 그 뒤에 scale이 커진 채널의 가중치는 경계에서 잘린다.

영향을 보려고 작은 초해상도 모델에 같은 순서를 구현했다. 합성곱 34개로 된 realesr-general-x4v3이고, 첫 층과 마지막 층은 8비트로 둔다. Urban100의 80장에서 잘라 낸 500조각으로 초기값을 정하고 나머지 20장으로 시험한다. bias는 양자화하지 않았고 경계와 scale의 학습도 하지 않았다. 값은 양자화하지 않은 모델의 출력과 비교한 PSNR이다.

| 초기화 방법 | W8A8 | W6A6 |
|---|---|---|
| 변환 없음 | 34.95 | 24.47 |
| LET, 가중치 경계를 첫 4장에서 고정 (공개 코드) | 30.73 | 25.66 |
| LET, scale이 정해진 뒤 가중치 경계를 다시 계산 | 36.37 | 26.22 |

공개 코드의 순서를 따르면 출력 채널의 34%에서 가중치의 최댓값이 경계를 2% 넘게 벗어나고, 8비트에서는 변환을 하지 않은 것보다 나빠진다. 경계만 다시 계산하면 두 비트 폭에서 모두 변환이 없을 때보다 좋아진다. UNet만 양자화하는 코드에는 1단계에서 매번 경계를 다시 계산하는 줄이 있고, UNet과 VAE를 함께 양자화하는 코드에서는 이 줄이 주석으로 막혀 있다. 논문의 결과가 이 코드로 나온 것인지는 확인할 수 없다.

### offset의 부호

코드의 합성곱은 식 (4)와 같다. 선형층은 다르다. 입력을 $$(X+\delta)\oslash s$$로 바꾸고 bias에는 $$+\delta W$$를 더하므로 출력이 $$XW + B + 2\delta W$$가 된다. $$\delta$$는 0에서 시작하므로 처음에는 문제가 없지만, 학습이 시작되면 출력을 보존하는 변환이 아니라 학습되는 bias로 동작한다. 식 (4)대로 고치려면 입력에서 $$\delta$$를 빼야 한다.

## Distributed Quantization Calibration (식 8~10)

경계와 scale을 동시에 학습하면 불안정하므로 두 단계로 나눈다. 1단계에서는 LET의 $$s$$, $$\delta$$를 학습하고, 2단계에서는 LBQ의 경계를 학습한다. 모듈도 encoder, UNet, decoder 순서로 따로 학습하며, 앞 모듈의 양자화된 출력을 다음 모듈의 입력으로 쓴다. VAE의 loss는 다음과 같다. $$V_q$$는 양자화한 VAE, $$V_{fp}$$는 원본이고 첨자 $$e$$, $$d$$는 encoder와 decoder다.

$$
\mathcal{L}_{VAE_e} = \lVert V_{q_e}(X_{fp}) - V_{fp_e}(X_{fp})\rVert^2, \qquad \mathcal{L}_{VAE_d} = \lVert V_{q_d}(X_q) - V_{fp_d}(X_{fp})\rVert^2
$$

UNet은 noise가 아니라 noise로 구한 latent에서 비교한다.

$$
I(Z_l, \varepsilon) = Z_h = \sqrt{\frac{1}{\hat{\alpha}}}\,Z_l - \sqrt{\frac{1-\hat{\alpha}}{\hat{\alpha}}}\;\varepsilon(Z_l)
$$

$$
\mathcal{L}_{Unet} = \lVert I(Z_{lq}, \varepsilon_q) - I(Z_l, \varepsilon_{fp})\rVert^2
$$

### 14.6배의 오차 증폭

식 (9)에 양자화 오차를 넣으면 one-step 모델의 어려움이 드러난다.

$$
\Delta Z_h = \sqrt{\frac{1}{\hat{\alpha}}}\,\Delta Z_l - \sqrt{\frac{1-\hat{\alpha}}{\hat{\alpha}}}\;\Delta\varepsilon
$$

코드는 timestep을 999로 고정한다. SD의 noise schedule에서 이때 $$\hat{\alpha}$$는 0.00466이므로 두 계수는 14.65와 14.61이다. UNet의 출력에 생긴 오차와 encoder의 오차가 모두 14배 넘게 커져서 decoder로 들어간다. 식 (9)를 뒤집으면 이유를 알 수 있다.

$$
\varepsilon = \frac{Z_l}{\sqrt{1-\hat{\alpha}}} - \sqrt{\frac{\hat{\alpha}}{1-\hat{\alpha}}}\;Z_h = 1.0023\,Z_l - 0.0684\,Z_h
$$

UNet의 출력은 대부분 입력을 그대로 옮긴 값이고, 복원에 필요한 정보는 크기로 6.8%인 성분에만 들어 있다. latent의 표준편차를 1로 두고 UNet의 출력을 $$\pm 4$$ 범위의 8비트로 양자화하면 오차의 표준편차가 0.0091인데, $$Z_h$$에서는 0.13이 된다. 6비트이면 0.54다. 여러 step을 반복하는 모델은 $$\hat{\alpha}$$가 커진 뒤의 step이 앞의 오차를 고칠 기회가 있지만, one-step 모델에는 다음 step이 없다.

식 (10)이 noise의 MSE와 어떻게 다른지도 볼 수 있다. encoder의 오차가 없으면 식 (10)은 noise의 MSE에 상수 213.6을 곱한 값이다. 코드가 쓰는 Adam은 loss에 상수를 곱해도 갱신량이 같으므로, 이때는 두 loss의 차이가 없다. 차이는 encoder의 오차가 있을 때 생긴다. 식 (10)을 0으로 만드는 UNet의 출력은 다음과 같다.

$$
\varepsilon_q = \varepsilon_{fp} + \frac{Z_{lq} - Z_l}{\sqrt{1-\hat{\alpha}}}
$$

UNet이 원본의 noise를 그대로 따라가는 것이 아니라, encoder의 양자화 오차를 자기 출력에 옮겨 적어 상쇄하도록 학습한다. noise의 MSE로 학습하면 이 항이 없으므로 encoder의 오차가 14.65배로 남는다.

### 공개 코드의 학습 과정

UNet과 VAE를 함께 양자화하는 코드를 읽어 보면 논문의 설명과 다음이 다르다.

- UNet의 1단계는 식 (10)이 아니라 noise의 MSE를 쓴다. 식 (10)은 2단계에만 있다.
- decoder의 loss는 원본 decoder의 출력이 아니라 정답 고해상도 이미지와 비교한다. 식 (8)과 목표가 다르다.
- gradient를 0으로 지우는 함수를 epoch마다 한 번만 호출한다. 이미지 500장의 gradient가 epoch 안에서 계속 더해진다.
- UNet의 입력은 앞뒤 절반으로 나눠 step을 따로 둔다. 합성곱에서는 채널이 나뉘고 선형층에서는 token이 나뉜다.
- 6비트 설정에서도 UNet의 첫 timestep 층과 마지막 층, VAE의 latent 입출력 층과 decoder의 마지막 층은 8비트로 남는다.
- VAE의 attention에서 행렬 곱은 양자화하지 않는다.

학습률은 $$10^{-5}$$이고 단계마다 500장을 두 번 본다. Adam은 gradient의 크기와 관계없이 한 번에 학습률 정도만 움직이므로, 한 단계의 1,000번 동안 0.01 정도 움직인다. gradient의 방향이 계속 같다고 보고 위의 누적까지 넣어 계산하면 VAE에서 0.012, 학습률을 한 번 낮추는 UNet에서 0.009다. Figure 7에서 scale은 대부분 1에서 8 사이이고 변환한 활성값은 ±40 안팎이다. 8비트의 한 단계는 80/255로 0.31이므로 활성값의 경계는 한 단계의 몇 %만 움직인다. LET의 원형인 [OmniQuant](https://arxiv.org/abs/2308.13137)는 scale에 $$10^{-2}$$, 경계에 $$5\times10^{-3}$$의 학습률을 쓰고 문장 128개를 20번 반복해 2,560번 학습한다. 앞의 작은 모델을 같은 설정으로 학습하면 8비트에서 scale은 가장 많이 움직인 것이 0.021이고 중앙값으로는 0.35%만 바뀐다. 활성값의 경계는 중앙값으로 한 단계의 7~8%, 가중치의 경계는 한 단계 정도 움직인다. 이 설정에서 학습은 초기값을 조금 고치는 역할이므로 초기값이 결과를 크게 좌우한다.

## 실험 결과

calibration에는 DIV2K train에서 잘라 낸 128×128 저해상도 이미지 500쌍을 쓰고, RealSR, DRealSR, DIV2K val에서 평가한다. 비교하는 방법은 MaxMin, LSQ, Q-Diffusion, EfficientDM이며 모두 PassionSR-FP를 양자화한 결과다. 다음은 RealSR의 결과다. LPIPS, DISTS, NIQE는 낮을수록, 나머지는 높을수록 좋다.

| 비트 | 방법 | PSNR | SSIM | LPIPS | DISTS | NIQE | MUSIQ | CLIP-IQA |
|---|---|---|---|---|---|---|---|---|
| 32 | OSEDiff | 25.27 | 0.7379 | 0.3027 | 0.1808 | 4.355 | 67.43 | 0.6835 |
| 32 | PassionSR-FP | 25.39 | 0.7460 | 0.2984 | 0.1813 | 4.453 | 67.05 | 0.6796 |
| 8 | MaxMin | 23.16 | 0.6875 | 0.5463 | 0.2879 | 7.932 | 32.92 | 0.2363 |
| 8 | LSQ | 15.39 | 0.3375 | 0.9944 | 0.5427 | 10.08 | 50.11 | 0.3173 |
| 8 | Q-Diffusion | 24.88 | 0.6967 | 0.4993 | 0.2696 | 8.437 | 44.69 | 0.5604 |
| 8 | EfficientDM | 14.77 | 0.4253 | 0.5478 | 0.3462 | 7.526 | 44.75 | 0.4000 |
| 8 | PassionSR | 25.67 | 0.7499 | 0.3140 | 0.1932 | 5.654 | 65.88 | 0.6912 |
| 6 | MaxMin | 15.55 | 0.2417 | 0.8018 | 0.4449 | 9.263 | 42.15 | 0.4174 |
| 6 | LSQ | 13.73 | 0.1081 | 1.0900 | 0.5450 | 8.430 | 53.61 | 0.4396 |
| 6 | Q-Diffusion | 19.75 | 0.4727 | 0.6877 | 0.4024 | 7.381 | 56.46 | 0.6439 |
| 6 | EfficientDM | 14.75 | 0.4386 | 0.5233 | 0.3451 | 7.497 | 42.97 | 0.3740 |
| 6 | PassionSR | 25.15 | 0.7196 | 0.4199 | 0.2592 | 8.618 | 44.43 | 0.4612 |

PassionSR은 8비트에서 세 데이터의 모든 지표가 양자화한 모델 가운데 가장 좋다. 6비트에서는 PSNR, SSIM, LPIPS, DISTS만 가장 좋고, 정답을 쓰지 않는 NIQE, MUSIQ, MANIQA, CLIP-IQA는 세 데이터 모두 다른 방법이 앞선다. 논문은 8비트의 성능 저하가 1%보다 작다고 요약했다. PassionSR-FP를 기준으로 바뀐 비율을 계산하면 지표마다 결과가 다르다.

| 비트 | 데이터 | PSNR | LPIPS | DISTS | NIQE | MUSIQ | MANIQA |
|---|---|---|---|---|---|---|---|
| 8 | RealSR | +0.28 dB | +5.2% | +6.6% | +27.0% | -1.7% | -5.2% |
| 8 | DRealSR | +0.71 dB | +2.5% | +8.7% | +40.0% | -9.4% | -8.5% |
| 8 | DIV2K val | -0.05 dB | +5.2% | +7.8% | +23.8% | -1.9% | -9.3% |
| 6 | RealSR | -0.24 dB | +40.7% | +43.0% | +93.5% | -33.7% | -54.5% |
| 6 | DRealSR | -0.08 dB | +32.6% | +45.7% | +95.7% | -29.1% | -61.1% |
| 6 | DIV2K val | -0.82 dB | +45.0% | +75.1% | +97.0% | -26.1% | -48.5% |

PSNR의 변화는 1 dB보다 작은데 표의 다른 지표는 모든 데이터에서 나빠졌다. 표에 없는 SSIM과 CLIP-IQA는 8비트에서 원본과 거의 같다. 6비트에서는 NIQE가 두 배 가까이 커지고 MANIQA가 절반 안팎으로 떨어진다.

### PSNR이 오르는 이유

양자화한 모델이 원본보다 정답에 가까워지는 조건은 간단히 구할 수 있다. 원본 출력과 정답의 차이를 $$e$$, 양자화로 바뀐 양을 $$q$$라고 하면 다음과 같다.

$$
\text{MSE}_q - \text{MSE}_{fp} = 2\,\mathbb{E}[e\,q] + \mathbb{E}[q^2]
$$

둘째 항은 항상 0 이상이므로, $$q$$가 원본의 오차와 반대 방향일 때만 MSE가 줄어든다. 확산 모델이 만든 세부는 정답과 위치나 모양이 조금씩 달라 $$e$$에 들어간다. 양자화로 이 세부가 약해지면 $$q$$는 $$-e$$ 방향이 된다. $$q=-\gamma e$$라고 하면 PSNR은 $$-20\log_{10}(1-\gamma)$$만큼 오르므로, RealSR의 0.28 dB는 $$\gamma=0.032$$, DRealSR의 0.71 dB는 $$\gamma=0.078$$이면 나온다. 원본이 만든 세부를 3~8%만 잃어도 이 정도 차이가 생긴다.

decoder를 정답 이미지로 학습하는 공개 코드의 방식도 같은 방향으로 작용한다. 앞의 작은 모델에 공개 코드의 두 단계 학습을 구현하고 목표만 바꿔 비교했다. 이 모델도 GAN loss로 학습해 세부를 만들어 내며, 양자화 전의 출력은 정답과 20.33 dB다. 다음은 8비트의 결과이고 괄호 안은 정답 이미지와의 PSNR이다.

| 학습 목표 | 가중치 경계 | 학습 전 | 1단계 뒤 | 2단계 뒤 |
|---|---|---|---|---|
| 원본 출력 (논문) | 첫 4장에서 고정 | 30.73 (20.91) | 32.08 (20.70) | 33.36 (20.50) |
| 정답 이미지 (공개 코드) | 첫 4장에서 고정 | 30.73 (20.91) | 29.25 (21.10) | 27.66 (21.37) |
| 원본 출력 (논문) | 다시 계산 | 36.37 (20.20) | 36.92 (20.31) | 37.18 (20.28) |
| 정답 이미지 (공개 코드) | 다시 계산 | 36.37 (20.20) | 35.77 (20.50) | 32.10 (21.06) |

정답을 목표로 학습하면 정답과의 PSNR은 원본 모델보다 높아지지만 원본 출력과의 차이는 학습할수록 커진다. 경계를 첫 4장에서 고정한 모델은 학습하지 않아도 정답과의 PSNR이 20.91 dB로 원본의 20.33 dB보다 높다. 원본 출력과는 더 먼 초기값인데도 그렇다. Table 2에서 PSNR이 오르고 지각 지표가 나빠진 결과와 방향이 같다. PassionSR의 PSNR 상승에서 이 효과가 차지하는 비중은 알 수 없지만, 양자화한 모델의 PSNR이 원본보다 높다는 결과를 원본을 잘 보존한 증거로 읽어서는 안 된다.

경계를 첫 4장에서 고정하면 원본 출력을 목표로 두 단계를 모두 학습해도 33.36 dB로, 경계를 다시 계산하고 학습하지 않은 36.37 dB에 미치지 못한다. 8비트에서는 학습보다 초기화 순서의 영향이 더 크다. 6비트에서는 양자화 오차 자체가 커서 차이가 줄지만 순위는 같다. 두 단계를 학습한 뒤의 값은 원본 출력을 목표로 하면 26.87 dB(다시 계산)와 26.56 dB(고정), 정답을 목표로 하면 26.42 dB와 25.09 dB다.

### 비교 방법의 결과

비교한 방법 가운데 두 가지는 숫자를 그대로 받아들이기 어렵다. EfficientDM의 PSNR은 8비트에서 14.77 dB, 6비트에서 14.75 dB로 비트 폭과 관계가 거의 없다. LSQ는 8비트에서 15.39 dB로, 학습하지 않은 MaxMin의 23.16 dB보다 7.77 dB 낮다. 두 방법 모두 양자화 오차가 아니라 학습이 실패한 것으로 보인다. 앞에서 본 14.6배의 증폭을 생각하면 여러 step을 쓰는 모델에 맞춘 방법이 실패하는 것이 이상하지는 않지만, one-step 모델에 맞게 학습률 등을 조정했는지는 논문에 없다. 6비트 RealSR에서 정답을 쓰지 않는 네 지표는 모두 Q-Diffusion이 가장 좋다. PSNR이 19.75 dB인 결과이므로, 이 지표들만으로는 양자화의 잡음과 세부를 구별하지 못한다는 뜻으로 보는 편이 맞다.

## Ablation Study

Table 4는 RealSR에서 UNet과 VAE를 6비트로 양자화하면서 구성 요소를 하나씩 더한 결과다.

| 구성 | 시간 (h) | GPU 메모리 (GB) | PSNR | SSIM | LPIPS | NIQE | MUSIQ |
|---|---|---|---|---|---|---|---|
| MaxMin | 0 | 0 | 15.55 | 0.2417 | 0.8018 | 9.263 | 42.15 |
| LBQ | 2.66 | 40 | 23.15 | 0.6621 | 0.5022 | 7.234 | 47.75 |
| LBQ+LET | 3.87 | 40 | 25.40 | 0.7529 | 0.3798 | 6.604 | 44.26 |
| LBQ+LET+DQC | 1.07 | 28 | 24.41 | 0.7374 | 0.3427 | 5.449 | 55.08 |

- LBQ만으로 PSNR이 7.60 dB 오른다. 경계를 학습하지 않는 MaxMin이 6비트에서 얼마나 불안정한지 보여 준다.
- LET을 더하면 2.25 dB가 더 오르고 시간은 1.21시간 늘어난다.
- DQC는 PSNR을 0.99 dB 낮추고 LPIPS, NIQE, MUSIQ를 개선한다. 시간은 72%, 메모리는 30% 줄어든다. 논문은 gradient를 계산하는 파라미터가 한 번에 적어지기 때문이라고 설명한다.

마지막 행은 제안한 방법 전체이고 Table 2의 6비트 PassionSR과 조건이 같다. 그런데 Table 2에서는 PSNR 25.15, LPIPS 0.4199, MUSIQ 44.43으로 값이 다르다. LPIPS의 차이 0.077은 LET의 효과인 0.122의 63%에 해당한다. 논문에는 두 표의 차이에 대한 설명이 없으므로, 구성 요소 사이의 작은 차이는 확정된 결과로 보기 어렵다.

Figure 5는 DQC를 쓰면 loss가 약 200번 만에 6에서 0.6까지 내려가고, 쓰지 않으면 1,000번 뒤에도 1.3 부근에 머무는 것을 보여 준다. Figure 7은 모델 전체의 활성값이 LET을 거치면서 ±200에서 ±40 안팎으로 줄어드는 것을 보여 준다.

## 한계와 의문점

- 속도: 4배는 비트 폭의 비로 계산한 값이다. 실제 장치에서 잰 시간과 메모리는 없다. GroupNorm, SiLU, Softmax와 VAE의 attention은 부동소수점으로 남아 있어 실제 가속은 이보다 작을 것으로 추정한다.
- 초기값의 효과: 학습하지 않은 초기값만의 결과가 없다. 학습으로 움직이는 거리가 짧으므로, LET의 이득 가운데 초기값의 몫이 얼마인지 알아야 calibration에 1시간을 쓸지 판단할 수 있다. OmniQuant는 0번 학습한 결과를 함께 제시한다.
- scale의 병합: 논문은 scale과 offset을 앞의 선형층, 합성곱, 정규화 층에 합칠 수 있어 추가 비용이 없다고 설명한다. 하지만 SiLU는 $$\text{SiLU}(cx) \ne c\,\text{SiLU}(x)$$이므로 SiLU를 지나 합칠 수 없다. 연산량으로 세면 VAE의 77.1%, UNet의 48.2%, 합쳐서 72.5%가 SiLU 뒤의 합성곱이다. 정규화 층 바로 뒤에 있는 층은 4.2%뿐이다.
- 논문과 코드: decoder의 학습 목표, 초기값의 식, 선형층 offset의 부호, 경계의 초기화가 논문의 설명과 다르다. 공개 코드로 Table 2를 재현할 수 있는지는 확인하지 못했다.
- 평가 조건: 이 논문은 전체 크기의 이미지로 평가한다. OSEDiff 논문은 512×512로 자른 이미지로 평가해 RealSR에서 25.15 dB, LPIPS 0.2921을 보고했다. 두 논문의 숫자를 나란히 비교하면 안 된다.

## 실무 적용 시 고려사항

- 양자화할 순서: 하나만 양자화할 수 있다면 VAE를 먼저 고른다. 같은 식으로 계산하면 VAE만 8비트로 바꿀 때 연산이 1,569G로 줄고, UNet만 바꾸면 3,732G에 그친다.
- UNet의 출력: UNet의 최종 출력은 양자화하지 않거나 높은 비트로 둔다. $$\pm4$$ 범위에서 양자화하면 $$Z_h$$의 오차가 8비트에서 0.13, 12비트에서 0.0087, 16비트에서 0.0005다. 공개 코드도 출력은 양자화하지 않는다.
- 초기화 순서: scale을 먼저 확정하고 그 scale로 변환한 가중치와 활성값에서 경계를 구한다. 앞의 실험에서 순서만 바꿔도 8비트의 오차가 크게 줄었다.
- 지표: 정답과의 PSNR과 함께 원본 출력과의 PSNR을 잰다. 정답과의 PSNR은 세부가 사라져도 오를 수 있다.
- SiLU 뒤의 scale: 정수 연산 장치에서는 SiLU를 보통 표로 계산하고 출력의 step을 tensor마다 하나로 둔다. 채널별 scale을 쓰려면 표를 채널마다 두거나 SiLU 뒤에 채널별 재양자화를 넣어야 한다. 곱셈의 수는 VAE의 0.04%로 적지만, 장치가 이 연산을 지원하는지 먼저 확인해야 한다.
- 입력 크기: UNet의 attention은 Softmax의 출력과 Value에 token별 scale을 쓴다. scale의 길이가 token 수와 같으므로 latent의 크기가 고정된다. 큰 이미지는 같은 크기의 타일로 나눠 처리해야 한다.
- bias: 공개 코드는 bias도 가중치와 같은 8비트나 6비트로 양자화한다. 정수 추론에서는 bias를 32비트로 두는 것이 일반적이고 비용도 거의 늘지 않으므로, 실제로 배포할 때는 32비트로 두는 편이 낫다.

scale을 먼저 정하고 경계를 구하는 합성곱은 다음과 같이 쓸 수 있다.

```python
import torch
import torch.nn.functional as F


def fake_quant(x, lo, hi, bits):
    step = (hi - lo) / (2 ** bits - 1)
    zero = torch.round(lo / step)
    q = torch.round(x / step) - zero
    return (q.clamp(0, 2 ** bits - 1) + zero) * step


def prepare_let_conv(conv, act_max, p=0.3, bits=8):
    # act_max: 입력 채널별 최대 절댓값 (calibration 전체에서 계산)
    w = conv.weight
    w_max = w.abs().amax((0, 2, 3)).clamp(min=1e-5)
    s = (act_max.clamp(min=1e-5) / w_max) ** p
    w = w * s.view(1, -1, 1, 1)
    # scale이 정해진 뒤에 가중치의 경계를 구한다
    lo = w.amin((1, 2, 3), keepdim=True)
    hi = w.amax((1, 2, 3), keepdim=True)
    return s, fake_quant(w, lo, hi, bits)


def let_conv(x, conv, s, w_q, act_lo, act_hi, bits=8):
    # act_lo, act_hi: x / s의 범위 (같은 s로 calibration에서 계산)
    x = fake_quant(x / s.view(1, -1, 1, 1), act_lo, act_hi, bits)
    return F.conv2d(x, w_q, conv.bias, conv.stride, conv.padding)
```

범위가 1에서 1/100까지 벌어진 32채널 입력으로 시험하면 출력의 상대 오차가 8비트에서 2.2%에서 1.4%로, 6비트에서 8.4%에서 5.6%로 줄어든다. 16비트에서는 0.01%보다 작아서 원래의 합성곱과 같은 결과를 낸다.

## 결론

PassionSR은 step을 하나로 줄인 확산 초해상도 모델에서 VAE까지 양자화해야 연산이 줄어든다는 점을 분명히 했고, LET과 LBQ, 단계별 학습으로 8비트에서 쓸 만한 결과를 얻었다. LET이 활성값의 채널별 양자화와 같은 계산이라는 점, one-step 모델에서 UNet 출력의 오차가 14.6배로 커진다는 점은 다른 one-step 확산 모델을 양자화할 때도 그대로 적용된다.

반면 6비트의 품질은 지각 지표로 보면 원본과 차이가 크고, 4배 가속은 계산으로 얻은 값이다. 공개 코드를 가져다 쓸 때는 scale을 확정한 뒤 경계를 다시 계산하도록 고치고, 원본 출력과의 차이를 함께 재면서 비트 폭을 정하는 것이 좋다.
