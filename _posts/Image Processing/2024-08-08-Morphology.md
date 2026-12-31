---
layout: post
title: "[영상처리] Morphology 연산"
date: 2024-08-08 08:49:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Binary Image
  - Morphology
  - Opening
  - Boundary IoU
excerpt: "침식과 팽창이 짝을 이루는 조건 하나에서 opening과 closing의 성질을 유도했다. 팽창할 때 경계가 움직이는 평균 거리와 모서리에서 잃는 면적을 식으로 구하고, 무작위 잡음에는 median filter가 더 낫다는 것도 확인했다."
math: true
---

## 소개

영상을 이진화하면 잡음으로 생긴 점과 물체 안의 구멍, 물체 사이를 가늘게 잇는 부분이 남는다. Morphology 연산은 kernel이라고 부르는 작은 도형을 영상 위에서 움직이면서, 도형이 물체 안에 들어가는지 또는 물체와 겹치는지로 화소를 바꾼다. Serra의 책이 이론을 정리했고, 정의와 증명은 Haralick, Sternberg, Zhuang의 논문을 따랐다.

{% include plot.html src="morphology/hook" w=736 h=215 mw=350 mh=400 alt="잡음이 섞인 나무의 이진 영상과 3×3 opening, closing, closing 뒤 opening. Opening은 배경의 점을 없애지만 나무도 성기게 만들고, closing은 나무를 채우지만 배경의 점을 키운다" text="잡음을 넣은 나무 사진을 이진화하고 3×3 kernel을 적용했다." %}

함수 이름만 알고 순서와 크기를 바꿔 가며 쓰기 쉬운데, 각 연산이 무엇을 남기고 얼마나 바꾸는지는 식으로 나온다. 정리한 내용은 다음과 같다.

1. 침식과 팽창은 한 가지 조건으로 짝을 이룬다. Opening과 closing의 성질은 모두 이 조건에서 나온다.
2. 볼록한 kernel로 팽창하면 경계가 평균적으로 kernel의 둘레를 $$2\pi$$로 나눈 만큼 움직인다. 3×3 사각형은 1.27화소, 십자는 0.90화소이다.
3. 원판으로 opening을 하면 각도가 30도인 끝은 반지름의 2.9배만큼 짧아진다.
4. 무작위로 흩어진 잡음에는 opening과 closing보다 median filter가 훨씬 낫다.
5. 지름이 10화소인 물체는 경계가 1화소만 밀려도 IoU가 0.7 정도로 떨어진다.

## 침식과 팽창

물체에 속한 화소의 위치를 모은 집합을 $$A$$, kernel에 속한 위치를 모은 집합을 $$B$$라고 한다. $$B_x$$는 $$B$$를 $$x$$만큼 옮긴 것이다. 팽창과 침식은 다음과 같이 정의한다.

$$\begin{aligned}A\oplus B&=\{a+b\mid a\in A,\ b\in B\}\\[4pt]A\ominus B&=\{x\mid B_x\subseteq A\}\end{aligned}$$

팽창은 물체의 모든 화소에 kernel을 놓고 덮인 곳을 모은 것이고, 침식은 kernel이 물체 안에 완전히 들어가는 위치만 모은 것이다. 두 연산은 다음 조건으로 이어진다. $$C$$는 임의의 집합이다.

$$A\oplus B\subseteq C\iff A\subseteq C\ominus B$$

왼쪽은 모든 $$a$$와 $$b$$에 대해 $$a+b$$가 $$C$$에 속한다는 뜻이다. $$a$$를 고정하고 읽으면 $$B_a\subseteq C$$이고, 침식의 정의에 따라 $$a\in C\ominus B$$이다. 그래서 오른쪽과 같은 말이다.

## Opening과 closing

침식한 다음 팽창하는 것이 opening, 순서를 바꾼 것이 closing이다.

$$\begin{aligned}A\circ B&=(A\ominus B)\oplus B\\[4pt]A\bullet B&=(A\oplus B)\ominus B\end{aligned}$$

위의 조건에서 $$A$$ 자리에 $$A\ominus B$$를, $$C$$ 자리에 $$A$$를 넣는다. 오른쪽이 $$A\ominus B\subseteq A\ominus B$$로 항상 참이므로 왼쪽도 참이다.

$$(A\ominus B)\oplus B\subseteq A$$

Opening은 물체를 늘리지 않는다. 마찬가지로 $$C=A\oplus B$$를 넣으면 $$A\subseteq A\bullet B$$를 얻는다.

침식은 $$B_x\subseteq A$$인 위치 $$x$$를 모으고, 팽창은 그 위치마다 $$B$$를 놓는다. 따라서 opening의 결과는 물체 안에 들어가는 모든 $$B_x$$를 합친 것이다.

$$A\circ B=\bigcup\{B_x\mid B_x\subseteq A\}$$

{% include plot.html src="morphology/fit" w=736 h=215 mw=350 mh=400 alt="나무의 이진 영상을 반지름 2, 5, 9인 원판으로 opening한 결과. 반지름이 커질수록 원판이 들어가는 굵은 부분만 원판 모양으로 남는다" text="원판이 들어가는 자리만 남아서 결과가 원판을 이어 붙인 모양이 된다." %}

폭이 원판의 지름보다 좁은 가지는 없어지고 넓은 곳만 남는다. 그래서 opening은 폭을 기준으로 물체를 고르는 연산으로 볼 수 있다.

같은 kernel로 두 번 해도 결과가 달라지지 않는다. $$X=A\ominus B$$라고 하면 $$X\subseteq(X\oplus B)\ominus B$$이므로 $$A\ominus B\subseteq(A\circ B)\ominus B$$이다. 한편 $$A\circ B\subseteq A$$이므로 반대쪽 포함 관계도 성립한다. 두 침식이 같으니 다시 팽창한 결과도 같다.

$$(A\circ B)\circ B=A\circ B$$

OpenCV의 `morphologyEx`에서 `iterations=3`은 opening을 세 번 하는 것이 아니다. 침식을 세 번 한 다음 팽창을 세 번 하므로, 더 큰 kernel로 한 번 하는 opening이다.

## 큰 kernel 나누기

팽창은 덧셈이므로 순서대로 나눠서 할 수 있다.

$$(A\oplus B_1)\oplus B_2=A\oplus(B_1\oplus B_2)$$

$$n\times n$$ 사각형은 가로 한 줄과 세로 한 줄의 팽창이다. 화소마다 $$n^2-1$$번 비교하던 것이 $$2(n-1)$$번으로 줄어든다. 같은 식에서 3×3을 $$k$$번 반복하면 한 변이 $$2k+1$$인 사각형이 된다. 원판은 3×3 kernel만 반복해서는 만들 수 없다. 사각형과 십자를 번갈아 쓰면 팔각형까지는 만들 수 있다.

{% include plot.html src="morphology/shape" w=736 h=215 mw=350 mh=400 alt="원판을 네 가지 방법으로 팽창한 결과. 3×3 사각형을 10번 반복하면 둥근 사각형, 십자를 반복하면 마름모에 가까운 모양, 번갈아 쓰면 팔각형, 원판 kernel을 쓰면 원판이 된다" text="반지름 20인 원판을 팽창했다. 밝은 부분이 늘어난 곳이다." %}

## 경계가 움직이는 거리

볼록한 물체를 볼록한 $$B$$로 팽창하면, 방향 $$\theta$$를 바라보는 경계는 $$B$$가 그 방향으로 뻗은 거리 $$h_B(\theta)$$만큼 밖으로 움직인다. 볼록한 도형에서 $$h_B$$를 한 바퀴 적분한 값은 둘레 $$P_B$$이다. 그래서 모든 방향의 평균은 다음과 같다.

$$\frac1{2\pi}\int_0^{2\pi}h_B(\theta)\,d\theta=\frac{P_B}{2\pi}$$

3×3 사각형은 화소의 중심을 이으면 한 변이 2인 정사각형이므로 둘레가 8이고 평균 1.27화소이다. 십자는 한 변이 $$\sqrt2$$인 마름모이므로 0.90화소이다. 반지름 200인 원판을 팽창해서 늘어난 면적으로 확인했다.

| 10번 팽창 | 식 | 측정 |
|:--|--:|--:|
| 3×3 사각형 | 12.73 | 12.68 |
| 3×3 십자 | 9.00 | 8.95 |
| 번갈아 | 10.87 | 10.86 |
| 반지름 10 원판, 한 번 | 10.00 | 9.90 |

$$k$$번 팽창한 물체의 면적은 대략 물체의 둘레에 이 거리를 곱한 만큼 커진다. 결함의 면적을 재는 과정에 팽창이나 침식이 들어 있으면 이 값을 빼고 더해야 한다. 둘레가 $$P$$인 볼록한 물체를 반지름 $$r$$인 원판으로 팽창할 때는 정확한 식이 있다.

$$\vert A\oplus B\vert=\vert A\vert+Pr+\pi r^2$$

## 모서리에서 잃는 면적

원판으로 opening을 하면 볼록한 물체의 완만한 경계는 움직이지 않고, 원판이 들어가지 못하는 모서리가 깎인다. 각도가 $$\varphi$$인 모서리에 반지름 $$r$$인 원판을 끝까지 밀어 넣으면 원판의 중심은 꼭짓점에서 $$r/\sin(\varphi/2)$$만큼 떨어진다. 끝이 짧아지는 길이는 여기에서 $$r$$을 뺀 값이다.

$$r\left(\frac1{\sin(\varphi/2)}-1\right)$$

잃는 면적은 꼭짓점과 두 접점, 원판의 중심이 만드는 사각형에서 부채꼴을 뺀 값이다.

$$r^2\left(\cot\frac\varphi2-\frac{\pi-\varphi}2\right)$$

직각이면 $$0.215r^2$$이고 끝은 $$0.41r$$ 짧아진다. 30도이면 면적은 $$2.42r^2$$, 길이는 $$2.86r$$로 훨씬 크다. $$r=30$$인 원판으로 30도 쐐기를 opening하면 식은 2,181화소와 85.9화소이고, 측정값은 2,188화소와 86화소였다. 끝이 날카로운 결함의 길이를 잴 때 opening을 먼저 하면 길이가 크게 줄어든다.

## 잡음을 없앨 때

배경의 화소가 확률 $$p$$로 뒤집혀 있다고 두면, 3×3 opening 뒤에도 남으려면 이웃한 9개가 모두 뒤집혀야 한다. 배경의 잡음은 거의 완전히 없어진다. 문제는 물체 안의 구멍이다. 구멍 하나는 그대로이지만, 가까운 구멍 둘 사이에 kernel이 들어갈 자리가 없으면 그 사이의 화소까지 함께 지워진다. $$p=0.1$$이면 물체의 19.7%가 사라졌다.

Opening 다음에 closing을 하면 배경은 깨끗하고 물체의 구멍은 일부만 채워진다. 순서를 바꾸면 물체는 채워지지만 배경의 점이 서로 이어져서 남는다. 어느 순서든 한쪽의 오류가 남는다. 평평한 물체와 배경에 잡음을 넣고 더 나쁜 쪽의 오류를 쟀다.

| 방법 | 5% | 10% | 20% |
|:--|--:|--:|--:|
| 3×3 opening, closing | 0.44% | 6.0% | 43% |
| 5×5 opening, closing | 5.7% | 48% | 95% |
| 3×3 median | 0.003% | 0.09% | 2.0% |

표의 첫 줄은 처음에 넣은 잡음의 비율이다. 5×5가 3×3보다 나쁘다. Kernel이 클수록 구멍을 피해서 들어갈 자리가 적기 때문이다. 이진 영상의 [median filter](/영상처리/2023/05/19/Median-Filter/)는 9개 중 많은 쪽을 고르는 다수결이다. 5개 이상이 뒤집혀야 틀리므로 오류가 훨씬 적다.

$$\sum_{j=5}^{9}\binom9jp^j(1-p)^{9-j}$$

$$p=0.1$$에서 0.089%이고 측정값과 같다. 맨 위의 나무에서도 잡음이 없을 때의 결과와 비교한 IoU가 closing 뒤 opening은 0.763, 3×3 median은 0.844였다. Morphology 연산은 무작위 잡음을 없애는 용도보다 폭과 모양으로 골라내는 용도에 맞는다.

## OpenCV에서 확인할 점

- `MORPH_ELLIPSE`는 원판이 아니다. 5×5는 각 행의 화소가 1, 5, 5, 5, 1개이고 열은 3, 3, 5, 3, 3개이다. 5부터 31까지 홀수 크기를 모두 만들어 봤는데 전부 가로와 세로가 달랐다. 영상을 90도 돌리면 결과가 바뀐다는 뜻이다. 3×3은 십자와 같다. 방향에 따라 달라지면 안 될 때는 $$x^2+y^2\le r^2$$으로 직접 만든다.
- 크기가 짝수인 kernel로 opening을 하면 결과가 1화소 밀린다. 침식과 팽창에서 같은 중심을 쓰는데, 정의대로 하려면 팽창할 때 중심을 뒤집어야 한다. 밀린 결과는 원래 물체에 포함되지도 않는다.
- 영상 밖을 다루는 방법이 라이브러리마다 다르다. 모두 1인 40×40 영상에 5×5 closing을 하면 OpenCV는 그대로 1,600화소이고, SciPy의 `binary_closing`은 가장자리가 지워져 1,296화소가 된다. SciPy의 침식이 영상 밖을 배경으로 보기 때문이다. `binary_dilation`과 `binary_erosion`을 따로 부르고 침식에만 `border_value=1`을 주면 OpenCV와 같아진다.

## 코드

정의대로 구현해서 앞의 성질을 확인했다. Kernel은 대칭이 아닌 모양을 썼다. 마지막은 짝수 kernel에서 밀리는 현상과 고치는 방법이다.

```python
import cv2
import numpy as np

def shift(A, dy, dx):
    """A를 (dy, dx)만큼 옮긴다. 밖에서 들어오는 곳은 0"""
    H, W = A.shape
    out = np.zeros_like(A)
    y0, y1 = max(dy, 0), min(H + dy, H)
    x0, x1 = max(dx, 0), min(W + dx, W)
    out[y0:y1, x0:x1] = A[y0 - dy:y1 - dy, x0 - dx:x1 - dx]
    return out

def dilate(A, B):                         # B는 (dy, dx)의 목록
    return np.any([shift(A, *b) for b in B], 0)

def erode(A, B):                          # 영상 밖은 물체로 본다
    return ~np.any([shift(~A, -dy, -dx) for dy, dx in B], 0)

opening = lambda A, B: dilate(erode(A, B), B)
closing = lambda A, B: erode(dilate(A, B), B)

rng = np.random.default_rng(0)
A = cv2.GaussianBlur(rng.random((200, 200)), (0, 0), 2) > .5
C = cv2.GaussianBlur(rng.random((200, 200)), (0, 0), 2) > .3
L = [(0, 0), (0, 1), (1, 1), (2, 1)]      # 대칭이 아닌 kernel
o, c = opening(A, L), closing(A, L)
inside = lambda X, Y: not (X & ~Y).any()
print('opening ⊆ A ⊆ closing', inside(o, A), inside(A, c))
print('두 번 해도 같다', (opening(o, L) == o).all(),
      (closing(c, L) == c)[5:-5, 5:-5].all())
print('짝을 이루는 조건', inside(dilate(A, L), C), inside(A, erode(C, L)))

row, col = [(0, x) for x in range(-3, 4)], [(y, 0) for y in range(-3, 4)]
box = [(y, x) for y in range(-3, 4) for x in range(-3, 4)]
print('7x7 = 가로 7 + 세로 7',
      (dilate(A, box) == dilate(dilate(A, row), col)).all())

# 짝수 크기의 kernel을 쓴 OpenCV의 opening
S, k = np.zeros((40, 40), np.uint8), np.ones((4, 4), np.uint8)
S[10:30, 10:30] = 1
a = cv2.morphologyEx(S, cv2.MORPH_OPEN, k)
b = cv2.dilate(cv2.erode(S, k), k, anchor=(1, 1))   # 뒤집은 위치
for name, v in ('morphologyEx', a), ('anchor를 뒤집음', b):
    print(f'{name}: 10~29행이던 사각형이 {np.nonzero(v.any(1))[0].min()}'
          f'~{np.nonzero(v.any(1))[0].max()}행')
```

```
opening ⊆ A ⊆ closing True True
두 번 해도 같다 True True
짝을 이루는 조건 True True
7x7 = 가로 7 + 세로 7 True
morphologyEx: 10~29행이던 사각형이 11~30행
anchor를 뒤집음: 10~29행이던 사각형이 10~29행
```

## Mask를 다룰 때

사각형 kernel의 팽창은 max pooling이다. `max_pool2d(m, 3, stride=1, padding=1)`이 3×3 팽창이고, 부호를 바꿔 넣고 다시 바꾸면 침식이다. 정답 mask의 경계를 넓히거나 빼는 일을 GPU에서 할 때 편하다.

Mask의 경계가 1화소 어긋나는 것이 평가에 주는 영향은 물체의 크기에 따라 다르다. 반지름 $$R$$인 원판의 경계가 $$r$$만큼 밖으로 밀리면 IoU는 다음과 같다.

$$\mathrm{IoU}=\left(\frac R{R+r}\right)^2$$

{% include plot.html src="morphology/iou" w=736 h=280 mw=350 mh=290 alt="물체의 지름에 따른 IoU 그래프. 지름 10화소에서 1화소 밀리면 약 0.7, 3화소 밀리면 약 0.4이고 지름 200화소에서는 모두 0.94 이상이다" text="선은 식이고 점은 화소로 그린 원판에서 잰 값이다." %}

지름이 10화소인 결함은 경계를 1화소 넓게 칠하기만 해도 IoU가 식으로 0.69, 화소로 그린 원판에서 0.71이다. 사람이 그리는 경계도 1화소쯤은 달라질 수 있으므로, 작은 결함을 IoU 0.75로 평가하면 모델이 아니라 라벨의 오차를 재는 결과가 되기 쉽다. 반대로 지름 200화소에서는 0.98이라 경계의 품질이 거의 드러나지 않는다. Cheng 등의 Boundary IoU는 큰 물체의 이런 문제를 줄이려고 경계에서 거리 $$d$$ 안에 있는 화소만 비교한다. 물체에서 침식한 결과를 뺀 띠를 두 mask에서 각각 만들어 IoU를 계산하는 것이고, 논문은 영상 대각선의 2%를 $$d$$로 썼다.

예측한 mask에 opening을 적용하는 후처리는 폭이 kernel보다 좁은 진짜 결함도 지운다. 긁힘처럼 가늘고 긴 결함이 있다면 폭 대신 넓이나 길이로 거르는 편이 맞다.

## 정리

Opening은 kernel이 들어가는 자리를 합친 것이고, 그래서 폭이 좁은 부분과 날카로운 끝이 사라진다. 팽창한 만큼의 면적은 둘레로 계산할 수 있다. 무작위 잡음에는 median filter를 쓰고, 구조의 폭이 기준일 때 morphology 연산을 쓴다.

## 참고 문헌

- J. Serra, Image Analysis and Mathematical Morphology, Academic Press, 1982
- R. M. Haralick, S. R. Sternberg, X. Zhuang, Image Analysis Using Mathematical Morphology, IEEE Transactions on Pattern Analysis and Machine Intelligence 9(4), 532-550, 1987
- B. Cheng, R. Girshick, P. Dollár, A. C. Berg, A. Kirillov, Boundary IoU: Improving Object-Centric Image Segmentation Evaluation, CVPR, 2021
