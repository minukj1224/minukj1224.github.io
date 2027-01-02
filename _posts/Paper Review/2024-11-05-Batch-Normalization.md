---
layout: post
title: "[논문리뷰] Batch Normalization: Accelerating Deep Network Training by Reducing Internal Covariate Shift"
date: 2024-11-05 12:11:00 +0900
categories:
  - 논문리뷰
tags:
  - Normalization
  - Batch Normalization
  - Inception
  - Classification
  - ICML 2015
excerpt: "Batch Normalization 논문 리뷰. 미니배치의 평균과 분산으로 각 층의 입력을 정규화해 학습을 가속한 논문으로, 수식 유도와 MNIST, ResNet-50 실험을 함께 정리했다."
math: true
---

> ICML 2015. [[논문 링크](https://arxiv.org/abs/1502.03167)]  
> 저자: Sergey Ioffe, Christian Szegedy (Google)  
> 출판일: 2015년 2월 11일 (arXiv)  
> 리뷰 기준: arXiv v3 (2015년 3월 2일)

## 소개

깊은 네트워크를 학습할 때 한 층의 입력 분포는 앞 층의 파라미터가 갱신될 때마다 달라진다. 논문은 이 변화를 internal covariate shift로 정의하고, learning rate를 작게 하고 초깃값을 신중히 정해야 하는 원인으로 설명한다. Batch Normalization(BN)은 각 층의 입력을 미니배치의 평균과 분산으로 정규화하며, 정규화를 네트워크의 계산에 포함해 gradient도 함께 구한다.

논문은 Inception에 BN을 넣고 learning rate를 5배로 올려, 정확도 72.2%까지 필요한 step을 31.0M에서 2.1M으로 줄였다. 모델 6개의 앙상블은 ImageNet 검증 데이터에서 top-5 오류 4.9%, 테스트 데이터에서 4.82%를 기록했다. 논문이 비교한 기존 결과 가운데 가장 낮은 값은 4.94%이다.

논문에는 공식 코드의 주소가 없다. 논문의 식은 유도한 뒤 수치로 검산했고, MNIST 실험은 같은 구조로 다시 학습했다. 합성곱 층의 통계는 torchvision의 ResNet-50과 MobileNetV2 가중치로 측정했다. 확인한 내용은 다음과 같다.

1. BN의 역전파는 gradient에서 배치 방향의 두 성분을 제거하는 투영이다. 제거된 성분은 두 학습 파라미터의 gradient에 비례하며, 완전연결층에서 배치 크기가 2이면 남는 성분이 없다.
2. 정규화된 값의 절댓값은 배치 크기로 정해지는 상한을 넘지 못한다. 상한은 배치 4에서 1.73, 32에서 5.57이고, 추론에서는 없다.
3. 가중치를 a배, learning rate를 a의 제곱배로 바꾸면 학습 결과가 같다. Weight decay를 쓰면 가중치가 회전하는 속도는 learning rate와 weight decay의 곱으로 정해진다.
4. 정확도 72.2%까지의 step은 BN만 넣으면 43%, 설정도 바꾸면 6.8%이다. 논문이 강조하는 14배는 learning rate와 dropout을 포함한 일곱 가지 변경을 함께 적용한 값이다.
5. MNIST에서 learning rate를 조정하면 BN이 없어도 정확도가 비슷하다. 50,000 step의 정확도는 97.5%와 97.7%이고, BN은 사용할 수 있는 learning rate의 범위를 넓힌다.
6. 정규화한 값의 분포를 매 step 바꾸어도 BN의 빠른 초기 학습은 유지된다. 500 step의 정확도는 89.6%와 89.2%이고, BN이 없으면 61.7%이다.
7. ResNet-50을 배치 2의 통계로 추론하면 정확도가 78.7%에서 40.6%로 낮아진다. 마지막 stage의 공간 위치 49개는 통계로는 독립 표본 약 6개에 해당한다.

## Internal covariate shift

논문은 학습 데이터와 테스트 데이터의 분포가 다를 때 쓰는 covariate shift라는 용어를 네트워크 안의 층에 적용한다.

### 정의

네트워크의 학습은 데이터 $$N$$개에 대한 loss의 평균을 가장 작게 만드는 파라미터 $$\Theta$$를 구하는 문제이다.

$$
\Theta=\mathop{\arg\min}_{\Theta}\,\frac1N\sum_{i=1}^{N}\ell(x_i,\Theta)
$$

SGD는 크기 $$m$$의 미니배치로 gradient를 추정한다. 논문에 인쇄된 추정식에는 합 기호가 빠져 있으며, 본문의 설명에 맞는 식은 다음과 같다.

$$
\frac1m\sum_{i=1}^{m}\frac{\partial\ell(x_i,\Theta)}{\partial\Theta}
$$

네트워크를 두 부분으로 나누어 앞부분의 출력을 $$x$$로 쓰면 뒷부분의 갱신은 $$x$$만으로 정해진다.

$$
\ell=F_2(x,\Theta_2),\quad x=F_1(u,\Theta_1),\qquad
\Theta_2'=\Theta_2-\frac{\alpha}{m}\sum_{i=1}^{m}\frac{\partial F_2(x_i,\Theta_2)}{\partial\Theta_2}
$$

이 갱신은 $$x$$를 입력으로 받는 독립된 네트워크의 학습과 같다. 그래서 학습 데이터의 분포가 고정되어야 유리하다는 조건이 중간층의 입력에도 적용된다는 것이 논문의 논리이다. 논문은 학습 중에 네트워크의 파라미터가 바뀌어 활성값의 분포가 변하는 현상을 internal covariate shift로 정의한다.

Sigmoid를 쓰는 층에서는 문제가 더 뚜렷하다. $$z=g(Wu+b)$$, $$g(x)=1/(1+e^{-x})$$의 미분은 $$g'(x)=g(x)(1-g(x))$$이고, $$x$$가 0, 2, 5, 10일 때 0.25, 0.105, 0.0066, 0.000045이다. 입력의 절댓값이 커지면 gradient가 앞 층으로 거의 전달되지 않는다. 앞 층의 갱신으로 $$x$$가 이 포화 구간으로 이동하면 학습이 느려진다.

### 정규화를 갱신에 반영하지 않을 때

활성값을 일정한 간격으로 정규화하되 gradient 계산에는 반영하지 않는 방법도 있다. 논문은 입력 $$u$$에 학습하는 bias $$b$$를 더하고 평균을 빼는 층으로 이 방법의 문제를 설명한다.

$$
\hat x=x-\mathrm E[x],\qquad x=u+b
$$

$$\mathrm E[x]$$가 $$b$$의 함수라는 사실을 무시하면 $$b$$는 $$\Delta b\propto-\partial\ell/\partial\hat x$$만큼 갱신된다. 그러나 평균도 같은 양만큼 이동하므로 출력은 그대로이다.

$$
u+(b+\Delta b)-\mathrm E[u+(b+\Delta b)]=u+b-\mathrm E[u+b]
$$

출력이 같으면 loss와 gradient도 같아서 $$b$$는 같은 방향으로 끝없이 커진다. 목표값이 1인 제곱 오차와 learning rate 0.1로 계산하면 $$b$$는 10, 100, 1,000 step 뒤에 1, 10, 100이 되고 loss는 1.0076에서 변하지 않는다. $$\mathrm E[x]$$까지 미분하면 $$\partial\hat x/\partial b=1-1=0$$이므로 $$b$$는 처음부터 움직이지 않는다.

정규화는 층의 입력 $$x$$와 데이터 전체의 값 $$\mathcal X$$를 함께 받는 함수 $$\hat x=\mathrm{Norm}(x,\mathcal X)$$이다. 역전파에는 두 Jacobian이 모두 필요하며, 위의 예는 둘째 항을 뺀 경우에 해당한다.

$$
\frac{\partial\,\mathrm{Norm}(x,\mathcal X)}{\partial x},\qquad\frac{\partial\,\mathrm{Norm}(x,\mathcal X)}{\partial\mathcal X}
$$

### Whitening의 비용

입력을 평균 0, 분산 1로 만들고 차원 사이의 상관까지 없애는 whitening은 학습을 빠르게 한다고 알려져 있었다.

$$
\mathrm{Cov}[x]^{-1/2}(x-\mathrm E[x]),\qquad\mathrm{Cov}[x]=\mathrm E[xx^\top]-\mathrm E[x]\,\mathrm E[x]^\top
$$

이 계산을 층마다 넣으려면 $$d\times d$$ 공분산의 역제곱근과 그 미분이 매 step 필요하다. 미니배치로 추정할 때는 계산량 외의 문제도 있다. 평균을 뺀 값 $$m$$개로 만든 공분산의 rank는 $$m-1$$ 이하이다. 논문의 MNIST 실험처럼 차원이 100이고 배치가 60이면 rank는 59 이하이므로 역제곱근이 정의되지 않는다. 논문은 whitening의 비용이 크고 모든 점에서 미분할 수 있는 것도 아니라는 이유로 차원마다 따로 정규화하며, 미니배치의 공분산이 singular가 되는 문제도 함께 언급한다.

## Batch Normalization 변환

BN은 whitening을 두 가지로 단순화한다. 차원마다 독립으로 정규화하고, 평균과 분산은 학습 데이터 전체가 아니라 미니배치에서 구한다.

### 차원별 정규화와 두 학습 파라미터

$$k$$번째 차원의 정규화와 이어지는 변환은 다음과 같다.

$$
\hat x^{(k)}=\frac{x^{(k)}-\mathrm E[x^{(k)}]}{\sqrt{\mathrm{Var}[x^{(k)}]}},\qquad y^{(k)}=\gamma^{(k)}\hat x^{(k)}+\beta^{(k)}
$$

정규화만 하면 층이 표현할 수 있는 함수가 줄어든다. Sigmoid의 입력이 평균 0, 분산 1로 고정되면 대부분의 값이 거의 선형인 구간에 놓인다. 입력이 1일 때 sigmoid의 값은 0.731이고 원점에서의 접선은 0.75로, 차이가 0.019이다. 그래서 차원마다 배율 $$\gamma$$와 이동 $$\beta$$를 학습한다. $$\gamma=\sqrt{\mathrm{Var}[x]}$$, $$\beta=\mathrm E[x]$$이면 원래의 값으로 복원된다. 아래의 Algorithm 1처럼 분모에 $$\epsilon$$이 있으면 정확한 조건은 $$\gamma=\sqrt{\mathrm{Var}[x]+\epsilon}$$이다.

### 미니배치 통계 (Algorithm 1)

미니배치 $$\mathcal B=\{x_1,\dots,x_m\}$$에 대한 계산은 네 단계이다.

$$
\begin{aligned}
\mu_{\mathcal B}&=\frac1m\sum_{i=1}^{m}x_i,&\qquad\sigma^2_{\mathcal B}&=\frac1m\sum_{i=1}^{m}(x_i-\mu_{\mathcal B})^2\\[6pt]
\hat x_i&=\frac{x_i-\mu_{\mathcal B}}{\sqrt{\sigma^2_{\mathcal B}+\epsilon}},&\qquad y_i&=\gamma\hat x_i+\beta
\end{aligned}
$$

$$\epsilon$$은 분모가 0이 되지 않도록 더하는 작은 상수이다. 이를 무시하면 $$\sum_i\hat x_i=0$$, $$\frac1m\sum_i\hat x_i^2=1$$이 어떤 배치에서도 성립한다. 한 표본의 출력은 같은 배치의 다른 표본에도 의존하므로, 같은 이미지라도 어느 배치에 들어가는지에 따라 값이 달라진다.

### 정규화된 값의 범위

위의 두 등식은 정규화된 값의 크기를 제한한다. $$i$$번째 값을 나머지 값으로 나타내고 Cauchy-Schwarz 부등식을 적용하면 다음을 얻는다.

$$
\hat x_i^2=\Big(\sum_{j\ne i}\hat x_j\Big)^2\le(m-1)\sum_{j\ne i}\hat x_j^2=(m-1)(m-\hat x_i^2)
\ \Longrightarrow\ \lvert\hat x_i\rvert\le\sqrt{m-1}
$$

나머지 $$m-1$$개의 값이 모두 같을 때 등호가 성립한다. 배치가 작으면 입력에 아무리 큰 값이 있어도 정규화된 값은 이 상한에서 멈춘다. 입력이 정규분포일 때 배치 크기가 통계에 주는 영향을 정리하면 다음과 같다. 분산의 비율은 배치 분산의 기댓값을 입력의 분산으로 나눈 값이고, 평균의 오차는 배치 평균의 표준편차를 입력의 표준편차로 나눈 값이다. 표준편차의 오차는 배치 표준편차의 로그가 흩어진 정도이며, 이 열만 시뮬레이션으로 구했고 나머지는 식으로 계산했다.

| 배치 크기 | 상한 | 분산의 비율 | 평균의 오차 | 표준편차의 오차 | 첨도 |
|---|---|---|---|---|---|
| 2 | 1.00 | 0.500 | 0.707 | 0.759 | 1.00 |
| 4 | 1.73 | 0.750 | 0.500 | 0.422 | 1.80 |
| 8 | 2.65 | 0.875 | 0.354 | 0.272 | 2.33 |
| 16 | 3.87 | 0.938 | 0.250 | 0.185 | 2.65 |
| 32 | 5.57 | 0.969 | 0.177 | 0.128 | 2.82 |
| 60 | 7.68 | 0.983 | 0.129 | 0.092 | 2.90 |
| 256 | 15.97 | 0.996 | 0.063 | 0.044 | 2.98 |

첨도는 꼬리가 두꺼운 정도이며 정규분포에서 3이다. 정규화된 값의 첨도는 $$3(m-1)/(m+1)$$이므로 배치가 작을수록 꼬리가 얇아진다. 배치가 2이면 정규화된 값은 항상 1과 -1이고, 입력의 크기에 대한 정보는 남지 않는다. 추론에서는 고정된 통계를 쓰므로 이 상한이 없다. 학습에서 나오지 않던 큰 값이 추론에서 나올 수 있다는 뜻이다.

### 역전파

논문은 chain rule로 구한 여섯 식을 정리하지 않은 형태로 제시한다.

$$
\begin{aligned}
\frac{\partial\ell}{\partial\hat x_i}&=\frac{\partial\ell}{\partial y_i}\cdot\gamma\\[6pt]
\frac{\partial\ell}{\partial\sigma^2_{\mathcal B}}&=\sum_{i=1}^{m}\frac{\partial\ell}{\partial\hat x_i}\cdot(x_i-\mu_{\mathcal B})\cdot\frac{-1}{2}(\sigma^2_{\mathcal B}+\epsilon)^{-3/2}\\[6pt]
\frac{\partial\ell}{\partial\mu_{\mathcal B}}&=\Big(\sum_{i=1}^{m}\frac{\partial\ell}{\partial\hat x_i}\cdot\frac{-1}{\sqrt{\sigma^2_{\mathcal B}+\epsilon}}\Big)+\frac{\partial\ell}{\partial\sigma^2_{\mathcal B}}\cdot\frac{\sum_{i=1}^{m}-2(x_i-\mu_{\mathcal B})}{m}\\[6pt]
\frac{\partial\ell}{\partial x_i}&=\frac{\partial\ell}{\partial\hat x_i}\cdot\frac{1}{\sqrt{\sigma^2_{\mathcal B}+\epsilon}}+\frac{\partial\ell}{\partial\sigma^2_{\mathcal B}}\cdot\frac{2(x_i-\mu_{\mathcal B})}{m}+\frac{\partial\ell}{\partial\mu_{\mathcal B}}\cdot\frac1m\\[6pt]
\frac{\partial\ell}{\partial\gamma}&=\sum_{i=1}^{m}\frac{\partial\ell}{\partial y_i}\cdot\hat x_i,\qquad
\frac{\partial\ell}{\partial\beta}=\sum_{i=1}^{m}\frac{\partial\ell}{\partial y_i}
\end{aligned}
$$

이 식은 더 짧게 정리된다. 편차의 합 $$\sum_i(x_i-\mu_{\mathcal B})$$가 0이므로 셋째 식의 둘째 항은 없어진다. $$s=\sqrt{\sigma^2_{\mathcal B}+\epsilon}$$으로 쓰고 $$x_i-\mu_{\mathcal B}=s\,\hat x_i$$를 대입하면 분산과 평균에 대한 gradient는 다음과 같다.

$$
\frac{\partial\ell}{\partial\sigma^2_{\mathcal B}}=-\frac{\gamma}{2s^2}\sum_j\frac{\partial\ell}{\partial y_j}\hat x_j,\qquad
\frac{\partial\ell}{\partial\mu_{\mathcal B}}=-\frac{\gamma}{s}\sum_j\frac{\partial\ell}{\partial y_j}
$$

두 합은 각각 $$\gamma$$와 $$\beta$$의 gradient이다. 넷째 식에 넣으면 입력의 gradient가 한 줄로 정리된다.

$$
\frac{\partial\ell}{\partial x_i}=\frac{\gamma}{s}\left[\frac{\partial\ell}{\partial y_i}-\frac1m\frac{\partial\ell}{\partial\beta}-\frac{\hat x_i}{m}\frac{\partial\ell}{\partial\gamma}\right]
$$

배치 방향의 벡터로 쓰면 구조가 드러난다. $$\delta$$는 $$\partial\ell/\partial y_i$$를 모은 벡터, $$\mathbf 1$$은 모든 원소가 1인 벡터이다.

$$
\nabla_x\ell=\frac{\gamma}{s}\left(I-\frac{\mathbf 1\mathbf 1^\top}{m}-\frac{\hat x\hat x^\top}{m}\right)\delta
$$

$$\epsilon$$을 무시하면 $$\mathbf 1$$과 $$\hat x$$는 서로 직교하고 길이가 모두 $$\sqrt m$$이므로, 괄호 안의 행렬은 두 방향의 성분을 제거하는 투영이다. $$\mathbf 1$$ 방향은 배치의 출력을 함께 이동시키는 성분이고 $$\hat x$$ 방향은 출력의 폭을 함께 바꾸는 성분이다. 앞 층의 가중치로는 배치의 평균과 분산을 바꿀 수 없으므로 두 성분은 $$\beta$$와 $$\gamma$$로만 전달된다.

무작위 방향의 $$\delta$$에서 앞 층으로 전달되는 에너지의 비율은 $$(m-2)/m$$이다. 배치 32에서 계산하면 0.9375이고 측정값은 0.9374이다. 위의 식과 자동 미분의 차이는 64비트 실수에서 $$2\times10^{-16}$$ 이하였다.

### 배치 크기 2의 gradient

논문은 배치 크기가 1보다 크면 BN으로 학습할 수 있다고 설명한다. 그러나 완전연결층에서 $$m=2$$이면 투영 뒤에 남는 방향이 없어 gradient가 0이 된다. 두 값의 차이의 절반을 $$d$$로 쓰고 $$\epsilon$$까지 포함하면 다음과 같다.

$$
\hat x_1=\frac{d}{\sqrt{d^2+\epsilon}},\qquad\frac{\partial\hat x_1}{\partial d}=\frac{\epsilon}{(d^2+\epsilon)^{3/2}}
$$

PyTorch의 기본값 $$\epsilon=10^{-5}$$에서 미분은 $$d=1$$이면 $$10^{-5}$$이고, $$d=0$$이면 $$1/\sqrt\epsilon=316$$이다. 두 값이 거의 같은 드문 경우에만 gradient가 전달되고 그 크기는 매우 크다. 뒤의 MNIST 실험에서 배치 2의 학습이 불안정한 것은 이 성질 때문으로 추정한다. 합성곱 층은 공간 위치도 표본으로 세므로 이미지가 두 장이어도 이 문제가 없다.

## 추론과 합성곱 층

학습이 끝나면 출력이 배치의 구성에 의존하지 않도록 통계를 고정한다. 합성곱 층에서는 통계를 구하는 단위가 달라진다.

### 모집단 통계 (Algorithm 2)

추론에서는 미니배치 통계 대신 모집단의 평균과 분산을 쓴다.

$$
\hat x=\frac{x-\mathrm E[x]}{\sqrt{\mathrm{Var}[x]+\epsilon}},\qquad
\mathrm E[x]=\mathrm E_{\mathcal B}[\mu_{\mathcal B}],\quad
\mathrm{Var}[x]=\frac{m}{m-1}\,\mathrm E_{\mathcal B}[\sigma^2_{\mathcal B}]
$$

계수 $$m/(m-1)$$은 배치 분산의 기댓값에서 나온다. 배치 평균은 표본 자신을 포함해 구한 값이므로 편차가 작게 계산된다.

$$
\mathrm E_{\mathcal B}[\sigma^2_{\mathcal B}]=\sigma^2-\mathrm{Var}[\mu_{\mathcal B}]=\sigma^2-\frac{\sigma^2}{m}=\frac{m-1}{m}\,\sigma^2
$$

두 통계가 상수이므로 BN은 선형 변환이 되고, $$\gamma$$와 $$\beta$$까지 하나로 합칠 수 있다.

$$
y=\frac{\gamma}{\sqrt{\mathrm{Var}[x]+\epsilon}}\cdot x+\left(\beta-\frac{\gamma\,\mathrm E[x]}{\sqrt{\mathrm{Var}[x]+\epsilon}}\right)
$$

논문은 학습 중의 정확도를 확인할 때 moving average를 쓸 수 있다고 적었고, 현재의 프레임워크는 추론에도 moving average를 쓴다. PyTorch는 정규화에 $$m$$으로 나눈 분산을, moving average에 $$m-1$$로 나눈 분산을 사용하므로 논문의 보정과 같다. 새 배치의 비중이 $$\alpha$$인 moving average의 분산은 배치 통계 분산의 $$\alpha/(2-\alpha)$$배이다. 기본값 $$\alpha=0.1$$이면 배치 19개를 평균한 것과 같고, 0.01이면 199개와 같다.

### 합성곱 층

논문은 비선형 함수 $$g$$의 바로 앞에 BN을 넣는다. 앞 층의 출력 $$u$$는 다른 비선형 함수를 거친 값이어서 평균과 분산을 고정해도 분포의 모양이 바뀌지만, $$Wu+b$$는 더 대칭이고 정규분포에 가까울 것이라는 이유이다. Bias $$b$$는 평균을 뺄 때 없어지므로 생략하고 $$\beta$$가 그 역할을 맡는다.

$$
z=g(Wu+b)\quad\Longrightarrow\quad z=g(\mathrm{BN}(Wu))
$$

합성곱에서는 같은 feature map의 모든 위치를 같은 방식으로 정규화해야 한다. 그래서 크기가 $$p\times q$$인 feature map에서는 배치와 공간 위치를 합친 $$m'=m\cdot pq$$개의 값으로 통계를 구하고, $$\gamma$$와 $$\beta$$도 feature map마다 한 쌍만 둔다. ResNet-50의 BN 53개는 채널이 모두 26,560개이므로 학습 파라미터는 53,120개이고, 전체 25.6M의 0.2%이다.

공간 위치는 서로 독립이 아니다. 이웃한 위치의 값이 비슷하므로 $$m'$$이 커도 평균과 분산의 오차는 독립 표본 $$m'$$개일 때보다 크다. 이 차이는 뒤에서 ResNet-50으로 측정했다.

## 큰 learning rate

논문은 BN이 더 큰 learning rate를 허용하는 이유를 두 가지로 설명한다. 층의 출력이 가중치의 크기에 의존하지 않는다는 것과, 층의 Jacobian의 특잇값이 1에 가까워질 것이라는 추측이다.

### 가중치의 크기에 대한 불변성

양수 $$a$$를 가중치에 곱하면 $$Wu$$의 평균과 표준편차도 $$a$$배가 되어 정규화된 값은 그대로이다. 양변을 미분하면 나머지 두 식이 나온다.

$$
\begin{aligned}
\mathrm{BN}((aW)u)&=\mathrm{BN}(Wu)\\[6pt]
\frac{\partial\mathrm{BN}((aW)u)}{\partial u}&=\frac{\partial\mathrm{BN}(Wu)}{\partial u},\qquad
\frac{\partial\mathrm{BN}((aW)u)}{\partial(aW)}=\frac1a\cdot\frac{\partial\mathrm{BN}(Wu)}{\partial W}
\end{aligned}
$$

논문은 $$a$$를 scalar라고만 적었지만 음수이면 정규화된 값의 부호가 바뀌므로 $$a\gt0$$이 필요하다. 가중치가 커지면 gradient는 작아지므로 논문은 BN이 파라미터의 증가를 안정시킨다고 설명한다. 이 성질에서 세 가지 결과를 더 유도할 수 있다.

첫째, loss $$f(W)$$가 $$f(aW)=f(W)$$를 만족하므로 $$a=1$$에서 미분하면 gradient와 가중치는 직교한다. 그래서 SGD로 갱신한 가중치의 norm은 줄어들지 않는다.

$$
\langle\nabla f(W),W\rangle=0,\qquad\lVert W-\eta\nabla f(W)\rVert^2=\lVert W\rVert^2+\eta^2\lVert\nabla f(W)\rVert^2
$$

둘째, 가중치를 $$a$$배로 하고 learning rate를 $$a^2$$배로 하면 학습의 모든 step이 같은 배율로 이어진다.

$$
aW-a^2\eta\,\nabla f(aW)=aW-a^2\eta\cdot\frac1a\nabla f(W)=a\,(W-\eta\nabla f(W))
$$

이 관계는 뒤에 BN이 있는 가중치에 적용되고, $$\gamma$$, $$\beta$$와 출력층의 learning rate는 바꾸지 않는다. 층의 출력이 배율과 무관하므로 loss도 매 step 같다. MNIST 네트워크를 200 step 학습한 결과 $$a=0.1$$과 $$a=10$$에서 loss의 차이는 모두 $$10^{-15}$$ 이하이다. 논문은 BN을 쓰면 초깃값에 덜 신중해도 된다고 적었는데, 초깃값의 크기를 바꾸는 것은 실제로는 learning rate를 바꾸는 것과 같다. 가중치의 방향이 바뀌는 속도는 $$\eta/\lVert W\rVert^2$$에 비례하며, van Laarhoven(2017)은 이 값을 effective learning rate로 불렀다.

### Weight decay와 회전 속도

셋째 결과는 weight decay를 함께 쓸 때 나온다. 세기가 $$\lambda$$인 L2 항을 더하면 가중치는 매 step $$(1-\eta\lambda)$$배로 줄고 gradient로 늘어난다. 두 양이 같아지는 평형에서 다음이 성립한다.

$$
2\eta\lambda\lVert W\rVert^2=\eta^2\lVert\nabla f(W)\rVert^2
\ \Longrightarrow\ \frac{\eta\lVert\nabla f(W)\rVert}{\lVert W\rVert}=\sqrt{2\eta\lambda}
$$

$$(\eta\lambda)^2$$ 항은 작아서 생략했다. 이 비율은 한 step에 가중치의 방향이 회전하는 각도이며, 평형에서는 loss의 모양이나 가중치의 크기와 관계없이 $$\eta\lambda$$만으로 정해진다. 계수가 $$\mu$$인 momentum을 쓰면 각도는 $$\sqrt{2\eta\lambda/(1+\mu)}$$이고, 무작위 gradient를 쓴 시뮬레이션과 0.1% 안에서 일치한다. MNIST 네트워크는 momentum 없이 learning rate 0.3으로 30,000 step 학습했다. 마지막 1,000 step에서 측정한 각도는 식과 약 2% 안에서 일치한다.

| Weight decay | 식의 각도 | 측정한 각도 | Norm의 비율 | 정확도 (%) |
|---|---|---|---|---|
| 0 | 해당 없음 | 0.0025~0.0033 | 1.25~1.96 | 97.4 |
| 0.001 | 0.0245 | 0.0240~0.0243 | 0.33~0.64 | 95.6 |
| 0.003 | 0.0424 | 0.0423~0.0425 | 0.24~0.44 | 94.0 |

각도는 가중치의 행마다 구해 제곱평균제곱근으로 평균했고, 범위는 세 은닉층의 최솟값과 최댓값이다. Norm의 비율은 층의 가중치 norm을 초깃값의 norm으로 나눈 값, 정확도는 마지막 측정 10회의 평균이다. Weight decay가 없으면 norm이 늘면서 각도가 계속 작아져 learning rate를 낮춘 것과 같은 효과가 난다. Weight decay가 있으면 각도가 일정하게 유지되고, 정확도는 10,000 step 이후 뚜렷하게 높아지지 않았다. 각도를 줄이려면 learning rate를 직접 낮추어야 한다.

논문의 ImageNet 설정은 momentum SGD이지만 계수가 같으면 각도의 비율은 $$\eta\lambda$$의 비율로 정해진다. BN-x5는 learning rate를 5배로 높이고 L2의 세기를 5분의 1로 줄였으므로 $$\eta\lambda$$의 시작값은 Inception과 같다. BN-x30은 6배이다. 따라서 BN-x5의 빠른 학습은 평형의 회전 속도보다 평형에 이르기 전의 큰 effective learning rate에서 나온 것으로 추정한다. 논문은 가중치의 norm을 보고하지 않아 확인할 수는 없다.

### 층의 Jacobian에 대한 추측

논문은 정규화된 두 층 사이의 변환 $$\hat z=F(\hat x)$$를 선형 변환 $$J\hat x$$로 근사한다. $$\hat x$$와 $$\hat z$$가 정규분포이고 차원 사이에 상관이 없으면 두 공분산은 모두 단위행렬이다.

$$
I=\mathrm{Cov}[\hat z]=J\,\mathrm{Cov}[\hat x]\,J^\top=JJ^\top
$$

따라서 $$J$$의 특잇값은 모두 1이고 gradient의 크기가 역전파에서 유지된다는 설명이다. 논문도 실제 변환은 선형이 아니고 정규화된 값도 독립이 아니라고 적었다.

BN이 실제로 맞추는 것은 공분산의 대각 성분뿐이다. $$\hat x$$에 상관이 없더라도 보장되는 것은 $$(JJ^\top)_{ii}=1$$이고, 정사각행렬이면 특잇값 제곱의 평균이 1이라는 뜻이다. 각 행의 길이를 1로 맞춘 $$100\times100$$ 무작위 행렬에서 특잇값의 10, 50, 90 백분위수는 0.16, 0.81, 1.60이고 최댓값은 1.99이다. 이런 행렬 10개를 곱하면 중앙값은 0.033, 최댓값은 5.2가 된다.

상관이 없다는 가정도 학습한 네트워크에서는 성립하지 않는다. MNIST 네트워크를 3,000 step 학습한 뒤 세 은닉층의 정규화된 값을 측정하면, 차원 사이 상관계수의 절댓값은 평균 0.20, 0.25, 0.26이다. 상관행렬의 고윳값 $$\lambda_i$$로 계산한 유효 차원 $$(\sum_i\lambda_i)^2/\sum_i\lambda_i^2$$은 100차원 가운데 14.6, 9.6, 8.9이다.

### 배치 통계의 잡음

같은 이미지도 배치의 구성에 따라 출력이 달라지므로 BN은 학습에 잡음을 더한다. 논문은 이 잡음이 일반화에 유리하다고 설명하고, dropout을 제거하거나 줄일 수 있다고 적었다. 앞의 표에서 배치 32의 잡음은 평균이 표준편차의 0.18배, 표준편차가 13%이다. 배치가 커지면 둘 다 $$1/\sqrt m$$에 비례해 작아진다.

## 실험 결과

논문은 MNIST에서 활성값의 분포를 관찰하고, ImageNet에서 학습 속도와 정확도를 비교한다.

### MNIST (Figure 1)

$$28\times28$$ 이진 이미지를 입력으로 받고 sigmoid 100개로 이루어진 은닉층 3개를 쓰는 네트워크를 배치 60으로 50,000 step 학습한다. 가중치는 작은 정규분포 값으로 초기화했다고만 적혀 있고, 표준편차와 learning rate는 논문에 없다. Figure 1(a)의 곡선에서 읽은 테스트 정확도는 다음과 같다. 단위는 %이다.

| 네트워크 | 4K step | 6K step | 10K step | 20K step | 40K step |
|---|---|---|---|---|---|
| BN 없음 | 73.4 | 83.4 | 92.6 | 96.3 | 97.2 |
| BN | 95.3 | 96.0 | 96.6 | 97.5 | 98.0 |

4,000 step에서 20%p가 넘던 차이는 40,000 step에서 0.8%p로 줄어든다. Figure 1(b)와 (c)는 마지막 은닉층의 한 sigmoid에 들어가는 입력의 15, 50, 85 백분위수를 그린 것이다. BN이 없으면 평균과 폭이 학습 중에 크게 바뀌고, BN이 있으면 변화가 작다. 논문은 이를 internal covariate shift가 줄어든 근거로 제시한다.

### ImageNet 학습 설정

기준 모델은 GoogLeNet을 고친 Inception이다. $$5\times5$$ 합성곱을 $$3\times3$$ 두 개로 바꾸고 $$28\times28$$ 해상도의 모듈을 2개에서 3개로 늘려, GoogLeNet보다 파라미터가 25%, 연산량이 약 30% 많다. 파라미터는 13.6M이고, optimizer는 momentum SGD, 배치는 32이다. 학습에는 Dean et al.(2012)과 비슷한 대규모 분산 구조를 썼다.

BN-Baseline은 모든 비선형 함수 앞에 BN만 추가한 모델이다. BN-x5와 BN-x30은 다음 일곱 가지를 함께 바꾼다.

| 항목 | 변경 |
|---|---|
| Learning rate | 초깃값을 5배(BN-x5) 또는 30배(BN-x30)로 높임 |
| Learning rate 감소 | 감소 속도를 6배로 높임 |
| Dropout | 제거 |
| L2 regularization | 세기를 5분의 1로 줄임 |
| Local response normalization | 제거 |
| Shuffle | Shard 안에서도 섞음. 검증 정확도 약 1% 증가 |
| Photometric distortion | 왜곡을 줄임 |

Dropout을 제거한 이유로는 BN의 정규화 효과를, 왜곡을 줄인 이유로는 학습이 빨라 같은 이미지를 보는 횟수가 적다는 점을 든다. L2를 줄인 것은 검증 정확도가 높아졌기 때문이다.

### 학습 속도와 최고 정확도 (Figure 3)

기준은 Inception의 최고 정확도인 72.2%이다. 정확도는 이미지마다 crop 하나로 측정한 검증 데이터의 top-1이다. 배율은 Inception의 step을 각 모델의 step으로 나눈 값이고, epoch은 한 step을 이미지 32장으로 계산한 값이다.

| 모델 | Learning rate | Step (M) | 배율 | Epoch | 최고 정확도 (%) |
|---|---|---|---|---|---|
| Inception | 0.0015 | 31.0 | 1.0 | 774 | 72.2 |
| BN-Baseline | 0.0015 | 13.3 | 2.3 | 332 | 72.7 |
| BN-x5 | 0.0075 | 2.1 | 14.8 | 52 | 73.0 |
| BN-x30 | 0.045 | 2.7 | 11.5 | 67 | 74.8 |
| BN-x5-Sigmoid | 0.0075 | 이르지 못함 | 해당 없음 | 해당 없음 | 69.8 |

논문이 강조하는 14배는 BN-x5의 값이다. BN만 추가한 BN-Baseline은 2.3배이므로, 나머지는 learning rate를 포함한 일곱 가지 변경과 함께 얻은 결과이다. 같은 learning rate 0.0075를 BN 없는 Inception에 적용하면 파라미터가 발산했다. BN-x30은 72.2%까지는 BN-x5보다 늦지만 6M step에서 74.8%에 이른다.

BN-x5-Sigmoid는 ReLU를 모두 sigmoid로 바꾼 모델이다. BN이 없는 sigmoid Inception은 정확도가 0.1%에서 벗어나지 못했고, BN을 넣으면 69.8%까지 학습된다. 포화하는 비선형 함수로도 깊은 네트워크를 학습할 수 있다는 근거이다. 본문에는 이 모델의 sigmoid가 $$g(t)=1/(1+e^{-x})$$로 인쇄되어 변수가 서로 다른데, 오타로 추정한다.

### 기준 정확도에 따른 배율 (Figure 2)

72.2%는 Inception의 곡선이 거의 평평해진 구간의 값이어서, 기준을 조금만 바꾸어도 step이 크게 달라진다. Figure 2의 곡선에서 각 정확도에 처음 이르는 step을 읽어 배율을 다시 계산했다. 첫 행은 Inception의 step이고 나머지는 배율이다.

| 기준 정확도 (%) | 60 | 65 | 68 | 70 | 71 | 72 |
|---|---|---|---|---|---|---|
| Inception의 step (M) | 2.8 | 5.1 | 9.2 | 13.9 | 16.9 | 24.1 |
| BN-Baseline | 4.0 | 3.5 | 3.0 | 2.3 | 1.9 | 1.8 |
| BN-x5 | 9.1 | 10.5 | 12.9 | 12.9 | 12.1 | 12.1 |
| BN-x30 | 7.1 | 6.4 | 6.9 | 7.3 | 7.7 | 9.1 |

BN-x5는 60% 이상의 모든 기준에서 9배가 넘는다. BN-Baseline의 배율은 60%에서 4.0이지만 72%에서는 1.8로, 학습 후반으로 갈수록 Inception과의 차이가 줄어든다. BN 자체는 초기 학습을 빠르게 하고, 후반까지 이어지는 차이는 설정 변경과 함께 나온다고 해석할 수 있다.

### 앙상블 (Figure 4)

마지막 실험은 BN-x30을 조금씩 바꾼 모델 6개의 앙상블이다. 합성곱 가중치의 초깃값을 키우거나, 비율이 5% 또는 10%인 dropout을 넣거나, 마지막 은닉층에 활성값별 BN을 적용한 모델을 섞었다. 논문의 표에서 비어 있는 칸은 "표기 없음"으로 적었다.

| 모델 | 해상도 | Crop | 모델 수 | Top-1 오류 (%) | Top-5 오류 (%) |
|---|---|---|---|---|---|
| GoogLeNet 앙상블 | 224 | 144 | 7 | 표기 없음 | 6.67 |
| Deep Image 저해상도 | 256 | 표기 없음 | 1 | 표기 없음 | 7.96 |
| Deep Image 고해상도 | 512 | 표기 없음 | 1 | 24.88 | 7.42 |
| Deep Image 앙상블 | 여러 해상도 | 표기 없음 | 표기 없음 | 표기 없음 | 5.98 |
| BN-Inception | 224 | 1 | 1 | 25.2 | 7.82 |
| BN-Inception | 224 | 144 | 1 | 21.99 | 5.82 |
| BN-Inception 앙상블 | 224 | 144 | 6 | 20.1 | 4.9 |

모델 하나의 top-5 오류는 crop을 144개로 늘리면 2.0%p, 모델을 6개로 늘리면 다시 0.9%p 낮아진다. 테스트 데이터의 오류는 4.82%로 He et al.(2015)의 4.94%보다 0.12%p 낮다. 테스트 이미지 10만 장에서 120장에 해당하는 차이이다.

## MNIST 재현 실험

논문의 MNIST 네트워크를 같은 구조로 학습해 learning rate, 분포의 이동, 배치 크기의 영향을 확인했다. 입력은 픽셀값이 최댓값의 절반을 넘으면 1로 두는 이진 이미지이고, optimizer는 momentum이 없는 SGD이다. 가중치의 초깃값은 따로 적지 않으면 표준편차 0.1인 정규분포이다. 테스트에는 새 배치의 비중이 0.01인 moving average를 사용했다.

### Learning rate

Learning rate를 0.01부터 10까지 바꾸어 50,000 step씩 학습했다. 값은 seed 두 개의 평균 정확도(%)이고, 열 이름의 4K는 4,000 step을 뜻한다.

| Learning rate | BN 없음, 4K | BN 없음, 10K | BN 없음, 50K | BN, 4K | BN, 10K | BN, 50K |
|---|---|---|---|---|---|---|
| 0.01 | 29.3 | 51.0 | 91.0 | 88.7 | 91.2 | 95.5 |
| 0.03 | 58.7 | 87.4 | 95.8 | 91.3 | 93.4 | 96.7 |
| 0.1 | 89.2 | 94.4 | 96.9 | 93.6 | 95.6 | 97.3 |
| 0.3 | 94.5 | 96.4 | 97.0 | 95.1 | 97.0 | 97.7 |
| 1 | 95.8 | 97.1 | 97.4 | 96.2 | 97.1 | 97.7 |
| 3 | 96.4 | 97.0 | 97.5 | 96.4 | 97.3 | 97.7 |
| 10 | 49.0 | 55.3 | 52.3 | 96.0 | 96.6 | 97.3 |

BN이 없을 때 가장 좋은 learning rate는 3이고 50,000 step의 정확도는 97.5%이다. BN을 쓰면 0.3부터 3까지 모두 97.7%로, 차이는 0.2%p에 그친다. Learning rate가 3이면 4,000 step의 정확도도 두 쪽 모두 96.4%이다. 이 네트워크에서 BN의 효과는 사용할 수 있는 learning rate의 범위에 있다. 0.01에서는 4,000 step의 정확도가 BN이 없으면 29.3%, 있으면 88.7%이다. 10에서는 BN이 없는 쪽의 두 seed가 8.9%와 95.8%로 갈려 학습이 불안정하다.

### 초깃값의 크기

다음은 learning rate를 0.3으로 고정하고 초깃값의 표준편차만 바꾼 결과이다. 마지막 행은 논문의 Figure 1(a)에서 읽은 값이다.

| 표준편차 | BN 없음, 4K | BN 없음, 10K | BN, 4K | BN, 10K |
|---|---|---|---|---|
| 0.01 | 37.3 | 85.3 | 95.1 | 97.0 |
| 0.03 | 47.5 | 94.0 | 95.4 | 96.7 |
| 0.1 | 94.5 | 96.4 | 95.1 | 97.0 |
| 0.3 | 94.2 | 95.8 | 93.6 | 95.8 |
| 1 | 87.6 | 90.6 | 90.2 | 93.2 |
| 논문 | 73.4 | 92.6 | 95.3 | 96.6 |

BN이 없으면 초깃값이 작을수록 학습의 시작이 늦어진다. 층을 지날 때마다 이미지 사이의 차이가 작아지기 때문이다. 학습 전 세 번째 은닉층 입력의 표준편차는 초깃값이 0.1이면 0.039, 0.03이면 0.0013이다. 논문의 BN 없는 곡선은 4,000 step에서 표준편차 0.03과 0.1 사이, 10,000 step에서 0.01과 0.03 사이에 해당한다. BN 곡선은 0.01~0.1의 결과와 비슷하다. Figure 1(a)의 큰 초기 차이에는 작은 초깃값의 영향이 포함되어 있다고 추정한다. 표준편차 0.1에서는 4,000 step의 차이가 0.7%p뿐이다.

BN이 있어도 초깃값을 아무렇게나 정할 수 있는 것은 아니다. 표준편차 1에서는 10,000 step의 정확도가 93.2%로 낮다. 앞에서 유도한 관계에 따르면 표준편차를 0.1에서 1로 올리는 것은 가중치의 learning rate를 100분의 1로 낮추는 것과 같다.

### 분포를 일부러 바꾼 학습

Santurkar et al.(2018)은 BN의 출력에 매 step 바뀌는 평균과 분산의 잡음을 넣어도 VGG가 BN 모델과 비슷하게 빨리 학습된다고 보고했다. MNIST 네트워크에서는 BN의 출력에 unit마다 -1~1의 이동과 0.5~1.5의 배율을 적용하고 이 값을 매 step 새로 정했다. 이동 거리는 고정된 테스트 이미지 500장에서 한 step 사이에 sigmoid 입력의 평균이 바뀐 양을 표준편차로 나눈 값이다. 값은 learning rate 0.3에서 seed 세 개를 평균했다.

| 조건 | 이동, 1층 | 이동, 2층 | 이동, 3층 | 500 step (%) | 1,000 step (%) | 10,000 step (%) |
|---|---|---|---|---|---|---|
| BN 없음 | 0.023 | 0.065 | 0.103 | 61.7 | 85.5 | 96.5 |
| BN | 0.0003 | 0.0003 | 0.0009 | 89.6 | 90.4 | 97.0 |
| BN, 분포 변경 | 0.715 | 0.729 | 0.526 | 89.2 | 90.7 | 96.5 |

분포를 바꾼 네트워크의 이동 거리는 BN이 없는 네트워크의 5~32배이다. 그런데도 500 step의 정확도는 BN과 0.4%p 차이이고 BN이 없는 쪽보다 27.4%p 높다. 입력 분포의 안정이 빠른 학습의 원인이라는 설명과 맞지 않는 결과이다. Santurkar et al.은 BN이 loss와 gradient의 변화를 완만하게 만들어 큰 step을 쓸 수 있게 한다고 설명한다.

### 통계를 상수로 취급한 학습

논문은 정규화 계수를 gradient 계산 밖에서 구하면 모델이 발산했다고 적었다. 평균과 분산을 상수로 취급해 미분하지 않는 방식으로 10,000 step을 학습했다. 이 비교에서는 정규화 전에도 bias를 두었다. 값은 learning rate 0.3에서 seed 세 개를 평균했다.

| 통계의 처리 | Moving average (%) | 다시 계산한 통계 (%) | Bias norm, 1층 | Bias norm, 2층 | Bias norm, 3층 |
|---|---|---|---|---|---|
| 함께 미분 | 97.0 | 97.0 | 0 | 0 | 0 |
| 상수로 취급 | 77.6 | 95.3 | 5.3 | 4.5 | 3.0 |

이 네트워크는 발산하지 않았지만 정규화 전 bias의 norm이 3.0~5.3까지 커졌다. 앞의 식에서 확인한 대로 출력에 영향을 주지 않는 값이 계속 이동한 것이다. 통계를 함께 미분하면 norm은 0에 머문다. Moving average로 측정한 정확도는 77.6%로 크게 낮은데, 학습 배치 100개로 통계를 다시 계산하면 95.3%로 회복된다. 두 번째 은닉층에서 moving average의 평균은 다시 계산한 값과 표준편차의 0.20~0.37배만큼 다르다. 통계가 이동을 따라가지 못한 것이다.

통계를 함께 미분하더라도 $$\gamma$$와 $$\beta$$를 빼면 정확도는 94.7%로 2.3%p 낮아진다.

### 배치 크기

배치 크기만 2부터 32까지 바꾸어 learning rate 0.1로 10,000 step 학습했다. 값은 seed 두 개의 평균 정확도(%)이다.

| 배치 크기 | BN 없음, 2K | BN 없음, 10K | BN, 2K | BN, 10K |
|---|---|---|---|---|
| 2 | 30.9 | 88.5 | 35.5 | 45.3 |
| 4 | 66.4 | 91.9 | 85.6 | 88.6 |
| 8 | 72.5 | 92.7 | 88.1 | 92.0 |
| 16 | 77.1 | 93.4 | 90.2 | 94.2 |
| 32 | 80.6 | 94.0 | 91.0 | 95.3 |

2,000 step에서는 모든 배치 크기에서 BN이 더 정확하지만, 10,000 step에서는 배치가 16 이상일 때만 더 정확하다. 배치 2에서는 45.3%에 그쳤고 첫 층의 가중치 norm이 초깃값의 384배와 168배로 늘었다. 앞에서 계산한 대로 두 값이 거의 같은 경우에만 큰 gradient가 나오는 것이 원인으로 추정된다. Wu와 He(2018)의 Group Normalization 논문에서도 ResNet-50의 ImageNet top-1 오류는 GPU마다 배치 32일 때 23.6%이고 배치 2에서는 34.7%이다.

## ResNet-50의 배치 통계

합성곱 층에서 BN의 통계가 얼마나 정확한지 공개 가중치로 측정했다. 모델은 torchvision의 ResNet-50 V1이고, 이미지는 20개 클래스에서 50장씩 추출한 ImageNet 검증 이미지 1,000장이다. 분류는 1,000개 클래스 전체에서 하며 moving average를 사용한 정확도는 78.7%이다.

### 이미지 한 장의 유효 표본 수

채널의 분산을 $$\sigma^2$$, 이미지 한 장에서 구한 공간 평균을 $$a$$로 쓴다. 한 이미지의 위치 $$pq$$개가 독립이면 $$\mathrm{Var}[a]=\sigma^2/(pq)$$이다. 실제 값은 이보다 크므로 독립 표본 몇 개에 해당하는지를 다음과 같이 정의한다.

$$
N_{\text{eff}}=\frac{\sigma^2}{\mathrm{Var}[a]},\qquad
\mathrm E_{\mathcal B}[\sigma^2_{\mathcal B}]=\sigma^2\left(1-\frac{1}{m\,N_{\text{eff}}}\right)
$$

둘째 식은 앞의 유도에서 배치 평균의 분산을 $$\sigma^2/(mN_{\text{eff}})$$로 바꾼 것이다. BN마다 채널의 중앙값을 구하고, 이를 stage별로 모은 중앙값과 범위는 다음과 같다. 분산의 비율은 배치 2에서 구한 $$\mathrm E_{\mathcal B}[\sigma^2_{\mathcal B}]/\sigma^2$$이다.

| 위치 | 공간 위치의 수 | 유효 표본 수 | 유효 표본의 범위 | 분산의 비율 (측정) | 분산의 비율 (식) |
|---|---|---|---|---|---|
| Conv1 | 12,544 | 66.1 | BN 1개 | 0.992 | 0.992 |
| Layer1 | 3,136 | 10.6 | 4.5~175.7 | 0.953 | 0.953 |
| Layer2 | 784~3,136 | 22.8 | 3.1~69.1 | 0.978 | 0.978 |
| Layer3 | 196~784 | 11.8 | 6.3~25.8 | 0.958 | 0.958 |
| Layer4 | 49~196 | 6.3 | 3.2~13.8 | 0.919 | 0.919 |

첫 합성곱의 위치는 12,544개지만 통계로는 독립 표본 66개와 비슷하다. 마지막 stage에서는 대부분의 BN이 위치 49개를 쓰는데 독립 표본으로는 약 6개이다. 측정한 분산의 비율은 식과 소수점 아래 셋째 자리까지 같다.

논문처럼 $$m'=m\cdot pq$$를 그대로 써서 분산을 보정하면 부족하다. Layer4에서 배치가 2이면 $$m'/(m'-1)$$은 1.010이지만 필요한 계수는 1.088이다. 배치 32에서는 두 값의 차이가 0.4%여서 문제가 되지 않는다.

### 추론에서 배치 통계를 쓸 때

`model.train()` 상태로 추론하면 BN은 배치의 통계를 사용한다. 이미지의 순서를 섞어 배치를 만들고 정확도를 측정했다. 배치가 16과 32일 때는 나누어떨어지는 992장을 사용했다.

| 통계 | Moving average | 배치 32 | 배치 16 | 배치 8 | 배치 4 | 배치 2 | 같은 클래스 50장 |
|---|---|---|---|---|---|---|---|
| 정확도 (%) | 78.7 | 68.2 | 67.7 | 64.3 | 59.3 | 40.6 | 2.5 |

배치 32에서도 정확도가 10%p 넘게 낮다. 학습 때와 달리 배치의 클래스가 20개뿐이어서 통계가 달라진 영향으로 추정한다. 같은 클래스의 이미지 50장으로 배치를 만들면 정확도는 2.5%이다. 배치의 평균을 빼는 과정에서 클래스에 공통인 정보가 함께 제거된 결과로 추정한다.

### 손상된 이미지에서 통계 재계산

논문은 결론에서 모집단 통계만 다시 계산하면 새로운 데이터 분포에 적응할 수 있을지를 앞으로의 연구로 남겼다. 이미지 250장으로 Algorithm 2에 따라 통계를 다시 계산하고, 나머지 가운데 500장에서 정확도를 측정했다. 잡음은 표준편차 0.15, blur는 표준편차 2.5 픽셀의 Gaussian이고, 밝기와 대비는 4분의 1로 줄였다. 절반씩은 학습 통계와 재계산한 통계를 평균한 것이다.

| 손상 | 학습 통계 (%) | 재계산 (%) | 절반씩 (%) |
|---|---|---|---|
| 없음 | 78.2 | 70.2 | 75.0 |
| 잡음 | 47.8 | 47.0 | 56.4 |
| Blur | 56.2 | 48.8 | 57.2 |
| 밝기 | 67.8 | 70.8 | 65.2 |
| 대비 | 64.0 | 66.2 | 64.6 |

재계산과 학습 통계의 차이에 대한 표준오차는 1.5~2.2%p이다. 손상이 없는 이미지에서 재계산이 8.0%p를 낮춘 것은 20개 클래스의 250장으로 구한 통계가 ImageNet 전체의 통계와 다르기 때문이다. 재계산이 더 정확한 것은 밝기와 대비뿐이고, 그 차이도 표준오차의 2배를 넘지 않는다. 두 통계를 평균하면 잡음에서는 8.6%p 높아지지만 밝기에서는 2.6%p 낮아진다. Schneider et al.(2020)은 손상된 이미지로 구한 통계가 여러 모델의 정확도를 높인다고 보고했다. 통계를 구한 데이터의 클래스 구성이 학습 데이터와 크게 다르면 그 효과가 줄어들 수 있다.

## 한계와 의문점

- Internal covariate shift와 학습 속도의 관계: 논문이 분포의 변화를 직접 관찰한 것은 MNIST 네트워크의 한 sigmoid뿐이고, ImageNet에서는 측정하지 않았다. 분포를 일부러 바꾸어도 학습 속도가 유지된 재현 결과와 후속 연구는 이 설명과 맞지 않는다.
- 한꺼번에 바꾼 설정: BN-x5와 BN-x30은 일곱 가지 설정을 함께 바꾸었다. Shuffle의 약 1%를 빼면 각 변경의 효과는 보고되지 않았다.
- MNIST 실험의 설정: Learning rate와 초깃값의 크기가 적혀 있지 않다. 재현에서는 learning rate를 조정하면 BN이 없는 네트워크도 비슷한 정확도를 얻었다. 은닉층이 3개인 작은 네트워크의 결과이므로 깊은 합성곱 네트워크에 그대로 적용할 수는 없다.
- 배치 크기: 모든 ImageNet 실험이 배치 32이다. 배치가 작을 때의 성능 저하는 논문에 언급이 없고, 배치 크기가 1보다 크면 된다는 설명은 완전연결층의 배치 2에서 성립하지 않는다.
- 비교의 단위: 속도는 step 수로만 비교했고 한 step의 시간은 없다. 반복 실행의 편차도 적혀 있지 않다.
- Jacobian의 추측: 특잇값이 1에 가까워진다는 주장은 측정으로 확인되지 않았다. BN이 보장하는 것은 특잇값 제곱의 평균이다.

## 실무 적용 시 고려사항

BN은 학습과 추론의 계산이 다르므로, 구현 오류가 학습 중에는 드러나지 않고 배포한 뒤에 나타날 수 있다.

### 확인할 항목

- 추론 모드: `model.eval()`을 빠뜨리면 정확도가 배치의 구성에 따라 달라진다. 이 상태에서는 forward만 해도 moving average가 바뀐다.
- 작은 배치: 검출이나 분할처럼 GPU마다 이미지가 몇 장뿐이면 BN의 통계를 고정하거나, 여러 GPU의 통계를 합치는 SyncBN 또는 Group Normalization을 사용한다.
- 미세 조정: 클래스 수가 적은 데이터로 BN의 통계를 다시 구하면 학습 데이터의 통계보다 정확도가 낮아질 수 있다. 통계를 고정한 결과와 함께 비교해야 한다.
- 가중치 평균: 여러 시점의 가중치를 평균한 모델은 통계를 다시 계산해야 한다. PyTorch의 `torch.optim.swa_utils.update_bn`이 이 계산을 한다.
- Weight decay: BN 앞의 가중치에서 weight decay는 모델의 표현력을 줄이지 않고 effective learning rate를 조절한다. Learning rate를 바꾸면 두 값의 곱도 함께 확인한다.
- Bias: BN 바로 앞의 합성곱에는 `bias=False`를 쓴다.

### 합성곱과 BN 합치기

추론에서는 BN이 선형 변환이므로 앞의 합성곱에 흡수할 수 있다. Algorithm 2의 마지막 식을 합성곱의 가중치와 bias에 적용한 코드이다.

```python
import torch
import torch.nn as nn

def fuse(conv, bn):
    s = bn.weight / torch.sqrt(bn.running_var + bn.eps)
    out = nn.Conv2d(
        conv.in_channels, conv.out_channels, conv.kernel_size,
        conv.stride, conv.padding, conv.dilation, conv.groups)
    bias = 0 if conv.bias is None else conv.bias
    with torch.no_grad():
        out.weight.copy_(conv.weight * s.view(-1, 1, 1, 1))
        out.bias.copy_(bn.bias + (bias - bn.running_mean) * s)
    return out

torch.manual_seed(0)
conv = nn.Conv2d(8, 16, 3, padding=1, bias=False)
bn = nn.BatchNorm2d(16)
for _ in range(50):
    bn(conv(torch.randn(4, 8, 32, 32)))  # moving average 갱신
x = torch.randn(4, 8, 32, 32)
y = fuse(conv, bn)(x)
print((bn.eval()(conv(x)) - y).abs().max().item())   # 약 2e-06
print((bn.train()(conv(x)) - y).abs().max().item())  # 약 0.12
```

`eval` 상태의 출력은 부동소수점 오차 안에서 같고, `train` 상태의 BN과는 다르다. ResNet-50의 53쌍과 MobileNetV2의 52쌍을 모두 합쳐도 logit의 차이는 $$3\times10^{-5}$$ 이하였다. 같은 원리로 여러 분기의 합성곱과 BN을 추론 전에 하나로 합치는 구조가 [RepViT](https://minukj1224.github.io/%EB%85%BC%EB%AC%B8%EB%A6%AC%EB%B7%B0/2024/03/29/RepViT/)와 [RepLKNet](https://minukj1224.github.io/%EB%85%BC%EB%AC%B8%EB%A6%AC%EB%B7%B0/2024/10/12/RepLKNet/)이다.

### 합친 뒤의 가중치 양자화

합치기 전후로 출력은 같지만 가중치의 범위는 달라진다. 채널마다 $$\gamma/\sqrt{\mathrm{Var}[x]+\epsilon}$$이 곱해지기 때문이다. MobileNetV2의 depthwise 합성곱에서는 가장 큰 채널의 범위가 중앙값의 2.6배에서 5.3배로 커진다. 가중치만 8비트로 양자화하고 정확도를 측정했다.

| 가중치의 양자화 | 정확도 (%) | 차이 (%p) | 표준오차 (%p) |
|---|---|---|---|
| 양자화하지 않음 | 76.4 | 기준 | 기준 |
| 텐서 단위, 합치기 전 | 76.0 | -0.4 | 0.6 |
| 텐서 단위, 합친 뒤 | 72.9 | -3.5 | 0.8 |
| 채널 단위, 순서 무관 | 75.7 | -0.7 | 0.4 |

텐서 전체에 step 하나를 쓰는 방식은 합친 뒤에 3.5%p 낮아지고, 차이의 표준오차는 0.8%p이다. 채널마다 step을 따로 정하면 곱해진 배율이 step에 그대로 흡수되어 합치는 순서와 관계없이 결과가 같다. Conv와 BN을 합친 모델을 텐서 단위로 양자화하면 정확도가 더 크게 떨어질 수 있으므로, 가중치의 채널별 양자화를 지원하는지 먼저 확인하는 것이 좋다.

## 결론

Batch Normalization은 정규화를 네트워크의 계산에 포함해, 통계와 가중치가 서로를 상쇄하는 갱신을 없앴다. 식을 정리하면 역전파는 두 방향의 성분을 제거하는 투영이고, 가중치의 크기는 출력이 아니라 effective learning rate를 정한다. 사용할 수 있는 learning rate와 초깃값의 범위가 넓어진다는 논문의 관찰은 작은 MNIST 네트워크에서도 재현되었다.

효과의 원인을 internal covariate shift의 감소로 설명한 부분은 재현 실험과 맞지 않았다. 적용할 때는 배치의 통계가 얼마나 정확한지가 중요하다. 합성곱 층에서는 위치의 수보다 독립 표본의 수가 적으므로, 배치가 작거나 학습과 추론의 데이터 구성이 다르면 통계를 따로 점검해야 한다.
