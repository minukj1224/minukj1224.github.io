---
layout: post
title: "[영상처리] Seam Carving"
date: 2026-06-25 23:45:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Segmentation
  - Seam Carving
  - Dynamic Programming
  - Image Resizing
excerpt: "Seam carving은 이웃과 차이가 작은 화소를 한 행에 하나씩 골라 지워서 영상의 폭을 줄인다. 가장 싼 경로를 찾는 점화식과 forward energy를 유도하고, 물체를 얼마나 남길 수 있는지 상한을 구해 COCO 영상에서 확인했다."
math: true
---

사진의 폭을 줄이는 방법은 보통 두 가지다. [보간으로 축소](/영상처리/2023/06/21/Interpolation-and-Resizing/)하면 물체의 비율이 바뀌고, 잘라 내면 가장자리가 없어진다. Seam carving은 눈에 덜 띄는 화소만 골라서 지운다 (Avidan과 Shamir, 2007).

{% include plot.html src="seam-carving/hook" w=736 h=345 mw=350 mh=180 alt="눈밭의 나무 사진을 축소와 seam carving으로 줄인 결과" text="폭을 480에서 288로 줄였다. 축소하면 나무의 폭도 0.6배가 되고, seam carving에서는 그대로다." %}

나무의 화소 1,356개는 seam carving으로 192줄을 지운 뒤에도 모두 남았다. 하늘과 눈밭이 넓기 때문이다. 물체가 크거나 배경이 복잡하면 결과가 달라진다. 이 글에서 구한 내용은 다음과 같다.

1. 지울 경로는 행을 한 번 훑는 동적 계획법으로 찾는다. 480×480 영상에서 가능한 경로는 $$10^{231}$$개다.
2. 지운 뒤에 새로 생기는 이웃 차이를 비용으로 쓰면, 기울기를 쓸 때보다 새로 생기는 차이가 40% 넘게 줄어든다.
3. 물체를 남길 수 있는 비율에는 상한이 있다. 물체의 행마다의 폭만 알면 계산된다.
4. Seam은 물체를 구별해서 피하는 것이 아니다. 잡음이 1.2배 차이 나는 두 영역이 있으면 90%가 잡음이 작은 쪽을 지난다.

## 가장 싼 경로

세로 seam은 행마다 화소를 하나씩 고른 경로다. 행 $$y$$에서 고른 열을 $$s_y$$라고 쓰면 이웃한 행끼리 한 칸 넘게 떨어지지 않는다.

$$ \vert s_y - s_{y-1} \vert \le 1 \tag{1} $$

행마다 하나씩 지우므로 영상은 계속 직사각형이고, 식 (1) 때문에 위아래 화소가 두 칸 이상 어긋나지 않는다. 경로의 수는 가장자리를 무시하면 $$W \cdot 3^{H-1}$$이다. 폭과 높이가 480일 때 정확히 세면 $$10^{231.2}$$이다.

화소 $$(y,x)$$를 지우는 비용을 $$e_{y,x}$$라고 하고, 맨 위에서 $$(y,x)$$까지 오는 가장 싼 비용을 $$M_{y,x}$$라고 쓴다. $$(y,x)$$로 올 수 있는 곳은 바로 위의 세 화소뿐이다. 어느 화소를 거치든 그 화소까지는 가장 싸게 와야 한다.

$$ M_{y,x} = e_{y,x} + \min_{\vert d \vert \le 1} M_{y-1,\,x+d} \tag{2} $$

마지막 행에서 가장 작은 값을 찾고, 행마다 고른 $$d$$를 따라 올라가면 seam이 나온다. 계산은 화소마다 비교 두 번이다. 5×6 난수 영상 30장에서 모든 경로를 직접 세어 비교했더니 가장 작은 비용이 모두 같았다.

원래 방법은 $$e$$로 기울기의 크기 $$\vert \partial_x I \vert + \vert \partial_y I \vert$$를 쓴다. 변화가 적은 곳을 먼저 지운다는 뜻이다.

## Forward energy

기울기는 지우기 전의 영상에서 잰 값이다. 그런데 화소를 지우면 떨어져 있던 화소가 새로 이웃이 되고, 눈에 보이는 것은 그 사이의 차이다. 지운 뒤에 생길 차이를 비용으로 쓰는 것이 forward energy다 (Rubinstein 외, 2008).

{% include plot.html src="seam-carving/cases" w=736 h=190 mw=350 mh=100 alt="Seam의 방향에 따라 새로 이웃이 되는 화소" text="주황색이 지우는 화소이고 화살표가 새로 이웃이 되는 쌍이다. 비스듬히 내려오면 위아래로도 한 쌍이 더 생긴다." %}

지울 화소 $$(y,x)$$의 왼쪽, 오른쪽, 위쪽 이웃의 값을 $$l$$, $$r$$, $$u$$라고 쓴다. 화소를 지우면 $$l$$과 $$r$$이 만난다. 왼쪽 위에서 왔다면 윗행에서 지운 화소는 $$(y-1,x-1)$$이다. 그 오른쪽에 있던 $$u$$가 한 칸 왼쪽으로 오면서 $$l$$의 바로 위에 놓인다. 오른쪽 위에서 왔다면 $$u$$가 $$r$$의 바로 위에 놓인다. 바로 위, 왼쪽 위, 오른쪽 위에서 올 때의 비용은 다음과 같다.

$$ \begin{aligned} C_U &= \vert r - l \vert \\[4pt] C_L &= \vert r - l \vert + \vert u - l \vert \\[4pt] C_R &= \vert r - l \vert + \vert u - r \vert \end{aligned} \tag{3} $$

비용이 오는 방향에 따라 다르므로 점화식의 최솟값 안으로 들어간다.

$$ M_{y,x} = \min \begin{cases} M_{y-1,\,x-1} + C_L \\[2pt] M_{y-1,\,x} + C_U \\[2pt] M_{y-1,\,x+1} + C_R \end{cases} \tag{4} $$

이 비용은 어림값이 아니다. 이웃한 화소의 차이를 모두 더한 총변동을 $$V$$, seam과 함께 없어지는 차이의 합을 $$R$$, 식 (4)의 비용을 $$C$$라고 하면 다음 식이 성립한다.

$$ V_{\text{after}} = V_{\text{before}} - R + C \tag{5} $$

정수로 채운 40×60 난수 영상 50장에서 지우기 전과 뒤의 총변동으로 $$C$$를 구했더니 식 (4)의 값과 모두 같았다. 두 사진에서 192줄을 지우는 동안 새로 생긴 차이를 더한 값은 다음과 같다. 세 색의 차이를 모두 더했다.

| 사진 | 기울기 | Forward energy |
|---|---|---|
| 나무 | 378,000 | 220,000 |
| 고양이 | 615,000 | 352,000 |

Forward energy로 고른 seam은 새로 만드는 차이가 42~43% 적다. 고양이 사진에서는 모양에서도 차이가 난다.

{% include plot.html src="seam-carving/cat" w=736 h=320 mw=350 mh=620 alt="고양이 사진의 폭을 네 가지 방법으로 줄인 결과" text="폭을 480에서 288로 줄였다. 기울기 에너지는 얼굴의 오른쪽을 깎아 냈고, forward energy는 고르게 줄였다. 마지막은 고양이 마스크에 큰 비용을 더한 것이다." %}

식 (5)는 가장자리 열을 지나는 seam에는 맞지 않는다. 가장자리 화소는 옆에 이웃이 하나뿐이라서 지워도 새로 생기는 쌍이 없다. 비용을 0으로 두면 모든 seam이 가장자리를 똑바로 내려가고, seam carving은 잘라 내기와 같아진다. 그래서 이 글에서는 가장자리에서 바로 안쪽 화소와의 차이를 비용으로 썼다. 두 사진에서 가장자리를 지난 화소는 전체의 2~3%다.

## Seam이 지나는 곳

평평한 벽이나 하늘에서는 화소의 차이가 거의 잡음이다. 표준편차가 $$\sigma$$인 잡음에서 한 열을 똑바로 지우면 행마다 드는 비용은 두 잡음의 차이의 평균이다.

$$ E\vert n_1 - n_2 \vert = \frac{2\sigma}{\sqrt{\pi}} \approx 1.13\sigma \tag{6} $$

Seam은 차이가 작은 쪽으로 구부러지므로 이보다 싸다. 폭이 $$w$$인 띠 안에서만 지나가게 하고 잰 값이다(높이 600, 12번의 평균).

| 띠의 폭 $$w$$ | 1 | 2 | 4 | 16 | 64 | 256 |
|---|---|---|---|---|---|---|
| 비용$$/\sigma$$ | 1.12 | 0.87 | 0.74 | 0.64 | 0.61 | 0.60 |

폭이 16화소면 256화소일 때보다 6%만 비싸다. 비용은 $$\sigma$$에 비례하므로, 잡음이 작은 영역은 아주 좁아지기 전까지 계속 싸다. 폭 200인 두 영역을 나란히 놓고 160줄을 지웠을 때 잡음이 작은 쪽을 지난 비율이다.

| 잡음의 비 | 1 | 1.05 | 1.1 | 1.2 | 1.5 |
|---|---|---|---|---|---|
| 작은 쪽의 몫 | 51% | 64% | 74% | 90% | 100% |

Seam은 중요한 곳을 피하는 것이 아니라 차이가 작은 곳을 지난다. 192줄을 지웠을 때 고양이의 화소는 기울기 에너지에서 58%, forward energy에서 61%가 남았다. 그냥 축소하면 60%이므로 물체를 남기는 효과가 없었다. 기울기의 평균을 재면 고양이가 11.2, 배경이 14.2다. 커튼과 모니터가 있는 배경보다 고양이의 털이 지나가기 쉬운 길이다.

## 남길 수 있는 상한

물체를 남기려면 물체의 화소에 큰 비용을 더해서 seam이 피하게 한다. 그래도 다 남지는 않는다. 행마다 정확히 $$k$$개를 지워야 하기 때문이다. 줄인 뒤의 폭을 $$W' = W - k$$, 행 $$y$$에서 물체가 차지하는 화소 수를 $$w_y$$라고 쓰면 그 행에 남는 물체는 $$\min(w_y, W')$$을 넘을 수 없다.

$$ \text{남는 비율} \le \frac{\sum_y \min(w_y, W')}{\sum_y w_y} \tag{7} $$

고양이는 꼬리가 있는 61개 행에서 폭이 288화소를 넘어서 상한이 97.1%다. 손으로 그린 정답 마스크를 넣었을 때 94.0%가 남았다. 모자란 3%는 식 (1)의 제약 때문이다. 이웃한 행끼리 다섯 칸까지 떨어져도 되게 하면 95.1%, 제약을 없애면 상한과 같은 97.1%가 된다.

마스크가 정확하지 않으면 다른 문제가 생긴다. [Normalized cut](/영상처리/2026/05/25/Normalized-Cut/) 글에서 ViT의 토큰으로 구한 마스크는 IoU가 0.85인데 두 눈이 빠져 있다. 이 마스크로 보호하면 고양이 전체는 91.0%가 남지만, seam이 보호하지 않은 눈으로 몰려서 오른쪽 눈 둘레는 64%만 남았다. 마스크를 16화소 넓혀 구멍을 메우면 전체는 89.5%로 조금 줄고 눈 둘레는 모두 남는다. 앞의 그림은 이렇게 넓힌 마스크를 쓴 결과다. 대신 seam이 몰린 커튼의 세로선은 위아래가 최대 18화소 어긋났다.

COCO 영상 240장에서도 계산했다. 영상마다 큰 물체를 셋까지 골라 남길 대상으로 삼았고, 이 물체들은 영상의 23%를 차지한다.

{% include plot.html src="seam-carving/coco" w=736 h=300 mw=350 mh=320 alt="폭을 줄였을 때 남은 물체 화소의 비율" text="COCO 영상 240장의 평균. 마스크 보호는 정답 마스크에 큰 비용을 더한 것이다." %}

폭을 절반으로 줄일 때 상한은 평균 92.5%이고, 정답 마스크로 보호하면 90.9%가 남는다. 상한이 100%인 영상은 54%뿐이다. 보호하지 않은 forward energy는 58.6%로 축소의 50%보다 조금 높고, 가운데만 남기고 자른 65.1%보다 낮다. 물체를 남기는 효과는 대부분 마스크에서 나온다. 물체가 영상의 11%보다 작은 80장에서도 forward energy는 66.0%, 가운데 자르기는 66.7%로 비슷했다.

## 늘리기

폭을 늘릴 때는 seam의 화소를 한 번 더 쓴다. 가장 싼 seam을 찾아 끼우는 일을 되풀이하면 잘되지 않는다. Seam의 화소를 $$a$$, 오른쪽 이웃을 $$b$$라고 하고 그 사이에 $$(a+b)/2$$를 끼우면, 새 화소를 지나는 비용은 $$\vert b - a \vert$$다. 두 칸 떨어진 화소의 차이였던 비용이 한 칸 떨어진 화소의 차이로 줄어서, 다음에도 같은 자리가 가장 싸다.

{% include plot.html src="seam-carving/widen" w=736 h=320 mw=350 mh=170 alt="사진의 폭을 100화소 늘린 두 결과" text="한 줄씩 다시 찾아 끼우면 같은 자리가 계속 늘어나서 줄무늬가 생긴다. 지울 순서로 100줄을 먼저 찾고 한꺼번에 끼우면 고르게 늘어난다." %}

나무 사진에 100줄을 끼웠더니 행마다 평균 1.3개의 화소만 되풀이해서 늘어났다. 해결 방법은 원래 영상에서 지울 seam 100개를 먼저 찾아 두고, 그 화소를 하나씩 늘리는 것이다. 지울 때 찾은 seam은 서로 겹치지 않으므로 행마다 서로 다른 화소 100개가 늘어난다.

## 최소 절단으로 본 seam

Seam은 영상을 왼쪽과 오른쪽으로 나누는 선이기도 하다. 화소마다 왼쪽에 속하는지 오른쪽에 속하는지를 정하고, 경계에 있는 간선의 용량을 $$C_U$$, $$C_L$$, $$C_R$$에서 가져오면 [graph cut](/영상처리/2026/03/14/Graph-Cut/)의 최소 절단이 된다. 한 행에서 경계가 한 번만 나오고 식 (1)을 지키게 하는 조건은 반대 방향과 대각선 간선의 용량을 무한대로 두어 넣는다.

20×24 난수 영상 40장에서 최대 유량과 식 (4)의 비용이 같았고 경로도 모두 같았다. 영상 한 장이라면 동적 계획법이 훨씬 간단하다. 최소 절단은 동영상에 필요하다. 시간까지 이어진 면을 지워야 하는데, 면에는 식 (2)처럼 한 줄씩 넘어가는 순서가 없다. Forward energy를 제안한 논문이 동영상에서 쓴 방법이 최소 절단이다.

## 코드

Seam을 한 번 찾아 지우고 원래 좌표에 순서를 적는다. 고양이의 얼굴 자리에 원을 그려 보호한 결과도 계산했다.

```python
import cv2
import numpy as np

def seam(I, extra, forward):
    """비용이 가장 작은 세로 경로(행마다 열 번호 하나)와 그 비용"""
    H, W = I.shape[:2]
    up = np.concatenate([I[:1], I[:-1]])
    left = np.concatenate([I[:, :1], I[:, :-1]], 1)
    right = np.concatenate([I[:, 1:], I[:, -1:]], 1)
    side = np.abs(right - left).sum(2)
    if forward:
        mid = side + extra
        from_l = mid + np.abs(up - left).sum(2)
        from_r = mid + np.abs(up - right).sum(2)
    else:
        down = np.concatenate([I[1:], I[-1:]])
        mid = (side + np.abs(down - up).sum(2)) / 2 + extra
        from_l, from_r = mid, mid
    M, step, wall = mid[0], np.zeros((H, W), int), [np.inf]
    for y in range(1, H):
        c = np.stack([np.concatenate([wall, M[:-1]]) + from_l[y],
                      M + mid[y],
                      np.concatenate([M[1:], wall]) + from_r[y]])
        step[y], M = c.argmin(0) - 1, c.min(0)
    x = np.empty(H, int)
    x[-1] = M.argmin()
    for y in range(H - 1, 0, -1):
        x[y - 1] = x[y] + step[y, x[y]]
    return x, M.min()

def carve(I, k, extra=None, forward=True):
    """원래 좌표마다 몇 번째로 지웠는지 적은 지도. 남은 화소는 0"""
    I, (H, W) = I.astype(np.float32), I.shape[:2]
    extra = np.zeros((H, W), np.float32) if extra is None else extra
    src, rows = np.tile(np.arange(W), (H, 1)), np.arange(H)
    order, total = np.zeros((H, W), int), 0
    for t in range(1, k + 1):
        x, cost = seam(I, extra, forward)
        order[rows, src[rows, x]], total = t, total + cost
        m = np.ones(src.shape, bool)
        m[rows, x] = False
        I, src = I[m].reshape(H, -1, 3), src[m].reshape(H, -1)
        extra = extra[m].reshape(H, -1)
    return order, total

def narrow(I, order, k):
    return I[(order == 0) | (order > k)].reshape(len(I), -1, 3)

def variation(I):
    I = I.astype(float)
    return sum(np.abs(np.diff(I, axis=a)).sum() for a in (0, 1))

img = cv2.resize(cv2.imread('cat.webp'), (240, 240),
                 interpolation=cv2.INTER_AREA)
face = np.zeros((240, 240), np.uint8)
face = cv2.circle(face, (153, 72), 44, 1, -1) > 0
print('원본의 총변동 %.0f' % variation(img))
for name, extra, forward in (('기울기 에너지', None, False),
                             ('forward energy', None, True),
                             ('얼굴 보호', face * np.float32(1e4), True)):
    order, total = carve(img, 96, extra, forward)
    J = narrow(img, order, 96)
    print('%s: 폭 %d, 총변동 %.0f, 남은 얼굴 %.0f%%' % (
        name, J.shape[1], variation(J), 100 * (order[face] == 0).mean()))
half, _ = carve(img, 48)
order, _ = carve(img, 96)
print('48번째까지 같은 지도:',
      np.array_equal(half, order * (order <= 48)))
```

```
원본의 총변동 1336463
기울기 에너지: 폭 144, 총변동 1188579, 남은 얼굴 71%
forward energy: 폭 144, 총변동 1081785, 남은 얼굴 58%
얼굴 보호: 폭 144, 총변동 1086954, 남은 얼굴 100%
48번째까지 같은 지도: True
```

지운 순서를 적은 지도가 하나 있으면 폭을 240부터 144까지 원하는 값으로 바로 만들 수 있다. 48번째까지 지운 결과가 처음 48개만 찾은 결과와 같기 때문이다. 총변동은 forward energy가 더 작다. 새로 생긴 차이가 적어서다. 보호하지 않은 forward energy에서 얼굴은 58%가 남아서, 축소했을 때의 60%와 비슷하다.

## 모델을 만들 때

분류 모델의 입력은 정사각형이고 사진은 가로로 길다. 잘라 내거나 눌러 담는 대신 seam carving을 쓰면 나아지는지 ResNet-50으로 확인했다. ImageNet의 예시 사진 200장을 224×224로 만든 뒤 폭만 줄이고, 남는 자리는 평균색으로 채워서 1위 정확도를 쟀다.

| 폭 | 축소 | 기울기 | Forward | 가운데 자르기 |
|---|---|---|---|---|
| 180 | 94.5% | 93.0% | 93.5% | 94.5% |
| 134 | 92.0% | 88.0% | 90.5% | 93.0% |
| 90 | 81.5% | 75.5% | 83.0% | 90.0% |

줄이지 않은 사진에서는 96.0%다. Forward energy는 그냥 축소한 것과 차이가 없었다. 폭 90에서 forward energy만 맞힌 사진이 17장, 축소만 맞힌 사진이 14장이다. 기울기 에너지와는 차이가 있어서 forward energy만 맞힌 사진이 18장, 기울기만 맞힌 사진이 3장이다. 가장 나은 것은 자르기였는데, 물체가 가운데 있는 사진이 많아서일 것이다. 가로가 긴 사진 145장을 바로 224×224로 만들었을 때도 자르기 95.2%, 축소 93.8%, forward energy 94.5%로 비슷했다. 분류 모델의 전처리로 쓸 이유는 찾지 못했다.

검출이나 분할의 학습 영상을 만들 때는 좌표도 함께 옮겨야 한다. 행마다 지운 화소가 달라서 상자의 네 모서리를 옮기는 것으로는 부족하다. 정답 마스크를 같은 지도로 지우고 상자를 다시 계산하는 편이 안전하다.

## 정리

- Seam 하나는 동적 계획법으로 화소마다 비교 두 번이면 찾는다.
- 비용은 forward energy를 쓴다. 지운 뒤에 새로 생기는 차이와 정확히 같은 값이다.
- 배경이 단순하고 물체가 작을 때 잘된다. 물체가 넓으면 식 (7)의 상한부터 계산해 본다.
- 보호할 물체가 있으면 마스크의 구멍을 메우고 조금 넓혀서 쓴다.

## 참고 문헌

- S. Avidan, A. Shamir, "Seam Carving for Content-Aware Image Resizing", ACM Transactions on Graphics, vol. 26, no. 3, article 10, 2007.
- M. Rubinstein, A. Shamir, S. Avidan, "Improved Seam Carving for Video Retargeting", ACM Transactions on Graphics, vol. 27, no. 3, 2008.
