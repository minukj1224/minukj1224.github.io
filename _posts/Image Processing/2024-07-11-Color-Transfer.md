---
layout: post
title: "[영상처리] 색 전이와 Optimal Transport"
date: 2024-07-11 22:53:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Color and Tone
  - Color Transfer
  - Optimal Transport
  - FID
excerpt: "한 사진의 색 분포를 다른 사진으로 옮기는 변환을 optimal transport로 유도했다. 평균과 공분산만 맞추는 변환은 무수히 많고, 그중 색을 가장 적게 옮기는 것이 하나로 정해진다. 이때의 이동 거리는 생성 모델을 평가하는 FID의 식과 같다."
math: true
---

## 소개

사진 한 장의 색 분위기를 다른 사진에 입히려면 두 사진의 색 분포를 맞춰야 한다. 카메라를 바꾼 뒤에 찍은 영상을 이전 영상에 맞추는 일도 같은 문제이다. 같은 장면을 찍은 것이 아니므로 어느 화소가 어느 화소에 대응하는지는 알 수 없고, 분포만 비교할 수 있다.

{% include plot.html src="color-transfer/hook" w=736 h=215 mw=350 mh=400 alt="눈밭 사진과 고양이 사진, 고양이 사진의 색을 눈밭에 입힌 두 결과. 채널마다 따로 맞추면 눈밭에 노란색과 푸른색 얼룩이 생기고, optimal transport는 한 가지 색조로 바뀐다" text="고양이 사진의 색을 눈밭에 입혔다. 두 결과는 채널별 평균과 표준편차가 서로 같다." %}

채널마다 평균과 표준편차를 맞추면 눈밭에 노란색과 푸른색 얼룩이 생긴다. 채널 사이의 관계까지 맞춘 결과에는 얼룩이 없다. 정리한 내용은 다음과 같다.

1. 채널마다 따로 맞추면 채널 사이의 상관은 원본의 것이 남아서 참조에 없는 색이 생긴다.
2. 평균과 공분산을 맞추는 1차 변환은 무수히 많다. 명암을 뒤집은 영상도 통계가 똑같다. 색을 가장 적게 옮긴다는 조건을 더하면 하나로 정해진다.
3. 이때 옮긴 거리의 제곱은 FID의 식과 같다. 같은 분포에서 뽑은 두 묶음도 표본이 적으면 이 값이 0이 아니다.
4. 분포 전체를 맞추면 통계는 더 가까워지지만 평평한 곳의 잡음이 크게 늘어난다.

## 1차원에서는 순서를 지킨다

값이 $$x_1\lt x_2$$인 두 화소를 $$y_1\lt y_2$$인 두 값으로 옮긴다. 순서대로 옮길 때와 엇갈려 옮길 때의 비용을 비교한다.

$$\begin{aligned}&(x_1-y_2)^2+(x_2-y_1)^2\\&\quad-(x_1-y_1)^2-(x_2-y_2)^2\\&=2(x_2-x_1)(y_2-y_1)\gt0\end{aligned}$$

엇갈린 쌍은 바로잡을 때마다 비용이 줄어든다. 그래서 가장 적게 옮기는 방법은 순위가 같은 값끼리 잇는 것이다. 누적 분포 함수로 쓰면 $$T=F_b^{-1}\circ F_a$$이고, [히스토그램 맞추기](/영상처리/2024/05/28/Histogram-Equalization/)의 식과 같다. 이동한 거리의 제곱을 평균한 값을 $$W_2^2$$라고 한다.

$$W_2^2=\int_0^1\bigl(F_a^{-1}(t)-F_b^{-1}(t)\bigr)^2dt$$

두 분포가 정규 분포이면 $$F^{-1}(t)=\mu+\sigma z$$이고 $$z$$는 표준 정규 분포를 따른다. 넣고 적분하면 $$z$$의 평균이 0, 분산이 1이므로 다음과 같다.

$$\begin{aligned}T(x)&=\mu_b+\frac{\sigma_b}{\sigma_a}(x-\mu_a)\\[4pt]W_2^2&=(\mu_a-\mu_b)^2+(\sigma_a-\sigma_b)^2\end{aligned}$$

평균과 표준편차를 맞추는 익숙한 식이 1차원 정규 분포의 optimal transport이다.

## 채널마다 따로 맞추면

Reinhard 등은 2001년에 이 1차원 식을 채널마다 적용했다. RGB 대신 채널 사이의 상관이 작은 $$l\alpha\beta$$ 색 공간을 썼는데, RGB에서는 문제가 생기기 때문이다. 1차원 변환은 채널 사이의 상관 계수 $$\rho$$를 바꾸지 못한다. R과 B의 차이가 퍼진 정도는 다음과 같다.

$$\mathrm{Var}[R-B]=\sigma_R^2+\sigma_B^2-2\rho\,\sigma_R\sigma_B$$

$$\sigma_R$$과 $$\sigma_B$$를 참조에 맞춰도 $$\rho$$는 원본의 0.904로 남는다. 참조인 고양이 사진은 0.986이다. 그래서 R과 B의 차이의 표준편차가 참조의 0.064보다 큰 0.114가 되었다. 회색에서 벗어난 색이 참조보다 1.8배 넓게 퍼진 것이고, 이것이 눈밭의 얼룩이다.

{% include plot.html src="color-transfer/scat" w=736 h=340 mw=350 mh=660 alt="R과 B를 두 축으로 하는 산점도. 참조의 점은 한 직선 가까이에 모여 있는데, 채널마다 맞춘 결과의 점은 직선에서 넓게 벗어나고 optimal transport의 점은 직선을 따라 놓인다" text="참조와 결과에서 화소를 700개씩 뽑았다." %}

## 공분산까지 맞추는 변환

색을 3차원 벡터로 보고 $$T(x)=\mu_b+A(x-\mu_a)$$로 옮긴다. 결과의 공분산이 참조와 같으려면 다음을 만족해야 한다.

$$A\,\Sigma_a A^\top=\Sigma_b$$

이 식의 해는 하나가 아니다. $$Q$$가 $$QQ^\top=I$$인 행렬이면 어떤 것이든 된다.

$$A=\Sigma_b^{1/2}\,Q\,\Sigma_a^{-1/2}$$

{% include plot.html src="color-transfer/same" w=736 h=285 mw=350 mh=400 alt="평균과 공분산이 같은 세 결과. Optimal transport는 원본의 명암이 유지되고, 부호를 바꾼 해는 나무가 하얗고 눈밭이 검으며, 임의의 회전은 띠 모양의 무늬와 잡음이 생긴다" text="세 영상은 채널의 평균과 공분산이 모두 같다." %}

부호를 바꾼 행렬도 해이므로 명암이 뒤집힌 영상이 같은 통계를 가진다. 통계를 맞추는 것만으로는 부족하고 조건이 더 필요하다. 화소를 옮긴 거리의 제곱을 가장 작게 만드는 $$Q$$를 고른다.

$$\begin{aligned}\mathbb E\Vert T(x)-x\Vert^2&=\Vert\mu_a-\mu_b\Vert^2+\mathrm{tr}\,\Sigma_a\\&\quad+\mathrm{tr}\,\Sigma_b-2\,\mathrm{tr}(A\Sigma_a)\end{aligned}$$

$$Q$$와 관계있는 것은 마지막 항뿐이다. $$\Sigma_a^{1/2}\Sigma_b^{1/2}=USV^\top$$로 특이값 분해하면 다음과 같다.

$$\begin{aligned}\mathrm{tr}(A\Sigma_a)&=\mathrm{tr}\bigl(Q\,\Sigma_a^{1/2}\Sigma_b^{1/2}\bigr)\\[4pt]&=\mathrm{tr}\bigl(V^\top QU\,S\bigr)\le\mathrm{tr}\,S\end{aligned}$$

$$V^\top QU$$는 직교 행렬이라 대각 성분이 1을 넘지 못한다. 등호는 $$Q=VU^\top$$일 때 성립한다. 이 $$Q$$를 $$A$$에 넣고 $$\Sigma_b^{1/2}=\Sigma_a^{-1/2}USV^\top$$를 쓰면 $$V$$가 지워지고, $$USU^\top$$는 $$\Sigma_a^{1/2}\Sigma_b\Sigma_a^{1/2}$$의 제곱근이다.

$$A=\Sigma_a^{-1/2}\bigl(\Sigma_a^{1/2}\Sigma_b\Sigma_a^{1/2}\bigr)^{1/2}\Sigma_a^{-1/2}$$

이 행렬은 대칭이고 고윳값이 모두 양수이다. 어느 방향으로도 순서를 뒤집지 않으므로, 순위를 지키는 1차원 변환을 여러 차원으로 넓힌 것이라고 볼 수 있다. Pitié와 Kokaram이 이 식을 색 전이에 썼다.

| 변환 | 이동² | 눈밭의 잡음 |
|:--|--:|--:|
| Optimal transport | 0.615 | 1.96 |
| 부호를 바꾼 해 | 0.803 | 1.96 |
| 임의의 회전 | 0.791 | 8.96 |

이동은 0부터 1까지의 RGB로, 잡음은 평평한 눈밭의 고주파 성분을 255단계의 표준편차로 쟀다. 원본의 잡음은 0.68이다. 참조의 표준편차가 원본의 3.5배이므로 optimal transport에서도 잡음은 늘어난다.

## 분포 전체를 맞추면

색 분포는 정규 분포가 아니어서 평균과 공분산이 같아도 모양은 다르다. 1차원에서는 정렬만으로 분포를 정확히 맞출 수 있으므로, 색 공간을 무작위로 돌려 가며 세 축을 하나씩 맞추는 일을 되풀이하면 전체 분포에 가까워진다. Pitié, Kokaram, Dahyot의 방법이고 지금은 sliced optimal transport라고 부른다.

두 사진에서 화소를 2,000개씩 뽑으면 정확한 답도 배정 문제로 구할 수 있다. 옮긴 거리의 제곱은 정확한 답이 0.6350, 60번 반복한 결과가 0.6353이었다. 평균과 공분산만 쓰는 앞의 식은 0.6149이다. 이 값은 통계가 같은 모든 분포 쌍에서 가능한 가장 작은 거리라서 정확한 답보다 클 수 없다.

{% include plot.html src="color-transfer/grain" w=736 h=285 mw=350 mh=400 alt="평평한 눈밭을 확대한 세 결과. 평균과 공분산만 맞추면 매끄럽고, 분포 전체를 맞추면 거친 점과 얼룩이 생기고, 이동량을 다듬으면 다시 매끄러워진다" text="평평한 눈밭의 잡음은 1.96, 15.9, 0.88이었다." %}

숫자는 좋아졌지만 눈밭이 거칠어졌다. 1차원 변환의 기울기를 구하면 이유를 알 수 있다.

$$T'(x)=\frac{p_a(x)}{p_b(T(x))}$$

$$p_a$$와 $$p_b$$는 두 분포의 밀도이다. 원본의 눈밭은 좁은 밝기 구간에 화소가 몰려 있어 $$p_a$$가 크다. 이 구간을 참조의 넓은 구간으로 늘리므로 기울기가 크고, 원본에서 1단계이던 JPEG의 오차가 20단계 넘게 벌어진다. 잡음의 표준편차가 0.68에서 15.9로 23배가 되었다.

색 대신 이동량 $$T(x)-x$$를 다듬으면 줄일 수 있다. 원본을 guide로 하는 [guided filter](/영상처리/2023/10/22/Edge-Preserving-Filters/)를 이동량에만 적용하고 원본에 더한다. 이웃한 화소가 비슷한 양만큼 움직이게 되어 잡음이 0.88로 줄었고, 원본의 세부는 남는다.

## FID와 같은 식

앞에서 구한 $$Q$$를 거리에 넣으면 정규 분포 사이의 $$W_2^2$$가 된다.

$$\begin{aligned}W_2^2&=\Vert\mu_a-\mu_b\Vert^2\\&\quad+\mathrm{tr}\bigl(\Sigma_a+\Sigma_b-2(\Sigma_a^{1/2}\Sigma_b\Sigma_a^{1/2})^{1/2}\bigr)\end{aligned}$$

Heusel 등이 제안한 FID는 색 대신 Inception 네트워크의 2048차원 특징으로 이 값을 계산한다. 생성한 영상의 특징을 실제 영상의 특징으로 옮기는 데 드는 최소 비용이다.

표본에서 구한 평균과 공분산에는 오차가 있으므로, 두 묶음을 같은 분포에서 뽑아도 0이 나오지 않는다. 얼마나 커지는지 계산할 수 있다. 공분산의 고윳값을 $$\lambda_i$$, 두 표본 공분산의 차이를 $$E$$라고 하고 2차 항까지 전개하면 공분산 부분은 다음과 같다.

$$\frac12\sum_{i,j}\frac{E_{ij}^2}{\lambda_i+\lambda_j}$$

한 묶음이 $$n$$개이면 $$E_{ij}^2$$의 평균은 $$2\lambda_i\lambda_j/n$$이고 대각 성분은 그 두 배이다. 평균 벡터의 차이에서 나오는 $$2\sum\lambda_i/n$$을 더한다.

$$\mathbb E[W_2^2]\approx\frac1n\Bigl(2\sum_i\lambda_i+\sum_{i,j}\frac{(1+\delta_{ij})\lambda_i\lambda_j}{\lambda_i+\lambda_j}\Bigr)$$

$$\delta_{ij}$$는 $$i=j$$일 때만 1이다. 표본 수에 반비례하고, 고윳값이 모두 같으면 차원의 제곱에 비례한다.

{% include plot.html src="color-transfer/fid" w=736 h=290 mw=350 mh=560 alt="같은 분포에서 뽑은 두 묶음의 거리와 사진 특징으로 잰 거리. 거리는 표본 수에 반비례하고 측정한 점이 식의 점선 위에 있다. 서로 다른 100장씩의 거리가 같은 사진을 흐리게 만든 거리보다 두 배 넘게 크다" text="점선은 식이고 점은 측정값이다. 고윳값은 1/i로 두었다." %}

실제 특징에서도 확인했다. ImageNet 사진 200장을 ResNet-50에 넣어 2048차원 특징을 얻고 100장씩 두 묶음으로 나눴다. 같은 사진에서 나온 두 묶음의 거리가 44.7이었다. 200장을 모두 $$\sigma=2$$로 흐리게 만든 다음 원래 200장과 비교한 거리는 20.1이다. 표본이 100장이면 어떤 사진을 뽑았는지가 영상이 흐려진 것보다 큰 영향을 준다.

FID를 비교할 때는 두 모델의 영상 수가 같아야 하고, 흔히 5만 장을 쓰는 데도 이유가 있다. 결함 영상 수백 장으로 계산한 FID는 모델의 차이보다 표본의 차이를 재고 있을 가능성이 크다.

## 특징의 통계를 맞추는 방법들

네트워크의 특징을 다른 영상에 맞추는 방법들도 같은 식으로 정리된다.

- AdaIN은 채널마다 평균과 표준편차를 맞춘다. 앞에서 본 1차원 식이고, 채널 사이의 상관은 맞추지 않는다.
- WCT와 CORAL은 원본의 공분산을 단위 행렬로 만든 다음 참조의 공분산을 입힌다. $$Q=I$$인 해이다. 통계는 정확히 맞지만 가장 적게 옮기는 변환은 아니다.

세 채널의 색에서는 $$Q=I$$인 해와 optimal transport의 이동 거리가 0.6148과 0.6147로 거의 같았다. 두 공분산의 고유 벡터가 비슷하면 차이가 작다. 특징의 차원이 높고 두 공분산이 많이 다르면 차이가 커질 수 있다.

어떤 방법이든 내용의 비율이 다르면 틀린다. 앞의 결과에서 하늘이 검어진 것은 고양이 사진의 검은 모니터가 넓은 면적을 차지하기 때문이다. 분포를 맞추는 변환은 어두운 색의 비율을 채울 뿐이고 그것이 하늘인지 모니터인지 모른다. 두 카메라의 색을 맞출 때는 같은 종류의 제품이 같은 비율로 들어 있는 영상끼리 비교하거나, 배경과 제품을 나눠서 따로 맞추는 편이 안전하다.

## 코드

참조를 만들 때 쓴 행렬을 알고 있으면 답을 확인할 수 있다. 대칭이고 고윳값이 양수인 행렬로 색을 바꾼 경우와 대칭이 아닌 행렬로 바꾼 경우를 비교했다.

```python
import cv2
import numpy as np

def power(S, p):
    w, v = np.linalg.eigh(S)
    return (v * np.maximum(w, 1e-12) ** p) @ v.T

def stats(x):
    return x.mean(0), np.cov(x.T)

def gaussian_ot(a, b):
    """a의 평균과 공분산을 b로 옮기는 A와 두 평균, 이동 거리의 제곱"""
    ma, Sa = stats(a)
    mb, Sb = stats(b)
    r, ri = power(Sa, .5), power(Sa, -.5)
    root = power(r @ Sb @ r, .5)
    cost = np.sum((ma - mb) ** 2) + np.trace(Sa + Sb - 2 * root)
    return ri @ root @ ri, ma, mb, cost

def match(x, y):
    """1차원: 순위가 같은 값끼리 잇는다"""
    out = np.empty_like(x)
    out[np.argsort(x, kind='stable')] = np.sort(y)
    return out

def sliced_ot(a, b, iters=30, seed=0):
    rng, x = np.random.default_rng(seed), a.copy()
    for _ in range(iters):
        Q = np.linalg.qr(rng.standard_normal((3, 3)))[0]
        p, q = x @ Q, b @ Q
        x += np.stack([match(p[:, k], q[:, k]) - p[:, k]
                       for k in range(3)], 1) @ Q.T
    return x

img = cv2.imread('cat.webp')[::4, ::4] / 255.
a = img.reshape(-1, 3)
sym = np.array([[1.1, .1, 0], [.1, .8, .2], [0, .2, .9]])
gen = np.array([[1.2, -.3, .1], [.1, .8, .1], [-.1, .3, .7]])
for name, M in ('대칭 행렬', sym), ('대칭이 아닌 행렬', gen):
    b = a @ M.T + .05
    A, ma, mb, cost = gaussian_ot(a, b)
    y = (a - ma) @ A.T + mb
    print(f'{name}: 행렬의 최대 오차 {abs(A - M).max():.3f}, '
          f'화소의 평균 오차 {abs(y - b).mean() * 255:.1f}')
    print(f'  식의 거리 {cost:.5f}, 실제 이동 '
          f'{np.mean(np.sum((y - a) ** 2, 1)):.5f}')

b = a[:, ::-1] ** 1.5                 # 분포의 모양까지 다른 경우
A, ma, mb, cost = gaussian_ot(a, b)
y, z = (a - ma) @ A.T + mb, sliced_ot(a, b)
d = np.random.default_rng(1).standard_normal((100, 3))
d /= np.linalg.norm(d, axis=1, keepdims=True)
gap = lambda v: np.mean(abs(np.sort(v @ d.T, 0) - np.sort(b @ d.T, 0)))
print(f'남은 분포의 차이: 원본 {gap(a):.4f}, Gaussian {gap(y):.4f}, '
      f'sliced {gap(z):.4f}')
```

```
대칭 행렬: 행렬의 최대 오차 0.000, 화소의 평균 오차 0.0
  식의 거리 0.02973, 실제 이동 0.02973
대칭이 아닌 행렬: 행렬의 최대 오차 0.314, 화소의 평균 오차 0.4
  식의 거리 0.00525, 실제 이동 0.00525
남은 분포의 차이: 원본 0.1257, Gaussian 0.0254, sliced 0.0005
```

대칭 행렬은 정확히 찾았다. 대칭이 아닌 행렬에서는 분포가 같은 다른 행렬을 골랐다. 이 사진의 색이 한 직선 근처에 모여 있어서 화소의 오차는 0.4단계로 작지만, 같은 행렬을 다른 색이 있는 사진에 쓰면 더 많이 틀린다. 카메라의 색 보정 행렬은 대칭이 아닌 것이 보통이므로, 정확한 보정에는 분포 대신 색을 아는 차트를 찍어 대응을 만들어야 한다.

## 정리

분포만 맞추는 조건은 느슨해서 명암이 뒤집힌 영상도 통과한다. 가장 적게 옮긴다는 조건이 변환을 하나로 정하고, 정규 분포에서는 공분산의 제곱근으로 쓴 식이 된다. 분포 전체를 맞추면 밀도의 비율만큼 잡음이 커지므로 이동량을 다듬어야 한다. 같은 식인 FID는 표본 수에 반비례하는 양만큼 크게 나온다.

## 참고 문헌

- E. Reinhard, M. Ashikhmin, B. Gooch, P. Shirley, Color Transfer between Images, IEEE Computer Graphics and Applications 21, 34-41, 2001
- F. Pitié, A. C. Kokaram, R. Dahyot, Automated Colour Grading Using Colour Distribution Transfer, Computer Vision and Image Understanding 107, 123-137, 2007
- F. Pitié, A. Kokaram, The Linear Monge-Kantorovitch Linear Colour Mapping for Example-Based Colour Transfer, European Conference on Visual Media Production, 1-9, 2007
- M. Heusel, H. Ramsauer, T. Unterthiner, B. Nessler, S. Hochreiter, GANs Trained by a Two Time-Scale Update Rule Converge to a Local Nash Equilibrium, NeurIPS, 2017
- X. Huang, S. Belongie, Arbitrary Style Transfer in Real-Time with Adaptive Instance Normalization, ICCV, 2017
- Y. Li, C. Fang, J. Yang, Z. Wang, X. Lu, M.-H. Yang, Universal Style Transfer via Feature Transforms, NeurIPS, 2017
- B. Sun, J. Feng, K. Saenko, Return of Frustratingly Easy Domain Adaptation, AAAI, 2016
