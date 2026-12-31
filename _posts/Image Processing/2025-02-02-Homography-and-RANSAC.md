---
layout: post
title: "[영상처리] Homography와 RANSAC"
date: 2025-02-02 14:21:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Homography
  - RANSAC
excerpt: "두 영상을 연결하는 homography의 식을 유도하고, 대응점으로 구할 때의 오차를 계산했다. 점 n개로 구한 결과의 잔차와 실제 오차가 어떻게 다른지, 틀린 대응이 섞였을 때 RANSAC을 몇 번 반복해야 하는지를 식과 실험으로 확인했다."
math: true
redirect_from:
  - /영상처리/2026/03/24/Homography-and-RANSAC/
---

## 소개

[SIFT](/영상처리/2024/11/10/SIFT/)로 찾은 대응에는 비율 검사와 상호 검사를 거친 뒤에도 틀린 것이 조금 남는다. 이 몇 쌍이 결과를 얼마나 바꾸는지 나무 사진으로 확인했다. 사진 한 장으로 같은 자리에서 방향을 15도 바꿔 찍은 것과 같은 영상 두 장을 만들고 대응 223쌍을 찾았다. 틀린 대응은 7쌍이다.

{% include plot.html src="homography/hook" w=736 h=210 mw=350 mh=420 alt="나무 사진 두 장에서 찾은 대응 223쌍과 이어 붙인 결과. 최소 제곱으로 구한 결과는 오른쪽 영상이 크게 뒤틀려 나무가 두 번 보이고, RANSAC으로 구한 결과는 하나의 사진처럼 이어진다" text="초록색은 맞는 대응이고 주황색은 틀린 대응이다. 두 결과는 같은 223쌍으로 구했다." %}

두 영상의 관계는 homography라고 하는 3×3 행렬로 나타낼 수 있다. 대응을 모두 사용해 최소 제곱으로 구한 행렬은 영상의 네 모서리를 15화소에서 5천 화소까지 잘못 옮긴다. 같은 대응에서 RANSAC으로 구한 행렬의 모서리 오차는 0.5화소 이하이다. 이 글에서는 homography를 구하는 식을 유도하고 오차를 계산한다. 확인한 내용은 다음과 같다.

1. 200쌍 가운데 1쌍만 틀려도 최소 제곱으로 구한 결과의 모서리 오차가 0.3화소에서 5.6화소로 커진다.
2. 점 $$n$$개로 구하면 잔차는 $$\sigma\sqrt{1-4/n}$$, 실제 오차는 $$2\sigma/\sqrt n$$이다. 점이 적으면 잔차가 작아도 정확하지 않고, 점이 모여 있으면 그 바깥의 오차가 크다.
3. 반복 횟수를 정하는 식은 맞는 대응만 뽑힐 확률을 계산한 것이다. 맞는 대응 4쌍으로 구한 homography도 잡음 때문에 정확하지 않아서 다시 추정하는 단계가 필요하다.
4. 줄인 해상도에서 homography를 쓸 때 화소의 중심을 맞추지 않으면, 8분의 1 크기에서 평균 1화소의 오차가 생긴다.

## Homography가 성립하는 경우

카메라의 초점 거리와 영상의 중심을 담은 행렬을 $$K$$라고 하면, 카메라 좌표계의 점 $$\mathbf X$$는 영상의 $$\mathbf x\sim K\mathbf X$$에 나타난다. $$\sim$$은 상수배를 무시하고 같다는 뜻이고 $$\mathbf x=(x,y,1)^{\top}$$이다. 카메라가 제자리에서 $$R$$만큼 회전하면 같은 점은 $$\mathbf x'\sim KR\,\mathbf X$$에 나타난다. 첫 식에서 $$\mathbf X\sim K^{-1}\mathbf x$$이므로 두 영상의 좌표는 다음 관계를 갖는다.

$$\mathbf x'\sim KRK^{-1}\,\mathbf x$$

점까지의 거리는 상수배에 포함되어 없어진다. 회전만 하면 장면이 평면이 아니어도 행렬 하나로 두 영상이 정확히 연결된다. 소개의 두 영상도 이 식으로 만들었다.

카메라가 $$\mathbf t$$만큼 이동하면 거리의 영향이 남는다. 장면이 평면 $$\mathbf n^{\top}\mathbf X=d$$ 위에 있을 때는 값이 1인 $$\mathbf n^{\top}\mathbf X/d$$를 이동에 곱해 행렬 하나로 쓸 수 있다.

$$\begin{aligned}\mathbf X'&=R\,\mathbf X+\mathbf t\\[4pt]&=\left(R+\frac{\mathbf t\,\mathbf n^{\top}}{d}\right)\mathbf X\\[4pt]H&=K\left(R+\frac{\mathbf t\,\mathbf n^{\top}}{d}\right)K^{-1}\end{aligned}$$

$$d$$가 커지면 이동의 영향이 없어지고 회전만 한 식과 같아진다. 임의의 점 300개를 직접 투영한 좌표와 비교하면 두 식 모두 계산 오차 범위에서 같았다.

평면이 아닌 장면에서 카메라가 이동하면 homography로 맞출 수 없는 시차가 생긴다. 초점 거리가 $$f$$화소이고 카메라가 영상면과 나란하게 $$b$$만큼 이동하면, 거리가 $$Z$$인 점은 영상에서 $$fb/Z$$만큼 움직인다. 거리 $$Z_1$$에 맞춰 두 영상을 겹치면 거리 $$Z_2$$인 점은 다음 값만큼 어긋난다.

$$fb\left\vert\frac1{Z_1}-\frac1{Z_2}\right\vert$$

초점 거리가 680화소이고 카메라가 10cm 이동하면, 5m 앞에 맞췄을 때 50m 떨어진 점은 12.2화소 어긋난다. 휴대폰을 앞으로 들고 제자리에서 돌면서 찍은 사진을 이어 붙일 때 가까운 물체가 두 번 보이는 이유이다.

## 대응점으로 구하기

$$H$$의 세 행을 $$\mathbf h_1^{\top}$$, $$\mathbf h_2^{\top}$$, $$\mathbf h_3^{\top}$$이라고 하고 $$\mathbf x$$에 대응하는 점의 좌표를 $$(u,v)$$라고 한다. $$u=\mathbf h_1^{\top}\mathbf x/\mathbf h_3^{\top}\mathbf x$$에서 분모를 곱하면 $$H$$의 원소에 대한 1차식이 된다. $$v$$도 같다.

$$\begin{gathered}\mathbf h_1^{\top}\mathbf x-u\,\mathbf h_3^{\top}\mathbf x=0\\[4pt]\mathbf h_2^{\top}\mathbf x-v\,\mathbf h_3^{\top}\mathbf x=0\end{gathered}$$

대응 한 쌍이 식 두 개를 만든다. $$H$$의 원소는 9개이지만 상수배는 같은 변환이므로 미지수는 8개이고, 대응 4쌍이면 구할 수 있다. 대응이 더 많으면 모든 식을 만족하는 해가 없다. 식을 행으로 모은 $$2n\times9$$ 행렬을 $$A$$, 세 행을 이은 벡터를 $$\mathbf h$$라고 하고 $$\Vert\mathbf h\Vert=1$$인 조건에서 $$\Vert A\mathbf h\Vert^2$$을 가장 작게 한다. 라그랑주 승수 $$\lambda$$를 쓰면 고유값 문제가 된다.

$$\begin{gathered}\nabla_{\mathbf h}\left[\mathbf h^{\top}A^{\top}A\,\mathbf h-\lambda\,(\mathbf h^{\top}\mathbf h-1)\right]=0\\[4pt]A^{\top}A\,\mathbf h=\lambda\,\mathbf h\end{gathered}$$

이때 $$\Vert A\mathbf h\Vert^2=\lambda$$이므로 해는 가장 작은 고유값의 고유벡터이다. $$A$$를 특이값 분해해서 가장 작은 특이값의 오른쪽 특이벡터를 쓰면 된다. 이 방법을 DLT(Direct Linear Transform)라고 한다.

DLT가 줄이는 값은 화소 단위의 거리가 아니다. $$H$$로 옮긴 가로 위치를 $$\hat u$$라고 하면 $$\mathbf h_1^{\top}\mathbf x=\hat u\,\mathbf h_3^{\top}\mathbf x$$이므로, 식의 값은 거리에 $$\mathbf h_3^{\top}\mathbf x$$를 곱한 것이다.

$$\mathbf h_1^{\top}\mathbf x-u\,\mathbf h_3^{\top}\mathbf x=(\mathbf h_3^{\top}\mathbf x)\,(\hat u-u)$$

원근 변화가 약하면 이 가중치가 거의 일정해서 결과에 큰 영향이 없다. 좌표의 크기는 더 큰 영향을 준다. $$A$$의 한 행에는 $$1$$, $$x$$, $$ux$$처럼 1에서 수십만까지 크기가 다른 값이 있다. $$u$$에 섞인 잡음도 $$ux$$가 있는 열에서는 수백 배로 커진다. 특이값 분해는 모든 열의 오차가 비슷할 때 알맞은 방법이다. Hartley는 1997년에 fundamental matrix를 구하는 8점 알고리즘에서 좌표를 먼저 정규화하는 방법을 제안했고, homography에도 같은 방법을 쓴다. 두 영상에서 각각 점들의 중심을 원점으로 옮기고 원점까지의 평균 거리를 $$\sqrt2$$로 맞춘다. 이 변환을 $$T$$와 $$T'$$, 정규화한 좌표에서 구한 행렬을 $$\hat H$$라고 하면 $$H=T'^{-1}\hat H\,T$$이다.

640×480 영상에서 무작위로 만든 $$H$$로 점을 옮기고 표준편차가 1화소인 잡음을 더했다. 300번 구한 결과에서 네 모서리의 평균 오차의 중앙값을 화소 단위로 정리했다.

| 방법 | 10쌍 | 50쌍 | 200쌍 | 원점 이동 |
|---|---|---|---|---|
| DLT | 2.01 | 0.75 | 0.39 | 0.62 |
| 정규화 | 1.97 | 0.70 | 0.33 | 0.32 |
| 거리 | 1.95 | 0.69 | 0.33 | 0.32 |

마지막 열은 큰 영상에서 잘라 낸 조각처럼 모든 좌표에 2000을 더한 200쌍의 결과이다. 마지막 행은 화소 단위 거리의 제곱합을 Levenberg-Marquardt 방법으로 줄인 것이다. 정규화한 DLT는 거리를 직접 줄인 결과와 거의 같다. 정규화하지 않으면 원점의 위치에 따라 결과가 달라지고, 대응이 많아져도 차이가 남는다. 200쌍에서 $$A$$의 조건수는 정규화하면 90만에서 3.4로 줄어든다.

## 추정 오차

둘째 영상의 좌표에만 표준편차가 $$\sigma$$인 독립적인 잡음 $$\mathbf e$$가 있다고 한다. $$H$$의 원소 8개를 조금씩 바꿨을 때 점들의 좌표가 바뀌는 정도를 $$2n\times8$$ 행렬 $$J$$로 나타낸다. 최소 제곱으로 구한 좌표는 잡음을 $$J$$의 열들이 만드는 공간에 투영한 만큼 틀리고, 나머지는 잔차로 남는다.

$$\begin{aligned}P&=J(J^{\top}J)^{-1}J^{\top}\\[4pt]\mathbb E\Vert P\,\mathbf e\Vert^2&=\sigma^2\,\mathrm{tr}\,P=8\sigma^2\\[4pt]\mathbb E\Vert(I-P)\,\mathbf e\Vert^2&=(2n-8)\,\sigma^2\end{aligned}$$

좌표의 수 $$2n$$으로 나누고 제곱근을 취하면, 잔차는 $$\sigma\sqrt{1-4/n}$$이고 실제 오차는 $$2\sigma/\sqrt n$$이다. 표준편차가 1화소인 잡음으로 400번씩 측정했다.

| 점의 수 | 잔차 | 식 | 실제 오차 | 식 |
|---|---|---|---|---|
| 5 | 0.48 | 0.45 | 0.88 | 0.89 |
| 8 | 0.71 | 0.71 | 0.71 | 0.71 |
| 20 | 0.89 | 0.89 | 0.44 | 0.45 |
| 50 | 0.96 | 0.96 | 0.28 | 0.28 |

점 5개로 구하면 잔차는 0.48화소로 작지만 실제 오차는 0.88화소이다. 점이 많아지면 잔차는 $$\sigma$$로 커지고 실제 오차는 줄어든다. 점이 적을 때는 잔차로 정확도를 판단할 수 없다.

위의 값은 대응점이 있는 위치의 오차이다. 다른 위치 $$\mathbf x$$의 오차는 그 위치에서 구한 $$2\times8$$ 행렬 $$J(\mathbf x)$$로 계산한다.

$$\mathrm{Cov}(\hat u,\hat v)=\sigma^2\,J(\mathbf x)\,(J^{\top}J)^{-1}J(\mathbf x)^{\top}$$

$$\mathbf h_3$$의 원소가 바뀌면 위치는 $$ux$$나 $$uy$$처럼 좌표의 곱에 비례해 변한다. 그래서 점들이 모여 있는 곳에서 멀어지면 오차가 거리의 제곱에 가깝게 커진다. 점 50개를 영상 가운데의 영역에 모으고 영역의 한 변을 줄이면 모서리의 오차는 다음과 같다.

| 영역의 한 변 | 전체 | 1/2 | 1/3 | 1/4 |
|---|---|---|---|---|
| 모서리 오차 (화소) | 0.69 | 2.4 | 5.0 | 9.0 |

점이 있는 위치의 오차는 네 경우 모두 0.3화소이다. 나무 사진에서도 점이 있는 곳과 없는 곳의 차이가 크다.

{% include plot.html src="homography/error" w=736 h=440 mw=350 mh=270 alt="대응점의 위치와 식으로 계산한 위치 오차. 나무와 지평선의 점 78개만 쓰면 나무 근처는 0.1화소보다 작지만 왼쪽 아래는 10화소이다. 눈밭의 점까지 216개를 쓰면 대부분 0.3화소보다 작다" text="첫 영상에서 대응점의 위치(주황색)와 식으로 계산한 위치 오차의 표준편차이다. 선에 적은 값의 단위는 화소이다." %}

나무와 지평선에 있는 78쌍만 쓰면 왼쪽 아래 모서리가 17.9화소 틀리고, 눈밭까지 216쌍을 쓰면 0.5화소 틀린다. 식으로 구한 표준편차는 10.1화소와 0.4화소이다. SIFT의 기본 설정에서는 나무 주변의 66쌍만 맞았고 모서리의 오차가 29화소였다. `contrastThreshold`를 0.02로 낮춰 눈밭에서도 점을 찾은 것이 정확도를 결정했다.

## 틀린 대응과 RANSAC

최소 제곱은 잔차의 제곱을 더하므로 크게 틀린 대응 한 쌍이 결과 전체를 바꾼다. 맞는 대응 200쌍 가운데 일부를 무작위 위치로 바꾸고 정규화한 DLT로 모서리의 오차를 구했다.

| 틀린 대응 (쌍) | 0 | 1 | 2 | 5 | 10 | 20 |
|---|---|---|---|---|---|---|
| 모서리 오차 (화소) | 0.3 | 5.6 | 8.6 | 18 | 29 | 50 |

Fischler와 Bolles는 1981년에 가능한 많은 점을 쓰는 대신 최소한의 점으로 모델을 만들고, 그 모델에 맞는 점의 수를 세는 방법을 제안했다. 이것이 RANSAC(Random Sample Consensus)이다. Homography에서는 다음을 반복한다.

1. 대응 4쌍을 무작위로 뽑아 $$H$$를 구한다.
2. $$H$$로 옮긴 위치와 대응점의 거리가 기준 $$\tau$$보다 작은 대응을 센다.
3. 그 수가 가장 많은 $$H$$를 남긴다.

반복이 끝나면 남긴 $$H$$에 맞는 대응을 모두 써서 $$H$$를 다시 구한다.

맞는 대응의 비율이 $$w$$이면 뽑은 4쌍이 모두 맞을 확률은 $$w^4$$이다. $$N$$번 뽑는 동안 그런 표본이 한 번도 나오지 않을 확률을 1%로 두면 반복 횟수가 정해진다.

$$\begin{gathered}(1-w^4)^N=0.01\\[4pt]N=\frac{\ln0.01}{\ln(1-w^4)}\end{gathered}$$

모델을 만드는 데 필요한 점의 수가 다르면 지수 4를 그 수로 바꾼다.

{% include plot.html src="homography/iter" w=736 h=310 mw=350 mh=310 alt="맞는 대응의 비율에 따라 필요한 반복 횟수. 점 4개가 필요하면 비율이 0.5일 때 72번, 0.3일 때 567번이고, 측정한 값도 곡선 위에 있다. 점 8개가 필요하면 0.3에서 7만 번이다" text="맞는 대응만 뽑힌 표본이 99%의 확률로 한 번 이상 나오는 횟수이다. 측정값은 120번의 실험에서 구했다." %}

$$w$$가 0.5이면 72번, 0.3이면 567번, 0.1이면 4만 6천 번이다. [SIFT](/영상처리/2024/11/10/SIFT/)의 실험에서 비율 검사는 맞는 대응의 비율을 41.5%에서 92.6%로 높였다. 필요한 횟수로 바꾸면 153번에서 4번으로 줄어든다.

이 식은 맞는 대응만 뽑으면 $$H$$도 정확하다고 가정한다. 표준편차가 1화소인 잡음이 있으면 맞는 대응 4쌍으로 구한 $$H$$의 모서리 오차는 중앙값이 16.8화소이고, 맞는 대응 가운데 29%만 3화소 안에 들어온다. 맞는 대응의 90% 이상이 들어오는 표본은 2.9%뿐이다. $$w=0.5$$에서 이런 $$H$$가 처음 나온 횟수는 중앙값이 417번으로, 맞는 대응만 뽑히는 횟수의 중앙값 11번보다 훨씬 많다. Chum 등은 2003년에 이 가정이 실제로는 거의 성립하지 않는다고 지적하고, 표본으로 구한 결과를 그 자리에서 다시 최적화하는 LO-RANSAC을 제안했다.

기준 $$\tau$$는 잡음의 크기로 정한다. 잔차의 두 좌표가 표준편차 $$\sigma$$인 정규 분포를 따르면, 거리 $$r$$이 $$\tau$$보다 작을 확률은 극좌표에서 적분해 구할 수 있다.

$$\begin{aligned}P(r\lt\tau)&=\int_0^{\tau}\frac r{\sigma^2}\,e^{-r^2/(2\sigma^2)}\,dr\\[4pt]&=1-e^{-\tau^2/(2\sigma^2)}\end{aligned}$$

$$\tau=2.45\sigma$$이면 95%, $$3\sigma$$이면 98.9%의 맞는 대응이 남는다. 두 영상의 배율이 비슷하고 양쪽에 같은 크기의 잡음이 있으면 $$\sigma$$를 $$\sqrt2$$배로 계산한다.

{% include plot.html src="homography/threshold" w=736 h=290 mw=350 mh=290 alt="기준에 따른 모서리의 오차. 점 4개로 구한 H의 오차는 2화소 안팎이고 기준이 5화소를 넘으면 커진다. 다시 추정한 H는 기준이 3화소에서 20화소 사이일 때 0.5화소로 거의 같다" text="맞는 대응의 비율은 0.5이고 잡음의 표준편차는 1화소이다." %}

기준이 2화소보다 작으면 맞는 대응까지 버리게 되어 오차가 커진다. 반대로 20화소까지 키워도 다시 추정한 결과는 거의 같다. 틀린 대응이 영상 전체에 흩어져 있어서 기준 안에 들어오는 것이 적기 때문이다. 비슷한 무늬가 반복되거나 시차가 있는 장면에서는 틀린 대응이 맞는 위치의 가까이에 모이므로 기준을 크게 잡을 수 없다.

찾은 $$H$$가 우연인지도 확인할 수 있다. 틀린 대응 한 쌍이 우연히 기준 안에 들어올 확률은 반지름이 $$\tau$$인 원과 영상의 넓이의 비율이다. 640×480 영상에서 $$\tau=3$$이면 0.009%이고, 200쌍에서 기대되는 수는 0.02쌍이다. 모두 틀린 대응 200쌍으로 $$H$$를 2000번 구하는 실험을 40번 했을 때, 가장 많이 맞은 경우가 $$H$$를 만든 4쌍을 포함해 6쌍이었다. 맞는 대응이 10쌍을 넘으면 우연으로 보기 어렵다.

## 구현

정규화한 DLT와 RANSAC을 구현했다. `ransac`은 지금까지 찾은 가장 좋은 결과의 비율로 필요한 횟수를 계속 다시 계산한다. 회전한 카메라의 영상을 만들어 앞의 식들을 확인하고 OpenCV의 `findHomography`와 비교했다.

```python
import cv2
import numpy as np

def project(H, p):
    q = np.c_[p, np.ones(len(p))] @ H.T
    return q[:, :2] / q[:, 2:]

def dlt(p, q):
    x = np.c_[p, np.ones(len(p))]
    z = np.zeros_like(x)
    A = np.r_[np.c_[x, z, -q[:, :1] * x], np.c_[z, x, -q[:, 1:] * x]]
    return np.linalg.svd(A)[2][-1].reshape(3, 3)

def normalizer(p):
    c = p.mean(0)
    s = np.sqrt(2) / np.linalg.norm(p - c, axis=1).mean()
    return np.array([[s, 0, -s * c[0]], [0, s, -s * c[1]], [0, 0, 1]])

def fit(p, q):
    T, U = normalizer(p), normalizer(q)
    return np.linalg.inv(U) @ dlt(project(T, p), project(U, q)) @ T

def distance(H, p, q):
    return np.linalg.norm(project(H, p) - q, axis=1)

def ransac(p, q, t=3.0, confidence=0.99, seed=0):
    rng = np.random.default_rng(seed)
    best, need, done = np.zeros(len(p), bool), np.inf, 0
    while done < need:
        i = rng.choice(len(p), 4, replace=False)
        inside = distance(fit(p[i], q[i]), p, q) < t
        done += 1
        if inside.sum() > best.sum():
            best, w = inside, min(inside.mean(), 0.999)
            need = np.log(1 - confidence) / np.log(1 - w ** 4)
    for _ in range(10):
        H = fit(p[best], q[best])
        best = distance(H, p, q) < t
    return H, best, done

rng = np.random.default_rng(0)
K = np.array([[680, 0, 240], [0, 680, 320], [0, 0, 1.0]])
R = cv2.Rodrigues(np.deg2rad([2.0, -15.0, 3.0]))[0]
H = K @ R @ np.linalg.inv(K)
p = rng.uniform(0, 1, (400, 2)) * [480, 640]
depth = rng.uniform(5, 50, (400, 1))
X = np.c_[p, np.ones(400)] @ np.linalg.inv(K).T * depth
for move in (0, 0.1):
    Y = (X @ R.T + [move, 0, 0]) @ K.T
    e = distance(H, p, Y[:, :2] / Y[:, 2:])
    print(f"camera moved {move} m: {e.min():.2f} to {e.max():.2f} px")

corners = np.array([[0, 0], [480, 0], [480, 640], [0, 640.0]])
error = lambda G: distance(G, corners, project(H, corners)).mean()
q = project(H, p) + rng.normal(0, 1, p.shape)
q[:200] = rng.uniform(0, 1, (200, 2)) * [480, 640]
G, inliers, done = ransac(p, q)
cv = cv2.findHomography(p, q, cv2.RANSAC, 3.0)[0]
good = np.arange(400) >= 200
print(f"all matches: {error(fit(p, q)):.1f} px")
print(f"correct matches only: {error(fit(p[good], q[good])):.2f} px")
print(f"ransac: {error(G):.2f} px, {done} samples, {inliers.sum()} inliers,"
      f" {(inliers & ~good).sum()} wrong")
print(f"OpenCV: {error(cv):.2f} px")

def error_near(n, trials=300):
    out = []
    for _ in range(trials):
        a = rng.uniform(0, 1, (n, 2)) * [480, 640]
        b = project(H, a)
        noisy = b + rng.normal(0, 1, b.shape)
        c = project(fit(a, noisy), a)
        out.append([np.mean((c - noisy) ** 2), np.mean((c - b) ** 2)])
    return np.sqrt(np.mean(out, 0))

for n in (6, 20, 100):
    residual, true = error_near(n)
    print(f"n {n}: residual {residual:.2f} ({np.sqrt(1 - 4 / n):.2f}), "
          f"true error {true:.2f} ({2 / np.sqrt(n):.2f})")
```

```
camera moved 0 m: 0.00 to 0.00 px
camera moved 0.1 m: 1.33 to 14.37 px
all matches: 534.0 px
correct matches only: 0.29 px
ransac: 0.34 px, 216 samples, 197 inliers, 0 wrong
OpenCV: 0.46 px
n 6: residual 0.57 (0.58), true error 0.82 (0.82)
n 20: residual 0.89 (0.89), true error 0.45 (0.45)
n 100: residual 0.98 (0.98), true error 0.21 (0.20)
```

회전만 하면 거리가 5m에서 50m까지 다른 점들도 하나의 $$H$$로 정확히 옮겨지고, 카메라가 10cm 이동하면 최대 14화소가 어긋난다. 대응의 절반이 틀린 경우에도 `ransac`은 틀린 대응을 모두 제외했다. 잔차와 실제 오차는 괄호 안의 식과 같다.

## 모델을 만들 때 주의할 점

`findHomography`의 기본값은 반복 횟수 2000번과 신뢰도 0.995이다. 식에 넣으면 맞는 대응의 비율이 0.23 이상일 때만 이 신뢰도가 보장된다. 대응 500쌍으로 비율을 바꾸며 40번씩 실험하고 모서리 오차의 중앙값을 화소로 정리했다.

| 방법 | 0.5 | 0.3 | 0.2 | 0.1 |
|---|---|---|---|---|
| `RANSAC` | 0.48 | 0.59 | 0.75 | 18.8 |
| `LMEDS` | 1.24 | 412 | 411 | 412 |
| `USAC_MAGSAC` | 0.30 | 0.37 | 0.44 | 452 |

`LMEDS`는 잔차 제곱의 중앙값을 줄이는 방법이라 틀린 대응이 절반을 넘으면 사용할 수 없다. 비율이 0.1인 경우에는 `maxIters`를 10만으로 늘려야 한다. 이때 `RANSAC`은 1.5초가 걸려 0.80화소, `USAC_MAGSAC`은 13ms가 걸려 0.70화소의 오차를 얻었다. `USAC_MAGSAC`은 기준을 하나로 정하지 않고 여러 크기의 잡음에 대해 가중치를 구하는 MAGSAC++이다.

추정한 $$H$$를 줄인 영상이나 특징 맵에 쓸 때는 화소의 중심을 맞춰야 한다. $$s$$분의 1로 줄인 영상의 좌표 $$x_s$$는 원본의 $$s\,x_s+(s-1)/2$$에 해당한다. [보간과 리사이즈](/영상처리/2023/06/21/Interpolation-and-Resizing/)에서 사용한 규칙이다.

$$\begin{gathered}H_s=T_s^{-1}\,H\,T_s\\[4pt]T_s=\begin{bmatrix}s&0&(s-1)/2\\0&s&(s-1)/2\\0&0&1\end{bmatrix}\end{gathered}$$

$$T_s$$ 대신 대각 행렬 $$(s,s,1)$$만 쓰면, 크기를 $$a$$배로 바꾸는 $$H$$에서 원본의 화소로 $$(s-1)(1-a)/2$$의 오차가 생긴다. $$s=8$$이고 절반으로 줄이는 경우 1.75화소이다. 모서리를 무작위로 옮겨 만든 $$H$$ 200개에서는 평균 1.0화소, 최대 7.5화소였다.

$$H$$의 원소를 직접 출력하는 모델은 학습하기 어렵다. 앞의 두 영상에서 $$h_{13}$$은 $$-245$$이고 $$h_{31}$$은 $$0.00044$$이다. $$h_{31}$$이 0.0001만 바뀌어도 모서리가 26화소까지 움직이지만, $$h_{13}$$은 같은 양이 바뀌어도 0.0001화소만 움직인다. DeTone 등은 2016년에 homography를 추정하는 신경망을 발표하면서 원소 대신 네 모서리가 옮겨지는 거리로 나타냈다. 이 표현은 출력 8개의 단위가 모두 화소이고 모서리의 오차를 바로 줄일 수 있다.

평가할 때는 대응점의 잔차가 아니라 영상 전체의 오차를 봐야 한다. 앞에서 본 것처럼 점이 나무에만 있으면 잔차는 작아도 모서리가 17.9화소 틀린다. 정답 $$H$$가 있으면 모서리의 오차를 쓰고, 없으면 추정에 쓰지 않은 점을 남겨 두고 확인한다.

## 정리

카메라가 회전만 하거나 장면이 평면이면 두 영상은 homography 하나로 연결된다. 대응 4쌍이면 구할 수 있고, 점이 많을수록 오차가 $$2\sigma/\sqrt n$$으로 줄어들지만 점들의 바깥에서는 훨씬 크다. 틀린 대응이 한 쌍만 있어도 최소 제곱의 결과가 크게 달라지므로 RANSAC으로 맞는 대응을 고른 뒤 다시 추정한다.

이 글에서는 $$K$$를 알고 있다고 보았다. 실제 카메라에서는 체커보드를 찍은 사진들의 homography에서 $$K$$와 렌즈의 왜곡을 먼저 구해야 한다.

## 참고 문헌

- M. A. Fischler, R. C. Bolles, Random Sample Consensus: A Paradigm for Model Fitting with Applications to Image Analysis and Automated Cartography, Communications of the ACM 24(6), 381-395, 1981
- R. I. Hartley, In Defense of the Eight-Point Algorithm, IEEE Transactions on Pattern Analysis and Machine Intelligence 19(6), 580-593, 1997
- O. Chum, J. Matas, J. Kittler, Locally Optimized RANSAC, DAGM, Lecture Notes in Computer Science 2781, 2003
- D. Barath, J. Noskova, M. Ivashechkin, J. Matas, [MAGSAC++, a Fast, Reliable and Accurate Robust Estimator](https://arxiv.org/abs/1912.05909), CVPR, 2020
- D. DeTone, T. Malisiewicz, A. Rabinovich, [Deep Image Homography Estimation](https://arxiv.org/abs/1606.03798), 2016
