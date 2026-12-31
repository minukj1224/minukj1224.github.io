---
layout: post
title: "[영상처리] Poisson Blending"
date: 2024-07-07 13:37:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Color and Tone
  - Poisson Blending
  - Gradient Domain
  - Synthetic Anomaly
excerpt: "밝기 대신 이웃한 화소의 차이를 옮겨 붙이는 Poisson blending을 유도했다. 결과는 붙일 영상에 경계의 차이를 매끄럽게 이은 값을 더한 것이고, 경계의 잡음과 조명 차이가 결과에 주는 영향도 이 값으로 계산할 수 있다."
math: true
---

## 소개

[알파 합성](/영상처리/2024/06/27/Alpha-Compositing/)은 물체의 색을 그대로 옮긴다. 물체와 배경을 찍은 조명이 다르거나 물체를 대충 오려서 주변이 함께 따라오면 붙인 자리가 드러난다. Poisson blending은 밝기 대신 이웃한 화소의 차이를 옮기고, 경계에서는 배경의 밝기를 쓴다.

{% include plot.html src="poisson-blending/hook" w=736 h=215 mw=350 mh=400 alt="눈밭 사진과 여기에 나무를 붙인 세 결과. 그대로 붙이면 나무 둘레에 푸른 하늘이 남고, Poisson blending과 mixed gradient에서는 둘레가 눈밭과 이어진다" text="나무 둘레의 하늘을 11화소 폭으로 함께 오려서 붙였다." %}

정리한 내용은 다음과 같다.

1. 결과는 붙일 영상에 어떤 값을 더한 것이다. 더하는 값은 경계에서 두 영상의 차이이고, 안쪽에서는 이웃 화소의 평균이다. 그래서 경계에 있는 차이의 범위를 벗어나지 않는다.
2. 경계의 잡음은 깊이 $$d$$화소에서 $$1/\sqrt{2\pi d}$$배로 남는다. 10화소 안쪽에서도 13%이다.
3. 255×255 화소를 풀 때 오차를 1/1000로 줄이려면 Jacobi 반복은 86,688번, multigrid는 5번이 필요하다. 직사각형이면 sine 변환으로 바로 풀린다.
4. 두 영상의 조명이 다르면 로그로 바꿔서 풀어야 대비까지 맞는다.
5. OpenCV의 `seamlessClone`은 mask 밖의 화소도 바꾼다.

## 이웃한 화소의 차이를 맞추는 식

배경을 $$f$$, 붙일 영상을 $$g$$, 결과를 $$h$$라고 하고 mask 안쪽을 $$\Omega$$라고 한다. Mask 밖에서는 $$h=f$$이다. 이웃한 두 화소 $$p$$와 $$q$$의 차이가 붙일 영상의 차이 $$v_{pq}=g_p-g_q$$에 가장 가까운 $$h$$를 찾는다.

$$\min_h\sum_{\langle p,q\rangle}(h_p-h_q-v_{pq})^2$$

합은 적어도 한쪽이 $$\Omega$$에 있는 이웃 쌍에 대한 것이다. 화소 $$p$$의 값으로 미분해서 0으로 놓으면 이웃 네 개에 대한 식이 된다.

$$4h_p-\sum_{q\in N_p}h_q=\sum_{q\in N_p}v_{pq}$$

왼쪽은 $$h$$의 Laplacian에 $$-1$$을 곱한 값이고, 오른쪽도 $$g$$에 대한 같은 값이다. Laplacian을 정해 놓고 함수를 찾는 이 식이 Poisson 방정식이다. 이웃 $$q$$가 mask 밖에 있으면 $$h_q$$ 자리에 $$f_q$$를 넣는다. Pérez, Gangnet, Blake가 2003년에 이 식을 영상 편집에 썼다.

## 더하는 값

결과를 $$h=g+u$$라고 두면 식이 더 간단해진다. $$v_{pq}$$가 $$g$$의 차이이므로 양쪽에서 $$g$$가 모두 지워진다.

$$u_p=\frac14\sum_{q\in N_p}u_q,\qquad u=f-g\ \text{(경계)}$$

$$u$$는 안쪽의 모든 화소에서 네 이웃의 평균이다. 이런 함수를 조화 함수라고 한다. 안쪽의 어떤 화소가 가장 큰 값이라면, 평균이 그 값과 같아야 하므로 네 이웃도 모두 같은 값이다. 이웃으로 계속 옮겨 가면 경계에 닿는다. 따라서 $$u$$의 최댓값과 최솟값은 경계에 있다.

{% include plot.html src="poisson-blending/corr" w=736 h=270 mw=350 mh=560 alt="나무 영상에 더한 값의 지도와 한 줄의 밝기. 더한 값은 하늘이 있던 위쪽에서 양수이고 아래쪽에서 0에 가깝다. 한 줄의 그래프에서 결과는 붙일 영상과 같은 모양으로 위로 옮겨져 양 끝이 배경과 만난다" text="채널 평균으로 경계의 차이는 -0.11~0.27이고 안쪽에 더한 값은 -0.09~0.21이었다." %}

나무의 모양을 다시 만든 것이 아니라 나무 위에 완만한 밝기 변화를 더한 것이다. 안쪽의 세부는 그대로 남고, 대신 물체의 색은 경계의 차이만큼 바뀐다. 그림의 나무도 원래보다 밝고 붉어졌다.

## 경계의 무늬가 안으로 들어오는 깊이

$$u$$는 경계의 값만으로 정해지므로, 경계의 값이 안쪽에 얼마나 전달되는지를 알면 결과를 예측할 수 있다. 경계가 직선이고 경계의 값이 $$\cos\omega x$$이면 깊이 $$d$$에서 조화 함수는 다음과 같다.

$$u(x,d)=e^{-\omega d}\cos\omega x$$

$$x$$로 두 번 미분하면 $$-\omega^2u$$, $$d$$로 두 번 미분하면 $$\omega^2u$$이므로 더하면 0이다. 파장이 $$\lambda$$인 무늬는 깊이 $$\lambda/2\pi$$에서 $$1/e$$로 줄어든다. 파장 16화소와 64화소로 계산하면 2.61과 10.13화소였고 식으로는 2.55와 10.19이다. 짧은 무늬는 경계 근처에서 사라지고, 경계 전체의 평균에 가까운 성분만 가운데까지 들어온다.

경계에 폭 $$w$$인 구간만 값이 $$A$$이고 나머지가 0일 때, 구간의 가운데에서 깊이 $$d$$만큼 들어간 곳의 값은 다음과 같다.

$$u=\frac{2A}{\pi}\arctan\frac{w}{2d}$$

그 위치에서 구간을 바라보는 각도를 $$\pi$$로 나눈 비율이다. 폭의 절반만큼 들어가도 $$A/2$$가 남는다. Mask의 경계가 나무 줄기나 지평선처럼 뚜렷한 에지를 가로지르면 얼룩이 생기는 이유이다. 가로지르는 폭이 20화소이면 10화소 안쪽에서도 차이의 절반이 더해진다.

잡음은 모든 주파수가 같은 크기로 섞여 있다. 경계 차이의 잡음이 $$\sigma$$이면 깊이 $$d$$에서의 분산은 주파수마다 줄어든 양을 평균한 값이다.

$$\begin{aligned}\mathrm{Var}[u]&=\frac{\sigma^2}{2\pi}\int_{-\pi}^{\pi}e^{-2\vert\omega\vert d}\,d\omega\\[4pt]&=\sigma^2\,\frac{1-e^{-2\pi d}}{2\pi d}\approx\frac{\sigma^2}{2\pi d}\end{aligned}$$

{% include plot.html src="poisson-blending/depth" w=736 h=290 mw=350 mh=590 alt="경계에만 잡음을 주고 안쪽을 푼 결과와, 거리에 따른 잡음의 표준편차. 경계 근처에는 가는 줄무늬가, 안쪽에는 넓은 얼룩이 보이고 측정값은 거리의 제곱근에 반비례하는 직선 위에 있다" text="경계에만 잡음을 넣고 계산했다. 측정값은 400번의 평균이다." %}

깊이가 100배 늘어야 10분의 1로 줄 만큼 느리게 약해진다. 잡음이 많은 영상을 붙이면 경계에서 안쪽으로 번진 얼룩이 보인다. 경계의 값만 영향을 주므로, $$f-g$$를 경계를 따라 흐리게 한 다음 풀면 붙일 영상의 세부를 건드리지 않고 줄일 수 있다.

## 푸는 방법

화소가 $$N$$개이면 미지수가 $$N$$개인 1차 연립 방정식이다. 가장 단순한 Jacobi 반복은 모든 화소를 이웃의 평균으로 바꾸는 일을 되풀이한다. 안쪽이 $$n\times n$$인 정사각형이고 $$m=n+1$$이라고 하면 오차의 성분 $$\sin(k\pi i/m)\sin(l\pi j/m)$$은 한 번에 다음 비율로 줄어든다.

$$\rho_{kl}=\frac12\left(\cos\frac{k\pi}{m}+\cos\frac{l\pi}{m}\right)$$

가장 완만한 성분은 $$k=l=1$$이고, 이때 비율은 $$1-\pi^2/2m^2$$에 가깝다. 오차를 1/1000로 줄이는 데 $$2m^2\ln1000/\pi^2$$번이 든다. $$n=255$$이면 약 92,000번이다. 한 변이 두 배가 되면 반복은 네 배가 된다. 더하는 값 $$u$$가 바로 완만한 함수여서 가장 느린 경우에 해당한다.

경계의 차이가 매끄러운 문제를 만들어 0에서 시작했을 때, 오차가 1/1000이 될 때까지의 반복과 시간이다. 모두 NumPy로 구현했고, Jacobi는 위의 비율로 횟수를 구해 한 번의 시간을 곱했다.

| 방법 | 반복 | 시간 |
|:--|--:|--:|
| Jacobi | 86,688 | 39초 |
| Conjugate gradient | 415 | 0.27초 |
| SOR | 360 | 0.34초 |
| Multigrid | 5 | 0.027초 |
| Sine 변환 | 1 | 0.002초 |

SOR은 이웃의 평균으로 가는 양을 $$2/(1+\sin(\pi/m))$$배로 늘린 반복이다. 이 배수에서 필요한 반복이 $$n^2$$ 대신 $$n$$에 비례한다. Multigrid는 절반 크기의 격자로 옮겨 가며 푼다. 원래 격자에서 완만한 오차도 작은 격자에서는 파장이 짧아서 몇 번 만에 없어진다. 격자의 크기와 관계없이 몇 번이면 충분하므로 큰 영상에 알맞다.

영역이 직사각형이면 반복이 필요 없다. 위의 sine 함수들이 고유 벡터이므로 sine 변환을 하고 고윳값으로 나누면 끝난다.

$$\hat u_{kl}=\frac{\hat b_{kl}}{4-2\cos\frac{k\pi}{H+1}-2\cos\frac{l\pi}{W+1}}$$

$$H\times W$$는 안쪽의 크기이고, $$b$$는 경계 옆의 화소에 이웃한 경계 값을 더해 둔 것이다.

## 배경의 무늬를 남기기

$$v_{pq}$$에 꼭 $$g$$의 차이를 넣을 필요는 없다. 이웃 쌍마다 배경의 차이와 비교해서 절댓값이 큰 쪽을 쓰면 물체가 없는 곳에서 배경의 무늬가 살아난다. Mixed gradient라고 한다.

$$v_{pq}=\begin{cases}f_p-f_q&\vert f_p-f_q\vert>\vert g_p-g_q\vert\\g_p-g_q&\text{그 밖}\end{cases}$$

이렇게 고른 $$v$$는 어떤 영상의 차이와도 정확히 같지 않지만, 처음부터 최소제곱으로 정의했으므로 같은 방정식으로 풀린다. 맨 위의 그림에서 나무 둘레의 눈 덩어리가 나무 바로 옆까지 이어지는 것이 이 방법의 결과이다. 구멍이 많은 물체나 글자를 붙일 때 편하다. 물체의 안쪽이 밋밋하면 그 안에도 배경의 무늬가 비친다.

## 조명이 다를 때

같은 재질을 다른 밝기의 조명에서 찍은 두 사진을 생각한다. 반사율을 $$r$$이라고 하면 배경은 $$r$$, 붙일 영상은 $$g=sr$$이다. 정답은 $$r$$이다. 경계의 값을 안으로 이은 조화 함수를 $$M[\cdot]$$이라고 하면 결과는 다음과 같다.

$$h=sr+M[r-sr]=M[r]+s\,(r-M[r])$$

$$r-M[r]$$은 안쪽의 세부이다. 평균 밝기는 맞지만 세부의 대비가 $$s$$배로 남는다. 어두운 사진에서 떼어 붙이면 밋밋하고, 밝은 사진에서 떼어 붙이면 지나치게 진하다.

로그로 바꾸면 $$\log g=\log r+\log s$$이다. 경계의 차이가 상수 $$-\log s$$이므로 안쪽에 더하는 값도 같은 상수이고 결과가 정답과 같아진다. sRGB 값에서 그대로 풀면 그 중간이다. sRGB 값에 0.055를 더한 값은 밝기의 $$1/2.4$$제곱에 비례하므로 대비가 $$s^{1/2.4}$$배가 된다. $$s=1/4$$이면 0.56배이다.

{% include plot.html src="poisson-blending/domain" w=736 h=215 mw=350 mh=400 alt="4분의 1 밝기로 어둡게 만든 고양이 얼굴의 가운데를 원래 밝기의 얼굴에 붙인 결과. 선형 값에서 풀면 한쪽 눈이 거의 사라지고, sRGB에서는 흐리게 남고, 로그에서는 원래와 같다" text="정답과의 PSNR은 선형 24.2dB, sRGB 29.6dB이고, 로그는 정답과 같았다." %}

로그는 어두운 곳의 잡음을 키우고 0에서는 정의되지 않는다. 위의 실험에서는 0인 화소를 1/255로 바꿨다. 이런 문제는 [Retinex](/영상처리/2024/05/29/Retinex/)에서와 같다.

## 맞지 않는 경우

고양이를 하늘에 붙이면 결과가 이상하다.

{% include plot.html src="poisson-blending/cat" w=736 h=285 mw=350 mh=400 alt="어두운 방에서 찍은 고양이를 하늘에 붙인 세 결과. 그대로 붙이면 둘레에 검은 배경이 남고, Poisson blending은 고양이가 하얗게 바래고 눈이 푸른색이 되고, 알파 합성은 원래 색이 유지된다" text="Poisson blending에서는 고양이 화소의 32%가 한 채널 이상에서 최댓값을 넘었다." %}

고양이의 배경은 검은 모니터이고 하늘은 밝다. 이 차이가 고양이 전체에 더해져 털이 하얗게 바래고 눈동자까지 하늘색이 되었다. Poisson blending은 물체와 배경의 밝기 관계를 유지하는 방법이라서, 어두운 배경의 밝은 물체는 밝은 배경의 더 밝은 물체가 된다. 물체의 색을 지켜야 하면 알파 합성이 맞고, 피부나 눈밭처럼 mask 둘레의 재질이 양쪽에서 같을 때 Poisson blending이 맞다.

## OpenCV의 구현

`cv2.seamlessClone`은 앞의 식을 mask 안에서만 풀지 않는다. Mask를 감싸는 직사각형 전체에서 푼다. Mask 안에서는 $$g$$의 차이를, 밖에서는 $$f$$의 차이를 쓰고, 직사각형의 테두리만 배경 값으로 고정한다. 직사각형이라서 sine 변환으로 빠르게 풀리는 대신 mask 밖의 화소도 함께 움직인다.

{% include plot.html src="poisson-blending/cv" w=736 h=285 mw=350 mh=400 alt="나무 모양 mask와 OpenCV의 결과, mask 밖에서 바뀐 밝기. mask를 감싸는 직사각형 안에서 mask에 가까운 배경의 밝기가 달라졌다" text="배경이었던 화소가 255단계에서 최대 17만큼 바뀌었다." %}

직사각형 안이고 mask 밖인 화소의 32%가 1보다 크게 바뀌었다. 눈으로는 알기 어렵지만 배경이 그대로라고 생각하고 두 영상을 빼거나 비교하면 차이가 나온다. Mask 밖을 원래 배경으로 다시 덮으면 경계에 그만큼의 차이가 생긴다.

## 코드

`poisson_blend`는 임의의 mask에서, `blend_rect`는 직사각형에서 푼다. 고양이 사진에서 이마의 털을 가슴으로 옮겨 더한 값의 범위와 두 풀이가 같은지를 확인했다.

```python
import cv2
import numpy as np
import scipy.sparse as sp
from scipy.fft import dstn, idstn
from scipy.sparse.linalg import splu

def poisson_blend(f, g, mask, mixed=False):
    """f 배경, g 붙일 영상, mask 안쪽 화소(bool). 세 배열의 크기는 같다."""
    y, x = np.nonzero(mask)
    n = len(y)
    idx = np.full(mask.shape, -1)
    idx[y, x] = np.arange(n)
    A, b = 4 * sp.eye(n), np.zeros((n, 3))
    for dy, dx in (0, 1), (0, -1), (1, 0), (-1, 0):
        q = y + dy, x + dx
        v = g[y, x] - g[q]
        if mixed:
            w = f[y, x] - f[q]
            v = np.where(abs(w) > abs(v), w, v)
        i = np.nonzero(mask[q])[0]                # 이웃도 mask 안
        j = np.nonzero(~mask[q])[0]               # 이웃이 경계
        A = A - sp.coo_matrix((np.ones(len(i)), (i, idx[q][i])), (n, n))
        b += v
        b[j] += f[q][j]
    h = f.copy()
    h[y, x] = splu(A.tocsc()).solve(b)
    return h

def blend_rect(f, g):
    """바깥 한 줄이 경계인 직사각형. 더할 값을 sine 변환으로 푼다."""
    d = f - g
    b = np.zeros_like(d[1:-1, 1:-1])
    b[0] += d[0, 1:-1]
    b[-1] += d[-1, 1:-1]
    b[:, 0] += d[1:-1, 0]
    b[:, -1] += d[1:-1, -1]
    H, W = b.shape[:2]
    k = 2 - 2 * np.cos(np.pi * np.arange(1, H + 1) / (H + 1))
    l = 2 - 2 * np.cos(np.pi * np.arange(1, W + 1) / (W + 1))
    s = dstn(b, 1, axes=(0, 1)) / (k[:, None, None] + l[:, None])
    h = f.copy()
    h[1:-1, 1:-1] = g[1:-1, 1:-1] + idstn(s, 1, axes=(0, 1))
    return h

f = cv2.imread('cat.webp') / 255.
g = np.roll(f, (260, 60), (0, 1))                 # 이마의 털을 어두운 가슴으로
r = slice(520, 720), slice(400, 600)
f, g = f[r], g[r]
y, x = np.mgrid[:200, :200] - 99.5
mask = x * x + y * y < 90 ** 2
h = poisson_blend(f, g, mask)
ring = (cv2.dilate(mask * np.uint8(1), np.ones((3, 3))) > 0) & ~mask
d, u = (f - g)[ring], (h - g)[mask]
print(f'경계의 차이 {d.min():.3f} ~ {d.max():.3f}')
print(f'더한 값     {u.min():.3f} ~ {u.max():.3f}')

box = np.zeros((200, 200), bool)
box[1:-1, 1:-1] = True
h1, h2 = poisson_blend(f, g, box), blend_rect(f, g)
print(f'직사각형에서 두 풀이의 차 {abs(h1 - h2).max():.0e}')
```

```
경계의 차이 -0.443 ~ 0.400
더한 값     -0.426 ~ 0.380
직사각형에서 두 풀이의 차 4e-14
```

## 결함을 합성할 때

이상 탐지 모델을 정상 영상만으로 학습할 때 다른 곳에서 떼어 온 조각을 붙여 가짜 결함을 만드는 방법이 있다. 그대로 붙이면 직사각형의 경계가 뚜렷해서 모델이 경계만 찾아도 문제가 풀린다. Tan 등의 PII와 Schlüter 등의 NSA는 이 경계를 없애려고 Poisson blending을 쓴다. NSA는 OpenCV의 `seamlessClone`을 쓰고, 물체 영상에서는 mixed gradient가 경계 근처에 자국을 더 자주 만들어 $$g$$의 차이만 썼다고 밝혔다.

정답을 정하는 방법도 달라져야 한다. Mask를 그대로 정답으로 쓰면 실제로는 바뀌지 않은 화소까지 결함이 된다. 사진 한 장 안에서 64×64 조각을 무작위로 40번 옮겨 붙이고 원래 값과 비교했더니, 차이가 255단계에서 2보다 작은 화소가 하늘에서 49%, 고양이 털에서 24%, 눈밭에서 16%였다. NSA는 이 문제 때문에 mask 대신 붙이기 전과 후의 밝기 차이로 정답을 만든다. 직접 구현할 때도 차이를 계산해서 거의 바뀌지 않은 조각은 버리는 편이 좋다.

Mask가 직사각형이 아니면 OpenCV가 mask 밖을 바꾼다는 점도 확인해야 한다. 정상이라고 표시한 화소의 밝기가 달라져 있고, 그 변화는 결함 바로 옆에만 있다.

## 정리

Poisson blending은 붙일 영상에 완만한 값을 더하는 방법이다. 그 값은 경계의 차이로만 정해지고, 짧은 무늬는 경계 근처에서 사라지고 평균적인 차이가 안쪽까지 들어간다. 조명이 다르면 로그에서 풀고, 물체의 색을 지켜야 하면 쓰지 않는다.

## 참고 문헌

- P. Pérez, M. Gangnet, A. Blake, Poisson Image Editing, ACM Transactions on Graphics 22(3), 313-318, 2003
- W. L. Briggs, V. E. Henson, S. F. McCormick, A Multigrid Tutorial, 2nd ed., SIAM, 2000
- J. Tan, B. Hou, T. Day, J. Simpson, D. Rueckert, B. Kainz, Detecting Outliers with Poisson Image Interpolation, MICCAI, 2021
- H. M. Schlüter, J. Tan, B. Hou, B. Kainz, Natural Synthetic Anomalies for Self-Supervised Anomaly Detection and Localization, ECCV, 2022
