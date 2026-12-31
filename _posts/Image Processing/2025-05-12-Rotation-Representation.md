---
layout: post
title: "[영상처리] 회전의 표현"
date: 2025-05-12 21:17:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Camera Geometry
  - Rotation
  - Quaternion
excerpt: "회전 행렬, 오일러 각, 회전 벡터, 쿼터니언의 관계를 유도하고 각 표현에서 오차가 어떻게 달라지는지 계산했다. 짐벌락 근처에서 오일러 각의 오차가 커지는 비율, 여러 회전을 평균하는 방법, 신경망의 출력으로 쓸 때의 차이를 실험으로 확인했다."
math: true
---

## 소개

정육면체를 앞으로 넘기는 동작을 만든다. 시작은 30도, 끝은 150도 넘어간 자세이다. 라이브러리로 두 자세의 오일러 각을 구하면 (0, 30, 0)과 (180, 30, 180)이 나온다. 둘째 각은 -90도와 90도 사이로만 표현하기 때문에 90도를 넘으면 첫째와 셋째 각이 180도 바뀐다. 이 두 값을 일정하게 나누어 중간 자세를 만들면 다음 그림의 윗줄이 된다.

{% include plot.html src="rotation/hook" w=736 h=330 mw=350 mh=270 alt="고양이와 나무 사진을 붙인 정육면체를 회전시킨 두 줄의 그림. 오일러 각을 보간한 윗줄은 비스듬히 비틀리면서 회전하고, 쿼터니언을 보간한 아랫줄은 앞으로만 넘어간다. 시작과 끝의 자세는 같다" text="두 줄은 시작과 끝의 자세가 같다. 윗줄은 180도, 아랫줄은 120도를 회전한다." %}

아랫줄은 두 자세를 쿼터니언으로 바꿔 보간한 것이다. 같은 회전도 어떤 숫자로 나타내는지에 따라 보간, 평균, 오차의 결과가 달라진다. 이 글에서는 표현 사이의 관계를 유도하고 각 표현을 쓸 때의 오차를 계산한다.

1. 오일러 각의 오차는 둘째 각이 $$\beta$$일 때 $$1/\cos\beta$$배로 커진다. 85도에서는 11배이다.
2. 두 회전 사이의 각을 arccos로 계산하면 단정밀도에서 0.02도보다 작은 각을 구별하지 못한다.
3. 쿼터니언의 평균을 고유벡터로 구하는 방법과 행렬의 평균을 SVD로 고치는 방법은 답이 항상 같다.
4. 잡음이 있는 3×3 행렬을 회전으로 고칠 때 SVD의 오차는 Gram-Schmidt의 $$1/\sqrt2$$이다.
5. 세 각을 균일하게 뽑으면 회전은 균일하지 않다. 극 근처의 방향이 7배 많이 나온다.
6. 작은 신경망으로 회전을 출력하면 쿼터니언의 최대 오차는 180도에 가깝고, 6차원이나 9차원 표현은 1도 이하이다.

## 회전 벡터와 회전 행렬

단위 벡터 $$\mathbf u$$를 축으로 각속도 1로 회전하는 점은 $$d\mathbf x/d\theta=\mathbf u\times\mathbf x$$를 만족한다. 외적을 행렬 $$U$$의 곱으로 쓰면 해는 $$\mathbf x(\theta)=e^{\theta U}\mathbf x(0)$$이다.

$$U=\begin{bmatrix}0&-u_3&u_2\\u_3&0&-u_1\\-u_2&u_1&0\end{bmatrix}$$

$$U^3=-U$$이므로 지수 함수의 급수에서 홀수 차수의 항은 모두 $$U$$에, 짝수 차수의 항은 $$U^2$$에 모인다. 이것이 Rodrigues 공식이다.

$$R=I+\sin\theta\,U+(1-\cos\theta)\,U^2$$

$$\mathbf r=\theta\mathbf u$$를 회전 벡터라고 한다. 반대로 $$R$$에서 각을 구할 때는 $$U$$의 대각합이 0이고 $$U^2$$의 대각합이 $$-2$$인 것을 이용한다. 비대칭 부분에서는 $$\sin\theta$$가 나온다.

$$\begin{gathered}\operatorname{tr}R=1+2\cos\theta\\[4pt]\frac{R-R^{\top}}2=\sin\theta\,U\end{gathered}$$

대각합만 쓰면 $$\theta=\arccos((\operatorname{tr}R-1)/2)$$로 계산할 수 있다. 그런데 이 식은 각이 작을 때 부정확하다. $$\cos\theta\approx1-\theta^2/2$$이므로 $$\cos\theta$$에 크기 $$\eta$$의 반올림 오차가 있으면 $$\theta$$의 오차는 $$\eta/\theta$$이고, $$\sqrt{2\eta}$$보다 작은 각은 0과 구별되지 않는다. 단정밀도에서 $$\eta$$는 $$6\times10^{-8}$$ 정도이므로 이 한계는 0.02도이다. $$\sin\theta$$도 함께 구해 $$\operatorname{atan2}(\sin\theta,\cos\theta)$$로 계산하면 한계가 없어진다.

{% include plot.html src="rotation/numeric" w=736 h=290 mw=350 mh=540 alt="두 그래프. 첫 그래프는 단정밀도로 계산한 각도의 오차로, arccos는 0.02도에서 오차가 0.02도이고 atan2는 모든 각에서 백만 분의 1도 정도이다. 둘째 그래프는 행렬의 잡음에 따른 회전의 오차로, Gram-Schmidt가 SVD보다 1.41배 크다" text="첫 그래프는 단정밀도로 계산한 값이다. 둘째 그래프의 선은 뒤에서 구하는 식, 점은 모의실험이다." %}

학습에 쓰는 손실에서는 문제가 더 크다. $$\arccos x$$의 미분은 $$-1/\sqrt{1-x^2}$$이라서 예측이 정답과 같아지면 무한대가 된다. 두 회전 행렬의 차이를 제곱한 값은 이런 문제가 없고 각도와의 관계도 간단하다.

$$\begin{aligned}\Vert\hat R-R\Vert_F^2&=6-2\operatorname{tr}(\hat R^{\top}R)\\[4pt]&=4(1-\cos\theta)=8\sin^2\frac\theta2\end{aligned}$$

## 오일러 각

축 세 개를 차례로 회전하는 각으로 나타낸 것이 오일러 각이다. 이 글에서는 $$y$$, $$x$$, $$z$$축의 순서를 쓴다.

$$R=R_y(\alpha)\,R_x(\beta)\,R_z(\gamma)$$

자세에 아주 작은 회전 오차 $$\mathbf d$$가 더해졌을 때 세 각이 얼마나 바뀌는지 계산한다. $$\alpha$$가 바뀌면 $$y$$축으로, $$\beta$$가 바뀌면 $$R_y$$로 옮겨진 $$x$$축으로, $$\gamma$$가 바뀌면 $$R_yR_x$$로 옮겨진 $$z$$축으로 회전한다. 세 축을 열로 모은 행렬을 $$J$$라고 하면 $$\mathbf d=J\,(d\alpha,d\beta,d\gamma)^{\top}$$이다. 세 축의 내적을 계산하면 첫째와 셋째 축 사이만 $$-\sin\beta$$이고 나머지는 직각이다.

$$J^{\top}J=\begin{bmatrix}1&0&-\sin\beta\\0&1&0\\-\sin\beta&0&1\end{bmatrix}$$

회전 오차가 모든 방향으로 표준편차 $$\sigma$$이면 세 각의 공분산은 $$\sigma^2(J^{\top}J)^{-1}$$이다.

$$\frac{\sigma^2}{\cos^2\beta}\begin{bmatrix}1&0&\sin\beta\\0&\cos^2\beta&0\\\sin\beta&0&1\end{bmatrix}$$

첫째 각과 셋째 각의 표준편차는 $$\sigma/\cos\beta$$이고 둘 사이의 상관 계수는 $$\sin\beta$$이다. $$\beta$$가 90도이면 첫째 축과 셋째 축이 같은 방향이 되어 두 각을 구별할 수 없다. 이것을 짐벌락이라고 한다.

{% include plot.html src="rotation/euler" w=736 h=290 mw=350 mh=540 alt="두 그래프. 첫 그래프는 둘째 각에 따른 첫째 각의 오차 배율로 60도에서 2배, 80도에서 5.8배, 85도에서 11.5배이다. 둘째 그래프는 둘째 각이 85도일 때 첫째 각과 셋째 각의 오차가 거의 한 직선 위에 놓이는 것을 보여 준다" text="자세의 오차는 모든 방향으로 0.1도이다. 둘째 각이 85도이면 첫째와 셋째 각의 오차가 1도를 넘지만 두 오차는 거의 같이 변한다." %}

둘째 그래프에서 두 각의 오차는 3도까지 커지는데 두 각의 차이는 0.1도 정도로 일정하다. 자세 자체는 정확하고, 두 각으로 나누는 과정에서만 오차가 커진 것이다. 자세 추정의 결과를 각도별 오차로 평가하면 카메라가 위나 아래를 볼 때 실제보다 나쁜 값이 나온다. 평가에는 두 회전 사이의 각을 써야 한다.

순서와 부호의 약속도 라이브러리마다 다르다. SciPy에서 `from_euler`의 `"xyz"`는 고정된 축을, `"XYZ"`는 물체와 함께 회전하는 축을 뜻한다. 같은 세 각 30, 40, 50도를 넣어도 두 결과는 45도 다르다.

## 쿼터니언

회전각의 절반으로 $$w=\cos(\theta/2)$$와 $$\mathbf v=\sin(\theta/2)\,\mathbf u$$를 정의한다. $$\sin\theta=2\sin\frac\theta2\cos\frac\theta2$$와 $$1-\cos\theta=2\sin^2\frac\theta2$$를 Rodrigues 공식에 넣으면 삼각함수가 없어진다. $$V$$는 $$\mathbf v$$와의 외적을 나타내는 행렬이다.

$$R=I+2wV+2V^2$$

네 숫자 $$\mathbf q=(w,\mathbf v)$$는 길이가 1이고 이것을 단위 쿼터니언이라고 한다. $$R$$은 $$\mathbf q$$의 2차식이므로 $$\mathbf q$$와 $$-\mathbf q$$는 같은 회전이다. 두 회전의 쿼터니언을 내적하면 그 사이의 각 $$\theta$$가 다음과 같이 나온다.

$$\begin{gathered}\vert\hat{\mathbf q}\cdot\mathbf q\vert=\cos\frac\theta2\\[4pt]\operatorname{tr}(\hat R^{\top}R)=1+2\cos\theta=4(\hat{\mathbf q}\cdot\mathbf q)^2-1\end{gathered}$$

두 자세를 보간할 때는 내적이 음수이면 한쪽의 부호를 바꾸고, 두 벡터 사이의 호를 일정한 속도로 이동한다. 이것이 소개에서 쓴 slerp이고 두 자세를 가장 짧은 회전으로 연결한다.

$$\mathbf q(t)=\frac{\sin((1-t)\omega)}{\sin\omega}\,\mathbf q_0+\frac{\sin(t\omega)}{\sin\omega}\,\mathbf q_1$$

$$\omega$$는 두 쿼터니언 사이의 각으로 회전각의 절반이다. 오일러 각을 보간한 경로는 소개의 예에서 180도로, 최단 거리인 120도의 1.5배이다.

네 숫자를 저장하는 순서도 확인해야 한다. SciPy의 `as_quat`은 기본값이 $$(x,y,z,w)$$이고, $$w$$를 앞에 두는 라이브러리도 있다. 순서를 잘못 읽어도 길이가 1이므로 오류가 나지 않는다. 무작위 회전에서 순서를 바꿔 읽으면 결과는 평균 141도 틀린다.

## 회전의 평균

같은 자세를 여러 번 측정한 값을 평균하는 문제이다. 오일러 각을 그대로 평균하면 두 가지 문제가 생긴다. 각이 180도 근처이면 179도와 -179도의 평균이 0도가 되고, 짐벌락 근처에서는 커진 오차가 그대로 들어간다. 쿼터니언을 평균할 때도 부호를 맞추지 않으면 서로 상쇄된다.

회전 행렬의 차이를 제곱해 더한 값을 최소화하는 회전을 평균으로 정의한다. 앞의 관계를 쓰면 이 문제는 두 가지로 쓸 수 있다.

$$\begin{aligned}\sum_i\Vert R-R_i\Vert_F^2&=6n-2\operatorname{tr}\Bigl(R^{\top}\sum_iR_i\Bigr)\\[4pt]&=8n-8\,\mathbf q^{\top}\Bigl(\sum_i\mathbf q_i\mathbf q_i^{\top}\Bigr)\mathbf q\end{aligned}$$

첫 식은 행렬의 합에 가장 가까운 회전을 찾는 문제이고, 합을 $$ASB^{\top}$$로 특이값 분해해 $$AB^{\top}$$를 구하면 된다. 행렬식이 -1이면 마지막 열의 부호를 바꾼다. 둘째 식은 4×4 행렬의 가장 큰 고유값의 고유벡터를 찾는 문제이다(Markley 외, 2007). 두 식은 같은 값이므로 답도 같다. $$\mathbf q_i\mathbf q_i^{\top}$$에서는 부호가 없어지므로 부호를 맞출 필요도 없다.

축마다 2도의 오차가 있는 측정값 100개를 평균하는 실험을 400번 반복했다. 표의 값은 오차의 평균 제곱근이고 단위는 도이다. 식으로 계산한 값은 $$2\sqrt{3/100}=0.346$$도이다.

| 첫째 각, 둘째 각 | 오일러 | 부호 무시 | 고유벡터, SVD |
|---|---:|---:|---:|
| 20도, 10도 | 0.35 | 42 | 0.349 |
| 20도, 85도 | 0.74 | 55 | 0.345 |
| 179도, 10도 | 114 | 45 | 0.347 |
| 179도, 85도 | 166 | 49 | 0.343 |

부호 무시는 쿼터니언의 부호가 섞인 채로 평균하고 길이를 1로 만든 결과이다. 고유벡터와 SVD로 구한 두 회전의 차이는 $$10^{-13}$$도로 계산 오차뿐이었다.

## 행렬을 회전으로 고치기

측정하거나 예측한 3×3 행렬은 정확한 회전 행렬이 아니다. 이것을 회전으로 고치는 방법으로는 가장 가까운 회전을 구하는 SVD와, 앞의 두 열을 차례로 직교하게 만드는 Gram-Schmidt가 있다. 원소마다 표준편차 $$s$$의 잡음이 있을 때 두 방법의 오차를 비교한다.

행렬을 $$R(I+Z)$$로 쓰면 $$Z$$의 원소도 표준편차가 $$s$$인 독립 잡음이다. 회전으로 고친 결과를 $$R(I+Y)$$라고 하면 $$Y$$는 비대칭 행렬이고, 세 원소가 회전 오차의 세 성분이다. SVD는 $$Z$$에 가장 가까운 비대칭 행렬 $$(Z-Z^{\top})/2$$를 고른다. 원소 두 개의 차이를 2로 나누므로 성분마다 분산이 $$s^2/2$$이다. Gram-Schmidt는 첫째 열의 두 성분과 둘째 열의 한 성분을 그대로 쓰므로 성분마다 분산이 $$s^2$$이다.

$$\begin{aligned}\text{SVD}&:\quad\sqrt{E[\theta^2]}=\sqrt{\tfrac32}\,s\\[4pt]\text{Gram-Schmidt}&:\quad\sqrt{E[\theta^2]}=\sqrt3\,s\end{aligned}$$

SVD는 9개의 값을 모두 쓰고 Gram-Schmidt는 6개만 쓴다. 앞의 그림의 둘째 그래프에서 $$s$$가 0.1일 때 오차는 7.1도와 10.0도이고 식과 1% 안에서 같다. Levinson 외(2020)가 신경망의 출력에서 보인 결과도 이 비율이다.

## 균일한 회전

회전을 무작위로 뽑아 학습 데이터를 만들 때는 모든 방향이 같은 확률로 나와야 한다. 앞에서 구한 $$J$$의 행렬식은 크기가 $$\cos\beta$$이다. 오일러 각을 조금씩 움직였을 때 실제로 바뀌는 회전의 부피가 $$\cos\beta$$에 비례한다는 뜻이다. 세 각을 균일하게 뽑으면 $$\beta$$가 90도에 가까운 회전이 $$1/\cos\beta$$배 많이 나온다. $$\sin\beta$$를 -1에서 1까지 균일하게 뽑으면 균일해진다.

쿼터니언에서는 더 간단하다. 정규분포에서 숫자 네 개를 뽑아 길이를 1로 만들면 된다. 4차원 정규분포는 모든 방향이 같으므로 단위 쿼터니언이 균일하게 나온다. 이때 회전각의 분포도 계산할 수 있다. 4차원 구에서 한 축과의 각이 $$\chi$$인 부분의 넓이는 $$\sin^2\chi$$에 비례하고 $$\chi=\theta/2$$이다.

$$\begin{gathered}p(\theta)=\frac{1-\cos\theta}{\pi},\quad0\le\theta\le\pi\\[4pt]E[\theta]=\frac\pi2+\frac2\pi=126.5^\circ\end{gathered}$$

{% include plot.html src="rotation/uniform" w=736 h=270 mw=350 mh=470 alt="첫 그림은 균일한 회전으로 옮긴 z축의 방향이 구 위에 고르게 퍼진 것이고, 둘째 그림은 오일러 각을 균일하게 뽑았을 때 극 근처에 점이 모인 것이다. 셋째는 균일한 회전에서 회전각의 분포로 180도에 가까울수록 많다" text="첫 두 그림은 회전시킨 \(z\)축의 방향을 구 위에 표시하고 비스듬히 위에서 본 것이다. 오일러 각을 균일하게 뽑으면 극에 점이 모인다." %}

오일러 각을 균일하게 뽑으면 극에서 10도 안쪽의 방향이 11.1%를 차지한다. 균일한 회전에서는 1.5%이다. 126.5도는 정답과 관계없이 아무 회전이나 답했을 때의 평균 오차이기도 하다. 자세 추정 모델의 평균 오차가 이 값에 가까우면 학습이 되지 않은 것이다.

## 신경망의 출력으로 쓸 때

신경망은 입력이 조금 바뀌면 출력도 조금 바뀌는 연속 함수이다. 회전을 4차원 이하의 숫자로 겹치지 않게 나타내면서 연속으로 만드는 방법은 없다는 것이 알려져 있다(Zhou 외, 2019). 쿼터니언은 어떤 자세를 기준으로 부호를 정하더라도 그 자세에서 180도 회전한 곳에서 부호가 갑자기 바뀌고, 오일러 각은 180도 경계와 짐벌락에서 값이 바뀐다.

회전 행렬 9개의 숫자를 입력하면 같은 회전을 각 표현으로 출력하는 신경망으로 확인했다. 폭 128인 은닉층 세 개를 쓰고 균일한 회전으로 3만 번 학습했다. 손실은 출력을 회전 행렬로 바꾼 다음 정답과의 차이를 제곱한 값이다. 무작위 회전 10만 개에서 잰 오차를 시작값을 바꿔 두 번 학습한 평균으로 나타냈고, 최대는 두 번 중 큰 값이다.

| 출력 표현 | 평균 (도) | 99% (도) | 최대 (도) |
|---|---:|---:|---:|
| 오일러 각 | 2.4 | 14.9 | 180 |
| 회전 벡터 | 1.8 | 5.9 | 180 |
| 쿼터니언 | 1.8 | 7.2 | 177 |
| 6차원 | 0.22 | 0.47 | 0.73 |
| 9차원 | 0.17 | 0.37 | 0.57 |

{% include plot.html src="rotation/nn" w=736 h=280 mw=350 mh=300 alt="신경망마다 찾은 기준 자세와의 각에 따른 회전 오차. 6차원 표현은 모든 각에서 0.2도 정도이고, 쿼터니언과 회전 벡터는 160도까지 1도에서 2도 사이이다가 180도에 가까워지면 8도와 17도로 커진다" text="기준 자세는 학습마다 다르고, 오차가 큰 회전들에서 180도 떨어진 자세이다. 세로축은 로그 눈금이고 10도 구간마다의 평균 제곱근이다." %}

입력에 정답이 그대로 들어 있는 쉬운 문제인데도 차원이 낮은 세 표현에서는 오차가 180도에 가까운 회전이 나온다. 쿼터니언에서 오차가 큰 0.5%의 회전을 모아 $$\sum\mathbf q\mathbf q^{\top}$$의 고유값을 구하면 0.005, 0.26, 0.33, 0.41이다. 한 방향의 성분이 거의 없으므로 이 회전들은 어떤 자세 하나에서 거의 180도 떨어져 있다. 이곳이 신경망이 정한 부호의 경계이다. 경계의 위치는 학습마다 달라지지만 없앨 수는 없다. 6차원 표현의 고유값은 0.18에서 0.33 사이로 고르고, 오차가 모이는 곳이 없다.

6차원 표현은 3×3 행렬의 앞 두 열이고 Gram-Schmidt로 회전을 만든다. 9차원 표현은 행렬 전체를 출력하고 SVD를 쓴다. 회전의 범위가 좁은 문제, 예를 들어 카메라가 위아래로 30도만 움직이는 문제에서는 불연속인 위치를 지나지 않으므로 어느 표현을 써도 된다.

## 코드

앞의 계산을 NumPy로 구현했다. `exp_map`은 $$\sin\theta/\theta$$와 $$(1-\cos\theta)/\theta^2$$를 `sinc`로 계산해 각이 0일 때도 나눗셈의 문제가 없다.

```python
import numpy as np

NEXT, LAST = [1, 2, 0], [2, 0, 1]


def exp_map(w):
    """회전 벡터를 회전 행렬로 바꾼다"""
    t = np.linalg.norm(w, axis=-1)[..., None, None]
    W = np.zeros(w.shape[:-1] + (3, 3))
    W[..., LAST, NEXT] = w
    W[..., NEXT, LAST] = -w
    a = np.sinc(t / np.pi)                  # sin(t) / t
    b = 0.5 * np.sinc(t / 2 / np.pi) ** 2   # (1 - cos(t)) / t^2
    return np.eye(3) + a * W + b * W @ W


def angle(A, B):
    """두 회전 사이의 각 (도)"""
    D = np.swapaxes(A, -1, -2) @ B
    s = D[..., LAST, NEXT] - D[..., NEXT, LAST]
    c = np.trace(D, axis1=-2, axis2=-1) - 1
    return np.rad2deg(np.arctan2(np.linalg.norm(s, axis=-1), c))


def nearest(M):
    """가장 가까운 회전 행렬"""
    U, _, V = np.linalg.svd(M)
    U[..., :, 2] *= np.linalg.det(U @ V)[..., None]
    return U @ V


def gram_schmidt(M):
    """앞의 두 열로 만든 회전 행렬"""
    a, b = M[..., :, 0], M[..., :, 1]
    a = a / np.linalg.norm(a, axis=-1, keepdims=True)
    b = b - (a * b).sum(-1, keepdims=True) * a
    b = b / np.linalg.norm(b, axis=-1, keepdims=True)
    return np.stack([a, b, np.cross(a, b)], -1)


def euler(e):
    """y, x, z축의 차례로 회전한 행렬 (도)"""
    w = np.deg2rad(e)[..., None] * np.eye(3)[[1, 0, 2]]
    return (exp_map(w[..., 0, :]) @ exp_map(w[..., 1, :])
            @ exp_map(w[..., 2, :]))


def rms(x):
    return np.sqrt((x ** 2).mean())


rng = np.random.default_rng(0)
s = np.linspace(0, 1, 1001)[:, None]
a, b = np.array([0, 30, 0]), np.array([180, 30, 180])  # 30도, 150도 자세
path = euler(a + (b - a) * s)
print("오일러 각을 보간한 경로 %.1f도, 두 자세의 각 %.1f도"
      % (angle(path[:-1], path[1:]).sum(), angle(path[0], path[-1])))

T = euler(np.array([179.0, 85, 30]))
M = exp_map(rng.normal(0, np.deg2rad(2), (100, 3))) @ T
first = np.rad2deg(np.arctan2(M[:, 0, 2], M[:, 2, 2]))
print("첫째 각의 표준편차 %.1f도, 단순 평균 %.1f도"
      % (np.std((first - 179 + 180) % 360 - 180), first.mean()))
print("행렬 평균의 오차 %.2f도" % angle(nearest(M.mean(0)), T))

q = rng.normal(size=(100000, 4))
q /= np.linalg.norm(q, axis=1, keepdims=True)
print("무작위 회전의 평균 각 %.1f도"
      % np.rad2deg(2 * np.arccos(np.abs(q[:, 0]))).mean())

R = euler(rng.uniform(-90, 90, (20000, 3)))
M = R + rng.normal(0, 0.05, R.shape)
print("SVD %.2f도, Gram-Schmidt %.2f도"
      % (rms(angle(nearest(M), R)), rms(angle(gram_schmidt(M), R))))
```

```
오일러 각을 보간한 경로 180.0도, 두 자세의 각 120.0도
첫째 각의 표준편차 27.2도, 단순 평균 10.1도
행렬 평균의 오차 0.21도
무작위 회전의 평균 각 126.5도
SVD 3.51도, Gram-Schmidt 4.96도
```

둘째 각이 85도이고 첫째 각이 179도인 자세에서 첫째 각은 27도의 표준편차로 흩어지고 단순 평균은 전혀 다른 값이 된다. 행렬을 평균해 회전으로 고친 결과의 오차는 0.21도이다.

## 정리

회전 벡터, 회전 행렬, 쿼터니언은 Rodrigues 공식 하나로 연결된다. 저장과 보간에는 쿼터니언이 편하고, 여러 회전을 평균하거나 잡음이 있는 행렬을 고칠 때는 SVD를 쓴다. 오일러 각은 사람이 읽을 때만 쓰고, 오차의 평가나 평균에는 쓰지 않는다. 신경망으로 넓은 범위의 회전을 출력할 때는 6차원이나 9차원 표현을 쓴다. 각도를 계산할 때는 arccos 대신 atan2를 쓰는 것이 안전하다.

## 참고 문헌

- F. L. Markley, Y. Cheng, J. L. Crassidis, and Y. Oshman, "Averaging Quaternions," Journal of Guidance, Control, and Dynamics, vol. 30, no. 4, 2007.
- Y. Zhou, C. Barnes, J. Lu, J. Yang, and H. Li, "On the Continuity of Rotation Representations in Neural Networks," CVPR, 2019.
- J. Levinson, C. Esteves, K. Chen, N. Snavely, A. Kanazawa, A. Rostamizadeh, and A. Makadia, "An Analysis of SVD for Deep Rotation Estimation," NeurIPS, 2020.
