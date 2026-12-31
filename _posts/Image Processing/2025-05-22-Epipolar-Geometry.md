---
layout: post
title: "[영상처리] Epipolar 기하와 Fundamental Matrix"
date: 2025-05-22 07:27:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Camera Geometry
  - Epipolar Geometry
  - Fundamental Matrix
excerpt: "두 영상의 대응점이 만족하는 식을 유도하고, 8점 알고리즘에 좌표 정규화가 필요한 이유를 잡음의 기댓값으로 계산했다. Sampson 거리, 카메라 자세로 분해하는 방법, 평면이 많은 장면에서 RANSAC이 실패하는 이유도 모의실험으로 확인했다."
math: true
---

## 소개

고양이와 나무 사진을 붙인 상자를 방에 놓고 두 위치에서 본 영상을 계산으로 만들었다. 계산으로 만든 장면이라 모든 화소의 깊이와 대응점을 정확히 안다. 첫째 영상의 점 다섯 개에 대응하는 점은 둘째 영상에서 각각 한 직선 위에 있다.

{% include plot.html src="epipolar/hook" w=736 h=280 mw=350 mh=560 alt="방을 두 위치에서 본 영상. 첫째 영상의 점 다섯 개와, 둘째 영상에서 그 점들에 대응하는 직선 다섯 개가 그려져 있다. 대응점은 모두 자기 번호의 직선 위에 있다" text="둘째 영상의 직선은 점의 깊이를 모르는 상태에서 카메라의 위치만으로 그린 것이다." %}

깊이가 다양한 장면에서는 [homography](/영상처리/2025/02/02/Homography-and-RANSAC/)로 두 영상을 맞출 수 없다. 이 장면에서 RANSAC으로 구한 homography는 두 영상에 함께 보이는 점의 48%만 3화소 안으로 옮긴다. 그래도 대응점이 어느 직선 위에 있는지는 3×3 행렬 하나로 계산할 수 있다. 이 관계가 epipolar 기하이고, 행렬은 fundamental matrix이다. 이 글에서는 식을 유도하고 대응점에서 행렬을 구할 때의 오차를 계산한다.

1. 8점 알고리즘에서 좌표를 정규화하지 않으면 이 장면에서 오차가 12배가 된다. 반올림 때문이 아니다. 50자리로 계산해도 오차가 같다.
2. 원인은 잡음이 더하는 행렬이다. 그 기댓값만으로 오차를 계산하면 측정값과 거의 같다.
3. OpenCV의 `findFundamentalMat`과 `findEssentialMat`은 거리를 다르게 정의한다. 같은 기준값을 넣으면 앞의 함수가 더 엄격하다.
4. 점의 대부분이 한 평면에 있으면 틀린 대응이 없어도 RANSAC이 실패한다.
5. `recoverPose`는 기본값에서 기선 길이의 50배보다 먼 점을 세지 않는다. 이웃한 비디오 프레임처럼 기선이 짧으면 틀린 자세를 반환할 수 있다.

## Epipolar 제약

첫째 카메라의 좌표계에서 점의 위치를 $$\mathbf X$$, 둘째 카메라의 좌표계에서는 $$R\mathbf X+\mathbf t$$라고 쓴다. 두 카메라의 중심을 잇는 선분이 기선이고 길이는 $$b=\Vert\mathbf t\Vert$$이다. 두 카메라의 중심과 점은 한 평면 위에 있다. 이 평면이 두 영상과 만나는 직선이 epipolar 선이다.

{% include plot.html src="epipolar/geom" w=736 h=330 mw=350 mh=250 alt="두 카메라의 중심과 점 X가 만드는 삼각형. 첫째 카메라에서 X로 가는 광선 위의 여러 점은 둘째 영상에서 모두 직선 l2 위에 놓인다. 기선이 두 영상 평면과 만나는 점은 e1과 e2이다" text="첫째 영상의 점만으로는 깊이를 알 수 없다. 광선 위의 후보는 모두 둘째 영상의 직선 \(\mathbf l_2\) 위에 놓인다." %}

둘째 카메라의 좌표계에서 세 벡터 $$R\mathbf X+\mathbf t$$, $$\mathbf t$$, $$R\mathbf X$$는 한 평면에 있다. 첫 벡터는 나머지 둘의 외적과 수직이다. 외적을 행렬 $$[\mathbf t]_\times$$의 곱으로 쓰면 다음과 같다.

$$(R\mathbf X+\mathbf t)^{\top}[\mathbf t]_\times R\,\mathbf X=0$$

화소 좌표에 1을 붙인 벡터를 $$\mathbf x_1$$, $$\mathbf x_2$$라고 쓴다. 두 카메라의 내부 행렬이 $$K$$로 같으면 $$\mathbf X$$는 $$K^{-1}\mathbf x_1$$에 깊이를 곱한 것이고, 둘째 카메라에서도 같다. 깊이는 0이 아닌 상수이므로 나누어 없앨 수 있다.

$$\begin{gathered}\mathbf x_2^{\top}F\,\mathbf x_1=0\\[4pt]F=K^{-\top}E\,K^{-1},\qquad E=[\mathbf t]_\times R\end{gathered}$$

$$E$$를 essential matrix라고 한다(Longuet-Higgins, 1981). $$\mathbf l_2=F\mathbf x_1$$을 직선의 계수로 보면 위의 식은 $$\mathbf x_2$$가 이 직선 위에 있다는 뜻이다. 방 장면의 점 4,431쌍에서 정답 행렬로 계산한 거리는 최대 $$2\times10^{-13}$$화소이다.

$$[\mathbf t]_\times\mathbf t=0$$이므로 $$\mathbf x_2=K\mathbf t$$는 모든 $$\mathbf x_1$$에 대해 식을 만족한다. 모든 epipolar 선이 지나는 이 점 $$\mathbf e_2$$가 epipole이고, 첫째 카메라의 중심이 둘째 영상에 비친 위치이다. 카메라가 옆으로 움직이면 epipole이 영상에서 멀리 떨어져 선들이 거의 평행하다. 소개의 그림에서는 왼쪽으로 1만 화소 떨어져 있다. 카메라가 앞으로 움직이면 epipole이 영상 안에 들어온다.

{% include plot.html src="epipolar/forward" w=736 h=280 mw=350 mh=560 alt="카메라가 앞으로 움직이기 전과 뒤의 영상. 둘째 영상에서 epipolar 선 여섯 개가 액자 옆의 한 점에서 퍼져 나가고, 대응점은 각각의 선 위에 있다" text="네모는 epipole이다. 앞으로 움직이면 장면의 점들이 이 점에서 멀어지는 방향으로 움직인다." %}

$$F$$는 $$\mathbf t$$ 방향을 0으로 보내므로 rank가 2이다. 숫자는 9개이지만 전체 배율에는 의미가 없고 행렬식이 0이라는 조건이 있으므로 자유도는 7이다.

깊이를 알면 선 위의 위치도 정해진다. $$\mathbf y=RK^{-1}\mathbf x_1$$의 셋째 성분을 $$y_z$$, 둘째 영상에서 깊이가 무한대인 점의 위치를 $$\mathbf x_\infty=K\mathbf y/y_z$$라고 쓴다. 첫째 카메라에서 깊이가 $$Z$$인 점은 다음 위치에 놓인다.

$$\mathbf x_2=\mathbf x_\infty+\frac{K\mathbf t-t_z\mathbf x_\infty}{Z\,y_z+t_z}$$

$$\mathbf x_\infty$$에서 떨어진 거리는 대략 $$1/Z$$에 비례한다. 소개의 4번 점에서 깊이를 3m, 6m, 12m로 두면 거리는 550, 282, 143화소이다. 장면의 가장 가까운 깊이와 먼 깊이를 알면 선 전체가 아니라 그 사이만 찾으면 된다.

## 8점 알고리즘

$$F$$의 성분 9개를 한 줄로 놓은 벡터를 $$\mathbf p$$, $$\mathbf x_2$$와 $$\mathbf x_1$$의 성분을 하나씩 곱한 9개의 값을 $$\mathbf a$$라고 쓰면 제약은 $$\mathbf a^{\top}\mathbf p=0$$이다. 대응이 8쌍 이상이면 제곱합을 최소로 하는 $$\mathbf p$$를 구할 수 있다.

$$\min_{\Vert\mathbf p\Vert=1}\ \mathbf p^{\top}M\mathbf p,\qquad M=\sum_i\mathbf a_i\mathbf a_i^{\top}$$

답은 $$M$$의 가장 작은 고유값에 해당하는 고유벡터이다. Hartley(1997)는 이 계산을 하기 전에 좌표의 평균을 0, 중심까지의 평균 거리를 $$\sqrt2$$로 맞추면 결과가 크게 좋아진다는 것을 보였다. 이유로는 $$M$$의 조건수가 작아지는 것을 들었다. 방 장면에서 뽑은 200쌍의 조건수는 $$3\times10^{11}$$에서 158로 줄어든다.

그런데 배정밀도 계산에서 반올림은 오차의 원인이 아니다. 표준편차 1화소의 잡음을 넣고 정규화 없이 계산한 행렬의 오차는 2.31화소이다. 여기서 오차는 잡음이 없는 대응점과 epipolar 선 사이의 거리이고, 정확한 정의는 다음 절에 있다. 같은 계산을 50자리로 하면 소수 여섯째 자리까지 같은 값이 나온다.

원인은 잡음이 $$M$$에 더하는 값이다(Chojnacki 외, 2003). 두 영상의 좌표에 표준편차 $$\sigma$$인 잡음이 있으면 $$E[\mathbf x\mathbf x^{\top}]=\bar{\mathbf x}\bar{\mathbf x}^{\top}+\sigma^2\Lambda$$이다. $$\bar{\mathbf x}$$는 잡음이 없는 좌표이고 $$\Lambda=\operatorname{diag}(1,1,0)$$이다. $$\mathbf a\mathbf a^{\top}$$의 기댓값은 두 영상의 값을 곱한 것이다.

$$\begin{gathered}E[M]=\bar M+\sigma^2N+n\sigma^4\,\Lambda\otimes\Lambda\\[4pt]N=\sum_i\left(\bar{\mathbf x}_2\bar{\mathbf x}_2^{\top}\otimes\Lambda+\Lambda\otimes\bar{\mathbf x}_1\bar{\mathbf x}_1^{\top}\right)\end{gathered}$$

정답은 $$\bar M\mathbf p=0$$을 만족하지만 $$E[M]$$의 고유벡터는 아니다. $$N$$의 대각 성분을 점의 수로 나누면 화소 좌표에서는 $$2.8\times10^5$$에서 0까지 흩어져 있다. 가장 작은 0은 $$F_{33}$$의 자리이다. 화소 좌표로 쓴 $$F$$는 $$F_{33}$$이 전체 크기의 99%를 차지하므로, $$F_{33}$$을 조금 키우면 $$\Vert\mathbf p\Vert=1$$을 지키면서 잡음의 항을 줄일 수 있다. 최소 제곱의 답은 그쪽으로 치우친다. 정규화한 좌표에서는 대각 성분이 2.8에서 0 사이이다.

{% include plot.html src="epipolar/bias" w=736 h=300 mw=350 mh=340 alt="대응점의 잡음에 따른 오차. 정규화하지 않은 결과는 잡음이 2배가 될 때마다 4배로 커지고, 기댓값 행렬로 계산한 곡선이 측정한 점을 지난다. 정규화한 결과는 잡음에 비례하고 한계와 거의 같다" text="방 장면의 200쌍에 잡음을 넣고 100번씩 측정했다. 두 축은 로그 눈금이고, rank는 고치지 않은 결과이다." %}

푸른 곡선은 실험 없이 $$E[M]$$의 고유벡터만 구해서 계산한 것이다. 잡음이 0.4화소일 때 계산이 0.329, 측정이 0.330이다. 치우침은 $$\sigma^2$$에 비례하고 점을 늘려도 줄지 않는다. 잡음이 0.5화소일 때 점을 50쌍에서 200쌍으로 늘리면 정규화한 결과는 0.20에서 0.10으로 줄지만, 정규화하지 않은 결과는 0.60에서 0.57로 거의 그대로이다.

이 설명에 따르면 고쳐야 하는 것은 좌표가 아니라 크기에 대한 조건이다. $$\Vert\mathbf p\Vert=1$$ 대신 $$\mathbf p^{\top}N\mathbf p=1$$로 두면 잡음의 항이 상수가 되어 치우침이 사라진다. 일반화 고유값 문제 $$M\mathbf p=\lambda N\mathbf p$$를 푸는 것과 같고, 이 조건은 좌표의 배율을 바꾸어도 답이 바뀌지 않는다. 잡음이 1화소일 때 이 방법의 오차는 0.196화소로, 정규화한 8점 알고리즘과 소수 셋째 자리까지 같다. 정규화는 $$N$$을 단위 행렬에 가깝게 만들어 비슷한 효과를 낸다.

## Sampson 거리

$$\mathbf x_2^{\top}F\mathbf x_1$$은 화소 단위의 거리가 아니다. 이 값을 $$r$$, 두 직선 $$\mathbf l_2=F\mathbf x_1$$과 $$\mathbf l_1=F^{\top}\mathbf x_2$$의 앞 두 성분의 제곱합을 각각 $$\alpha$$와 $$\beta$$라고 쓴다. 두 점의 좌표 4개를 조금 움직일 때 $$r$$의 변화는 1차로 근사할 수 있고, 기울기의 제곱은 $$\alpha+\beta$$이다. 제약을 만족시키기 위해 좌표를 움직여야 하는 가장 짧은 거리가 Sampson 거리이다.

$$d=\frac{r}{\sqrt{\alpha+\beta}}$$

앞 절의 $$\mathbf p^{\top}N\mathbf p$$를 풀어 쓰면 $$\sum(\alpha+\beta)$$이다. 앞의 방법은 이 값의 평균으로 나누고 Sampson 거리는 점마다 자기 값으로 나누는 것이 다르다. $$F$$의 자유도가 7이므로 Sampson 거리의 제곱합을 최소로 하는 추정의 오차는 $$\sigma\sqrt{7/n}$$이고, 잡음이 있는 점에서 잰 잔차는 $$\sigma\sqrt{1-7/n}$$이다. 잡음이 0.5화소이고 200쌍이면 식은 0.094와 0.491, 측정은 0.094와 0.488이다.

직접 잰 점과 직선의 거리는 둘째 영상에서 $$r/\sqrt\alpha$$, 첫째 영상에서 $$r/\sqrt\beta$$이다. 두 거리와 Sampson 거리의 관계는 다음과 같다.

$$\begin{gathered}\max\left(\frac{r^2}\alpha,\frac{r^2}\beta\right)=d^2\,\frac{\alpha+\beta}{\min(\alpha,\beta)}\ge2d^2\\[4pt]\frac{r^2}\alpha+\frac{r^2}\beta=d^2\,\frac{(\alpha+\beta)^2}{\alpha\beta}\ge4d^2\end{gathered}$$

OpenCV 4.10의 코드를 읽어 보면 `findFundamentalMat`의 RANSAC은 두 거리 가운데 큰 값을 기준과 비교하고, `findEssentialMat`은 Sampson 거리를 쓴다. 잡음의 표준편차가 1화소일 때 맞는 대응의 95%가 들어오는 거리는 방 장면에서 Sampson 거리로 1.94화소, 큰 쪽의 거리로 2.95화소이다. 두 함수에 같은 기준을 넣으면 앞의 함수가 맞는 대응을 더 많이 버린다.

`FM_RANSAC`은 7점으로 만든 행렬 가운데 가장 좋은 것을 그대로 반환하고, 남은 대응으로 다시 계산하지 않는다. 방의 두 영상에서 [SIFT](/영상처리/2024/11/10/SIFT/)로 찾은 174쌍 가운데 맞는 대응은 88쌍이다. 기준 1화소로 구한 행렬의 오차는 1.32화소이고, 남은 대응으로 8점 알고리즘을 다시 풀면 0.77, 그 결과로 대응을 다시 고르고 Sampson 거리를 최소로 하면 0.63화소가 된다.

잡음 때문에 8점 알고리즘의 결과는 rank가 3이다. 특이값 분해에서 가장 작은 특이값을 0으로 바꾸어 rank를 2로 만든다. 옆으로 움직인 쌍에서는 오차가 0.199에서 0.196으로 거의 같고, 앞으로 움직인 쌍에서는 0.313에서 0.236으로 줄었다. Epipole이 영상 안에 있으면 선들이 한 점에서 만나야 한다는 조건이 더 중요하기 때문이라고 본다. 이 계산도 정규화한 좌표에서 해야 한다. 화소 좌표에서 하면 오차가 오히려 커진다.

## 카메라의 자세

$$K$$를 알면 $$E=K^{\top}FK$$에서 두 카메라의 상대 자세를 구할 수 있다. $$EE^{\top}=[\mathbf t]_\times[\mathbf t]_\times^{\top}=b^2I-\mathbf t\mathbf t^{\top}$$이므로 $$E$$의 특이값은 $$b$$, $$b$$, 0이다. 특이값 분해를 $$E=U\operatorname{diag}(b,b,0)V^{\top}$$로 쓰고 $$U$$와 $$V$$의 행렬식은 1로 맞춘다. 셋째 열 $$\mathbf u_3$$은 $$E^{\top}$$가 0으로 보내는 방향이므로 $$\mathbf t$$의 방향이다.

$$\begin{gathered}\mathbf t=\pm b\,\mathbf u_3,\qquad R=UWV^{\top}\ \text{또는}\ UW^{\top}V^{\top}\\[4pt]W=\begin{pmatrix}0&-1&0\\1&0&0\\0&0&1\end{pmatrix}\end{gathered}$$

$$[\mathbf u_3]_\times=U[\mathbf e_z]_\times U^{\top}$$를 넣고 곱하면 $$[\mathbf e_z]_\times W^{\top}=\operatorname{diag}(1,1,0)$$이 되어 $$E$$가 다시 나온다. $$\mathbf e_z$$는 셋째 성분만 1인 벡터이다. $$W$$를 쓰면 부호만 바뀌는데, $$F$$의 배율과 함께 부호도 정해지지 않으므로 둘 다 답이다. 두 회전은 $$\mathbf t$$를 축으로 180도 다르다. 네 가지 답 가운데 점이 두 카메라의 앞에 놓이는 것은 하나이다. 방 장면에서 계산한 비율은 다음과 같다.

| 회전 | 방향 | 첫째 카메라 앞 | 둘째 카메라 앞 | 둘 다 |
|---|---|---|---|---|
| 맞음 | 맞음 | 100% | 100% | 100% |
| 맞음 | 반대 | 0% | 0% | 0% |
| 180도 다름 | 맞음 | 64% | 36% | 0% |
| 180도 다름 | 반대 | 36% | 64% | 0% |

기선의 길이 $$b$$는 알 수 없다. 장면과 기선을 함께 2배로 늘려도 영상이 같기 때문이다. 방향의 정확도는 기선에 따라 달라진다. 방향이 틀리면 대응점은 틀린 각에 $$b/Z$$를 곱한 만큼 epipolar 선에서 벗어난다. 회전이 틀렸을 때 벗어나는 거리는 $$b$$와 관계가 없다. 화각 60도, 깊이 3~8m, 200쌍, 잡음 0.5화소에서 계산한 표준편차는 다음과 같다.

| 기선 (m) | 0.05 | 0.1 | 0.2 | 0.4 | 0.8 |
|---|---|---|---|---|---|
| 회전 (도) | 0.06 | 0.06 | 0.06 | 0.06 | 0.06 |
| 방향 (도) | 2.2 | 1.1 | 0.56 | 0.28 | 0.14 |

기선이 짧은 두 프레임에서도 회전은 정확하게 구할 수 있지만 이동 방향은 믿기 어렵다. OpenCV의 `recoverPose`에는 문제가 하나 더 있다. 네 답을 고를 때 깊이가 기선의 50배를 넘는 점은 세지 않는 것이 기본값이다. 기선이 5cm이면 3m 거리의 점도 60배이므로 모든 점이 빠지고, 네 답의 점수가 모두 0이 되어 첫째 답이 그대로 나온다. 뒤의 코드에서 확인한다.

## 평면이 많은 장면

점이 모두 한 평면 위에 있으면 $$\mathbf x_2$$는 $$H\mathbf x_1$$의 상수배이다. 아무 벡터 $$\mathbf c$$를 골라 $$F=[\mathbf c]_\times H$$로 두어도 $$\mathbf x_2^{\top}[\mathbf c]_\times H\mathbf x_1=0$$이 되므로 $$F$$를 하나로 정할 수 없다. $$\mathbf a_i$$를 모은 행렬의 0에 가까운 특이값은 하나가 아니라 세 개이다. 벽에 있는 100쌍의 특이값은 30.1, 19.4, …, 3.0, 0.03, 0.02, 0이다. 액자가 벽에서 4cm 나와 있어서 두 값은 정확히 0이 아니다. 카메라가 제자리에서 회전만 한 경우에도 같은 일이 생긴다.

평면 밖의 점이 있으면 $$\mathbf c$$가 정해진다. 점 하나가 조건 $$\mathbf c\cdot(H\mathbf x_1\times\mathbf x_2)=0$$을 하나 주고, $$\mathbf c$$의 자유도는 배율을 빼면 2이므로 두 점이면 된다. 벽의 점과 벽 밖의 점을 섞어 200쌍을 만들고 잡음 0.5화소를 넣었다. 틀린 대응은 없다.

{% include plot.html src="epipolar/plane" w=736 h=290 mw=350 mh=300 alt="벽에서 벗어난 점의 수에 따른 오차의 중앙값. 모든 대응으로 8점 알고리즘을 풀면 벗어난 점이 2개만 있어도 0.6화소이다. FM_RANSAC은 16개까지 60화소를 넘고 32개에서 1.8화소가 된다. USAC_DEFAULT는 8점 알고리즘과 비슷하다" text="100번 반복한 중앙값이고 세로축은 로그 눈금이다. 오차는 벽과 벽 밖의 모든 점에서 쟀다." %}

모든 대응을 쓰면 벗어난 점이 2개만 있어도 오차가 0.6화소이다. RANSAC은 16개가 있어도 64화소이다. 7점을 뽑을 때 벗어난 점이 2개 이상 들어갈 확률은 10%이고, 나머지 표본에서는 $$\mathbf c$$가 잡음으로 정해진다. 그런 행렬도 벽의 점은 모두 맞히므로 맞는 비율이 84%로 높게 나온다. RANSAC은 이 비율로 필요한 횟수를 계산해 20번 만에 멈춘다.

Chum 외(2005)의 DEGENSAC은 표본의 5점 이상이 homography 하나를 따르는지 검사하고, 그런 경우 homography를 고정한 다음 나머지 대응에서 두 점을 뽑아 $$F$$를 다시 만든다. OpenCV의 `USAC_DEFAULT`에도 이 과정이 들어 있다. 바닥이나 벽, 도로가 넓게 보이는 영상에서는 `FM_RANSAC` 대신 이 방법을 쓰는 것이 낫다.

## 코드

8점 알고리즘, Sampson 거리, 자세의 분해를 NumPy로 구현하고 OpenCV 4.10과 비교했다. 무작위 장면 50개의 중앙값이고, 마지막 두 줄은 기선이 5cm일 때 `recoverPose`가 틀린 자세를 반환한 횟수이다.

```python
import cv2
import numpy as np


def hom(p):
    return np.c_[p, np.ones(len(p))]


def normalizer(p):
    """평균은 0, 중심까지의 평균 거리는 루트 2가 되게 하는 행렬"""
    c = p.mean(0)
    s = np.sqrt(2) / np.linalg.norm(p - c, axis=1).mean()
    return np.array([[s, 0, -s * c[0]], [0, s, -s * c[1]], [0, 0, 1]])


def eight_point(p1, p2, normalize=True):
    T1 = normalizer(p1) if normalize else np.eye(3)
    T2 = normalizer(p2) if normalize else np.eye(3)
    a, b = hom(p1) @ T1.T, hom(p2) @ T2.T
    A = (b[:, :, None] * a[:, None]).reshape(-1, 9)
    F = np.linalg.svd(A)[2][-1].reshape(3, 3)
    U, s, Vt = np.linalg.svd(F)
    return T2.T @ U @ np.diag([s[0], s[1], 0]) @ Vt @ T1


def sampson(F, p1, p2):
    l2, l1 = hom(p1) @ F.T, hom(p2) @ F
    r = (hom(p2) * l2).sum(1)
    g = (l2[:, :2] ** 2).sum(1) + (l1[:, :2] ** 2).sum(1)
    return r / np.sqrt(g)


def pose(E, x1, x2):
    """네 해 가운데 점들이 두 카메라 앞에 가장 많이 있는 것을 고른다"""
    U, _, Vt = np.linalg.svd(E)
    U, Vt = U * np.linalg.det(U), Vt * np.linalg.det(Vt)
    W = np.array([[0, -1, 0], [1, 0, 0], [0, 0, 1.]])
    found = []
    for R in (U @ W @ Vt, U @ W.T @ Vt):
        for t in (U[:, 2], -U[:, 2]):
            y = x1 @ R.T                    # z2 x2 = z1 y + t
            c = np.cross(y, x2)
            z1 = (np.cross(x2, t) * c).sum(1)
            z2 = (np.cross(y, t) * c).sum(1)
            found.append((int(((z1 > 0) & (z2 > 0)).sum()), R, t))
    return max(found, key=lambda s: s[0])


def scene(rng, base, near=3, far=8, n=200):
    """두 카메라로 본 점 n개. 첫째 카메라에서 깊이가 near~far(m)이다"""
    R = cv2.Rodrigues(rng.normal(0, .15, 3))[0]
    t = rng.normal(0, 1, 3) * [1, 1, .3]
    t /= np.linalg.norm(t)
    p1 = rng.uniform(0, [736, 520], (n, 2))
    z = 1 / rng.uniform(1 / far, 1 / near, (n, 1))
    q = ((hom(p1) @ Ki.T * z) @ R.T + base * t) @ K.T
    return p1, q[:, :2] / q[:, 2:], R, t


def error(R, t, Rh, th):
    """회전의 오차와 이동 방향의 오차 (도)"""
    c = np.clip([(np.trace(Rh @ R.T) - 1) / 2, th.ravel() @ t], -1, 1)
    return np.rad2deg(np.arccos(c))


K = np.array([[612, 0, 367.5], [0, 612, 259.5], [0, 0, 1]])
Ki = np.linalg.inv(K)
rng = np.random.default_rng(0)
out = []
for _ in range(50):                         # 기선 1.5m, 잡음 1화소
    p1, p2, R, t = scene(rng, 1.5)
    a, b = (p + rng.normal(0, 1, p.shape) for p in (p1, p2))
    Fs = (eight_point(a, b, False), eight_point(a, b),
          cv2.findFundamentalMat(a, b, cv2.FM_8POINT)[0])
    d = [np.sqrt(np.mean(sampson(F, p1, p2) ** 2)) for F in Fs]
    count, Rh, th = pose(K.T @ Fs[1] @ K, hom(a) @ Ki.T, hom(b) @ Ki.T)
    out.append([*d, count, *error(R, t, Rh, th)])
m = np.round(np.median(out, 0), 3)
print('오차(화소): 정규화 없음', m[0], ' 정규화', m[1], ' OpenCV', m[2])
print('앞에 있는 점', int(m[3]), ' 오차(도): 회전', m[4], ' 방향', m[5])

for limit in (50, 1000):                    # 기선 5cm, 잡음 없음
    rng, wrong, counts = np.random.default_rng(1), 0, []
    for _ in range(100):
        p1, p2, R, t = scene(rng, .05)
        E = K.T @ eight_point(p1, p2) @ K
        n, Rh, th, *_ = cv2.recoverPose(E, p1, p2, K, distanceThresh=limit)
        counts.append(n)
        wrong += error(R, t, Rh, th).max() > 1
    print('distanceThresh', limit, ' 센 점', int(np.median(counts)),
          ' 틀린 자세', wrong, '/ 100')
```

```
오차(화소): 정규화 없음 0.427  정규화 0.209  OpenCV 0.209
앞에 있는 점 200  오차(도): 회전 0.116  방향 0.236
distanceThresh 50  센 점 0  틀린 자세 78 / 100
distanceThresh 1000  센 점 200  틀린 자세 0 / 100
```

직접 구현한 결과는 OpenCV와 같다. 이 장면은 점의 깊이가 고르게 흩어져 있어서 정규화의 차이가 2배로, 방 장면보다 작다. `recoverPose`는 기본값에서 점을 하나도 세지 않았고 100번 가운데 78번 틀린 자세를 반환했다. 첫째 답을 그대로 쓰면 넷 중 하나만 맞으므로 예상한 정도이다. 반환값의 첫째인 점의 수를 확인하고, 기선이 짧으면 `distanceThresh`를 키워야 한다.

## 모델을 만들 때

여러 시점의 영상을 쓰는 신경망에서는 다른 영상의 모든 위치 대신 epipolar 선 근처만 보는 attention을 쓰기도 한다(He 외, 2020). 자세의 오차가 있을 때 선 근처를 얼마나 넓게 보아야 하는지 계산했다.

ImageNet으로 학습한 ResNet-50에서 stride 8인 특징을 뽑고, 첫째 영상의 위치마다 둘째 영상에서 코사인 유사도가 가장 큰 위치를 찾았다. 정답에서 12화소 안이면 맞은 것으로 셌다. 5,980개 위치를 모두 비교하면 49.7%가 맞는다. 선에서 8화소 안의 178개만 비교하면 70.2%이다.

{% include plot.html src="epipolar/nn" w=736 h=290 mw=350 mh=310 alt="회전의 오차에 따라 맞게 찾은 비율. 선에서 8화소 안만 비교하면 오차가 없을 때 70%이고 1.8도에서 전체를 비교한 50%보다 낮아진다. 16화소는 2.9도, 32화소는 4.9도에서 낮아진다" text="회전축을 무작위로 바꾸며 14번 측정한 평균이다." %}

회전이 $$\delta$$만큼 틀리면 epipolar 선은 최대 $$f\delta$$만큼 움직인다. $$f$$는 화소 단위의 초점 거리이다. 이 영상에서는 1도에 10.7화소이다. 선에서 $$\rho$$ 안을 비교할 때 견딜 수 있는 오차는 $$\rho/f$$이고, 8, 16, 32화소에서 0.75도, 1.5도, 3.0도이다. 곡선이 내려가기 시작하는 위치와 같다. 범위를 32화소로 넓히면 오차가 없을 때의 비율이 61%로 낮아진다. 데이터의 자세 오차를 먼저 재고 그에 맞는 범위를 정하는 것이 좋다.

학습할 때 두 영상을 따로 자르거나 크기를 바꾸면 $$F$$도 바꿔야 한다. 좌표가 $$A_1\mathbf x_1$$과 $$A_2\mathbf x_2$$로 바뀌면 새 행렬은 $$A_2^{-\top}FA_1^{-1}$$이다.

## 정리

- 두 영상의 대응점은 $$\mathbf x_2^{\top}F\mathbf x_1=0$$을 만족한다. 자유도는 7이고, 추정의 한계는 $$\sigma\sqrt{7/n}$$이다.
- 8점 알고리즘은 좌표를 정규화하고 계산한다. 정규화하지 않은 결과의 오차는 $$\sigma^2$$에 비례하는 치우침이고 점을 늘려도 줄지 않는다.
- 기준값의 의미는 함수마다 다르다. RANSAC의 결과는 남은 대응으로 다시 계산해서 쓴다.
- 평면이 넓은 장면에서는 퇴화를 검사하는 방법을 쓴다.
- 이동 방향의 오차는 기선의 길이에 반비례한다. 기선이 짧으면 `recoverPose`가 센 점의 수를 확인한다.

## 참고 문헌

- H. C. Longuet-Higgins, "A Computer Algorithm for Reconstructing a Scene from Two Projections," Nature, vol. 293, pp. 133-135, 1981.
- R. I. Hartley, "In Defense of the Eight-Point Algorithm," IEEE Transactions on Pattern Analysis and Machine Intelligence, vol. 19, no. 6, pp. 580-593, 1997.
- W. Chojnacki, M. J. Brooks, A. van den Hengel, D. Gawley, "Revisiting Hartley's Normalized Eight-Point Algorithm," IEEE Transactions on Pattern Analysis and Machine Intelligence, vol. 25, no. 9, pp. 1172-1177, 2003.
- O. Chum, T. Werner, J. Matas, "Two-View Geometry Estimation Unaffected by a Dominant Plane," CVPR, pp. 772-779, 2005.
- Y. He, R. Yan, K. Fragkiadaki, S.-I. Yu, "Epipolar Transformers," CVPR, 2020.
