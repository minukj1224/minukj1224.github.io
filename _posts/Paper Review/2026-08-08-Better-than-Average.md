---
layout: post
title: "[논문리뷰] Better than Average: Spatially-Aware Aggregation of Segmentation Uncertainty Improves Downstream Performance"
date: 2026-08-08 12:29:00 +0900
redirect_from:
  - /논문리뷰/2026/07/23/Better-than-Average/
categories:
  - 논문리뷰
tags:
  - Semantic Segmentation
  - Uncertainty Quantification
  - Out-of-Distribution Detection
  - Failure Detection
  - CVPR 2026
excerpt: "Better than Average 논문 리뷰. segmentation의 pixel별 불확실도를 이미지 점수로 줄이는 방법을 비교한 CVPR 2026 논문으로, 수식 유도와 공개된 이미지별 점수의 재계산을 함께 정리했다."
math: true
---

> CVPR 2026. [[논문 링크](https://arxiv.org/abs/2603.29941)] [[Github](https://github.com/Kainmueller-Lab/aggrigator)] [[실험 저장소](https://github.com/Kainmueller-Lab/aggrigator_experiments)]  
> 저자: Vanessa Emanuela Guarino, Claudia Winklmayr, Jannik Franzen 외 7명 (Max-Delbrück-Center, Helmholtz Imaging, DKFZ 등)  
> 출판일: 2026년 3월 31일 (arXiv)  
> 리뷰 기준: arXiv v1, 라이브러리 2026년 3월 26일 커밋, 실험 저장소 2026년 1월 22일 커밋

## 소개

Segmentation 모델의 불확실도는 pixel마다 하나씩 계산된다. 학습 데이터와 다른 이미지를 찾거나(out-of-distribution detection) 사람이 다시 확인할 예측을 고르려면(failure detection) 이미지마다 점수가 하나씩 필요하다. 그래서 불확실도 map을 값 하나로 줄이는 집계 과정이 들어가고, 대부분의 연구는 전체 pixel의 평균(AVG)을 사용한다.

이 논문은 파라미터가 다른 경우를 포함해 집계 방법 열여섯 가지를 열 개의 데이터셋에서 비교한다. 기존 방법의 성질을 정리하고, 불확실도의 공간 구조를 나타내는 점수 세 가지와 여러 점수의 분포를 Gaussian mixture model(GMM)로 추정하는 GMM-All을 제안한다. AVG의 평균 순위는 OoD detection에서 12위, failure detection에서 15위이고, GMM-All은 각각 공동 1위와 2위다.

이 글에서는 식 1~12를 풀고, 저자가 공개한 이미지별 점수로 표를 다시 계산했다. 확인한 내용은 다음과 같다.

1. Failure detection의 클래스 평균(BCA, ICA)은 배경을 제외한다는 설명과 다르게 계산되어 있다. 이진 segmentation에서는 전경이 아니라 배경의 평균이다. 전경으로 고치면 E-AURC의 평균이 BCA는 0.140에서 0.122로, ICA는 0.162에서 0.126으로 낮아지고, ICA의 성능이 특히 낮다는 결론은 유지되지 않는다.
2. 원형 물체로 계산하면 1 − Dice는 반지름에 반비례하고 AVG는 반지름에 비례한다. 공개된 점수에서 AVG의 순서는 9개 데이터셋 중 4개에서 무작위 순서보다 나빴다.
3. 불확실한 영역이 좁은 이미지에서 AQA는 AVG에 상수를 곱한 값이다. LIDC의 두 데이터셋에서는 q를 바꿔도 순위가 AVG와 같다.
4. ATA의 변화율은 T를 넘은 값들의 평균 초과량으로 정해진다. 이 값이 T에 따라 커지는 분포에서는 모든 pixel의 불확실도가 커질 때 ATA가 작아진다.
5. ID 이미지가 25장 정도이면 GMM의 성분 수는 데이터가 아니라 표본 수와 차원으로 정해진다. Gaussian 하나로 바꿔도 AUROC의 평균은 낮아지지 않는다.
6. GMM 점수는 값이 커졌는지 작아졌는지를 구분하지 않는다. OoD의 점수가 ID보다 좁은 범위에 모이면 AUROC가 0.5보다 작아질 수 있고, LIZ의 결과가 이 조건에 해당한다.

### 데이터셋과 검증에 사용한 자료

| 이름 | ID와 OoD | 과제 | 평가 이미지 (ID / OoD) |
|---|---|---|---|
| ARC-BC, ARC-Nuc | 합성 조직 이미지, 적혈구 증가와 핵의 염색 약화 | semantic, instance | 25 / 50 |
| LIZ-SG, LIZ-IG | Lizard의 다섯 출처와 GlaS | semantic, instance | 193 / 356 |
| LIDC-Mal | 폐 결절, 악성 결절 | 이진 | 53 / 93 |
| LIDC-Tex | 폐 결절, 질감이 다른 결절 | 이진 | 84 / 20 |
| WORM-Nem, WORM-Pro | C. elegans, 다른 선충과 원생생물 | 이진 | 25 / 47, 25 / 82 |
| CAR-CS | GTA, Cityscapes | semantic | 300 / 300 |
| WEED-Hand | Weedsgalore, Crop and Weed | 3 클래스 | 26 / 159 |

실험 저장소에는 이미지별 집계 점수와 공간 점수, ID 이미지의 분할 목록이 들어 있다. 이미지별 위험(1 − Dice)은 저장소 기록에 남아 있는 risk-coverage curve를 차분해서 구했다. 서로 다른 집계 방법의 curve에서 구한 값이 1e-13 이내로 일치했다. ARC-BC는 curve와 표의 이미지 수가 달라 failure detection의 재계산에서 제외했다.

## 불확실도 map과 집계 방법 (Section 3.1, Supp. A, F)

### 불확실도 map (식 8, 9)

$$
\bar p_i(c)=\frac1L\sum_{l=1}^{L}p_i^{(l)}(c),\qquad
u_i=-\frac{1}{\log K}\sum_{c=1}^{K}\bar p_i(c)\log\bar p_i(c)
$$

$$p_i^{(l)}(c)$$는 dropout을 켠 상태로 l번째 추론한 pixel i의 확률이고, L = 10이다. Entropy의 최댓값은 log K이므로 이 값으로 나눠 0과 1 사이로 맞춘다.

나누는 상수는 순위를 바꾸지 않지만 고정된 threshold를 사용하는 방법에는 영향을 준다. K = 2에서 나누지 않은 entropy의 최댓값은 0.693이다. GMM의 입력으로 공개된 표에서 LIDC의 값은 log 2로 나누기 전의 값이고, T가 0.7 이상인 ATA는 모든 이미지에서 0이다.

### 집계 방법의 정의

이미지의 pixel 수를 N, 내림차순으로 정렬한 j번째 값을 $$u_{(j)}$$라고 쓴다.

$$
\begin{aligned}
\mathrm{AVG}&=\frac1N\sum_{i}u_i, &
\mathrm{PLM}_s&=\max_{P}\frac{1}{s^2}\sum_{i\in P}u_i,\\
\mathrm{ATA}_T&=\frac{\sum_i u_i\,\mathbb 1[u_i\gt T]}{\sum_i\mathbb 1[u_i\gt T]}, &
\mathrm{AQA}_q&=\frac{1}{(1-q)N}\sum_{j=1}^{(1-q)N}u_{(j)}
\end{aligned}
$$

AVG는 전체 평균, PLM은 s×s patch 평균의 최댓값, ATA는 T보다 큰 값의 평균(없으면 0), AQA는 상위 1 − q 비율의 평균이다. 예측 mask를 사용하는 방법은 세 가지다. 클래스 c로 예측된 pixel의 수를 $$A_c$$, 그 pixel들의 평균을 $$\alpha_c$$, 예측에 나타난 전경 클래스의 수를 $$K_F$$라고 하면 다음과 같다. 합에서 배경은 제외한다.

$$
\mathrm{BCA}=\frac{1}{K_F}\sum_{c}\alpha_c,\qquad
\mathrm{ICA}=\frac{\sum_c A_c\,\alpha_c}{\sum_c A_c},\qquad
\mathrm{QFR}=\mathrm{AQA}_{1-q_{FG}},\quad q_{FG}=\frac{\sum_c A_c}{N}
$$

BCA는 클래스마다 같은 가중치를, ICA는 면적에 비례하는 가중치를 사용한다. $$A_c\alpha_c$$는 클래스 c의 불확실도 합이므로 ICA는 전경으로 예측된 모든 pixel의 평균이다. QFR은 예측 전경과 같은 수의 pixel을 불확실도가 큰 순서로 골라 평균한다. 같은 수의 pixel을 고르는 방법 중 평균이 가장 큰 방법이므로 항상 QFR ≥ ICA이고, 전경이 한 클래스이면 BCA = ICA다.

### 성질 비교 (식 1, 2, Table A.1)

| 방법 | 파라미터 없음 | 단조성 | 배경 비율과 무관 | 국소성 |
|---|---|---|---|---|
| AVG | O | O | X | X |
| ATA | X | X | O | X |
| AQA | X | O | X | X |
| PLM | X | O | O | O |
| 클래스 평균 | X | O | 조건부 | X |

단조성은 모든 pixel에서 $$u_i\le v_i$$이면 $$f(U)\le f(V)$$라는 성질이다. 식 1과 식 2는 AVG와 클래스 평균에 대한 증명으로, pixel마다 성립하는 부등식을 양의 가중치로 더한 것이다. 클래스 평균의 증명은 두 map의 예측 mask가 같다는 조건이 필요하다. 배경 비율에 대한 성질은 불확실도가 0인 배경을 잘라내도 점수가 그대로인지를 나타내고, 클래스 평균은 배경의 불확실도가 낮을 때 성립한다.

### ATA의 변화율

논문은 3×3 map의 예시로 ATA가 단조가 아님을 보인다. 어떤 분포에서 작아지는지는 미분으로 구할 수 있다. 불확실도의 밀도를 p, T를 넘는 비율을 $$\bar F(T)$$, T를 넘은 값의 평균을 m(T)로 쓴다. 모든 값이 Δ만큼 커지면 ATA는 $$\Delta+m(T-\Delta)$$가 되고, 변화율은 다음과 같다.

$$
\left.\frac{d\,\mathrm{ATA}_T}{d\Delta}\right\vert_{\Delta=0}
=1-m'(T)=1-\frac{p(T)}{\bar F(T)}\big(m(T)-T\big)=-e'(T),\qquad e(T)=m(T)-T
$$

e(T)는 T를 넘은 값들의 평균 초과량이다. T를 올릴 때 e(T)가 작아지는 분포에서는 ATA가 커지고, e(T)가 커지는 분포에서는 ATA가 작아진다. T = 0.3에서 계산한 값이며, 유한 차분으로 구한 값과 일치했다.

| 분포 | e(T) | 변화율 |
|---|---|---|
| [0, 1] 균등분포 | (1 − T) / 2 | 0.5 |
| 밀도가 2(1 − x)인 분포 | (1 − T) / 3 | 0.333 |
| 지수분포 | 상수 | 0 |
| Pareto 분포 (지수 3) | T / 2 | −0.5 |

네 pixel의 값이 0.20, 0.28, 0.60, 0.80이고 T = 0.3이면 ATA는 0.70이다. 모든 값에 0.05를 더하면 0.33이 새로 포함되어 0.61로 작아진다.

논문은 ATA의 OoD detection 성능이 낮은 이유를 단조성이 없기 때문으로 추정한다. 실제 map에서는 이런 경우가 많지 않았다. 뒤에서 사용하는 DeepLabV3의 entropy map 가운데 0.3을 넘는 값이 있는 351장에 0.05를 더하면 96%에서 ATA가 커졌다. 단조성과 별개로, ATA는 T를 넘은 영역의 넓이를 점수에 반영하지 않는다.

### AQA와 CVaR

AQA는 금융에서 사용하는 CVaR(conditional value at risk)와 같은 식이고, 다음의 최소화 문제로 쓸 수 있다.

$$
\mathrm{AQA}_q=\min_{t}\left\{t+\frac{1}{(1-q)N}\sum_{i=1}^{N}\max(u_i-t,\,0)\right\}
$$

중괄호 안의 식은 모든 $$u_i$$에 대해 감소하지 않는 함수이므로 최솟값도 감소하지 않는다. 정렬된 값을 비교한 논문의 증명과 같은 결론이다. 불확실한 pixel의 비율 a가 1 − q 이하이고 나머지가 0이면, 상위 1 − q에 불확실한 pixel이 모두 들어간다.

$$
a\le 1-q\quad\Rightarrow\quad\mathrm{AQA}_q=\frac{\mathrm{AVG}}{1-q}
$$

이때 AQA의 순위는 AVG의 순위와 같다. 공개된 점수에서 AQA × (1 − q) / AVG의 중앙값과, AQA와 AVG의 Spearman 상관계수를 계산했다.

| 데이터셋 | q = 0.5 | q = 0.7 | q = 0.9 |
|---|---|---|---|
| LIDC-Mal | 1.000 / 1.000 | 1.000 / 1.000 | 0.999 / 1.000 |
| LIDC-Tex | 1.000 / 1.000 | 1.000 / 1.000 | 0.999 / 1.000 |
| WEED-Hand | 0.959 / 0.999 | 0.904 / 0.997 | 0.740 / 0.979 |
| LIZ-IG | 0.983 / 1.000 | 0.871 / 0.992 | 0.375 / 0.927 |
| ARC-Nuc | 0.962 / 0.997 | 0.860 / 0.991 | 0.438 / 0.967 |
| WORM-Pro | 0.892 / 0.997 | 0.819 / 0.993 | 0.656 / 0.981 |
| WORM-Nem | 0.887 / 0.994 | 0.818 / 0.979 | 0.670 / 0.924 |
| LIZ-SG | 0.816 / 0.948 | 0.582 / 0.745 | 0.245 / 0.496 |
| ARC-BC | 0.763 / 0.950 | 0.541 / 0.945 | 0.225 / 0.838 |
| CAR-CS | 0.749 / 0.872 | 0.535 / 0.837 | 0.248 / 0.619 |

10개 데이터셋 중 7개는 q = 0.7까지 AVG와의 상관계수가 0.97 이상이다. Table C.1a에서 LIDC의 AVG와 AQA 세 가지의 AUROC가 0.95~0.96과 0.50으로 거의 같은 이유도 이것이다.

구현에서는 같은 값이 많은 경우를 확인해야 한다. 공개 라이브러리는 `np.quantile`로 구한 값 이상인 pixel을 모두 평균한다. 값이 (0.1, 0.2, 0.5, 0.9)이고 q = 0.5이면 상위 두 개의 평균인 0.70이 나온다. 앞의 두 값만 0.5로 커진 (0.5, 0.5, 0.5, 0.9)에서는 기준값이 0.5가 되어 네 개가 모두 선택되고 결과가 0.60으로 작아진다. 식으로 정의한 AQA는 단조이지만 이 구현은 단조가 아니다. 0이 많은 map에서는 전체 pixel이 선택되어 결과가 AVG가 된다. DeepLabV3의 map 1,839장을 8bit로 바꾸면 q = 0.6에서 393장이 여기에 해당했다.

### 물체의 크기와 집계 점수

Failure detection에서는 점수의 순서가 위험 1 − Dice의 순서와 비슷해야 한다. 반지름이 r인 원형 물체의 경계에 폭 w, 높이 u의 불확실한 띠가 있고 나머지는 0이라고 가정한다. 정답의 경계가 예측과 δ만큼 어긋나면 위험은 다음과 같다.

$$
1-\mathrm{Dice}=\frac{2x+x^2}{2+2x+x^2}\approx x,\qquad x=\frac{\delta}{r}
$$

띠의 넓이는 2πrw이고 절반이 예측 mask 안에 있다. w와 δ가 r보다 작고 patch의 크기 s가 w보다 크면 집계 점수는 다음과 같다.

$$
\mathrm{AVG}=\frac{2\pi r\,wu}{N},\qquad
\mathrm{ICA}\approx\frac{wu}{r},\qquad
\mathrm{QFR}\approx\frac{2wu}{r},\qquad
\mathrm{PLM}_s\approx\frac{\sqrt2\,wu}{s},\qquad
\mathrm{ATA}=u
$$

위험은 물체가 작을수록 크다. ICA와 QFR은 같은 방향으로 변하고, AVG와 AQA는 반대 방향으로 변한다. PLM은 띠가 patch의 대각선을 지나는 위치에서 가장 크고 r이 patch보다 크면 거의 일정하다. ATA는 크기와 무관하다. 512×512 map에서 w = 4, u = 0.6, δ = 2로 직접 만들어 계산한 값이다. 세 값은 설명을 위해 임의로 정했다.

| r | 1 − Dice | AVG | AQA (q = 0.75) | ICA | QFR | PLM (s = 40) | ATA |
|---|---|---|---|---|---|---|---|
| 25 | 0.086 | 0.0014 | 0.0057 | 0.095 | 0.191 | 0.100 | 0.6 |
| 50 | 0.042 | 0.0029 | 0.0115 | 0.048 | 0.096 | 0.087 | 0.6 |
| 100 | 0.020 | 0.0058 | 0.0230 | 0.024 | 0.048 | 0.084 | 0.6 |
| 180 | 0.011 | 0.0104 | 0.0414 | 0.013 | 0.027 | 0.083 | 0.6 |

모형에서 QFR은 ICA의 두 배다. 공개된 점수에서 QFR/ICA의 중앙값은 LIDC-Mal이 1.81, LIDC-Tex가 1.97, WORM의 두 데이터셋이 1.55와 1.44다. 위험과의 Spearman 상관계수도 같은 경향을 보인다. 클래스 평균은 뒤에서 설명하는 오류를 고친 BCA다.

| 데이터셋 | AVG | QFR | 클래스 평균 |
|---|---|---|---|
| LIZ-IG | −0.52 | −0.03 | −0.02 |
| LIZ-SG | −0.43 | −0.05 | −0.09 |
| WEED-Hand | −0.24 | 0.18 | 0.11 |
| WORM-Pro | −0.03 | 0.59 | 0.44 |
| LIDC-Tex | 0.05 | 0.39 | 0.37 |
| WORM-Nem | 0.13 | 0.48 | 0.45 |
| ARC-Nuc | 0.17 | 0.60 | 0.59 |
| CAR-CS | 0.37 | 0.30 | 0.71 |
| LIDC-Mal | 0.45 | 0.61 | 0.41 |

AVG의 상관계수는 네 데이터셋에서 음수다. 불확실도가 높은 이미지를 먼저 확인한다는 failure detection의 전제가 성립하지 않는 경우다.

## 공간 점수 (Section 3.3, Supp. B)

### Spatial mass ratio

$$
\mathrm{SMR}(U)=\frac{\sum_i u_i\,w_i}{\sum_i u_i}
$$

$$w_i$$는 pixel i를 중심으로 한 3×3 window에서 계산하는 0과 1 사이의 값이다. Moran's I를 사용하면 MOR, 기울기가 threshold 0.2를 넘는 pixel의 비율을 사용하면 EDS, 네 구간으로 나눈 histogram의 entropy를 사용하면 ENT가 된다. SMR은 불확실도를 가중치로 한 $$w_i$$의 평균이다.

### MOR의 상한

Window 안의 값에서 평균을 뺀 벡터를 z, 상하좌우로 인접한 pixel을 1로 표시한 행렬을 W로 쓴다. 3×3 window에서 W의 원소를 모두 더하면 24다.

$$
I=\frac{9}{24}\,\frac{z^{\top}Wz}{z^{\top}z}\le\frac{9}{24}\,\lambda_{\max}=\frac{9\sqrt2}{24}\approx 0.530
$$

$$\lambda_{\max}$$는 합이 0인 벡터로 제한했을 때 $$z^{\top}Wz/z^{\top}z$$의 최댓값이다. W의 고윳값은 $$2\cos(a\pi/4)+2\cos(b\pi/4)$$ (a, b = 1, 2, 3)이다. 가장 큰 2√2의 고유벡터는 모든 원소의 부호가 같아 합이 0이 될 수 없고, 제한된 최댓값은 √2다. 수치 계산으로도 확인했다.

음수는 0으로 자르고, 공개 코드는 값이 모두 같은 window를 1로 처리한다. 그래서 MOR은 값이 일정한 영역이 없으면 0.53을 넘지 못한다. 공개된 표 전체에서 MOR의 최댓값은 0.47이다. Window의 모양에 따른 값은 다음과 같다.

| Window 안의 모양 | I |
|---|---|
| 일정한 기울기 | 0.500 |
| 계단 모양의 경계 | 0.375 |
| 폭이 1 pixel인 선 | 0 |
| 고립된 pixel 하나 | −0.25 (0으로 처리) |
| 독립적인 noise | 평균 −0.125, 0으로 자른 뒤 평균 0.040 |

논문은 MOR이 0에 가까우면 noise로 해석한다. 그러나 폭이 1 pixel인 경계에서도 0이 된다. LIDC는 64×64 이미지이고, Figure 2의 예시에서 불확실도는 결절의 경계를 따라 얇은 고리 모양으로 나타난다. 64×64 map에 반지름 4.7 pixel의 고리를 직접 그려 계산하면 폭이 1 pixel일 때 MOR은 0.006, 3 pixel일 때 0.37이다. LIDC의 MOR 중앙값이 ID에서 0.03인 것은 noise보다 얇은 경계의 영향으로 해석하는 편이 자연스럽다.

### EDS와 해상도

공개 코드는 정규화하지 않은 Sobel filter를 3×3 window에 적용한다. 일정한 기울기의 면에서는 pixel당 변화가 0.025를 넘으면 가운데 열이, 0.05를 넘으면 window 전체가 edge로 계산된다. Threshold가 pixel당 변화량이므로 EDS는 map의 해상도와 값의 크기에 따라 달라진다. DeepLabV3의 entropy map 160장을 보간해 계산한 중앙값이다.

| Map | EDS | MOR |
|---|---|---|
| 129×129 | 0.170 | 0.432 |
| 172×172 | 0.108 | 0.449 |
| 257×257 (원본) | 0.051 | 0.461 |
| 514×514 | 0.007 | 0.484 |
| 257×257, 모든 값을 절반으로 | 0.009 | 0.461 |

MOR은 $$U$$를 $$aU+b$$로 바꿔도 window마다 같은 값이 나오므로 거의 변하지 않는다. EDS는 한 변을 0.67배로 줄이면 두 배가 된다.

이 차이는 CAR-CS의 결과를 해석할 때 필요하다. 논문 본문은 Cityscapes의 불확실도가 흐릿해서 EDS가 낮다고 설명하지만, Figure 2와 공개된 표에서는 반대다. EDS의 중앙값은 GTA가 0.18, Cityscapes가 0.41이고, EDS 하나로 계산한 AUROC가 0.999다. 논문에 적힌 해상도는 GTA가 1914×1052, Cityscapes가 1280×720이며, 두 map을 같은 크기로 맞췄다는 설명은 없다. 해상도의 차이가 이 분리에 일부 포함되었을 가능성이 있다. 논문에 없는 추정이고, 저장소에 원본 map이 없어 확인하지 못했다.

## Meta aggregator (Section 3.4, Supp. G)

### GMM 점수 (식 10~12)

$$
p_{\mathrm{GMM}}(f_U)=\sum_{k=1}^{K}\pi_k\,\mathcal N(f_U;\,\mu_k,\Sigma_k),\qquad
\sum_{k=1}^{K}\pi_k=1,\qquad
f_{\mathrm{meta}}(U)=-\ln p_{\mathrm{GMM}}(f_U)
$$

$$f_U$$는 한 map에서 계산한 여러 집계 점수를 묶어 표준화한 벡터다. ID 이미지의 절반으로 GMM을 학습하고, 나머지 ID와 OoD에 대해 점수를 계산한다. 점수가 클수록 ID의 분포에서 먼 이미지다. 입력에 따라 GMM-Int(기존 집계 점수 13개), GMM-Spa(공간 점수 3개), GMM-All(16개)로 구분한다.

### BIC로 정한 성분 수

성분의 수 K는 BIC로 정한다. ID 이미지가 25장이면 표본이 차원에 비해 적어 성분의 공분산이 특이 행렬이 되고, 이때 BIC가 고르는 K를 계산으로 구할 수 있다.

성분 하나에 표본이 n/K개씩 들어가면 p차원 중 p − n/K + 1개의 방향에서 분산이 0이다. 여기에 공분산이 특이 행렬이 되지 않도록 더하는 값 ε만 남고, 이 방향마다 표본 하나의 log-likelihood가 $$\tfrac12\ln(1/\varepsilon)$$만큼 커진다. 코드의 ε은 1e-6이므로 6.9다. 이 증가량의 합에서 BIC의 벌점을 뺀 값은 다음과 같다.

$$
J(K)=\frac n2\,\max\!\Big(p-\frac nK+1,\;0\Big)\ln\frac1\varepsilon-\frac K2\Big(\frac{p(p+3)}{2}+1\Big)\ln n
$$

J(K)에는 데이터의 값이 들어가지 않는다. 이 식이 고르는 K를 표준정규분포에서 뽑은 난수와 공개된 점수에서 BIC로 고른 K와 비교했다. 탐색 범위는 코드와 같은 1~11이다.

| n | p | J(K)로 계산한 K | 난수에서 고른 K (5회) | 공개된 점수에서 고른 K |
|---|---|---|---|---|
| 25 | 3 | 11 | 11, 11, 11, 11, 11 | 네 데이터셋 모두 11 |
| 26 | 3 | 11 | 11, 11, 11, 9, 11 | WEED-Hand 11 |
| 25 | 18 | 4 | 4, 3, 4, 4, 4 | 네 데이터셋 모두 3 |
| 25 | 21 | 3 | 3, 3, 3, 3, 4 | 네 데이터셋 모두 3 |

p가 18과 21인 것은 공개 코드가 표의 열 18개를 모두 사용하기 때문이다. 표본이 25장인 GMM-Spa는 탐색 범위의 상한인 Gaussian 11개로 맞춰지며, 성분 하나의 표본이 평균 2.3장이다. 난수에서도 같거나 비슷한 K가 선택되므로 이 값은 ID 데이터의 구조를 나타내지 않는다.

공분산을 단위행렬 방향으로 축소해 추정하는 Ledoit-Wolf 방법으로 Gaussian 하나를 맞춘 결과와 비교했다. 공개된 점수와 분할을 그대로 사용했다. 같은 설정으로 다시 학습한 GMM의 AUROC는 27개 중 25개가 논문의 값과 0.03 이내였다. 가장 큰 차이는 0.05다. 표는 CAR-CS를 제외한 9개 데이터셋의 평균이다.

| 입력 | GMM | Gaussian 하나 |
|---|---|---|
| GMM-Int | 0.788 | 0.804 |
| GMM-Spa | 0.725 | 0.752 |
| GMM-All | 0.800 | 0.812 |

ID 이미지가 25~26장인 다섯 데이터셋에서 GMM-Spa의 평균은 0.848에서 0.917로 높아진다. 데이터셋에 따라 낮아지는 경우도 있으며, LIZ-IG의 GMM-Spa는 0.49에서 0.35가 된다. Failure detection의 E-AURC는 이미지를 정확히 대응시킬 수 있는 여섯 데이터셋에서 GMM-All이 0.070, Gaussian 하나가 0.076이다. 이 규모의 데이터에서는 성분 수를 정하고 EM으로 학습하는 과정이 성능에 크게 기여하지 않는다.

### 거리 점수의 AUROC

GMM 점수는 ID의 중심에서 떨어진 정도를 나타내고, 불확실도가 커졌는지 작아졌는지는 구분하지 않는다. 1차원에서 표준화한 ID의 점수가 $$X_{\mathrm{in}}\sim\mathcal N(0,1)$$, OoD의 점수가 $$X_{\mathrm{out}}\sim\mathcal N(\mu,\sigma^2)$$이면 점수를 그대로 사용한 AUROC와 거리를 사용한 AUROC는 다음과 같다.

$$
\begin{aligned}
A_1&=P(X_{\mathrm{out}}\gt X_{\mathrm{in}})=\Phi(h),\qquad h=\frac{\mu}{\sqrt{1+\sigma^2}},\\
A_2&=P(\lvert X_{\mathrm{out}}\rvert\gt\lvert X_{\mathrm{in}}\rvert)=\Phi_2(h,h;\rho)+\Phi_2(-h,-h;\rho),\qquad \rho=\frac{\sigma^2-1}{\sigma^2+1}
\end{aligned}
$$

두 번째 식은 $$\lvert X_{\mathrm{out}}\rvert\gt\lvert X_{\mathrm{in}}\rvert$$가 $$(X_{\mathrm{out}}-X_{\mathrm{in}})(X_{\mathrm{out}}+X_{\mathrm{in}})\gt0$$과 같다는 점에서 나온다. 두 인자는 평균이 μ, 분산이 $$1+\sigma^2$$, 상관계수가 ρ인 정규분포이고, $$\Phi_2$$는 이변량 정규분포의 누적분포함수다. μ = 0이면 $$A_2=\tfrac2\pi\arctan\sigma$$로 정리된다. 표본 100만 개씩의 계산과 0.001 이내로 일치했다.

| μ | σ | 그대로 사용 A₁ | 거리 사용 A₂ |
|---|---|---|---|
| 0 | 0.5 | 0.500 | 0.295 |
| 0.5 | 0.5 | 0.673 | 0.409 |
| 1 | 0.5 | 0.814 | 0.636 |
| 2 | 0.5 | 0.963 | 0.926 |
| 0 | 2 | 0.500 | 0.705 |

OoD의 분포가 ID보다 좁고 중심에서 크게 벗어나지 않으면 A₂는 0.5보다 작다. LIZ의 두 데이터셋이 이 조건에 해당한다. 21개 특징 모두에서 OoD의 표준편차가 ID보다 작고, 그 비의 중앙값은 LIZ-IG가 0.50, LIZ-SG가 0.57이다. 중심이 이동한 거리의 중앙값은 0.51과 0.39다. AVG는 두 데이터셋 모두 1.02만큼 커졌으므로 A₁은 0.79와 0.81로 계산되고, 논문의 AUROC는 0.77과 0.79다. 같은 이미지에서 GMM-All의 AUROC는 0.45와 0.44다.

논문은 특징별 성능이 서로 비슷해서 GMM이 구분을 찾지 못한다고 추정했다. 위의 계산은 ID의 분포가 더 넓고 점수가 방향을 구분하지 않는다는 조건만으로도 같은 결과가 나온다는 것을 보여 준다.

반대로 OoD의 불확실도가 낮아지는 데이터셋에서는 거리 점수가 유리하다. WEED-Hand에서 AVG의 AUROC는 0.33이고 GMM-All은 0.95다. 이 이득이 모두 여러 점수를 합친 결과는 아니다. AVG 하나에 같은 ID 이미지로 구한 평균과 표준편차를 적용해 거리로 바꾸면 WEED-Hand는 0.69, WORM-Nem은 0.49에서 0.85, WORM-Pro는 0.56에서 0.93이 된다. 불확실도가 커지는 LIZ-IG에서는 같은 변환으로 0.78에서 0.60으로 낮아진다.

## 평가 지표 (Supp. E, 식 3~7)

$$
s=1-\mathrm{Dice},\qquad
R(\rho)=\frac{\sum_l s_l\,\mathbb 1[g_l\ge\rho]}{\sum_l\mathbb 1[g_l\ge\rho]},\qquad
C(\rho)=\frac1L\sum_l\mathbb 1[g_l\ge\rho]
$$

$$g_l=-f(U_l)$$은 이미지 l의 confidence이고, L은 여기에서 이미지의 수다. C는 불확실도가 낮은 이미지부터 남긴 비율(coverage), R은 남은 이미지의 평균 위험(selective risk)이다.

$$
\mathrm{AURC}=\sum_r\big(C_r-C_{r-1}\big)\,\frac{R_r+R_{r-1}}{2},\qquad
\text{E-AURC}=\mathrm{AURC}-\mathrm{AURC}^{*}
$$

$$\mathrm{AURC}^{*}$$는 위험이 낮은 순서로 정확히 정렬했을 때의 값이다. 0에 가까울수록 이상적인 순서에 가깝다.

논문의 표에는 무작위 순서의 값이 없다. 순서가 위험과 무관하면 어느 coverage에서도 남은 이미지의 평균 위험의 기댓값은 전체 평균 $$\bar s$$이므로, 무작위 순서의 E-AURC는 $$\bar s-\mathrm{AURC}^{*}$$다. LIZ-IG에서는 0.560 − 0.386 = 0.174이고, 무작위 순서 200번의 평균은 0.172였다.

## 실험 결과

### 전체 결과 (Table C.1)

AUROC는 클수록, E-AURC와 순위는 작을수록 좋다. 평균 순위는 논문의 값이고, 나머지 평균은 표의 값으로 계산했다.

| 방법 | AUROC 평균 | AUROC 평균 순위 | E-AURC 평균 | E-AURC 평균 순위 |
|---|---|---|---|---|
| GMM-All | 0.818 | 5.2 | 0.087 | 4.2 |
| BCA | 0.745 | 5.2 | 0.132 | 6.7 |
| ICA | 0.725 | 5.9 | 0.157 | 10.7 |
| GMM-Int | 0.780 | 6.0 | 0.093 | 5.4 |
| QFR | 0.694 | 6.6 | 0.103 | 3.4 |
| GMM-Spa | 0.752 | 7.1 | 0.100 | 6.0 |
| PLM 20 | 0.642 | 9.2 | 0.146 | 8.5 |
| AVG | 0.626 | 9.8 | 0.164 | 11.9 |
| ATA (T = 0.5) | 0.548 | 11.1 | 0.141 | 8.1 |

가장 좋은 방법은 데이터셋마다 다르다. OoD detection의 AUROC는 다음과 같다.

| 데이터셋 | AVG | BCA | QFR | GMM-All |
|---|---|---|---|---|
| ARC-BC | 0.50 | 0.72 | 0.62 | 0.84 |
| ARC-Nuc | 0.64 | 0.79 | 0.86 | 0.87 |
| CAR-CS | 0.74 | 0.89 | 0.62 | 1.00 |
| LIDC-Mal | 0.95 | 0.57 | 0.54 | 0.86 |
| LIDC-Tex | 0.50 | 0.82 | 0.89 | 0.77 |
| LIZ-IG | 0.77 | 0.68 | 0.68 | 0.45 |
| LIZ-SG | 0.79 | 0.68 | 0.57 | 0.44 |
| WEED-Hand | 0.33 | 0.58 | 0.58 | 0.95 |
| WORM-Nem | 0.48 | 0.77 | 0.67 | 1.00 |
| WORM-Pro | 0.56 | 0.95 | 0.91 | 1.00 |

LIDC-Mal에서는 네 방법 중 AVG가 가장 높다. 논문은 악성 결절이 크고 내부의 불확실도도 높기 때문이라고 설명한다. 앞의 식에서도 AVG는 r에 비례하고 ICA와 QFR은 r에 반비례하므로, 물체가 커지는 변화에서는 AVG가 유리하다. OoD detection과 failure detection에서 필요한 집계 방법이 서로 다를 수 있다는 예다.

### Failure detection의 클래스 평균 재계산

논문은 모든 클래스 평균에서 배경을 제외한다고 설명한다. 공개 코드의 failure detection 부분은 클래스 평균을 `method(map, param, True)`로 호출한다. 이 함수의 인자는 차례로 map, 클래스를 제외할지의 여부, 제외할 클래스의 번호다. 세 번째 인자로 들어간 `True`는 Python에서 1과 같으므로, 배경인 0번이 아니라 1번 클래스가 제외된다. 이진 segmentation에서 1번 클래스는 전경이다. OoD detection의 코드는 이 인자를 바르게 전달한다.

공개된 이미지별 점수에서도 확인된다. 이진 데이터셋 네 개에서 failure detection 표의 클래스 평균은 98~100%의 이미지에서 AVG보다 작다. LIDC-Mal의 중앙값은 failure detection 표가 0.0034, AVG가 0.0072이고, OoD detection 표에서는 0.193이다.

OoD detection 표의 값을 사용해 E-AURC를 다시 계산했다. 예측에 전경이 없는 이미지는 클래스 평균이 0이 되어 가장 확실한 예측으로 분류된다. 이런 이미지의 점수를 불확실도의 최댓값으로 바꾼 결과를 "전경, 보정" 열에 적었다.

| 데이터셋 | 무작위 | AVG | BCA (공개) | BCA (전경) | BCA (전경, 보정) | QFR | GMM-All |
|---|---|---|---|---|---|---|---|
| ARC-Nuc | 0.045 | 0.030 | 0.022 | 0.012 | 0.012 | 0.012 | 0.022 |
| CAR-CS | 0.103 | 0.063 | 0.042 | 0.033 | 0.033 | 0.060 | 0.052 |
| LIDC-Mal | 0.150 | 0.095 | 0.063 | 0.138 | 0.059 | 0.047 | 0.072 |
| LIDC-Tex | 0.110 | 0.137 | 0.123 | 0.091 | 0.057 | 0.081 | 0.069 |
| LIZ-IG | 0.172 | 0.323 | 0.295 | 0.250 | 0.224 | 0.254 | 0.161 |
| LIZ-SG | 0.224 | 0.358 | 0.333 | 0.296 | 0.273 | 0.268 | 0.206 |
| WEED-Hand | 0.235 | 0.307 | 0.195 | 0.189 | 0.123 | 0.153 | 0.077 |
| WORM-Nem | 0.130 | 0.091 | 0.100 | 0.040 | 0.040 | 0.037 | 0.093 |
| WORM-Pro | 0.116 | 0.114 | 0.090 | 0.047 | 0.047 | 0.036 | 0.057 |
| 평균 | 0.143 | 0.169 | 0.140 | 0.122 | 0.097 | 0.105 | 0.090 |

전경으로 고치면 9개 중 8개 데이터셋에서 값이 낮아진다. LIDC-Mal은 0.063에서 0.138로 높아지는데, 예측에 전경이 없는 3장 때문이다. 이 3장을 보정하면 0.059가 된다. 보정까지 적용한 클래스 평균은 평균 0.097로 QFR의 0.105보다 낮다.

논문은 ICA의 순위가 낮은 원인을 작은 물체에서 자주 생기는 segmentation 오류로 설명한다. 전경으로 고친 ICA의 평균은 0.126이고 BCA는 0.122다. 두 방법의 차이는 거의 없어지므로, ICA의 순위가 낮은 주된 원인은 물체의 크기가 아니라 제외할 클래스가 바뀐 계산이다.

무작위 순서와 비교하면 AVG는 LIDC-Tex, LIZ-IG, LIZ-SG, WEED-Hand에서 무작위보다 나쁘다. LIZ의 두 데이터셋에서는 집계 점수 하나만 사용하는 방법이 모두 무작위보다 나쁘고, GMM-All은 0.161과 0.206으로 무작위의 0.172와 0.224보다 조금 낮다. LIZ에서 GMM-All이 가장 좋다는 결과는 failure detection에 사용할 수 있는 수준이라는 뜻이 아니다.

### 통계 검정의 단위

논문은 데이터셋마다 500번 bootstrap한 값을 10개 데이터셋에 걸쳐 모으고 Wilcoxon signed-rank test를 적용했다. Failure detection에서 QFR이 다른 모든 방법보다 유의하게 좋다고(p < 0.001) 적었다.

Bootstrap 표본은 같은 이미지를 다시 뽑은 것이므로 서로 독립인 자료가 아니다. 이런 값을 모아 검정하면 재표본의 수를 늘리는 것만으로 p가 작아진다. ARC-BC를 제외한 공개 점수로 QFR과 GMM-Int의 순위를 비교하면 p는 데이터셋마다 2번 뽑았을 때 0.051, 20번 뽑았을 때 1e-5, 200번 뽑았을 때 5e-38이다. 비교하는 값에 따라 방향도 달라진다. QFR과 GMM-All은 순위로 비교하면 QFR이 유의하게 좋고(p = 6.5e-10), E-AURC로 비교하면 GMM-All이 유의하게 좋다.

데이터셋 하나를 표본 하나로 보고 Table C.1의 값으로 다시 검정했다. 표본이 10개일 때 가능한 가장 작은 p는 1/1024다.

| 비교 | 과제 | 승 / 무 / 패 | 단측 p |
|---|---|---|---|
| BCA와 AVG | OoD detection | 7 / 0 / 3 | 0.062 |
| GMM-All과 AVG | OoD detection | 7 / 0 / 3 | 0.080 |
| GMM-All과 BCA | OoD detection | 7 / 0 / 3 | 0.138 |
| QFR과 AVG | Failure detection | 10 / 0 / 0 | 0.001 |
| GMM-All과 AVG | Failure detection | 9 / 1 / 0 | 0.002 |
| QFR과 GMM-All | Failure detection | 5 / 0 / 5 | 0.688 |

Failure detection에서 AVG가 좋지 않다는 결론은 데이터셋 단위로도 유지된다. OoD detection에서 상위 방법과 AVG의 차이, failure detection에서 QFR과 GMM-All의 순서는 10개 데이터셋으로 확정하기 어렵다.

## Ablation Study

입력의 구성은 AUROC 평균이 GMM-Int 0.780, GMM-Spa 0.752, GMM-All 0.818이고, E-AURC 평균이 0.093, 0.100, 0.087이다. 두 과제 모두 공간 점수와 기존 점수를 합친 경우가 가장 좋다. 특징을 하나씩 제외하는 실험에서는 대부분의 데이터셋에서 변화가 작다. CAR-CS의 성능은 EDS로 거의 설명된다고 논문도 적었다.

집계 방법의 파라미터는 순위에 큰 영향을 주지 않는다. AUROC 평균은 PLM이 patch 10, 20, 50에서 0.644, 0.642, 0.642이고, ATA가 T = 0.3, 0.5, 0.7에서 0.537, 0.548, 0.513이다.

불확실도를 계산하는 방법도 바꿔 비교했다. Dropout 대신 maximum softmax probability를 사용하면 OoD detection에서 AVG의 순위가 12위에서 7위로 올라간다. Test-time augmentation은 네 데이터셋에서만 비교했고, 평균 순위는 QFR 4.5, BCA와 GMM-All 5.0이다.

ARC에서 변화의 세기를 단계적으로 높이면 AVG는 거의 모든 이미지에서 커진다. GMM 점수가 커지는 비율은 ARC-Nuc에서 0.94, ARC-BC에서 0.84다. 변화 전후의 구분은 GMM 점수가 더 뚜렷하다고 논문은 설명한다. 변화의 유무를 판정하는 용도와 세기를 추적하는 용도에 적합한 점수가 다를 수 있다.

## 한계와 의문점

### 논문과 공개 코드의 차이

| 항목 | 논문 | 공개 코드와 표 |
|---|---|---|
| Failure detection의 BCA, ICA | 배경 제외 | 1번 클래스 제외 |
| AQA .60, AQA .75 | q = 0.60, 0.75 | q = 0.5, 0.7 |
| PLM 50 | 50×50 patch | 40×40 patch |
| GMM-Int의 입력 | 13개 | 표의 열 18개 |
| GMM 학습 | BIC로 고른 GMM 하나 | p²/n이 0.5보다 크면 bootstrap으로 학습한 GMM 20개의 평균 |
| 공분산에 더하는 값 | 언급 없음 | 상수 0.01을 정의했지만 전달하지 않아 1e-6 |

AQA와 PLM의 파라미터는 코드뿐 아니라 값으로도 확인했다. WORM, WEED-Hand, LIDC-Mal, CAR-CS의 표에서 `AQA 0.60`, `AQA 0.75`, `PLM 50` 열은 각각 q = 0.5, q = 0.7, 40×40 patch로 계산한 열과 일치한다. 공분산에 0.01을 더하면 ID 이미지가 25~26장인 다섯 데이터셋 모두에서 K = 1이 선택된다.

### 예측에 전경이 없는 이미지

Failure detection을 다시 계산한 9개 데이터셋 중 5개에 예측 전경이 없는 이미지가 있다. LIDC-Mal 3장, LIDC-Tex 1장, WEED-Hand 9장, LIZ-IG와 LIZ-SG 각각 10장이고, 평균 위험은 모두 0.96보다 크다. 물체를 전혀 찾지 못한 경우이므로 가장 먼저 확인해야 하지만, 논문에는 이 경우의 처리 방법이 없다.

공개 코드에서 클래스 평균은 0을, QFR은 불확실도의 최댓값을 반환한다. 이 규칙이 결과에 주는 영향이 작지 않다. QFR도 0을 반환하도록 바꾸면 E-AURC가 LIDC-Mal은 0.047에서 0.127, WEED-Hand는 0.153에서 0.200으로 높아진다. QFR과 클래스 평균의 차이에는 집계 방식과 예외 처리의 영향이 섞여 있다.

### ID 이미지를 사용하는 조건

GMM 점수를 계산하려면 ID 이미지의 불확실도 map을 미리 모아 두어야 한다. 나머지 방법은 이미지 한 장으로 계산된다. 논문의 비교에서는 GMM만 이 정보를 사용했다. 앞에서 계산한 것처럼 AVG 하나도 같은 ID 이미지로 거리로 바꾸면 AUROC가 크게 달라지므로, 조건을 맞춘 비교가 필요하다.

## 실무 적용 시 고려사항

### 작은 모델로 확인한 결과

Dropout을 사용하지 않는 작은 모델에서도 같은 경향이 나타나는지 확인했다. 모델은 MediaPipe가 배포하는 DeepLabV3(MobileNetV2, 입력 257×257, VOC 20 클래스)이고, COCO val2017의 2,000장을 사용했다. 불확실도는 softmax의 entropy를 log 21로 나눈 값이다. 정답은 COCO panoptic annotation에서 같은 이름의 클래스를 옮겨 만들었다. 위험은 예측이나 정답에 나타난 클래스의 1 − Dice를 평균한 값이고, 둘 다 전경이 없으면 0으로 두었다.

| 방법 | E-AURC | 위험과의 Spearman 상관계수 |
|---|---|---|
| 무작위 | 0.321 | 0 |
| AVG | 0.254 | 0.14 |
| AQA (q = 0.9) | 0.244 | 0.14 |
| ATA (T = 0.3) | 0.243 | 0.19 |
| PLM 20 | 0.214 | 0.21 |
| 클래스 평균, 빈 예측은 0 | 0.198 | 0.41 |
| QFR | 0.169 | 0.46 |
| 클래스 평균, 빈 예측은 최댓값 | 0.152 | 0.48 |

예측 mask를 사용하는 방법이 더 좋고, 빈 예측의 처리에 따라 결과가 크게 달라진다는 점이 같다. 예측에 전경이 없는 이미지는 317장이고, 그중 154장은 정답에도 전경이 없었다. 빈 예측을 모두 가장 위험한 순서로 놓으면 E-AURC가 0.194로 나빠지므로, 최댓값으로 바꾸는 방법이 두 경우를 구분하는 데 더 적합했다. 불확실도가 높은 절반을 제외했을 때 남은 이미지의 평균 위험은 AVG가 0.573, 클래스 평균이 0.475다. 제외하기 전의 평균은 0.634다.

### 구현

위 표의 클래스 평균과 QFR을 계산한 코드다.

```python
import numpy as np

def image_scores(u, pred, bg=0):
    """u: uncertainty map in [0, 1], pred: predicted class map"""
    fg = pred != bg
    k = int(fg.sum())
    if k == 0:                      # no predicted foreground
        m = float(u.max())
        return {"class_avg": m, "top_fg": m, "empty": True}
    cls = [u[pred == c].mean() for c in np.unique(pred[fg])]
    top = np.partition(u.ravel(), -k)[-k:]
    return {"class_avg": float(np.mean(cls)),
            "top_fg": float(top.mean()), "empty": False}
```

QFR은 quantile 값을 기준으로 고르지 않고 정확히 k개를 고른다. 같은 값이 많은 map에서도 선택되는 pixel의 수가 변하지 않는다. `empty`는 따로 집계해 빈 예측의 비율이 평소와 달라졌는지 확인하는 데 사용할 수 있다.

### 방법의 선택

Failure detection에는 전경의 클래스 평균이나 QFR을 먼저 적용하고, 검증 데이터에서 무작위 순서와 AVG보다 E-AURC가 낮은지 확인하는 것이 좋다. 데이터에 물체의 크기 변화가 크면 AVG는 위험과 반대로 움직일 수 있다.

OoD detection에서는 변화의 방향을 아는지가 기준이 된다. 불확실도가 커지는 변화만 찾으면 되는 경우에는 점수를 그대로 사용하는 편이 유리하고, 방향을 모르면 ID 이미지로 구한 거리가 필요하다. ID 이미지가 수십 장이면 GMM보다 축소 추정한 Gaussian 하나가 간단하고 결과도 비슷했다. 거리 점수를 사용할 때는 ID 집합의 분산이 OoD보다 큰지도 확인해야 한다.

불확실도 map은 8bit보다 float16으로 저장하는 편이 안전하다. EDS를 사용한다면 모든 map의 해상도와 정규화 방법을 하나로 맞춰야 한다. 라이브러리 [aggrigator](https://github.com/Kainmueller-Lab/aggrigator)는 MIT 라이선스이며 pip로 설치할 수 있고, [실험 저장소](https://github.com/Kainmueller-Lab/aggrigator_experiments)에는 라이선스 파일이 없다.

## 결론

Better than Average는 segmentation의 불확실도 map을 이미지 점수로 줄이는 방법을 열 개의 데이터셋에서 비교한 논문이다. AVG는 물체의 크기에 비례하고 위험은 크기에 반비례하므로 failure detection의 기본값으로 적합하지 않다. 이 결론은 데이터셋 단위의 검정과 별도로 계산한 작은 모델에서도 유지되었다.

방법 사이의 순위는 다시 확인할 부분이 있다. Failure detection의 클래스 평균은 제외할 클래스가 바뀐 채 계산되었고, 전경으로 고치면 QFR과 비슷한 수준이 된다. QFR과 GMM-All의 우열도 검정의 단위에 따라 달라진다. 전경의 클래스 평균이나 QFR에 빈 예측의 처리 규칙을 더한 방법을 기준으로 두고, ID 이미지를 모을 수 있을 때 거리 점수를 추가로 비교하는 순서가 적절하다.
