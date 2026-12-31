---
layout: post
title: "[논문리뷰] SubspaceAD: Training-Free Few-Shot Anomaly Detection via Subspace Modeling"
date: 2026-06-03 08:02:00 +0900
redirect_from:
  - /논문리뷰/2026/05/17/SubspaceAD/
categories:
  - 논문리뷰
tags:
  - Anomaly Detection
  - Few-Shot Learning
  - Vision Transformer
  - CVPR 2026
excerpt: "SubspaceAD 논문 리뷰. 정상 이미지 1~4장의 DINOv2 feature에 PCA를 적용하고 residual로 이상을 찾는 CVPR 2026 논문으로, 수식 유도와 공개 데이터를 이용한 검증을 함께 정리했다."
math: true
---

> CVPR 2026. [[논문 링크](https://arxiv.org/abs/2602.23013)] [[Github](https://github.com/CLendering/SubspaceAD)]  
> 저자: Camile Lendering, Erkut Akdag, Egor Bondarev (Eindhoven University of Technology)  
> 출판일: 2026년 2월 26일 (arXiv)  
> 리뷰 기준: arXiv v3 (2026년 5월 13일), 공식 저장소 2026년 4월 5일 커밋

## 소개

제조 공정의 외관 검사에서는 불량 이미지를 모으기 어려워 정상 이미지만으로 모델을 만드는 경우가 많다. Few-shot anomaly detection은 그 정상 이미지도 제품마다 1장, 2장, 4장뿐인 조건이다. PatchCore와 AnomalyDINO는 정상 이미지의 patch feature를 모두 저장해 두고(memory bank), test patch마다 가장 가까운 저장 feature까지의 거리를 점수로 쓴다. WinCLIP과 PromptAD는 CLIP의 text prompt를 함께 사용한다.

SubspaceAD는 memory bank와 text prompt를 모두 쓰지 않는다. 고정된 DINOv2-G로 정상 이미지의 patch feature를 추출하고, 이 feature에 PCA를 한 번 적용해 정상 feature가 놓이는 subspace를 구한다. Test patch의 점수는 원래 feature와 subspace로 복원한 feature의 차이, 즉 residual이다. Gradient로 학습하는 과정이 없다.

1-shot 결과는 MVTec-AD에서 image-level AUROC(I-AUROC) 97.1, PRO 94.5이고, VisA에서 93.2와 95.5다 (Table 1). VisA의 I-AUROC는 AnomalyDINO보다 5.8%p 높다.

이 글에서는 식 1~8과 3.5절의 복잡도 식을 풀고 공식 코드를 논문과 대조했다. 논문에 없는 비교는 VisA의 네 category와 공개된 TIPS ViT-B/14 가중치로 직접 구현해 계산했다. Backbone과 해상도가 논문과 다르므로 논문 수치를 재현한 것은 아니다. 확인한 내용은 다음과 같다.

1. τ = 1.00에서 성능이 떨어지는 결과는 anomaly가 residual subspace에 있다는 근거가 되지 않는다. 이때 점수는 정의에 따라 0이다. 직접 계산하면 subspace 안쪽의 점수만으로도 I-AUROC가 78.4로 residual의 80.9에 가깝다.
2. 공식 코드는 논문의 설명과 다른 부분이 있다. PRO를 이미지별로 정규화한 map에서 계산하고, Gaussian filter의 실제 표준편차는 4가 아니라 0.81픽셀이다.
3. 논문에 ablation이 없는 회전 augmentation은 제품 방향이 고정된 세 category에서 성능을 낮추고, 방향이 일정하지 않은 macaroni2에서만 높인다.
4. 같은 feature에서 kNN과 비교하면 우열이 category마다 다르다. 평균 I-AUROC는 kNN이 2.6%p 높고 저장 용량은 SubspaceAD가 100분의 1이다.
5. Batched 0-shot에서는 결함 patch가 0.1%만 섞여도 결함 방향의 residual이 27~70%로 줄어든다. 결함 patch를 빼고 fitting하면 I-AUROC가 2.5~13.9%p 높아진다.
6. Fitting에 쓴 patch로 임계값을 정하면 새 정상 patch의 오검출률이 목표 1%의 3~7배가 된다.
7. VisA의 image-level 지표에서는 비교 표에서 빠진 APRIL-GAN과 INP-Former가 더 높은 경우가 있다.

## 전체 구조 (식 1, 2)

정상 이미지 k장과 test 이미지 한 장이 주어지면 위치 p마다 이상 점수를 정한다 (식 1).

$$
A(I_{\mathrm{test}}, p) \in [0, 1]
$$

이 범위는 마지막에 이미지별 min-max 정규화(식 8)를 적용한 map에만 해당한다. PCA residual 자체는 상한이 없다. 처리 순서는 다음과 같다.

1. 정상 이미지마다 0°~345° 사이의 무작위 각도로 회전한 이미지 30장을 만들어 원본에 더한다 ($$N_a = 30$$).
2. 이미지를 672×672로 줄여 DINOv2-G에 넣는다. Patch 크기가 14이므로 patch는 48×48 = 2,304개이고 feature는 D = 1,536차원이다.
3. 22~28번 block의 출력을 patch마다 평균한다 (식 2).
4. 모든 정상 patch의 평균 μ와 공분산 Σ를 구하고, 고유값이 큰 고유벡터 r개를 모아 C를 만든다 (식 3, 4).
5. Test patch를 C로 복원하고 차이의 제곱합을 구해 48×48 anomaly map을 얻는다 (식 5, 6).
6. Map을 입력 해상도로 키우고 Gaussian filter를 적용한다. 이미지 점수는 상위 1% 값의 평균이다 (식 7).

3번의 평균은 다음 식이다.

$$
x_p = \frac{1}{\lvert\mathcal{L}\rvert} \sum_{l\in\mathcal{L}} f_l(p)
$$

$$\mathcal{L}$$은 block 7개다. 이어 붙이지 않고 평균하므로 차원이 1,536으로 유지된다. 이어 붙이면 10,752차원이 되고 공분산 행렬은 float64로 18.9 MB에서 924.8 MB로 49배 커진다. 4-shot 결과에서 두 방식의 차이는 I-AUROC 0.2~0.3%p, PRO 0.1%p 이하다 (Table 3).

논문과 코드가 다른 부분이 두 가지 있다. 논문은 backbone을 DINOv2-G로만 적었지만 공식 스크립트가 불러오는 모델은 register token이 있는 `dinov2-with-registers-giant`다. 또 논문의 layer 번호는 두 가지 방식이 섞여 있다. 스크립트가 쓰는 `hidden_states`의 -12~-18번은 0부터 세면 22~28번 block이다. Table 3의 마지막 7개 layer는 34~40번으로 적혀 있는데 이것은 1부터 센 번호다. 같은 방식으로 적으면 사용한 block은 23~29번이다.

29번째 block 뒤의 11개 block은 점수에 쓰이지 않는다. 공식 코드는 40개를 모두 실행한다. 29번째에서 멈추면 feature는 그대로이고 backbone 연산량은 27.5% 줄어든다. 672×672 이미지 한 장을 기준으로 3.27 TMACs에서 2.37 TMACs가 된다.

### 직접 계산에 사용한 조건

이 글에서 직접 계산했다고 적은 성능은 모두 다음 조건의 결과다. 저자의 코드는 실행하지 않았고 fitting, scoring, 지표 계산을 새로 구현했다.

- 데이터는 VisA의 candle, cashew, macaroni2, pcb3이고 1cls split의 test 이미지를 모두 사용했다. candle, cashew, pcb3는 제품이 놓인 방향이 고정돼 있고 macaroni2는 이미지마다 방향이 다르다.
- Backbone은 TIPS ViT-B/14의 고해상도(448×448) 가중치다. Image-text contrastive 학습과 masked image modeling을 결합해 학습한 모델이다. 공식 저장소의 backbone 비교 스크립트처럼 7번과 8번 block(0부터 센 번호)의 출력을 평균했다.
- 정상 이미지마다 회전 이미지 30장을 더하고, τ = 0.99와 ρ = 1%를 사용했다.
- 1-shot 결과는 무작위로 고른 정상 이미지 4장을 한 장씩 사용해 얻은 값의 평균이다.

VisA와 TIPS 가중치는 모두 CC BY 4.0으로 공개돼 있다.

## 정상 patch 집합과 회전 augmentation (3.2절)

Fitting에 쓰는 patch 수는 다음과 같다.

$$
n = k \times (1 + N_a) \times (h \times w)
$$

| 입력 해상도 | 이미지당 patch | 1-shot | 2-shot | 4-shot |
|---|---|---|---|---|
| 448×448 | 1,024 | 31,744 | 63,488 | 126,976 |
| 672×672 | 2,304 | 71,424 | 142,848 | 285,696 |

공분산 행렬의 rank는 최대 n-1이다. 448×448에서 회전 없이 이미지 1장만 쓰면 patch가 1,024개로 D = 1,536보다 적어 rank가 1,023을 넘을 수 없다. 회전 30장을 더하면 n이 D의 20배가 넘는다.

### 회전으로 생기는 검은 영역

공식 코드는 torchvision의 `RandomRotation(degrees=(0, 345))`를 그대로 쓴다. 이 함수의 기본 설정은 이미지 크기를 유지하고 빈 곳을 0으로 채우므로, 회전한 이미지의 네 모서리가 검은색이 된다. 논문에는 이 처리에 대한 설명이 없다.

검은 영역의 비율은 식으로 구할 수 있다. 변의 길이가 1인 정사각형을 중심을 고정하고 각도 θ만큼 돌리면, 원래 정사각형의 네 모서리에서 직각삼각형이 하나씩 비게 된다. 삼각형의 빗변을 c라고 하면 나머지 두 변은 $$c\sin\theta$$와 $$c\cos\theta$$다. 두 정사각형이 겹친 부분은 여덟 변의 길이가 모두 c인 팔각형이므로 원래 변의 길이는 $$c\sin\theta + c + c\cos\theta = 1$$이다. 삼각형 네 개의 넓이 $$2c^2\sin\theta\cos\theta$$를 1에서 빼고 $$2\sin\theta\cos\theta = (\sin\theta+\cos\theta)^2 - 1$$을 대입하면 남는 면적은 다음과 같다.

$$
a(\theta) = \frac{2}{1 + \lvert\sin\theta\rvert + \lvert\cos\theta\rvert}
$$

45°에서 0.828로 가장 작다. 한 바퀴에 대해 평균하면 $$\frac{4}{\pi}\ln 2 = 0.8825$$이고, 검은 영역은 평균 11.7%다. 코드의 범위인 0°~345°에서는 12.0%이고, 원본 1장을 포함한 31장 전체에서는 11.6%다. 정사각형이 아닌 이미지는 비율이 더 크다. 1500×1000 이미지에서는 회전 이미지 픽셀의 22%가 검은색이다. 실제로 이미지를 회전해 센 값과 식의 차이는 0.0004를 넘지 않았다.

이 patch들이 섞이면 공분산은 다음과 같이 바뀐다. β는 검은 patch의 비율, Δ는 두 집단의 평균 차이다.

$$
\Sigma = (1-\beta)\,\Sigma_{\mathrm{obj}} + \beta\,\Sigma_{\mathrm{blk}} + \beta(1-\beta)\,\Delta\Delta^\top
$$

마지막 항 때문에 검은 영역을 나타내는 방향 Δ가 정상 subspace에 들어간다. 직접 계산한 네 category에서 PCA에 쓰지 않은 다른 정상 이미지를 회전하고 완전히 검은 patch만 모으면, residual의 평균이 3.3~5.0으로 정상 test patch의 평균 11.2~15.6보다 작다. 빈 곳을 거울 반사로 채워 PCA를 구하면 같은 patch의 residual이 137~183이다. 검은 모서리가 정상으로 학습된 것이다.

제품 위에 생긴 검은 결함에 주는 영향은 이보다 작았다. 정상 test 이미지에 70×70 픽셀의 검은 사각형을 붙이고, 안쪽 patch 가운데 정상 patch의 99% 분위수를 넘는 비율을 구했다. candle, cashew, macaroni2에서는 빈 곳을 채우는 방법과 관계없이 100%였고, pcb3에서는 0으로 채웠을 때 85.0%, 반사로 채웠을 때 96.4%였다. ViT의 patch feature에는 주변 patch의 정보가 섞이므로, 넓은 검은 모서리와 제품 위의 작은 검은 영역은 다른 feature가 되는 것으로 보인다.

### 평균과 공분산의 표본 차이

공식 코드의 PCA는 feature를 두 번 읽는다. 첫 번째에 평균을, 두 번째에 공분산을 구한다. 회전이 feature를 만드는 함수 안에 있으므로 두 번째에는 각도가 새로 뽑힌다. 첫 번째 집합을 A, 두 번째 집합을 B라고 하면 코드가 구하는 행렬은 다음과 같다.

$$
\frac{1}{n-1}\sum_{x\in B}(x-\mu_A)(x-\mu_A)^\top = \Sigma_B + \frac{n}{n-1}(\mu_B-\mu_A)(\mu_B-\mu_A)^\top
$$

n이 크면 두 평균의 차이는 작다. 직접 계산한 1-shot에서 둘째 항의 trace는 전체 분산의 0.03% 이하이고, 평균과 공분산을 같은 집합에서 구한 결과와 I-AUROC 차이는 0.14%p를 넘지 않았다. 대신 backbone을 이미지마다 두 번씩, 1-shot에서 62번 실행한다. 한 번 추출한 feature로 평균과 공분산을 함께 구하면 31번으로 끝난다.

회전을 적용하지 않는 transistor에서도 코드가 논문과 다르게 동작한다. 회전 함수는 category 반복문 앞에서 한 번 만들어지고, transistor에서 `None`으로 바뀐 뒤 다시 만들어지지 않는다. Category는 알파벳순으로 처리되므로 transistor 다음의 wood와 zipper도 회전 없이 실행된다. 공개된 코드로 측정했다면 MVTec-AD의 15개 category 가운데 회전을 적용한 것은 12개다.

## Subspace 모델링 (식 3, 4)

### 확률 모형과 residual

논문은 정상 patch feature를 다음과 같이 모델링한다 (식 3). C는 Σ의 고유벡터 가운데 고유값이 큰 r개를 열로 모은 D×r 행렬이고 $$C^\top C = I_r$$이다. 고유값은 큰 순서로 $$\lambda_1 \ge \lambda_2 \ge \cdots \ge \lambda_D$$라고 적는다.

$$
x = \mu + Cz + \epsilon, \quad z \sim \mathcal{N}(0, I_r), \quad \epsilon \sim \mathcal{N}(0, \sigma^2 I)
$$

이 식을 그대로 읽으면 공분산은 $$CC^\top + \sigma^2 I$$다. C가 가리키는 r개 방향의 분산이 모두 $$1+\sigma^2$$로 같아야 하므로, 고유값이 서로 다른 실제 Σ를 나타내지 못한다. 논문이 인용한 probabilistic PCA(PPCA, Tipping & Bishop)는 C 대신 다음 행렬 W를 쓴다.

$$
W = C(\Lambda_r - \sigma^2 I_r)^{1/2}, \qquad \sigma^2 = \frac{1}{D-r}\sum_{i=r+1}^{D}\lambda_i
$$

이때 공분산은 $$C\Lambda_r C^\top + \sigma^2(I - CC^\top)$$이고 C 방향의 분산이 고유값과 일치한다. $$y = C^\top(x-\mu)$$, residual 제곱합을 $$S(x)$$라고 하고 이 공분산의 역행렬과 행렬식을 대입하면 negative log-likelihood는 다음과 같이 나뉜다.

$$
-2\log p(x) = D\log 2\pi + \sum_{i=1}^{r}\log\lambda_i + (D-r)\log\sigma^2 + \sum_{i=1}^{r}\frac{y_i^2}{\lambda_i} + \frac{S(x)}{\sigma^2}
$$

x에 따라 달라지는 항은 뒤의 두 개다. 첫 번째는 subspace 안에서 평균과 떨어진 정도를 분산으로 나눈 값이고, 공정 관리 분야에서 $$T^2$$ 통계량이라고 부르는 양이다. 두 번째는 subspace 바깥으로 벗어난 정도다. 논문은 residual이 negative log-likelihood에서 subspace에 직교하는 성분에 해당한다고 설명한다. 식과 맞는 설명이지만, SubspaceAD의 점수에는 $$T^2$$가 빠져 있다. 정상 patch가 변하는 방향으로 지나치게 멀리 벗어난 patch는 residual만으로 구분할 수 없다.

간단한 예로 차이를 계산했다. D = 3, r = 2이고 $$\lambda = (9, 1)$$, $$\sigma^2 = 0.04$$다. 설명을 위해 임의로 정한 값이다.

| Patch | y | S | $$T^2$$ | $$S/\sigma^2$$ | 두 항의 합 |
|---|---|---|---|---|---|
| a | (0, 3) | 0.04 | 9 | 1 | 10 |
| b | (0, 0) | 0.36 | 0 | 9 | 9 |

두 patch는 확률이 비슷하게 낮지만 residual은 b가 a의 9배다. a의 $$S/\sigma^2$$는 정상 patch의 평균인 D-r = 1과 같으므로 residual만 보면 정상이다.

### Rank 선택

r은 설명된 분산의 비율이 τ를 넘는 가장 작은 값으로 정한다 (식 4).

$$
\sum_{i=1}^{r}\lambda_i \ge \tau\sum_{i=1}^{D}\lambda_i, \qquad \tau = 0.99
$$

이 조건은 fitting에 쓴 patch의 평균 residual에 대한 조건과 같다. Residual을 고유벡터 좌표로 쓰면 $$S(x) = \sum_{i \gt r} y_i^2$$이고 $$y_i^2$$의 평균이 $$\lambda_i$$이기 때문이다.

$$
\frac{1}{n-1}\sum_{x} S(x) = \sum_{i=r+1}^{D}\lambda_i \le (1-\tau)\sum_{i=1}^{D}\lambda_i
$$

τ = 0.99는 정상 patch의 residual을 평균적으로 전체 분산의 1% 이하로 만드는 값이다. 전체 분산에 대한 비율이므로 검은 영역처럼 분산을 키우는 patch가 섞이면 허용되는 residual의 절대 크기도 커진다. PCA는 rank가 r인 subspace 가운데 이 평균을 최소로 만드는 해다. 따라서 fitting에 쓴 patch의 residual은 같은 제품의 새 이미지에서 나오는 residual보다 작게 나온다. 이 차이는 임계값을 정할 때 문제가 되므로 실무 적용 절에서 수치로 확인한다.

직접 계산한 네 category의 평균은 다음과 같다. D = 768이다.

| τ | r | I-AUROC | I-AUPR | P-AUROC | PRO |
|---|---|---|---|---|---|
| 0.95 | 87 | 79.4 | 78.3 | 96.4 | 85.7 |
| 0.96 | 108 | 79.8 | 78.5 | 96.6 | 86.5 |
| 0.97 | 142 | 80.2 | 78.9 | 96.9 | 87.3 |
| 0.99 | 315 | 80.9 | 79.5 | 97.4 | 88.7 |
| 1.00 | 768 | 50.7 | 55.3 | 80.0 | 57.7 |

τ를 0.95에서 0.99로 올리면 r은 3.6배가 되고 PRO는 3.0%p 높아진다. 1.00을 제외하면 τ가 클수록 높아지는 경향은 논문의 VisA 결과(Table 4)와 같다.

### τ = 1.00 결과의 해석

Table 4에서 τ를 1.00으로 바꾸면 1-shot I-AUROC가 MVTec-AD 98.1에서 45.6으로, VisA 92.5에서 35.3으로 떨어진다. 논문은 이 결과가 anomaly가 주로 residual subspace에 있다는 것을 확인해 준다고 설명한다.

이 해석은 성립하지 않는다. τ = 1.00이면 r = D이고 $$CC^\top = I$$이므로 정상과 이상에 관계없이 모든 x에서 $$S(x) = 0$$이다. 점수가 정의에 따라 0이 된 것이고, anomaly가 어디에 있는지에 대한 정보는 담겨 있지 않다. 모든 점수가 같으면 AUROC는 50이다. 표의 값이 50과 다른 것은 부동소수점 오차 때문이다. 공식 코드는 점수를 float32로 계산하므로 $$x$$와 복원값의 차이에 반올림 오차가 남는다.

직접 계산한 결과에서도 τ = 1.00의 점수는 0이 아니었고, 중앙값이 $$\lVert x\rVert^2$$의 $$3\times10^{-14}$$배였다. 이 오차는 $$\lVert x-\mu\rVert^2$$가 클수록 커진다. 두 값의 로그를 비교하면 상관계수가 0.84~0.88이다. 그래서 τ = 1.00의 P-AUROC 80.0과 PRO 57.7은 $$\lVert x-\mu\rVert^2$$를 점수로 쓴 결과인 83.3, 62.4와 비슷하다.

Anomaly의 위치를 알려면 subspace 안쪽의 점수만으로 검출이 되는지를 보아야 한다. 같은 feature와 같은 후처리에서 점수만 바꿔 계산했다. 표에서 $$u = x-\mu$$이고 category 열은 1-shot I-AUROC다.

| 점수 | candle | cashew | macaroni2 | pcb3 | 평균 I-AUROC | 평균 PRO |
|---|---|---|---|---|---|---|
| $$S$$ (SubspaceAD) | 92.4 | 95.4 | 64.4 | 71.5 | 80.9 | 88.7 |
| $$T^2$$ (subspace 안쪽) | 93.7 | 93.0 | 64.3 | 62.5 | 78.4 | 83.7 |
| $$T^2 + S/\sigma^2$$ (PPCA) | 92.7 | 95.1 | 64.4 | 69.6 | 80.5 | 87.7 |
| $$\lVert C^\top u\rVert^2$$ (안쪽, 분산으로 나누지 않음) | 55.5 | 63.2 | 43.1 | 43.0 | 51.2 | 56.7 |
| kNN (cosine distance) | 91.2 | 96.4 | 59.8 | 86.7 | 83.5 | 89.5 |

$$T^2$$만 써도 평균 I-AUROC가 78.4로 residual보다 2.6%p 낮을 뿐이다. 결함의 정보는 subspace 안에도 있다. 결함 patch의 $$\lVert u\rVert^2$$ 가운데 residual이 차지하는 비율은 5~12%이고, 정상 patch와 결함 patch의 평균 차이 벡터는 길이의 제곱 가운데 94~99%가 subspace 안에 있다.

그런데도 residual이 더 나은 이유는 정상 patch의 분산이 subspace 바깥에서 작기 때문이다. 방향마다 평균 차이의 제곱을 정상 patch의 분산으로 나누어 더하면 바깥쪽 합이 안쪽 합의 1.3~3.6배다. 분산으로 나누지 않은 안쪽 거리 $$\lVert C^\top u\rVert^2$$는 정상 patch의 분산이 큰 몇 개 방향이 값을 결정하므로 결함을 거의 구분하지 못한다.

두 항을 합한 PPCA 점수도 평균에서는 residual만 쓴 결과보다 높지 않았다. $$T^2$$를 뺀 SubspaceAD의 선택은 이 실험에서도 타당하다. 다만 그 근거는 τ = 1.00의 결과가 아니라 이런 비교에서 나와야 한다. 논문이 통계적 근거로 인용한 Shyu et al.(2003)의 방법도 분산이 큰 성분과 작은 성분의 점수를 모두 계산하고, 하나라도 임계값을 넘으면 이상으로 판정한다.

## Anomaly score (식 5, 6)

Test patch를 subspace로 projection하고 차이의 제곱합을 점수로 쓴다.

$$
x_{\mathrm{proj}} = \mu + CC^\top(x_p - \mu), \qquad S(x_p) = \lVert x_p - x_{\mathrm{proj}} \rVert_2^2
$$

$$u = x_p - \mu$$, $$P = CC^\top$$라고 하면 P는 $$P^2 = P = P^\top$$인 projection이므로 다음과 같이 정리된다.

$$
S = u^\top (I-P)^\top(I-P)u = u^\top (I-P)u = \lVert u \rVert^2 - \lVert C^\top u \rVert^2
$$

마지막 식에는 복원 과정이 없다. 공식 코드는 $$C^\top u$$를 구한 뒤 다시 C를 곱해 복원하므로 patch마다 곱셈이 약 2rD번이다. 마지막 식을 쓰면 rD번으로 절반이 된다. 대신 큰 두 값의 차를 구하므로 정밀도에 주의해야 한다. 직접 계산한 네 category에서 residual은 $$\lVert u\rVert^2$$의 2.2~2.6%(중앙값)다. 두 항을 FP16으로 저장한 뒤 빼면 S의 상대 오차가 중앙값 0.8~1.0%, 99% 분위수 10~25%이고, 복원한 뒤 차이를 제곱하면 중앙값이 0.01%다. AUROC의 차이는 0.11%p를 넘지 않았다. $$\lVert u\rVert^2$$의 최댓값은 33,814로 FP16의 최댓값 65,504의 절반이 넘으므로, feature가 더 큰 backbone에서는 overflow도 확인해야 한다.

입력에 대한 gradient도 같은 식에서 나온다.

$$
\nabla_{x_p} S = 2(I - CC^\top)(x_p - \mu)
$$

C의 열이 이루는 공간에 속하는 변화에 대해서는 gradient가 0이고, 임의의 v에 대해 $$S(x_p + Cv) = S(x_p)$$다. 결함이 feature를 이 방향으로만 바꾸면 점수는 변하지 않는다. 유한 차분으로 구한 gradient와의 차이는 $$1.3\times10^{-11}$$이었다.

### Memory bank 방식과의 차이

AnomalyDINO는 저장된 M개의 feature와 모두 비교하므로 patch마다 MD번의 곱셈이 필요하고 M은 shot 수에 비례한다. SubspaceAD는 rD번이고 r은 shot 수와 무관하게 D를 넘지 않는다. 672×672, 1-shot에서 같은 회전 이미지 31장의 feature를 모두 저장하면 M = 71,424이고 float32로 439 MB다. 이미지 한 장을 채점하는 데 252.8 GMACs가 든다. r = 300이라면 SubspaceAD는 복원까지 포함해 2.1 GMACs다. AnomalyDINO의 실제 설정은 ViT-S(384차원)에 회전 8개라서 1-shot에 28 MB, 16.3 GMACs이고 4-shot에 113 MB, 65.2 GMACs다.

AnomalyDINO처럼 회전 이미지까지 모든 patch를 저장하고 가장 가까운 patch와의 cosine distance를 점수로 쓴 결과가 앞의 표의 kNN이다. 평균 I-AUROC는 kNN이 2.6%p 높지만 category마다 우열이 다르다. macaroni2에서는 residual이 4.6%p 높고 pcb3에서는 kNN이 15.2%p 높다. 저장 용량은 kNN이 97.5 MB, SubspaceAD가 1.0 MB다 (r = 315).

두 점수는 정상 patch를 섞은 feature에서 다르게 동작한다. $$I-P$$는 고유값이 0과 1뿐인 행렬이므로 S는 볼록 함수다. 정상 patch a, b와 $$0 \le \alpha \le 1$$에 대해 다음이 성립한다.

$$
S(\alpha a + (1-\alpha) b) \le \alpha\,S(a) + (1-\alpha)\,S(b)
$$

서로 다른 부품의 patch를 섞은 feature는 실제 제품에 없더라도 residual이 두 patch의 평균보다 클 수 없다. 정상 test patch 두 개를 무작위로 골라 평균한 feature 6,000개로 확인하면, 정상 patch의 99% 분위수를 넘는 비율이 residual에서는 0.03% 이하이고 kNN에서는 17~37%다. 하나의 선형 subspace가 정상 feature가 실제로 놓인 영역보다 넓은 범위를 정상으로 본다는 뜻이다. 부품 종류가 많은 pcb3에서 residual이 약한 원인으로 추정한다.

## Image score와 anomaly map (식 7, 8)

### 상위 1% 평균

이미지 점수는 anomaly map에서 상위 ρ%에 드는 값의 평균이다. 논문은 이를 tail value-at-risk(TVaR)라고 부르고 ρ = 1%로 정했다 (식 7).

$$
s_{\mathrm{img}} = \mathrm{mean}\big(H_\rho(M)\big)
$$

식의 M은 48×48 patch map이고 상위 1%는 23개다. 코드는 M이 아니라 672×672로 키우고 filter를 적용한 map에서 4,515개 픽셀을 고른다. 넓이로는 patch 23.04개와 같다.

결함 patch의 평균 점수를 a, 상위 1%의 나머지 자리를 채우는 정상 patch의 평균 점수를 b, 결함이 덮는 patch 수를 m이라고 하면 이미지 점수는 다음과 같이 쓸 수 있다.

$$
s_{\mathrm{img}} \approx w\,a + (1-w)\,b, \qquad w = \min\left(1, \frac{m}{23}\right)
$$

작은 결함일수록 w가 작아져 점수가 정상 쪽으로 내려간다. VisA의 test 결함 이미지 1,200장의 정답 mask를 세면 결함 면적의 평균은 1.00%, 중앙값은 0.19%이고, 84%의 이미지에서 결함이 1%보다 작다. 중앙값은 patch 4.5개이고 w는 0.19다.

이 식대로라면 ρ가 작을수록 작은 결함에 유리하다. ρ의 ablation은 논문에 없으므로 직접 계산했다. 1-shot I-AUROC이고 괄호는 결함 이미지의 평균 결함 면적이다.

| ρ | candle (0.27%) | cashew (1.69%) | macaroni2 (0.06%) | pcb3 (0.51%) | 평균 |
|---|---|---|---|---|---|
| 최댓값 | 89.6 | 90.5 | 69.5 | 64.1 | 78.4 |
| 0.1% | 90.4 | 93.4 | 68.9 | 65.7 | 79.6 |
| 0.5% | 92.0 | 95.4 | 66.0 | 69.5 | 80.7 |
| 1% (논문) | 92.4 | 95.4 | 64.4 | 71.5 | 80.9 |
| 2% | 92.7 | 95.0 | 63.2 | 73.7 | 81.2 |
| 5% | 93.3 | 93.9 | 60.8 | 76.2 | 81.0 |

결함이 가장 작은 macaroni2에서는 식의 예상대로 ρ가 작을수록 높다. candle과 pcb3에서는 반대로 ρ가 클수록 높다. ρ를 키우면 결함 이미지와 정상 이미지의 점수 차이가 줄어들지만, 정상 이미지끼리의 표준편차도 함께 줄어들기 때문이다. ρ를 0.05%에서 1%로 키울 때 macaroni2에서는 점수 차이가 5.6분의 1, 표준편차가 1.5분의 1이 된다. pcb3에서는 점수 차이가 1.1분의 1, 표준편차가 1.8분의 1이 된다. 어느 쪽이 빨리 줄어드는지는 제품마다 다르므로 ρ = 1%를 모든 제품에 맞는 값으로 볼 수는 없다.

### 정규화와 PRO 계산

마지막으로 map을 정규화한다 (식 8).

$$
A(I_{\mathrm{test}}, p) = \mathrm{Norm}\big(S(x_p)\big)
$$

Norm은 이미지별 min-max 정규화다. 모든 이미지의 최댓값이 1이 되므로 정규화한 map으로는 이미지끼리 비교하거나 공통 임계값을 적용할 수 없다. 논문은 이 map을 시각화에만 쓰고 AUROC와 PRO는 정규화하지 않은 점수로 계산한다고 적었다.

공식 코드는 P-AUROC만 이 설명과 같다. PRO는 결함 이미지의 map만 모아 이미지별로 정규화한 뒤 계산한다. 정상 이미지에서 나온 false positive가 빠지고 이미지마다 점수의 배율이 달라진다. 논문은 map을 원본 해상도로 키운다고 적었지만, 코드는 입력 해상도(672×672)까지만 키우고 정답 mask를 nearest 방식으로 줄여서 비교한다. 직접 계산한 anomaly map에 PRO의 계산 방식만 바꿔 비교했다.

| PRO 계산 방식 | candle | cashew | macaroni2 | pcb3 | 평균 |
|---|---|---|---|---|---|
| 정규화하지 않음, 전체 이미지 (논문의 설명) | 96.2 | 97.9 | 88.2 | 72.6 | 88.7 |
| 정규화하지 않음, 결함 이미지만 | 95.4 | 97.3 | 88.3 | 69.4 | 87.6 |
| 이미지별 정규화, 결함 이미지만 (공개 코드) | 93.8 | 97.2 | 87.5 | 67.9 | 86.6 |
| 이미지별 정규화, 전체 이미지 | 92.0 | 96.0 | 83.3 | 66.7 | 84.5 |

공개 코드의 방식은 네 category 모두에서 논문이 설명한 방식보다 낮고, 평균 차이는 2.1%p다.

arXiv v3의 comment에는 AU-PRO 평가를 고쳐 다시 계산했다고 적혀 있다. PRO는 v2에서 v3로 오면서 MVTec-AD는 0.8%p씩, VisA는 2.0~2.2%p 올랐다. VisA 4-shot의 PRO는 v2에서 93.8로 AnomalyDINO의 94.1보다 낮았고 v3에서 96.0이 됐다. 저장소의 마지막 커밋이 4월 5일로 v3보다 앞이므로, 공개 코드의 PRO는 v2의 방식으로 추정한다. VisA에서 오른 크기(2.0~2.2%p)도 위의 차이와 비슷하다. 공개 코드를 그대로 실행하면 v3의 PRO보다 낮은 값이 나올 수 있다.

Gaussian filter도 설명과 다르다. 논문은 σ = 4라고 적었지만 코드는 `cv2.GaussianBlur(map, (3, 3), 4.0)`이다. Kernel이 3×3으로 잘리므로 가중치는 (0.330, 0.340, 0.330)이고 실제 표준편차는 0.81픽셀이다. AnomalyDINO는 scipy의 `gaussian_filter`로 σ = 4를 그대로 적용한다. 직접 계산한 결과에서 3×3 filter의 PRO는 filter가 없을 때와 0.04%p 차이였고, σ = 4를 그대로 적용하면 PRO가 0.6%p 높아지고 I-AUROC는 0.2%p 낮아졌다.

## 연산량과 메모리 (3.5절)

공분산 계산은 $$O(nD^2)$$, 고유값 분해는 $$O(D^3)$$이다. 1-shot, 672×672에서 $$nD^2$$는 168.5 GMACs, $$D^3$$는 3.6 G다. 같은 fitting에서 backbone을 62번 실행하는 연산량은 202.7 TMACs이므로 PCA가 차지하는 비중은 0.1%보다 작다. Few-shot에서 무시할 수 있다는 논문의 설명과 맞다.

저장하는 값은 μ와 C이고 float32로 $$4D(r+1)$$바이트다. 논문은 category마다 보통 1 MB보다 작다고 적었다. $$10^6$$바이트보다 작으려면 D = 1,536에서 r이 161 이하여야 한다. 논문에는 r의 값이 없다. 직접 계산한 TIPS ViT-B에서는 τ = 0.99의 r이 D의 37~46%였다. DINOv2-G의 비율이 이와 비슷하다면 용량은 3.5~4.4 MB가 된다(추정). 1 MB보다 크더라도 memory bank의 439 MB와 비교하면 작은 값이다.

추론 시간은 672×672 이미지 한 장에 약 300 ms이고 backbone이 226 ms, projection과 scoring이 74 ms다 (H100). Appendix D는 feature를 추출한 뒤의 시간만 따로 비교한다. SubspaceAD는 74.1 ms, AnomalyDINO는 1-shot, 2-shot, 4-shot에서 80.1, 80.3, 80.5 ms다 (Table 9). AnomalyDINO의 값을 직선으로 맞추면 shot 하나마다 0.13 ms가 늘고, shot과 무관한 시간이 80.0 ms다. 1-shot의 차이 6.0 ms 가운데 5.9 ms가 shot과 무관한 시간이므로, 저장된 feature가 많아서 생긴 차이는 거의 없다. 이 고정 시간에 무엇이 포함되는지는 논문에 없다. 공식 코드는 feature를 CPU로 옮겨 numpy로 점수를 계산하므로, 74 ms의 대부분은 전송과 CPU 연산일 것으로 추정한다.

## 실험 결과

### Few-shot 결과

Table 1의 I-AUROC와 PRO다. 칸마다 I-AUROC / PRO 순서로 적었다. SubspaceAD는 672×672, seed 5개의 평균이다.

| MVTec-AD | 1-shot | 2-shot | 4-shot |
|---|---|---|---|
| PatchCore | 83.4 / 79.7 | 86.3 / 82.3 | 88.8 / 84.3 |
| WinCLIP | 93.1 / 87.1 | 94.4 / 88.4 | 95.2 / 89.0 |
| PromptAD | 94.6 / 87.9 | 95.7 / 88.5 | 96.6 / 90.5 |
| IIPAD | 94.2 / 89.8 | 95.7 / 90.3 | 96.1 / 91.2 |
| AnomalyDINO | 96.6 / 92.7 | 96.9 / 93.1 | 97.7 / 93.4 |
| SubspaceAD | 97.1 / 94.5 | 97.5 / 94.9 | 98.0 / 95.1 |

| VisA | 1-shot | 2-shot | 4-shot |
|---|---|---|---|
| PatchCore | 79.9 / 80.5 | 81.6 / 82.6 | 85.3 / 84.9 |
| WinCLIP | 83.8 / 85.1 | 84.6 / 86.2 | 87.3 / 87.6 |
| PromptAD | 86.9 / 85.1 | 88.3 / 85.8 | 89.1 / 86.2 |
| IIPAD | 85.4 / 87.3 | 86.7 / 87.9 | 88.3 / 88.3 |
| AnomalyDINO | 87.4 / 92.5 | 89.7 / 93.4 | 92.6 / 94.1 |
| SubspaceAD | 93.2 / 95.5 | 93.8 / 95.7 | 94.7 / 96.0 |

MVTec-AD에서 AnomalyDINO와의 I-AUROC 차이는 0.5, 0.6, 0.3%p이고, SubspaceAD의 표준편차는 0.9, 0.7, 0.4다. 차이가 seed에 따른 변동보다 작다. PRO의 차이는 1.7~1.8%p이고 표준편차는 0.2 이하다. VisA에서는 두 지표 모두 차이가 표준편차보다 크다.

VisA의 category별 1-shot I-AUROC는 macaroni2 80.4, pcb3 86.5가 가장 낮고 chewinggum 99.2가 가장 높다 (Table 6). 논문은 배경의 이물이 결함과 비슷하고 정상 제품끼리의 차이가 큰 것을 원인으로 든다. MVTec-AD에서는 capsule의 1-shot 표준편차가 11.3으로, 어떤 이미지를 고르는지에 따라 결과가 크게 달라진다 (Table 5).

### 비교에서 빠진 방법

논문은 모든 few-shot 설정과 지표에서 가장 높은 평균 성능을 얻었다고 적었다. VisA의 few-shot 결과를 보고한 방법 가운데 적어도 두 가지가 Table 1에 없다. APRIL-GAN은 관련 연구에 인용돼 있지만 표에는 빠졌고, 이전에 다룬 [INP-Former](https://minukj1224.github.io/%EB%85%BC%EB%AC%B8%EB%A6%AC%EB%B7%B0/2026/03/07/INP-Former/)(CVPR 2025)는 인용도 없다. APRIL-GAN의 값은 AnomalyDINO 논문의 표에서, INP-Former의 값은 원 논문의 Table 3, S6, S7에서 옮겼다. 칸마다 I-AUROC / I-AUPR / PRO 순서다.

| VisA | 1-shot | 2-shot | 4-shot |
|---|---|---|---|
| APRIL-GAN | 91.2 / 93.3 / 90.0 | 92.2 / 94.2 / 90.1 | 92.6 / 94.5 / 90.2 |
| INP-Former | 91.4 / 92.2 / 89.5 | 94.6 / 94.9 / 91.8 | 96.4 / 96.0 / 93.1 |
| SubspaceAD | 93.2 / 93.0 / 95.5 | 93.8 / 93.4 / 95.7 | 94.7 / 94.3 / 96.0 |

I-AUROC는 2-shot과 4-shot에서 INP-Former가 0.8, 1.7%p 높고, I-AUPR은 세 설정 모두에서 APRIL-GAN이 SubspaceAD보다 높다. 이 두 방법을 넣으면 VisA의 image-level 지표에서는 논문의 주장이 성립하지 않는다. PRO는 세 설정 모두 SubspaceAD가 가장 높다. 두 방법은 학습이 필요하다. APRIL-GAN은 다른 dataset(VisA를 평가할 때는 MVTec-AD)으로 학습하고, INP-Former는 few-shot 정상 이미지로 decoder를 학습한다.

### Transistor의 회전 조건

AnomalyDINO의 기본 설정은 transistor를 포함한 모든 category에 회전을 적용한다. SubspaceAD는 회전 자체가 결함인 transistor에서만 회전을 뺐다. Appendix G에는 transistor에도 회전을 적용한 결과가 있다(Table 11). 이 값을 대입해 같은 조건의 15개 category 평균을 구했다.

| MVTec-AD 1-shot | I-AUROC | I-AUPR | P-AUROC | PRO |
|---|---|---|---|---|
| SubspaceAD (Table 1) | 97.1 | 98.6 | 97.5 | 94.5 |
| SubspaceAD (transistor에도 회전 적용, 직접 계산) | 96.6 | 98.0 | 97.0 | 94.1 |
| AnomalyDINO | 96.6 | 98.2 | 96.8 | 92.7 |

I-AUROC의 차이가 없어지고 I-AUPR은 AnomalyDINO가 높다. PRO는 여전히 SubspaceAD가 1.4%p 높다. 제품의 방향이 고정된 공정이라면 회전을 빼는 것이 맞지만, 두 방법을 비교하는 표에는 조건을 맞추거나 차이를 적었어야 한다.

### Backbone 크기의 영향

Table 1의 AnomalyDINO는 ViT-S/14(21.7M), SubspaceAD는 ViT-G/14(1,100M)의 결과다. Fig. 5에는 SubspaceAD를 작은 backbone으로 실행한 결과가 있다. 그림이 벡터 형식이어서 좌표로 값을 읽었고, ViT-G의 점은 Table 1과 일치했다. 1-shot / 2-shot / 4-shot의 I-AUROC다.

| 방법 | Backbone | MVTec-AD | VisA |
|---|---|---|---|
| AnomalyDINO (448) | ViT-S | 96.5 / 96.7 / 97.6 | 85.6 / 88.3 / 91.3 |
| AnomalyDINO (672) | ViT-S | 96.6 / 96.9 / 97.7 | 87.4 / 89.7 / 92.6 |
| SubspaceAD (그래프에서 읽은 값) | ViT-S | 94.7 / 96.0 / 96.3 | 86.0 / 86.2 / 86.8 |
| SubspaceAD (그래프에서 읽은 값) | ViT-B | 96.0 / 96.7 / 97.0 | 84.9 / 86.4 / 87.1 |
| SubspaceAD (그래프에서 읽은 값) | ViT-L | 96.3 / 97.0 / 97.6 | 91.6 / 92.2 / 92.7 |
| SubspaceAD (Table 1) | ViT-G | 97.1 / 97.5 / 98.0 | 93.2 / 93.8 / 94.7 |

같은 ViT-S에서는 VisA 1-shot을 제외하고 AnomalyDINO가 높다. VisA 4-shot의 차이는 4.5%p다. 논문에는 작은 backbone의 해상도가 적혀 있지 않은데, 공식 스크립트는 448이므로 448의 AnomalyDINO와 비교했다. 표의 5.8%p 이득에는 점수 함수의 차이와 parameter 수가 50배 다른 backbone의 차이가 섞여 있다. 논문은 큰 backbone일수록 성능이 높다고 설명하지만, 같은 backbone으로 두 점수 함수를 비교한 결과는 없다.

### Batched 0-shot

정상 이미지를 따로 주지 않고 category의 test 이미지 전체로 PCA를 구하는 설정이다. I-AUROC는 다음과 같다 (Table 2).

| 방법 | MVTec-AD | VisA |
|---|---|---|
| ACR | 85.8 | - |
| MuSc | 97.8 | 94.1 |
| AnomalyDINO-S (672) | 94.2 | 90.7 |
| SubspaceAD | 96.6 | 94.1 |

논문은 VisA에서 MuSc와 같은 성능이라고 적었다. MuSc 논문과 AnomalyDINO 논문에 적힌 MuSc의 VisA 값은 94.1이 아니라 92.8이다. 92.8이 맞다면 VisA에서는 SubspaceAD가 1.3%p 높다.

논문은 대부분의 patch가 정상이라는 가정만 적었다. 결함이 얼마나 적어야 하는지는 식으로 구할 수 있다. Test 이미지에 섞인 결함 patch의 비율을 ε, 정상 patch와의 평균 차이를 δ라고 하면, ε가 작을 때 공분산에는 $$\varepsilon\,\delta\delta^\top$$가 더해진다. 결함 patch 사이의 분산은 무시한다. 정상 patch만으로 구한 고유값과 고유벡터를 $$\lambda_i$$, $$v_i$$라고 하고 $$d_i = v_i^\top\delta$$로 적으면, 결함이 섞인 공분산의 고유값 ν와 고유벡터 $$v'$$는 다음 식을 만족한다.

$$
\varepsilon\sum_{i=1}^{D}\frac{d_i^2}{\nu-\lambda_i} = 1, \qquad (v'^\top\delta)^2 = \Big(\varepsilon^2\sum_{i=1}^{D}\frac{d_i^2}{(\nu-\lambda_i)^2}\Big)^{-1}
$$

결함 방향의 residual을 섞이기 전에는 $$S(\delta) = \sum_{i \gt r} d_i^2$$, 섞인 뒤에는 $$S'(\delta)$$로 적고 r은 그대로 둔다. r번째 뒤의 고유값이 모두 $$\lambda_o$$로 같다고 근사하면, 섞인 뒤의 residual에 남는 δ의 성분은 r+1번째 고유벡터 하나에만 있다. 이 고유벡터의 고유값은 $$\lambda_o$$와 $$\lambda_r$$ 사이에 있으므로 첫 식에서 다음 관계가 나온다.

$$
\nu-\lambda_o = \frac{\varepsilon\,S(\delta)}{1+\varepsilon\sum_{i=1}^{r} d_i^2/(\lambda_i-\nu)} \le \frac{\varepsilon\,S(\delta)}{1+\varepsilon\,T^2(\delta)}, \qquad T^2(\delta) = \sum_{i=1}^{r}\frac{d_i^2}{\lambda_i}
$$

둘째 식의 합에서 i가 r보다 큰 항만 남기면 $$S'(\delta) \le (\nu-\lambda_o)^2/(\varepsilon^2 S(\delta))$$이고, 위의 부등식을 대입하면 상한이 된다.

$$
\frac{S'(\delta)}{S(\delta)} \le \frac{1}{\big(1+\varepsilon\,T^2(\delta)\big)^2}
$$

결함이 subspace 안에서 정상 평균과 멀수록 적은 비율로도 residual이 줄어든다. 앞에서 확인한 것처럼 결함 방향의 대부분이 subspace 안에 있으므로, 주성분이 조금만 기울어져도 바깥 성분까지 함께 나타낼 수 있기 때문이다. 직접 계산한 네 category에서 $$T^2(\delta)$$는 115~484다. ε = 0.1%이면 상한은 45~80%이고, 고유값을 근사하지 않고 계산하면 27~70%다. 결함 픽셀이 들어간 patch는 전체의 0.24~1.58%로 이보다 많다.

실제 영향은 test 이미지를 절반씩 나누어 한쪽으로 fitting하고 다른 쪽을 채점하는 방법으로 확인했다. 나누는 방법을 세 번 바꿔 평균한 I-AUROC다.

| Fitting에 쓴 patch | candle | cashew | macaroni2 | pcb3 |
|---|---|---|---|---|
| 전체 patch (논문의 방식) | 91.7 | 91.6 | 68.2 | 84.5 |
| 결함 patch를 정답 mask로 제외 | 94.2 | 95.9 | 82.1 | 88.4 |
| residual 상위 1%를 빼고 다시 fitting | 94.1 | 94.2 | 77.9 | 84.3 |
| residual 상위 5%를 빼고 다시 fitting | 94.3 | 94.5 | 75.2 | 68.4 |

결함 patch만 빼고 fitting하면 2.5~13.9%p 높아진다. macaroni2는 결함이 들어간 patch가 0.24%로 가장 적은데도 차이가 가장 크다. 정답 없이 쓸 수 있는 방법으로, 한 번 fitting한 뒤 residual이 가장 큰 1%의 patch를 빼고 다시 fitting하는 방법을 시험했다. 세 category에서 2.4~9.7%p 높아졌고 pcb3에서는 0.1%p 낮아졌다. 5%를 빼면 pcb3가 68.4까지 떨어지므로 제외하는 비율은 작게 정해야 한다.

## Ablation Study

Fig. 4의 448×448 값(그래프에서 읽은 값)은 Table 4의 τ = 0.99 행과 일치하고, 4-shot 값은 Table 3의 첫 행과도 일치한다. 두 표는 448×448에서 측정한 결과이고, 스크립트의 seed가 고정돼 있어 seed 하나의 값으로 보인다. 표의 설명에는 이 조건이 없다. 1-shot MVTec-AD의 I-AUROC가 Table 1에서 97.1, Table 4에서 98.1로 다른 것은 이 때문이다.

| τ | MVTec-AD I-AUROC | MVTec-AD PRO | VisA I-AUROC | VisA PRO |
|---|---|---|---|---|
| 0.95 | 98.0 / 98.2 / 98.4 | 94.4 / 94.7 / 94.9 | 92.2 / 93.4 / 93.7 | 93.9 / 94.3 / 94.6 |
| 0.97 | 98.1 / 98.2 / 98.5 | 94.5 / 94.7 / 95.0 | 92.4 / 93.6 / 93.9 | 94.1 / 94.5 / 94.8 |
| 0.99 | 98.1 / 98.2 / 98.4 | 94.6 / 94.8 / 95.0 | 92.5 / 93.6 / 94.1 | 94.2 / 94.8 / 95.1 |
| 1.00 | 45.6 / 41.4 / 40.5 | 55.2 / 52.7 / 52.6 | 35.3 / 37.9 / 38.3 | 48.3 / 48.6 / 49.2 |

칸마다 1-shot / 2-shot / 4-shot 순서다 (Table 4). 0.95~0.99에서는 차이가 0.5%p 이하다. 직접 계산한 네 category의 평균에서는 I-AUROC 1.6%p, PRO 3.0%p로 차이가 더 컸다.

해상도는 448 이상에서 거의 변하지 않는다. MVTec-AD의 1-shot I-AUROC는 448에서 98.06, 672에서 97.97이고, VisA는 92.52와 93.02다 (Fig. 4, 그래프에서 읽은 값). 672는 448보다 backbone 연산량이 2.52배다.

Layer 선택은 결과에 영향이 크다. 마지막 layer만 쓰면 4-shot I-AUROC가 MVTec-AD 97.6, VisA 89.3으로, 중간 7개 layer의 평균(98.4, 94.1)보다 낮다 (Table 3).

회전 augmentation의 ablation은 없다. 회전 조건만 바꿔 1-shot 성능을 직접 계산했다. 칸마다 I-AUROC / PRO 순서다.

| 조건 | 평균 r | candle | cashew | macaroni2 | pcb3 | 평균 |
|---|---|---|---|---|---|---|
| 회전 없음 | 160 | 94.1 / 97.0 | 95.6 / 98.1 | 61.7 / 87.9 | 79.3 / 81.2 | 82.7 / 91.0 |
| 회전, 빈 곳을 0으로 (공식 코드) | 315 | 92.4 / 96.2 | 95.4 / 97.9 | 64.4 / 88.2 | 71.5 / 72.6 | 80.9 / 88.7 |
| 회전, 빈 곳을 반사로 | 323 | 93.6 / 96.7 | 95.5 / 98.0 | 65.9 / 90.5 | 71.6 / 76.5 | 81.7 / 90.4 |

방향이 고정된 candle, cashew, pcb3에서는 회전하지 않은 결과가 가장 높고, pcb3의 I-AUROC는 7.8%p 차이가 난다. 방향이 일정하지 않은 macaroni2에서는 회전하지 않으면 I-AUROC가 2.7%p 낮아진다. 회전 이미지를 넣으면 r이 160에서 315로 늘어난다. 정상으로 인정하는 방향이 두 배가 되므로 결함 patch의 residual도 작아진다. 정상 patch에 대한 결함 patch의 residual 비율은 회전을 넣을 때 candle에서 10.2배가 6.8배로, pcb3에서 5.1배가 3.4배로 낮아졌다. 빈 곳을 반사로 채우면 네 category 모두에서 0으로 채운 결과보다 높았다.

## 한계와 의문점

### 점수 함수를 비교한 결과의 부재

논문의 중심 주장은 강한 feature가 있으면 간단한 통계 모형으로 충분하다는 것이다. 이 주장을 확인하려면 같은 feature에서 점수 함수만 바꾼 비교가 필요하다. 논문이 비교한 AnomalyDINO는 backbone, 해상도에 따른 patch 수, 회전 수, 배경 mask가 모두 다르다. 같은 feature를 쓴 비교는 Table 9의 실행 시간뿐이고 정확도는 없다. 직접 계산한 결과에서는 kNN의 평균 I-AUROC가 더 높았다. TIPS ViT-B와 네 category의 결과이므로 DINOv2-G에서도 같다고 할 수는 없지만, 논문의 주장에 필요한 비교가 빠져 있다는 점은 달라지지 않는다.

### 설정을 고른 데이터

논문은 SubspaceAD를 parameter-free라고 설명한다. 학습하는 parameter는 없지만 정해야 하는 값은 layer 범위, τ, ρ, $$N_a$$, 해상도, filter의 σ로 여섯 개다. ρ, $$N_a$$, σ에는 ablation이 없다. 나머지 ablation은 MVTec-AD와 VisA의 test set으로 측정했고, 선택한 값은 같은 test set에서 가장 높거나 거의 가장 높은 값이다. 별도의 검증 데이터로 고르는 절차는 없다. 다른 제품에서도 22~28번 layer가 가장 좋은지는 확인되지 않았다.

### 공개 코드의 재현성

Table 1은 seed 5개의 평균과 표준편차다. 공개 코드는 seed를 42로 고정하고 바꾸는 인자를 제공하지 않으므로, 스크립트를 그대로 실행해서는 이 값을 얻을 수 없다. 앞에서 확인한 PRO 계산 방식과 wood, zipper의 회전 누락도 논문과 다르다. `requirements.txt`에는 패키지 버전이 없다.

### 위치 정보

점수는 patch feature 하나만으로 정해지고 μ와 C는 모든 위치가 공유한다. 정상 부품이 잘못된 위치에 있거나 부품이 빠져 정상 배경이 드러난 경우에는 residual이 커지기 어렵다. 논문도 transistor의 PRO 68.9와 누락된 부품을 실패 사례로 제시한다 (Appendix F).

## 실무 적용 시 고려사항

### 임계값

논문은 AUROC, AUPR, PRO만 보고한다. 모두 임계값이 필요 없는 지표다. 실제 검사에서는 정상과 이상을 가르는 값을 정해야 하는데, 정상 이미지가 몇 장뿐이라 fitting에 쓴 patch의 residual로 정하기 쉽다.

식 3처럼 residual을 Gaussian으로 보면 임계값을 식으로 구할 수 있다. $$y_i \sim \mathcal{N}(0, \lambda_i)$$이면 S의 평균은 $$\theta_1 = \sum_{i \gt r}\lambda_i$$이고 분산은 $$2\theta_2 = 2\sum_{i \gt r}\lambda_i^2$$다. 평균과 분산이 같은 $$g\chi^2_h$$로 근사하면 g와 h는 다음과 같다. 통계적 공정 관리에서 residual의 관리 한계를 구할 때 쓰는 근사다([SAS/QC 문서](https://support.sas.com/documentation/cdl/en/qcug/68161/HTML/default/qcug_mvpmonitor_details02.htm)).

$$
g = \frac{\theta_2}{\theta_1}, \qquad h = \frac{\theta_1^2}{\theta_2}
$$

직접 계산한 네 category에서 h는 317~333이다. 이 근사로 99% 한계를 구하면 fitting에 쓴 patch에서도 24~30%가 한계를 넘는다. Residual의 분포가 Gaussian 가정과 크게 다르다는 뜻이다. 식 3은 점수의 형태를 설명하는 데에는 쓸 수 있지만 임계값을 정하는 데에는 쓸 수 없다.

분위수를 직접 쓰더라도 fitting에 쓴 patch의 값을 사용하면 안 된다. 정상 이미지 4장으로 fitting하고, 정상 test patch 가운데 임계값을 넘는 비율(%)을 구했다. 목표는 1%다.

| 임계값 | candle | cashew | macaroni2 | pcb3 |
|---|---|---|---|---|
| Fitting에 쓴 patch의 99% 분위수 | 6.3 | 5.1 | 6.5 | 3.2 |
| 한 장씩 뺀 fitting의 99% 분위수 | 1.1 | 0.7 | 1.0 | 1.1 |

둘째 방법은 4장 가운데 한 장을 빼고 나머지로 fitting한 뒤, 뺀 이미지의 residual을 구하는 과정을 네 번 반복한다. 이미지 점수에서도 차이가 크다. Fitting에 쓴 이미지 4장의 점수 가운데 최댓값을 임계값으로 하면 정상 test 이미지의 64~91%가 불량으로 판정된다. 뺀 이미지에서 구한 점수의 최댓값을 쓰면 2~33%가 된다. 이때 불량 이미지의 검출률은 32~75%다. 정상 이미지 4장으로는 이미지 단위의 임계값을 안정적으로 정하기 어렵다.

### 회전 사용 여부

제품이 놓이는 방향이 고정된 공정에서는 회전을 빼고 시작하는 것이 낫다. 위의 계산에서 성능이 높았고, rank가 절반이 되어 저장 용량과 곱셈도 절반으로 줄었다. 공식 코드 기준으로 1-shot fitting에 필요한 backbone 실행도 62번에서 2번이 된다. 방향이 일정하지 않은 제품에서는 회전을 사용하고, 빈 곳은 0이 아니라 반사로 채운다.

### 라벨이 없는 이미지로 fitting할 때

생산 라인에서 모은 이미지를 검수하지 않고 fitting에 쓰면 batched 0-shot과 같은 조건이 된다. 결함이 섞였을 가능성이 있으면 residual 상위 1%의 patch를 빼고 한 번 더 fitting한다. 추가되는 연산은 공분산 계산과 고유값 분해 한 번이다. pcb3처럼 성능이 오르지 않는 제품도 있으므로 소량의 라벨로 확인한다.

### 연산량과 배포

1. Backbone은 29번째 block까지만 실행한다. 결과는 같고 backbone 연산량이 27.5% 줄어든다.
2. Attention map을 저장하지 않는다. 공식 코드는 배경 mask를 쓰지 않을 때도 `output_attentions=True`로 모든 layer의 attention map을 메모리에 남긴다. 672×672에서 token은 2,309개, head는 24개이므로 이미지 한 장에 float32로 20.5 GB다. 448×448에서도 4.1 GB다. Mask를 쓰지 않으면 이 값은 결과에 영향을 주지 않는다.
3. 점수는 $$\lVert u\rVert^2 - \lVert C^\top u\rVert^2$$로 계산한다. 행렬곱 한 번과 제곱합 두 번이어서 ONNX로 내보내기 쉽다. FP16에서는 뺄셈의 두 값을 FP32로 계산해야 한다.
4. 작은 backbone을 쓸 때는 scoring 시간을 따로 측정한다. Table 9의 74.1 ms가 patch 수에 비례한다면 448×448에서는 약 33 ms이고, Table 10의 ViT-S 전체 시간 36 ms의 대부분이 된다(추정). Backbone을 줄인 효과를 얻으려면 scoring도 GPU에서 실행해야 한다.

### 라이선스

2026년 4월 5일 커밋에는 LICENSE 파일이 없고 README에도 이용 조건이 없다. 코드를 가져다 쓰려면 저자에게 확인해야 한다. DINOv2의 코드와 가중치는 Apache 2.0이다. 방법 자체는 간단하므로 직접 구현할 수 있다. 다음은 이 글의 계산에 쓴 fitting과 scoring을 줄인 것이다. r은 논문처럼 누적 분산 비율로 정하고, 점수는 앞에서 정리한 식으로 계산한다.

```python
import numpy as np

def fit(F, tau=0.99):          # F: 정상 patch feature (n, D)
    F = F.astype(np.float64)
    mu = F.mean(0)
    lam, V = np.linalg.eigh(np.cov(F, rowvar=False))
    lam, V = lam[::-1], V[:, ::-1]
    r = np.searchsorted(np.cumsum(lam) / lam.sum(), tau) + 1
    return mu, V[:, :r]

def score(X, mu, C):           # X: test patch feature (m, D)
    u = X - mu
    return (u ** 2).sum(1) - ((u @ C) ** 2).sum(1)
```

## 결론

SubspaceAD는 정상 이미지 1~4장의 DINOv2 feature에 PCA를 한 번 적용해 이상을 찾는다. 학습하는 parameter가 없고, 저장하는 값은 μ와 C뿐이며, 점수는 $$\lVert u\rVert^2 - \lVert C^\top u\rVert^2$$로 계산된다. AnomalyDINO와 비교하면 PRO가 MVTec-AD에서 1.7~1.8%p, VisA에서 1.9~3.0%p 높다. 구현이 짧고 memory bank가 필요 없으므로 few-shot 외관 검사의 기준 모델로 쓰기 좋다.

다만 이 성능에서 점수 함수와 DINOv2-G가 각각 얼마나 기여했는지는 논문의 실험으로 알 수 없다. 작은 backbone으로 직접 계산한 결과에서는 kNN보다 항상 높지는 않았고, 회전 augmentation은 방향이 고정된 제품에서 성능을 낮췄다. 적용할 때는 회전 여부와 ρ를 제품별로 정하고, 임계값은 fitting에 쓰지 않은 정상 이미지로 정해야 한다.
