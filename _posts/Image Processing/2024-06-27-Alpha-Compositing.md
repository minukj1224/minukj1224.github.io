---
layout: post
title: "[영상처리] 알파 합성"
date: 2024-06-27 22:55:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Color and Tone
  - Alpha Blending
  - Matting
  - Copy-Paste Augmentation
excerpt: "한 영상을 다른 영상 위에 올리는 알파 합성의 식을 유도하고, 색에 알파를 곱해서 저장해야 하는 이유를 정리했다. 거꾸로 사진에서 알파를 구하는 matting도 유도해서 고양이의 털을 배경에서 떼어 냈다."
math: true
---

## 소개

물체를 오려 다른 배경에 붙이려면 화소마다 물체가 얼마나 덮고 있는지를 알아야 한다. 이 비율이 알파이다. 물체 안에서는 1, 바깥에서는 0이고, 털이나 윤곽처럼 화소 하나에 물체와 배경이 함께 들어 있는 곳에서는 그 사이의 값이다.

{% include plot.html src="alpha-compositing/hook" w=736 h=215 mw=350 mh=400 alt="고양이 머리 사진과 trimap, 구한 알파, 하늘 배경에 합성한 결과. 알파의 경계에 털이 한 올씩 남아 있고 합성한 결과의 윤곽이 자연스럽다" text="Trimap의 회색 부분에서만 알파를 구하고 새 배경에 합성했다." %}

식은 한 줄이지만 색과 알파를 따로 다루면 경계에 검은 테두리가 생기는 등 틀리기 쉬운 부분이 많다. 이 글에서 정리한 내용은 다음과 같다.

1. 색에 알파를 곱해서 저장하면 색과 알파에 같은 식을 쓸 수 있고 결합 법칙이 성립한다.
2. 크기를 바꾸거나 흐리게 할 때도 알파를 곱한 값에 해야 한다. 따로 계산하면 경계에서 최대 $$(F-H)/4$$만큼 틀린다. $$F$$는 물체의 색, $$H$$는 투명한 화소에 저장된 색이다.
3. 원본 사진의 색을 그대로 옮겨 붙이면 옛 배경의 색이 경계에 $$\alpha(1-\alpha)$$배로 남는다.
4. 작은 창 안에서 알파가 색의 1차식이라고 두면 알파는 희소한 연립 1차 방정식의 답이 된다. 계수 행렬은 guided filter로 쓸 수 있다.

## 합성의 식

화소의 넓이 가운데 물체가 $$\alpha$$만큼 덮고 있으면 그 화소에서 나오는 빛은 두 색을 넓이의 비율로 더한 값이다. $$F$$는 물체의 색, $$B$$는 배경의 색이다.

$$C=\alpha F+(1-\alpha)B$$

빛의 양을 더하는 식이므로 [선형으로 바꾼 값](/영상처리/2024/04/03/Gamma-and-Color-Space/)에서 계산해야 한다. 흰색과 검은색을 절반씩 섞으면 sRGB로 188인데, 저장된 값을 그대로 평균하면 128이 되어 실제보다 어둡다.

층이 여러 개이면 알파도 합쳐야 한다. 위의 층 1이 화소의 $$\alpha_1$$을 덮고 아래의 층 2가 $$\alpha_2$$를 덮는다. 두 층이 덮는 위치가 서로 관계없다고 가정하면 위층이 비어 있는 $$1-\alpha_1$$에서 아래층이 보이는 비율은 $$\alpha_2$$이다.

$$\alpha=\alpha_1+(1-\alpha_1)\alpha_2$$

색도 같은 방식으로 더한다. 합친 층의 색을 $$C$$라고 하면 그 층이 내는 빛은 $$\alpha C$$이다.

$$\alpha C=\alpha_1C_1+(1-\alpha_1)\alpha_2C_2$$

$$C$$를 얻으려면 $$\alpha$$로 나눠야 해서 식이 복잡하고, $$\alpha=0$$이면 나눌 수 없다. 처음부터 $$c=\alpha C$$를 저장하면 색과 알파의 식이 똑같아진다. Porter와 Duff가 1984년에 제안한 방법이고 premultiplied alpha라고 한다.

$$\begin{aligned}c&=c_1+(1-\alpha_1)\,c_2\\[4pt]\alpha&=\alpha_1+(1-\alpha_1)\,\alpha_2\end{aligned}$$

세 층을 합칠 때 어느 쪽을 먼저 합쳐도 결과가 같은지도 바로 확인된다. 층 1과 2를 먼저 합치면 남은 비율은 $$1-\alpha_{12}=(1-\alpha_1)(1-\alpha_2)$$이다.

$$\begin{aligned}&\bigl[c_1+(1-\alpha_1)c_2\bigr]+(1-\alpha_{12})\,c_3\\[4pt]&\quad=c_1+(1-\alpha_1)\bigl[c_2+(1-\alpha_2)c_3\bigr]\end{aligned}$$

둘째 줄은 층 2와 3을 먼저 합친 결과이다. 그래서 움직이지 않는 층들은 미리 하나로 합쳐 두어도 된다. 층의 순서는 바꿀 수 없다.

### 두 물체가 맞닿은 경계

덮는 위치가 서로 관계없다는 가정은 두 물체가 같은 경계를 나눠 가질 때 틀린다. 한 물체가 화소의 $$\alpha$$를 덮고 다른 물체가 나머지 $$1-\alpha$$를 덮으면 화소는 완전히 가려져야 한다. 그러나 차례로 합성하면 배경이 $$(1-\alpha)\alpha$$만큼 보인다. $$\alpha=0.5$$에서 25%로 가장 크다.

{% include plot.html src="alpha-compositing/seam" w=736 h=285 mw=350 mh=400 alt="비스듬한 경계를 나눠 가진 두 물체의 알파와 차례로 합성한 결과. 같은 어두운 색의 두 물체인데 경계를 따라 밝은 선이 보인다" text="같은 회색의 두 물체를 흰 배경 위에 합성했다. 경계에서 배경이 새어 나온다." %}

지도나 분할 결과를 영역마다 따로 그려서 겹칠 때 나타나는 가는 선이 이것이다. 두 알파를 그냥 더하거나, 큰 해상도로 그린 다음 줄이면 없어진다.

## 크기를 바꿀 때

투명한 PNG를 줄일 때 색과 알파를 따로 줄이는 코드가 많다. 줄이기나 흐리기 같은 필터를 $$\langle\cdot\rangle$$으로 쓴다. 배경이 균일하면 합성한 다음 줄인 결과는 다음과 같다.

$$\langle\alpha F+(1-\alpha)B\rangle=\langle\alpha F\rangle+\bigl(1-\langle\alpha\rangle\bigr)B$$

필요한 것은 $$\langle\alpha F\rangle$$와 $$\langle\alpha\rangle$$이다. 색을 따로 줄인 $$\langle F\rangle$$로는 이 값을 만들 수 없다. 투명한 화소에는 보이지 않지만 어떤 색 $$H$$가 저장되어 있고, 대개 검은색이다. 알파가 0과 1뿐인 mask라면 물체가 차지하는 비율이 $$a$$인 곳에서 색의 평균은 $$aF+(1-a)H$$이다. 여기에 평균 알파 $$a$$를 곱하면 원래의 값과 이만큼 차이 난다.

$$\begin{aligned}&a\,\bigl[aF+(1-a)H\bigr]-aF\\[4pt]&\quad=-a(1-a)(F-H)\end{aligned}$$

$$a=0.5$$에서 $$(F-H)/4$$이다. 흰 물체와 검은 $$H$$라면 255단계에서 64만큼 어둡다.

{% include plot.html src="alpha-compositing/resize" w=736 h=285 mw=350 mh=400 alt="0과 1의 mask로 오린 고양이를 4분의 1로 줄여 하늘색 배경에 합성한 결과. 색과 알파를 따로 줄이면 윤곽을 따라 어두운 선이 생기고, 알파를 곱해서 줄이면 생기지 않는다" text="따로 줄인 결과는 경계에서 최대 60만큼 어두웠다." %}

OpenCV의 `resize`는 네 채널을 따로 처리하므로 알파를 곱한 다음 넣어야 한다. Pillow의 `resize`는 RGBA이면 안에서 알파를 곱했다가 다시 나눈다.

8비트로 저장할 때는 정밀도가 문제이다. $$c=\alpha C$$를 반올림한 다음 $$\alpha$$로 나눠 색을 구하면 오차가 $$1/\alpha$$배로 커진다. 알파가 255 중 10이면 최대 13, 5이면 25만큼 틀린다. 합성한 결과에는 다시 $$\alpha$$가 곱해지므로 오차가 0.5를 넘지 않는다. 나눈 색을 따로 편집할 것이 아니라면 문제가 되지 않는다.

## 층이 많을 때

위에서부터 순서대로 합치면 $$i$$번째 층은 그 위의 층들을 모두 통과한 빛만큼 보인다.

$$c=\sum_i\alpha_iC_i\prod_{j\lt i}(1-\alpha_j)$$

두께가 있는 반투명한 층은 $$\alpha=1-e^{-\sigma\delta}$$로 쓴다. $$\sigma$$는 밀도, $$\delta$$는 두께이다. 이 형태여야 층을 둘로 나눠도 결과가 같다.

$$1-(1-\alpha_1)(1-\alpha_2)=1-e^{-\sigma(\delta_1+\delta_2)}$$

NeRF가 광선 위의 색을 더하는 식이 바로 이것이다. 층을 $$n$$개로 나누려면 알파를 $$n$$으로 나누는 것이 아니라 $$1-(1-\alpha)^{1/n}$$으로 바꿔야 한다. 알파 0.8을 네 층으로 나눌 때 0.2씩 주면 합친 알파는 0.59가 되고, 0.331씩 주어야 0.8이 된다.

## 사진에서 알파 구하기

거꾸로 사진 $$I$$에서 알파를 구하는 문제를 matting이라고 한다. 화소마다 식은 세 개인데 모르는 값은 $$F$$와 $$B$$의 여섯 성분과 $$\alpha$$로 일곱 개이다. 조건을 더하지 않으면 풀 수 없다.

### 배경을 바꿔 두 번 찍기

같은 물체를 색을 아는 배경 $$B_1$$과 $$B_2$$ 앞에서 찍으면 바로 풀린다. 두 사진을 빼면 $$F$$가 없어진다.

$$I_1-I_2=(1-\alpha)(B_1-B_2)$$

채널 세 개에 대한 최소제곱으로 알파를 구한다.

$$\alpha=1-\frac{(I_1-I_2)\cdot(B_1-B_2)}{\Vert B_1-B_2\Vert^2}$$

Smith와 Blinn이 1996년에 정리한 방법이다. 사진의 잡음이 $$\sigma_n$$이면 알파의 표준편차는 $$\sqrt2\,\sigma_n/\Vert B_1-B_2\Vert$$이다. 잡음이 2/255일 때 검은색과 흰색 배경이면 0.0064, 밝기가 0.2만 다른 배경이면 0.032로, 20만 번 시뮬레이션한 값과 소수 넷째 자리까지 거의 같았다. 투명한 제품을 촬영할 때 조명과 배경을 정할 수 있다면 가장 정확한 방법이다.

### 색에서 1차식으로

한 장만 있을 때는 이웃한 화소를 함께 쓴다. 작은 창 안에서 $$F$$와 $$B$$가 일정하다고 두면 $$I=\alpha F+(1-\alpha)B$$는 두 색을 잇는 선분이고, 알파는 색의 1차식이 된다.

$$\alpha=\mathbf a^\top I+b,\qquad\mathbf a=\frac{F-B}{\Vert F-B\Vert^2}$$

Levin, Lischinski, Weiss는 $$F$$와 $$B$$가 각각 색 공간의 한 직선 위에서 변해도 같은 형태가 된다는 것을 보였다. $$\mathbf a$$와 $$b$$를 창마다 구하면 되므로 $$F$$와 $$B$$를 몰라도 알파에 대한 조건을 쓸 수 있다. 모든 창 $$\Omega_k$$에서 1차식에 가까운 알파를 찾는다.

$$J=\sum_k\min_{\mathbf a_k,b_k}\sum_{i\in\Omega_k}\bigl(\alpha_i-\mathbf a_k^\top I_i-b_k\bigr)^2+\varepsilon\Vert\mathbf a_k\Vert^2$$

최솟값을 구하는 부분은 알파를 입력으로, 사진을 guide로 쓰는 [guided filter](/영상처리/2023/10/22/Edge-Preserving-Filters/)가 창마다 푸는 문제와 같다. $$J$$를 $$\alpha_i$$로 미분할 때 $$\mathbf a_k$$와 $$b_k$$는 이미 최솟값에 있어서 그 변화는 영향을 주지 않는다. 화소 $$i$$를 포함하는 창은 $$n_\Omega$$개이다.

$$\begin{aligned}\frac12\frac{\partial J}{\partial\alpha_i}&=\sum_{k:\,i\in\Omega_k}\bigl(\alpha_i-\mathbf a_k^\top I_i-b_k\bigr)\\[4pt]&=n_\Omega\bigl(\alpha_i-\bar{\mathbf a}_i^\top I_i-\bar b_i\bigr)\end{aligned}$$

$$\bar{\mathbf a}_i$$와 $$\bar b_i$$는 그 창들의 평균이고, $$\bar{\mathbf a}_i^\top I_i+\bar b_i$$가 바로 guided filter의 출력이다. 알파를 모은 벡터를 $$\mathbf x$$, guided filter를 $$\mathrm{GF}$$라고 하면 $$J=\mathbf x^\top L\,\mathbf x$$의 행렬 $$L$$을 곱하는 계산은 다음과 같다.

$$L\,\mathbf x=n_\Omega\bigl(\mathbf x-\mathrm{GF}(\mathbf x)\bigr)$$

행렬을 만들지 않고 guided filter를 한 번 적용하는 것으로 곱셈을 대신할 수 있다. 확실한 전경과 배경을 표시한 trimap $$\mathbf s$$를 조건으로 더하고, $$D$$를 표시한 화소에서만 1인 대각 행렬이라고 하면 풀어야 할 식은 다음과 같다.

$$(L+\lambda D)\,\mathbf x=\lambda D\,\mathbf s$$

$$L$$은 대칭이고 음의 고윳값이 없으므로 conjugate gradient로 푼다. 맨 위 그림의 고양이는 400×360 화소이고 3×3 창으로 336번 반복했다.

{% include plot.html src="alpha-compositing/hair" w=736 h=285 mw=350 mh=400 alt="나무와 하늘 배경 위에 가는 털을 그린 영상과 정답 알파, 구한 알파. 털이 겹친 곳까지 정답과 거의 같다" text="정답을 아는 영상에서 알파의 RMS 오차는 0.028이었다." %}

$$\varepsilon$$에 민감하다. 0부터 1까지의 선형 값에서 $$10^{-6}$$일 때 오차가 가장 작았고, $$10^{-4}$$이면 0.19로 커져서 털이 뭉개졌다. $$10^{-7}$$로 줄이면 배경의 나무 무늬가 알파에 들어와 0.059가 되었다. 전경과 배경의 색이 비슷한 곳은 어떤 값을 써도 구분하지 못한다.

### 전경의 색

알파를 구한 다음에 원본의 색을 그대로 붙이면 안 된다. 경계의 화소에는 옛 배경의 색이 이미 섞여 있다. 새 배경을 $$B'$$라고 하고 $$F$$ 대신 $$I$$를 쓰면 다음과 같다.

$$\begin{aligned}\alpha I+(1-\alpha)B'&=\alpha F+(1-\alpha)B'\\&\quad-\alpha(1-\alpha)(F-B)\end{aligned}$$

옛 배경이 어두우면 그만큼 어두운 테두리가 남는다.

{% include plot.html src="alpha-compositing/fringe" w=736 h=285 mw=350 mh=400 alt="고양이의 귀와 등 경계를 확대한 세 장. 0과 1로 자르면 계단 모양의 검은 테두리가 있고, 알파와 원본의 색을 쓰면 옅은 어두운 테두리가 남고, 전경의 색을 구해서 쓰면 테두리가 없다" text="어두운 배경에서 찍은 고양이를 하늘 위에 붙였다." %}

$$F$$와 $$B$$는 주변의 평균에서 가장 적게 움직여 합성의 식을 만족하는 값으로 정했다. 알파로 가중한 주변 평균을 $$\hat F$$, $$1-\alpha$$로 가중한 평균을 $$\hat B$$라고 하면 Lagrange 승수로 다음을 얻는다.

$$F=\hat F+\frac{\alpha\,\bigl[I-\alpha\hat F-(1-\alpha)\hat B\bigr]}{\alpha^2+(1-\alpha)^2}$$

## 코드

첫 코드는 합성과 크기 바꾸기이다. 255로 나누는 반올림을 정수 덧셈과 shift로 하는 식도 확인했다. 많이 쓰는 `>> 8`만으로는 255×255가 255가 아니라 254가 된다.

```python
import cv2
import numpy as np

rng = np.random.default_rng(0)

def over(a, b):                    # 마지막 채널이 알파, 색은 알파를 곱한 값
    return a + (1 - a[..., 3:]) * b

def premul(c, alpha):
    return np.concatenate([c * alpha, alpha], -1)

A, B, C = (premul(rng.random((1000, 3)), rng.random((1000, 1)))
           for _ in range(3))
d = over(over(A, B), C) - over(A, over(B, C))
print(f'결합 법칙의 오차 {abs(d).max():.1e}')

# 투명한 곳의 색이 검은 흰 원을 1/8로 줄이기
y, x = np.mgrid[:256, :256] - 127.5
m = (x * x + y * y < 90 ** 2).astype(float)[..., None]
color = m * np.ones(3)
half = lambda v: cv2.resize(v, (32, 32), interpolation=cv2.INTER_AREA)
bg = np.full(3, .7)
al = half(m)[..., None]
sep = al * half(color) + (1 - al) * bg           # 색과 알파를 따로
pre = half(color * m) + (1 - al) * bg            # 알파를 곱해서
ref = half(m * color + (1 - m) * bg)
print(f'따로 줄임 {abs(sep - ref).max():.3f}, 곱해서 줄임 {abs(pre - ref).max():.1e}')

# 정수로 255 나누기
v = np.arange(255 * 255 + 1)
t = v + 128
print('반올림과 다른 값', np.sum((t + (t >> 8)) >> 8 != np.floor(v / 255 + .5)),
      '개, >> 8만 쓰면', np.sum(v >> 8 != np.floor(v / 255 + .5)), '개')
```

```
결합 법칙의 오차 2.2e-16
따로 줄임 0.238, 곱해서 줄임 2.2e-16
반올림과 다른 값 0 개, >> 8만 쓰면 56770 개
```

다음은 matting이다. `mul`이 guided filter로 계산한 $$L+\lambda D$$의 곱셈이다.

```python
import cv2
import numpy as np

def box(a):
    return cv2.blur(a, (3, 3), borderType=cv2.BORDER_REFLECT)

def matte(I, tri, eps=1e-6, lam=100., iters=2000):
    """tri는 배경 0, 전경 1, 모르는 곳 0.5. (L + lam D) a = lam D tri를 푼다."""
    m = box(I)
    S = box((I[..., None] * I[..., None, :]).reshape(*I.shape[:2], 9))
    S = S.reshape(*I.shape, 3) - m[..., None] * m[..., None, :]
    inv = np.linalg.inv(S + eps / 9 * np.eye(3))
    known = (tri != .5).astype(float)

    def mul(p):                          # L p = 9 (p - guided filter(p))
        mp = box(p)
        cov = box(I * p[..., None]) - m * mp[..., None]
        a = np.einsum('...ij,...j', inv, cov)
        q = np.sum(box(a) * I, -1) + box(mp - np.sum(a * m, -1))
        return 9 * (p - q) + lam * known * p

    x, w = tri.copy(), 1 / (9 + lam * known)
    r = lam * known * tri - mul(x)       # conjugate gradient
    d = w * r
    rz = r0 = np.sum(r * d)
    for i in range(iters):
        q = mul(d)
        a = rz / np.sum(d * q)
        x, r = x + a * d, r - a * q
        z = w * r
        new = np.sum(r * z)
        if new < 1e-12 * r0:
            break
        d, rz = z + new / rz * d, new
    return np.clip(x, 0, 1), i + 1

rng = np.random.default_rng(1)
big = np.zeros((720, 720), np.uint8)
for x in rng.uniform(0, 720, 40):        # 아래에서 뻗은 가는 털
    end = (int(x + rng.uniform(-200, 200)), int(rng.uniform(80, 400)))
    cv2.line(big, (int(x), 560), end, 255, 5, cv2.LINE_AA)
big[540:] = 255
alpha = cv2.resize(big / 255., (120, 120), interpolation=cv2.INTER_AREA)
y, x = np.mgrid[:120, :120] / 120.
F = np.dstack([.8 + .1 * x, .6 + .1 * y, .4 + 0 * x])
B = np.dstack([.2 + .1 * y, .35 + .1 * x, .6 - .1 * y])
I = alpha[..., None] * F + (1 - alpha[..., None]) * B
tri = np.full((120, 120), .5)
tri[:8], tri[100:] = 0, 1
a, n = matte(I, tri)
u = tri == .5
print(f'반복 {n}번, 알파의 RMSE {np.sqrt(np.mean((a - alpha)[u] ** 2)):.4f}')
```

```
반복 574번, 알파의 RMSE 0.0320
```

## 학습 데이터를 합성할 때

물체를 오려 다른 사진에 붙이는 copy-paste 증강은 이 식을 그대로 쓴다. 경계를 얼마나 신경 써야 하는지는 연구마다 결과가 달랐다. Dwibedi, Misra, Hebert는 그냥 붙이면 모델이 붙인 자국을 단서로 배워 실제 사진에서 성능이 떨어진다고 했고, 같은 장면을 여러 방법으로 섞어 학습에 넣어서 이 문제를 줄였다. Ghiasi 등은 COCO의 instance segmentation에서 경계를 흐리지 않아도 성능이 같다고 보고했다. 앞의 연구는 따로 촬영한 물체를 배경 사진에 붙인 영상을 중심으로 학습했고, 뒤의 연구는 정답이 있는 COCO 사진끼리 물체를 옮겨 붙였으므로 조건이 다르다.

이상 탐지에서 결함을 만들어 넣는 DRAEM의 식도 알파 합성이다. 무늬 $$A$$를 mask $$M$$에 진하기 $$\beta$$로 섞는데, 정리하면 알파가 $$\beta M$$인 합성이다. $$M$$이 0과 1뿐이면 결함의 경계가 항상 한 화소에서 끊긴다. 실제 결함의 경계는 렌즈의 흐림만큼 퍼져 있으므로, 모델이 결함의 내용 대신 끊긴 경계를 찾게 될 수 있다. Mask를 렌즈의 흐림과 비슷하게 흐린 다음 알파로 쓰고, 정답 mask는 원래 것을 두는 편이 안전하다고 본다.

증강 코드에서는 mask와 영상을 함께 회전하거나 줄이는 순서도 확인해야 한다. 물체의 색과 mask를 따로 변환하면 앞에서 본 검은 테두리가 모든 합성 영상에 들어간다.

## 정리

알파는 화소에서 물체가 덮은 넓이이다. 색에 알파를 곱해 두면 합성, 크기 바꾸기, 흐리기가 모두 같은 1차식이 되고, 곱하지 않으면 필터를 쓸 때마다 경계의 색이 틀린다. 사진에서 알파를 구할 때는 알파뿐 아니라 전경의 색도 구해야 옛 배경이 남지 않는다. 배경을 정해서 두 번 찍을 수 있으면 계산이 훨씬 쉽고 정확하다.

## 참고 문헌

- T. Porter, T. Duff, Compositing Digital Images, SIGGRAPH, 253-259, 1984
- A. R. Smith, J. F. Blinn, Blue Screen Matting, SIGGRAPH, 259-268, 1996
- A. Levin, D. Lischinski, Y. Weiss, A Closed-Form Solution to Natural Image Matting, IEEE Transactions on Pattern Analysis and Machine Intelligence 30(2), 228-242, 2008
- B. Mildenhall, P. P. Srinivasan, M. Tancik, J. T. Barron, R. Ramamoorthi, R. Ng, NeRF: Representing Scenes as Neural Radiance Fields for View Synthesis, ECCV, 2020
- D. Dwibedi, I. Misra, M. Hebert, Cut, Paste and Learn: Surprisingly Easy Synthesis for Instance Detection, ICCV, 2017
- G. Ghiasi, Y. Cui, A. Srinivas, R. Qian, T.-Y. Lin, E. D. Cubuk, Q. V. Le, B. Zoph, Simple Copy-Paste is a Strong Data Augmentation Method for Instance Segmentation, CVPR, 2021
- V. Zavrtanik, M. Kristan, D. Skočaj, DRAEM - A Discriminatively Trained Reconstruction Embedding for Surface Anomaly Detection, ICCV, 2021
