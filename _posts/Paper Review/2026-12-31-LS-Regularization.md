---
layout: post
title: "[논문리뷰] Beyond Pixel-wise Supervision: Local Structure Regularization for Semantic Segmentation (LS)"
date: 2026-12-31 12:28:00 +0900
categories:
  - 논문리뷰
tags:
  - Segmentation
  - Semantic Segmentation
  - Boundary Loss
  - Structure Tensor
  - NeurIPS 2026
excerpt: "LS 논문 리뷰. 경계의 세기와 방향을 structure tensor로 표현해 semantic segmentation의 학습에 추가하는 NeurIPS 2026 논문으로, 수식 유도와 공개 코드의 padding이 loss에 주는 영향을 함께 정리했다."
math: true
---

> NeurIPS 2026. [[논문 링크](https://arxiv.org/abs/2612.04084)] [[Github](https://github.com/zhu-xlab/Local-Structure-Regularization)]  
> 저자: Wei Huang, Chenying Liu, Yilei Shi, Zhitong Xiong, Xiao Xiang Zhu (Technical University of Munich, Munich Center for Machine Learning)  
> 출판일: 2026년 12월 2일 (arXiv v1)  
> 리뷰 기준: arXiv v1, 공개 코드 2026년 10월 1일 커밋

## 소개

Semantic segmentation의 cross-entropy(CE)는 픽셀마다 따로 계산된다. 경계에서 확률이 얼마나 급하게 변하는지, 이웃한 픽셀의 경계가 같은 방향으로 이어지는지는 loss에 들어 있지 않다. DINOv2처럼 대규모로 사전학습한 backbone은 영역의 class를 대부분 맞히므로, 논문은 앞으로의 성능이 경계의 품질에 더 의존한다고 본다.

제안 방법인 Local Structure(LS) regularization은 확률 지도의 gradient로 structure tensor를 만들고, 경계의 세기(LSM)와 방향(LSO)을 정답과 비교하는 항을 CE에 더한다. 학습에서만 사용하므로 추론 비용은 그대로다. DINOv2-B와 UPerNet으로 학습한 ADE20K 결과는 mIoU가 54.50에서 55.44로, 경계 근처만 평가하는 B-mIoU가 43.19에서 45.06으로 높아졌다.

이 글에서는 식 1~21을 유도하고 공개된 loss 코드와 비교했다. 논문의 모델은 학습하지 않았다. 대신 COCO의 정답 지도를 변형해 loss의 값을 계산했고, 작은 U-Net을 여러 번 학습해 구현에 따른 차이를 비교했다. 공개 코드의 값은 같은 계산을 직접 작성해 구했다. 확인한 내용은 다음과 같다.

1. LSM과 LSO는 복소수 하나의 크기와 편각이다. 확률 gradient에 대한 두 값의 미분은 항상 직교하며, 경계가 약할수록 LSM의 미분은 작아지고 LSO의 미분은 커진다. 어느 class 사이의 경계인지는 이 값에 남지 않는다.
2. 논문의 정규화(식 9)는 절대적인 세기를 없앤다. 모든 경계가 같은 비율로 흐려져도 loss가 변하지 않는다. COCO 정답 지도에서 모든 class의 확률이 같은 예측의 LSM은 0.21로, 경계를 1픽셀 옮긴 예측의 0.46보다 작다.
3. 공개 코드의 loss는 이와 다르게 동작한다. Sobel 연산의 zero padding이 이미지 가장자리에 큰 응답을 만들고, 이 값이 정규화의 기준이 된다. 같은 예측의 LSM이 0.78로 커진다. 논문에는 이 내용이 없다.
4. 두 class를 예측하는 작은 U-Net을 seed 다섯 개로 학습하면 식 9만 사용한 구현은 λ가 커질수록 경계가 흐려진다. 공개 코드와 분모의 하한을 명시한 구현은 결과가 비슷하고, Sobel 응답을 직접 비교한 loss도 이 두 구현과 같은 수준이다.
5. LS의 gradient는 정답 경계에서 약 3픽셀 안에 있는 예측 경계에만 작용한다. 더 멀리 벗어난 경계는 CE가 교정한다.
6. 경계 영역의 폭을 바꾼 실험에서 5와 7은 사실상 같은 loss다. 두 결과의 차이인 mIoU 0.23은 학습의 변동을 나타낸다.
7. 본문의 비교 표에는 Dice와 Lovász loss가 없다. 부록의 결과에서 Lovász loss는 LS와 같은 수준이고, 가장 높은 값은 두 영역 loss에 LS를 더했을 때 나온다.

## 전체 구조 (식 1, 16)

입력 이미지 X는 backbone과 decoder를 거쳐 class별 확률 지도 P가 된다(식 1). K는 class 수다. 전체 loss는 CE와 LS loss의 합이며 가중치 λ는 데이터마다 0.03, 0.1, 0.3, 1.0 중에서 고른다(식 16).

$$
\begin{aligned}
\mathbf P&=\mathrm{Softmax}\left(g_{\text{dec}}(f_{\text{vfm}}(\mathbf X))\right),\qquad \mathbf P\in[0,1]^{K\times H\times W}\\
\mathcal L&=\mathcal L_{\text{ce}}+\lambda_{\text{ls}}\mathcal L_{\text{ls}}
\end{aligned}
$$

LS loss는 다음 순서로 계산한다.

1. 정답 지도에서 class가 바뀌는 위치를 찾아 경계 영역 B를 만든다.
2. 정답의 one-hot 지도를 3×3 평균 filter로 평활화한다.
3. 예측 확률과 평활화한 정답에 각각 Sobel filter를 적용하고, class 방향으로 더해 structure tensor를 만든다.
4. Structure tensor에서 세기 E와 방향 O를 구하고, B 안에서 예측과 정답의 차이를 계산한다.

CE에서 한 픽셀의 logit이 받는 gradient는 그 픽셀의 확률과 정답만으로 정해진다. LS에서는 Sobel filter 때문에 3×3 이웃의 확률이 함께 들어간다. 추가되는 파라미터는 없고, 출력 확률만 사용하므로 backbone과 decoder의 구조를 바꾸지 않는다.

## 경계 영역과 정답의 평활화 (식 2~4)

정답 지도의 one-hot 표현을 $$\mathbf Y^{\text{oh}}$$라고 한다. 크기가 $$k_b\times k_b$$인 창 안에서 최댓값과 최솟값이 다른 class가 하나라도 있으면 그 픽셀은 경계 영역이다(식 2, 3).

$$
\mathbf B=\max_{k}\ \mathbb I\left[\mathrm{MaxPool}_{k_b}(\mathbf Y^{\text{oh}}_k)-\mathrm{MinPool}_{k_b}(\mathbf Y^{\text{oh}}_k)\gt 0\right]
$$

논문은 $$k_b=3$$을 사용한다. 직선 경계에서는 양쪽 한 픽셀씩 두 픽셀이 선택된다. COCO val2017에서 짧은 변을 518로 맞추고 518×518로 자른 정답 지도 200장을 만들어 계산하면, 경계 영역은 81 class 지도에서 전체 픽셀의 2.0%, 133 class panoptic 지도에서 2.9%다. CE는 전체 픽셀의 평균이고 LS는 이 픽셀만의 가중 평균이다. λ가 1이면 경계 픽셀 하나가 LS에서 갖는 비중은 CE에서의 약 50배와 35배다.

정답은 3×3 평균 filter를 적용한 뒤 사용한다(식 4).

$$
\mathbf Y^{\text{sm}}=G_{\text{avg}}^{k_s}*\mathbf Y^{\text{oh}},\qquad k_s=3
$$

직선 경계에서 0, 0, 1, 1인 값이 0, 1/3, 2/3, 1로 바뀐다. 논문은 label noise와 계단 모양 경계의 영향을 줄이는 단계라고 설명한다. 이 영향을 수치로 확인하기 위해 0도에서 45도까지 기울어진 이상적인 직선을 픽셀 지도로 만들고, 정답에서 계산한 방향(식 10)을 실제 방향과 비교했다. 마지막 열은 실제 방향을 정확히 예측해도 남는 LSO loss다.

| 평균 filter | 각도 오차 RMS | 최대 오차 | 남는 LSO loss |
|---|---|---|---|
| 없음 | 10.4도 | 44도 | 0.064 |
| 3×3 (논문) | 5.0도 | 19.6도 | 0.015 |
| 5×5 | 2.9도 | 10.3도 | 0.005 |
| 7×7 | 2.0도 | 7.1도 | 0.002 |

평활화하지 않으면 이 범위에서 나오는 각도가 네 가지뿐이다. 3×3 filter는 RMS 오차를 절반 이하로 줄인다.

평활화는 loss의 목표도 바꾼다. CE의 최적해는 경계에 맞닿은 두 픽셀의 확률이 0과 1인 예측이고, LS의 목표는 1/3과 2/3인 예측이다. 두 loss의 목표가 경계 픽셀에서 다르다. 이 차이를 어떻게 처리하는지는 정규화(식 9)에서 정해진다.

## Structure tensor와 LS 표현 (식 5~8, 10, 17~21)

예측 확률과 평활화한 정답에 같은 계산을 적용하므로 둘을 U로 쓴다. Class k의 가로, 세로 gradient는 Sobel filter로 구한다(식 5, 6).

$$
U_{x,k}=S_x*U_k,\qquad U_{y,k}=S_y*U_k
$$

이미지의 structure tensor는 gradient의 외적이다(식 17). 논문은 이것을 모든 class에 대해 더한다(식 7, 18).

$$
J=\sum_{k=0}^{K-1}\begin{pmatrix}U_{x,k}^2&U_{x,k}U_{y,k}\\U_{x,k}U_{y,k}&U_{y,k}^2\end{pmatrix}
=\begin{pmatrix}J_{xx}&J_{xy}\\J_{xy}&J_{yy}\end{pmatrix}
$$

세기 E와 방향 O는 다음과 같다(식 8, 10).

$$
\begin{aligned}
E&=\sqrt{(J_{xx}-J_{yy})^2+(2J_{xy})^2+\varepsilon}\\
\mathbf O&=\frac{(J_{xx}-J_{yy},\ 2J_{xy})}{\sqrt{(J_{xx}-J_{yy})^2+(2J_{xy})^2+\varepsilon}}
\end{aligned}
$$

영상처리에서는 보통 J의 각 성분을 주변 픽셀과 평균해서 사용한다. 논문은 이 평균을 생략하고 Sobel filter의 3×3 범위와 정답의 평활화로 대신한다(부록 J).

### 고유값과의 관계

J의 고유값은 식 19와 같다. ε을 무시하면 E는 두 고유값의 차이다. 큰 고유값에 대응하는 축의 각도를 θ라고 하면 식 20이 성립하므로 O는 $$(\cos2\theta,\sin2\theta)$$다. 두 방향의 차이는 식 21로 정리된다.

$$
\begin{aligned}
\mu_{1,2}&=\frac{J_{xx}+J_{yy}\pm\sqrt{(J_{xx}-J_{yy})^2+4J_{xy}^2}}{2}\\
J_{xx}-J_{yy}&=(\mu_1-\mu_2)\cos2\theta,\qquad 2J_{xy}=(\mu_1-\mu_2)\sin2\theta\\
1-\langle\mathbf O_p,\mathbf O_y\rangle&=1-\cos2(\theta_p-\theta_y)=2\sin^2(\theta_p-\theta_y)
\end{aligned}
$$

각도를 두 배로 하면 θ와 θ+180도가 같은 값이 된다. 경계의 어느 쪽 확률이 높은지와 관계없이 경계의 방향만 비교하는 표현이다. θ는 확률이 변하는 방향이므로 경계의 접선이 아니라 법선이다. 방향이 10도, 20도, 45도, 90도 어긋나면 LSO loss는 각각 0.06, 0.23, 1, 2다.

### 복소수 표현

Class k의 gradient를 $$z_k=U_{x,k}+iU_{y,k}$$로 쓰면 식 7, 8, 10이 하나로 정리된다.

$$
v=\sum_k z_k^2=(J_{xx}-J_{yy})+2iJ_{xy},\qquad E=\lvert v\rvert,\qquad \mathbf O=\frac{v}{\lvert v\rvert}
$$

LSM은 v의 크기를, LSO는 v의 편각을 비교한다. 확률의 합은 어느 위치에서나 1이므로 이미지 안쪽에서는 $$z_k$$의 합이 0이다. 경계에 class가 두 개만 있으면 $$z_1=-z_2$$이고 v는 $$2z_1^2$$이 된다.

$$
E=2\lvert z_1\rvert^2,\qquad \arg v=2\arg z_1
$$

세기는 확률 변화량의 제곱에 비례한다. 세로로 놓인 직선 경계에서 Sobel 응답은 양쪽 이웃의 확률 차이 $$\Delta=P(x+1)-P(x-1)$$의 4배이므로 $$E=32\Delta^2$$이다. One-hot 정답은 Δ=1에서 32, 평활화한 정답은 Δ=2/3에서 14.2다. 5×5 영역의 class 배치를 바꿔 가며 찾은 최댓값은 one-hot이 40, 평활화한 정답이 16.8이고, class를 4개까지 늘려도 같았다.

세 영역이 120도씩 나누어 만나는 지점처럼 대칭인 곳에서는 v가 0이 된다. 방향이 정해지지 않고 정답의 세기로 정하는 가중치도 0이다. COCO 81 class 지도에서 5×5 안에 class가 세 개 이상인 경계 픽셀은 3.9%다.

v는 class의 순서를 바꿔도 같은 값이다. 영역의 class를 잘못 예측해도 경계의 위치와 선명도가 같으면 LS loss는 변하지 않는다. Class가 다섯 개인 COCO 지도의 예측에서 class를 서로 바꾸면 CE는 0.01에서 6.5로 커지지만 LSM과 LSO는 그대로다. Class를 구분하는 신호는 CE에서만 나온다.

### 세기와 방향의 gradient

$$z_k$$가 변할 때 v의 변화는 $$2\sum_kz_k\,dz_k$$다. $$\psi=\arg v$$라고 하고 이 변화를 v와 나란한 성분과 수직인 성분으로 나누면 다음과 같다.

$$
dE=2\,\mathrm{Re}\left(e^{-i\psi}\sum_k z_k\,dz_k\right),\qquad
d\psi=\frac2E\,\mathrm{Im}\left(e^{-i\psi}\sum_k z_k\,dz_k\right)
$$

모든 class의 $$(U_{x,k},U_{y,k})$$를 모은 2K차원 공간에서 두 gradient는 서로 직교하고, 크기는 다음과 같다.

$$
\lVert\nabla E\rVert=2\sqrt{J_{xx}+J_{yy}},\qquad
\lVert\nabla\psi\rVert=\frac{2\sqrt{J_{xx}+J_{yy}}}{E}
$$

Class가 두 개인 경계에서는 각각 $$2\sqrt2\,\lvert z_1\rvert$$과 $$\sqrt2/\lvert z_1\rvert$$이다. 세기의 gradient는 확률 변화량에 비례하고 방향의 gradient는 반비례한다. 확률이 완만하게 변하는 경계에서는 LSM의 신호가 작고 LSO의 신호가 크다. LSO loss는 $$1-\cos(\psi_p-\psi_y)$$이므로 실제 gradient에는 $$\sin(\psi_p-\psi_y)$$가 더 곱해진다. 공개 코드의 ε은 $$10^{-7}$$이고 E의 하한은 $$3.2\times10^{-4}$$이다. Δ가 0.003보다 작으면 ε이 더 커서 방향의 신호도 없어진다. 무작위로 만든 class 5개의 gradient에서 직교 관계와 두 크기를 자동 미분으로 확인했다.

## LS loss (식 9, 11~15)

E를 한 이미지 안의 최댓값으로 나눈 것이 $$\hat E$$다(식 9). 예측에서 구한 값에는 p, 평활화한 정답에서 구한 값에는 y를 붙인다(식 11).

$$
\hat E(u)=\frac{E(u)}{\max_{u'}E(u')+\varepsilon}
$$

가중치는 경계 영역과 정답의 세기를 곱한 값이다(식 12). 이 가중치로 세기의 차이와 방향의 차이를 각각 평균하고(식 13, 14) 두 값을 더한다(식 15).

$$
\begin{aligned}
W&=\mathbf B\odot\hat E_y\\
\mathcal L_{\text{mag}}&=\frac{\sum_uW(u)\,\lvert\hat E_p(u)-\hat E_y(u)\rvert}{\sum_uW(u)+\varepsilon}\\
\mathcal L_{\text{ori}}&=\frac{\sum_uW(u)\left[1-\langle\mathbf O_p(u),\mathbf O_y(u)\rangle\right]}{\sum_uW(u)+\varepsilon}\\
\mathcal L_{\text{ls}}&=\mathcal L_{\text{mag}}+\mathcal L_{\text{ori}}
\end{aligned}
$$

두 항은 가중 평균이므로 LSM은 0과 1 사이, LSO는 0과 2 사이의 값이다. 방향의 차이가 90도일 때 LSO가 2가 된다.

### 얇은 물체의 가중치

정답의 세기를 가중치로 사용하므로 얇은 물체의 비중이 작아진다. 두께가 1픽셀인 선은 중심 픽셀의 양쪽 값이 같아 gradient가 0이다. 선과 양옆 픽셀의 평균 가중치는 직선 경계의 0.17배다. 두께 2픽셀은 0.63배이고, 3픽셀부터는 직선 경계와 같다. 논문도 고정된 평활화가 매우 얇은 구조를 약하게 만들 수 있다고 적었다.

### 정규화와 절대적인 세기

논문은 식 9의 목적을 Sobel 응답의 절대적인 크기가 아니라 상대적인 세기에 집중하는 것이라고 설명한다. 분모는 예측 자신의 최댓값이다. 예측의 모든 gradient에 같은 수 c를 곱하면 E와 최댓값이 함께 $$c^2$$배가 되므로 $$\hat E_p$$는 변하지 않고 방향도 변하지 않는다. LS loss는 모든 경계가 같은 비율로 흐려지는 변화를 구분하지 못한다.

직선 경계 하나만 있는 이미지에서 예측의 logit 차이가 픽셀마다 s씩 변한다고 하면 다음과 같다. 마지막 열은 예측의 분모를 18 이상으로 제한한 경우이고, 18이라는 값은 다음 절에서 설명한다.

| s | 경계 픽셀의 정답 확률 | E | LSM (식 9) | LSM (분모 18 이상) |
|---|---|---|---|---|
| 4 | 0.88 | 24.7 | 0 | 0 |
| 2 | 0.73 | 15.0 | 0 | 0.17 |
| 1 | 0.62 | 6.2 | 0 | 0.66 |
| 0.5 | 0.56 | 1.9 | 0 | 0.90 |
| 0.25 | 0.53 | 0.5 | 0 | 0.97 |

식 9에서는 s가 4인 경계와 0.25인 경계의 LSM이 모두 0이다. ε을 무시하면 LSM은 $$E_p$$ 전체에 대한 0차 동차함수이므로 Euler 정리에 따라 다음이 성립한다.

$$
\sum_uE_p(u)\,\frac{\partial\mathcal L_{\text{mag}}}{\partial E_p(u)}=0
$$

약한 경계의 $$\hat E_p$$를 높이는 방법은 그 경계를 선명하게 하는 것과 이미지에서 가장 선명한 경계를 흐리게 하는 것 두 가지다. 이 loss는 두 방법을 구분하지 않는다. 최댓값을 가진 픽셀 하나는 나머지 픽셀의 gradient를 $$\hat E_p$$로 가중해 합한 값을 반대 부호로 받는다.

정규화가 필요한 이유도 있다. One-hot에 가까운 예측은 직선 경계에서 E=32로 목표 14.2보다 크다. 정규화하지 않으면 LS는 CE의 최적해를 다시 1/3과 2/3으로 되돌리려고 한다. 자기 최댓값으로 나누면 두 값이 모두 1이 되어 이 충돌이 없어진다.

### 공개 코드의 padding

공개된 `ls_loss.py`는 평균 filter와 Sobel filter를 zero padding으로 계산한다. 이미지 바깥의 확률을 0으로 보므로 확률이 일정한 영역이라도 이미지 가장자리에서는 gradient가 생긴다. 확률이 $$p_k$$인 영역이 가장자리에 닿으면 변에서는 Sobel 응답의 크기가 $$4p_k$$이고, 모서리에서는 가로와 세로 응답이 각각 $$3p_k$$다. 식 8에 대입하면 다음과 같다.

$$
E_{\text{edge}}=16\sum_kp_k^2,\qquad E_{\text{corner}}=18\sum_kp_k^2
$$

모서리의 예측이 확실하면 $$\sum_kp_k^2$$이 1에 가까우므로 E는 약 18이다. 직선 경계의 E가 18을 넘으려면 Δ가 0.75보다 커야 한다. 그보다 완만한 예측에서는 모서리의 값이 식 9의 분모가 된다. 정답 쪽의 분모는 COCO 지도에서 16.0~16.8이었다. 공개 코드의 LSM은 상대적인 세기가 아니라 거의 고정된 기준에 대한 세기를 비교한다.

COCO의 81 class 정답 지도 중 class가 두 개 이상이고 ignore 픽셀이 없는 186장에서 정답을 변형한 예측의 loss를 계산했다. 가장자리 값을 복제하는 padding은 인위적인 gradient를 만들지 않으므로 식 9만의 결과로 볼 수 있다.

| 예측 | LSM (가장자리 복제) | LSM (공개 코드) | LSO (공개 코드) |
|---|---|---|---|
| 정답 one-hot | 0.10 | 0.10 | 0.06 |
| Gaussian blur, σ=1 | 0.04 | 0.13 | 0.00 |
| Gaussian blur, σ=2 | 0.12 | 0.55 | 0.03 |
| Gaussian blur, σ=4 | 0.18 | 0.72 | 0.10 |
| Gaussian blur, σ=8 | 0.22 | 0.77 | 0.19 |
| 가로, 세로 1픽셀 이동 | 0.46 | 0.46 | 0.49 |
| 가로, 세로 2픽셀 이동 | 0.69 | 0.69 | 0.87 |
| 모든 class의 확률이 같음 | 0.21 | 0.78 | 1.00 |

가장자리를 복제하면 σ=8로 흐린 예측의 LSM이 1픽셀 이동한 예측의 절반이다. 모든 class의 확률이 같은 예측은 모든 위치에서 E가 $$\sqrt\varepsilon$$이므로 정규화하면 1이 되고, 정답의 세기 분포와의 차이인 0.21만 남는다. 공개 코드에서는 흐려질수록 LSM이 커진다.

정답 one-hot을 그대로 예측해도 LSM과 LSO의 합은 두 방식 모두 0.16으로 0이 아니다. 평활화한 정답이 목표이기 때문이다. σ를 0.5 간격으로 바꾸면 합이 가장 작은 값은 공개 코드가 σ=0.5의 0.10, 가장자리 복제가 σ=1의 0.04다. 두 방식 모두 완전히 선명한 예측보다 조금 흐린 예측의 loss가 작고, 그 차이는 식 9에서 더 크다.

논문은 padding을 적지 않았고 이 효과를 설명하지도 않는다. 같은 수식을 reflect나 replicate padding으로 구현하면 흐린 예측을 거의 구분하지 못하는 loss가 된다.

### 작용하는 거리

직선 경계의 예측이 정답에서 d픽셀 떨어져 있을 때의 loss(식 9)와 거리에 대한 미분을 계산했다. 픽셀당 logit 변화 s는 2이고, CE의 미분은 경계를 가로지르는 한 줄의 합이다.

| d | LSM | LSO | LSM의 미분 | CE의 미분 |
|---|---|---|---|---|
| 0.5 | 0.30 | 0.00 | 0.39 | 1 |
| 1 | 0.43 | 0.00 | 0.66 | 2 |
| 2 | 0.92 | 0.00 | 0.22 | 4 |
| 3 | 1.00 | 0.01 | 0.01 | 6 |
| 4 | 1.00 | 0.47 | 0.00 | 8 |
| 5 | 1.00 | 0.96 | 0.00 | 10 |

CE의 미분은 sd로, 어긋난 거리에 비례한다. LSM의 미분은 3픽셀에서 거의 0이 된다. 평행하게 이동한 경계는 방향이 같으므로 LSO는 3픽셀까지 변하지 않는다. 더 멀어지면 정답 위치의 확률 변화가 ε보다 작아져 방향이 정해지지 않고, loss는 1에 가까워지지만 거리를 줄이는 신호는 없다. s가 1이면 작용하는 거리가 4픽셀 정도로 늘어난다. LS는 이미 정답 가까이에 있는 경계의 위치와 선명도를 조정하는 항이다. 크게 벗어난 경계와 잘못 분류한 영역은 CE가 교정한다.

이 차이는 logit이 받는 gradient에서도 나타난다. LS loss를 확률로 미분한 값을 $$g_k$$라고 하면 class j의 logit $$a_j$$가 받는 gradient는 softmax의 미분을 곱한 다음 식이다.

$$
\frac{\partial\mathcal L_{\text{ls}}}{\partial a_j}=p_j\left(g_j-\sum_kp_kg_k\right)
$$

Class가 두 개이면 이 값은 $$p(1-p)$$에 비례한다. s=2, d=3일 때 정답 경계에 맞닿은 두 픽셀 중 하나는 정답 확률이 0.007로 잘못 분류되어 있다. 이 픽셀의 $$p(1-p)$$는 0.007이므로 LS의 gradient는 거의 전달되지 않는다. CE의 gradient는 $$p_j-y_j$$이므로 같은 픽셀에서 크기가 0.99다. 확신을 갖고 잘못 분류한 픽셀은 사실상 CE만 교정한다.

가까운 거리에서는 LS의 비중이 크다. 직선 경계에서 경계 영역이 전체 픽셀의 2%이면 경계를 가로지르는 줄의 수는 픽셀 수의 1%다. d=1에서 CE의 평균 loss를 미분하면 0.02이고 LSM은 0.66이다. λ가 0.1이어도 LSM이 약 3배 크다.

### Decoder의 해상도

경계의 Δ가 목표인 2/3가 되려면 픽셀당 logit 변화가 1.90이어야 한다. 출력 간격이 r픽셀인 logit을 bilinear로 확대하면 이웃한 두 출력의 logit 차이가 1.90r, 경계의 양쪽에서 각각 0.95r이 되어야 한다. r이 4이면 3.8이고 14이면 13.3이다. 13.3은 확률로 0.999998이다. ViT의 patch 단위로 예측하는 decoder는 이 목표에 도달하기 어렵다.

논문의 Linear decoder는 B-mIoU 향상이 ADE20K와 COCO에서 0.61과 0.86으로 세 decoder 중 가장 작다. 그러나 Cityscapes와 ISPRS-Potsdam에서는 DPT보다 크다(0.45와 0.40, 1.27과 1.09). 출력 간격만으로 향상 폭이 정해지지는 않는다.

## 실험 결과

DINOv2, DINOv3, RADIOv2.5를 backbone으로 사용하고 decoder와 함께 전체를 학습했다. 학습 epoch는 ADE20K와 ISPRS-Potsdam이 60, COCO가 20, Cityscapes가 180이다. B-mIoU는 예측과 정답의 윤곽선에서 일정 거리 안에 있는 픽셀만 남겨 계산한 mIoU이며, 논문은 이 거리를 이미지 높이와 너비의 2%로 정했다.

### Backbone과 decoder

DINOv2-B와 UPerNet의 결과다(Table 3).

| 데이터 | CE mIoU | LS mIoU | CE B-mIoU | LS B-mIoU |
|---|---|---|---|---|
| ADE20K | 54.50 | 55.44 | 43.19 | 45.06 |
| COCO | 67.28 | 67.74 | 47.97 | 49.41 |
| Cityscapes | 83.55 | 83.93 | 79.79 | 80.25 |
| ISPRS-Potsdam | 81.53 | 82.21 | 60.24 | 61.65 |

다음은 모든 조합에서 LS를 더했을 때의 변화다. 값은 mIoU / B-mIoU다(Table 3, 4).

| Backbone, decoder | ADE20K | COCO | Cityscapes | ISPRS-Potsdam |
|---|---|---|---|---|
| DINOv2-S, UPerNet | +0.54 / +1.67 | +0.45 / +0.59 | +0.48 / +0.67 | +0.68 / +1.65 |
| DINOv2-B, UPerNet | +0.94 / +1.87 | +0.46 / +1.44 | +0.38 / +0.46 | +0.68 / +1.41 |
| DINOv3-S, UPerNet | +0.96 / +1.59 | +0.32 / +0.87 | +0.34 / +0.47 | +0.92 / +1.80 |
| DINOv3-B, UPerNet | +1.47 / +1.98 | +0.49 / +1.11 | +0.45 / +0.62 | +0.77 / +1.47 |
| RADIOv2.5-B, UPerNet | +1.31 / +1.87 | +0.81 / +1.32 | +0.50 / +0.89 | +0.58 / +1.68 |
| DINOv2-B, Linear | +0.44 / +0.61 | +0.10 / +0.86 | +0.28 / +0.45 | +0.29 / +1.27 |
| DINOv2-B, DPT | +0.77 / +1.22 | +0.29 / +1.70 | +0.29 / +0.40 | +0.42 / +1.09 |

28개 조합에서 두 지표가 모두 높아졌고 평균은 mIoU 0.59, B-mIoU 1.18이다. ADE20K의 향상이 가장 크고(0.92, 1.54) Cityscapes가 가장 작다(0.39, 0.57). DINOv2-S와 B를 ADE20K와 ISPRS-Potsdam에서 학습한 네 조건은 seed 세 개로 반복했다(Table 8). 향상은 mIoU 0.62~1.03, B-mIoU 1.39~2.02이고 표준편차는 모두 0.27 이하다.

### 다른 loss와의 비교

본문의 Table 5는 경계와 위상에 관한 loss 일곱 가지를, 부록의 Table 9는 Dice와 Lovász loss를 같은 조건에서 비교한다. 두 표에서 네 데이터의 평균 변화를 계산했다. 마지막 열은 네 데이터의 mIoU와 B-mIoU 여덟 항목 중 CE보다 높은 항목의 수다.

| CE에 추가한 loss | mIoU | B-mIoU | CE보다 높은 항목 |
|---|---|---|---|
| BUS | -3.99 | -5.44 | 0 |
| clDice | -1.13 | -1.83 | 0 |
| DistanceMap | -0.68 | -0.84 | 0 |
| Log-Hausdorff | -0.20 | -0.36 | 0 |
| Boundary | -0.16 | -0.06 | 1 |
| ABL | +0.02 | +0.02 | 4 |
| Boundary DoU | +0.31 | +0.51 | 8 |
| Dice (부록) | +0.41 | +0.89 | 7 |
| Lovász (부록) | +0.56 | +1.11 | 8 |
| LS | +0.53 | +1.20 | 8 |
| Dice + LS (부록) | +0.86 | +1.66 | 8 |
| Lovász + LS (부록) | +0.75 | +1.70 | 8 |

논문은 기존 경계 loss의 향상이 데이터에 따라 일정하지 않고 LS만 네 데이터에서 모두 높아진다고 설명한다. Boundary DoU도 여덟 항목에서 모두 CE보다 높으므로, 두 방법의 차이는 일관성이 아니라 향상의 크기다.

영역 loss와의 비교는 본문의 표에 없다. Lovász loss는 평균이 LS와 같은 수준이고 여덟 항목 중 다섯에서 LS보다 높다. LS를 Dice나 Lovász loss에 더하면 모든 항목이 다시 높아진다. LS의 이점은 영역 loss를 대체할 때보다 함께 사용할 때 분명하다.

### 원 논문의 수치와 비교

학습률, epoch, crop, Cityscapes의 OHEM은 [UniMatch V2](https://arxiv.org/abs/2410.10777)의 설정과 같다. UniMatch V2가 전체 label로 학습한 DINOv2-B와 DPT의 결과를 이 논문에서 구성이 같은 결과와 비교했다.

| 데이터 | UniMatch V2의 CE | 논문의 CE | 논문의 CE+LS |
|---|---|---|---|
| ADE20K | 54.1 | 53.40 | 54.17 |
| COCO | 66.4 | 66.23 | 66.52 |
| Cityscapes | 85.2 | 84.82 | 85.11 |

논문의 CE 결과가 0.2~0.7 낮고, LS를 더한 결과는 UniMatch V2의 CE 결과와 0.12 이내로 같다. UniMatch V2는 EMA 모델의 mIoU를 보고하므로 평가 조건이 완전히 같지는 않다. 그래도 기준 모델의 차이가 LS의 향상과 비슷한 크기라는 점은 고려해야 한다.

DINOv3의 기준값도 낮다. [DINOv3 논문](https://arxiv.org/abs/2508.10104)은 backbone을 고정하고 선형 층만 학습해 ADE20K에서 S가 47.0, B가 51.8을 얻었다. 이 논문에서 backbone과 UPerNet을 함께 학습한 CE 결과는 47.33과 51.96이다. DINOv2-B는 같은 비교에서 48.4와 54.50이므로 전체를 학습한 이득이 분명하다. DINOv2에 맞춘 학습 설정을 DINOv3에 그대로 사용한 것이 원인으로 추정된다. LS의 mIoU 향상이 가장 큰 조합(DINOv3-B, ADE20K, 1.47)은 이 기준값에서 측정한 것이다.

Swin-B와 Mask2Former는 51.95에서 53.57로, SegFormer-B5는 49.67에서 50.17로 높아졌다(Table 12). 원 논문의 단일 크기 결과는 [Mask2Former](https://arxiv.org/abs/2112.01527)가 52.4(ImageNet-1K 사전학습)와 53.9(ImageNet-22K), [SegFormer-B5](https://arxiv.org/abs/2105.15203)가 51.0이다. 원 논문의 crop은 640이고, 이 논문은 두 모델의 crop과 Swin-B의 사전학습 데이터를 적지 않았으므로 직접 비교할 수는 없다. Mask2Former는 픽셀별 softmax를 출력하지 않는데 LS를 어떤 확률에 적용했는지도 적혀 있지 않다.

### 학습 비용

LS의 추가 연산은 대부분 class마다 3×3 합성곱 다섯 번이다. 정답의 평활화 한 번과 예측, 정답의 Sobel 두 방향씩이다. MACs는 45KHW이고 Table 6의 증가량과 같다.

| 항목 | ADE20K | Cityscapes |
|---|---|---|
| Class 수, 입력 크기 | 150, 518×518 | 19, 798×798 |
| 45KHW | 1.81 G | 0.54 G |
| Table 6의 연산량 증가 | 1.81 G | 0.54 G |
| 학습 시간 증가 | 16.15% | 5.00% |
| GPU 메모리 증가 | 5,278 MB (21.26%) | 160 MB (0.38%) |

연산량의 증가는 ADE20K에서 1.2%지만 메모리와 시간의 증가는 더 크다. GPU당 batch 8에서 K×H×W 크기의 float32 tensor 하나가 1.2 GiB이고, ADE20K의 메모리 증가는 이 tensor 네 개 분량이다. Class 수에 비례하므로 class가 많은 데이터에서 부담이 커진다.

## Ablation Study

### LSM과 LSO

DINOv2-B와 UPerNet의 결과다(Table 2, 15). LSM Field와 LSO Field는 학습한 모델의 예측에서 식 13과 14를 계산한 값으로, 작을수록 정답에 가깝다. 두 값은 ADE20K의 결과다.

| Loss | ADE20K mIoU / B-mIoU | Potsdam mIoU / B-mIoU | LSM Field | LSO Field |
|---|---|---|---|---|
| CE | 54.50 / 43.19 | 81.53 / 60.24 | 0.685 | 0.485 |
| CE + LSM | 55.14 / 44.54 | 81.57 / 60.98 | 0.629 | 0.494 |
| CE + LSO | 54.66 / 43.82 | 82.02 / 60.73 | 0.686 | 0.415 |
| CE + LSM + LSO | 55.44 / 45.06 | 82.21 / 61.65 | 0.636 | 0.422 |

두 항은 서로 다른 오차에 작용한다. LSM만 사용하면 방향의 오차가 줄지 않고, LSO만 사용하면 세기의 오차가 줄지 않는다. DINOv2-S를 포함한 네 조건에서 두 항을 함께 사용한 B-mIoU 향상은 따로 얻은 향상의 합과 0.2 이내로 같다.

CE 모델의 LSO Field 0.485를 모두 각도 오차로 해석하면 29.5도다. LSO는 정답 위치에 예측 경계가 없을 때도 1에 가까워지므로, 이 값에는 여러 픽셀 벗어난 경계와 놓친 경계가 함께 들어 있을 것으로 추정한다. 논문은 두 경우를 나누지 않았다. LS로 학습한 뒤에도 두 값은 0.636과 0.422로 크게 남는다. LS의 신호가 닿지 않는 거리의 오차가 남은 것으로 추정한다.

### λ의 선택

CE와 비교한 mIoU / B-mIoU의 변화다(Table 7, DINOv2-B와 UPerNet).

| λ | ADE20K | COCO | Cityscapes | ISPRS-Potsdam |
|---|---|---|---|---|
| 0.03 | +0.02 / +0.03 | +0.04 / +0.06 | +0.29 / +0.26 | +0.19 / +0.21 |
| 0.1 | +0.22 / +0.61 | +0.09 / +0.40 | +0.38 / +0.46 | +0.37 / +0.48 |
| 0.3 | +0.62 / +0.83 | +0.46 / +1.44 | +0.28 / +0.42 | +0.61 / +1.11 |
| 1.0 | +0.94 / +1.87 | -1.03 / +1.05 | -1.19 / -1.39 | +0.68 / +1.41 |

가장 좋은 값이 데이터마다 다르다. ADE20K와 ISPRS-Potsdam에서는 시험한 값 중 가장 큰 1.0이 가장 좋으므로 더 큰 값이 나을 가능성이 남아 있다. 모든 데이터에 같은 값을 사용한다면 0.3이 적당하다. 여덟 항목이 모두 높아지며, 공개 코드의 예제도 0.3을 사용한다.

### 경계 영역의 폭

경계 영역을 만드는 창의 크기를 바꾼 결과다(Table 13). 값은 mIoU / B-mIoU다.

| $$k_b$$ | ADE20K | ISPRS-Potsdam |
|---|---|---|
| 3 | 55.44 / 45.06 | 82.21 / 61.65 |
| 5 | 55.30 / 45.15 | 82.19 / 61.58 |
| 7 | 55.07 / 44.91 | 82.30 / 61.59 |

논문은 폭을 바꿔도 결과가 유지된다고 해석한다. 식으로 보면 당연한 결과다. 평활화와 Sobel filter의 범위를 합하면 5×5이므로, 5×5 안에 class가 하나뿐인 픽셀은 정답의 세기가 0이고 가중치도 0이다. $$k_b=5$$에서 가중치가 있는 픽셀이 모두 포함되고, 7에서 추가되는 픽셀은 loss에 영향을 주지 않는다. COCO 지도 100장에서 계산한 가중치의 합은 3에서 5로 바꿀 때 17% 늘고 5에서 7로 바꿀 때는 그대로다. 공개 코드의 zero padding에서는 이미지 가장자리의 픽셀 때문에 0.7% 늘어난다.

따라서 5와 7의 차이인 ADE20K의 mIoU 0.23, B-mIoU 0.24와 ISPRS-Potsdam의 0.11, 0.01은 학습의 변동으로 볼 수 있다. Table 3과 4의 mIoU 향상 28개 중 다섯 개는 0.3 이하이고, 이 조합들은 seed 하나의 결과다. 반복 실험이 있어야 판단할 수 있다.

### 그 밖의 대조 실험

Structure tensor를 만들지 않고 class별 Sobel 응답을 직접 비교한 loss는 ADE20K에서 54.61 / 43.55, ISPRS-Potsdam에서 81.83 / 60.83이다(Table 14). LS가 mIoU는 0.83과 0.38, B-mIoU는 1.51과 0.82 높다. 직접 비교한 loss의 가중치와 거리 함수(L1 또는 L2)는 적혀 있지 않다. Backbone을 고정하고 UPerNet만 학습해도 ISPRS-Potsdam에서 mIoU 0.73, B-mIoU 1.52가 높아졌다(Table 11). 전체를 학습할 때의 0.68, 1.41과 비슷하다.

### 작은 U-Net으로 한 비교

정규화의 차이가 학습 결과에 어떻게 나타나는지 확인하기 위해 작은 U-Net을 학습했다. DSB2018의 형광 현미경 이미지 434장을 학습 274장, λ 선택 80장, 평가 80장으로 나누고 세포핵과 배경의 두 class를 예측했다. 출력 간격은 4픽셀이고, bilinear로 확대한 logit에 loss를 적용했다. 64×64 crop과 batch 8로 1,000번 학습했다.

경계 픽셀의 CE는 영역 B에서만 평균한 CE이고, Sobel 응답의 L1은 예측과 평활화한 정답의 Sobel 응답 차이를 B에서 평균한 값이다. LS는 식 9를 가장자리 복제로 구현한 것, 공개 코드처럼 zero padding을 사용한 것, 분모에 하한을 둔 것 세 가지다. 마지막 구현의 코드는 실무 적용 절에 있다.

λ는 0.1, 0.3, 1.0 중에서 선택용 이미지의 mIoU가 가장 높은 값으로 정했고, 0.1이 가장 높은 loss는 0.03도 시험했다. 표는 seed 다섯 개에서 구한 CE와의 차이를 평균한 값이고, 폭 2%는 5~7픽셀이다. CE만 사용한 결과는 mIoU 92.82, B-mIoU는 폭 2%에서 81.40, 1픽셀에서 40.48이다.

| CE에 추가한 loss | λ | mIoU | B-mIoU (2%) | B-mIoU (1픽셀) |
|---|---|---|---|---|
| Dice | 0.1 | +0.01 | +0.03 | -0.05 |
| 경계 픽셀의 CE | 0.3 | +0.19 | +0.50 | +2.01 |
| Sobel 응답의 L1 | 0.3 | +0.25 | +0.67 | +2.50 |
| LS (식 9, 가장자리 복제) | 0.1 | +0.18 | +0.52 | +1.54 |
| LS (공개 코드) | 0.3 | +0.24 | +0.71 | +2.45 |
| LS (분모의 하한 16.79) | 0.3 | +0.22 | +0.64 | +2.40 |

Dice를 제외한 다섯 loss는 seed 다섯 개 모두에서 CE보다 mIoU가 높고, 향상은 폭 2%보다 1픽셀에서 크다. 공개 코드, 하한을 둔 LS, Sobel 응답의 L1은 서로의 차이가 seed에 따른 변동보다 작다. 경계 픽셀의 CE는 1픽셀 B-mIoU가 이 셋보다 0.4~0.5 낮고, 식 9만 사용한 LS는 0.9~1.0 낮다.

Class가 두 개이면 v는 $$2z_1^2$$이므로 부호를 제외하면 Sobel 응답과 같은 정보를 담는다. 두 loss의 결과가 비슷한 것은 class가 두 개인 데이터의 특성일 수 있다. Class가 많은 논문의 Table 14에서는 LS가 직접 비교보다 높다. 표현 방식의 차이인지, 비교한 loss의 가중치와 거리 함수의 차이인지는 논문의 정보로 구분할 수 없다.

LS의 세 구현에서 λ를 바꾸면 다음과 같다. 값은 경계 영역의 평균 E / mIoU의 변화다. CE만 사용한 모델의 E는 8.4이고 평활화한 정답은 11.8이다.

| λ | 식 9, 가장자리 복제 | 공개 코드 | 분모의 하한 16.79 |
|---|---|---|---|
| 0.1 | 5.0 / +0.18 | 8.3 / +0.18 | 8.0 / +0.17 |
| 0.3 | 2.5 / +0.15 | 8.1 / +0.24 | 8.1 / +0.22 |
| 1.0 | 1.2 / -0.13 | 8.0 / +0.18 | 8.2 / +0.14 |

식 9만 사용하면 λ가 커질수록 경계의 세기가 줄어든다. 모든 경계가 함께 약해져도 식 9의 loss는 커지지 않는다는 앞의 결과와 일치한다. λ=1.0에서는 평가 이미지의 NLL이 0.047에서 0.081로 커지고 mIoU도 다섯 seed 모두에서 CE보다 낮아진다. 공개 코드와 하한을 둔 구현에서는 세기가 CE와 비슷하게 유지되고 두 결과도 비슷하다.

작은 모델과 두 class의 데이터로 한 실험이므로 논문의 결과를 검증한 것은 아니다.

## 한계와 의문점

### 논문의 설명과 구현의 차이

논문은 LSM이 절대적인 크기가 아니라 상대적인 세기를 비교한다고 설명한다. 공개 코드는 이미지 모서리의 응답을 기준으로 절대적인 세기를 비교하며, 이 기준이 없으면 흐린 예측을 막지 못한다. LS가 경계의 응답을 강하게 만든다는 설명은 식 9만으로는 성립하지 않고 이 기준이 있어야 성립한다. README는 두 항의 가중치가 학습 설정과 같다고 적었지만, 표의 실험이 같은 padding을 사용했는지는 확인할 수 없다.

### λ 선택과 반복 실험

λ는 결과를 보고한 validation 데이터에서 골랐다. 효과가 없는 네 설정 중 최고를 고르면 결과는 평균적으로 표준편차의 1.03배 높게 나온다. ADE20K의 표준편차 0.08~0.25를 적용하면 mIoU 0.3 이하이므로 0.62와 1.03의 향상을 설명하지 못한다. COCO와 Cityscapes에는 반복 실험이 없어 같은 계산을 할 수 없다.

### 평가 지표

B-mIoU의 폭 2%는 Cityscapes의 원본 해상도에서 세로 20픽셀, 가로 41픽셀이다. [Boundary IoU 논문](https://arxiv.org/abs/2103.16562)은 이미지 대각선의 2%를 사용하고 Cityscapes에는 0.5%인 11픽셀을 사용했으므로 다른 논문의 값과 직접 비교할 수 없다. LS가 작용하는 거리는 약 3픽셀이다. 경계의 선명도가 개선되었는지 확인하려면 1~5픽셀 폭의 결과가 필요하다. Table 15의 SDF Match는 계산식이 논문에 없다.

### Ignore 영역과 맞닿은 픽셀

논문은 ignore 픽셀을 유효 영역에서 제외한다고 적었다. 공개 코드는 ignore 픽셀의 one-hot을 모두 0으로 둔 뒤 경계를 찾으므로, ignore 영역과 맞닿은 정상 픽셀도 경계가 된다. Label이 없는 픽셀이 8.6%인 COCO panoptic 지도 200장에서 계산하면 LS 가중치의 16%가 class 경계가 아닌 ignore 영역의 테두리에 있다. 실제로는 class가 바뀌지 않는 위치에서 확률이 변하도록 학습하게 된다. Ignore 영역이 있는 ADE20K와 Cityscapes에서도 같은 문제가 생긴다.

### 공개 범위

저장소에는 loss 파일과 README, 구조 그림만 있다. 학습 코드와 설정, 학습한 가중치, 비교한 loss의 구현과 선택한 가중치가 없어 표의 결과를 재현하기 어렵다. 라이선스 파일도 없으므로 제품에 사용하려면 저자에게 확인해야 한다.

## 실무 적용 시 고려사항

### 정규화 기준을 명시한 구현

공개 코드를 그대로 사용하면 zero padding이 분모의 기준을 만든다. 직접 구현하면서 padding을 바꾸면 이 기준이 없어지므로, 분모의 하한을 명시한 코드를 작성했다. 하한 16.79는 평활화한 정답에서 나오는 세기의 최댓값이다. 가장자리에는 replicate padding을 사용하고, 5×5 안에 ignore 픽셀이 있는 위치는 계산에서 제외한다.

```python
import torch
import torch.nn.functional as F


def descriptor(u):
    """모든 class의 (gx + i gy)^2을 더한 값의 실수부와 허수부"""
    c = u.shape[1]
    k = u.new_tensor([[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]])
    k = torch.stack([k, k.T]).repeat(c, 1, 1)[:, None]
    g = F.conv2d(F.pad(u, (1,) * 4, mode="replicate"), k, groups=c)
    gx, gy = g[:, 0::2], g[:, 1::2]
    return (gx**2 - gy**2).sum(1), (2 * gx * gy).sum(1)


def ls_loss(logits, label, ignore=255, ref=16.79, eps=1e-7):
    valid = label != ignore
    y = F.one_hot(label * valid, logits.shape[1])
    y = y.permute(0, 3, 1, 2).to(logits)
    smooth = F.avg_pool2d(F.pad(y, (1,) * 4, mode="replicate"), 3, 1)
    yr, yi = descriptor(smooth)
    pr, pi = descriptor(logits.softmax(1))
    ey = (yr**2 + yi**2 + eps).sqrt()
    ep = (pr**2 + pi**2 + eps).sqrt()
    # 5x5 안에 ignore 픽셀이 있는 위치는 제외한다
    ok = F.max_pool2d((~valid)[:, None].to(logits), 5, 1, 2)[:, 0] == 0
    edge = ok & (F.max_pool2d(y, 3, 1, 1).sum(1) > 1)
    # 분모의 하한을 ref로 두어 전체가 흐려지면 loss가 커지게 한다
    top = (ep * ok).flatten(1).amax(1).clamp(min=ref)[:, None, None]
    w = edge * ey / ref
    mag = (ep / top - ey / ref).abs()
    ori = 1 - (pr * yr + pi * yi) / (ep * ey)
    return (w * (mag + ori)).sum() / (w.sum() + eps)
```

입력 `logits`는 label과 같은 해상도로 확대한 값이고 softmax는 함수 안에서 계산한다. 출력이 한 채널(sigmoid)인 모델은 값이 0인 배경 logit을 붙이면 두 class의 softmax와 같아진다. 작은 U-Net 비교에서 분모의 하한 16.79로 적은 구현과 같은 식이다. COCO 지도 56장에서 정답을 변형한 예측으로 계산하면 공개 코드와의 평균 차이는 σ=1에서 0.05이고, one-hot, 더 큰 blur, 1픽셀 이동에서는 0.02 이하다.

Autocast를 사용하는 학습에서는 이 함수만 autocast를 끄고 float32로 계산하는 것이 안전하다. 공개 코드의 식에서 합성곱의 입력, 출력과 그 곱을 bfloat16으로 반올림해 COCO 지도 12장에서 비교하면, loss 값의 차이는 1% 이내지만 logit gradient의 상대 오차는 5~24%다. Float16에서는 1~9%다. 공개 코드에는 autocast를 끄는 처리가 없다.

### 적용 순서

λ는 0.3에서 시작하고 0.1과 1.0을 비교하는 것이 적당하다. Dice나 Lovász loss를 먼저 추가하고, 그 위에 LS를 더했을 때의 차이를 확인하는 순서가 좋다. 구현이 더 간단한 경계 픽셀의 CE와 Sobel 응답의 직접 비교도 기준으로 함께 시험할 필요가 있다. LS가 작용하는 거리는 약 3픽셀이므로 정답의 윤곽선이 그 정도로 부정확한 데이터에서는 이득이 줄고 label의 오차까지 학습할 수 있다.

Loss에는 label과 같은 해상도로 확대한 logit을 넣어야 한다. Class가 100개 이상이면 GPU 메모리가 늘어나는 것을 고려해 batch를 정한다. 두께가 1~2픽셀인 전선, 균열, 혈관 같은 구조는 가중치가 작으므로 LS만으로 개선하기 어렵다. 추론 그래프는 바뀌지 않으므로 배포와 양자화 과정에는 영향이 없다.

## 결론

LS는 확률 지도의 structure tensor에서 경계의 세기와 방향을 구해 정답과 비교하는 loss다. 네 데이터와 일곱 가지 backbone, decoder 조합에서 B-mIoU를 평균 1.18, mIoU를 평균 0.59 높였고, Dice나 Lovász loss와 함께 사용해도 추가 이득이 있다. 추론 비용이 늘지 않고 기존 학습 코드에 바로 추가할 수 있다.

논문의 정규화 식은 전체적인 흐림을 구분하지 못하며, 공개 코드는 zero padding이 만든 가장자리 응답으로 이 문제를 피한다. 직접 구현할 때는 분모의 하한을 정해야 한다. 본문의 비교 표에 영역 loss가 빠진 점, COCO와 Cityscapes의 향상이 작고 반복 실험이 없는 점, 기준 모델의 수치가 원 논문보다 낮은 조합이 있는 점을 고려해 결과를 해석해야 한다.
