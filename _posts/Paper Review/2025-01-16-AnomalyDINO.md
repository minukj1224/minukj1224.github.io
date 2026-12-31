---
layout: post
title: "[논문리뷰] AnomalyDINO: Boosting Patch-based Few-shot Anomaly Detection with DINOv2"
date: 2025-01-16 12:06:00 +0900
categories:
  - 논문리뷰
tags:
  - Anomaly Detection
  - Few-Shot Learning
  - Vision Transformer
  - WACV 2025
excerpt: "AnomalyDINO 논문 리뷰. DINOv2 patch feature의 최근접 거리만으로 정상 이미지 한 장에서 이상을 찾는 WACV 2025 논문으로, 수식 유도와 공개 데이터를 이용한 검증을 함께 정리했다."
math: true
---

> WACV 2025. [[논문 링크](https://arxiv.org/abs/2405.14529)] [[Github](https://github.com/dammsi/AnomalyDINO)]  
> 저자: Simon Damm, Mike Laszkiewicz, Johannes Lederer, Asja Fischer (Ruhr University Bochum, University of Hamburg)  
> 출판일: 2024년 5월 23일 (arXiv)  
> 리뷰 기준: arXiv v2 (2024년 9월 12일), 공식 저장소 2024년 9월 27일 커밋

## 소개

새 제품의 외관 검사를 시작할 때는 불량 이미지는 물론이고 정상 이미지도 몇 장뿐인 경우가 많다. Few-shot anomaly detection은 정상 이미지 1~16장만으로 결함을 찾는 문제다. WinCLIP과 APRIL-GAN은 CLIP의 text prompt를 함께 사용해 이 문제를 풀었다. AnomalyDINO는 text 없이 시각 feature만으로 같은 수준에 도달할 수 있는지를 다룬다.

방법은 PatchCore를 단순하게 만든 것이다. DINOv2로 정상 이미지의 patch feature를 추출해 모두 저장하고, test patch마다 가장 가까운 저장 feature까지의 cosine distance를 구한다. 이 거리의 상위 1%를 평균한 값이 이미지 점수다. 학습은 없으며, 정상 이미지를 회전해 저장 feature를 늘리는 과정과 배경 patch를 제외하는 과정을 전처리로 더한다.

1-shot의 image-level AUROC(I-AUROC)는 MVTec-AD에서 96.6으로, WinCLIP+의 93.1보다 3.5%p 높다. VisA에서는 87.4로 APRIL-GAN의 91.2보다 낮고, 16-shot에서는 94.8로 가장 높다 (Table 2, 3).

식 1~7을 풀고, 공식 코드와 비교 논문의 표를 대조하고, VisA의 test 이미지 전체로 점수 계산 방식을 확인했다. 확인한 내용은 다음과 같다.

1. 상위 1%의 기준이 논문의 설명과 공식 코드에서 다르다. 논문은 배경을 뺀 patch의 1%라고 설명하지만 코드는 배경을 포함한 patch 수로 개수를 정한다. 물체가 이미지의 10%이면 1개가 아니라 10개를 평균한다.
2. VisA의 결함은 84%가 점수에 평균하는 patch 수보다 작다. 이때 점수에는 정상 patch의 거리가 함께 들어간다.
3. 배경 마스크는 물체가 이미지의 약 12~50%일 때만 안정적으로 동작한다. 범위를 벗어나면 배경이 선택되거나 마스크가 비고, 빈 마스크의 이미지 점수는 0이 된다.
4. Batched zero-shot은 같은 결함이 여러 장에 반복되면 결함을 정상으로 판단한다. 필요한 조건을 식으로 유도하고 합성 feature로 확인했다.
5. MVTec-AD 비교 표에서 SPADE와 PatchCore의 1-shot과 2-shot 결과가 서로 바뀌어 있다.
6. VisA의 cashew는 이미지 가장자리의 평균색만으로 I-AUROC 96.4가 나온다. 정상 이미지와 결함 이미지의 촬영 조건이 달라서 image-level 점수를 해석할 때 주의해야 한다.

## 전체 구조

처리 순서는 다음과 같다. 해상도 448, backbone은 DINOv2 ViT-S/14인 기본 설정을 기준으로 적었다.

1. 정상 이미지 k장을 준비한다. 기본 설정인 'agnostic' 전처리는 45° 간격으로 회전한 이미지를 포함해 한 장에서 8장을 만든다.
2. 짧은 변이 448이 되도록 줄이고, 양 변이 14의 배수가 되도록 잘라 낸다.
3. 마지막 block의 patch feature를 추출한다. 448×448 입력이면 32×32 = 1,024개이고 384차원이다.
4. Feature를 모두 memory bank에 저장한다 (식 1).
5. Test 이미지도 같은 방법으로 feature를 추출하고, 정해 둔 category에서는 배경 patch를 제외한다.
6. 남은 patch마다 memory bank에서 가장 가까운 feature까지의 cosine distance를 구한다 (식 2, 3).
7. 거리의 상위 1%를 평균해 이미지 점수로 쓴다 (식 4). Anomaly map은 거리 map을 원본 해상도로 bilinear upsampling하고 σ = 4인 Gaussian filter를 적용해 얻는다.

PatchCore는 WideResNet-50의 중간 layer 두 개를 합치고, 이웃 patch의 feature를 평균하고, coreset으로 저장 개수를 줄이고, 이미지 점수를 이웃 거리로 보정한다. AnomalyDINO에는 이 네 단계가 모두 없다. Backbone을 바꾸어 layer 선택과 feature 가공을 생략한 것이 논문의 핵심이다.

## Memory Bank와 최근접 거리 (식 1~3)

정상 이미지 집합의 모든 patch feature를 모은 것이 memory bank다 (식 1). f는 이미지 한 장을 n개의 patch feature로 바꾸는 backbone이다.

$$
\mathcal{M} = \bigcup_{x^{(i)} \in X_{\mathrm{ref}}} \left\{ p_j^{(i)} \;\middle\vert\; f(x^{(i)}) = (p_1^{(i)}, \dots, p_n^{(i)}),\ j \in [n] \right\}
$$

Test patch의 점수는 가장 가까운 저장 feature까지의 거리이고 (식 2), 거리로는 cosine distance를 쓴다 (식 3).

$$
d_{\mathrm{NN}}(p; \mathcal{M}) = \min_{p_{\mathrm{ref}} \in \mathcal{M}} d(p, p_{\mathrm{ref}}), \qquad d(x, y) = 1 - \frac{\langle x, y \rangle}{\lVert x \rVert \, \lVert y \rVert}
$$

공식 코드는 cosine distance를 직접 계산하지 않고 FAISS의 L2 검색을 쓴다. 두 feature를 길이 1로 정규화하면 제곱 거리가 다음과 같이 정리된다.

$$
\lVert \hat{x} - \hat{y} \rVert^2 = \lVert \hat{x} \rVert^2 + \lVert \hat{y} \rVert^2 - 2 \langle \hat{x}, \hat{y} \rangle = 2 - 2 \langle \hat{x}, \hat{y} \rangle = 2\, d(x, y)
$$

FAISS의 `IndexFlatL2`는 제곱 거리를 반환하므로 2로 나누면 식 3이 된다. 두 거리의 순위가 같아서 최근접 feature도 같다. 무작위 벡터 1,000쌍에 대입하면 두 값의 차이는 최대 $$4.4 \times 10^{-16}$$이다.

간단한 예로 test feature가 (3, 4), 저장된 feature가 (4, 3), (0, 2), (5, 0)이라고 가정한다. 설명을 위해 임의로 정한 값이다. Cosine similarity는 24/25 = 0.96, 8/10 = 0.8, 15/25 = 0.6이고 거리는 0.04, 0.2, 0.4다. 최솟값 0.04가 이 patch의 점수다. 정규화한 (0.6, 0.8)과 (0.8, 0.6)의 제곱 거리는 0.04 + 0.04 = 0.08이고 절반이 0.04로 같다.

### 저장 용량과 검색 연산량

정상 이미지 k장에서 회전으로 r장씩 만들면 저장 feature는 krn개다. Feature가 D차원이면 저장에 float32로 4krnD byte, test 이미지 한 장을 검색하는 데 다음 연산이 필요하다.

$$
\mathrm{MACs}_{\mathrm{search}} = n \cdot (k r n) \cdot D = k\, r\, n^2 D
$$

n = 1,024, D = 384를 넣고, 논문이 Table 9에서 측정한 추론 시간을 함께 적었다. 전체 이미지를 쓰는 경우는 MVTec-AD의 category당 평균 학습 이미지 수인 242장으로 계산했다.

| 설정 | 저장 feature 수 | 저장 용량 | 검색 MACs | 추론 시간 (논문) |
|---|---|---|---|---|
| 1-shot, 회전 8장 | 8,192 | 12.6 MB | 3.2 G | 60 ms |
| 16-shot, 회전 8장 | 131,072 | 201 MB | 51.5 G | 63 ms |
| 전체, 회전 없음 | 247,740 | 381 MB | 97.4 G | 67 ms |
| 전체, 회전 8장 | 1,981,918 | 3.04 GB | 779 G | 130 ms |

ViT-S/14의 연산량은 448×448에서 약 31.7 G다 (직접 계산). 1-shot의 검색은 backbone의 10분의 1이지만 16-shot부터는 검색이 더 크다. 논문의 추론 시간이 거의 늘지 않는 것은 A40 GPU에서 검색을 병렬로 처리하기 때문으로 보인다. CPU나 edge 장비에서는 이 차이가 그대로 드러난다. 해상도를 448에서 672로 올리면 n이 2.25배가 되므로 저장 용량은 2.25배, 검색은 5.06배가 된다.

## 이미지 점수 (식 4)

이미지 점수는 patch 거리 집합에 통계량 q를 적용한 값이고, 논문은 q로 상위 1%의 평균을 쓴다.

$$
s(x_{\mathrm{test}}) = q\left(\{ d_{\mathrm{NN}}(p_1; \mathcal{M}), \dots, d_{\mathrm{NN}}(p_n; \mathcal{M}) \}\right), \qquad q(\mathcal{D}) = \mathrm{mean}\left(H_{0.01}(\mathcal{D})\right)
$$

거리를 큰 순서로 $$d_{(1)} \ge d_{(2)} \ge \dots \ge d_{(n)}$$이라고 쓰면 다음과 같다.

$$
s = \frac{1}{K} \sum_{i=1}^{K} d_{(i)}, \qquad K = \lfloor 0.01\, n \rfloor
$$

448×448에서는 K = 10, 672×672에서는 K = 23이다. 논문은 이 값을 99% 분위수의 tail value at risk, 즉 분위수를 넘는 값들의 평균에 대한 추정으로 설명한다. K = 1이면 최댓값이고 K = n이면 전체 평균이다.

### 최댓값과 상위 1% 평균의 분산

논문은 상위 1%를 고른 이유를 한 patch의 큰 값에 덜 민감하기 때문이라고 설명하지만 식으로 보이지는 않는다. 정상 patch 거리의 윗부분이 scale θ인 지수분포를 따른다고 가정하면 두 통계량을 닫힌 형태로 비교할 수 있다. 지수분포의 순서통계량은 서로 독립인 표준 지수분포 변수 $$E_j$$의 합으로 쓸 수 있다.

$$
d_{(i)} = \theta \sum_{j=i}^{n} \frac{E_j}{j}
$$

이 식을 상위 K개 평균에 넣는다. $$j \le K$$인 $$E_j$$는 $$d_{(1)}, \dots, d_{(j)}$$에 j번, $$j \gt K$$인 $$E_j$$는 K번 나타난다.

$$
s = \theta \left( \frac{1}{K} \sum_{j=1}^{K} E_j + \sum_{j=K+1}^{n} \frac{E_j}{j} \right)
$$

$$E_j$$의 평균과 분산이 모두 1이므로 점수의 평균과 분산은 다음과 같다. $$H_m$$은 1부터 m까지 역수의 합이다.

$$
\mathbb{E}[s] = \theta \left( 1 + H_n - H_K \right), \qquad \mathrm{Var}[s] = \theta^2 \left( \frac{1}{K} + \sum_{j=K+1}^{n} \frac{1}{j^2} \right)
$$

n = 1,024를 넣은 결과다. 난수 5만 회로 구한 값과 소수 둘째 자리까지 같다.

| K | 평균 (θ 단위) | 표준편차 (θ 단위) |
|---|---|---|
| 1 (최댓값) | 7.51 | 1.28 |
| 2 | 7.01 | 0.95 |
| 5 | 6.23 | 0.62 |
| 10 (상위 1%) | 5.58 | 0.44 |
| 51 (상위 5%) | 3.99 | 0.20 |

최댓값에서 상위 10개 평균으로 바꾸면 정상 이미지 점수의 표준편차가 2.9분의 1로 줄어든다. 정상 이미지끼리의 점수 차이가 작아지므로 결함 이미지의 점수가 조금만 높아도 구분된다. 실제 거리는 이웃한 patch끼리 상관이 있어 감소 폭이 이보다 작다. 뒤의 직접 계산에서는 평균 1.6분의 1이었다.

### 결함의 크기에 따른 차이

평균을 쓰면 작은 결함의 점수는 낮아진다. 결함이 patch m개에 걸쳐 있고 그 거리가 모두 δ이며 $$m \lt K$$이면 나머지 K − m개는 정상 patch의 상위 값이 채운다.

$$
s \approx \frac{m}{K}\, \delta + \frac{K - m}{K}\, \bar{d}_{\mathrm{normal}}
$$

K = 10일 때 patch 하나짜리 결함은 δ의 10분의 1만 점수에 반영된다. 분산이 줄어드는 이득과 신호가 줄어드는 손실 가운데 어느 쪽이 큰지는 m과 δ에 따라 다르다. 앞의 지수분포 모델에서 결함 patch의 거리를 평균 δ, 표준편차 θ인 정규분포로 두고 이미지 2만 장씩으로 AUROC를 계산했다.

| 결함 거리 | 결함 patch 수 | K = 1 | K = 3 | K = 10 |
|---|---|---|---|---|
| 7θ | 1 | 0.615 | 0.647 | 0.650 |
| 7θ | 3 | 0.717 | 0.819 | 0.867 |
| 7θ | 10 | 0.822 | 0.947 | 0.998 |
| 10θ | 1 | 0.935 | 0.898 | 0.809 |
| 10θ | 3 | 0.973 | 0.998 | 0.994 |
| 10θ | 10 | 0.987 | 1.000 | 1.000 |

결함의 거리가 정상 patch의 최댓값(평균 7.51θ)보다 확실히 크고 patch 하나에만 나타나면 최댓값이 낫다. 그 밖의 경우에는 여러 개를 평균하는 쪽이 낫다. 결함이 뚜렷하면 K가 결함의 patch 수와 비슷할 때, 약하면 그보다 클 때 AUROC가 가장 높다.

실제 결함의 크기를 확인하기 위해 VisA test set의 결함 이미지 1,200장에서 마스크 넓이를 patch 단위로 계산했다. 입력은 논문과 같이 짧은 변을 448로 줄인 크기다. 가로세로 비율 때문에 이미지당 patch는 1,088~1,664개이고 K는 10~16이다.

| 항목 | 448 | 672 |
|---|---|---|
| 결함 patch 수의 중앙값 | 2.6 | 5.8 |
| K | 10~16 | 24~37 |
| 결함이 K개 patch보다 작은 이미지 | 84% | 84% |
| 결함이 patch 하나보다 작은 이미지 | 24% | 11% |

결함 넓이의 중앙값은 이미지의 0.19%로 1%의 5분의 1이다. VisA에서는 대부분의 결함이 K개를 채우지 못하고, 점수에는 정상 patch의 거리가 함께 들어간다. 해상도를 672로 올려도 K가 같은 비율로 늘어나므로 이 비율은 변하지 않는다.

### 마스크를 쓸 때의 1%

논문은 마스크와 해상도에 따라 이미지당 patch가 200~1,000개이므로 2~10개를 평균한다고 적었다. 배경을 뺀 patch 중에서 1%를 고른다는 뜻이다. 공식 코드는 다르게 계산한다. 배경 patch의 거리를 0으로 채운 배열을 만든 다음, 배열 전체의 길이로 K를 정한다.

```python
output_distances = np.zeros_like(mask2, dtype=float)
output_distances[mask2] = distances.squeeze()
...
anomaly_scores[...] = mean_top1p(output_distances.flatten())
```

AUROC를 계산하는 `eval_classification`도 0이 포함된 배열을 읽어 같은 함수를 적용한다. 배경은 0이라 상위에 들지 않으므로, 이미지에서 물체가 차지하는 비율이 ρ이면 실제로는 물체 patch의 상위 1%/ρ를 평균한다.

| 물체 비율 ρ | 물체 patch 수 | 논문 설명의 K | 코드의 K | 물체 patch 기준 비율 |
|---|---|---|---|---|
| 1.0 | 1,024 | 10 | 10 | 1% |
| 0.5 | 512 | 5 | 10 | 2% |
| 0.2 | 204 | 2 | 10 | 4.9% |
| 0.1 | 102 | 1 | 10 | 9.8% |

마스크는 VisA의 열두 category 모두와 MVTec-AD의 다섯 category에 쓰이므로, 표의 수치도 이 코드로 계산했다면 영향을 받는다. 물체가 작을수록 두 방식의 차이가 크다. 예시 그림에 표시되는 점수는 물체 patch만으로 계산하므로, 저장된 점수와 그림의 점수도 서로 다르다.

## 배경 마스크와 회전

### 1주성분 임계값의 조건

마스크는 patch feature에 PCA를 적용해 1주성분 점수가 10보다 큰 patch를 물체로 보는 방식이다. 논문은 물체가 patch의 50% 이상을 차지하는 근접 촬영에서 자주 실패한다고 관찰했지만 이유는 설명하지 않는다. 이 현상은 PCA가 평균을 빼는 것에서 유도된다.

물체와 배경의 feature 평균이 거리 Δ만큼 떨어져 있고 물체가 전체의 ρ를 차지한다고 가정한다. 전체 평균은 $$\mu = \rho\, \mu_{\mathrm{obj}} + (1 - \rho)\, \mu_{\mathrm{bg}}$$이므로 평균을 뺀 뒤의 1주성분 점수는 다음과 같다.

$$
z_{\mathrm{obj}} = (1 - \rho)\, \Delta, \qquad z_{\mathrm{bg}} = -\rho\, \Delta
$$

물체가 클수록 평균이 물체 쪽으로 이동해 물체의 점수가 작아진다. 물체가 임계값을 넘으려면 다음 조건이 필요하다.

$$
(1 - \rho)\, \Delta \gt 10 \iff \rho \lt 1 - \frac{10}{\Delta}
$$

Δ = 20이면 상한이 50%다. 논문이 관찰한 50%와 같은 수준이지만, DINOv2의 실제 Δ는 논문에 없으므로 값이 일치하는지는 확인하지 못했다. 상한은 Δ에 따라 달라진다. 임계값 10은 정규화하지 않은 feature에 적용하는 절댓값이므로 backbone이나 feature의 크기가 바뀌면 다시 정해야 한다.

### 부호를 정하는 규칙

PCA의 부호는 임의로 정해지므로 물체가 양수인지 음수인지 알 수 없다. 코드는 이미지 중앙의 가로세로 60% 영역에서 마스크가 35% 이하이면 부호를 뒤집는다. 물체가 중앙에 크게 놓인다는 가정이다. 32×32 grid에서 이 영역은 19×19 = 361개이고 35%는 126개이므로, 물체가 전체의 약 12%보다 작으면 올바른 마스크도 뒤집힌다. 뒤집은 뒤에는 배경의 점수가 ρΔ로 10보다 작아 아무 patch도 선택되지 않는다.

이 규칙을 그대로 구현하고 Δ = 20인 합성 feature를 넣어 확인했다. 물체는 중앙에 놓인 정사각형이고, 1주성분에서 물체의 점수가 양수로 나온 경우와 음수로 나온 경우를 모두 계산했다. 표에는 최종 마스크가 가리키는 영역을 적었다.

| 물체 비율 ρ | 물체의 점수가 양수 | 물체의 점수가 음수 |
|---|---|---|
| 0.10 | 빈 마스크 | 물체 |
| 0.14 | 물체 | 물체 |
| 0.25 | 물체 | 물체 |
| 0.47 | 물체 | 물체 |
| 0.66 | 배경 | 빈 마스크 |

물체가 약 12~50%일 때만 부호와 관계없이 물체가 선택된다. Δ를 30으로 바꾸면 ρ = 0.66에서도 물체가 선택되고 0.77에서 실패해, 앞에서 유도한 상한 67%와 맞는다. 마스크가 비면 모든 거리가 0으로 채워져 이미지 점수도 0이 된다. 결함이 있어도 가장 정상적인 이미지로 판정되므로, 코드를 가져다 쓸 때는 빈 마스크를 오류로 처리해야 한다.

어떤 category에 마스크를 쓸지는 첫 번째 정상 이미지에 적용한 결과를 확인해 정한다. 코드에는 그 결과가 category별 목록으로 들어 있다. MVTec-AD에서는 capsule, hazelnut, pill, screw, toothbrush에만 쓰고, texture 다섯 종류와 마스크가 맞지 않은 다섯 종류에는 쓰지 않는다 (Table 8). 'Agnostic' 설정도 마스크의 사용 여부는 제품마다 정해 주어야 한다.

### 회전

회전은 0°부터 315°까지 45° 간격이고, 이미지 바깥의 빈 영역은 경계를 반사해 채운다. MVTec-AD의 screw는 test 이미지의 각도가 제각각이어서 1-shot I-AUROC가 65.6에서 89.2로 오른다. 반대로 회전 자체가 결함이면 검출하지 못한다. Transistor의 misplaced는 부품이 돌아간 결함인데, 회전한 정상 이미지가 memory bank에 있으면 가까운 feature를 찾게 된다 (Figure 11). VisA의 pcb1, pcb2, pcb3, macaroni1에서도 회전을 넣으면 I-AUROC가 낮아진다.

## Batched Zero-Shot (식 5~7)

Appendix D는 정상 이미지가 한 장도 없고 test 이미지 묶음만 있는 설정으로 방법을 확장한다. 이미지 j를 채점할 때 나머지 이미지의 patch를 모두 memory bank로 쓴다 (식 5).

$$
\mathcal{M}_j = \bigcup_{x^{(i)} \in X_{\mathrm{test}} \setminus \{ x^{(j)} \}} \left\{ p_m \;\middle\vert\; f(x^{(i)}) = (p_1, \dots, p_n),\ m \in [n] \right\}
$$

이 memory bank에는 결함 patch도 들어 있다. 결함 patch의 최근접 feature가 다른 이미지의 같은 결함일 수 있으므로, 최솟값 대신 거리 분포의 하위 α를 평균한다 (식 6, 7). 논문은 α = 0.1%를 쓴다.

$$
\mathcal{D}(p, \mathcal{M}_j) = \left\{ d(p, p') \mid p' \in \mathcal{M}_j \right\}, \qquad s(p) = \mathrm{mean}\left( L_{\alpha}\left( \mathcal{D}(p, \mathcal{M}_j) \right) \right)
$$

### 같은 결함이 반복될 때의 한계

하위 α 평균이 견디는 결함의 양은 직접 계산할 수 있다. Test 이미지가 N장이면 평균에 들어가는 거리는 α(N − 1)n개다. 전체 이미지의 비율 r에 같은 종류의 결함이 있고 이미지마다 비슷한 patch가 c개라고 가정하면, memory bank에는 r(N − 1)c개의 비슷한 결함 patch가 있다. 이 patch들이 평균에서 차지하는 비율 λ와 점수는 다음과 같다.

$$
\lambda = \min\left( 1, \frac{r\,(N-1)\,c}{\alpha\,(N-1)\,n} \right) = \min\left( 1, \frac{r\,c}{\alpha\, n} \right), \qquad s(p) \approx \lambda\, d_{\mathrm{same}} + (1 - \lambda)\, d_{\mathrm{normal}}
$$

N이 약분되므로 이미지를 더 모아도 개선되지 않는다. 448×448에서 αn = 1.024이므로 rc가 1을 넘으면 결함 patch끼리만 비교하게 된다. 이미지의 10%에 patch 10개짜리 결함이 있으면 이미 λ = 0.98이다.

합성 feature로 확인했다. 이미지 100장, 이미지당 patch 1,024개이고, 같은 결함끼리의 거리는 약 0.15, 정상 feature까지의 거리는 약 0.64가 되도록 만들었다.

| r | c | λ | 점수 (계산) | 점수 (식) |
|---|---|---|---|---|
| 0 | 0 | 0 | 0.636 | 0.636 |
| 2% | 5 | 0.10 | 0.583 | 0.587 |
| 5% | 10 | 0.49 | 0.388 | 0.395 |
| 10% | 10 | 0.98 | 0.149 | 0.154 |
| 10% | 20 | 1 | 0.123 | 0.127 |

논문은 이상 patch가 드물다는 가정을 적어 두었지만 필요한 수준은 제시하지 않는다. 위 식으로 보면 전체에서 결함 patch의 비율이 α인 0.1%보다 충분히 작아야 한다. 같은 설비 문제로 동일한 결함이 반복되는 묶음에서는 이 방법이 결함을 정상으로 판단한다.

공식 코드는 α 분위수를 `kthvalue`로 구하고 그보다 작은 거리만 평균한다. 비교할 이미지가 한 장이면 k = 1이 되어 평균할 값이 없고 결과가 NaN이 된다. 448 해상도에서는 최소 세 장이 필요하다.

## 실험 결과

I-AUROC / PRO를 정리했다 (Table 2, 3). PatchCore는 WinCLIP 논문이 보고한 값이다. 1-shot의 PatchCore는 AnomalyDINO 논문의 표가 아니라 WinCLIP 원 논문의 값을 적었고, 이유는 한계와 의문점에 적었다.

MVTec-AD:

| 방법 | 1-shot | 4-shot | 16-shot |
|---|---|---|---|
| PatchCore | 83.4 / 79.7 | 88.8 / 84.3 | - |
| WinCLIP+ | 93.1 / 87.1 | 95.2 / 89.0 | 94.8 / - |
| APRIL-GAN | 92.0 / 90.6 | 92.8 / 91.8 | 93.2 / 92.6 |
| AnomalyDINO-S (448) | 96.5 / 91.7 | 97.6 / 92.4 | 98.3 / 92.9 |
| AnomalyDINO-S (672) | 96.6 / 92.7 | 97.7 / 93.4 | 98.4 / 94.0 |

VisA:

| 방법 | 1-shot | 4-shot | 16-shot |
|---|---|---|---|
| PatchCore | 79.9 / 80.5 | 85.3 / 84.9 | - |
| WinCLIP+ | 83.8 / 85.1 | 87.3 / 87.6 | 85.0 / - |
| APRIL-GAN | 91.2 / 90.0 | 92.6 / 90.2 | 93.2 / 90.2 |
| AnomalyDINO-S (448) | 85.6 / 90.7 | 91.3 / 92.5 | 93.8 / 93.8 |
| AnomalyDINO-S (672) | 87.4 / 92.5 | 92.6 / 94.1 | 94.8 / 95.3 |

MVTec-AD에서는 모든 shot에서 가장 높다. VisA의 I-AUROC는 1-shot과 2-shot에서 APRIL-GAN보다 3.8%p, 2.5%p 낮고, 4-shot에서 같아지며, 8-shot부터 높다. 1-shot에서 16-shot까지의 상승 폭은 AnomalyDINO가 7.4%p, APRIL-GAN이 2.0%p다. APRIL-GAN은 MVTec-AD의 test set으로 학습한 linear layer를 VisA에 쓰므로 정상 이미지가 적을 때 유리하고, AnomalyDINO는 memory bank에 들어가는 정상 이미지가 늘어야 성능이 오른다. PRO는 1-shot부터 AnomalyDINO가 가장 높다.

1-shot의 결과는 어떤 이미지를 정상 이미지로 고르는지에 크게 의존한다. VisA pcb4의 1-shot I-AUROC는 79.9±13.7이고 16-shot에서는 99.0±0.4다 (Table 6). MVTec-AD의 capsule도 90.2±5.5에서 95.5±0.6으로 바뀐다 (Table 5). 가장 낮은 category는 macaroni2로 1-shot 62.2, 16-shot 77.6이다.

학습 이미지를 모두 쓰면 672 해상도에서 MVTec-AD 99.5, VisA 97.6이다 (Table 7). Batched zero-shot은 94.2와 90.7로, 같은 설정의 MuSc가 보고한 97.8과 92.8보다 낮다 (Table 4).

## Ablation Study

### 점수 함수

1-shot과 16-shot의 I-AUROC다 (Table 10, 448 해상도). D는 patch 거리, A는 upsampling과 Gaussian filter를 적용한 anomaly map이다.

| 데이터 | shot | 상위 1% 평균 | max(D) | max(A) |
|---|---|---|---|---|
| MVTec-AD | 1 | 96.5 | 95.0 | 94.9 |
| MVTec-AD | 16 | 98.3 | 97.6 | 97.4 |
| VisA | 1 | 85.6 | 82.4 | 80.5 |
| VisA | 16 | 93.8 | 91.6 | 90.5 |

표에 없는 shot까지 포함하면 max(A)는 max(D)보다 MVTec-AD에서 0.1~0.5%p, VisA에서 1.1~1.9%p 낮다. Anomaly map을 만드는 과정에서 patch 하나에만 나타난 큰 값이 낮아지는 것을 원인으로 추정한다. 원본 해상도에서 patch 하나의 폭이 w픽셀이면 bilinear upsampling은 patch 하나짜리 결함을 폭 2w의 삼각형으로 바꾸고, σ인 Gaussian filter를 적용하면 봉우리의 높이는 다음 비율로 줄어든다.

$$
\left( 1 - \frac{\mathbb{E}\lvert X \rvert}{w} \right)^2 = \left( 1 - \frac{\sigma}{w} \sqrt{\frac{2}{\pi}} \right)^2, \qquad X \sim \mathcal{N}(0, \sigma^2)
$$

원본이 1,024×1,024이고 448로 줄이면 w = 32이므로 σ = 4에서 0.81이다. 672로 줄이면 w = 21.3이고 0.72다. Upsampling과 filter를 실제로 적용해 구한 최댓값은 0.809와 0.723이다. 결함이 2×2 patch 이상이면 1.00으로 높이가 유지된다. VisA는 결함의 중앙값이 patch 2.6개이므로 영향을 더 크게 받는다. 다만 정상 patch의 큰 값도 같은 비율로 낮아지므로 항상 불리한 것은 아니다. 아래의 직접 계산에서는 max(A)가 max(D)보다 높았다.

### VisA에서 직접 계산한 점수 함수 비교

같은 비교를 공개 데이터로 직접 계산했다. Backbone은 DINOv2가 아니라 ImageNet으로 지도학습한 AugReg ViT-S/16이다. 따라서 절대 성능은 논문보다 낮고, 점수 함수 사이의 차이만 본다. 짧은 변을 512로 줄여 patch grid를 논문의 448 설정과 같게 맞췄고, 공식 코드처럼 처음 세 장의 학습 이미지를 하나씩 정상 이미지로 썼다. 마스크는 쓰지 않았다. VisA 열두 category의 1-shot I-AUROC 평균은 다음과 같다.

| 이미지 점수 | 회전 없음 | 회전 8장 |
|---|---|---|
| max(D) | 74.1 | 73.0 |
| 상위 2개 평균 | 75.5 | 74.6 |
| 상위 5개 평균 | 76.5 | 75.6 |
| 상위 1% 평균 (10~16개) | 76.9 | 75.7 |
| 상위 50개 평균 | 76.3 | 75.0 |
| 상위 200개 평균 | 74.9 | 73.9 |
| max(A) | 75.6 | 74.8 |

상위 1% 평균이 가장 높고 최댓값보다 약 2.7%p 높다. 논문의 VisA 1-shot에서 두 값의 차이는 3.2%p이므로 backbone이 달라도 같은 경향이다. 회전을 쓴 설정에서 정상 이미지 점수의 표준편차는 최댓값을 상위 1% 평균으로 바꾸면 평균 1.6분의 1이 된다. Category별로는 1.1분의 1에서 2.1분의 1까지다.

결함의 크기에 따라 유리한 K도 달라진다. 결함이 patch 2개보다 작은 이미지만 모으면 상위 5개 평균이 75.3으로 가장 높고, 결함이 상위 1%의 개수 이상인 이미지만 모으면 평균하는 개수를 200개까지 늘려도 85.4에서 87.3으로 계속 오른다. Category별로는 macaroni1, macaroni2, pipe fryum에서 최댓값이 상위 1% 평균보다 높다. 결함의 중앙값이 patch 0.8개인 macaroni1은 77.1과 70.0으로 차이가 7.1%p다.

회전을 넣으면 1.2%p 낮아지고, 가장 크게 낮아지는 category는 pcb1로 83.8에서 77.3이 된다. 논문이 pcb1에서 관찰한 방향과 같다. Layer의 영향도 컸다. 8번째 block의 feature를 쓰면 회전 없이 80.7로 마지막 block의 76.9보다 3.8%p 높다. 지도학습한 이 backbone에서는 layer를 골라야 하므로, 마지막 layer만으로 충분하다는 논문의 결과를 다른 backbone에 그대로 적용할 수 없다.

상위 1%로 뽑힌 patch의 위치도 확인했다. 결함과 겹치는 patch는 24%이고, 결함에서 두 칸 이내까지 넓혀도 31%다. 결함과 그 주변 두 칸을 모두 제외하고 나머지 patch로만 점수를 계산해도 I-AUROC 평균이 64.5로 50보다 높다 (전체 patch를 쓰면 75.7). ViT의 feature는 attention을 거치므로 결함의 영향이 먼 patch까지 퍼졌을 가능성이 있다. 결함과 관계없는 차이가 이미지 자체에 있을 가능성도 있어 한계와 의문점에서 화소값으로 따로 확인했다.

### 추론 시간

Table 9(c)는 해상도별 추론 시간이다. 224, 448, 672, 896에서 43, 60, 86, 141 ms다. Patch 수가 256, 1,024, 2,304개인 앞의 세 점에 직선을 맞추면 다음과 같다.

$$
t \approx 38.0 + 0.0209\, n \ \mathrm{(ms)}
$$

448에서 60 ms 가운데 약 38 ms는 patch 수와 관계없는 시간이다. 공식 코드에서 시간 측정은 이미지 파일을 읽기 전에 시작하므로, 파일 읽기와 디코딩, CPU에서 하는 resize가 포함된다. 896에서는 직선의 예측인 124 ms보다 실제 시간이 길어 attention의 제곱항이 드러난다. 카메라에서 받은 이미지를 바로 GPU로 넘기는 장비라면 이보다 짧아질 수 있다. 이 부분은 측정하지 않은 추정이다.

마스크를 쓰면 55 ms에서 68 ms로 13 ms가 늘어난다. PCA와 형태학 연산을 CPU에서 처리하기 때문으로 보인다. 회전은 memory bank를 만드는 시간을 0.17초에서 0.51초로 늘리지만 추론 시간에는 영향이 없다. Backbone을 S, B, L, G로 키우면 60, 84, 141, 306 ms다. MVTec-AD에서는 가장 작은 S의 I-AUROC가 가장 높고, VisA에서는 큰 모델이 조금 높다 (Figure 14).

## 한계와 의문점

### VisA의 image-level 점수와 촬영 조건

VisA의 정상 이미지와 결함 이미지 사이에 결함과 관계없는 촬영 조건의 차이가 있는지 확인했다. 짧은 변을 512로 줄인 이미지에서 가장자리 16픽셀 띠만 잘라 평균 RGB를 구하고, 정상 학습 이미지 한 장의 평균 RGB와의 거리를 점수로 썼다. 물체를 전혀 보지 않는 1-shot 검출기다. 결함이 띠에 닿는 이미지 4장은 제외했고, 처음 세 장의 학습 이미지를 하나씩 써서 평균했다.

| Category | 가장자리 평균색 (직접 계산) | AnomalyDINO-S 1-shot (Table 6) |
|---|---|---|
| cashew | 96.4 | 86.1 |
| pcb2 | 88.1 | 84.8 |
| macaroni1 | 86.4 | 87.5 |
| pcb1 | 77.0 | 91.5 |
| fryum | 10.4 | 94.8 |

Cashew와 pcb2에서는 배경색만 비교한 값이 AnomalyDINO의 1-shot보다 높다. Cashew의 가장자리 띠에서 R 채널 평균은 정상 이미지가 39.8, 결함 이미지가 48.6이고, 정상 이미지끼리의 표준편차는 2.8이다. 결함 이미지를 더 밝은 조건에서 촬영한 것으로 추정한다. Fryum의 10.4는 방향이 반대인 경우다. 학습 이미지의 밝기가 정상 test 이미지보다 결함 이미지에 가까워 50보다 크게 낮다.

AnomalyDINO가 배경색으로 결함을 구분했다는 증거는 아니다. VisA에서는 모든 category에 배경 마스크를 쓰기 때문이다. 그러나 조명이 달라지면 물체의 밝기도 함께 달라지므로 마스크만으로 이 차이를 없앨 수는 없다. VisA에서 방법을 비교할 때는 I-AUROC만 보지 말고 PRO 같은 위치 지표를 함께 확인해야 한다.

### 비교 표의 1-shot과 2-shot

Table 2의 MVTec-AD 결과에서 SPADE와 PatchCore는 1-shot이 2-shot보다 높다. WinCLIP 원 논문의 Table 1과 비교하면 두 행이 서로 바뀌어 있다.

| 방법 | shot | AnomalyDINO 논문 | WinCLIP 논문 |
|---|---|---|---|
| SPADE | 1 | 82.9 | 81.0 |
| SPADE | 2 | 81.0 | 82.9 |
| PatchCore | 1 | 86.3 | 83.4 |
| PatchCore | 2 | 83.4 | 86.3 |

Segmentation 지표도 같은 방식으로 바뀌어 있고, VisA 결과는 맞게 옮겨져 있다. APRIL-GAN 논문의 Table 3에 이미 같은 순서로 실려 있어, 그 표를 옮기면서 생긴 것으로 추정한다. 672 해상도 기준으로 PatchCore와의 차이는 1-shot에서 표의 10.3%p가 아니라 13.2%p이고, 2-shot에서 13.5%p가 아니라 10.6%p다. 순위나 결론은 바뀌지 않는다.

### 표준편차의 의미

세 번의 반복은 학습 이미지를 파일 이름 순서로 나누어 첫 k장, 다음 k장, 그다음 k장을 정상 이미지로 쓴 결과다. WinCLIP과 APRIL-GAN의 표준편차는 무작위로 고른 다섯 번의 결과다. 표본을 고르는 방법과 횟수가 다르므로 두 값을 같은 의미로 비교할 수 없다. 파일 순서가 촬영 순서와 같다면 가까운 시점의 이미지가 함께 뽑힐 가능성도 있다.

### 임계값

논문이 보고한 지표는 AUROC, AP, F1-max다. F1-max는 test 라벨로 가장 좋은 임계값을 고른 값이다. 정상 이미지 한 장으로 임계값을 정하는 방법은 다루지 않는다. Memory bank를 만든 이미지로 거리를 재면 자기 자신과 비교하게 되어 0이 나오므로, 임계값을 정하려면 별도의 정상 이미지가 필요하다.

### 의미 수준의 결함

부품의 종류나 위치가 틀린 결함은 patch 하나하나가 정상과 같아서 찾지 못한다. MVTec-AD의 cable에서 전선의 색이 바뀐 cable swap은 AUROC가 50.2±4.9로 무작위와 같다 (Appendix B).

## 실무 적용 시 고려사항

상위 1%라는 비율보다 찾으려는 결함의 크기로 K를 정하는 것이 해석하기 쉽다. 원본의 짧은 변이 H픽셀이고 입력을 S로 줄이면 patch 하나는 원본에서 한 변이 14H/S픽셀이다. 1,024×1,024 원본을 448로 줄이면 32픽셀이고, K = 10은 넓이로 약 101×101픽셀에 해당한다. 이보다 훨씬 작은 결함이 대상이면 해상도를 높이거나 이미지를 나누어 넣고 K를 줄인다.

마스크를 쓰는 경우 공식 코드의 두 가지를 고쳐야 한다. 배경을 0으로 채운 배열의 길이로 K를 정하는 부분과, 마스크가 비었을 때 점수가 0이 되는 부분이다. 다음은 두 가지를 반영한 예다.

```python
import numpy as np

def image_score(dist, mask, k):
    """dist: (H, W) patch distances, mask: True on the object,
    k: number of patches to average"""
    d = dist[mask]
    if d.size == 0:
        raise ValueError("empty mask: treat as a detection failure")
    k = min(k, d.size)
    return float(np.partition(d, d.size - k)[-k:].mean())
```

FAISS가 없어도 정규화한 feature의 행렬 곱과 최댓값으로 같은 거리를 구할 수 있다. Memory bank를 상수로 넣으면 backbone과 함께 ONNX 하나로 내보낼 수 있다. 1-shot은 8,192×384 행렬이므로 부담이 작다. 정상 이미지 100장에 회전까지 쓰면 1.26 GB가 되므로 회전을 빼거나 coreset으로 줄이는 편이 낫다. 논문도 memory bank가 커지면 coreset을 권한다.

성능을 재기 전에 결함과 관계없는 영역의 평균 밝기만으로 정상과 결함이 구분되는지 확인하는 것이 좋다. 구분된다면 두 집합을 다른 조건에서 촬영했을 가능성이 크고, 그 데이터로 구한 I-AUROC는 실제 라인에서 재현되지 않을 수 있다.

회전은 제품이 임의의 방향으로 들어오는 경우에만 쓴다. 방향이 고정된 공정에서는 돌아간 부품이 결함일 수 있는데, 회전 augmentation은 그 결함을 정상으로 등록한다.

공식 코드와 DINOv2 가중치는 Apache-2.0이다. MVTec-AD는 CC BY-NC-SA 4.0으로 상업적 이용이 제한되고, VisA는 CC BY 4.0이다.

## 결론

AnomalyDINO는 DINOv2의 마지막 layer feature와 최근접 거리만으로 few-shot anomaly detection의 기준을 높인 논문이다. PatchCore에 있던 layer 선택, 이웃 평균, coreset, 점수 보정을 없애고도 MVTec-AD 1-shot에서 96.6을 얻었고, 학습이 없어 새 제품에 바로 적용할 수 있다.

이미지 점수에 쓰는 상위 1%는 논문의 설명과 코드의 계산이 다르고, 찾으려는 결함이 작으면 맞지 않는 기준이다. VisA에는 정상 이미지와 결함 이미지의 촬영 조건이 다른 category가 있어 image-level 점수만으로는 방법을 비교하기 어렵다. 실제 제품에 적용할 때는 결함의 크기로 해상도와 K를 정하고, 같은 조건에서 촬영한 정상 이미지를 따로 모아 임계값을 정해야 한다.
