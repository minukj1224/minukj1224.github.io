---
layout: post
title: "[논문리뷰] EfficientSAM: Leveraged Masked Image Pretraining for Efficient Segment Anything"
date: 2024-03-11 22:26:00 +0900
categories:
  - 논문리뷰
tags:
  - Segmentation
  - Segment Anything
  - Knowledge Distillation
  - CVPR 2024
excerpt: "EfficientSAM 논문 리뷰. SAM ViT-H의 특징을 masked image modeling의 복원 목표로 삼아 작은 ViT 인코더를 사전학습한 논문으로, 수식 유도와 연산량 계산, 공개 가중치 측정을 함께 정리했다."
math: true
---

> CVPR 2024. [[논문 링크](https://arxiv.org/abs/2312.00863)] [[Github](https://github.com/yformer/EfficientSAM)]  
> 저자: Yunyang Xiong, Bala Varadarajan, Lemeng Wu, Xiaoyu Xiang, Fanyi Xiao 외 7명 (Meta AI Research)  
> 출판일: 2023년 12월 1일 (arXiv)  
> 리뷰 기준: arXiv v1 (2023년 12월 1일), 공식 코드 2024년 1월 12일 버전

## 소개

SAM(Segment Anything Model)은 점이나 상자로 물체를 지정하면 그 물체의 마스크를 출력하는 모델이다. 이미지 인코더 ViT-H의 파라미터가 632M이고, 프롬프트 인코더와 마스크 디코더는 합쳐서 3.87M이다. 연산량도 대부분 이미지 인코더에 있으므로 SAM을 가볍게 만드는 연구는 주로 이 인코더를 교체한다. MobileSAM은 TinyViT가 ViT-H의 출력 특징을 그대로 따르도록 학습했고, FastSAM은 구조 전체를 YOLOv8 기반의 segmentation 모델로 바꿨다.

EfficientSAM은 ViT-Tiny와 ViT-Small을 이미지 인코더로 사용한다. 먼저 ImageNet-1K에서 이미지 패치의 75%를 가린 뒤 SAM ViT-H의 특징을 복원하도록 사전학습한다. MAE의 복원 목표를 픽셀에서 SAM의 특징으로 바꾼 것이며, 논문은 이 방법을 SAMI(SAM-leveraged masked image pretraining)라고 부른다. 그다음 디코더를 붙여 SA-1B 전체로 5 epoch 학습한다. COCO zero-shot instance segmentation에서 EfficientSAM-S의 AP는 44.4로 SAM의 46.5보다 2.1 낮고, 파라미터는 25M으로 SAM의 4%이다.

논문의 식과 표를 확인하고 공식 코드를 읽었다. 학습은 재현하지 않았다. 인코더와 디코더를 직접 다시 구현해 공개 가중치를 넣고, COCO val2017의 이미지 300장에서 EfficientSAM-Ti/S와 MobileSAM의 mIoU를 측정했다. 확인한 내용은 다음과 같다.

1. 점 하나의 mIoU는 MobileSAM이 EfficientSAM-Ti보다 3.9 높게 측정됐다. 논문의 Table 4에서는 Ti가 1.8 높다. 상자와 점 세 개의 값은 논문과 1 이내로 같다.
2. EfficientSAM의 공식 코드에는 배경 클릭을 나타내는 임베딩이 없다. 배경 점을 추가하면 Ti의 mIoU가 46.4에서 39.1로 떨어진다. MobileSAM은 50.3에서 51.0으로 오른다.
3. SAMI의 디코더와 손실은 2022년에 나온 MILAN과 구조가 같다. MILAN은 CLIP 특징을 복원한 ViT-B로 85.4%를 얻어 SAMI-B의 84.8%보다 높지만 Table 1에는 없다.
4. 점 세 개에서 MobileSAM보다 높은 폭의 81~88%는 SAMI와 무관하다. 상자와 점 하나에서는 반대로 개선이 대부분 SAMI에서 나온다.
5. EfficientSAM-Ti의 인코더 연산량은 MobileSAM의 2.6배이다. 논문은 두 모델의 복잡도가 비슷하다고 적었지만 비슷한 것은 파라미터이다.
6. SAMI 400 epoch의 연산량은 MAE 1600 epoch보다 1.3~2.1배 많다. 교사의 순전파가 이미지 한 장 비용의 83~91%를 차지한다.
7. 프롬프트가 56개 이상이면 디코더의 연산량이 Ti의 인코더보다 크다. 점 1,024개로 이미지 전체를 분할하면 SAM 대비 이득은 28.6배에서 2.4배로 줄어든다.

## SAM의 구조와 연산량

SAM은 이미지 인코더, 프롬프트 인코더, 마스크 디코더로 구성된다. 1024×1024 이미지를 16×16 패치로 나누면 토큰은 64×64개, 즉 $$N=4096$$이다. ViT-H가 이 토큰을 처리하고, neck이 채널을 1280에서 256으로 줄여 256×64×64 크기의 이미지 임베딩을 만든다. 디코더는 이 임베딩과 프롬프트 토큰으로 마스크를 계산한다. 이미지 임베딩은 이미지마다 한 번만 계산하고, 프롬프트가 바뀌면 디코더만 다시 실행한다.

각 부분의 연산량은 식으로 계산할 수 있다. 채널이 $$d$$이고 토큰이 $$N$$개인 ViT 블록에서 확장 비율이 4인 MLP는 $$8Nd^2$$, query, key, value, 출력의 projection은 $$4Nd^2$$, attention 행렬의 계산과 가중합은 $$2N^2d$$이다. 토큰이 $$w$$개인 window 안에서만 attention을 계산하면 마지막 항이 줄어든다.

$$
\mathrm{MACs}_{\text{global}}=12Nd^2+2N^2d,\qquad \mathrm{MACs}_{\text{window}}=12Nd^2+2Nwd
$$

ViT-H는 32개 블록 중 28개가 14×14 window를, 나머지 4개가 전체 토큰을 사용한다. Window 블록은 64×64개의 토큰을 70×70개로 padding한다. 이 조건을 넣으면 이미지 인코더의 연산량은 2,973G이고 EfficientViT-SAM 논문이 보고한 값과 같다. 상대 위치 임베딩의 계산은 제외했다.

| 구성 | 파라미터 | 연산량 |
|---|---|---|
| 이미지 인코더 (ViT-H) | 632M | 2,973G |
| 프롬프트 인코더와 마스크 디코더 | 3.87M | 프롬프트마다 1.8G |

프롬프트가 하나이면 연산량의 99.9%가 이미지 인코더에 있다. 논문이 인코더만 교체한 근거가 이 비율이다.

## SAMI 사전학습

### 학습 구성

SAMI는 MAE의 비대칭 인코더-디코더 구조를 유지하고 복원 목표와 디코더를 바꾼다. 학습 이미지는 224×224이므로 토큰은 196개이고, 이 중 75%인 147개를 가린다. 인코더 $$g^e$$는 가리지 않은 49개만 처리한다. 디코더 $$g^d$$는 가린 위치의 특징을 계산하고, linear head $$h_\theta$$가 두 종류의 특징을 SAM 특징의 채널 수로 변환한다. 교사인 ViT-H는 가리지 않은 전체 이미지를 입력받으며 학습되지 않는다.

| 항목 | MAE | SAMI |
|---|---|---|
| 복원 목표 | 픽셀 | SAM ViT-H의 특징 |
| 디코더 | 모든 토큰의 self-attention | 가린 토큰만 query인 cross-attention |
| 디코더 크기 | 8블록, 512채널 | 8블록, 512채널 |
| 손실을 계산하는 토큰 | 가린 토큰 | 모든 토큰 |
| 사전학습 길이 | 1600 epoch | 400 epoch |

사전학습이 끝나면 디코더와 linear head를 버리고 인코더만 사용한다. 인코더의 채널은 192, 384, 768이고 디코더는 512채널이므로 두 출력을 합치려면 채널을 맞추는 projection이 더 필요하다. 논문에는 이 부분의 설명이 없다.

### Cross-attention decoder

MAE의 디코더는 가린 토큰과 가리지 않은 토큰을 모두 query로 사용한다. SAMI의 디코더는 가린 토큰만 query로 사용하고, key와 value는 인코더 출력과 가린 토큰을 합쳐 만든다. 논문은 이 과정을 글로만 설명한다. 인코더 출력을 디코더의 채널로 변환한 값을 $$\hat z$$, $$l$$번째 블록에 들어가는 가린 토큰을 $$m^{(l)}$$로 쓰고 layer normalization을 생략하면 다음과 같다.

$$
\begin{aligned}
Q&=m^{(l)}W_Q,\qquad K=[\hat z;\,m^{(l)}]W_K,\qquad V=[\hat z;\,m^{(l)}]W_V\\
\tilde m^{(l)}&=m^{(l)}+\mathrm{softmax}\!\left(\frac{QK^{T}}{\sqrt{d_k}}\right)V,\qquad m^{(l+1)}=\tilde m^{(l)}+\mathrm{MLP}(\tilde m^{(l)})
\end{aligned}
$$

$$\hat z$$는 여덟 블록을 지나는 동안 바뀌지 않는다. 가리지 않은 위치의 최종 특징은 디코더를 거치지 않은 인코더 출력이며, 논문은 이 토큰을 anchor에 비유했다.

블록의 연산량도 줄어든다. 가린 비율을 $$\rho$$로 쓰면 MLP와 query, 출력의 projection은 $$\rho N$$개 토큰에만 적용되고, key와 value의 projection은 $$N$$개 모두에 적용된다. MAE 디코더와의 비율은 다음과 같다.

$$
\frac{8\rho Nd^2+2\rho Nd^2+2Nd^2+2\rho N^2d}{12Nd^2+2N^2d}=\frac{(10\rho+2)d+2\rho N}{12d+2N}
$$

$$\rho=0.75$$, $$d=512$$, $$N=196$$을 넣으면 $$5158/6536=0.789$$이다. 디코더 전체는 5.25G에서 4.14G로 줄어든다.

이 디코더는 2022년 8월에 나온 MILAN의 prompting decoder와 구조가 같다. MILAN도 인코더 출력을 고정한 채 가린 토큰만 갱신하고, 손실을 모든 토큰에서 계산하며, 디코더의 연산량이 MAE보다 20% 적다고 적었다. 복원 목표는 CLIP의 특징이다. EfficientSAM은 관련 연구에서 MILAN을 인용하지만 디코더가 같다는 설명은 하지 않았다.

### 재구성 손실 (식 1)

손실은 SAM의 특징과 linear head 출력의 차이를 모든 토큰에서 평균한 값이다.

$$
L_{W_e,W_d,W_\theta}=\frac{1}{N}\sum_{j=1}^{N}\left\lVert f^{\text{sam}}(\mathbf{x})-f^h(\mathbf{x})\right\rVert^2
$$

$$f^h(\mathbf{x})=h_\theta(\phi(g^e\{\mathbf{x}_i\}_{i\in U}\oplus g^d\{\mathbf{x}_i\}_{i\in M}))$$이다. $$U$$는 가리지 않은 토큰의 집합, $$M$$은 가린 토큰의 집합이며, $$\oplus$$는 두 집합의 출력을 합치고 $$\phi$$는 원래 위치의 순서로 배열한다. 식 1에는 합의 변수 $$j$$가 오른쪽 항에 없다. 토큰 $$j$$의 목표를 $$t_j$$, 예측을 $$y_j$$로 쓰면 의도한 식은 $$\frac{1}{N}\sum_j\lVert t_j-y_j\rVert^2$$이다.

이 손실을 두 집합으로 나누면 SAMI가 두 가지 학습을 함께 한다는 것이 드러난다. 인코더 출력을 $$z_j$$, 디코더 출력을 $$g_j$$로 쓴다.

$$
L=(1-\rho)\,\underbrace{\frac{1}{\lvert U\rvert}\sum_{j\in U}\lVert t_j-h_\theta(z_j)\rVert^2}_{L_U}+\rho\,\underbrace{\frac{1}{\lvert M\rvert}\sum_{j\in M}\lVert t_j-h_\theta(g_j)\rVert^2}_{L_M}
$$

$$L_U$$에는 디코더가 없다. 패치의 25%만 입력받아 같은 위치의 SAM 특징을 출력하게 하는 feature distillation이다. $$L_M$$은 masked image modeling의 손실이다. 가중치는 각각 0.25와 0.75이다. 인코더 출력의 gradient도 두 항으로 나뉜다.

$$
\frac{\partial L}{\partial z_j}=\frac{2}{N}W_\theta^{T}\big(h_\theta(z_j)-t_j\big)+\rho\,\frac{\partial L_M}{\partial z_j},\qquad j\in U
$$

첫 항은 linear head만 거쳐 인코더에 전달되고, 둘째 항은 cross-attention의 key와 value를 거친다. 작은 예제의 자동 미분으로 두 항의 합이 전체 gradient와 같은 것을 확인했다. MAE는 가린 토큰에서만 손실을 계산하므로 첫 항이 없다.

### MSE와 cosine 손실의 차이

논문은 MSE 대신 $$1-\cos\theta$$를 쓰면 정확도가 낮아진다고 보고했다(Table 6). $$\theta$$는 목표 $$t$$와 예측 $$y$$ 사이의 각이다. 두 손실의 관계는 다음 등식에서 나온다.

$$
\lVert t-y\rVert^2=\big(\lVert t\rVert-\lVert y\rVert\big)^2+2\lVert t\rVert\lVert y\rVert(1-\cos\theta)
$$

MSE는 크기와 각도의 차이를 함께 줄이고, 크기가 큰 토큰의 각도에 더 큰 가중치를 준다. Cosine 손실의 gradient는 예측과 직교하므로 예측의 크기를 학습하지 못한다.

$$
\frac{\partial(1-\cos\theta)}{\partial y}=-\frac{1}{\lVert y\rVert}\left(\frac{t}{\lVert t\rVert}-\cos\theta\,\frac{y}{\lVert y\rVert}\right),\qquad y^{T}\frac{\partial(1-\cos\theta)}{\partial y}=0
$$

가린 토큰에서는 최적해도 다르다. 입력은 가리지 않은 토큰 $$x_U$$뿐이므로 가린 위치의 목표는 하나로 정해지지 않는다. 기대 손실을 최소화하는 예측은 다음과 같다.

$$
y^{*}_{\text{MSE}}=\mathbb{E}[\,t\mid x_U\,],\qquad y^{*}_{\cos}\propto\mathbb{E}\!\left[\frac{t}{\lVert t\rVert}\,\Big\vert\,x_U\right]
$$

MSE의 최적해에서 남는 손실은 조건부 분산의 합 $$\mathrm{tr}\,\mathrm{Cov}(t\mid x_U)$$이다. 이 값은 디코더를 키워도 줄지 않고, 가리는 비율이 높을수록 커진다.

SAM의 이미지 인코더는 마지막에 채널 방향 LayerNorm을 적용한다. 학습되는 scale과 bias를 적용하기 전에는 모든 토큰의 크기가 $$\sqrt{256}=16$$으로 같으므로, 이 출력이 목표이면 크기가 담는 정보는 적다. SAM ViT-H 대신, 같은 임베딩을 회귀하도록 학습한 MobileSAM의 출력으로 확인했다. COCO 이미지 40장의 토큰 110,943개에서 크기의 표준편차는 평균의 8%이고, 임의로 짝지은 두 토큰의 제곱 거리에서 크기 항이 차지하는 비율은 1.0%이다. MSE의 대부분이 각도 항이므로, Table 6의 0.4~0.7%p 차이는 크기 정보보다 토큰별 가중치와 gradient의 크기에서 나온 것으로 추정한다.

### Linear head와 채널 수

가리지 않은 토큰의 예측은 $$y_j=W_\theta z_j+b$$이고 $$z_j$$는 $$d$$차원이다. 목표의 채널 수 $$C$$가 $$d$$보다 크면 예측은 $$C$$차원 공간의 $$d$$차원 평면 안으로 제한된다. 목표 특징의 공분산 고윳값을 $$\lambda_1\ge\cdots\ge\lambda_C$$로 쓰면 토큰마다 $$z_j$$를 자유롭게 정해도 손실의 평균은 다음 값보다 작아지지 않는다.

$$
\min_{W_\theta,\,b,\,z}\;\frac{1}{n}\sum_{j=1}^{n}\lVert t_j-W_\theta z_j-b\rVert^2=\sum_{k=d+1}^{C}\lambda_k
$$

목표가 neck 이후의 256채널이면 ViT-Tiny($$d=192$$)만 이 제한을 받는다. MobileSAM의 임베딩으로 계산한 193번째 이후 고윳값의 합은 전체 분산의 0.14%이므로 영향은 거의 없다. 분산의 90%는 49개, 99%는 140개의 주성분에 들어 있다. 회귀로 얻은 임베딩이므로 작은 고윳값은 SAM ViT-H의 값보다 작을 수 있다. 목표가 neck 이전의 1280채널이면 ViT-B의 768채널도 목표보다 작고, 손실의 하한은 그 특징의 고윳값으로 다시 계산해야 한다.

### 사전학습 비용

논문은 SAMI를 400 epoch 학습했고 MAE에는 1600 epoch이 필요하다고 적었다. Epoch 수는 4분의 1이지만 SAMI는 step마다 ViT-H로 목표를 계산한다. Random resized crop을 쓰므로 목표를 미리 계산해 저장하기도 어렵다. 가리지 않은 토큰만 처리하는 인코더의 연산량을 $$E$$, 디코더를 $$D$$, 교사를 $$T$$로 쓰고 역전파를 순전파의 두 배로 두면 이미지 한 장의 비용은 다음과 같다.

$$
\mathrm{MAE}=3(E+D_{\text{self}}),\qquad \mathrm{SAMI}=3(E+D_{\text{cross}})+T
$$

교사도 224×224 입력을 받는다고 가정하면 $$T$$는 126.5G이다.

| 인코더 | MAE 한 장 (G) | SAMI 한 장 (G) | 교사의 비율 | SAMI 400 epoch / MAE 1600 epoch |
|---|---|---|---|---|
| ViT-Ti | 16.6 | 139.7 | 91% | 2.1배 |
| ViT-S | 18.9 | 142.1 | 89% | 1.9배 |
| ViT-B | 28.4 | 151.5 | 83% | 1.3배 |

Epoch은 줄었지만 연산량은 MAE의 1.3~2.1배이다. 교사에 1024×1024 이미지를 입력하면 26~45배가 된다. 논문은 교사의 입력 해상도와 목표의 위치(neck 이전의 1280채널인지 이후의 256채널인지)를 적지 않았다. 224×224 입력에서는 SAM의 64×64 위치 임베딩을 14×14로 줄여야 하고, 1024×1024 입력에서는 64×64 특징을 14×14 위치에 맞춰야 한다.

## EfficientSAM의 구조

### SA-1B 학습

사전학습한 ViT-Tiny와 ViT-Small을 SAM의 이미지 인코더 자리에 넣고, 인코더와 디코더를 함께 SA-1B의 이미지 11M장으로 5 epoch 학습한다. 입력은 1024×1024, batch size는 128이고 AdamW의 learning rate를 4e-4에서 0까지 선형으로 줄인다. Data augmentation은 쓰지 않으며 A100 64개를 사용했다. 마스크 손실의 종류와 프롬프트를 표본추출하는 방법은 본문에 없고, 공개 저장소에도 학습 코드가 없다.

MobileSAM과는 학습 방법이 다르다. MobileSAM은 디코더를 고정하고 인코더의 출력만 ViT-H의 이미지 임베딩에 맞춘다. 학습에는 SA-1B의 1%를 8 epoch 사용하고 GPU 하나로 하루 안에 끝난다. 누적 이미지 수는 MobileSAM이 0.88M장, EfficientSAM이 55M장이므로 62.5배 차이가 난다.

### 이미지 인코더의 연산량

공식 코드의 인코더는 12개 블록이 모두 4096개 토큰 전체에 attention을 계산한다. 블록의 연산량에서 attention 행렬이 차지하는 비율은 토큰 수와 채널 수로 정해진다.

$$
\frac{2N^2d}{12Nd^2+2N^2d}=\frac{N}{N+6d}
$$

ViT-Ti($$d=192$$)는 78%, ViT-S($$d=384$$)는 64%이다. 채널을 두 배로 늘릴 때의 비율은 다음과 같고, $$d=192$$와 $$N=4096$$을 넣으면 2.44이다.

$$
\frac{12N(2d)^2+2N^2(2d)}{12Nd^2+2N^2d}=\frac{24d+2N}{6d+N}
$$

채널이 두 배이면 projection과 MLP의 연산량은 4배가 되지만 attention 행렬은 2배만 늘어난다. 토큰이 4096개이면 attention 행렬의 비중이 커서 전체는 2.4배에 그친다. Patch embedding과 neck까지 더한 인코더의 값은 다음과 같다. MobileSAM의 인코더도 같은 방법으로 계산했다.

| 이미지 인코더 | 파라미터 | 연산량 | SAM의 ViT-H 대비 |
|---|---|---|---|
| ViT-H (SAM) | 632M | 2,973G | 1 |
| ViT-S (EfficientSAM-S) | 22.4M | 245.6G | 1/12.1 |
| ViT-Ti (EfficientSAM-Ti) | 6.2M | 102.3G | 1/29.1 |
| TinyViT (MobileSAM) | 5.7M | 38.8G | 1/76.7 |

논문은 EfficientSAM-Ti와 MobileSAM의 복잡도가 비슷하다고 적었다. 파라미터는 비슷하지만 연산량은 Ti가 2.6배이다. TinyViT는 해상도를 단계별로 낮추고 window attention을 쓰기 때문이다. ViTDet처럼 12개 블록 중 8개를 14×14 window로 바꾸면 ViT-Ti는 54.6G, ViT-S는 152.2G가 된다. 논문에는 인코더의 attention 범위에 대한 설명이나 비교 실험이 없다.

전체 attention은 메모리도 많이 쓴다. 공식 코드는 softmax 행렬을 직접 계산하므로 head 수 × 4096² 개의 값을 저장한다. 32비트 기준으로 블록 하나에 ViT-Ti는 201 MB, ViT-S는 403 MB이다. PyTorch의 `scaled_dot_product_attention`처럼 행렬을 나눠 계산하는 구현을 쓰면 이 메모리가 필요하지 않다.

### 프롬프트 수와 연산량의 비율

이미지 인코더를 줄인 이득은 이미지마다 한 번만 나타난다. 디코더는 SAM과 거의 같으므로 프롬프트마다 SAM과 비슷한 $$D=1.84$$G를 쓴다. 프롬프트 $$m$$개를 처리할 때 SAM과의 연산량 비율은 다음과 같다.

$$
S(m)=\frac{E_{\text{ViT-H}}+mD}{E+mD}
$$

| 프롬프트 수 $$m$$ | 1 | 16 | 64 | 256 | 1,024 |
|---|---|---|---|---|---|
| EfficientSAM-Ti | 28.6 | 22.8 | 14.0 | 6.0 | 2.4 |
| EfficientSAM-S | 12.0 | 10.9 | 8.5 | 4.8 | 2.3 |

Ti는 프롬프트가 56개, S는 134개부터 디코더의 연산량이 인코더보다 크다. 32×32 격자의 점 1,024개로 이미지 전체를 분할하면 두 모델 모두 SAM의 2.3~2.4배 수준으로 이득이 줄고, Ti와 S의 차이도 거의 없어진다. 실제 시간에서는 마스크를 걸러 내는 후처리가 더해진다. MobileSAMv2 논문이 측정한 SAM의 시간은 이미지 인코더가 약 450 ms, 점 1,024개의 처리가 1,616 ms이다. 이 값으로 계산하면 인코더의 시간이 0이 되어도 전체는 1.28배까지만 빨라진다.

### 공식 코드와 SAM의 차이

논문은 SAM의 기본 마스크 디코더를 사용한다고 적었다. 공개 코드의 디코더는 구성이 같지만 세부 구현이 다르다.

| 항목 | SAM | EfficientSAM 공식 코드 |
|---|---|---|
| 입력 크기 조정 | 비율을 유지하고 1024×1024로 padding | 비율을 무시하고 1024×1024로 변환 |
| 위치 임베딩 | 64×64로 저장 | 14×14로 저장하고 실행할 때마다 bicubic 보간 |
| 디코더의 MLP 활성 함수 | ReLU | GELU |
| 업샘플링의 정규화 | 채널 방향 LayerNorm | 그룹이 하나인 GroupNorm |
| 첫 블록의 self-attention | residual 연결 없음 | residual 연결 있음 |
| 프롬프트 토큰 수 | 제한 없음 | 6개로 고정 |
| 배경 클릭 | 전용 임베딩 사용 | 전용 임베딩 없음 |
| 마스크 프롬프트 | 사용 가능 | 입력이 없음 |

디코더의 구조가 다르므로 SAM의 디코더 가중치를 그대로 넣을 수 없다. 점이 7개 이상이면 일곱 번째부터 경고 없이 버려진다. 배경을 뜻하는 label 0에는 더하는 임베딩이 없어서, 배경 클릭은 종류 정보 없이 위치만 전달된다. 마스크 프롬프트가 없으므로 이전 예측을 다시 입력해 마스크를 고치는 SAM의 반복 방법도 쓸 수 없다.

## 실험 결과

사전학습의 비교는 분류, 검출, semantic segmentation에서 하고, 프롬프트 기반 분할은 COCO와 LVIS에서 평가했다.

### ImageNet-1K 분류 (Table 1)

사전학습한 인코더를 100 epoch fine-tuning한 top-1 정확도(%)이다. 빈칸은 논문 표에 값이 없는 경우이다.

| 사전학습 | ViT-Ti | ViT-S | ViT-B |
|---|---|---|---|
| DeiT | 74.5 | 81.2 | 83.8 |
| SSTA | 75.2 | 81.4 | |
| DMAE | 70.0 | 79.3 | 84.0 |
| BEiT | | 81.7 | 83.7 |
| CAE | | 82.0 | 83.9 |
| DINO | | 82.0 | 82.8 |
| iBOT | | 82.3 | 84.4 |
| BootMAE | | | 84.2 |
| MAE | 75.2 | 81.5 | 83.6 |
| SAMI | 76.8 | 82.7 | 84.8 |

SAMI는 MAE보다 1.6, 1.2, 1.2%p 높다. 비교 대상의 값을 원래 논문과 대조하면 조건이 서로 다르다.

- DeiT: ViT-Ti와 ViT-S의 값은 CNN 교사로 distillation한 DeiT의 300 epoch 결과이다. ViT-B의 83.8은 DeiT 논문에 없고(distillation한 DeiT-B는 300 epoch 83.4, 1000 epoch 84.2) DeiT III의 ViT-B와 같다.
- DMAE: 사전학습이 100 epoch이다. 다른 행은 대부분 그보다 길다.
- iBOT과 BEiT: ViT-S의 값은 원래 논문에서 ImageNet-1K로 사전학습한 결과인데 Table 1에는 ImageNet-22K로 표시되어 있다.
- 본문의 차이: SAMI-B가 iBOT보다 1.1%, BEiT보다 0.4% 높다는 문장은 두 값이 서로 바뀌었다. 표로 계산하면 iBOT보다 0.4, BEiT보다 1.1 높다.
- MILAN: 같은 디코더로 CLIP 특징을 복원한 ViT-B가 400 epoch 사전학습과 100 epoch fine-tuning에서 85.4%를 얻었다. SAMI-B보다 0.6%p 높지만 표에 없다.
- MAE-lite: 디코더를 한 블록으로 줄이고 fine-tuning 설정을 바꾼 MAE-Tiny가 78.0%를 보고했다. 표의 MAE-Ti 75.2%보다 2.8%p, SAMI-Ti보다 1.2%p 높다.

작은 ViT의 결과는 학습 설정에 따라 사전학습 방법의 차이만큼 바뀐다. SAMI의 이득은 같은 설정으로 학습한 MAE와의 차이로 해석해야 한다.

### COCO 검출과 ADE20K (Table 2, Table 3)

COCO는 ViTDet, ADE20K는 Mask2Former에 인코더를 백본으로 넣어 학습한 결과이다.

| 백본 | 사전학습 | COCO box AP | COCO mask AP | ADE20K mIoU |
|---|---|---|---|---|
| ViT-Ti | MAE | 37.9 | 34.9 | 39.0 |
| ViT-Ti | SAMI | 44.7 | 40.0 | 42.7 |
| ViT-S | MAE | 45.3 | 40.8 | 44.1 |
| ViT-S | DeiT | 47.2 | 41.9 | |
| ViT-S | DINO | 49.1 | 43.3 | |
| ViT-S | iBOT | 49.7 | 44.0 | |
| ViT-S | SAMI | 49.8 | 44.2 | 48.8 |
| ViT-B | MAE | 51.6 | 45.9 | 49.3 |
| ViT-B | SAMI | 52.5 | 46.5 | 51.8 |

MAE와의 box AP 차이는 ViT-Ti 6.8, ViT-S 4.5, ViT-B 0.9로 모델이 작을수록 크다. 분류에서는 차이가 1.2~1.6%p로 비슷했으므로, SAM의 특징을 복원하는 학습은 작은 모델의 위치 예측에 더 도움이 된다고 볼 수 있다. 다만 ViT-S에서는 MAE가 가장 낮은 기준이고, iBOT과의 차이는 box AP 0.1, mask AP 0.2이다.

### 점과 상자 프롬프트 (Table 4)

정답 마스크 안에서 점을 균일하게 추출하거나 정답에 꼭 맞는 상자를 입력했을 때의 mIoU(%)이다. SAM-MAE-Ti는 EfficientSAM-Ti의 사전학습을 MAE로 바꾼 모델이다.

| 모델 | COCO 상자 | COCO 1점 | COCO 3점 | LVIS 상자 | LVIS 1점 | LVIS 3점 |
|---|---|---|---|---|---|---|
| SAM (ViT-H) | 78.4 | 55.6 | 74.1 | 78.9 | 59.8 | 75.2 |
| MobileSAM | 74.2 | 43.7 | 59.7 | 73.8 | 51.0 | 54.4 |
| SAM-MAE-Ti | 74.7 | 43.3 | 65.8 | 73.8 | 50.6 | 65.3 |
| EfficientSAM-Ti | 75.7 | 45.5 | 67.2 | 74.3 | 52.7 | 66.8 |
| EfficientSAM-S | 76.9 | 50.0 | 69.8 | 75.4 | 56.2 | 68.7 |

SAM-MAE-Ti의 SA-1B 학습 조건이 EfficientSAM-Ti와 같다고 보면 MobileSAM에서 EfficientSAM-Ti까지의 차이를 두 단계로 나눌 수 있다. MobileSAM과 SAM-MAE-Ti의 차이는 인코더 구조와 SA-1B 학습 방법에서 나오고, SAM-MAE-Ti와 EfficientSAM-Ti의 차이는 SAMI에서 나온다.

| 구간 | COCO 상자 | COCO 1점 | COCO 3점 | LVIS 상자 | LVIS 1점 | LVIS 3점 |
|---|---|---|---|---|---|---|
| 인코더와 SA-1B 학습 | +0.5 | -0.4 | +6.1 | 0.0 | -0.4 | +10.9 |
| SAMI 사전학습 | +1.0 | +2.2 | +1.4 | +0.5 | +2.1 | +1.5 |

상자와 점 하나에서는 이득이 대부분 SAMI에서 나온다. 점 세 개에서는 7.5와 12.4의 차이 중 81%와 88%가 SAMI와 무관하다. SAM의 디코더를 고정하지 않고 SA-1B 전체로 함께 학습한 영향으로 추정한다.

### Zero-shot instance segmentation (Table 5)

ViTDet-H가 검출한 상자를 프롬프트로 입력했을 때의 mask AP이다.

| 모델 | COCO AP | AP (S) | AP (M) | AP (L) | LVIS AP |
|---|---|---|---|---|---|
| ViTDet-H | 51.0 | 32.0 | 54.3 | 68.9 | 46.6 |
| SAM (ViT-H) | 46.5 | 30.8 | 51.0 | 61.7 | 44.7 |
| MobileSAM | 38.7 | 23.7 | 42.2 | 54.3 | 34.4 |
| FastSAM | 37.9 | 23.9 | 43.4 | 50.0 | 34.5 |
| EfficientSAM-Ti | 42.3 | 26.7 | 46.2 | 57.4 | 39.9 |
| EfficientSAM-S | 44.4 | 28.4 | 48.3 | 60.1 | 42.3 |

AP (S), (M), (L)은 COCO의 물체 크기별 값이다. 본문은 EfficientSAM-Ti가 FastSAM보다 COCO 4.1, LVIS 5.3 높다고 적었지만 표로 계산하면 4.4와 5.4이다.

이 평가는 마스크를 고르는 규칙에 민감하다. EfficientSAM은 마스크 세 개 중 입력 상자와 IoU가 가장 큰 것을 사용한다. 다른 논문이 같은 가중치의 MobileSAM을 평가한 값은 EdgeSAM 논문에서 39.4, TinySAM 논문에서 41.0으로 여기의 38.7보다 높다. TinySAM은 모델이 예측한 IoU가 가장 큰 마스크를 선택했다. 41.0을 기준으로 하면 EfficientSAM-Ti와의 차이는 3.6이 아니라 1.3이다.

### 처리 속도 (Figure 1, Table 8)

논문에는 처리량이 두 곳에 있고 값이 서로 다르다. Figure 1의 값은 점의 픽셀 위치를 축의 눈금과 맞춰 읽었다.

| 모델 | 파라미터 | Figure 1 (장/s) | Table 8 (장/s) |
|---|---|---|---|
| SAM (ViT-H) | 636M | 2.5 | 2 |
| EfficientSAM-S | 25M | 36.8 | 47 |
| EfficientSAM-Ti | 10M | 46.3 | 54 |

두 측정 모두 A100에서 상자 하나를 입력한 결과이다. Figure 1의 설명은 EfficientSAM-S가 SAM의 추론 시간을 약 20배 줄인다고 적었지만 Figure 1의 값으로는 14.7배, Table 8의 값으로는 23.5배이다. Figure 1에서 EfficientSAM-Ti의 AP도 42.8로 Table 5의 42.3과 다르다.

Ti와 S의 연산량은 2.4배 차이인데 처리량은 1.15~1.26배만 다르다. 한 장의 시간을 인코더의 연산량에 비례하는 부분과 고정된 부분으로 나누면 Table 8의 두 값에서 고정된 부분은 약 17 ms이고, Ti의 18.5 ms 중 89%에 해당한다. Figure 1의 값으로 계산해도 약 18 ms로 Ti의 21.6 ms 중 82%이다. 디코더와 전후 처리, 프레임워크의 실행 비용이 포함된 것으로 추정한다. EfficientViT-SAM 논문은 같은 A100에서 TensorRT와 16비트 연산으로 EfficientSAM-S를 초당 183장, MobileSAM을 278장, SAM을 11장으로 측정했다. 이 조건에서는 EfficientSAM-S가 SAM보다 16.6배 빠르고 MobileSAM보다 1.5배 느리다.

### 공개 가중치 측정

COCO val2017에서 무작위로 고른 이미지 300장의 물체 2,293개로 Table 4의 COCO 실험을 다시 했다. 상자는 정답 마스크에 꼭 맞게 만들었고 점은 마스크 안에서 균일하게 추출했다. 평가할 마스크는 논문처럼 모델이 예측한 IoU가 가장 큰 것으로 정했다. 배경 점은 상자를 1.5배 키운 범위에서 마스크 밖의 위치를 골랐다. 세 모델에 같은 프롬프트를 입력했고, ±는 이미지 단위 bootstrap의 표준오차이다. 빈칸은 논문에 값이 없는 경우이다.

| 프롬프트 | MobileSAM 논문 | MobileSAM 측정 | Ti 논문 | Ti 측정 | S 논문 | S 측정 |
|---|---|---|---|---|---|---|
| 상자 | 74.2 | 74.8±0.5 | 75.7 | 76.2±0.4 | 76.9 | 77.6±0.4 |
| 1점 | 43.7 | 50.3±0.9 | 45.5 | 46.4±0.8 | 50.0 | 54.7±0.8 |
| 3점 | 59.7 | 60.2±1.0 | 67.2 | 68.0±0.6 | 69.8 | 70.4±0.7 |
| 1점과 배경 1점 | | 51.0±0.9 | | 39.1±0.8 | | 47.9±0.8 |

상자와 점 세 개의 값은 세 모델 모두 논문과 1 이내로 같다. 점 하나의 값은 Ti만 논문과 비슷하고 MobileSAM은 6.6, S는 4.7 높다. 그래서 순위가 바뀐다. 논문에서는 Ti가 MobileSAM보다 1.8 높지만 이 측정에서는 MobileSAM이 3.9±0.8 높다. 원인은 찾지 못했다. 이미지 100장에서 패딩 영역을 처리하는 방법과 가로세로 비율을 바꿔도 MobileSAM의 점 하나 값은 0.1만 달라졌다.

점 하나에서는 세 마스크 중 무엇을 고르는지가 결과를 크게 바꾼다. 정답과 가장 가까운 마스크를 고른 값은 다음과 같다.

| 점 하나일 때의 선택 방법 | MobileSAM | Ti | S |
|---|---|---|---|
| 예측한 IoU가 가장 큰 마스크 | 50.3 | 46.4 | 54.7 |
| 정답과 가장 가까운 마스크 | 65.6 | 65.7 | 69.0 |
| 배경 점을 포함하지 않는 마스크 중 예측한 IoU가 가장 큰 것 | 51.7 | 46.7 | 54.9 |

정답을 기준으로 고르면 MobileSAM과 Ti는 같다. 두 모델의 차이는 마스크의 품질이 아니라 예측한 IoU의 순서에서 나온다. Ti가 첫째 마스크에 예측한 IoU의 평균은 0.36으로 실제 평균 0.44보다 낮고, 둘째와 셋째 마스크는 0.56과 0.59로 실제 평균 0.34와 0.47보다 높다. 넓이가 96² 픽셀보다 큰 물체의 72%에서 첫째 마스크가 가장 정확하지만 선택된 비율은 10%이다. 이 크기의 물체에서 Ti의 mIoU는 38.3으로 MobileSAM의 51.8보다 낮고, 32² 픽셀보다 작은 물체에서는 54.0과 46.8로 Ti가 높다.

배경 점을 디코더에 입력하면 Ti는 7.4, S는 6.8 낮아진다. 앞에서 본 것처럼 배경 클릭의 임베딩이 없기 때문이다. 같은 배경 점을 입력하지 않고 마스크를 고를 때만 쓰면 낮아지지는 않는다. 위 표의 마지막 행이 그 결과이고, MobileSAM은 1.4, Ti와 S는 0.3 이하만 높아진다. EfficientSAM에서 배경 클릭은 디코더에 입력하지 않고 마스크를 제외하는 데에만 써야 하며, 얻는 이득도 작다.

점 세 개에서는 Ti가 MobileSAM보다 7.7 높고 논문의 차이 7.5와 비슷하다. SAM의 코드는 점이 여러 개여서 대상이 분명하면 단일 마스크 출력의 결과가 더 좋을 수 있다고 설명한다. 이 출력으로 평가하면 MobileSAM은 62.9로 올라가고 Ti와의 차이는 5.1로 줄어든다. EfficientSAM의 단일 마스크 토큰은 학습되지 않은 것으로 보인다. 세 점에서 mIoU가 Ti 0.5, S 5.9이므로 이 출력은 사용할 수 없다.

## Ablation Study

사전학습의 선택은 ImageNet-1K 정확도로, SA-1B 학습 길이는 COCO의 상자 프롬프트 mIoU로 비교했다.

### 손실과 가리는 비율 (Table 6, Table 7)

MSE가 cosine 손실보다 0.4~0.7%p 높다.

| 손실 | SAMI-Ti | SAMI-S |
|---|---|---|
| $$1-\cos\theta$$ | 76.1 | 82.3 |
| MSE | 76.8 | 82.7 |

SAMI-B에서 가리는 비율을 바꾸면 75%가 가장 높지만 차이는 0.2%p 이내이다.

| 가리는 비율 | 50% | 75% | 85% |
|---|---|---|---|
| SAMI-B | 84.6 | 84.8 | 84.7 |

반복 실험의 표준편차가 없으므로 0.1~0.2%p의 차이는 순위의 근거로 쓰기 어렵다. 가리는 비율의 선택은 비용에도 큰 영향이 없다. 앞의 식으로 계산하면 75%를 50%로 낮출 때 SAMI-B의 한 장 비용은 151.5G에서 161.1G로 6% 늘어난다. 교사가 비용의 대부분을 차지하기 때문이다. 같은 조건에서 MAE-B는 45% 늘어난다.

### 디코더와 복원 목표

두 실험은 표 없이 본문에 결과만 있다. 모든 토큰을 디코더에 넣는 MAE 방식으로 바꾸면 SAMI-Ti의 정확도가 3% 낮아진다. MILAN 논문의 ablation에서도 CLIP 특징을 복원할 때는 같은 디코더가 83.9%를 85.1%로 높였지만, 픽셀을 복원할 때는 83.0%로 차이가 없었다. 앞에서 나눈 손실로 설명하면, 복원 목표가 의미를 담은 특징일 때 인코더 출력을 목표에 바로 맞추는 $$L_U$$ 항이 도움이 된다.

복원 목표를 CLIP 인코더의 특징으로 바꾼 ViT-Tiny는 MAE보다 0.8% 높다. SAMI-Ti는 1.6% 높으므로 SAM의 특징이 0.8%p 더 유리했다. CLIP 모델의 크기와 해상도는 적혀 있지 않다.

### SA-1B 학습 길이 (Figure 7)

그래프의 점을 픽셀 위치로 읽은 값이며 오차는 0.1 정도이다.

| Epoch | 0.1 | 0.5 | 1 | 2 | 4 | 5 |
|---|---|---|---|---|---|---|
| EfficientSAM-Ti | 70.5 | 72.8 | 73.3 | 73.9 | 74.7 | 75.7 |
| EfficientSAM-S | 72.2 | 73.9 | 74.7 | 75.2 | 76.3 | 76.9 |

EfficientSAM-Ti는 2 epoch까지 MobileSAM의 74.2보다 낮다. 2 epoch은 이미지 22M장이고 MobileSAM이 사용한 0.88M장의 25배이다. 마지막 1 epoch에서도 Ti가 1.0, S가 0.6 오르므로 5 epoch에서 수렴했다고 보기 어렵다. 이 그래프에는 MAE나 무작위 초기화로 시작한 곡선이 없어서 SAMI가 수렴을 앞당기는지는 확인할 수 없다.

## 한계와 의문점

- 비교 조건: Table 1에는 사전학습 길이, 교사, fine-tuning 설정이 다른 결과가 함께 있고, 같은 디코더로 더 높은 정확도를 얻은 MILAN이 없다. SAMI의 효과는 같은 설정으로 학습한 MAE와의 차이로만 판단할 수 있다.
- 교사가 사용한 데이터: MAE와 DINO는 ImageNet-1K의 이미지만 사용하지만 SAMI의 교사는 SA-1B의 이미지 11M장과 마스크로 학습됐다. Table 1도 SAMI의 학습 데이터에 SA-1B를 포함한다. 사전학습 방법의 효과와 교사가 가진 정보의 효과가 나뉘지 않는다.
- 재현에 필요한 정보: 교사의 입력 해상도, 복원 목표의 위치, SA-1B 학습의 손실과 프롬프트 표본추출 방법이 논문에 없다. 공개 저장소에도 학습 코드가 없다.
- 프롬프트 기반 분할에서 SAMI의 효과: MAE로 시작한 모델과의 비교는 ViT-Tiny에만 있다. ViT-Small의 비교와, 사전학습 없이 SA-1B로만 학습한 결과는 없다.
- 연산량: 논문에는 파라미터와 처리량만 있다. EfficientSAM-Ti의 인코더는 MobileSAM보다 2.6배 많이 계산하고, 처리량은 Figure 1과 Table 8의 값이 다르다.
- 점 프롬프트의 평가 방법: 같은 모델의 점 하나 결과가 논문과 직접 측정한 값 사이에서 6.6 다르다. EfficientViT-SAM 논문은 물체의 경계에서 가장 먼 점을 첫 점으로, 오차 영역에서 고른 점을 다음 점으로 사용해 SAM ViT-H에서 점 1개 58.4, 3개 69.6을 얻었다. Table 4의 55.6, 74.1과 순서가 반대로 다르다. 점을 고르는 방법이 다른 논문의 값은 서로 비교하기 어렵다.

## 실무 적용 시 고려사항

모델 선택, 프롬프트 입력 방법, 입력 해상도의 순서로 정리한다. 수치는 앞의 COCO 측정과 같은 조건에서 얻었다.

### 모델 선택

인코더 시간은 1024×1024 입력을 CPU(Xeon 2.1GHz) 1 스레드에서 처리한 값이다.

| 모델 | 파라미터 | 인코더 연산량 | 인코더 시간 | 상자 | 1점 | 3점 |
|---|---|---|---|---|---|---|
| MobileSAM | 9.8M | 38.8G | 1.63초 | 74.8 | 50.3 | 60.2 |
| EfficientSAM-Ti | 10.2M | 102.3G | 2.74초 | 76.2 | 46.4 | 68.0 |
| EfficientSAM-S | 26.4M | 245.6G | 6.41초 | 77.6 | 54.7 | 70.4 |

- 검출기의 상자를 입력하는 경우: 세 모델의 차이는 2.8 이내이다. 처리 시간이 중요하면 MobileSAM으로 시작하고, 1.5~2.8의 mIoU가 필요할 때 EfficientSAM을 고른다.
- 사용자가 한 번만 클릭하는 경우: Ti보다 MobileSAM이나 S가 낫다. 큰 물체를 클릭했을 때 Ti는 물체의 일부만 선택하는 경우가 많다.
- 점을 여러 개 입력하는 경우: Ti가 MobileSAM보다 7.7 높다.
- 한 이미지에서 프롬프트를 수십 개 이상 처리하는 경우: 디코더의 시간은 프롬프트마다 0.14초로 세 모델이 같다. Ti는 프롬프트 약 20개에서 디코더와 인코더의 시간이 같아지고, 프롬프트가 많을수록 모델 사이의 시간 차이는 작아진다.

### 프롬프트 입력

공식 코드를 그대로 쓸 때 확인할 내용이다.

- Label: 점은 1, 상자의 왼쪽 위와 오른쪽 아래 꼭짓점은 2와 3이다. 배경 점을 label 0으로 넣으면 오류는 나지 않지만 결과가 나빠진다.
- 토큰 수: 점과 꼭짓점을 합쳐 6개까지이다. 상자를 함께 넣으면 점은 4개까지 가능하다.
- 마스크의 순서: `predict_masks`의 마스크 세 개는 예측한 IoU의 순서로 정렬되어 있지 않다. 공식 예제는 모델 밖에서 정렬한다.
- 단일 마스크 출력: `multimask_output=False`의 출력은 사용하지 않는다.
- 배경 클릭: 디코더에 넣지 않고, 배경 점을 포함하는 마스크를 제외하는 데에만 사용한다.
- 비율: 공식 코드는 이미지를 정사각형으로 늘린다. SAM처럼 비율을 유지하고 나머지를 채우면 Ti의 상자 mIoU가 0.6±0.3 낮았다.

### 입력 해상도

공식 코드는 모든 이미지를 1024×1024로 바꾼다. 위치 임베딩을 실행할 때마다 보간하므로 다른 해상도로도 실행할 수 있다. 이때 프롬프트 인코더의 입력 크기와 임베딩 크기도 함께 바꿔야 한다. 이미지 100장의 물체 818개에서 Ti의 해상도를 낮춘 결과이다.

| 입력 | 토큰 | 인코더 연산량 | 인코더 시간 | 상자 | 1점 |
|---|---|---|---|---|---|
| 1024 | 4,096 | 102.3G | 2.74초 | 75.8 | 46.0 |
| 768 | 2,304 | 38.5G | 1.01초 | 74.3 | 43.2 |
| 512 | 1,024 | 11.1G | 0.28초 | 68.8 | 37.1 |

Attention 행렬의 연산량은 토큰 수의 제곱에 비례하므로 768×768에서는 전체 연산량이 38%로 줄고, 상자의 mIoU는 1.5 낮아진다. 512×512에서는 상자가 7.0, 점 하나가 8.9 낮아진다. 이 해상도로 쓰려면 다시 학습하는 편이 낫다.

### 코드

Attention의 메모리를 줄이는 함수, 프롬프트를 만드는 함수, 배경 점으로 마스크를 고르는 함수이다. PyTorch의 `scaled_dot_product_attention`을 쓰면 attention 행렬을 저장하지 않으므로, 1024×1024 입력에서 Ti의 최대 메모리가 714 MB에서 345 MB로, S는 1,209 MB에서 468 MB로 줄고 출력은 같다.

```python
import torch
import torch.nn.functional as F


def sdpa_forward(self, x):
    """공식 Attention.forward와 같은 값을 행렬 저장 없이 계산"""
    B, N, C = x.shape
    qkv = self.qkv(x).reshape(B, N, 3, self.num_heads, C // self.num_heads)
    q, k, v = qkv.permute(2, 0, 3, 1, 4).unbind(0)
    y = F.scaled_dot_product_attention(q, k, v)
    return self.proj(y.transpose(1, 2).reshape(B, N, C))


def make_prompt(box=None, points=(), limit=6):
    """상자 (x1, y1, x2, y2)와 물체 위의 점을 공식 코드의 입력으로 변환"""
    xy = [list(p) for p in points]
    label = [1] * len(xy)
    if box is not None:
        xy += [list(box[:2]), list(box[2:])]
        label += [2, 3]
    if not 1 <= len(xy) <= limit:
        raise ValueError(f"토큰 {len(xy)}개: 1~{limit}개만 입력 가능")
    return (torch.tensor(xy, dtype=torch.float32)[None, None],
            torch.tensor(label)[None, None])


def choose(logits, iou, background=()):
    """배경 점을 포함하는 마스크를 빼고 예측 IoU가 가장 큰 것을 선택
    logits: (3, H, W), iou: (3,)"""
    mask = logits >= 0
    bad = torch.zeros(3, dtype=torch.bool, device=mask.device)
    for x, y in background:
        bad |= mask[:, int(y), int(x)]
    score = iou if bad.all() else iou.masked_fill(bad, -1)
    return mask[score.argmax()]


# model은 build_efficient_sam_vitt() 등으로 만든 공식 모델
# type(model.image_encoder.blocks[0].attn).forward = sdpa_forward
# image: (1, 3, H, W), 0~1
# emb = model.get_image_embeddings(image)
# xy, label = make_prompt(points=[(320, 200)])
# logits, iou = model.predict_masks(emb, xy, label, True, H, W, H, W)
# mask = choose(logits[0, 0], iou[0, 0], background=[(40, 60)])
```

## 결론

EfficientSAM은 SAM ViT-H의 특징을 복원하는 사전학습으로 작은 ViT를 만들고, SA-1B 전체로 디코더까지 함께 학습했다. 공개 가중치로 다시 측정해도 상자와 점 세 개에서는 논문의 값이 재현되고 MobileSAM보다 높다. 점 하나에서는 Ti가 MobileSAM보다 3.9 낮으며, 마스크의 품질이 아니라 세 마스크 중 하나를 고르는 IoU 예측에서 차이가 생긴다. SAMI의 구조와 손실은 MILAN과 같고, ImageNet-1K에서 MAE보다 1.2~1.6%p 높다.

상자를 입력하거나 점을 여러 개 쓰는 작업에는 Ti를, 한 번의 클릭으로 물체를 고르는 작업에는 S나 MobileSAM을 쓰는 것이 낫다. 공식 코드에서는 배경 점을 디코더에 입력하지 말아야 한다. 점 1,024개를 격자로 입력해 이미지 전체를 분할하면 디코더의 연산량이 인코더보다 커서, Ti를 써도 전체 연산량은 SAM의 2.4분의 1까지만 줄어든다.
