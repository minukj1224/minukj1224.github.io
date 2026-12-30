---
layout: post
title: "[영상처리] 이미지 피라미드"
date: 2026-02-08 17:06:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Pyramid
  - Laplacian Pyramid
excerpt: "Gaussian 피라미드와 Laplacian 피라미드의 응답을 유도하고 두 사진을 잇는 데 적용했다. pyrDown을 l번 적용한 결과는 길이가 2^l인 평균 필터를 네 번 적용하고 화소를 고른 것과 같다."
math: true
---

## 소개

나무 사진을 가로로 5픽셀, 세로로 3픽셀 옮기고 밝기를 0.82배로 바꾸어 두 번째 사진을 만들었다. 두 사진을 가운데에서 이으면 다음과 같은 결과가 나온다.

{% include plot.html src="pyramid/blend" w=736 h=215 mw=350 mh=400 alt="두 나무 사진을 가운데에서 이은 네 결과. 그대로 이으면 하늘과 눈밭에 세로 경계가 보이고, 폭 256으로 섞으면 나뭇가지가 이중으로 보인다. 피라미드로 섞으면 경계도 이중으로 보이는 부분도 없다" text="밝기와 위치가 조금 다른 두 사진을 이은 결과." %}

그대로 이으면 밝기의 경계가 보이고, 넓은 폭에서 천천히 섞으면 나뭇가지가 이중으로 보인다. 폭을 32픽셀로 하면 두 문제가 모두 조금씩 남는다. 마지막 그림은 사진을 주파수 대역으로 나누고 대역마다 다른 폭으로 섞은 결과이다. 대역을 나누는 데 이미지 피라미드를 사용했다.

이 글에서는 Gaussian 피라미드와 Laplacian 피라미드의 응답을 유도하고 두 사진을 잇는 방법에 적용한다. 확인한 내용은 다음과 같다.

1. `cv2.pyrDown`을 $$l$$번 적용한 결과는 길이가 $$2^l$$인 평균 필터를 네 번 적용하고 $$2^l$$ 간격으로 화소를 고른 것과 같다.
2. `cv2.pyrDown`의 픽셀 좌표는 `cv2.resize`와 다르다. 다섯 번 줄인 영상의 좌표를 `cv2.resize`의 식으로 되돌리면 15.5픽셀 어긋난다. Stride가 있는 convolution의 feature에도 같은 문제가 있다.
3. 폭 256으로 섞으면 경계 근처의 고주파 에너지가 절반이 된다. 피라미드로 섞으면 95% 이상 남는다.
4. 8비트 영상에 `cv2.subtract`를 써서 Laplacian 피라미드를 만들면 복원한 영상이 원본과 다르다. 고양이 사진에서는 PSNR이 19.7dB이다.

## Gaussian 피라미드

영상을 흐리게 하고 짝수 번째 화소만 고르면 크기가 절반인 영상이 된다. 이 과정을 반복해 얻은 영상들을 Gaussian 피라미드라고 한다. 원본을 0층 $$G_0$$이라고 하면 다음 층은 아래 식으로 구한다. 영상에는 가로와 세로로 나누어 적용한다.

$$G_{l+1}[i]=\sum_{k=-2}^{2}w[k]\,G_l[2i+k]$$

Burt와 Adelson은 1983년 논문에서 $$w=(c,b,a,b,c)$$에 두 조건을 두었다. 첫째, 가중치의 합은 1이다. 둘째, 모든 화소가 다음 층에 주는 가중치의 합이 같다. 짝수 번째 화소가 주는 가중치는 $$a$$ 한 번과 $$c$$ 두 번이고 홀수 번째 화소는 $$b$$ 두 번이다.

$$\begin{aligned}a+2b+2c&=1\\[4pt]a+2c&=2b\end{aligned}$$

풀면 $$b=1/4$$, $$c=1/4-a/2$$이고 $$a$$ 하나가 남는다. 이 필터의 응답은 다음과 같다.

$$H(u)=a+\frac12\cos2\pi u+\left(\frac12-a\right)\cos4\pi u$$

$$u=1/2$$를 넣으면 0이다. 둘째 조건은 Nyquist 주파수의 응답이 0이라는 조건과 같다. OpenCV의 `pyrDown`은 $$a=3/8$$을 사용한다. 이때 $$w=(1,4,6,4,1)/16$$이고 응답은 한 항으로 정리된다.

$$H(u)=\cos^4\pi u$$

$$l$$번 반복하면 응답을 곱한다. $$k$$번 줄인 영상에서의 주파수는 원본의 $$2^k$$배이므로 다음과 같다.

$$H_l(u)=\prod_{k=0}^{l-1}\cos^4(2^k\pi u)$$

$$\sin2\theta=2\sin\theta\cos\theta$$를 반복해서 쓰면 cosine의 곱을 하나의 식으로 바꿀 수 있다.

$$\prod_{k=0}^{l-1}\cos(2^k\theta)=\frac{\sin(2^l\theta)}{2^l\sin\theta}$$

따라서 응답은 다음과 같다.

$$H_l(u)=\left[\frac{\sin(2^l\pi u)}{2^l\sin\pi u}\right]^4$$

괄호 안은 [Gaussian Filter](/영상처리/2026/01/27/Gaussian-Filter/)에서 본 길이가 $$2^l$$인 평균 필터의 응답이다. $$l$$번 줄인 영상은 원본에 이 필터를 네 번 적용하고 $$2^l$$ 간격으로 화소를 고른 것과 같다. 길이가 $$L$$인 평균 필터의 분산은 $$(L^2-1)/12$$이므로 네 번 적용한 필터의 표준편차는 다음과 같다.

$$\sigma_l=\sqrt{\frac{4^l-1}3}$$

| 층 | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| 원본 픽셀 | 1 | 2.24 | 4.58 | 9.22 | 18.5 |
| 그 층의 픽셀 | 0.5 | 0.56 | 0.57 | 0.58 | 0.58 |

원본을 기준으로 하면 층마다 두 배로 흐려지지만, 그 층의 픽셀을 기준으로 하면 $$1/\sqrt3=0.577$$에 가까운 값으로 일정하다. 그래서 같은 크기의 필터나 모델을 모든 층에 적용해 여러 크기의 물체를 찾을 수 있다.

`pyrDown`은 alias가 적고 흐린 편이다. $$u=1/4$$ 위의 주파수는 줄인 뒤에 alias가 되는데, 백색 잡음을 넣으면 이 구간의 에너지 중 0.8%만 남는다. 2×2 화소를 평균하는 `INTER_AREA`에서는 18%가 남는다. 대신 남아야 하는 $$u=1/8$$의 진폭이 `pyrDown`에서는 0.73배, `INTER_AREA`에서는 0.92배가 된다.

## 픽셀 좌표

`pyrDown`은 짝수 번째 화소를 고르므로 $$l$$층의 $$i$$번 픽셀은 원본의 $$2^l\,i$$번 픽셀에 놓인다. [앞 글](/영상처리/2026/02/05/Interpolation-and-Resizing/)에서 본 `cv2.resize`의 식으로는 $$2^l(i+1/2)-1/2$$이다. 두 값의 차이는 다음과 같다.

$$2^l\left(i+\tfrac12\right)-\tfrac12-2^l\,i=\frac{2^l-1}2$$

원본의 400번 픽셀에 중심이 있는 점을 다섯 번 줄이면 `pyrDown`에서는 12.5에 놓이고 `INTER_AREA`로 절반씩 줄이면 12.02에 놓인다. 5층의 차이는 원본의 픽셀로 15.5이다.

Stride가 있는 convolution도 같은 방법으로 계산할 수 있다. Kernel의 크기가 $$K$$, stride가 $$s$$, padding이 $$p$$이면 출력의 $$i$$번 픽셀은 입력의 $$si-p$$부터 $$K$$개를 읽는다. 읽는 범위의 중심은 다음과 같다.

$$si+\frac{K-1}2-p$$

$$K-2p=s$$이면 `cv2.resize`의 식과 같고, $$K-2p=1$$이면 `pyrDown`의 식과 같다. $$K=3$$, $$s=2$$, $$p=1$$인 convolution은 뒤의 경우이고, 겹치지 않는 patch를 쓰는 $$K=s$$, $$p=0$$은 앞의 경우이다.

## Laplacian 피라미드

$$l+1$$층의 영상을 다시 두 배로 늘려 $$l$$층에서 빼면 줄이면서 없어진 성분이 남는다. 늘릴 때는 화소 사이에 0을 넣고 $$2w$$를 적용한다. OpenCV의 `pyrUp`이 이 계산을 한다. 층이 $$n$$개이면 다음과 같이 만든다.

$$\begin{aligned}L_l&=G_l-\mathrm{up}(G_{l+1}),\quad l<n\\[4pt]L_n&=G_n\end{aligned}$$

원본은 가장 작은 층에서 시작해 $$G_l=L_l+\mathrm{up}(G_{l+1})$$로 복원한다. 뺀 값을 그대로 더하므로 $$w$$가 어떤 필터여도 정확하게 복원된다. 화소의 수는 $$1+1/4+1/16+\cdots=4/3$$배이다.

{% include plot.html src="pyramid/levels" w=736 h=275 mw=350 mh=510 alt="고양이 사진의 Gaussian 피라미드와 Laplacian 피라미드. Laplacian 피라미드의 큰 층에는 털과 수염 같은 가는 선이, 작은 층에는 얼굴의 윤곽이 남아 있다" text="고양이 사진의 두 피라미드. Laplacian 피라미드는 값에 4를 곱하고 128을 더해 표시했고, 가장 작은 영상은 남은 \(G_3\)이다." %}

줄였다가 늘리면 주파수 $$u$$의 진폭에 $$H(u)$$가 두 번 곱해진다. Alias를 빼고 계산한 $$l$$층의 응답은 다음과 같다.

$$B_l(u)=H_l(u)\left[1-\cos^8(2^l\pi u)\right]$$

{% include plot.html src="pyramid/response" w=736 h=290 mw=350 mh=540 alt="Gaussian 피라미드와 Laplacian 피라미드의 주파수 응답. Gaussian 피라미드는 층이 올라갈수록 낮은 주파수만 통과시키고, Laplacian 피라미드의 각 층은 중심이 절반씩 낮아지는 대역을 통과시킨다" text="층별 응답. 가로축은 원본의 주파수이고 로그 눈금이다." %}

0층은 고주파만 통과시키고 1층부터는 정해진 대역만 통과시킨다. 응답이 최대인 주파수는 1층에서 0.116, 2층에서 0.056, 3층에서 0.028로 절반씩 낮아진다. 최대의 절반이 넘는 구간은 두 옥타브 정도이다.

이름에 Laplacian이 들어간 이유도 이 식에서 알 수 있다. $$u$$가 작으면 $$1-\cos^8\pi u\approx(2\pi u)^2$$이고, 이것은 부호를 바꾼 2차 미분의 응답이다. 완만하게 변하는 부분에서 $$L_l$$은 그 층의 픽셀을 단위로 구한 $$-\nabla^2G_l$$과 같다.

대부분의 값이 0에 가까운 것도 특징이다. 고양이 사진의 밝기는 표준편차가 61인데 0층부터 2층까지의 표준편차는 5.9, 7.6, 10.6이다. Burt와 Adelson은 이 성질을 영상 압축에 사용했다.

## 대역별로 섞기

위치가 어긋난 두 영상을 섞으면 고주파가 줄어든다. 세기가 같은 두 신호를 $$m$$과 $$1-m$$의 비율로 섞고 상관계수를 $$\rho$$라고 하면 에너지는 다음과 같이 변한다.

$$m^2+(1-m)^2+2m(1-m)\rho$$

$$m=1/2$$이면 $$(1+\rho)/2$$이다. 가는 무늬는 몇 픽셀만 어긋나도 $$\rho$$가 0에 가까우므로 에너지가 절반이 된다. 주파수가 $$u$$인 사인파를 $$d$$픽셀 옮기면 진폭이 $$\vert\cos\pi ud\vert$$배가 되고, $$d=5$$이면 주기가 10픽셀인 무늬는 없어진다.

따라서 고주파는 좁은 폭에서 바꾸어야 이중으로 보이지 않고, 저주파는 넓은 폭에서 바꾸어야 밝기의 경계가 보이지 않는다. Burt와 Adelson은 같은 해의 다른 논문에서 Laplacian 피라미드의 층마다 따로 섞는 방법을 제안했다. 두 영상의 피라미드를 $$L^A$$, $$L^B$$라고 하고, 영상을 고르는 mask의 Gaussian 피라미드를 $$M$$이라고 하면 다음과 같다.

$$L_l=M_l\,L^A_l+(1-M_l)\,L^B_l$$

$$M_0$$은 0과 1만 있는 계단이고 층이 올라갈수록 흐려진다. $$l$$층의 mask를 원본 크기로 늘리면 흐린 정도가 한 번 더 더해지므로 표준편차는 $$\sigma_l$$의 $$\sqrt2$$배이다.

$$\sqrt{\frac{2(4^l-1)}3}\approx0.82\cdot2^l$$

1층은 1.4픽셀, 3층은 6.5픽셀, 5층은 26픽셀이다. 밝기만 다른 평평한 두 영상에서는 마지막 층을 뺀 나머지가 모두 0이므로, 밝기의 경계는 마지막 층의 mask로 정해진다. 층이 6개이면 표준편차가 52픽셀이다.

{% include plot.html src="pyramid/mask" w=736 h=290 mw=350 mh=540 alt="층별 mask의 단면과 눈밭의 평균 밝기. mask는 층이 올라갈수록 넓은 폭에서 변하고, 피라미드로 섞은 눈밭의 밝기는 200픽셀 정도의 폭에서 매끄럽게 변한다" text="원본 크기로 늘린 층별 mask와, 섞은 뒤 눈밭의 밝기. 밝기는 80행을 평균했다." %}

경계에서 32픽셀 안에 있는 나무의 고주파 에너지를 두 원본의 평균과 비교했다. 눈밭의 변화는 이웃한 픽셀 사이의 가장 큰 밝기 차이이고, 섞기 전의 사진에서도 0.42이다.

| 방법 | 눈밭의 변화 | 0층 에너지 | 1층 에너지 |
|---|---|---|---|
| 그대로 이음 | 36.6 | 97% | 99% |
| 폭 32 | 1.34 | 75% | 75% |
| 폭 256 | 0.46 | 50% | 46% |
| 피라미드 | 0.55 | 96% | 95% |

층의 수는 두 영상이 겹치는 폭으로 정한다. 마지막 mask의 전환 구간을 표준편차의 네 배로 보면 $$3.3\cdot2^n$$픽셀이다. 겹치는 폭이 $$W$$이면 $$n\le\log_2(W/3.3)$$이고, $$W=256$$이면 6이다.

## 구현

`pyrDown`과 `pyrUp`을 직접 만들어 OpenCV와 비교하고, 세 번 줄인 영상이 길이가 8인 평균 필터를 네 번 적용한 결과와 같은지 확인한다. 길이가 짝수인 필터는 중심이 반 픽셀 치우치므로 두 번씩 반대 방향으로 놓는다.

```python
import cv2
import numpy as np
from skimage import data

w = np.array([1, 4, 6, 4, 1]) / 16

def down(x):
    return cv2.sepFilter2D(x, -1, w, w)[::2, ::2]

def up(x, shape):
    y = np.zeros(shape, x.dtype)
    y[::2, ::2] = x
    return cv2.sepFilter2D(y, -1, 2 * w, 2 * w)

x = data.camera().astype(np.float64)
a = down(x)
print("pyrDown", np.abs(a - cv2.pyrDown(x)).max())
print("pyrUp", np.abs(up(a, x.shape) - cv2.pyrUp(a)).max())

small = down(down(down(x)))
box = x
for anchor in ((3, 3), (4, 4), (3, 3), (4, 4)):
    box = cv2.blur(box, (8, 8), anchor=anchor)
d = np.abs(small - box[::8, ::8])[4:-4, 4:-4]
print("box filter", d.max().round(10))
```

```
pyrDown 0.0
pyrUp 0.0
box filter 0.0
```

다음은 Laplacian 피라미드로 두 영상을 섞는 함수이다. 두 번째 영상은 소개와 같은 방법으로 만들었다.

```python
def laplacian(x, n):
    bands = []
    for _ in range(n):
        low = down(x)
        bands.append(x - up(low, x.shape))
        x = low
    return bands + [x]

def collapse(bands):
    x = bands[-1]
    for band in bands[-2::-1]:
        x = band + up(x, band.shape)
    return x

def blend(a, b, mask, n):
    out = []
    for p, q in zip(laplacian(a, n), laplacian(b, n)):
        out.append(mask * p + (1 - mask) * q)
        mask = down(mask)
    return collapse(out)

print("restore", np.abs(collapse(laplacian(x, 6)) - x).max().round(10))

y = 0.82 * np.roll(x, (-3, -5), (0, 1))
col = np.tile(np.arange(512.0), (512, 1))
hard = (col < 256).astype(np.float64)
wide = np.clip(0.5 - (col - 255.5) / 256, 0, 1)
near = np.s_[8:-8, 224:288]

def energy(v):
    return np.mean(laplacian(v, 1)[0][near] ** 2)

results = {
    "hard": hard * x + (1 - hard) * y,
    "wide": wide * x + (1 - wide) * y,
    "pyramid": blend(x, y, hard, 6),
}
for name, v in results.items():
    keep = 2 * energy(v) / (energy(x) + energy(y))
    print(f"{name}: detail energy {keep:.2f}")
```

```
restore 0.0
hard: detail energy 1.04
wide: detail energy 0.48
pyramid: detail energy 0.91
```

마지막으로 8비트 영상에서 `cv2.subtract`를 쓴 결과를 확인한다.

```python
u = data.camera()
half = cv2.pyrDown(u)
blur = cv2.pyrUp(half)
wrong = cv2.add(cv2.subtract(u, blur), blur)
right = (u.astype(np.int16) - blur) + blur
for name, v in (("cv2.subtract", wrong), ("int16", right)):
    e = v.astype(float) - u
    print(f"{name}: max error {np.abs(e).max():.0f}, mean {e.mean():.2f}")
```

```
cv2.subtract: max error 87, mean 2.81
int16: max error 0, mean 0.00
```

## 모델을 만들 때 주의할 점

Laplacian 피라미드는 음수를 저장할 수 있는 자료형으로 만들어야 한다. `cv2.subtract`는 8비트 영상에서 음수를 0으로 바꾸므로 주변보다 어두운 성분이 모두 없어진다. OpenCV의 이미지 피라미드 예제도 `cv.imread`로 읽은 영상에 `cv.subtract`를 바로 쓴다. 이 방법으로 5층을 만들고 복원하면 고양이 사진은 PSNR이 19.7dB이고 평균 밝기가 18.7 커진다. 나무 사진은 25.7dB이다.

Feature map의 좌표도 확인해야 한다. Kernel이 3이고 padding이 1인 stride 2 convolution을 세 번 쓰면 feature의 $$i$$번 픽셀은 입력의 $$8i$$번 픽셀을 중심으로 계산된다. 이 feature를 `F.interpolate(align_corners=False)`로 입력 크기까지 늘리면 $$8i+3.5$$번 픽셀에 놓인다. PyTorch에서 가중치를 모두 같은 값으로 놓고 중심이 120인 점을 넣었더니 결과의 중심이 123.5였다. 2×2 patch를 세 번 쓰면 120이었다. 학습으로 위치를 보정하는 detection head에서는 문제가 작지만, 학습한 backbone의 feature를 바로 늘려 anomaly map이나 유사도 지도를 만들 때는 $$(s-1)/2$$픽셀이 그대로 위치 오차가 된다.

여러 크기의 물체를 찾을 때는 영상 피라미드와 feature 피라미드 중에서 고른다. 영상 피라미드는 크기가 두 배가 되는 동안 $$q$$장을 만들면 처리할 화소가 $$1/(1-2^{-2/q})$$배가 되고, 물체의 크기와 모델이 학습한 크기의 차이는 최대 $$2^{1/(2q)}$$배이다.

| $$q$$ | 1 | 2 | 3 | 5 |
|---|---|---|---|---|
| 화소의 수 | 1.33배 | 2.00배 | 2.70배 | 4.13배 |
| 크기의 차이 | 41% | 19% | 12% | 7% |

FPN은 영상을 한 번만 처리하고 backbone의 층을 피라미드로 사용한다. 깊은 층을 nearest로 두 배 늘려 얕은 층에 더하고, 늘리면서 생긴 alias를 줄이기 위해 3×3 convolution을 적용한다. 넓이가 $$S$$인 물체는 다음 층에서 처리한다.

$$l=\left\lfloor4+\log_2\frac{\sqrt S}{224}\right\rfloor$$

크기가 224×224이면 4층이고 절반이 될 때마다 한 층씩 내려간다. 한 층이 맡는 크기의 범위는 두 배이다. 학습 데이터의 물체가 대부분 한 범위에 들어가면 나머지 층은 거의 학습되지 않으므로, 물체 크기의 분포를 먼저 확인하는 것이 좋다.

Laplacian 피라미드의 층마다 L1 loss를 구해 더하는 방법은 영상을 생성하는 모델에서 사용한다. 층마다 화소의 수가 1/4로 줄어들기 때문에 합을 쓰는지 평균을 쓰는지에 따라 가중치가 크게 달라진다. 진폭이 1인 사인파 오차를 넣고 5층의 loss를 구했다. 합으로 구한 값도 비교를 위해 전체 화소 수로 나누었다.

| 오차의 주기 | 2.5 | 8 | 16 | 64 |
|---|---|---|---|---|
| 화소의 L1 평균 | 0.65 | 0.62 | 0.64 | 0.64 |
| 층마다 평균 | 0.66 | 0.91 | 0.94 | 0.81 |
| 층마다 합 | 0.65 | 0.42 | 0.19 | 0.02 |
| 합에 $$2^l$$을 곱함 | 0.65 | 0.57 | 0.35 | 0.10 |

층마다 평균하면 모든 주파수의 가중치가 비슷하다. 합을 쓰면 저주파의 오차가 거의 반영되지 않는다. Niklaus와 Liu는 2018년에 frame interpolation 모델을 학습하면서 마지막 행의 정의를 사용했다. 논문의 식을 `F.l1_loss`의 기본값인 평균으로 옮기면서 $$2^l$$을 그대로 곱하면 의도와 반대로 저주파의 가중치가 커진다.

물체를 다른 배경에 붙여 학습 데이터를 만들 때도 경계가 문제가 된다. Dwibedi 등은 2017년에 물체를 그대로 붙이면 detector가 물체 대신 경계의 흔적을 학습한다고 설명했다. 섞지 않은 데이터로 학습하면 mAP가 65.9이고, 같은 장면을 여러 방법으로 섞은 영상을 모두 넣으면 73.7이었다. 한 가지 방법으로 자연스럽게 섞는 것보다 경계의 모양을 다양하게 만드는 것이 효과가 컸다.

## 정리

`pyrDown`을 반복한 결과는 평균 필터를 네 번 적용한 것과 같고, 층마다 흐린 정도가 픽셀 단위로 일정하다. Laplacian 피라미드는 영상을 두 옥타브 정도의 대역으로 나누며, 대역마다 다른 폭을 쓰면 밝기의 경계와 이중으로 보이는 문제를 함께 줄일 수 있다. 픽셀 좌표와 자료형, 층별 가중치는 코드에서 오류가 드러나지 않으므로 따로 확인해야 한다.

다음 글에서는 카메라에서 생기는 잡음을 모델로 나타내고 사진에서 잡음의 크기를 추정하는 방법을 다룬다.

## 참고 문헌

- P. J. Burt, E. H. Adelson, The Laplacian Pyramid as a Compact Image Code, IEEE Transactions on Communications 31(4), 532-540, 1983
- P. J. Burt, E. H. Adelson, A Multiresolution Spline with Application to Image Mosaics, ACM Transactions on Graphics 2(4), 217-236, 1983
- T.-Y. Lin, P. Dollár, R. Girshick, K. He, B. Hariharan, S. Belongie, Feature Pyramid Networks for Object Detection, CVPR, 2017, [arXiv 1612.03144](https://arxiv.org/abs/1612.03144)
- S. Niklaus, F. Liu, Context-aware Synthesis for Video Frame Interpolation, CVPR, 2018, [arXiv 1803.10967](https://arxiv.org/abs/1803.10967)
- D. Dwibedi, I. Misra, M. Hebert, Cut, Paste and Learn: Surprisingly Easy Synthesis for Instance Detection, ICCV, 2017, [arXiv 1708.01642](https://arxiv.org/abs/1708.01642)
