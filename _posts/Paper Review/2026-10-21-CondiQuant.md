---
layout: post
title: "[논문리뷰] CondiQuant: Condition Number Based Low-Bit Quantization for Image Super-Resolution"
date: 2026-10-21 22:47:00 +0900
redirect_from:
  - /논문리뷰/2026/10/23/CondiQuant/
categories:
  - 논문리뷰
tags:
  - Quantization
  - Post-Training Quantization
  - Super-Resolution
  - SwinIR
  - ICML 2026
excerpt: "CondiQuant 논문 리뷰. 가중치의 condition number를 줄여 활성값 양자화 오차의 영향을 낮추려는 ICML 2026 논문으로, 수식 유도와 SwinIR-light 공개 가중치로 계산한 결과를 함께 정리했다."
math: true
---

> ICML 2026. [[논문 링크](https://arxiv.org/abs/2502.15478)] [[PMLR](https://proceedings.mlr.press/v306/liu26eh.html)] [[Github](https://github.com/Kai-Liu001/CondiQuant)]  
> 저자: Kai Liu, Dehui Wang, Zhiteng Li, Zheng Chen, Yong Guo, Linghe Kong (Shanghai Jiao Tong University, Huawei)  
> 출판일: 2025년 2월 21일 (arXiv v1), 2026년 9월 29일 (PMLR 306)  
> 리뷰 기준: PMLR 판, arXiv v1, 공개 코드 2026년 10월 11일 커밋

## 소개

초해상도(SR) 모델을 2~4 bit로 양자화하면 화질이 크게 떨어진다. CondiQuant는 그 원인을 가중치보다 활성값의 양자화로 보고, 활성값의 오차가 출력에 미치는 영향을 줄이려는 post-training quantization(PTQ) 방법이다. 선형층 Y=XW에서 활성값 오차의 영향을 가중치의 condition number κ(W)로 나타내고, 양자화하기 전에 출력을 유지하면서 κ(W)가 작아지도록 가중치를 바꾼다. 실험은 SwinIR-light(×2, ×3, ×4)를 2, 3, 4 bit로 양자화한 결과가 중심이다.

이 글에서는 수식을 정리하고, κ가 작아지면 실제 오차도 작아지는지 SwinIR-light ×2의 공개 가중치로 계산했다. 네트워크와 양자화기는 논문과 공개 코드의 정의에 맞춰 다시 구현했다. 이 구현의 FP(양자화하지 않은 모델) PSNR은 Set5 ×2에서 38.152dB로 저장소에 기록된 값과 같다. Calibration에는 DF2K 대신 COCO val2017 이미지를 bicubic으로 절반 크기로 줄여 만든 64×64 patch 100개를 사용했다. 확인한 내용은 다음과 같다.

1. 논문이 근거로 삼은 상한(식 7)은 실제 오차보다 중앙값 기준 304배 크다. 층별 κ와 실제 상대 오차의 상관계수는 0.07이다.
2. 활성값 오차가 출력에 주는 영향은 κ가 아니라 채널별 오차로 가중한 가중치의 Frobenius norm으로 계산된다. 논문의 ablation에 있는 다른 목표값을 사용하면 κ는 더 작아지지만 출력 오차는 커진다.
3. 식 16의 gradient descent를 논문의 η=0.01로 실행하면 96개 층 모두 4회 안에 발산한다. 공개 코드는 평균 제곱 오차에 Adam을 적용한다.
4. Figure 2의 평균 rank 비율 0.626은 가장 큰 singular value의 약 6%보다 작은 값을 0으로 본 결과와 일치한다.
5. 2DQuant보다 높아진 1.15dB(Set5 ×2, 2 bit) 중 1.08dB는 양자화기를 바꾼 효과이고 가중치 변환의 효과는 0.07dB다. 이 표는 arXiv v1에 있고 학회판에는 없다.
6. 공개 코드의 양자화기 파라미터는 92,064개로, 32 bit로 저장하면 2 bit 가중치 전체보다 2.1배 크다.
7. 활성값의 step이 채널마다 달라 정수 내적을 그대로 사용할 수 없다. 정수 내적이 가능하도록 바꾸면 채널 단위 양자화로 얻은 이득이 4 bit에서는 89%, 2 bit에서는 43% 남는다.

## 양자화 오차의 분해 (식 1~4)

값 x를 하한 l과 상한 u로 자르고 N bit 정수로 반올림한 뒤 다시 실수로 되돌린다.

$$
x_c=\mathrm{Clip}(x,l,u),\qquad x_r=R\big(s(x_c-l)\big),\qquad x_q=\frac{x_r}{s}+l,\qquad s=\frac{2^N-1}{u-l}
$$

논문의 식 1은 마지막 항을 $$sx_r+l$$로 적었지만, s의 정의에 따르면 s를 곱하는 것이 아니라 나눠야 한다. 공개 코드는 step 크기인 $$(u-l)/(2^N-1)$$을 사용하므로 올바르게 계산한다.

양자화한 선형층의 출력은 식 2, 3으로 전개된다.

$$
\hat Y=(X+\delta X)(W+\delta W)=XW+X\delta W+\delta X\,W+\delta X\,\delta W
$$

Table 1은 각 항만 남겼을 때의 PSNR이다. PSNR의 차이는 MSE의 비율로 바꿀 수 있다.

$$
\frac{\mathrm{MSE}}{\mathrm{MSE}_{\mathrm{FP}}}=10^{(\mathrm{PSNR}_{\mathrm{FP}}-\mathrm{PSNR})/10}
$$

| | FP | 가중치만 양자화 | 활성값만 양자화 | 2차항만 |
|---|---|---|---|---|
| 논문 Table 1의 PSNR | 32.2543 | 32.0117 | 31.3304 | 32.2519 |
| MSE 증가 | | 5.7% | 23.7% | 0.06% |
| 직접 측정한 PSNR (Set5 ×2, 2 bit) | 38.152 | 37.305 | 36.536 | |
| MSE 증가 | | 21.5% | 45.1% | |

논문의 표에서는 활성값의 영향이 가중치의 4.1배다. 표에는 어떤 데이터와 bit에서 측정했는지가 없고, Table 3의 FP 값 중에도 32.2543dB와 같은 것이 없다. Set5 ×2, 2 bit에서 직접 측정하면 2.1배로, 방향은 같지만 가중치의 영향도 작지 않다.

2차항은 부록 D에서 다룬다. 논문은 2 bit에서 $$\lVert\delta W\rVert_F\le\tfrac14\lVert W\rVert_F$$이므로 무시할 수 있다고 설명한다. 공개 코드의 방식으로 144개 층의 가중치를 양자화해 보면 이 비율은 2 bit에서 평균 0.347, 최소 0.322로 모든 층에서 1/4보다 크다. 정규분포에 가장 잘 맞춘 2 bit 균일 양자화의 값도 0.345다. 1차항 $$\delta X\,W$$와 비교한 2차항의 에너지는 2 bit에서 평균 12%, 4 bit에서 0.9%다. 2 bit에서는 작지만 무시할 정도는 아니다.

## Condition number로 나타낸 상한 (식 5~7)

논문은 활성값의 오차 항만 남기고 두 부등식을 세운다.

$$
\lVert\delta Y\rVert_2\approx\lVert\delta X\,W\rVert_2\le\lVert\delta X\rVert_2\lVert W\rVert_2,\qquad \lVert Y\rVert_2=\lVert XW\rVert_2\ge\lVert X\rVert_2\,\sigma_{\min}(W)
$$

두 식을 나누면 상대 오차의 상한에 condition number가 나타난다(식 7).

$$
\frac{\lVert\delta Y\rVert_2}{\lVert Y\rVert_2}\le\frac{\lVert W\rVert_2}{\sigma_{\min}(W)}\cdot\frac{\lVert\delta X\rVert_2}{\lVert X\rVert_2}=\kappa(W)\,\frac{\lVert\delta X\rVert_2}{\lVert X\rVert_2}
$$

두 번째 부등식에는 조건이 있다. X의 가장 큰 singular value에 대응하는 right singular vector를 v라 하면 $$\lVert XW\rVert_2\ge\sigma_{\max}(X)\lVert v^\top W\rVert$$이고, 여기에 $$\lVert v^\top W\rVert\ge\sigma_{\min}(W)$$를 적용한 것이다. W의 출력 차원이 입력 차원보다 작으면 $$v^\top W=0$$인 v가 있으므로 이 부등식이 항상 성립하지는 않는다. $$W=(1,0)^\top$$, $$X=(0,1)$$이면 $$XW=0$$이지만 우변은 1이다. SwinIR-light에서는 120차원을 60차원으로 줄이는 fc2가 이 경우다. 공개 코드는 MLP를 변환 대상에서 제외한다.

상한이 실제 오차에 얼마나 가까운지도 확인했다. Calibration에 사용하지 않은 patch 10개를 2 bit로 양자화하고, attention의 선형층 96개(q, k, v, proj)에서 두 값을 계산했다.

| | 중앙값 | 범위 |
|---|---|---|
| 실제 상대 오차 $$\lVert\delta X\,W\rVert_2/\lVert XW\rVert_2$$ | 0.155 | 0.057~0.405 |
| 식 7의 상한 | 60.7 | 11.1~26,383 |
| 상한 / 실제 오차 | 304배 | 86배~178,163배 |

상한이 1보다 크면 출력보다 큰 오차도 허용한다는 뜻이므로 정보를 주지 않는다. 96개 층 모두 여기에 해당한다. 로그를 취한 κ와 실제 상대 오차의 상관계수는 0.07이었다. κ가 큰 층이 실제로 더 민감하다고 볼 수 없다.

### 출력 오차를 정하는 값

채널 j의 오차 제곱 평균을 $$d_j$$, 채널 j에 곱해지는 가중치(W의 j번째 행)를 $$w_j$$, token 수를 n이라 한다. 채널 사이의 오차가 서로 상관이 없다고 가정하면 다음과 같다.

$$
\mathbb{E}\lVert\delta X\,W\rVert_F^2=\sum_{m,k}\mathbb{E}\Big(\sum_j\delta X_{mj}W_{jk}\Big)^2=n\sum_j d_j\lVert w_j\rVert^2
$$

모든 채널의 오차가 d로 같으면 $$nd\lVert W\rVert_F^2=nd\sum_i\sigma_i^2$$이다. 출력 오차는 singular value 제곱의 합으로 정해지고, 가장 작은 singular value는 여기에 거의 영향을 주지 않는다. 반대로 κ는 가장 작은 singular value 하나로 크게 달라진다. 96개 층에서 이 식으로 예측한 상대 오차와 calibration에 사용하지 않은 patch 20개에서 측정한 값은 기하평균이 0.0751과 0.0777로 3% 차이였다.

설명을 위해 임의로 정한 값으로 비교하면 차이가 분명하다. Singular value가 (1, 0.01)이면 κ=100이고 제곱합은 1.0001이다. 이를 (1, 1)로 바꾸면 κ=1이 되지만 제곱합은 2로 늘어 오차가 두 배가 된다. (0.505, 0.505)로 바꾸면 이때도 κ=1이지만 제곱합은 0.51로 줄어 오차가 절반이 된다.

실제 층에서도 같은 일이 일어난다. 논문은 singular value를 모을 목표값 t로 평균, 중앙값, $$(\sigma_{\max}+\sigma_{\min})/2$$를 비교했다(Table 2(b)). 세 경우를 공개 코드의 알고리즘으로 계산했다. 출력 오차는 위 식으로 구했으며, norm과 출력 오차는 변환 전의 값으로 나눈 비율의 기하평균이다.

| 목표값 t | κ 중앙값 | κ 평균 | $$\lVert W\rVert_F^2$$의 비율 | 출력 오차의 비율 |
|---|---|---|---|---|
| 변환 전 | 493.8 | 4,365.6 | 1 | 1 |
| 중앙값 | 79.1 | 99.1 | 0.939 | 0.934 |
| 평균 (논문의 선택) | 70.1 | 82.6 | 0.958 | 0.954 |
| $$(\sigma_{\max}+\sigma_{\min})/2$$ | 55.2 | 61.8 | 1.014 | 1.014 |

세 설정 중 κ가 가장 작은 마지막 설정에서는 출력 오차가 1.4% 늘었고, 96개 층 중 68개에서 증가했다. κ가 가장 큰 중앙값 설정에서 출력 오차가 가장 작다. 논문의 설정에서 κ의 평균은 53분의 1이 되지만 출력 오차는 5% 줄었고, 이 변화는 Frobenius norm의 변화와 거의 같다.

## 목적함수와 proximal operator (식 8~15)

식 8은 출력 변화를 제한하면서 κ를 최소화하는 문제다. κ를 직접 최소화하기는 어려우므로 singular value를 t 근처로 모으는 항으로 바꾼다(식 9, 10). t는 처음 가중치의 singular value 평균이다.

$$
\min_W\ \frac12\lVert XW-Y\rVert_F^2+\lambda\,\mathcal{G}(W),\qquad \mathcal{G}(W)=\sum_{i=1}^{r}\big(\sigma_i(W)-t\big)^2
$$

두 번째 항은 proximal operator로 처리한다(식 11).

$$
\mathrm{prox}_{\lambda\mu\mathcal{G}}(W)=\arg\min_Z\ \frac12\lVert Z-W\rVert_F^2+\lambda\mu\,\mathcal{G}(Z)
$$

논문은 $$W=U\Sigma V^\top$$로 분해하면 singular value마다 따로 풀 수 있다고 설명한다(식 12, 13). 이 과정은 von Neumann의 trace 부등식으로 확인할 수 있다.

$$
\lVert Z-W\rVert_F^2=\lVert Z\rVert_F^2+\lVert W\rVert_F^2-2\,\mathrm{tr}(Z^\top W)\ge\sum_i\big(\sigma_i(Z)-\sigma_i(W)\big)^2
$$

등호는 Z가 W와 같은 singular vector를 가질 때 성립한다. $$\mathcal{G}(Z)$$는 singular value만으로 정해지므로 $$Z=U\Sigma_ZV^\top$$만 고려해도 된다. 각 singular value에 대해 미분을 0으로 두면 식 14를 얻는다.

$$
(\sigma_i^*-\sigma_i)+2\lambda\mu(\sigma_i^*-t)=0\quad\Rightarrow\quad \sigma_i^*=\frac{\sigma_i+2\lambda\mu t}{1+2\lambda\mu}
$$

이 식에서 논문에 없는 성질을 세 가지 얻을 수 있다.

첫째, 평균과의 차이는 한 번에 $$1/(1+2\lambda\mu)$$배가 된다. K번 반복하면 $$c=(1+2\lambda\mu)^{-K}$$배이고, 논문의 설정(λ=0.003, μ=1, K=50)에서는 c=0.741이다.

둘째, proximal step만 반복했을 때 κ에는 원래 값과 관계없는 상한이 있다. $$\sigma_{\min}\ge0$$이므로 다음과 같다.

$$
\kappa_K=\frac{t+c(\sigma_{\max}-t)}{t+c(\sigma_{\min}-t)}\le1+\frac{c}{1-c}\cdot\frac{\sigma_{\max}}{t}=1+2.87\,\frac{\sigma_{\max}}{t}
$$

96개 층에서 $$\sigma_{\max}/t$$의 중앙값은 3.23이므로 상한은 10.3이고, proximal step만 50번 적용한 κ의 중앙값은 10.0이었다. 원래 κ가 수만이어도 결과는 10 정도다. κ가 크게 줄어드는 것은 0에 가깝던 singular value가 t의 26% 근처까지 커지기 때문이다. 앞의 표에서 κ의 중앙값이 70.1로 이보다 큰 것은 gradient step이 가중치를 원래 값 쪽으로 다시 옮기기 때문이다.

셋째, $$V=\sum_i(\sigma_i-t)^2$$라 하면 t가 평균일 때 $$\lVert W\rVert_F^2=rt^2+V$$이고, K번 반복한 뒤에는 $$rt^2+c^2V$$가 된다. 평균을 목표로 하면 norm은 늘어나지 않는다. t가 평균보다 크면 이 보장이 없으며, 앞의 표에서 $$(\sigma_{\max}+\sigma_{\min})/2$$를 사용했을 때 오차가 늘어난 이유다. 이 값은 96개 층에서 평균의 1.67배였다.

논문은 $$\mathcal{G}$$가 볼록이지만 미분할 수 없는 함수라고 설명한다. t가 양수이면 볼록이 아니다. $$\mathcal{G}(tI)=\mathcal{G}(-tI)=0$$인데 두 점의 중점에서 $$\mathcal{G}(0)=rt^2$$로 더 크기 때문이다. 6×6 난수 행렬에 λμ=0.3을 두고 식 11을 임의의 시작점 30개에서 gradient descent로 풀면, 식 14의 값 1.309보다 큰 1.681에서 멈추는 경우도 있었다. 식 14는 전역 최솟값이므로 계산은 맞지만, 부록 B가 인용하는 볼록 문제의 수렴 속도는 적용되지 않는다.

부록 B는 일반적인 proximal gradient descent를 유도한다. 미분할 수 있는 g를 $$x_0$$ 근처에서 2차식으로 근사하고 완전제곱식으로 정리하면 다음과 같다(식 17~21).

$$
\min_x\ \frac{1}{2\eta}\big\lVert x-(x_0-\eta\nabla g(x_0))\big\rVert^2+h(x)\quad\Rightarrow\quad x=\mathrm{prox}_{\eta h}\big(x_0-\eta\nabla g(x_0)\big)
$$

식 19는 마지막 항을 $$\eta g(x)$$로 적었지만 $$\eta h(x)$$가 맞다. 직전 두 결과의 차이를 momentum으로 더하는 가속 방법(식 22, 23)도 소개하지만 Algorithm 1에는 사용하지 않는다.

## Gradient step의 크기 (식 16)

첫 번째 항은 gradient descent로 줄인다.

$$
W_{k+1/2}=W_k-\eta X^\top(XW_k-Y)
$$

원래 가중치와의 차이를 $$E_k=W_k-W$$라 하면 $$E_{k+1/2}=(I-\eta X^\top X)E_k$$이므로, 발산하지 않으려면 $$0\lt\eta\lt2/\lambda_{\max}(X^\top X)$$이어야 한다. 100개의 64×64 patch는 409,600개의 token이고, 선형층 입력의 $$\lambda_{\max}(X^\top X)$$는 2.1×10⁵~3.4×10⁷이었다. 허용되는 η는 층에 따라 6.0×10⁻⁸~9.7×10⁻⁶이다. 논문의 η=10⁻²는 이보다 1,000배 이상 크다. 식 16을 그대로 실행하면 96개 층 모두 3~4회 만에 가중치의 최댓값이 10⁶을 넘는다. 목적함수를 token 수로 나누면 $$\lambda_{\max}$$가 0.51~82로 줄어 η=10⁻²도 조건을 만족한다.

두 step의 크기 η와 μ도 따로 정해져 있다. 식 9를 푸는 proximal gradient descent라면 μ가 η와 같아야 한다. 첫 번째 항을 F라 하면, 반복해도 W가 바뀌지 않는 점의 조건은 다음과 같다.

$$
\eta\,\nabla F(W)+\lambda\mu\,\nabla\mathcal{G}(W)=0\quad\Leftrightarrow\quad\nabla F(W)+\frac{\lambda\mu}{\eta}\,\nabla\mathcal{G}(W)=0
$$

η=0.01, μ=1이면 실제로 푸는 문제의 정규화 계수는 0.003이 아니라 0.3이다. F를 token 수로 나누고 세 층에서 20,000회 반복한 뒤 이 계수를 구하면 0.3000으로 식과 일치했다. η를 바꾸면 정규화의 세기도 함께 바뀌므로, Table 2(a)는 step 크기만 비교한 실험이 아니다.

공개 코드는 식 16을 사용하지 않는다. 모든 원소의 평균 제곱 오차를 Adam(learning rate 0.01)으로 최소화한다. Adam은 gradient의 크기를 나누어 갱신하므로 입력의 크기에 따른 발산 문제가 없다. Algorithm 1은 t를 매번 다시 계산하지만 코드는 처음 값을 계속 사용한다. 이 차이의 영향은 거의 없었다. 144개 층의 κ 평균은 60.1과 60.3이다.

논문 Figure 5는 144개 층(q, k, v, proj, fc1, fc2)의 κ 평균이 2,914.45에서 28.37로 줄었다고 보고한다. MLP를 그대로 둔 조건으로 계산한 결과는 다음과 같다.

| 설정 | 144개 층의 κ 평균 |
|---|---|
| 변환 전 | 2,915.6 |
| 공개 코드, λ=0.003, η=0.01 (논문의 설정) | 60.3 |
| 공개 코드, λ=0.004, η=0.001 (원래 소스의 설정) | 33.1 |
| 식 16을 token 수로 나눈 gradient descent, λ=0.003, η=0.01 | 15.0 |

변환 전 값은 논문과 일치한다. 이 평균은 대부분 κ가 247,793인 k 가중치 하나에서 나온다. 이 층이 평균의 59%를 차지하며 중앙값은 289다. 변환 후의 값은 calibration 이미지가 달라 같을 수 없지만, 저장소 문서가 원래 소스의 기본값이라고 설명한 λ=0.004, η=0.001의 결과가 논문의 28.37에 더 가깝다.

## 출력 오차를 직접 최소화하는 해

κ를 거치지 않고 출력 오차를 바로 최소화할 수도 있다. 오차의 평균이 0이고 X와 상관이 없다고 가정하면, 바꾼 가중치 $$W'$$의 출력 오차는 원래 출력과의 차이와 활성값 오차의 합이다.

$$
\mathbb{E}\lVert(X+\delta X)W'-XW\rVert_F^2=\lVert X(W'-W)\rVert_F^2+n\,\mathrm{tr}(W'^\top DW'),\qquad D=\mathrm{diag}(d_1,\dots,d_C)
$$

$$W'$$로 미분해 0으로 두면 반복 없이 해를 구할 수 있다. 형태는 ridge regression과 같다.

$$
W^*=(X^\top X+nD)^{-1}X^\top XW
$$

활성값의 에너지가 양자화 오차보다 작은 방향에서는 이 해가 가중치를 0에 가깝게 줄인다. 따라서 κ는 커진다. W가 정사각 행렬이고 X의 rank가 부족할 때 오차를 0으로 보내면 최소 norm 해가 되며, 이때 $$\sigma_{\min}=0$$이므로 κ는 무한대다. 96개 층에서 두 방법을 비교했다. 오차는 calibration에 사용하지 않은 patch 20개에서 측정한 상대 제곱 오차의 기하평균이다.

| 가중치 | κ 중앙값 | 활성값 오차 항 | 원래 출력과의 차이를 포함한 전체 오차 |
|---|---|---|---|
| 변환 전 | 493.8 | 0.0777 | 0.0777 |
| CondiQuant (공개 코드) | 70.1 | 0.0744 | 0.0758 |
| 직접 최소화한 해 | 463,101 | 0.0444 | 0.0660 |

κ가 천 배 가까이 커졌는데도 전체 오차는 15% 줄었다. CondiQuant의 감소는 2%다. 출력 오차를 줄이는 방향과 κ를 줄이는 방향은 서로 다르다.

다만 층마다 오차를 줄여도 최종 PSNR이 좋아지지는 않았다. 뒤의 실험 결과에서 직접 최소화한 가중치는 원래 가중치보다 0.17dB 낮았다. 이 해는 출력을 전체적으로 작게 만드는 편향이 있고, 이 편향이 24개 블록을 지나며 누적되는 것으로 추정한다.

## Rank 비율 (Figure 2)

출력을 유지하면서 가중치를 바꿀 수 있다는 근거는 활성값 X의 rank가 부족하다는 관찰이다. $$XW'=XW$$인 $$W'$$가 무한히 많으려면 X의 rank가 채널 수보다 작아야 한다. 본문에는 W의 rank가 부족한 경우라고 적혀 있지만 X가 맞다. 논문은 ×2 모델의 평균 rank 비율이 0.626이고 두 층만 full rank라고 보고한다. 어떤 기준으로 rank를 판정했는지는 적혀 있지 않다.

Figure 2의 막대는 96개다. 높이는 1/60의 배수이고 네 번째 막대에만 1/120 단위의 값이 나오므로, 블록마다 qkv, proj, fc1, fc2의 입력을 차례로 그린 것으로 볼 수 있다. 막대의 높이를 PDF에서 읽어, 직접 구한 singular value에 여러 기준을 적용한 결과와 비교했다.

| 0으로 보는 기준 ($$\sigma_{\max}$$ 대비) | 평균 rank 비율 | Full rank인 입력 | Figure 2와의 상관계수 |
|---|---|---|---|
| 10⁻⁶ | 0.995 | 95/96 | 0.20 |
| 10⁻² | 0.977 | 45/96 | 0.37 |
| 0.0488 | 0.752 | 4/96 | 0.93 |
| 0.0617 | 0.627 | 2/96 | 0.96 |
| 논문 Figure 2 | 0.626 | 2/96 | |

가장 큰 singular value의 약 6%보다 작은 값을 0으로 보면 평균, full rank인 입력의 수, 층별 모양이 모두 논문과 맞는다. PyTorch의 `matrix_rank`는 기본 허용 오차가 $$\max(m,n)\cdot\varepsilon\cdot\sigma_{\max}$$이고, float32의 ε은 약 1.19×10⁻⁷이다. 이 값은 token 수에 비례하므로 409,600개를 넣으면 4.9%, 524,288개를 넣으면 6.25%가 된다. 논문이 이 기본값을 사용했다는 설명은 없으므로 추정이다.

Rank가 부족하다는 말은 정확히 0인 방향이 있다는 뜻이 아니라 에너지가 작은 방향이 있다는 뜻으로 읽어야 한다. Proj의 입력에서는 가장 작은 singular value도 중앙값 기준 가장 큰 값의 3.4%다. 이 방향으로 가중치를 바꾸면 출력도 조금씩 변한다. 공개 코드의 알고리즘을 적용한 뒤 calibration 데이터에서 계산한 출력의 변화는 상대 제곱 오차로 평균 0.08%였다.

## 양자화기와 distillation (부록 C)

가중치를 바꾼 뒤의 과정은 제1저자가 같은 2DQuant(NeurIPS 2024)를 따른다. MSE가 가장 작은 범위를 찾아 초기화하고, FP 모델을 teacher로 삼아 범위를 학습한다. 논문은 범위 탐색을 90 percentile과 최댓값 사이의 10개로 줄이고 per-channel 단위로 양자화했다고 적었다. 공개 코드에서 확인한 차이는 다음과 같다.

| | 2DQuant 코드 | CondiQuant 코드 |
|---|---|---|
| 가중치 범위 | Tensor마다 한 쌍 | 출력 채널마다 한 쌍 |
| 선형층 입력의 범위 | Tensor마다 한 쌍 | 채널마다 한 쌍 |
| Attention의 q, k, v 범위 | Tensor마다 한 쌍 | Head와 채널마다 한 쌍 |
| Attention map 범위 | Tensor마다 한 쌍 | Head와 key 위치마다 한 쌍 |
| 활성값의 학습 가능한 bias | 없음 | 양자화 전후에 채널마다 하나씩 |

Bias는 논문에 설명이 없다. 양자화 전의 bias는 범위를 옮기는 것과 같고, 양자화 후의 bias는 선형층에서는 출력 bias로 합칠 수 있다.

블록 하나의 양자화기 파라미터를 세면 다음과 같다.

| 모듈 | 가중치 범위 | 활성값 범위 | Bias | 합 |
|---|---|---|---|---|
| q, k, v 선형층 (3개) | 360 | 360 | 360 | 1,080 |
| proj | 120 | 120 | 120 | 360 |
| fc1 | 240 | 120 | 120 | 480 |
| fc2 | 120 | 240 | 240 | 600 |
| 행렬곱에 들어가는 q, k, v | | 360 | 60 | 420 |
| Attention map | | 768 | 128 | 896 |
| 합 | 840 | 1,968 | 1,028 | 3,836 |

24개 블록이면 92,064개다. 2DQuant는 768개다. 양자화하는 가중치 691,200개는 2 bit일 때 32 bit 값 43,200개와 크기가 같으므로, 양자화기 파라미터를 32 bit로 저장하면 가중치보다 2.1배 크다.

논문은 추가 모듈이 없으므로 저장 공간과 연산이 늘지 않고, 이론적으로 최적인 압축률 3.60배를 얻는다고 설명한다. 이 값은 ×4 모델의 파라미터 897,228개(relative position bias 제외)로 계산된다.

$$
\frac{897{,}228}{897{,}228-691{,}200\,(1-2/32)}=3.60
$$

양자화기 파라미터를 32 bit로 더하면 2.63배다. 16 bit로 저장하면 3.04배다. 속도 향상 5.08배도 측정한 값이 아니다. 2DQuant의 표에서 양자화하는 연산의 비율은 85.66%이고, 연산 비용이 bit 폭에 비례한다고 두면 $$1/(1-0.8566\times(1-2/32))=5.08$$이다.

Distillation loss에도 확인할 점이 있다. 공개 코드는 출력의 L1 loss와 네 residual group 출력의 MSE(가중치 5)를 더한다. 두 loss 모두 평균을 구한 뒤 원소 수로 한 번 더 나눈다.

$$
L=\frac{B}{\lvert O\rvert}\,\mathrm{mean}\big\lvert O_Q-O_F\big\rvert+\sum_{g=1}^{4}\frac{5}{\lvert F_g\rvert}\,\mathrm{mean}\Big(\frac{F_{g,Q}}{\lVert F_{g,Q}\rVert}-\frac{F_{g,F}}{\lVert F_{g,F}\rVert}\Big)^2
$$

B는 batch 크기, $$\lvert O\rvert$$와 $$\lvert F_g\rvert$$는 batch까지 포함한 원소 수다. Feature는 이미지마다 norm이 1이 되도록 나누므로 원소의 값이 이미 작고, feature 항은 batch 크기에 반비례해 더 작아진다. 2 bit로 양자화한 모델에 patch 2개를 넣어 두 번 계산하면, 학습하는 파라미터에 대한 gradient의 norm은 pixel 항이 feature 항의 429배와 506배였다. Batch 16에서는 차이가 8배 더 커지므로, 가중치 5를 곱해도 feature loss는 학습에 거의 기여하지 않는다.

Pixel 항도 이미지의 원소 수 49,152로 한 번 더 나눈 값이다. 같은 모델에서 patch 4개로 계산한 gradient는 중앙값이 3.0×10⁻¹¹이고 99.9%가 10⁻⁸보다 작았다. 공개 코드는 Adam의 ε을 기본값인 10⁻⁸으로 두므로 첫 갱신의 크기는 다음과 같다.

$$
\lvert\Delta\theta\rvert=\eta\,\frac{\lvert g\rvert}{\lvert g\rvert+\varepsilon}\approx\frac{\eta}{\varepsilon}\,\lvert g\rvert\qquad(\lvert g\rvert\ll\varepsilon)
$$

Learning rate는 0.01이지만 첫 갱신의 중앙값은 그 0.3%다. Gradient의 크기를 맞추는 Adam의 효과가 거의 사라지고, learning rate가 10⁶인 momentum SGD에 가깝게 동작한다. 저장소의 재현 결과가 논문과 맞으므로 이 설정에서도 학습은 되지만, 배율이나 patch 크기를 바꾸면 같은 learning rate라도 갱신 폭이 달라진다.

## 실험 결과

Table 3에서 다섯 데이터셋(Set5, Set14, B100, Urban100, Manga109)의 PSNR을 평균한 값이다.

| Scale | Bit | FP | 2DQuant | CondiQuant | 2DQuant 대비 | FP 대비 |
|---|---|---|---|---|---|---|
| ×2 | 4 | 35.24 | 34.69 | 34.86 | +0.17 | -0.38 |
| ×2 | 3 | 35.24 | 33.89 | 34.42 | +0.53 | -0.82 |
| ×2 | 2 | 35.24 | 32.38 | 33.61 | +1.22 | -1.63 |
| ×3 | 4 | 31.40 | 30.73 | 30.99 | +0.26 | -0.42 |
| ×3 | 3 | 31.40 | 29.88 | 30.53 | +0.64 | -0.88 |
| ×3 | 2 | 31.40 | 28.35 | 29.63 | +1.27 | -1.78 |
| ×4 | 4 | 29.26 | 28.57 | 28.85 | +0.28 | -0.41 |
| ×4 | 3 | 29.26 | 27.74 | 28.36 | +0.62 | -0.90 |
| ×4 | 2 | 29.26 | 26.55 | 27.47 | +0.92 | -1.79 |

모든 조건에서 CondiQuant의 평균 PSNR이 가장 높다. Bit가 낮을수록 차이가 크고, 4 bit에서는 두 번째로 높은 RepQ와의 평균 차이가 0.10~0.22dB다. 본문에서 강조하는 Set5와 Manga109의 향상 1.11dB, 1.60dB(×4, 2 bit)는 표의 값과 일치한다.

Manga109 ×4, 4 bit에서 다른 구조에 적용한 결과는 다음과 같다(Table 4).

| 구조 | FP | 2DQuant | CondiQuant | FP 대비 |
|---|---|---|---|---|
| SwinIR-light | 30.92 | 29.71 | 30.16 | -0.76 |
| MambaIRv2 | 31.24 | 28.30 | 29.75 | -1.49 |
| EDSR | 30.35 | 28.95 | 29.24 | -1.11 |

합성곱 가중치의 condition number를 어떻게 정의했는지는 적혀 있지 않고, 공개 코드에도 MambaIRv2와 EDSR의 구현은 없다. SwinIR-light의 결과는 저장소 문서에서 재현을 확인할 수 있다. 9개 모델을 다시 학습해 다섯 데이터셋에서 평가한 45개의 PSNR 중 43개가 논문의 값 이상이고, 나머지 두 개의 차이도 0.02dB 이하다.

### 직접 측정한 결과

공개 가중치와 다시 구현한 양자화기로 distillation 전의 Set5 ×2 PSNR을 측정했다. Calibration에는 patch 32개를 사용했다.

| 가중치 범위 | 활성값 범위 | 사용한 가중치 | 2 bit | 3 bit | 4 bit |
|---|---|---|---|---|---|
| Tensor | Tensor | 원래 값 | 34.46 | 36.20 | 37.33 |
| 채널 | Tensor | 원래 값 | 34.61 | | |
| 채널 | 채널 | 원래 값 | 36.03 | 37.33 | 37.88 |
| 채널 | 채널 | CondiQuant의 변환 | 35.99 | 37.36 | 37.92 |
| 채널 | 채널 | 출력 오차를 직접 최소화한 해 | 35.86 | | |

활성값의 범위를 채널마다 두는 것만으로 2 bit에서 1.42dB가 높아진다. 가중치의 범위를 채널마다 둔 효과는 0.15dB다. CondiQuant의 변환은 2 bit에서 0.04dB 낮고 3 bit와 4 bit에서는 0.03dB, 0.04dB 높았다. 목표값 t를 중앙값이나 $$(\sigma_{\max}+\sigma_{\min})/2$$로 바꾼 2 bit 결과도 35.98dB와 35.94dB로 변환 전보다 낮았다. 논문의 Figure 6에서 distillation을 시작할 때의 값이 35.83dB와 35.85dB이므로 직접 측정한 값과 비슷한 수준이다.

## Ablation Study

모두 Set5 ×2, 2 bit의 결과다.

| η | 10⁻¹ | 10⁻² | 10⁻³ | 10⁻⁴ |
|---|---|---|---|---|
| PSNR | 37.13 | 37.15 | 37.15 | 37.08 |

| t | 평균 | 중앙값 | $$(\sigma_{\max}+\sigma_{\min})/2$$ |
|---|---|---|---|
| PSNR | 37.15 | 37.12 | 37.11 |

| λ | 0.001 | 0.002 | 0.003 | 0.004 | 0.005 | 0.010 |
|---|---|---|---|---|---|---|
| PSNR | 37.13 | 37.12 | 37.15 | 37.13 | 37.10 | 37.08 |

λ=0.003은 논문이 사용한 값이지만 학회판의 표에는 이 열이 없고, 본문은 0.004가 가장 좋다고 적었다. 위의 0.003은 arXiv v1의 값이다.

학회판은 네 가지 ablation을 했다고 적었지만 표는 세 개다. arXiv v1에는 가중치 변환의 효과를 비교한 네 번째 표가 있다.

| arXiv v1 Table 2(d) | 2DQuant | 양자화기만 변경 | 양자화기 변경 + 가중치 변환 |
|---|---|---|---|
| PSNR | 36.00 | 37.08 | 37.15 |
| SSIM | 0.9497 | 0.9557 | 0.9567 |

2DQuant보다 높아진 1.15dB 중 1.08dB는 양자화기를 바꾼 효과다. Condition number를 줄인 효과는 0.07dB다. 학회판 Figure 6에는 가중치 변환 유무에 따른 distillation 과정이 있다. 그래프의 좌표를 읽으면 시작할 때 35.85dB와 35.83dB, 마지막 500 iteration의 평균은 37.11dB와 37.06dB로 차이가 0.05dB다. 두 결과가 서로 맞는다. 본문은 ×4의 결과라고 설명하지만 PSNR의 범위는 ×2에 해당한다.

η, t, λ를 바꾼 결과에서 가장 낮은 값(37.08)은 가중치를 변환하지 않은 결과와 같고, 나머지도 0.07dB 안에 있다. 논문은 이를 hyperparameter에 강건하다는 근거로 해석한다. 가중치 변환 자체의 효과가 0.07dB이므로 설정에 따른 차이가 이보다 크게 나타나기는 어렵다.

## 한계와 의문점

- 이론과 알고리즘이 κ를 중심으로 전개되지만, κ가 실제 오차를 설명한다는 실험은 없다. 직접 계산한 결과로는 층별 κ와 오차의 상관이 거의 없고, κ를 더 줄이는 설정에서 오차가 늘어나기도 한다.
- 비교 조건이 같지 않다. Table 3의 2DQuant는 tensor 단위 양자화기이고 CondiQuant는 채널 단위 양자화기다. 가중치 변환의 효과를 보려면 같은 양자화기에서 비교한 표가 필요한데, 그 표는 학회판에서 빠졌다.
- 압축률 3.60배에는 양자화기 파라미터가 빠져 있다. 채널 단위 범위와 bias를 추가했으므로 저장 공간이 늘지 않는다는 설명은 맞지 않는다.
- 속도 향상은 bit 폭으로 계산한 값이며, 실제 정수 연산기에서 측정한 결과가 없다.
- Table 1의 데이터와 bit, Figure 2의 rank 판정 기준, MambaIRv2와 EDSR에 적용한 방법이 적혀 있지 않다.
- 직접 측정한 결과는 distillation 전의 값이고 Set5 다섯 장에 대한 것이다. 4,000 iteration의 distillation은 다시 실행하지 않았다.

## 실무 적용 시 고려사항

### 채널 단위 활성값과 정수 내적

활성값의 step $$s_j$$와 하한 $$l_j$$가 채널마다 다르면, 정수로 저장한 활성값 $$q_j$$와 가중치의 곱은 다음과 같다.

$$
y_i=\sum_j\hat W_{ij}(s_jq_j+l_j)=\sum_j\hat W_{ij}s_jq_j+\sum_j\hat W_{ij}l_j
$$

$$s_j$$가 합 안에 있으므로 정수의 곱만 누적해서는 계산할 수 없다. 선형층에서는 $$V_{ij}=W_{ij}s_j$$를 먼저 구하고 V를 출력 채널 단위로 양자화하면 된다. $$\hat V_{ij}=r_ip_{ij}+m_i$$이면 다음과 같이 정수의 내적과 합으로 바뀐다.

$$
y_i=r_i\sum_jp_{ij}q_j+m_i\sum_jq_j+\mathrm{const}_i
$$

이때 채널별 step은 가중치에 이미 포함되어 연산이 늘지 않는다. 대신 step이 큰 채널의 가중치가 커져 V의 양자화 오차가 늘어난다. Attention의 행렬곱에서는 step을 미리 곱해 둘 가중치가 없으므로 q, k, attention map의 범위를 head마다 하나로 두어야 한다. 이 구성의 Set5 ×2 PSNR은 다음과 같다. 행렬곱에 들어가는 v의 범위도 head마다 하나로 두었다.

| 구성 (distillation 전) | 2 bit | 3 bit | 4 bit |
|---|---|---|---|
| Tensor 단위 | 34.46 | 36.20 | 37.33 |
| 정수 내적이 가능한 채널 단위 | 35.14 | 36.86 | 37.82 |
| 논문의 채널 단위 | 36.03 | 37.33 | 37.88 |

4 bit에서는 채널 단위 양자화의 이득 0.55dB 중 89%가 유지되어 논문의 구성과 0.06dB 차이다. 2 bit에서는 1.57dB 중 43%만 남으므로, 논문의 결과를 기대하려면 채널별 step을 처리할 수 있는 연산기가 필요하다. 모두 distillation 전의 값이어서 학습한 뒤의 차이는 다를 수 있다.

### 층별 민감도

어떤 층의 bit를 높일지 정할 때는 κ 대신 $$\sum_jd_j\lVert w_j\rVert^2$$를 출력 에너지로 나눈 값을 사용할 수 있다. 활성값을 한 번 저장하면 양자화기를 바꿔 가며 계산할 수 있다.

```python
import torch

def output_noise(weight, x, quant):
    # weight: (출력, 입력), x: (token, 입력)
    # quant: 활성값의 fake quantizer
    e = quant(x) - x
    d = e.pow(2).mean(0)      # 입력 채널별 오차
    w = weight.pow(2).sum(0)  # 입력 채널별 가중치 에너지
    y = (x @ weight.T).pow(2).sum(1).mean()  # 출력 에너지
    measured = (e @ weight.T).pow(2).sum(1).mean()
    return (d @ w / y).item(), (measured / y).item()  # 예측, 측정
```

SwinIR-light ×2의 144개 층에 2 bit 양자화기와 patch 4개를 사용해 실행하면 예측과 측정의 기하평균이 0.057과 0.060이고, 로그를 취한 두 값의 상관계수는 0.996이다. Attention의 96개 층에서 같은 측정값과 κ의 상관계수는 -0.04다. 층의 종류별로는 v, proj, fc2의 상대 오차가 0.10~0.11로 q, k, fc1의 0.02~0.05보다 2배 이상 크다.

### 재현할 때 확인할 설정

- 가중치 변환과 양자화기의 단위를 따로 바꿔 비교해야 한다. 논문의 1.15dB는 두 변화를 합친 값이다.
- 공개 코드로 distillation을 한다면 loss를 원소 수로 다시 나누는 부분과 Adam의 ε을 함께 확인하는 편이 좋다. ×4 모델은 출력의 원소 수가 ×2의 4배이므로 gradient도 그만큼 작아진다.
- 압축률을 계산할 때는 범위와 bias를 포함해야 한다. 채널 수가 60인 작은 모델에서는 양자화기 파라미터의 비중이 특히 크다.

## 결론

CondiQuant는 SwinIR-light를 2~4 bit로 양자화한 결과를 크게 개선했고, 저장소의 재현 기록도 논문의 값과 맞는다. 그러나 개선의 대부분은 채널 단위 양자화기에서 나오며, 제목에 있는 condition number를 줄인 효과는 논문의 실험에서도 0.05~0.07dB다.

활성값의 오차가 출력에 주는 영향은 condition number가 아니라 채널별 오차로 가중한 가중치의 norm으로 계산할 수 있다. 저비트 SR 모델을 만든다면 가중치 변환보다 활성값 범위의 단위를 먼저 정하고, 그 단위가 배포할 장치의 정수 연산으로 구현되는지 확인하는 편이 좋다.
