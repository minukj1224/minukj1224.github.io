---
layout: post
title: "[논문리뷰] D-Convexity: A Unified Differentiable Convex Shape Prior via Quasi-Concavity for Data-driven Image Segmentation"
date: 2026-06-20 15:42:00 +0900
redirect_from:
  - /논문리뷰/2026/06/10/D-Convexity/
categories:
  - 논문리뷰
tags:
  - Segmentation
  - Medical Image Segmentation
  - Shape Prior
  - Total Variation
  - CVPR 2026
excerpt: "D-Convexity 논문 리뷰. 분할 마스크의 볼록성을 quasi-concavity로 표현해 미분 가능한 loss로 만든 CVPR 2026 논문으로, 수식 유도와 반례, 공개된 loss의 분석을 함께 정리했다."
math: true
---

> CVPR 2026 (Highlight). [[논문 링크](https://arxiv.org/abs/2605.19210)] [[Github](https://github.com/ShengzheC/D-Convexity)]  
> 저자: Shengzhe Chen, Hao Yan (Arizona State University)  
> 출판일: 2026년 5월 19일 (arXiv)  
> 리뷰 기준: arXiv v1 (2026년 5월 19일), 공식 저장소 2026년 5월 20일 커밋

## 소개

분할 대상의 모양이 미리 알려진 경우가 있다. 안저 영상의 optic disc와 cup, 눈의 동공, 심장 단축 MRI의 심실은 대체로 볼록하다. 화소 단위의 loss로 학습한 네트워크는 이 조건을 알지 못하므로, 잡음이 많거나 일부가 가려진 영상에서 경계가 불규칙하거나 구멍이 있는 마스크를 출력할 수 있다.

D-Convexity는 네트워크가 출력한 확률 map u에 quasi-concave라는 조건을 적용한다. 어떤 threshold로 자르더라도 영역이 볼록하다는 조건이다. 논문은 이 조건을 u의 미분 가능한 횟수에 따라 0차, 1차, 2차 부등식으로 바꾼다. 0차 조건에서는 화소를 채우는 반복 알고리즘을, 1차와 2차 조건에서는 loss를 만든다. 네트워크의 출력을 이 loss로 최적화하는 모듈을 CGPM(Convex Gradient Projection Module)이라고 한다.

2차 loss를 Swin-Unet에 적용하면 REFUGE의 optic cup에서 Dice가 84.00%에서 88.61%로 높아지고 Hausdorff distance(HD)가 7.863에서 5.859로 낮아진다. CASIA의 동공에서는 Dice가 94.76%에서 94.71%로 거의 같고 HD만 2.399에서 2.288로 낮아진다 (Table 1).

이 글에서는 본문과 부록의 식을 풀고 공식 저장소의 코드와 대조했다. 저장소에는 loss와 CGPM, 0차 알고리즘의 notebook이 있고 학습 코드와 가중치는 없다. 논문의 정확도를 재현하지는 않았으며, 공개된 loss를 같은 수식으로 다시 구현해 합성 도형에서 계산했다. 확인한 내용은 다음과 같다.

1. Theorem 4와 5의 충분조건에는 반례가 있다. Gradient가 0인 점의 조건이 빠져 있어, 서로 떨어진 두 영역도 이 조건을 만족한다. 이 조건이 보장하는 것은 연결된 영역 각각의 볼록성이다.
2. 2차 loss를 등고선 위의 적분으로 바꾸면 공개 코드의 loss는 대부분이 등고선의 길이, 즉 total variation(TV)이다. 코드가 ReLU 대신 softplus를 사용하기 때문이다. 도형 7개와 입력 3종에서 loss를 $$\ln2\cdot\text{TV}$$로 나눈 값은 0.999~1.001이다.
3. 경계에 잡음을 추가한 합성 타원 40장에서 공개된 loss와 TV의 결과는 Dice 93.81%, HD 7.6으로 같았다. 코드의 softplus를 ReLU로 바꾸면 처리하지 않은 결과와 거의 차이가 없었다.
4. 0차 알고리즘은 threshold를 적용하는 순서와 무관하고, 화소를 추가하기만 한다. 이진 마스크에 바로 적용해도 결과가 같다.
5. Ablation의 향상 폭은 부록의 10회 결과와 일치한다. Table 1의 REFUGE 향상 폭 4.61%p는 10회의 평균 2.38%p보다 크다.
6. 논문은 CGPM을 포함해 네트워크를 학습한다고 설명한다. 공식 코드의 주석은 추론에만 사용하도록 권하고, 학습에 포함했을 때 뚜렷한 이점이 없었다고 적었다.

## 전체 구조 (Figure 1, 식 1)

영상 I와 정답 마스크 g로 네트워크 N을 학습하고, 마지막 출력에 sigmoid나 softmax를 적용한 확률 map이 u다.

$$
\Theta^*=\arg\min_\Theta\big(L_{\text{fid}}(u,g)+L_{\text{reg}}\big),\qquad o=N(I;\Theta^*),\qquad u=S(o)
$$

$$L_{\text{fid}}$$는 cross-entropy나 Dice loss이고 $$L_{\text{reg}}$$는 u에 원하는 성질을 부여하는 항이다. 분할 결과는 threshold γ로 자른 영역 $$S_\gamma=\{x\mid u(x)\ge\gamma\}$$이다.

D-Convexity는 logit o를 CGPM에 입력하고, 볼록성 loss를 줄이는 방향으로 100번 갱신한 확률 map을 최종 출력으로 사용한다. Backbone은 Swin-Unet이고 입력은 224×224다. 논문의 설정은 AdamW, OneCycle scheduler, 200 epoch, 배치 6, 최대 learning rate $$10^{-4}$$이고, CGPM은 $$\eta=10^{-2}$$, $$\lambda=1$$, $$T_{\max}=100$$이다. CGPM을 붙이면 영상 한 장의 추론 시간이 0.01초에서 0.12초로 늘어난다.

## Quasi-concavity (식 2)

볼록한 물체라는 조건을 하나의 threshold에서만 적용하면 threshold를 먼저 정해야 한다. 논문은 모든 threshold에서 영역이 볼록할 것을 요구한다. 이는 u가 quasi-concave라는 정의와 같다.

$$
u\text{ is quasi-concave}\iff S_\gamma\text{ is convex for all }\gamma
$$

Concave 함수는 항상 quasi-concave지만 역은 성립하지 않는다. 예를 들어 $$e^{-\lVert x\rVert^2}$$은 원점에서 멀어지면 concave가 아니지만, 모든 $$S_\gamma$$가 원이므로 quasi-concave다.

이 조건은 최종 마스크가 볼록하다는 조건보다 강하다. $$S_{0.5}$$가 볼록하면 최종 결과는 볼록하지만, $$S_{0.3}$$이 오목하면 식 2는 성립하지 않는다. 볼록한 영역은 연결되어 있으므로 식 2를 만족하는 u에는 영역이 하나만 있어야 한다. 논문은 뒤에서 검사하는 창의 크기를 조절하면 한 class 안의 여러 볼록 영역도 다룰 수 있다고 설명하는데, 이때의 u는 quasi-concave가 아니다. 조건을 화소의 가까운 주변에서만 검사하기 때문에 가능한 동작이다.

## 0차 조건 (Theorem 1, Algorithm 1)

u가 연속이기만 하면 사용할 수 있는 조건은 다음과 같다.

$$
u(\lambda x+(1-\lambda)y)\ge\min\{u(x),u(y)\}\qquad\text{for all }x,y\in\Omega,\ \lambda\in[0,1]
$$

$$\gamma=\min\{u(x),u(y)\}$$로 놓으면 x와 y가 모두 $$S_\gamma$$에 있으므로, $$S_\gamma$$가 볼록하면 두 점을 잇는 선분도 $$S_\gamma$$에 있다. 반대로 부등식이 성립하면 $$S_\gamma$$의 두 점을 잇는 선분에서 u가 γ 이상이므로 $$S_\gamma$$는 볼록하다.

모든 화소 쌍을 검사하면 계산량이 $$O(\lvert\Omega\rvert^2)$$이다. 논문은 반지름 r 안의 offset d만 사용하고 중점만 검사한다. 화소 y에 대해 $$m=y+d$$, $$z=y+2d$$로 놓고 다음 갱신을 변화가 없을 때까지 반복한다.

$$
u(m)\leftarrow\max\big(u(m),\ \min(u(y),u(z))\big),\qquad 0\lt\lVert d\rVert\le r
$$

논문은 이 갱신이 단조 증가하고 유한 번에 수렴하며, r이 크면 볼록 껍질에 가까워진다고 설명한다. 갱신식에서 몇 가지를 더 확인할 수 있다.

- 갱신에는 max와 min만 있으므로 새로운 값이 생기지 않는다. 값의 종류는 화소 수 이하이고 각 화소의 값은 증가만 하므로, 갱신 횟수는 $$\lvert\Omega\rvert^2$$을 넘지 않는다. 유한 번에 수렴하는 이유다.
- max와 min은 threshold와 순서를 바꿀 수 있다. $$\max(a,\min(b,c))\ge\gamma$$는 "$$a\ge\gamma$$이거나, b와 c가 모두 γ 이상"과 같다. 따라서 u에 알고리즘을 적용한 뒤 0.5로 자른 결과와, 먼저 자른 이진 마스크에 적용한 결과가 같다. 잡음을 추가한 64×64 도형 7개에 반지름 3종과 threshold 3종을 적용했을 때 서로 다른 화소는 0개였다.
- 화소는 추가되기만 한다. 네트워크가 물체 밖을 물체로 잘못 분류한 화소는 제거되지 않고, 그 화소까지 볼록하게 채워진다.
- 두 물체의 볼록 껍질 사이 거리가 2r보다 크면 y와 z가 서로 다른 물체에 놓일 수 없으므로 두 물체는 합쳐지지 않는다.

128×128 도형에 적용한 결과를 입력의 볼록 껍질과 IoU로 비교했다.

| 도형 | 입력 | r=3 | r=5 | r=7 | r=10 | r=15 |
|:---|---:|---:|---:|---:|---:|---:|
| 135°를 잘라 낸 원 | 0.859 | 0.859 | 0.868 | 0.920 | 0.975 | 0.993 |
| L자 | 0.744 | 0.748 | 0.838 | 0.936 | 0.981 | 0.998 |
| 돌출부가 5개인 별 | 0.727 | 0.749 | 0.873 | 0.934 | 0.977 | 0.988 |
| 11화소 떨어진 두 원 | 0.733 | 0.733 | 0.733 | 0.917 | 0.948 | 0.968 |

반지름이 작으면 볼록하지 않은 상태에서 수렴한다. 두 원은 r=5까지 분리된 상태를 유지하고 r=7부터 하나로 합쳐진다. 여러 물체를 분리한 채 볼록하게 만들려면 r이 물체 사이 거리의 절반보다 작아야 하고, 이때 크게 오목한 부분은 남을 수 있다.

## 1차 조건 (식 3, 4, 10, 12, 15~24, 29~32)

### Supporting hyperplane (Lemma 1, Theorem 2)

u를 한 번 미분할 수 있으면 화소 쌍의 조건을 gradient로 쓸 수 있다.

$$
u(x)\ge u(y)\ \Rightarrow\ \nabla u(y)^\top(x-y)\ge0
$$

값이 더 큰 점은 모두 y에서 gradient가 가리키는 쪽에 있어야 한다는 조건이다. 필요조건인 이유는 다음과 같다. $$S_\gamma$$가 볼록하고 y가 경계에 있으면, $$S_\gamma$$의 점 x까지의 선분 $$y+t(x-y)$$도 $$S_\gamma$$에 있다. $$\varphi(t)=u(y+t(x-y))\ge\varphi(0)$$이므로 $$\varphi'(0)=\nabla u(y)^\top(x-y)\ge0$$이다 (식 17~21). 직선 $$T_y=\{x\mid\nabla u(y)^\top(x-y)=0\}$$은 등고선의 접선이면서 $$S_\gamma$$를 한쪽에 두는 supporting hyperplane이 된다 (식 3, 4, 15, 16, 22).

충분조건은 귀류법으로 증명한다. $$S_\gamma$$의 두 점 $$x_0,x_1$$을 잇는 선분에서 u가 두 끝점보다 작아지는 구간이 있다고 가정한다. 구간 안의 점을 $$x_t=(1-t)x_0+tx_1$$로 쓰면 두 끝점의 값이 더 크므로 조건을 두 번 적용할 수 있다. $$x_0-x_t=-t(x_1-x_0)$$, $$x_1-x_t=(1-t)(x_1-x_0)$$을 대입하면 다음과 같다 (식 29~31).

$$
-t\,\nabla u(x_t)^\top(x_1-x_0)\ge0,\qquad(1-t)\,\nabla u(x_t)^\top(x_1-x_0)\ge0\ \Rightarrow\ \nabla u(x_t)^\top(x_1-x_0)=0
$$

구간 전체에서 $$\varphi'(t)=0$$이므로 u는 일정하고, 끝점보다 작아진다는 가정과 모순이다 (식 32).

### 이전 연구의 이진 조건 (식 10)

이진 마스크에서 볼록성을 확인하는 기존 조건은 다음과 같다. $$b_r$$은 반지름 r인 원 안에서 합이 1인 평균 kernel이다.

$$
(u-1)\big(b_r*(2u-1)\big)\ge0\qquad\text{for all }r\gt0
$$

물체 화소에서는 $$u-1=0$$이므로 항상 성립한다. 배경 화소에서는 $$b_r*u\le1/2$$이 되어, 주변 원에서 물체가 차지하는 비율이 절반을 넘지 않아야 한다. 1차 조건에서는 물체 전체가 $$T_y$$의 한쪽에 있으므로 원과 겹치는 부분도 반원을 넘지 않는다. 논문은 이 관계로 기존 조건을 1차 조건의 특수한 경우로 설명한다.

### 1차 loss (식 12)

조건을 위반하는 쌍은 u(x)가 u(y)보다 크면서 $$\nabla u(y)^\top(x-y)\lt0$$인 경우다. 크기 비교를 sigmoid로 바꾸고 y 주변의 창 $$N_y$$에서 더한다.

$$
L_{\text{1st}}(u)=\frac1{\lvert\Omega\rvert}\sum_{y\in\Omega}\sum_{x\in N_y}\sigma_\varepsilon\big(u(x)-u(y)\big)\,\mathrm{ReLU}\big(-\nabla u(y)^\top(x-y)\big),\qquad\sigma_\varepsilon(s)=\frac1{1+e^{-s/\varepsilon}}
$$

이 loss가 조건 위반만 측정하려면 ε이 u의 변화량보다 작아야 한다. $$\nabla u(y)^\top(x-y)\lt0$$이면 1차 근사로 u(x)는 u(y)보다 작고, ε이 작을 때만 sigmoid가 이런 쌍의 가중치를 0에 가깝게 만든다. 논문은 ε의 값을 적지 않았고, 공개 코드는 $$\varepsilon=1$$인 sigmoid를 사용한다. 코드의 u는 뒤에서 설명할 정규화 때문에 0.269~0.731이므로 $$\lvert u(x)-u(y)\rvert$$는 0.462 이하이고, 가중치는 0.386~0.614로 거의 일정하다. 가중치를 1/2로 놓고 창의 방향이 고르게 분포한다고 보면 다음과 같다. 코드는 $$x-y$$를 단위 벡터로 정규화하고 창에 대해 평균한다.

$$
\frac12\cdot\frac1{2\pi}\int_0^{2\pi}\mathrm{ReLU}(-\cos\theta)\,d\theta\cdot\lVert\nabla u\rVert=\frac1{2\pi}\lVert\nabla u\rVert\approx0.159\,\lVert\nabla u\rVert
$$

7×7 창의 49개 위치로 계산한 계수는 gradient의 방향에 따라 0.151~0.158이다. 뒤에서 사용할 도형 7개에 입력 3종을 넣어 계산한 코드의 loss는 평균 $$\lVert\nabla u\rVert$$의 0.146~0.154배였다. $$\varepsilon=1$$인 1차 loss는 볼록성보다 TV를 측정한다. ε을 0.01로 줄이면 비율은 도형에 따라 0.010~0.101로 낮아지고, 위반한 쌍의 비중이 커진다.

## 2차 조건 (식 5~9, 11, 25~28)

### 필요조건 (식 5~8, Theorem 3)

u를 두 번 미분할 수 있으면 화소 하나에서 검사하는 조건을 만들 수 있다. 논문은 x에서 gradient의 반대쪽 반공간만 허용하는 최대화 문제를 사용한다.

$$
\max_{y\in\Omega}u(y)\qquad\text{s.t.}\quad\nabla u(x)^\top(y-x)\le0
$$

u가 quasi-concave이면 1차 조건에 의해 u가 더 큰 점은 반대쪽에 있으므로 $$y=x$$가 최대점이다. 접선 방향 $$d$$는 $$\nabla u(x)^\top d=0$$이라 제약을 만족하고, 이 방향의 Taylor 전개에서는 1차 항이 없다.

$$
u(x+d)-u(x)=\frac12d^\top\nabla^2u(x)\,d+o(\lVert d\rVert^2)\le0
$$

따라서 접선 방향의 2차 미분은 0 이하여야 한다. 영상에서는 접선 방향이 $$(-u_y,u_x)$$ 하나뿐이므로 조건을 식 9의 값으로 쓸 수 있다.

$$
Q_2=u_x^2u_{yy}-2u_xu_yu_{xy}+u_y^2u_{xx}
$$

### 곡률과의 관계 (식 11)

Level set 방법에서는 물체 안쪽이 음수인 함수 $$\phi$$로 곡률 $$\kappa=\mathrm{div}(\nabla\phi/\lVert\nabla\phi\rVert)$$을 정의한다. $$\phi=-u$$를 대입하고 전개한다.

$$
\kappa=-\frac{u_{xx}+u_{yy}}{\lVert\nabla u\rVert}+\frac{u_x^2u_{xx}+2u_xu_yu_{xy}+u_y^2u_{yy}}{\lVert\nabla u\rVert^3}=-\frac{Q_2}{\lVert\nabla u\rVert^3}
$$

첫째 항의 분자와 분모에 $$u_x^2+u_y^2$$을 곱하면 두 항의 $$u_x^2u_{xx}$$와 $$u_y^2u_{yy}$$가 상쇄되고 $$Q_2$$가 남는다. $$u=e^{-(x^2/9+y^2/4)}$$의 등고선에서 타원의 곡률 공식과 비교해 같은 값을 확인했다. $$Q_2\le0$$은 곡률이 음수가 아니라는 기존 조건과 같다. 단위 접선 방향의 2차 미분은 다음과 같고, 뒤에서 공개 코드를 분석할 때 사용한다.

$$
\frac{Q_2}{\lVert\nabla u\rVert^2}=-\kappa\,\lVert\nabla u\rVert
$$

### 충분조건과 반례 (Theorem 4, 5)

논문은 필요조건의 부등호를 바꾼 다음 조건이 충분조건이라고 설명한다. $$\nabla u(x)\ne0$$인 모든 점에서 $$Q_2(x)\lt0$$이면 u는 quasi-concave라는 것이다. 다음 함수는 이 조건을 만족하지만 quasi-concave가 아니다.

$$
u(x,y)=x^2e^{-y^2}
$$

$$\nabla u=(2xe^{-y^2},\,-2x^2ye^{-y^2})$$이므로 gradient가 0인 점은 $$x=0$$인 직선이다. 나머지 점에서는 다음과 같이 항상 음수다.

$$
Q_2=-8x^4(1+y^2)\,e^{-3y^2}
$$

그런데 $$S_\gamma$$는 $$\lvert x\rvert\ge\sqrt\gamma\,e^{y^2/2}$$인 영역이라 왼쪽과 오른쪽의 두 조각으로 나뉜다. 정의역을 $$[-1,1]^2$$로 제한하면 u의 값은 0과 1 사이이고, $$\gamma=0.5$$에서도 두 조각이다.

증명에서 빠진 부분은 식 26과 27 사이에 있다. 두 끝점을 잇는 선분에서 u가 가장 작은 점 $$x_{t^*}$$에서 $$\nabla u^\top(x_1-x_0)=0$$이고, 논문은 이 방향이 접선이므로 가정에 의해 2차 미분이 음수라고 쓴다. 가정은 $$\nabla u\ne0$$인 점에만 있으므로 $$\nabla u(x_{t^*})=0$$이면 사용할 수 없다. 위의 예에서 $$(-1,0)$$과 $$(1,0)$$을 잇는 선분의 최솟값은 gradient가 0인 원점에 있다. 최적화 분야의 [2차 충분조건](https://arxiv.org/abs/1810.12783)은 모든 점을 대상으로 한다. Gradient가 0인 점에서는 모든 방향이 접선 방향이므로 Hessian 전체가 negative definite여야 한다.

분할 마스크에서는 이 차이가 항상 나타난다. 배경과 물체 안쪽은 값이 일정해서 gradient와 Hessian이 모두 0이다. 떨어진 두 물체가 있어도 각각의 등고선이 볼록하면 $$\nabla u\ne0$$인 모든 점에서 $$Q_2\lt0$$이다. 논문의 조건이 실제로 보장하는 내용은 다음과 같이 정리할 수 있다.

> $$\nabla u\ne0$$인 모든 점에서 $$Q_2\lt0$$이고, $$S_\gamma$$가 유계이며 경계에서 $$\nabla u\ne0$$이면, $$S_\gamma$$의 연결된 영역은 각각 볼록하다.

$$\nabla u\ne0$$이면 경계는 매끄러운 단순 폐곡선으로 이루어지고, 식 11에 의해 모든 점에서 $$\kappa\gt0$$이다. 구멍의 경계는 물체 쪽에서 본 회전각의 합이 $$-2\pi$$라서 $$\kappa\lt0$$인 점이 있어야 하므로 구멍은 존재할 수 없다. 남은 바깥 경계는 곡률이 항상 양수인 단순 폐곡선이므로 볼록하다.

논문은 기존의 $$\kappa\ge0$$ 조건이 필요조건이지만 충분조건은 아니라고 구분한다. 부등호를 $$\kappa\gt0$$으로 바꿔도 같은 한계가 남는다. 영역이 하나라는 조건은 화소 주변의 미분값으로 표현할 수 없기 때문이다. 이 성질은 한 class에 물체가 여러 개일 때 유리하고, optic disc처럼 하나만 있어야 할 때는 별도의 처리가 필요하다.

## 2차 loss (식 13, 33~43)

### 등고선 위의 적분

2차 loss는 조건을 위반한 정도에 gradient의 크기를 곱해 더한다. Gradient가 0인 화소는 제외되고, 부등호를 엄격하게 만들기 위해 margin δ를 더한다.

$$
L_{\text{2nd}}(u)=\frac1{\lvert\Omega\rvert}\sum_{x\in\Omega}\lVert\nabla u(x)\rVert\,\mathrm{ReLU}\big(Q_2(x)+\delta\big)
$$

$$\lVert\nabla u\rVert$$를 곱한 영역 적분은 co-area 공식에 의해 등고선을 따라 적분한 값을 모든 threshold에 대해 더한 것과 같다. 공개 코드는 식 9의 $$Q_2$$ 대신 단위 접선 방향의 2차 미분 $$Q_2/\lVert\nabla u\rVert^2=-\kappa\lVert\nabla u\rVert$$를 사용하므로 다음과 같이 쓸 수 있다. h는 ReLU나 softplus다.

$$
\int_\Omega\lVert\nabla u\rVert\,h\big(\delta-\kappa\lVert\nabla u\rVert\big)\,dx=\int_0^1\int_{\partial S_\gamma}h\big(\delta-\kappa\lVert\nabla u\rVert\big)\,ds\,d\gamma
$$

h가 상수 c이면 이 값은 c에 등고선의 전체 길이를 곱한 것이고, 영상에서는 $$c\cdot\text{TV}$$가 된다. ReLU를 사용하면 곧은 경계에서 δ만 남으므로 길이의 비중은 $$\delta=10^{-3}$$이다.

공개 코드는 ReLU 대신 $$\beta=1$$인 softplus를 사용한다. 주석에는 ReLU를 부드럽게 바꾼 것이라고 적혀 있다. 0 근처에서 두 함수의 값은 크게 다르다.

$$
\mathrm{softplus}(s)=\ln(1+e^s)=\ln2+\frac s2+\frac{s^2}8+\cdots
$$

상수항 $$\ln2\approx0.693$$이 남으므로 loss의 첫째 항은 곡률과 관계없이 등고선의 길이에 비례한다.

$$
L_{\text{code}}\approx\ln2\cdot\text{TV}(u)+\frac12\Big(\delta\cdot\text{TV}(u)-\int_\Omega\kappa\lVert\nabla u\rVert^2dx\Big)
$$

둘째 항의 크기는 $$\kappa\lVert\nabla u\rVert$$에 비례한다. 128×128 도형 7개(표의 네 도형과 원, 정사각형, 구멍이 있는 원)에 부호 거리 함수(SDF)와 이를 1배, 3배한 뒤 ±10으로 자른 logit을 입력해 계산했다. $$\kappa\lVert\nabla u\rVert$$의 최댓값은 0.099이고, 코드의 loss를 $$\ln2\cdot\text{TV}$$로 나눈 값은 0.999~1.001이었다. ReLU로 계산한 곡률 항($$\delta=0$$)은 $$\ln2\cdot\text{TV}$$의 1.4% 이하다.

### TV와 볼록성

TV를 줄이는 것은 등고선의 길이를 줄이는 것이다. 길이를 가장 빨리 줄이는 흐름에서 경계는 곡률에 비례하는 속도로 안쪽으로 이동하며, 이를 curve shortening flow라고 한다. 볼록한 부분은 깎이고 오목한 부분은 채워진다. 단순 폐곡선은 이 흐름에서 볼록해진 뒤 한 점으로 줄어든다는 것이 Gage, Hamilton, Grayson의 정리다. TV를 u에 대한 gradient descent로 줄이면 이동 속도는 $$\kappa/\lVert\nabla u\rVert$$로 바뀌지만 방향은 같다. 따라서 TV만 사용해도 마스크가 볼록해질 수 있고, 이미 볼록한 마스크도 작아진다.

마스크가 줄어드는 것을 막는 항이 fidelity다. 공개 코드의 fidelity는 u가 원래 값보다 작아질 때만 증가한다. 줄어드는 것만 막으면서 둘레를 최소화하면 원래 영역을 포함하는 가장 짧은 경계를 찾게 되고, 연결된 영역에서는 이것이 볼록 껍질이다. 같은 도형에서 λ를 0.01로 낮춰 fidelity의 비중을 높이고 500번 갱신하면, 결과와 볼록 껍질의 IoU가 L자 0.953, 별 0.986, 잘라 낸 원 0.981이었다. 코드의 λ는 1로 고정되어 있고, 같은 횟수를 갱신하면 L자의 넓이가 원래의 0.11배로 줄어든다. 갱신 횟수 100은 λ와 함께 결과를 정하는 설정이다.

### Loss의 gradient (식 33~56)

부록은 두 loss의 gradient를 식으로 정리한다. 미분 연산을 고정된 convolution $$D_x,D_y,D_{xx},D_{yy},D_{xy}$$로 쓰고, 위반한 화소의 지시 함수를 H, $$R=\mathrm{ReLU}(Q_2+\delta)$$로 놓으면 2차 loss의 gradient는 다음과 같다 (식 42).

$$
\begin{aligned}
\nabla_uL_{\text{2nd}}=\frac1{\lvert\Omega\rvert}\Big[&D_x^\top\Big(R\frac{u_x}{\lVert\nabla u\rVert}\Big)+D_y^\top\Big(R\frac{u_y}{\lVert\nabla u\rVert}\Big)\\
&+D_x^\top\big(\lVert\nabla u\rVert H(2u_xu_{yy}-2u_yu_{xy})\big)+D_y^\top\big(\lVert\nabla u\rVert H(2u_yu_{xx}-2u_xu_{xy})\big)\\
&+D_{xx}^\top\big(\lVert\nabla u\rVert Hu_y^2\big)+D_{yy}^\top\big(\lVert\nabla u\rVert Hu_x^2\big)-D_{xy}^\top\big(2\lVert\nabla u\rVert Hu_xu_y\big)\Big]
\end{aligned}
$$

첫 줄은 $$\lVert\nabla u\rVert$$를, 나머지는 $$Q_2$$를 미분한 항이다. Logit에 대한 gradient는 여기에 $$u(1-u)$$를 곱한다 (식 43). 1차 loss의 gradient(식 44~56)는 u(p)가 비교 대상 u(x), 중심 u(y), 중심의 gradient에 들어가는 세 경우를 더한 것이다. 두 식을 직접 구현해 자동 미분과 비교하면 상대 오차가 $$10^{-15}$$ 이하로 같았다.

식 33에 적힌 kernel에는 오류가 있다. $$D_{xx}=D_x^\top D_x$$라고 쓰고 계수가 (1, −2, 1)인 kernel을 적었는데, $$D_x^\top D_x$$는 부호가 반대인 (−1, 2, −1)이다. $$D_{xy}$$의 kernel은 $$D_xD_y$$에 −1/2을 곱한 값이다. $$u=xy$$에 적용하면 1이 아니라 −0.5가 나온다. 공개 코드는 차분을 두 번 적용해 계산하므로 이 오류가 없다.

## CGPM (식 14, Algorithm 2)

Loss로 학습하는 것만으로는 추론할 때 볼록성이 보장되지 않는다. CGPM은 네트워크의 출력 u와 가까우면서 볼록성 loss가 작은 마스크를 찾는 최적화를 출력 단계에 추가한다.

$$
u_p\in\arg\min_{v\in[0,1]}\ \frac12\lVert v-u\rVert^2+\lambda\,L_{\text{convex}}(v)
$$

$$v\in[0,1]$$을 지키기 위해 logit을 갱신한다. Algorithm 2의 갱신식은 다음과 같다.

$$
o^{t}\leftarrow o^{t}-\eta\big((o^{t}-o)+\lambda\nabla L_{\text{convex}}(v^{t})\big),\qquad v^{t}=\mathrm{Sigmoid}(o^{t})
$$

이 식은 식 14의 gradient descent와 다르다. 식 14를 logit으로 미분하면 첫째 항은 $$(v-u)\odot v(1-v)$$다. Algorithm 2의 $$o^t-o$$는 $$\frac12\lVert o^t-o\rVert^2$$의 gradient이므로 확률이 아니라 logit의 거리를 유지한다. 또 식 14의 첫째 항은 화소에 대한 합이고 $$L_{\text{convex}}$$는 $$1/\lvert\Omega\rvert$$을 곱한 평균이어서, 같은 λ의 의미가 영상 크기에 따라 달라진다. 코드는 두 항 모두 평균을 사용한다.

공개 코드의 CGPM은 논문의 두 식과도 다르다.

- Logit을 절댓값의 최댓값으로 나눠 −1과 1 사이로 만든다. 확률 map은 0.269~0.731의 값을 갖는다.
- Fidelity는 $$\max(u-v,0)^2$$의 평균이다. 값이 커지는 방향에는 벌점이 없다.
- Gradient descent 대신 learning rate 0.01인 Adam으로 100번 갱신한다. Adam의 한 번 갱신은 gradient의 크기와 관계없이 learning rate 정도이므로, 100번이면 logit이 최대 1 정도 움직인다. 정규화한 logit의 최댓값과 같은 크기다.

첫째 방식 때문에 결과가 화소 하나의 값에 영향을 받는다. 경계에 잡음을 추가한 원의 logit을 ±10으로 자르고, 물체 안쪽 화소 하나의 logit만 바꿔 계산했다. 원래 값에서는 결과의 넓이가 입력 마스크의 0.998배였고, 3배로 키우면 0.941배, 10배로 키우면 0.837배였다. 나머지 화소의 정규화한 logit이 작아져 100번의 갱신으로 부호가 바뀌는 화소가 늘어나기 때문이다.

## 실험 결과

### Shape prior 방법과의 비교 (Table 1)

REFUGE와 RIM-ONE-r3는 안저 영상의 optic cup, ACDC는 심장 MRI, CASIA는 동공을 분할한다. RIM-ONE-r3의 값은 REFUGE에서 학습한 모델을 그대로 평가한 것이다. Dice(%)는 높을수록, HD는 낮을수록 좋다. 논문은 영상별 평균이 아니라 전체 영상의 TP, FP, FN을 더해 Dice와 IoU를 계산했다.

| 방법 | ACDC Dice | ACDC HD | CASIA Dice | CASIA HD | REFUGE Dice | REFUGE HD | RIM-ONE-r3 Dice | RIM-ONE-r3 HD |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|
| U-Net | 89.52 | 28.04 | 94.65 | 2.549 | 84.66 | 11.07 | 76.48 | 20.57 |
| Swin-Unet | 95.42 | 4.965 | 94.76 | 2.399 | 84.00 | 7.863 | 81.00 | 15.32 |
| DCAN | 93.38 | 6.946 | 94.90 | 2.413 | 80.66 | 9.379 | 76.23 | 16.53 |
| DMTN | 92.60 | 8.500 | 94.92 | 2.337 | 82.36 | 9.337 | 78.39 | 16.80 |
| ConvMCD | 93.44 | 15.53 | 95.03 | 2.323 | 78.38 | 12.51 | 76.71 | 18.18 |
| Active Boundary | 90.93 | 24.71 | 94.49 | 2.656 | 84.82 | 10.59 | 75.37 | 20.64 |
| D-Convexity | 95.46 | 4.702 | 94.71 | 2.288 | 88.61 | 5.859 | 83.09 | 12.59 |

같은 backbone인 Swin-Unet과 비교하면 HD는 네 데이터셋에서 모두 낮아진다. Dice의 향상은 데이터셋에 따라 다르다. REFUGE에서 4.61%p, RIM-ONE-r3에서 2.09%p 높고, ACDC는 0.04%p 높으며 CASIA는 0.05%p 낮다. CASIA의 Dice는 ConvMCD가 95.03%로 가장 높다.

### 안저 영상 전용 모델과의 비교 (Table 2)

RIM-ONE-r3에서 학습하고 평가한 결과다. Disc와 cup을 각각 하나의 마스크로 학습하고 두 마스크에 CGPM을 적용한다.

| 방법 | 연도 | Disc Dice | Disc IoU | Cup Dice | Cup IoU |
|:---|:---:|---:|---:|---:|---:|
| U-Net | baseline | 94.90 | 90.40 | 82.68 | 71.33 |
| M-Net | 2018 | 95.26 | 91.14 | 84.48 | 73.00 |
| CE-Net | 2018 | 95.27 | 91.15 | 84.35 | 74.24 |
| Xu et al. | 2019 | 95.61 | 91.72 | 85.64 | 75.87 |
| CDED-Net | 2020 | 95.82 | 91.01 | 86.22 | 75.32 |
| GDCSeg-Net | 2021 | 95.60 | 91.67 | 82.37 | 72.37 |
| Liu et al. | 2022 | 96.50 | 93.28 | 86.23 | 76.66 |
| Swin-Unet | 2022 | 96.77 | 93.75 | 86.57 | 76.37 |
| Wang et al. | 2023 | 95.58 | 88.03 | 86.42 | 76.19 |
| ODCS-NSNP | 2025 | 96.63 | 93.48 | 85.41 | 75.04 |
| D-Convexity | 2026 | 97.15 | 94.46 | 88.01 | 78.59 |

Swin-Unet보다 disc의 Dice가 0.38%p, cup의 Dice가 1.44%p 높다. 두 Dice에서 두 번째로 높은 방법이 Swin-Unet이므로, 전용 모델보다 높은 정확도에는 backbone의 영향도 크다.

## Ablation Study (Table 3)

REFUGE에서 backbone 세 개에 조건을 각각 적용하고 10번씩 반복한 결과다. 값은 적용하지 않은 경우와의 평균 차이다.

| Backbone | 조건 | Dice(%p) | Dice p | IoU(%p) | IoU p | HD | HD p |
|:---|:---:|---:|---:|---:|---:|---:|---:|
| U-Net | 0차 | −0.156 | .001 | −0.232 | .001 미만 | −0.098 | .001 미만 |
| U-Net | 1차 | +0.429 | .001 미만 | +0.644 | .001 미만 | −0.832 | .001 미만 |
| U-Net | 2차 | +1.510 | .001 미만 | +2.280 | .001 미만 | −2.240 | .001 미만 |
| Swin-Unet | 0차 | −0.185 | .005 | −0.284 | .004 | −0.056 | .006 |
| Swin-Unet | 1차 | +0.659 | .001 미만 | +1.013 | .001 미만 | −0.787 | .002 |
| Swin-Unet | 2차 | +2.375 | .001 미만 | +3.711 | .001 미만 | −1.630 | .001 미만 |
| DeepLab | 0차 | −0.022 | .003 | −0.033 | .002 | −0.006 | .003 |
| DeepLab | 1차 | +2.057 | .001 미만 | +2.772 | .001 미만 | −1.133 | .001 미만 |
| DeepLab | 2차 | +6.569 | .001 미만 | +9.202 | .001 미만 | −3.324 | .001 미만 |

2차 조건의 향상이 세 backbone에서 가장 크다. 0차 알고리즘은 Dice와 IoU를 낮춘다. 화소를 추가하기만 하므로 이미 물체보다 크게 분할된 영상에서는 오차가 늘어난다.

부록에는 10회의 값이 모두 있다. 평균 차이를 다시 계산하면 27개 값이 표와 일치한다. p 값은 대응표본 t-test의 양측 검정으로 계산하면 표의 두 배이므로, 표의 값은 단측 검정이다. 양측 검정으로도 모두 0.05보다 작아 결론은 바뀌지 않는다.

Swin-Unet의 10회 평균 Dice는 85.88%에서 88.26%로 높아진다. Table 1의 REFUGE에서는 84.00%에서 88.61%로 4.61%p 높아져, 10회 각각의 향상 폭인 0.94~3.21%p보다 크다. 이 데이터셋의 향상 폭으로는 Table 3의 2.38%p가 더 신뢰할 수 있는 값이다.

## 한계와 의문점

### 공개된 loss와 TV의 비교

앞의 분석이 맞으면 곡률 항을 제외하고 TV만 사용해도 결과가 같아야 한다. 공개 코드와 같은 CGPM(logit 정규화, 한쪽 방향 fidelity, Adam 100회)에서 loss만 바꿔 계산했다. 입력은 128×128 도형의 SDF이고, solidity는 결과의 넓이를 그 볼록 껍질의 넓이로 나눈 값이다. 1이면 볼록하다.

| 도형 | 입력 solidity | 넓이 비율: 공개 코드 | 넓이 비율: TV | Solidity: 공개 코드 | Solidity: TV |
|:---|---:|---:|---:|---:|---:|
| 135°를 잘라 낸 원 | 0.859 | 0.804 | 0.797 | 0.989 | 0.992 |
| L자 | 0.744 | 0.737 | 0.734 | 0.965 | 0.984 |
| 돌출부가 5개인 별 | 0.727 | 0.949 | 0.950 | 1.000 | 0.995 |
| 구멍이 있는 원 | 0.928 | 0.964 | 0.962 | 1.000 | 1.000 |
| 11화소 떨어진 두 원 | 0.733 | 0.552 | 0.553 | 0.641 | 0.641 |
| 원 | 1.000 | 0.873 | 0.871 | 1.000 | 1.000 |

두 loss의 결과는 넓이 비율에서 0.008 이하의 차이만 있다. 볼록하지 않은 도형은 볼록해지고, 이미 볼록한 원도 13% 줄어든다. 두 원은 합쳐지지 않고 각각 작아진다. Curve shortening에서 예상되는 결과와 같다.

논문의 식 13을 그대로 구현해도 원인은 비슷하다. $$\delta=10^{-3}$$으로 500번 갱신하면 L자와 볼록 껍질의 IoU가 0.744에서 0.937로 높아지는데, loss를 $$\delta\cdot\text{TV}$$로 바꿔도 0.938이다. $$\delta=0$$으로 곡률 항만 남기면 바뀌는 화소가 없다. 곡률 항의 gradient는 최대 $$2\times10^{-12}$$로 Adam의 분모에 더하는 $$10^{-8}$$보다 훨씬 작기 때문이다. λ를 $$10^4$$으로 키우면 화소가 바뀌지만 L자는 243조각으로 나뉘고 볼록해지지 않는다. 부등호를 엄격하게 만들기 위한 margin이 TV 항으로 작용하고, 이 조건에서 확인한 볼록화의 효과는 대부분 이 항에서 나온다.

실제 마스크와 비슷한 조건도 확인했다. 224×224 영상에 optic cup 크기의 타원 40개를 만들고, 경계에 표준편차 4화소, 상관 길이 8화소인 잡음을 추가한 뒤 ±10으로 자른 logit을 입력했다. 정답은 잡음이 없는 타원이다.

| 처리 | Dice(%) | HD(화소) | Solidity |
|:---|---:|---:|---:|
| 처리하지 않음 | 92.68 | 9.06 | 0.959 |
| 공개 코드의 2차 loss | 93.81 | 7.62 | 0.994 |
| $$\ln2\cdot\text{TV}$$ | 93.81 | 7.61 | 0.994 |
| 공개 코드의 softplus를 ReLU로 교체 | 92.78 | 9.12 | 0.962 |
| 0차 알고리즘 (r=7) | 93.51 | 8.42 | 0.987 |
| 가장 큰 영역의 볼록 껍질 | 93.71 | 8.30 | 1.000 |

공개된 loss는 Dice를 1.12%p 높이고 HD를 1.4화소 줄이며, TV만 사용한 결과와 같다. 볼록 껍질은 Dice가 0.09%p 낮고 HD가 0.7화소 크다. 합성 데이터이므로 논문의 정확도와 직접 비교할 수 없지만, 논문의 비교 대상에 TV와 볼록 껍질 후처리가 없다는 점은 확인이 필요하다. Table 3의 향상 가운데 볼록성 조건이 기여한 부분은 두 방법과 비교해야 알 수 있다.

코드의 주석에는 softplus 대신 ReLU를 사용해도 된다고 적혀 있지만 같은 결과가 나오지 않는다. 위의 표에서 ReLU로 바꾸면 처리하지 않은 경우와 거의 같다. 128×128 도형 6개의 SDF를 입력해 100번 갱신하면 solidity가 모두 낮아지고 마스크가 19~40조각으로 나뉜다. ±10으로 자른 logit을 입력하면 solidity의 변화가 0.015 이하인데, softplus를 사용하면 잘라 낸 원은 0.859에서 0.928로, L자는 0.744에서 0.840으로 높아진다. 공개된 설정을 그대로 사용하려면 softplus를 유지해야 한다.

### Dice와 IoU의 집계

전체 화소를 누적해 계산하면 $$\text{IoU}=D/(2-D)$$이다. 영상별로 계산해 평균하면, $$D/(2-D)$$가 볼록 함수이므로 Jensen 부등식에 의해 평균 IoU는 평균 Dice로 계산한 값보다 작을 수 없다. Table 2에서 CDED-Net의 disc와 cup은 이 하한보다 0.97%p와 0.46%p, Wang et al.의 disc는 3.50%p, M-Net의 cup은 0.13%p 낮다. 서로 다른 논문이나 실험의 값을 옮겼기 때문으로 추정한다. D-Convexity와 Swin-Unet의 값은 누적 방식과 0.05%p 이내로 맞는다. 집계 방식이 다르면 같은 결과에서도 값이 달라지므로, 이 표에서 1%p 안팎의 차이는 주의해서 해석해야 한다.

### 논문과 공식 코드의 차이

| 항목 | 논문 | 공식 코드 |
|:---|:---|:---|
| 2차 미분 | $$Q_2$$ (식 9) | $$Q_2/\lVert\nabla u\rVert^2$$ |
| 위반의 측정 | ReLU | softplus, $$\beta=1$$ |
| 1차 loss의 sigmoid | ε, 값 없음 | $$\varepsilon=1$$, $$x-y$$는 단위 벡터 |
| Gradient가 작은 화소 | $$\lVert\nabla u\rVert$$를 곱함 | $$10^{-5}$$ 이하를 제외하는 조건 추가 |
| Fidelity | 양방향 | 원래 값보다 작아질 때만 |
| CGPM의 입력 | logit | logit을 절댓값의 최댓값으로 나눈 값 |
| 갱신 | gradient descent | Adam |
| 학습 | CGPM을 포함 | 추론에만 사용하도록 권장 |

작은 gradient를 제외하는 조건은 작동하지 않는다. 코드는 $$\sqrt{\lVert\nabla u\rVert^2+10^{-8}}$$을 threshold와 비교하는데, 이 값은 항상 $$10^{-4}$$ 이상이다.

마지막 항목은 논문의 설명과 다르다. 논문은 CGPM을 적용한 네트워크 전체를 cross-entropy로 학습한다고 설명하고, Figure 1에는 처음 마스크에서 cross-entropy를, 볼록한 마스크에서 볼록성 loss를 계산하는 화살표가 있다. 저장소의 주석은 2차 loss를 사용하는 CGPM을 추론 단계에 추가하는 방식을 권하며, 학습에 포함했을 때 뚜렷한 이점을 찾지 못했다고 적었다. 표의 결과를 어느 방식으로 얻었는지는 알 수 없다.

### 실험 범위

평가한 대상은 모두 볼록한 구조 하나를 분할하는 문제이고, 평가 영상은 RIM-ONE-r3가 60장, CASIA가 99장이다. 볼록하지 않은 물체나 여러 물체가 있는 영상의 정량 결과는 없다. ACDC는 심실의 어느 구조를 평가했는지 적혀 있지 않다.

## 실무 적용 시 고려사항

분할 대상이 하나이고 볼록하다면 볼록 껍질을 먼저 비교해야 한다. OpenCV로 구현하면 다음과 같다. 224×224 마스크 한 장을 처리하는 시간은 CPU에서 0.03 ms였다. 논문의 CGPM은 추론 시간을 0.11초 늘린다.

```python
import cv2
import numpy as np

def convex_hull_mask(mask):
    """mask: (H, W) 이진 마스크. 가장 큰 영역의 볼록 껍질을 채운다."""
    contours, _ = cv2.findContours(
        mask.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    out = np.zeros(mask.shape, np.uint8)
    if contours:
        largest = max(contours, key=cv2.contourArea)
        cv2.fillConvexPoly(out, cv2.convexHull(largest), 1)
    return out.astype(bool)
```

볼록 껍질은 경계에서 한 화소만 튀어나와도 그 점까지 채우므로 마스크가 커진다. 앞의 합성 타원에서 넓이가 정답의 1.053배였다. 위 함수는 껍질의 변이 지나는 화소도 모두 채우므로 1.070배다. 경계의 잡음이 문제라면 등고선의 길이를 줄이는 방식이 더 적합하며, 공개된 CGPM이 이 역할을 한다.

공개된 CGPM을 사용할 때는 세 가지를 확인해야 한다.

- 정규화 전에 logit의 범위를 제한한다. 화소 하나의 큰 logit이 나머지 화소의 갱신 폭을 바꾼다.
- 처리 전후의 넓이를 비교한다. 이미 볼록한 마스크도 작아질 수 있고, 줄어드는 정도는 λ와 갱신 횟수로 정해진다. 코드에는 λ를 지정하는 인자가 없어 직접 추가해야 한다.
- 작은 물체와 가는 구조에는 적용하지 않는다. 곡률이 클수록 경계가 빨리 줄어든다.

한 영상에 물체가 여러 개이면 연결된 영역마다 따로 처리한다. 논문의 2차 조건은 영역의 개수를 제한하지 않으므로, 하나만 있어야 하는 대상에서는 가장 큰 영역을 고르는 단계가 별도로 필요하다. 볼록하지 않은 class가 섞여 있으면 class마다 적용 여부를 정해야 한다.

저장소의 license는 MIT이고 PyTorch만 필요하다. 학습 코드, 데이터 전처리, 가중치는 공개되어 있지 않아 논문의 표를 재현하려면 직접 구현해야 한다.

## 결론

D-Convexity는 볼록성이라는 조건을 threshold 하나의 마스크가 아니라 확률 map 전체의 quasi-concavity로 정의하고, 여기서 0차, 1차, 2차 조건을 유도한 논문이다. 기존의 이진 조건과 곡률 조건이 같은 틀에서 설명되고, 2차 조건은 화소마다 한 번만 계산하면 된다. Loss를 backbone과 분리된 모듈로 만들어 다른 분할 네트워크의 출력에도 적용할 수 있다.

이론과 공개된 구현 사이에는 차이가 있다. Gradient가 0인 점을 제외한 2차 조건은 quasi-concavity를 보장하지 않으며, 보장되는 것은 연결된 영역 각각의 볼록성이다. 공개된 loss는 softplus의 상수항 때문에 TV와 거의 같고, 합성 데이터에서 얻은 개선도 TV와 구분되지 않았다. 적용하기 전에 볼록 껍질, TV 후처리와 비교해 추가 비용만큼의 차이가 있는지 확인해야 한다.
