---
layout: post
title: "[논문리뷰] HVI: A New Color Space for Low-light Image Enhancement"
date: 2026-01-28 23:11:00 +0900
redirect_from:
  - /논문리뷰/2026/01/23/HVI-CIDNet/
categories:
  - 논문리뷰
tags:
  - Image Enhancement
  - Low-Light Enhancement
  - Color Space
  - CVPR 2025
excerpt: "HVI 논문 리뷰. 저조도 영상 개선을 위한 color space HVI와 CIDNet을 제안한 CVPR 2025 논문으로, 수식 유도와 공개 코드 분석을 함께 정리했다."
math: true
---

> CVPR 2025. [[논문 링크](https://arxiv.org/abs/2502.20272)] [[Github](https://github.com/Fediory/HVI-CIDNet)]  
> 저자: Qingsen Yan, Yixu Feng, Cheng Zhang, Guansong Pang, Kangbiao Shi, Peng Wu, Wei Dong, Jinqiu Sun, Yanning Zhang (Northwestern Polytechnical University, Singapore Management University, Xi'an University of Architecture and Technology)  
> 출판일: 2025년 2월 27일 (arXiv)  
> 리뷰 기준: arXiv v2 (2025년 2월 28일), 공식 저장소 2025년 10월 28일 커밋

## 소개

Low-light image enhancement(LLIE)는 어두운 영상의 밝기를 올리면서 noise와 색 왜곡을 줄이는 문제다. 대부분의 모델은 sRGB에서 저조도 영상과 정상 조도 영상 사이의 mapping을 학습한다. sRGB는 세 채널이 밝기와 색을 함께 담고 있어서 밝기를 조정하면 색이 같이 변한다. HSV로 변환하면 밝기(V)와 색(H, S)이 분리되지만 두 가지 문제가 생긴다. 빨간색은 hue 축의 양 끝에 나뉘어 놓이고, 어두운 픽셀에서는 작은 noise가 H와 S를 크게 바꾼다. 논문은 이 둘을 red discontinuity noise와 black plane noise라고 부른다.

논문은 HSV를 수정한 HVI(Horizontal/Vertical-Intensity) color space를 제안한다. Hue를 각도로 보고 cos, sin 성분으로 바꿔서 빨간색의 불연속을 없애고(polarization), 밝기에 따라 색 평면의 반지름을 줄이는 함수 $$C_k$$를 곱해서 어두운 영역의 색 좌표를 원점 근처로 모은다. $$k$$는 학습되는 parameter다. 이 공간에서 동작하는 dual-branch 네트워크 CIDNet도 함께 제안한다. 파라미터 1.88M, 7.57 GFLOPs로 LOLv1에서 PSNR 28.201 dB, LOLv2-Real에서 24.111 dB를 보고했다.

이 글에서는 논문의 식을 전개하고 공개 코드를 함께 확인했다. 확인한 내용은 다음과 같다.

1. HV 좌표는 $$\frac{C_k(I)}{I}\Phi(R,G,B)$$ 형태로 쓸 수 있고 $$\Phi$$의 Jacobian은 유계다. 따라서 어두운 영역의 noise 증폭률은 $$C_k(I)/I \approx (\pi/2)^{1/k} I^{1/k-1}$$로 정해진다. $$k \le 1$$일 때만 유계이고, 코드의 초기값 $$k=5$$에서는 $$I=0.02$$인 픽셀에서 약 42배로 HSV의 78% 수준이다.
2. 코드의 `density_k`는 논문 $$k$$의 역수이고 초기값은 0.2다. HVI loss의 HV 항은 이 값을 키우는 방향으로 항상 줄어든다. 학습이 끝난 뒤의 $$k$$ 값은 논문과 저장소에 없다.
3. 1.88M과 7.57G는 $$2^{20}$$, $$2^{30}$$으로 나눈 값이다. 파라미터는 1,975,569개이고 256×256 입력에서 convolution 연산량은 $$8.03 \times 10^9$$ MACs다.
4. 공개 코드의 forward에서 decoder의 I-branch LCA 하나(70,960개, 전체의 3.6%)는 출력이 사용되지 않는다.
5. Table 1의 CIDNet 행을 저장소 README의 가중치별 수치와 대조하면, LOLv2-Synthetic의 PSNR과 SSIM은 perceptual loss 없이 학습한 가중치의 값이고 LPIPS는 perceptual loss로 학습한 가중치의 값이다.
6. 평가 코드는 LOLv1에서 saturation에 1.3을, LOLv2-Real에서 출력에 0.8~0.84를 곱한다. GT Mean 적용 여부에 따른 PSNR 차이는 3.9~4.6 dB다.

## HSV 변환과 두 가지 noise (식 1~3)

픽셀 $$x$$의 intensity는 세 채널의 최댓값으로 정의한다 (식 1).

$$
I_{max}(x) = \max_{c \in \{R,G,B\}} I_c(x)
$$

HSV의 Value가 이 값이다. 이하에서는 $$I = I_{max}$$, $$m = \min_c I_c$$, $$\Delta = I - m$$으로 쓴다. Saturation은 식 2로 정의된다.

$$
s = \begin{cases} 0, & I = 0 \\ \Delta / I, & I \ne 0 \end{cases}
$$

Hue는 최댓값을 가진 채널에 따라 구간별로 정의된다 (식 3).

$$
h = \begin{cases} 0, & s = 0 \\ \dfrac{I_G - I_B}{\Delta} \bmod 6, & I = I_R \\ 2 + \dfrac{I_B - I_R}{\Delta}, & I = I_G \\ 4 + \dfrac{I_R - I_G}{\Delta}, & I = I_B \end{cases}
$$

$$h$$의 범위는 $$[0, 6)$$이고 코드는 이를 6으로 나눠 $$[0, 1)$$로 사용한다.

두 식의 분모에서 noise가 커지는 이유를 확인할 수 있다. $$s$$의 분모는 $$I$$이고 $$h$$의 분모는 $$\Delta = sI$$다. 각 채널에 표준편차 $$\sigma$$의 독립 noise가 더해지고 $$\sigma$$가 $$\Delta$$보다 충분히 작다고 가정한다. R이 최대이고 B가 최소인 구간에서 $$s = (R-B)/R$$, $$u = (G-B)/(R-B)$$이고 $$h = u$$다. 편미분은 다음과 같다.

$$
\frac{\partial s}{\partial R} = \frac{1-s}{I}, \quad \frac{\partial s}{\partial B} = -\frac{1}{I}, \quad \frac{\partial u}{\partial R} = -\frac{u}{\Delta}, \quad \frac{\partial u}{\partial G} = \frac{1}{\Delta}, \quad \frac{\partial u}{\partial B} = -\frac{1-u}{\Delta}
$$

따라서 S와 H(6으로 나눈 값)의 noise 표준편차는 다음과 같다.

$$
\sigma_S = \frac{\sigma}{I}\sqrt{1 + (1-s)^2}, \qquad \sigma_H = \frac{\sigma}{6 s I}\sqrt{1 + u^2 + (1-u)^2}
$$

둘 다 $$1/I$$에 비례한다. $$I = 0.02$$인 픽셀은 $$I = 0.5$$인 픽셀보다 같은 noise에 대해 S와 H가 25배 크게 변한다. $$\sigma_H$$에는 $$1/s$$도 곱해져서 무채색에 가까울수록 hue가 불안정하다. 이것이 black plane noise의 내용이다.

Red discontinuity는 hue가 $$h=0$$과 $$h=6$$에서 같은 색을 나타내기 때문에 생긴다. RGB (1, 0.02, 0)과 (1, 0, 0.02)는 거의 같은 빨간색이고 RGB 거리는 0.028이다. HSV 좌표에서는 $$h/6$$이 0.0033과 0.9967이 되어 두 점의 거리가 0.993이다.

## HVI 변환 (식 4, 5)

### Polarization

$$\theta = \pi h / 3$$으로 두고 hue를 $$(\cos\theta, \sin\theta)$$로 바꾼다. $$h=0$$과 $$h=6$$은 같은 점이 되고, saturation은 원점에서의 거리 역할을 한다. 논문은 이 두 성분을 다시 $$h$$, $$v$$로 표기했다. 이 글에서는 hue와 구분하기 위해 $$\cos\theta$$, $$\sin\theta$$로 쓴다.

### Intensity Collapse 함수

어두운 영역의 색 좌표를 줄이기 위해 intensity의 함수 $$C_k$$를 정의한다 (식 4).

$$
C_k(x) = \left( \sin\frac{\pi I_{max}(x)}{2} + \varepsilon \right)^{1/k}
$$

$$k$$는 학습되는 양의 parameter이고 $$\varepsilon = 10^{-8}$$이다. 논문은 $$k$$제곱근 기호로 적었는데 $$\varepsilon$$이 근호 안에 있는지는 분명하지 않다. 코드는 $$\varepsilon$$을 더한 뒤 거듭제곱한다. $$C_k$$는 $$I=0$$에서 $$\varepsilon^{1/k}$$, $$I=1$$에서 1이다.

HV 좌표는 polarized hue에 saturation과 $$C_k$$를 곱한 값이다 (식 5).

$$
\hat{H} = C_k \cdot s \cdot \cos\theta, \qquad \hat{V} = C_k \cdot s \cdot \sin\theta
$$

$$\hat{H}$$, $$\hat{V}$$, $$I_{max}$$ 세 장을 합친 것이 HVI 영상이다. $$I$$가 같은 평면에서 색은 반지름 $$C_k(I)$$인 원판 안에 놓이고, $$I$$가 작아질수록 원판이 작아진다.

같은 $$s$$와 $$I$$를 가지고 hue 각도가 $$\Delta\theta$$만큼 다른 두 색의 HV 평면 거리는 현의 길이다.

$$
d = 2\, C_k\, s \left\lvert \sin\frac{\Delta\theta}{2} \right\rvert
$$

앞에서 예로 든 두 빨간색은 $$\Delta\theta = 0.0419$$ rad이고 $$C_k = s = 1$$이므로 $$d = 0.0419$$다. HSV 좌표에서 0.993이던 거리가 RGB 거리 0.028과 같은 자릿수로 줄어든다.

### 코드의 k와 C_k의 값

저장소의 `net/HVI_transform.py`는 `density_k`를 0.2로 초기화하고 $$(\sin(\pi I/2) + \varepsilon)$$을 `density_k`제곱한다. 주석에는 논문의 $$k$$와 역수 관계라고 적혀 있다. 논문 표기로는 초기값이 $$k = 5$$다. 이 글의 $$k$$는 모두 논문 표기를 따른다.

$$k$$에 따른 $$C_k(I)$$의 값을 계산했다.

| $$I$$ | $$k=0.5$$ | $$k=1$$ | $$k=2$$ | $$k=5$$ | $$k=10$$ |
|---|---|---|---|---|---|
| 1/255 | 0.000 | 0.006 | 0.078 | 0.361 | 0.601 |
| 5/255 | 0.001 | 0.031 | 0.175 | 0.499 | 0.706 |
| 0.05 | 0.006 | 0.078 | 0.280 | 0.601 | 0.775 |
| 0.1 | 0.024 | 0.156 | 0.396 | 0.690 | 0.831 |
| 0.3 | 0.206 | 0.454 | 0.674 | 0.854 | 0.924 |
| 0.5 | 0.500 | 0.707 | 0.841 | 0.933 | 0.966 |

$$k=5$$에서는 8-bit 영상에서 0이 아닌 가장 어두운 값인 $$I = 1/255$$에서도 반지름이 최대 반지름의 36%다. $$k=1$$이면 0.6%다. $$I=0$$에서는 $$C_k = \varepsilon^{1/k}$$이고 $$k=5$$일 때 0.025다. 이때는 $$s=0$$이므로 HV 좌표는 0이다.

### 어두운 영역의 noise 증폭률

논문은 $$C_k$$가 black plane noise를 제거한다고 설명하지만, noise가 얼마나 줄어드는지를 식으로 제시하지 않았다. 이 부분을 유도했다.

$$s = \Delta / I$$를 식 5에 넣으면 HV 좌표는 다음과 같이 쓸 수 있다.

$$
(\hat{H}, \hat{V}) = \frac{C_k(I)}{I}\,\Phi(R,G,B), \qquad \Phi(R,G,B) = \Delta\,(\cos\theta, \sin\theta)
$$

$$\Phi$$는 RGB를 $$\lambda$$배 하면 같이 $$\lambda$$배가 되고, 세 채널에 같은 값을 더해도 변하지 않는다. $$\Delta$$와 $$h$$가 채널 간 차이로만 정의되기 때문이다. $$R \ge G \ge B$$ 구간에서 $$e = (\cos\theta, \sin\theta)$$, $$n = (-\sin\theta, \cos\theta)$$로 두면 $$\Phi$$의 편미분은 다음과 같다.

$$
\frac{\partial \Phi}{\partial R} = e - \frac{\pi}{3} u\, n, \qquad \frac{\partial \Phi}{\partial G} = \frac{\pi}{3}\, n, \qquad \frac{\partial \Phi}{\partial B} = -e - \frac{\pi}{3}(1-u)\, n
$$

세 열의 합은 0이다. Jacobian의 Frobenius norm은

$$
\lVert J_\Phi \rVert_F^2 = 2 + \left(\frac{\pi}{3}\right)^2 \left(1 + u^2 + (1-u)^2\right)
$$

이고 $$u \in [0,1]$$에서 3.64~4.19 사이의 값이다. 이 식에는 $$I$$와 $$\Delta$$가 분모에 없다. HSV에서 $$\sigma_H$$에 있던 $$1/\Delta$$는 hue에 반지름 $$s$$를 곱하는 polar 표현에서 상쇄된다. 남는 증폭은 계수 $$C_k(I)/I$$뿐이다. $$I$$가 작으면 $$\sin(\pi I/2) \approx \pi I/2$$이므로

$$
\frac{C_k(I)}{I} \approx \left(\frac{\pi}{2}\right)^{1/k} I^{\,1/k - 1}
$$

이다. 이 식에서 세 가지 경우가 나온다.

- $$k = 1$$이면 $$\pi/2 \approx 1.57$$로 $$I$$와 무관한 상수다.
- $$k < 1$$이면 $$I \to 0$$에서 0으로 수렴한다.
- $$k > 1$$이면 $$I^{-(1-1/k)}$$로 발산한다. HSV의 $$1/I$$보다 지수가 작지만 유계가 아니다.

$$C_k$$ 자체가 $$I$$에 의존하는 항까지 포함하면, R이 최대인 구간의 작은 $$I$$에서 HV 두 채널의 noise는 다음과 같다. $$\sigma_{HV}$$는 두 채널 분산의 합의 제곱근이다.

$$
\frac{\sigma_{HV}}{\sigma} \approx \frac{C_k(I)}{I} \sqrt{\left(1 + s\left(\frac{1}{k} - 1\right)\right)^2 + 1 + \left(\frac{\pi}{3}\right)^2\left(1 + u^2 + (1-u)^2\right)}
$$

픽셀 $$I \cdot (1, 0.6, 0.3)$$에 대해 위 식들로 계산한 증폭률은 다음과 같다. 이 픽셀은 $$s = 0.7$$, $$u = 3/7$$이고, 픽셀 값은 설명을 위해 임의로 정한 값이다.

| $$I$$ | HSV $$\sigma_S/\sigma$$ | HSV $$\sigma_H/\sigma$$ | HVI $$k=1$$ | HVI $$k=2$$ | HVI $$k=5$$ |
|---|---|---|---|---|---|
| 0.02 | 52.20 | 14.63 | 3.00 | 15.55 | 42.25 |
| 0.05 | 20.88 | 5.85 | 3.00 | 9.83 | 20.29 |
| 0.20 | 5.22 | 1.46 | 2.95 | 4.88 | 6.67 |

같은 픽셀에 $$\sigma = 0.0005$$의 Gaussian noise를 더한 sample 200만 개로 표준편차를 직접 구해서 비교했다. 15개 값 모두 식과의 차이가 1% 이내였다. $$I=0.02$$, $$k=5$$에서 simulation은 42.27, 식은 42.25다.

$$k=1$$이면 증폭률은 $$I$$와 무관하게 약 3배다. $$k=5$$이면 $$I=0.02$$에서 42.25배이고, HSV의 S와 H를 합한 값(54.2배)의 78%다. $$k=2$$는 29%, $$k=1$$은 5.5%다. 두 공간의 좌표 범위가 다르므로(HV는 −1~1, S와 H는 0~1) 이 비율은 대략적인 비교다. 코드의 초기값에서는 black plane noise의 대부분이 남아 있고, 줄어드는 정도는 학습된 $$k$$에 따라 정해진다. Supplementary의 Fig. 9는 $$k$$가 커질수록 HV map의 noise가 커진다고 설명하는데, 위 식의 $$I^{1/k-1}$$이 그 내용을 정량적으로 나타낸다.

Noise가 신호와 비슷한 크기여서 선형 근사가 성립하지 않는 경우에는 HV 좌표의 반지름이 $$C_k(I)$$ 이하라는 조건이 상한이 된다. $$I = 5/255$$인 회색 픽셀에 $$\sigma = I/2$$의 noise를 더하고 0 미만을 잘라낸 simulation에서 HSV의 S와 H(0~1 범위)는 표준편차가 0.24, 0.29였다. HV 좌표 반지름의 rms는 $$k=1$$에서 0.029, $$k=2$$에서 0.132, $$k=5$$에서 0.334였다.

### F의 선택과 기울기 (식 8~11)

Supplementary는 $$C_k$$를 일반화한 형태를 제시한다 (식 8).

$$
C_k(x) = \left( F(I_{max}(x)) + \varepsilon \right)^{1/k}
$$

$$F$$는 $$(0,0)$$과 $$(1,1)$$을 지나는 연속 함수다. 후보는 $$\sin(\pi I/2)$$ (식 9), $$I$$ (식 10), $$\log_2(I+1)$$ (식 11)이다. 논문은 sin을 선택한 이유로 식 10의 gradient explosion($$k<1$$ 또는 $$I \to 0$$)과 식 11의 gradient vanishing($$k \to 0$$)을 줄일 수 있다는 점을 들었다. 이 설명을 기울기 식으로 확인했다.

$$I$$에 대한 기울기는 $$\frac{dC_k}{dI} = \frac{1}{k} F^{1/k-1} F'$$이다. $$k<1$$일 때 식 10의 기울기는 $$I=1$$에서 최대 $$1/k$$다. sin은 $$F'(1)=0$$이므로 최댓값이 구간 안쪽에 있다. $$n = 1/k - 1$$로 두고 $$\sin^n x \cos x$$를 미분하면 최대 지점은 $$\sin^2 x = n/(n+1)$$이고 최댓값은 다음과 같다.

$$
\max_I \frac{dC_k}{dI} = \frac{\pi}{2}\sqrt{n+1}\left(\frac{n}{n+1}\right)^{n/2}
$$

$$n$$이 크면 $$\frac{\pi}{2} e^{-1/2}\sqrt{1/k}$$에 가까워진다. 최대 기울기가 $$1/k$$가 아니라 $$\sqrt{1/k}$$에 비례한다. 수치로는 다음과 같다.

| $$k$$ | sin (식 9) | $$I$$ (식 10) | $$\log_2$$ (식 11) |
|---|---|---|---|
| 0.1 | 3.09 | 10 | 7.21 |
| 0.25 | 2.04 | 4 | 2.89 |
| 0.5 | 1.57 | 2 | 1.44 |

$$k<1$$에서 sin이 최대 기울기를 줄인다는 설명은 식과 일치한다. $$k = 0.5$$에서는 $$\log_2$$가 조금 더 작다.

$$I \to 0$$, $$k>1$$인 경우는 다르다. 세 함수 모두 원점 근처에서 $$I$$에 비례하므로 기울기가 $$I^{1/k-1}$$로 발산한다. sin의 계수는 식 10보다 $$(\pi/2)^{1/k}$$배 크다. $$k=5$$, $$I=0.001$$에서 기울기는 sin이 55.0, 식 10이 50.2, 식 11이 54.0이다. 이 영역의 발산은 함수 선택이 아니라 $$\varepsilon$$이 막는다. sin에서 $$I=0$$의 기울기는 $$\frac{1}{k}\varepsilon^{1/k-1}\frac{\pi}{2}$$이고 $$k=5$$일 때 $$7.9 \times 10^5$$다. $$k \to 0$$에서 $$I<1$$인 모든 점의 $$C_k$$가 0으로 수렴하는 것은 세 함수의 공통 성질이다.

Supplementary에는 hue를 구간별 선형 함수 $$P_\gamma$$로 다시 mapping하는 식 12와 saturation에 hue의 함수 $$T(\cdot)$$를 곱하는 식 13도 있다. 카메라와 장면에 따른 차이를 보정하기 위한 확장이고, LOLv1으로 학습해 LOLv2-Synthetic에서 평가하는 실험(Table 5, 6)에만 사용되었다. 본문의 모델은 $$\gamma_G = 2$$, $$\gamma_B = 4$$, $$T = 1$$인 경우다.

## Perceptual-inverse HVI Transformation (식 6)

네트워크가 출력한 HVI map을 sRGB로 변환하는 과정이다. 먼저 $$\hat{h} = \hat{H}/(C_k + \varepsilon)$$, $$\hat{v} = \hat{V}/(C_k + \varepsilon)$$으로 $$C_k$$를 나누고, HSV를 다음과 같이 구한다.

$$
H = \arctan\left(\frac{\hat{v}}{\hat{h}}\right) \bmod 1, \qquad S = \alpha_S \sqrt{\hat{h}^2 + \hat{v}^2}, \qquad V = \alpha_I\, \hat{I}
$$

$$\alpha_S$$와 $$\alpha_I$$는 saturation과 밝기를 조정하는 선형 계수다. 이후 HSV를 sRGB로 변환한다.

식 6과 코드를 대조한 결과는 다음과 같다.

1. 식 6의 $$H$$에는 $$2\pi$$로 나누는 항이 없고, arctan은 사분면을 구분하지 못한다. 코드는 `atan2`의 결과를 $$2\pi$$로 나눈 뒤 1로 나눈 나머지를 취한다.
2. 코드는 $$S = \sqrt{\hat{h}^2 + \hat{v}^2 + \varepsilon}$$으로 계산하므로 $$S \ge 10^{-4}$$이다. 같은 수식을 numpy로 구현해 왕복 변환의 오차를 계산했다. 회색 픽셀은 채널 간 상대 차이가 최대 $$10^{-4}$$ 생기고, 무작위 색 50만 개에서 오차의 최댓값은 $$6.4 \times 10^{-6}$$이다. 8-bit 양자화 간격 0.0039보다 작다.
3. Supplementary는 출력의 범위를 $$h^2 + v^2 \le \sin^{2/k}(\pi i/2)$$로 제한한다고 적었다. 반지름을 제한하는 조건이다. 코드는 $$\hat{h}$$와 $$\hat{v}$$를 각각 $$[-1, 1]$$로 clamp한 뒤 $$S$$를 $$[0, 1]$$로 clamp한다. 성분별 clamp는 방향을 바꾼다. $$(\hat{h}, \hat{v}) = (3, 0.5)$$의 각도는 9.5°인데 clamp 후 $$(1, 0.5)$$의 각도는 26.6°다. 네트워크 출력이 범위를 벗어난 픽셀에서는 hue가 달라진다.
4. 코드의 PHVIT는 $$k$$를 tensor가 아닌 실수 값으로 받아 사용한다. PHVIT를 통해서는 $$k$$로 gradient가 전달되지 않는다.
5. $$\alpha_S$$는 `gated`가 켜졌을 때 $$S$$에 1.3을 곱하는 방식으로, $$\alpha_I$$는 `gated2`가 켜졌을 때 변환된 RGB에 곱하는 방식으로 구현되어 있다. 학습 중에는 둘 다 꺼져 있다.

## CIDNet의 구조 (식 14, 15)

### 전체 구조

입력 영상을 HVI로 변환하고, 두 branch로 구성된 UNet이 HVI map의 잔차를 예측하고, 입력 HVI에 더한 결과를 PHVIT로 sRGB로 변환한다. 코드 기준의 구성은 다음과 같다.

- I-branch의 입력은 intensity 1채널이다. HV-branch의 입력은 HV map에 intensity를 붙인 3채널이다. 논문은 저조도 영상의 intensity에도 noise가 있기 때문이라고 설명했다.
- 채널 수는 해상도 1, 1/2, 1/4, 1/8에서 36, 36, 72, 144다.
- Downsample은 3×3 conv, bilinear 0.5배, PReLU 순서다. Upsample은 3×3 conv, bilinear 2배, skip feature와 concat, 1×1 conv, PReLU 순서다. Normalization은 기본 설정에서 사용하지 않는다.
- Lighten Cross-Attention(LCA)은 encoder에 3개(1/2, 1/4, 1/8 해상도), decoder에 3개(1/8, 1/4, 1/2 해상도)가 있고, 각 위치마다 I-branch용과 HV-branch용 모듈이 따로 있다.
- 마지막 3×3 conv가 HV 2채널과 I 1채널을 출력하고 입력 HVI에 더한다.

### Lighten Cross-Attention

LCA는 Cross Attention Block(CAB)과 그 뒤의 Intensity Enhance Layer(IEL) 또는 Color Denoise Layer(CDL)로 구성된다. CAB는 식 14로 정의된다.

$$
\hat{Y}_I = W\left(V \otimes \mathrm{Softmax}\left(Q \otimes K / \alpha_H\right) + Y_I\right)
$$

Query는 자기 branch의 feature에서, key와 value는 상대 branch의 feature에서 만든다. 논문의 식 설명에는 $$K$$와 $$V$$도 $$Y_I$$에서 만든다고 적혀 있지만, 같은 절의 설명과 코드에서는 상대 branch에서 만든다.

코드의 CAB는 다음과 같이 동작한다. $$Q$$는 1×1 conv와 3×3 depthwise conv로 만들고, $$K$$와 $$V$$는 채널을 2배로 늘리는 1×1 conv와 3×3 depthwise conv를 거친 뒤 반으로 나눈다. Head 수는 2, 4, 8이고 head당 채널은 세 해상도 모두 18이다. $$Q$$와 $$K$$를 (head, 18, $$HW$$) 모양으로 펼치고 $$HW$$ 방향으로 L2 normalize한 뒤 $$QK^\top$$에 head별 학습 parameter를 곱해 softmax를 적용한다. Attention map의 크기는 18×18이다. 공간 위치 사이가 아니라 채널 사이의 attention이고, Restormer의 attention과 같은 형태다. 식 14의 $$\alpha_H$$는 나누는 값으로 적혀 있지만 코드에서는 곱하는 값이다. 연산량은 $$HW$$에 선형이다.

IEL은 식 15로 정의된다.

$$
\tilde{Y}_I = W_s\left( \left(\tanh(W_s Y_I) + Y_I\right) \odot \left(\tanh(W_s Y_R) + Y_R\right) \right)
$$

코드에서는 1×1 conv로 채널을 $$2 \times \lfloor 2.66 d \rfloor$$로 늘리고 3×3 depthwise conv를 적용한 뒤 둘로 나눈다. 각각에 depthwise conv와 tanh를 적용한 값을 자기 자신에 더하고, 두 결과를 곱한 뒤 1×1 conv로 $$d$$채널로 줄인다. CDL은 IEL과 같은 class를 사용한다.

식 16~20은 이 구조에 대한 해석이다. CDL은 feature를 saturation과 wavelength의 곱으로 보고(식 16, 17), IEL은 Retinex의 illumination과 reflectance의 곱으로 본다(식 19, 20). 각 인자에 tanh로 구한 보정량(식 18)을 더한 뒤 곱한다는 설명이다. 두 모듈의 연산은 같고, 서로 다른 물리량을 학습한다는 것은 구조가 아닌 입력에서 오는 차이다.

코드의 LCA 한 개는 $$x \leftarrow x + \mathrm{CAB}(\mathrm{LN}(x), \mathrm{LN}(y))$$를 계산한 뒤, I-branch는 $$x \leftarrow x + \mathrm{IEL}(\mathrm{LN}(x))$$, HV-branch는 $$x \leftarrow \mathrm{CDL}(\mathrm{LN}(x))$$를 계산한다. HV-branch의 CDL에는 residual 연결이 없다. 세 곳의 LayerNorm은 하나의 모듈을 공유한다.

### 파라미터 수와 연산량

코드의 모듈 정의에서 파라미터 수를 계산했다.

| 구성 요소 | 파라미터 수 |
|---|---|
| 입력과 출력의 3×3 conv 4개 | 2,268 |
| Downsample 6개 | 256,614 |
| Upsample 6개 | 287,718 |
| LCA 12개 | 1,428,968 |
| `density_k` | 1 |
| 합계 | 1,975,569 |

LCA 한 개는 36채널에서 19,910개, 72채널에서 70,960개, 144채널에서 266,372개다. LCA가 전체의 72.3%를 차지한다.

합계 1,975,569를 $$2^{20}$$으로 나누면 1.884다. 논문의 1.88M과 일치한다. 저장소의 `net_test.py`는 파라미터 수를 $$2^{20}$$으로, thop이 계산한 연산량을 $$2^{30}$$으로 나눠 출력한다. $$10^6$$ 단위로는 1.98M이다.

256×256 입력에서 conv의 MACs를 직접 계산하면 $$8.03 \times 10^9$$이고 $$2^{30}$$으로 나누면 7.48이다. 논문의 7.57의 98.8%다. 구성은 LCA의 conv가 44%, downsample이 38%, upsample이 16%, 입력과 출력의 conv가 2%다. Attention의 행렬곱은 $$0.15 \times 10^9$$으로 작다.

### Forward 경로에서 확인한 점

`net/CIDNet.py`의 forward를 한 줄씩 따라가면 두 가지를 확인할 수 있다.

첫째, encoder의 두 번째 LCA(1/4 해상도)의 출력은 skip connection으로만 저장된다. 다음 downsample은 LCA의 출력이 아니라 LCA의 입력을 받는다. 첫 번째 LCA는 출력이 다음 downsample로 전달된다.

둘째, decoder의 `I_LCA5`의 출력은 변수에 저장된 뒤 다음 줄에서 다른 값으로 덮어쓰인다. Upsample 모듈은 `I_LCA5`의 입력을 받는다. 따라서 `I_LCA5`는 네트워크 출력에 영향을 주지 않는다. 이 모듈의 파라미터는 70,960개로 전체의 3.59%이고, conv 연산량은 $$0.29 \times 10^9$$ MACs로 3.6%다. 같은 위치의 `HV_LCA5`는 출력이 사용된다.

논문은 encoder와 decoder에 LCA가 각각 3개라고 설명한다. 코드에서 I-branch의 출력에 기여하는 LCA는 5개다. 의도된 구조인지는 논문과 README에 설명이 없다. 공개 가중치가 이 코드로 학습되었다면 보고된 수치는 이 구조의 결과다.

## Loss Function (식 7, 22, 23)

Loss는 HVI 공간과 sRGB 공간에서 같은 함수 $$l$$을 계산해 더한다 (식 7, 23).

$$
L = \lambda \cdot l(\hat{I}_{HVI}, I_{HVI}) + l(\hat{I}, I)
$$

$$l$$은 L1 loss, SSIM loss, edge loss, perceptual loss의 가중합이다 (식 22). 논문에는 가중치 값이 없다. 코드의 기본값은 L1 1.0, SSIM 0.5, edge 50, perceptual 0.01이고 $$\lambda = 1$$이다. Perceptual loss는 VGG19의 네 개 layer feature의 MSE다.

코드에서 $$\hat{I}_{HVI}$$는 네트워크가 출력한 HVI map이 아니다. PHVIT로 변환한 RGB 출력을 다시 HVIT에 넣은 결과다. GT의 HVI도 그 시점의 $$k$$로 계산한다.

### k에 대한 gradient

$$k$$가 학습되는 방향을 loss에서 확인했다. $$p = 1/k$$로 두고(코드의 `density_k`) $$c_0 = \sin(\pi I/2) + \varepsilon$$이라 하면 $$C_k = c_0^{\,p}$$이고

$$
\frac{\partial C_k}{\partial p} = c_0^{\,p} \ln c_0
$$

이다. $$I < 1$$이면 $$c_0 < 1$$이므로 음수다. 출력과 GT의 intensity가 같은 픽셀에서 HV 채널의 L1 항은 $$c_0^{\,p} \lvert a_o - a_g \rvert$$이고, $$a$$는 $$s\cos\theta$$ 또는 $$s\sin\theta$$다. $$p$$에 대한 미분은

$$
\frac{\partial}{\partial p}\, c_0^{\,p} \lvert a_o - a_g \rvert = c_0^{\,p} \ln c_0 \,\lvert a_o - a_g \rvert \le 0
$$

이다. 색 오차 $$\lvert a_o - a_g \rvert$$가 그대로여도 $$p$$를 키우면, 즉 논문의 $$k$$를 줄이면 loss가 줄어든다. $$p \to \infty$$에서는 $$I<1$$인 모든 픽셀의 HV 좌표가 0이 되어 HV 항 전체가 0이 된다.

Intensity가 다른 일반적인 경우는 수치로 확인했다. 무작위 RGB 20만 개와 여기에 표준편차 0.05의 noise를 더한 값을 각각 출력과 GT로 두고 HV 채널의 L1을 계산했다. $$\partial L / \partial p$$는 $$p = 0.2, 1, 5, 20$$에서 −0.0122, −0.0060, −0.0009, −0.00008로 모두 음수였다. Intensity가 같은 경우의 닫힌 식도 수치 미분과 일치했다.

이 미분은 RGB 출력을 고정했을 때의 값이다. 실제 학습에서는 입력 변환의 $$k$$를 통해 네트워크 출력이 달라지므로 다른 gradient가 더해진다. $$k$$가 어디로 수렴하는지는 이 식만으로 정할 수 없다. 확인할 수 있는 것은 HVI loss에 $$k$$를 줄이는 방향의 항이 항상 포함되어 있고, 그 방향은 색 좌표의 크기를 줄여서 loss를 낮추는 방향이라는 점이다.

학습 코드에서 두 가지를 더 확인했다. `train.py`는 `clip_grad_norm_`을 `zero_grad`와 `backward`보다 먼저 호출한다. 이 순서에서는 clipping이 이전 iteration의 gradient에 적용된 뒤 0으로 초기화되므로 parameter update에 영향을 주지 않는다. 그리고 seed는 실행할 때마다 무작위로 정한다.

## 실험 결과

LOL dataset의 결과다 (Table 1 발췌). 각 칸은 PSNR / SSIM / LPIPS다. FLOPs는 256×256 입력 기준이고, LOLv1은 모든 방법에 GT Mean을 적용한 값이다.

| 방법 | Params (M) | FLOPs (G) | LOLv1 | LOLv2-Real | LOLv2-Synthetic |
|---|---|---|---|---|---|
| SNR-Aware | 4.01 | 26.35 | 26.716 / 0.851 / 0.152 | 21.480 / 0.849 / 0.163 | 24.140 / 0.928 / 0.056 |
| LLFormer | 24.55 | 22.52 | 25.758 / 0.823 / 0.167 | 20.056 / 0.792 / 0.211 | 24.038 / 0.909 / 0.066 |
| RetinexFormer | 1.53 | 15.85 | 27.140 / 0.850 / 0.129 | 22.794 / 0.840 / 0.171 | 25.670 / 0.930 / 0.059 |
| GSAD | 17.36 | 442.02 | 27.605 / 0.876 / 0.092 | 20.153 / 0.846 / 0.113 | 24.472 / 0.929 / 0.051 |
| CIDNet | 1.88 | 7.57 | 28.201 / 0.889 / 0.079 | 24.111 / 0.871 / 0.108 | 25.705 / 0.942 / 0.045 |

RetinexFormer와의 PSNR 차이는 LOLv1에서 1.061 dB, LOLv2-Real에서 1.317 dB, LOLv2-Synthetic에서 0.035 dB다. FLOPs는 RetinexFormer의 48%다.

Table 2는 SICE, Sony-Total-Dark, unpaired dataset 5종의 결과다. Sony-Total-Dark에서 CIDNet은 22.904 dB / 0.676이고 두 번째인 LLFlow는 16.226 dB / 0.367로 6.678 dB 차이다. SICE는 13.435 dB / 0.642로 LLFlow(12.737 dB)보다 0.698 dB 높다. Unpaired dataset에서는 NIQE가 3.523으로 가장 낮고, BRISQUE는 23.521로 RetinexNet(23.286)보다 높다.

Table 3은 HVIT와 PHVIT를 다른 LLIE 모델의 입력과 출력에 적용한 결과다 (LOLv2-Real). 괄호는 sRGB에서 학습한 원래 모델과의 차이다.

| 방법 | PSNR | SSIM | LPIPS | GPU time (s) |
|---|---|---|---|---|
| FourLLIE | 22.730 (+0.381) | 0.856 (+0.009) | 0.125 (+0.011) | 0.075 |
| LEDNet | 23.394 (+3.456) | 0.837 (+0.010) | 0.115 (−0.005) | 0.054 |
| SNR-Aware | 22.251 (+0.771) | 0.840 (−0.009) | 0.117 (−0.054) | 0.070 |
| LLFormer | 22.671 (+2.615) | 0.852 (+0.060) | 0.117 (−0.094) | 0.139 |
| GSAD | 23.715 (+3.562) | 0.876 (+0.030) | 0.103 (−0.010) | 0.315 |
| DiffLight | 23.969 (+1.364) | 0.859 (+0.003) | 0.109 (−0.012) | 0.578 |
| CIDNet | 24.111 | 0.871 | 0.108 | 0.053 |

6개 모델 모두 PSNR이 올랐다. 상승 폭은 0.381~3.562 dB다. HVI를 적용한 GSAD는 SSIM과 LPIPS에서 CIDNet보다 좋다.

Supplementary에는 추가 비교가 있다. GLARE는 LOLv1에서 27.451 dB / 0.883 / 0.081이고 LOLv2-Real의 LPIPS는 0.105로 CIDNet(0.108)보다 낮다 (Table 9). LOL-Blur에서는 CIDNet이 26.572 dB, LEDNet이 25.271 dB다 (Table 10). SIDD denoising에서는 CIDNet이 39.88 dB, MIRNet이 39.72 dB다 (Table 11).

## Ablation Study

Ablation은 LOLv2-Real에서 수행했다 (Table 4).

| 구분 | 설정 | PSNR | SSIM | LPIPS |
|---|---|---|---|---|
| Color space | sRGB | 20.062 | 0.825 | 0.137 |
| Color space | HSV | 21.349 | 0.801 | 0.167 |
| Color space | HVI (polarization만) | 21.558 | 0.821 | 0.149 |
| Color space | HVI ($$C_k$$만) | 21.536 | 0.825 | 0.179 |
| Structure | UNet baseline | 19.306 | 0.778 | 0.222 |
| Structure | SelfAttn | 22.313 | 0.835 | 0.126 |
| Structure | Dual + SelfAttn | 23.159 | 0.856 | 0.116 |
| Loss | HVI만 | 23.221 | 0.854 | 0.132 |
| Loss | sRGB만 | 23.319 | 0.857 | 0.123 |
| Full model | | 24.111 | 0.871 | 0.108 |

논문은 color space 네 행을 full model의 24.111 dB와 비교해서 설명한다. Fig. 5의 설명에 따르면 color space 비교는 dual-branch가 아닌 self-attention UNet으로 수행했다. 그렇다면 같은 구조에 HVI 전체를 적용한 값은 Structure의 SelfAttn 행(22.313 dB)이다. 이는 표의 구성에서 추정한 것이다. 이 기준으로 다시 계산하면 다음과 같다.

- sRGB에서 HVI로 바꾼 효과는 2.251 dB다. HSV 대비로는 0.964 dB다.
- HSV에 polarization만 적용하면 0.209 dB, $$C_k$$만 적용하면 0.187 dB 오른다. 둘을 함께 적용하면 0.964 dB 오른다.
- Dual-branch로 바꾸면 0.846 dB, cross-attention을 추가하면 0.952 dB 오른다.

세 값의 합 2.251 + 0.846 + 0.952 = 4.049 dB가 sRGB 행과 full model의 차이와 같다. Full model과 HSV 행의 차이 2.762 dB 중 color space의 기여는 0.964 dB이고 나머지 1.798 dB는 네트워크 구조의 기여다. SSIM은 sRGB가 0.825로 polarization만 적용한 경우(0.821)나 $$C_k$$만 적용한 경우(0.825)와 같거나 높다. $$C_k$$만 적용한 경우의 LPIPS 0.179는 color space 네 행 중 가장 나쁘다.

Loss는 HVI만 쓰면 23.221 dB, sRGB만 쓰면 23.319 dB이고 둘을 함께 쓰면 0.79~0.89 dB 높다.

LCA 내부의 ablation(Table 7)에서 CAB를 제거하면 19.938 dB로 4.173 dB 낮아진다. IEL이나 CDL 중 하나를 제거한 두 구성은 22.647 dB와 22.324 dB다. HV-branch의 입력에서 intensity를 빼고 HV map만 넣으면 23.734 dB로 0.377 dB 낮아진다 (Table 12).

## 한계와 의문점

### 학습된 k 값

논문의 주장은 $$C_k$$가 어두운 영역의 색 좌표를 모아서 black plane noise를 제거한다는 것이다. 앞의 유도에 따르면 효과의 크기는 $$k$$로 정해지고 $$k > 1$$이면 $$I^{1/k-1}$$의 증폭이 남는다. 코드의 초기값 $$k=5$$에서 $$I = 1/255$$의 증폭률 $$C_k/I$$는 92이고 HSV의 $$1/I = 255$$의 36%다.

학습이 끝난 뒤의 $$k$$ 값은 논문, supplementary, README 어디에도 없다. Supplementary의 Fig. 7~9는 $$k$$를 0.5에서 50까지 바꾼 시각화다. Supplementary는 $$C_k = I_{max}$$로도 collapse 조건이 만족되는데 $$k$$가 왜 필요한지를 스스로 묻고, $$k$$가 dataset별 noise와 detail의 균형을 학습한다고 답했다. $$k$$를 1로 고정한 경우나 식 10을 사용한 경우와의 수치 비교는 제시되지 않았다.

### Table 1의 행과 공개 가중치

저장소 README에는 가중치별 수치가 있다. Table 1의 CIDNet 행과 대조했다.

| Dataset | Table 1 | README의 가중치 | PSNR | SSIM | LPIPS |
|---|---|---|---|---|---|
| LOLv1 (GT Mean) | 28.201 / 0.889 / 0.079 | perceptual loss 없음 | 28.1405 | 0.8887 | 0.0988 |
| LOLv1 (GT Mean) | | perceptual loss 사용 | 27.7146 | 0.8760 | 0.0791 |
| LOLv2-Real | 24.111 / 0.871 / 0.108 | best Normal | 24.1106 | 0.8675 | 0.1162 |
| LOLv2-Real | | best SSIM | 23.8975 | 0.8705 | 0.1185 |
| LOLv2-Synthetic | 25.705 / 0.942 / 0.045 | perceptual loss 없음 | 25.7048 | 0.9419 | 0.0471 |
| LOLv2-Synthetic | | perceptual loss 사용 | 25.1294 | 0.9388 | 0.0450 |

LOLv2-Synthetic에서 Table 1의 PSNR과 SSIM은 perceptual loss 없이 학습한 가중치의 값과 일치하고, LPIPS는 perceptual loss로 학습한 가중치의 값과 일치한다. LOLv1도 SSIM과 LPIPS가 서로 다른 가중치의 값과 일치한다. LOLv2-Real에서는 PSNR이 best Normal의 값과, SSIM이 best SSIM의 값과 일치한다. 논문 Table 12는 같은 모델을 24.111 / 0.868 / 0.108로 적었는데 이 SSIM은 best Normal의 0.8675와 맞는다.

README의 표가 논문의 실험과 같은 가중치인지는 README만으로 확정할 수 없다. 다만 위 대조에 따르면 Table 1의 한 행은 한 가중치의 결과가 아니라 지표별로 다른 가중치의 값을 모은 것으로 보인다. 논문에는 이에 대한 설명이 없다. 비교 대상 모델의 행이 같은 방식으로 작성되었는지도 알 수 없다.

### GT Mean과 테스트 시 보정 계수

GT Mean은 출력 영상의 gray 평균이 GT의 평균과 같아지도록 scalar를 곱한 뒤 metric을 계산하는 방법이다. 논문은 test set이 15장인 LOLv1에서 모든 방법에 적용했다고 밝혔다. arXiv v2의 식 21은 $$q$$를 출력의 평균을 GT의 평균으로 나눈 값으로 정의하고 $$I_q = q I_{output}$$으로 적었다. 이 정의대로면 밝기 차이가 더 커진다. 코드는 GT의 평균을 출력의 평균으로 나눈 값을 곱한다.

README에는 GT Mean 적용 전후의 값이 모두 있다. LOLv1에서 perceptual loss 없는 가중치는 23.5000 dB에서 28.1405 dB로, perceptual loss를 쓴 가중치는 23.8091 dB에서 27.7146 dB로 바뀐다. LOLv2의 가중치까지 포함하면 차이는 3.86~4.64 dB다. PSNR 차이 $$d$$ dB는 MSE 비율 $$10^{-d/10}$$에 해당하므로, scalar 하나를 곱하는 것으로 MSE의 59~66%가 없어진다. 이 값은 평균 PSNR의 차이에서 환산한 것이고 영상별로 계산한 값은 아니다.

전역 밝기 오차가 PSNR을 얼마나 제한하는지는 간단히 계산할 수 있다. 출력이 GT $$y$$의 $$g$$배이고 다른 오차가 없으면

$$
\mathrm{PSNR} = -20 \log_{10}\left( \lvert 1 - g \rvert \cdot r \right), \qquad r = \sqrt{\mathbb{E}[y^2]}
$$

이다. $$r = 0.5$$일 때 밝기를 10% 틀리면 26.0 dB, 20% 틀리면 20.0 dB가 상한이다. LLIE에서 밝기를 얼마로 올릴지 정하는 것은 과제의 일부이고, CIDNet에서는 I-branch가 담당한다. GT Mean은 이 오차를 평가에서 제외한다. LOLv1에서 I-branch까지 포함한 정확도는 GT Mean을 적용하지 않은 23.5~23.8 dB로 보는 것이 맞다.

평가 코드에는 식 6의 $$\alpha_S$$, $$\alpha_I$$에 해당하는 보정이 있다. `eval.py`는 LOLv1을 평가할 때 saturation에 1.3을 곱한다. LOLv2-Real을 평가할 때는 출력 RGB에 가중치에 따라 0.84, 0.8, 0.82를 곱한다. 학습 중의 validation도 LOLv2-Real에서 0.8을 사용한다. 논문은 $$\alpha_S$$와 $$\alpha_I$$를 조정 가능한 계수로 소개했지만 평가에 사용한 값은 적지 않았다. 학습 코드의 validation 경로는 test set을 가리키므로, checkpoint 선택과 이 계수는 test set의 결과를 기준으로 정해진 것으로 보인다.

### Unpaired 평가에 사용된 가중치

Table 2의 unpaired 결과는 BRISQUE 23.521, NIQE 3.523이다. README에는 dataset별 NIQE와 BRISQUE가 가중치 두 종류에 대해 적혀 있다. 영상 수(DICM 69, LIME 10, MEF 17, NPE 8, VV 24)로 가중 평균하면 일반 가중치는 BRISQUE 21.598, NIQE 3.674이고, random gamma로 학습한 가중치는 BRISQUE 23.521, NIQE 3.520이다. Table 2의 값은 뒤쪽과 일치한다. Table 14의 평균 3.134도 같은 가중 평균으로 재현된다.

Random gamma는 학습 입력에 0.6~1.2 범위의 무작위 지수를 적용하는 augmentation이다. Supplementary 10.8절은 Table 2의 다른 방법들이 이 기법을 쓰지 않았기 때문에 직접 비교를 피한다고 적었다. 위 계산에 따르면 Table 2의 CIDNet 값 자체가 random gamma를 사용한 가중치의 값과 같다. README 수치와의 대조에서 나온 추정이다.

### 파라미터와 FLOPs의 단위

CIDNet의 1.88M과 7.57G는 $$2^{20}$$, $$2^{30}$$ 단위다. RetinexFormer의 원 논문은 1.61M, 15.57G로 보고했다. Table 1의 RetinexFormer는 1.53M, 15.85G다. 1.53은 $$1.61 \times 10^6$$을 $$2^{20}$$으로 나눈 값(1.535)과 맞는다. 15.85는 원 논문의 15.57과 다르고 $$2^{30}$$으로 환산한 값(14.50)과도 다르다. 비교 대상의 FLOPs가 어떤 기준으로 측정되었는지는 논문에 없다.

### 표와 본문의 수치 불일치

- Full model의 LOLv2-Real SSIM이 Table 1, 3, 4, 7에서는 0.871이고 Table 12에서는 0.868이다.
- 본문은 SIDD에서 MIRNet보다 0.12 dB 높다고 적었다. Table 11의 값은 39.88과 39.72로 차이는 0.16 dB다.
- 본문은 HVI를 적용하면 여러 모델에서 PSNR, SSIM, LPIPS가 개선된다고 적었다. Table 3에서 SNR-Aware의 SSIM은 0.009 낮아졌고 FourLLIE의 LPIPS는 0.011 높아졌다.
- Table 3의 SNR-Aware LPIPS 변화량은 −0.054다. Table 1의 SNR-Aware LPIPS 0.163에서 계산하면 −0.046이다.

### 반복 실험과 재현 조건

모든 결과는 단일 수치이고 반복 실험은 보고되지 않았다. LOLv1의 test set은 15장이다. README는 일부 학습 설정을 더 이상 제공할 수 없다고 적었고, LOLv2-Real의 24.1106 dB 가중치는 표에 분실로 표시되어 있다. 논문의 학습 설정은 LOLv1에서 400×400 crop, 1,500 epoch, batch size 8이고 코드의 기본값은 256 crop, 1,000 epoch이다.

Supplementary의 Table 13은 저조도 영상의 V를 GT의 V로 바꾼 뒤 color space별 PSNR을 비교한다. HSV 14.346 dB, polarization 20.632 dB, $$C_k$$ 25.046 dB, HVI 27.115 dB다. 각 color space의 좌표에서 오차를 계산한 것으로 보이는데, $$C_k$$는 어두운 영역의 좌표 크기를 줄이므로 같은 색 오차도 작은 값으로 측정된다. 이 표의 차이에는 noise가 분리된 효과와 좌표 scale이 달라진 효과가 함께 들어 있다.

## 실무 적용 시 고려사항

코드는 MIT 라이선스다. 가중치는 dataset별로 공개되어 있고 Hugging Face에서도 받을 수 있다. 추론 스크립트 `eval_hf.py`는 `alpha_s`, `alpha_i`, `gamma`를 인자로 받는다. GT가 없는 영상에서는 이 세 값을 사용자가 정해야 한다. README는 일반화 성능이 가장 좋은 가중치를 Hugging Face demo에 올려 두었다고 적고 이 가중치를 권장한다.

파라미터는 1.98M이고 attention이 채널 방향이어서 연산량이 픽셀 수에 비례한다. 256×256에서 conv 기준 $$8.03 \times 10^9$$ MACs이므로 1920×1080에서는 31.6배인 약 $$254 \times 10^9$$ MACs다. 입력의 가로와 세로는 8의 배수여야 하고, 아니면 padding한 뒤 출력을 잘라낸다.

HVIT와 PHVIT에는 boolean mask를 이용한 대입, `atan2`, `floor`가 포함되어 있다. ONNX나 TensorRT로 변환할 때는 UNet 부분만 변환하고 두 변환은 전처리와 후처리로 따로 구현하는 방법을 고려할 수 있다. 이때 학습된 `density_k` 값을 가중치에서 읽어 두 변환에 같은 값으로 넣어야 한다.

8-bit 입력의 어두운 영역에서는 saturation이 가질 수 있는 값의 수가 적다. $$I = 3/255$$인 픽셀의 $$s$$는 0, 1/3, 2/3, 1 네 가지다. HV 좌표에서 이 간격은 $$C_k(I)/3$$이고 $$k=5$$에서 0.150, $$k=1$$에서 0.006이다. 어두운 영역의 양자화 noise가 HV map에서 얼마나 커지는지도 $$k$$에 따라 달라지므로, 가중치를 사용할 때 `density_k` 값을 먼저 확인하는 것이 좋다.

HVI 변환은 네트워크와 독립적으로 사용할 수 있다. Table 3에서 6개 모델에 적용했을 때 PSNR이 모두 올랐다. 기존 sRGB 모델의 입력과 출력에 변환을 추가하고 다시 학습하는 방식이다.

## 결론

HVI는 HSV의 hue를 각도로 바꾸고 intensity에 따른 반지름 함수 $$C_k$$를 곱한 color space다. Polarization은 빨간색의 불연속과 낮은 saturation에서의 hue 불안정을 없애고, $$C_k$$는 $$1/I$$에 비례하는 증폭을 $$I^{1/k-1}$$로 낮춘다. 6개의 다른 모델에 적용했을 때 PSNR이 모두 오른 Table 3이 color space의 효과를 보여 주는 결과다. CIDNet은 1.98M의 파라미터로 비교 대상보다 작은 연산량에서 높은 수치를 보고했다.

그대로 받아들이기 어려운 부분도 있다. $$C_k$$의 효과는 $$k$$에 따라 달라지는데 학습된 $$k$$가 공개되지 않았고, 코드의 초기값에서는 어두운 영역의 증폭률이 HSV의 78% 수준이다. Table 1의 CIDNet 행은 README와 대조하면 지표별로 다른 가중치의 값이다. LOLv1의 28.201 dB는 GT Mean을 적용한 값이고 적용하지 않으면 23.5~23.8 dB다. 평가에는 dataset과 가중치에 따라 다른 saturation, 밝기 계수가 사용된다.
