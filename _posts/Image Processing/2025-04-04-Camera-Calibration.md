---
layout: post
title: "[영상처리] 카메라 보정"
date: 2025-04-04 12:22:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Camera Calibration
  - Lens Distortion
excerpt: "체커보드의 homography에서 초점 거리를 구하는 식을 유도하고, 실제 사진 13장으로 보정 결과의 오차를 계산했다. 재투영 오차가 같은데도 초점 거리와 영상 구석의 왜곡이 달라지는 이유와 판을 찍는 방법을 정리했다."
math: true
redirect_from:
  - /영상처리/2026/04/01/Camera-Calibration/
---

## 소개

영상의 좌표로 물체의 크기나 방향을 계산하려면 카메라의 초점 거리와 렌즈의 왜곡을 알아야 한다. 이 값을 구하는 과정을 카메라 보정이라고 하고, 보통 체커보드를 여러 방향에서 찍은 사진을 사용한다. [OpenCV 저장소](https://github.com/opencv/opencv/tree/4.x/samples/data)에 있는 체커보드 사진 13장으로 보정하고, 그 결과로 왜곡을 없앤 영상을 만들었다.

{% include plot.html src="calibration/hook" w=736 h=214 mw=350 mh=420 alt="체커보드 원본 사진과 왜곡을 없앤 결과 두 가지. 체커보드의 모습은 같지만 계수를 세 개 쓴 결과는 영상의 네 모서리가 안쪽에 있다" text="체커보드를 찍은 원본과 왜곡을 없앤 두 결과이다. 주황색 선은 \( k_1,k_2 \)를 쓴 결과의 테두리이다. 사진: OpenCV" %}

두 결과는 왜곡을 나타내는 계수의 수만 다르다. OpenCV의 기본 설정은 $$k_3$$까지 구한다. 체커보드의 코너에서 잰 재투영 오차는 두 결과 모두 0.2화소이고 체커보드의 모습도 같다. 그러나 영상의 왼쪽 위 모서리가 옮겨진 위치는 32화소 다르다.

이 글에서는 체커보드의 homography에서 초점 거리를 구하는 식을 유도하고, 보정 결과의 오차를 계산한다. 확인한 내용은 다음과 같다.

1. 재투영 오차가 작아도 보정이 정확한 것은 아니다. 13장에서 3장을 고르는 286가지로 보정하면 재투영 오차는 모두 0.22화소보다 작지만 초점 거리는 520화소에서 573화소까지 다르다.
2. 초점 거리의 표준편차는 체커보드의 기울기 $$\theta$$가 작을 때 $$1/\sin^2\theta$$에 비례한다. 기울기가 10도이면 45도일 때의 5.5배이다.
3. 체커보드가 지나가지 않은 곳의 왜곡은 정해지지 않는다. 판을 영상의 구석까지 옮긴 모의실험에서는 구석의 오차가 20.6화소에서 0.4화소로 줄었다.
4. OpenCV의 `undistortPoints`는 기본값으로 5번만 반복해 왜곡을 없앤다. 왜곡이 강한 렌즈에서는 구석에 10화소의 오차가 남을 수 있다.

## 카메라 모델

카메라 좌표계의 점 $$(X,Y,Z)$$를 $$Z$$로 나눈 $$x=X/Z$$, $$y=Y/Z$$를 정규화 좌표라고 한다. 화소의 좌표 $$(u,v)$$는 정규화 좌표에 초점 거리를 곱하고 영상의 중심을 더한 것이다.

$$\begin{gathered}\begin{bmatrix}u\\v\\1\end{bmatrix}=K\begin{bmatrix}x\\y\\1\end{bmatrix}\\[6pt]K=\begin{bmatrix}f_x&0&c_x\\0&f_y&c_y\\0&0&1\end{bmatrix}\end{gathered}$$

$$f_x$$와 $$f_y$$는 초점 거리를 화소의 크기로 나눈 값이라 단위가 화소이다. 가로가 $$W$$화소인 영상의 화각은 $$2\arctan(W/2f_x)$$이다. 위의 사진은 $$W=640$$이고 $$f_x=533$$이므로 62도이다.

실제 렌즈에서는 중심에서 멀어질수록 점의 위치가 이 식에서 벗어난다. 이 차이는 보통 Brown의 모델로 나타낸다. 정규화 좌표에 중심에서의 거리 $$r=\sqrt{x^2+y^2}$$의 다항식을 곱하고, 렌즈와 센서의 축이 어긋나서 생기는 $$p_1$$, $$p_2$$ 항을 더한다.

$$\begin{aligned}g&=1+k_1r^2+k_2r^4+k_3r^6\\[4pt]x_d&=x\,g+2p_1xy+p_2(r^2+2x^2)\\[4pt]y_d&=y\,g+p_1(r^2+2y^2)+2p_2xy\end{aligned}$$

화소의 좌표는 $$(x,y)$$ 대신 $$(x_d,y_d)$$에 $$K$$를 곱해서 구한다. $$k_1\lt0$$이면 먼 점이 중심 쪽으로 옮겨져 직선이 바깥쪽으로 휘어 보인다. 소개의 원본에서 체커보드의 가장자리가 휜 것이 이 경우이다. 왜곡 계수는 정규화 좌표에 대한 값이므로 영상의 크기를 바꿔도 변하지 않는다.

## 체커보드로 구하기

체커보드에 붙인 좌표계에서 판 위의 점은 $$(X,Y,0)$$이다. 판의 자세를 회전 행렬 $$R=[\mathbf r_1\;\mathbf r_2\;\mathbf r_3]$$과 이동 $$\mathbf t$$로 나타내면 $$\mathbf r_3$$에 곱해지는 값이 0이므로 판과 영상은 homography로 연결된다. $$\lambda$$는 임의의 상수이다.

$$H=\lambda K\begin{bmatrix}\mathbf r_1&\mathbf r_2&\mathbf t\end{bmatrix}$$

$$H$$는 [Homography와 RANSAC](/영상처리/2025/02/02/Homography-and-RANSAC/)에서 유도한 방법으로 사진마다 구한다. Zhang은 2000년에 $$\mathbf r_1$$과 $$\mathbf r_2$$가 서로 수직이고 길이가 같다는 조건으로 $$K$$를 구하는 방법을 발표했다. $$H$$의 첫 두 열을 $$\mathbf h_1$$, $$\mathbf h_2$$라고 하면 두 벡터에 $$K^{-1}$$을 곱한 것이 $$\mathbf r_1$$, $$\mathbf r_2$$에 비례하므로 다음 두 식이 나온다.

$$\begin{gathered}B=K^{-\top}K^{-1}\\[4pt]\mathbf h_1^{\top}B\,\mathbf h_2=0\\[4pt]\mathbf h_1^{\top}B\,\mathbf h_1=\mathbf h_2^{\top}B\,\mathbf h_2\end{gathered}$$

$$K$$를 대입하면 대칭 행렬 $$B$$의 원소는 다음과 같다.

$$\begin{gathered}B_{11}=\frac1{f_x^2},\quad B_{22}=\frac1{f_y^2},\quad B_{12}=0\\[4pt]B_{13}=-\frac{c_x}{f_x^2},\quad B_{23}=-\frac{c_y}{f_y^2}\\[4pt]B_{33}=\frac{c_x^2}{f_x^2}+\frac{c_y^2}{f_y^2}+1\end{gathered}$$

두 조건은 $$B$$의 원소에 대한 1차식이다. 상수배를 제외하면 미지수가 4개이므로 방향이 다른 사진이 2장 이상 있으면 풀 수 있다. 사진이 더 많으면 DLT와 같이 가장 작은 특이값의 특이벡터를 쓴다. 이렇게 구한 $$B$$에는 알 수 없는 배율 $$s$$가 곱해져 있다. 배율의 영향이 없는 비를 먼저 계산하면 $$K$$의 원소가 차례로 나온다.

$$\begin{gathered}c_x=-\frac{B_{13}}{B_{11}},\quad c_y=-\frac{B_{23}}{B_{22}}\\[4pt]s=B_{33}-\frac{B_{13}^2}{B_{11}}-\frac{B_{23}^2}{B_{22}}\\[4pt]f_x=\sqrt{\frac s{B_{11}}},\quad f_y=\sqrt{\frac s{B_{22}}}\end{gathered}$$

판을 평행하게 옮겨 찍은 사진은 $$\mathbf r_1$$과 $$\mathbf r_2$$가 같아서 같은 식을 다시 만든다. 위치만 다른 사진은 이 계산에 도움이 되지 않는다.

이 방법은 왜곡이 없다고 가정한다. 소개의 카메라와 같은 왜곡을 넣고 기울기가 10도인 사진 10장을 만들어 계산하면 초점 거리의 중앙값이 410화소로, 참값 533화소와 크게 다르다. 기울기가 5도이면 35%의 실험에서 근호 안이 음수가 되어 실패했다. 왜곡이 없으면 두 경우 모두 중앙값이 533화소 또는 534화소이다. 그래서 이 값은 시작점으로만 쓰고, 모든 값을 함께 조정해 재투영 오차를 줄인다. 판의 점 $$\mathbf X_j$$를 추정한 값으로 투영한 위치를 $$\hat{\mathbf q}_{ij}$$, $$i$$번째 사진에서 찾은 코너를 $$\mathbf q_{ij}$$라고 하면 줄이는 값은 다음과 같다.

$$E=\sum_{i=1}^{M}\sum_{j=1}^{n}\left\Vert\mathbf q_{ij}-\hat{\mathbf q}_{ij}\right\Vert^2$$

사진이 $$M$$장이고 왜곡 계수를 $$k_1,k_2,p_1,p_2$$로 두면 미지수는 $$8+6M$$개이다. 소개의 13장에서는 좌표 1404개로 86개의 값을 구한다. OpenCV는 점마다의 거리를 제곱해 평균하고 제곱근을 취한 값을 반환한다. 코너의 오차가 좌표마다 표준편차 $$\sigma$$인 잡음이면 이 값은 다음과 같다.

$$\sqrt{\frac E{nM}}=\sqrt2\,\sigma\sqrt{1-\frac{8+6M}{2nM}}$$

왜곡을 넣지 않으면 1.55화소이던 재투영 오차가 네 계수를 넣으면 0.196화소로 줄어든다. 식으로 계산하면 코너의 오차는 좌표마다 0.14화소이다. 추정한 값의 표준편차는 $$\sigma^2(J^{\top}J)^{-1}$$의 대각선에서 구한다. $$J$$는 미지수를 조금씩 바꿨을 때 투영한 좌표가 바뀌는 정도를 모은 행렬이고, OpenCV에서는 `calibrateCameraExtended`가 이 값을 반환한다.

| | 값 | 표준편차 |
|---|---|---|
| $$f_x$$ | 533.1 | 0.41 |
| $$f_y$$ | 533.2 | 0.44 |
| $$c_x$$ | 342.5 | 0.46 |
| $$c_y$$ | 233.9 | 0.51 |
| $$k_1$$ | -0.290 | 0.002 |
| $$k_2$$ | 0.100 | 0.008 |

## 초점 거리의 오차

재투영 오차는 보정에 쓴 점에서 잰 값이라 $$K$$가 정확한지 알려 주지 않는다. 13장 가운데 3장을 고르는 286가지와 7장을 고른 281가지로 각각 보정했다.

{% include plot.html src="calibration/subset" w=736 h=300 mw=350 mh=300 alt="사진 묶음마다 보정한 재투영 오차와 초점 거리. 사진 3장으로 구한 초점 거리는 재투영 오차와 관계없이 520화소에서 573화소까지 퍼져 있고, 7장으로 구한 값은 530화소에서 535화소 사이에 모여 있다" text="점 하나가 사진 묶음 하나로 보정한 결과이다. 점선은 13장을 모두 쓴 533.1화소이다." %}

3장으로 보정한 결과의 재투영 오차는 0.15화소에서 0.21화소로 13장을 모두 쓴 것과 비슷하다. 그러나 초점 거리는 520화소에서 573화소까지 퍼져 있고, 그 오차와 재투영 오차의 상관 계수는 0.14이다. 7장을 쓰면 초점 거리가 모두 530화소에서 535화소 사이에 있다.

어떤 사진이 초점 거리를 정하는지 보기 위해, 영상의 중심에 놓인 판을 세로축으로 $$\theta$$만큼 기울인 경우를 계산한다. 판까지의 거리를 $$D$$라고 하고 $$f_x=f_y=f$$, $$c_x=c_y=0$$으로 두면 homography는 다음과 같다.

$$\begin{aligned}H&=\frac1D\begin{bmatrix}f\cos\theta&0&0\\0&f&0\\\sin\theta&0&D\end{bmatrix}\\[4pt]&=\begin{bmatrix}a&0&0\\0&b&0\\c&0&1\end{bmatrix}\end{aligned}$$

$$a$$는 가로 배율, $$b$$는 세로 배율이고 $$c$$는 판의 먼 쪽이 작아 보이는 정도이다. $$B$$에 대한 둘째 조건은 $$a^2/f^2+c^2=b^2/f^2$$이 되므로 초점 거리는 다음과 같다.

$$f=\frac{\sqrt{b^2-a^2}}c$$

판이 영상면과 평행하면 $$a=b$$이고 $$c=0$$이라 $$f$$를 정할 수 없다. 초점 거리와 판까지의 거리를 함께 2배로 바꾼 카메라가 같은 영상을 만들기 때문이다. $$a$$, $$b$$, $$c$$에 작은 오차가 있을 때 $$f$$의 상대 오차는 다음과 같다.

$$\frac{\delta f}f=\frac{b\,\delta b-a\,\delta a}{b^2-a^2}-\frac{\delta c}c$$

$$b^2-a^2=b^2\sin^2\theta$$이고 $$c=\sin\theta/D$$이다. 기울기가 작으면 분모에 $$\sin^2\theta$$이 있는 첫 항이 커지므로, 기울기를 절반으로 줄이면 오차가 4배가 된다.

{% include plot.html src="calibration/tilt" w=736 h=300 mw=350 mh=300 alt="체커보드의 기울기에 따른 초점 거리의 표준편차. 5도에서 6.7화소, 10도에서 1.9화소, 20도에서 0.7화소, 45도에서 0.36화소이고 그 뒤로는 거의 같다" text="사진은 10장이고 코너에는 좌표마다 표준편차가 0.1화소인 잡음을 넣었다." %}

공분산으로 계산한 표준편차는 200번씩 보정한 결과와 같고, 기울기가 10도보다 작을 때는 $$1/\sin^2\theta$$을 따른다. 기울기가 10도이면 2.0화소, 20도이면 0.70화소, 45도이면 0.36화소이다. Zhang의 모의실험에서도 45도 근처의 결과가 가장 좋았다. 실제로는 기울기가 커질수록 판이 좁게 보여서 코너를 찾는 정확도가 떨어진다.

표준편차는 재투영 오차보다 정확도를 잘 나타낸다. 앞의 286가지에서 초점 거리의 표준편차가 1화소보다 작았던 69가지는 13장을 모두 쓴 결과와의 차이가 RMS로 1.4화소이고, 5화소보다 컸던 10가지는 19.6화소이다.

그래도 실제 차이는 표준편차로 예상한 것보다 크다. 13장에서 6장씩 두 묶음을 골라 따로 보정하는 실험을 150번 했을 때, 두 결과의 차이는 초점 거리에서 예상의 1.4배, $$c_x$$에서 3.3배였다. 표준편차의 식은 판이 완전한 평면이고 코너의 오차가 서로 독립이라고 가정한다.

Strobl과 Hirzinger는 2011년에 판이 평면이 아니어도 되도록 판 위의 점의 위치까지 함께 추정하는 방법을 제안했고, OpenCV에는 `calibrateCameraRO`로 들어 있다. 이 방법을 쓰면 재투영 오차가 0.196화소에서 0.128화소로 줄어든다. 사진 7장으로 추정한 판의 모양을 나머지 6장에 써도 오차가 0.190화소에서 0.152화소로 줄었으므로, 판이 평면이 아니라는 뜻으로 볼 수 있다. 추정한 점은 평면에서 한 칸의 1.1%까지 벗어나 있다. 한 칸이 30mm라면 0.3mm이다. 이 정도의 차이로 $$c_y$$가 4.6화소 바뀌었는데, 표준편차 0.51화소의 9배이다.

## 렌즈 왜곡의 오차

왜곡 계수를 몇 개 쓸지는 보정에 쓰지 않은 사진으로 확인할 수 있다. 13장에서 9장을 골라 보정하고, 남겨 둔 4장에서는 판의 자세만 구해 재투영 오차를 쟀다. 300번 반복한 결과의 중앙값을 화소로 정리했다. 첫 행을 제외하고 모두 $$p_1$$, $$p_2$$를 함께 구했다.

| 왜곡 계수 | 보정한 사진 | 남겨 둔 사진 |
|---|---|---|
| 없음 | 1.53 | 1.62 |
| $$k_1$$ | 0.206 | 0.215 |
| $$k_1,k_2$$ | 0.196 | 0.199 |
| $$k_1,k_2,k_3$$ | 0.196 | 0.199 |
| 유리식 | 0.194 | 0.203 |

유리식은 다항식 두 개의 비로 왜곡을 나타내는 `CALIB_RATIONAL_MODEL`이고 $$k$$가 6개이다. 계수를 이만큼 늘리면 보정한 사진의 오차는 줄지만 남겨 둔 사진의 오차는 커진다. $$k_3$$을 넣은 결과와 뺀 결과는 이 실험으로 구분할 수 없다.

{% include plot.html src="calibration/models" w=736 h=300 mw=350 mh=300 alt="영상 중심에서의 거리에 따라 왜곡 보정으로 옮겨지는 거리. 세 모델은 279화소까지 거의 같고, 체커보드가 없는 바깥에서 갈라져 400화소 근처에서 60화소부터 160화소 이상까지 달라진다" text="13장으로 구한 세 모델이 왼쪽 위 모서리 방향의 점을 옮기는 거리이다." %}

두 결과는 판이 있는 범위에서 0.25화소 이내로 같고 그 바깥에서 갈라진다. 13장에서 가장 먼 코너는 중심에서 279화소 떨어져 있고, 영상의 네 모서리는 378화소에서 421화소 떨어져 있다. 영상 넓이의 25%가 279화소보다 바깥에 있다. 남겨 둔 사진에도 이 범위의 코너가 없어서 어느 쪽이 맞는지 알 수 없다. $$k_1$$만 쓴 모델은 397화소보다 먼 점을 나타내지도 못한다. 이 거리부터는 $$r$$이 커져도 $$r_d$$가 커지지 않는다.

판의 자세 13개를 그대로 사용한 모의실험에서 4장의 판만 영상의 네 구석 쪽으로 옮겼다. 코너에는 실제 사진과 같은 0.14화소의 잡음을 넣고 200번씩 보정했다. 왼쪽 위 모서리에서 구한 오차의 중앙값은 다음과 같다.

| 왜곡 계수 | 원래 위치 | 4장을 옮김 |
|---|---|---|
| $$k_1,k_2$$ | 2.1 | 0.39 |
| $$k_1,k_2,k_3$$ | 20.6 | 0.42 |

초점 거리의 표준편차는 네 경우 모두 0.42화소에서 0.45화소 사이로 거의 같다. 초점 거리는 판을 기울인 사진이 정하고, 왜곡은 판이 영상의 구석에 있는 사진이 정한다.

다항식으로 잘 맞지 않는 렌즈도 있다. Schöps 등은 2020년에 스마트폰 카메라를 계수가 몇 개인 모델로 보정하면 위치에 따라 일정한 형태의 오차가 남는다는 것을 보이고, 영상의 위치마다 방향을 저장하는 모델을 제안했다.

## 왜곡의 역변환

왜곡을 없앤 영상을 만들 때는 출력 화소의 $$(x,y)$$를 알고 있으므로, 왜곡식으로 $$(x_d,y_d)$$를 계산해 원본의 값을 읽으면 된다. 검출한 점이나 상자의 좌표를 옮길 때는 반대로 $$(x_d,y_d)$$에서 $$(x,y)$$를 구해야 한다. 고차 방정식이라 간단한 해가 없어서 OpenCV는 다음 계산을 반복한다. 여기서는 $$p_1$$, $$p_2$$를 생략했다.

$$r\leftarrow\frac{r_d}{g(r)}$$

해 근처에서 오차는 한 번 반복할 때마다 우변의 미분만큼 곱해진다. 해에서는 $$r_d=r\,g(r)$$이므로 다음과 같이 정리된다.

$$\begin{aligned}\frac d{dr}\frac{r_d}{g(r)}&=-\frac{r_d\,g'(r)}{g(r)^2}\\[4pt]&=-\frac{r\,g'(r)}{g(r)}\\[4pt]&=1-\frac{g(r)+r\,g'(r)}{g(r)}\\[4pt]&=1-\frac{dr_d/dr}{r_d/r}\end{aligned}$$

$$dr_d/dr$$는 왜곡이 반지름 방향으로 곱하는 배율이고 $$r_d/r$$는 원둘레 방향으로 곱하는 배율이다. 왜곡이 약하면 두 배율이 비슷해서 빠르게 수렴한다. 반지름 방향의 배율이 0에 가까워지면 식의 값이 1에 가까워져 수렴하지 않는다. $$k_1$$만 있을 때 이 위치는 $$r=1/\sqrt{3\vert k_1\vert}$$이고, 앞에서 $$k_1$$만 쓴 모델이 나타내지 못한 범위가 시작되는 곳이다.

소개의 카메라는 영상의 모서리에서 이 값이 0.24이다. `undistortPoints`의 기본값인 5번을 반복하면 0.09화소의 오차가 남는다. $$k_1=-0.35$$, $$k_2=0.05$$인 렌즈에서는 같은 위치의 값이 0.65이고, 5번 반복한 뒤의 오차가 9.9화소이다. 왜곡이 강한 카메라에서는 반복을 끝내는 조건(`criteria`)을 직접 지정해야 한다.

## 구현

Zhang의 식으로 시작점을 구하고 SciPy의 `least_squares`로 모든 값을 조정했다. 참값을 아는 카메라로 체커보드의 코너를 만들어 비교한다. 마지막 부분은 왜곡의 역변환을 5번과 20번 반복한 오차이다.

```python
import cv2
import numpy as np
from scipy.optimize import least_squares

board = np.mgrid[0:9, 0:6].T.reshape(-1, 2) - [4.0, 2.5]

def project(camera, pose, points=board):
    fx, fy, cx, cy, k1, k2 = camera
    R = cv2.Rodrigues(pose[:3])[0]
    X = points @ R[:, :2].T + pose[3:]
    x = X[:, :2] / X[:, 2:]
    r2 = (x ** 2).sum(1, keepdims=True)
    return x * (1 + k1 * r2 + k2 * r2 ** 2) * [fx, fy] + [cx, cy]

def closed_form(Hs):
    v = lambda p, q: np.array([p[0] * q[0], p[1] * q[1],
                               p[0] * q[2] + p[2] * q[0],
                               p[1] * q[2] + p[2] * q[1], p[2] * q[2]])
    V = []
    for H in Hs:
        h1, h2 = H[:, 0], H[:, 1]
        V += [v(h1, h2), v(h1, h1) - v(h2, h2)]
    b11, b22, b13, b23, b33 = np.linalg.svd(np.array(V))[2][-1]
    cx, cy = -b13 / b11, -b23 / b22
    s = b33 - b13 ** 2 / b11 - b23 ** 2 / b22
    return np.sqrt(s / b11), np.sqrt(s / b22), cx, cy

def pose_from(K, H):
    A = np.linalg.inv(K) @ H
    A *= 2 * np.sign(A[2, 2]) / np.linalg.norm(A[:, :2], axis=0).sum()
    r1, r2, t = A.T
    U, _, Vt = np.linalg.svd(np.c_[r1, r2, np.cross(r1, r2)])
    return np.r_[cv2.Rodrigues(U @ Vt)[0].ravel(), t]

def calibrate(images, size=(640, 480)):
    s, (w, h) = 2 / sum(size), size
    N = np.array([[s, 0, -s * w / 2], [0, s, -s * h / 2], [0, 0, 1]])
    Hs = [N @ cv2.findHomography(board, q)[0] for q in images]
    fx, fy, cx, cy = closed_form([H / np.linalg.norm(H) for H in Hs])
    K = np.array([[fx, 0, cx], [0, fy, cy], [0, 0, 1]])
    poses = [pose_from(K, H) for H in Hs]
    K = np.linalg.inv(N) @ K
    start = np.r_[K[0, 0], K[1, 1], K[0, 2], K[1, 2], 0, 0]

    def residual(p):
        views = p[6:].reshape(-1, 6)
        return np.concatenate([(project(p[:6], v) - q).ravel()
                               for v, q in zip(views, images)])

    r = least_squares(residual, np.r_[start, np.ravel(poses)], x_scale="jac")
    n = r.fun.size
    sigma = np.sqrt((r.fun ** 2).sum() / (n - r.x.size))
    std = sigma * np.sqrt(np.diag(np.linalg.inv(r.jac.T @ r.jac)))
    return start, r.x, std, np.sqrt((r.fun ** 2).sum() / (n / 2))

def take(camera, tilt, count, rng, noise=0.1):
    images = []
    for _ in range(count):
        a, b = rng.uniform(0, 2 * np.pi), rng.uniform(-0.5, 0.5)
        tilted = cv2.Rodrigues(np.array([np.cos(a), np.sin(a), 0]) * tilt)[0]
        spin = cv2.Rodrigues(np.array([0, 0, b]))[0]
        t = [rng.uniform(-2.5, 2.5), rng.uniform(-1.7, 1.7), 14]
        pose = np.r_[cv2.Rodrigues(tilted @ spin)[0].ravel(), t]
        q = project(camera, pose)
        images.append(q + rng.normal(0, noise, q.shape))
    return images

np.set_printoptions(precision=2, suppress=True)
camera = np.array([533, 533, 342, 234, -0.29, 0.10])
rng = np.random.default_rng(0)
images = take(camera, np.radians(30), 10, rng)
start, found, std, rms = calibrate(images)
print("true       ", camera)
print("closed form", start)
print("refined    ", found[:6], f"rms {rms:.3f} px")
print("std        ", std[:6])
o = [np.c_[board, np.zeros(54)].astype(np.float32)] * 10
flags = cv2.CALIB_ZERO_TANGENT_DIST | cv2.CALIB_FIX_K3
rms, K, d = cv2.calibrateCamera(o, [q.astype(np.float32) for q in images],
                                (640, 480), None, None, flags=flags)[:3]
print("OpenCV     ", np.r_[K[0, 0], K[1, 1], K[:2, 2], d.ravel()[:2]],
      f"rms {rms:.3f} px")
for tilt in (10, 20, 45):
    images = take(camera, np.radians(tilt), 10, rng)
    _, found, std, rms = calibrate(images)
    print(f"tilt {tilt}: focal length {found[0]:.2f} +- {std[0]:.2f},"
          f" rms {rms:.3f} px")

def undistort(y, k1, k2, count):
    x = y
    for _ in range(count):
        r2 = (x ** 2).sum(-1, keepdims=True)
        x = y / (1 + k1 * r2 + k2 * r2 ** 2)
    return x

for k1, k2, r in ((-0.29, 0.10, 0.95), (-0.35, 0.05, 0.95)):
    x = np.array([[r, 0.0]])
    y = x * (1 + k1 * r ** 2 + k2 * r ** 4)
    radial, tangential = 1 + 3 * k1 * r ** 2 + 5 * k2 * r ** 4, y[0, 0] / r
    error = [abs(undistort(y, k1, k2, n) - x).max() * 533 for n in (5, 20)]
    print(f"rate {1 - radial / tangential:.2f}:"
          f" {error[0]:.3f} px after 5, {error[1]:.3f} px after 20")
```

```
true        [533.   533.   342.   234.    -0.29   0.1 ]
closed form [514.4  525.58 333.58 218.35   0.     0.  ]
refined     [532.72 532.84 341.48 233.62  -0.29   0.1 ] rms 0.137 px
std         [0.41 0.37 0.57 0.43 0.   0.01]
OpenCV      [532.72 532.84 341.48 233.62  -0.29   0.1 ] rms 0.137 px
tilt 10: focal length 528.74 +- 2.13, rms 0.138 px
tilt 20: focal length 532.73 +- 0.61, rms 0.139 px
tilt 45: focal length 533.43 +- 0.30, rms 0.135 px
rate 0.24: 0.086 px after 5, 0.000 px after 20
rate 0.65: 9.880 px after 5, 0.014 px after 20
```

조정한 결과는 OpenCV와 같고, 참값과의 차이는 표준편차보다 작다. 기울기가 10도인 사진에서는 재투영 오차가 같은데도 초점 거리가 4.3화소 틀렸다.

## 모델을 만들 때 주의할 점

입력 영상의 크기를 바꾸거나 자르면 $$K$$도 함께 바꿔야 한다. 크기를 $$\alpha$$배로 바꿀 때는 [보간과 리사이즈](/영상처리/2023/06/21/Interpolation-and-Resizing/)의 규칙대로 화소의 중심을 맞춘다.

$$\begin{gathered}f'=\alpha\,f\\[4pt]c'=\alpha\left(c+\tfrac12\right)-\tfrac12\end{gathered}$$

왼쪽에서 $$x_0$$화소를 잘라내면 $$c_x$$에서 $$x_0$$을 뺀다. 좌우를 뒤집으면 $$c_x$$는 $$W-1-c_x$$가 되고 $$p_2$$의 부호가 바뀐다. 나머지 왜곡 계수는 그대로 쓴다. 3차원 점을 특징 맵에 투영하는 모델에서 $$c'=\alpha\,c$$로 계산하면 8분의 1 특징 맵에서 0.44화소 어긋난다. 소개의 카메라에서는 방향이 0.38도 틀린 것이고 10m 앞에서 6.6cm이다. 32분의 1 특징 맵에서는 1.67도, 29cm가 된다.

크기를 바꾸는 augmentation은 초점 거리를 바꾼다. 초점 거리와 물체까지의 거리가 함께 2배가 되면 정면의 물체는 같은 크기로 보이므로, 사진 한 장에서 거리를 출력하는 모델은 $$f$$를 모르면 정답을 정할 수 없다. Metric3D는 학습 영상을 초점 거리가 같은 카메라로 찍은 것처럼 변환해서 여러 카메라의 데이터를 함께 학습했다. 보정이 틀리면 거리도 같은 비율로 틀린다. 앞에서 573화소로 나온 결과를 쓰면 10m 앞의 물체가 10.75m로 계산된다.

왜곡을 없앤 영상은 구석이 확대된다. 소개의 카메라에서는 모서리가 반지름 방향으로 1.6배, 원둘레 방향으로 1.2배 커지므로, 반지름 방향에는 0.31 cycle/화소보다 높은 주파수가 없다. 원본 영상으로 학습한 모델에 넣으면 구석의 물체가 더 흐리게 보인다.

상자의 좌표를 옮길 때 두 모서리만 옮기면 안 된다. 왼쪽 위가 $$(440,20)$$, 오른쪽 아래가 $$(620,200)$$인 상자는 영상의 구석에 가까운 오른쪽 위 모서리가 가장 많이 움직인다. 두 점만 옮긴 상자는 실제 범위보다 위쪽이 20화소, 오른쪽이 18화소 좁다. 테두리에서 여러 점을 골라 옮긴 뒤 최솟값과 최댓값을 구해야 한다.

## 정리

방향이 다른 체커보드의 homography에서 $$K$$를 구하고, 재투영 오차를 줄이면서 왜곡까지 함께 추정한다. 재투영 오차는 보정에 쓴 점에서만 잰 값이므로, 초점 거리의 표준편차와 코너가 놓인 범위를 함께 확인해야 한다. 판을 20도 이상 기울인 사진과 영상의 구석까지 판이 닿는 사진이 모두 필요하다.

## 참고 문헌

- Z. Zhang, A Flexible New Technique for Camera Calibration, IEEE Transactions on Pattern Analysis and Machine Intelligence 22(11), 1330-1334, 2000
- D. C. Brown, Close-Range Camera Calibration, Photogrammetric Engineering 37(8), 855-866, 1971
- K. H. Strobl, G. Hirzinger, More Accurate Pinhole Camera Calibration with Imperfect Planar Target, ICCV Workshops, 2011
- T. Schöps, V. Larsson, M. Pollefeys, T. Sattler, [Why Having 10,000 Parameters in Your Camera Model is Better Than Twelve](https://arxiv.org/abs/1912.02908), CVPR, 2020
- W. Yin, C. Zhang, H. Chen, Z. Cai, G. Yu, K. Wang, X. Chen, C. Shen, [Metric3D: Towards Zero-shot Metric 3D Prediction from A Single Image](https://arxiv.org/abs/2307.10984), ICCV, 2023
