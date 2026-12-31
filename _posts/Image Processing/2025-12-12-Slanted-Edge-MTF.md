---
layout: post
title: "[영상처리] MTF와 Slanted Edge"
date: 2025-12-12 22:18:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Camera Geometry
  - MTF
  - Slanted Edge
  - Image Quality
excerpt: "카메라와 영상처리가 세밀한 무늬를 얼마나 남기는지 나타내는 MTF를 기울인 에지 하나로 재는 방법을 유도한다. 에지의 각도, 직선의 오차, 잡음, 감마가 결과를 얼마나 바꾸는지 식과 실험으로 확인하고, 잡음 제거 모델이 에지와 털을 다르게 다루는 것을 잰다."
math: true
---

## 소개

영상의 선명도를 숫자 하나로 말할 때 MTF50을 많이 쓴다. 줄무늬를 촬영했을 때 대비가 절반으로 줄어드는 주파수다. 간격이 다른 줄무늬를 여러 개 촬영하지 않아도, 조금 기울어진 에지 하나가 있으면 모든 주파수의 값을 한 번에 계산할 수 있다. 카메라 해상도의 표준인 ISO 12233에 들어 있는 방법이다.

{% include plot.html src="mtf/hook" w=736 h=212 mw=350 mh=420 alt="고양이 털의 네 영상. 원본에는 가는 털이 보이고, 잡음을 더했다가 NLM과 DnCNN으로 없앤 영상에서는 가는 털이 줄어들었다" text="고양이의 옆구리. 숫자는 같은 사진의 모니터 테두리에서 잰 MTF50(cycles/화소)이다. 잡음의 표준편차는 8이고, 털이 보이도록 대비를 1.6배로 키웠다." %}

이 숫자는 영상의 실제 모습과 맞지 않을 때가 있다. 위의 DnCNN 결과는 MTF50이 원본보다 높지만 털은 원본보다 적게 남았다. 이 글에서는 기울인 에지로 MTF를 재는 식을 유도해 직접 구현하고, 에지로 잰 값을 믿을 수 없는 경우를 확인한다.

1. 5도 기울인 에지 100행으로 잰 MTF는 정답과 0.001까지 맞는다.
2. 기울기가 $$p/q$$인 에지에서는 표본의 간격이 $$1/\sqrt{p^2+q^2}$$화소다. $$p^2+q^2<16$$이면 계산에 쓰는 칸이 비고, 45도에서는 오차가 43%였다.
3. 직선의 각도가 $$\delta$$만큼 틀리면 $$\operatorname{sinc}(L\delta u)$$가 곱해진다. $$L=100$$행에서 0.1도가 틀리면 Nyquist 주파수의 값이 1.2% 낮아진다.
4. DnCNN은 0.2 cycles/화소에서 에지의 응답을 7% 키웠고, 같은 주파수에서 털의 응답은 46%만 남겼다.

## 에지에서 MTF까지

점 하나가 퍼지는 모양인 PSF를 $$h(x,y)$$라고 쓴다. 촬영이 선형이고 위치에 따라 바뀌지 않으면 [합성곱 정리](/영상처리/2023/02/18/Convolution-Theorem/)에 따라 줄무늬의 주기는 그대로이고 진폭만 $$\vert H(u,v)\vert$$배가 된다. MTF는 이 값을 밝기의 평균이 바뀌지 않도록 맞춘 것이다.

$$
\mathrm{MTF}(u,v) = \frac{\vert H(u,v)\vert}{H(0,0)}
$$

이제 $$x>0$$에서 밝은 세로 에지를 촬영한다. 흐려진 에지의 단면 $$E(x)$$는 PSF를 $$y$$로 적분하고 $$x$$로 누적한 값이다. $$y$$로 적분한 $$l(x)$$는 가는 선 하나를 촬영했을 때의 단면과 같다.

$$
E(x) = \int_{-\infty}^{x} l(t)\,dt,\qquad l(x)=\int h(x,y)\,dy
$$

따라서 에지의 단면을 미분하면 $$l$$이 나오고, 이를 푸리에 변환하면 2차원 $$H$$의 한 단면이 된다.

$$
\begin{aligned}
\int l(x)\,e^{-i2\pi ux}\,dx &= \iint h(x,y)\,e^{-i2\pi ux}\,dx\,dy \\[4pt]
&= H(u,0)
\end{aligned}
$$

에지 하나로 에지에 수직인 방향의 모든 주파수를 얻는 이유다. 방향마다 흐림이 다르면 에지도 여러 방향으로 놓아야 한다.

렌즈가 이상적이어도 MTF는 1이 아니다. 화소는 자기 넓이에 들어온 빛을 모두 더하므로 폭이 1인 사각형의 MTF가 곱해진다.

$$
\frac{\vert\sin\pi u\vert}{\pi u} = \vert\operatorname{sinc}u\vert
$$

Nyquist 주파수인 $$u=0.5$$에서 $$2/\pi=0.64$$다. [렌즈의 흐림](/영상처리/2025/12/02/Lens-and-Depth-of-Field/)과 그 뒤의 선형 처리도 각자의 MTF만큼 곱해진다. $$u$$가 0.5보다 큰 곳에 남은 응답은 촬영한 뒤 [aliasing](/영상처리/2023/01/26/Sampling-and-Aliasing/)으로 나타난다.

## 에지를 기울이는 이유

에지가 화소의 열과 나란하면 모든 행이 같은 위치에서 표본을 얻는다. 표본의 간격이 1화소라서 스펙트럼에는 1만큼 옮긴 사본이 더해진다. 표본의 위치와 에지의 차이를 $$\varphi$$라고 쓰면 다음과 같다.

$$
\begin{aligned}
&\sum_n l(n-\varphi)\,e^{-i2\pi un} \\[2pt]
&\quad = \sum_k H(u-k)\,e^{-i2\pi(u-k)\varphi}
\end{aligned}
$$

$$u=0.5$$에서는 $$k=0$$과 $$k=1$$인 항의 크기가 같다. 두 항을 더하면 크기가 $$2H(0.5)\,\vert\cos\pi\varphi\vert$$가 된다. MTF가 0.289인 합성 에지를 한 행만으로 재면 에지의 위치에 따라 0부터 0.578까지 나왔다. 정답의 두 배까지 바뀌므로 쓸 수 없는 값이다.

에지를 $$\theta$$만큼 기울이면 행이 하나 바뀔 때마다 $$\varphi$$가 $$\tan\theta$$씩 바뀐다. 5도에서는 11.4행마다 한 화소를 지난다. 에지의 직선을 $$x=a+y\tan\theta$$로 맞추고, 모든 화소를 에지까지의 거리로 옮기면 간격이 촘촘한 단면을 얻는다.

$$
d = (x-a-y\tan\theta)\cos\theta
$$

{% include plot.html src="mtf/esf" w=736 h=300 mw=350 mh=520 alt="고양이 사진의 모니터 테두리와 에지까지의 거리에 따른 밝기. 한 행의 표본은 1화소 간격이고 100행을 모으면 에지의 단면이 촘촘하게 채워진다" text="고양이 사진에서 모니터와 벽의 경계. 주황색 선은 맞춘 직선이고 기울기는 5.2도다. 그래프는 행마다 어두운 쪽을 0, 밝은 쪽을 1로 맞추어 그렸다. 에지 바로 옆이 1보다 밝은 것은 카메라나 저장 과정에서 선명하게 만든 흔적으로 본다." %}

간격이 얼마나 촘촘해지는지는 기울기가 정한다. $$\tan\theta$$가 기약분수 $$p/q$$이면 $$\cos\theta=q/\sqrt{p^2+q^2}$$이므로 거리를 다음과 같이 쓸 수 있다.

$$
d = \frac{qx-py}{\sqrt{p^2+q^2}} - a\cos\theta
$$

$$x$$와 $$y$$가 정수일 때 $$qx-py$$는 정수이고, $$p$$와 $$q$$가 서로소이므로 모든 정수가 될 수 있다. 표본은 행을 아무리 늘려도 $$1/\sqrt{p^2+q^2}$$화소 간격으로만 놓인다. 거리를 1/4화소 칸으로 나누어 평균할 때 빈 칸이 없으려면 $$p^2+q^2\ge16$$이어야 한다. 0도에서 45도 사이에서 이 조건을 어기는 기울기는 0, 1/3, 1/2, 2/3, 1의 다섯 개다.

{% include plot.html src="mtf/ang" w=736 h=280 mw=350 mh=300 alt="에지의 각도에 따른 최대 오차. 0도, 기울기 1/3, 1/2, 2/3, 1인 각도에서 29%에서 50%까지 솟고 1도에서 10도 사이에서는 5% 이하다" text="합성 에지 100행으로 잰 MTF의 최대 상대 오차. 주파수는 0.5 cycles/화소까지이고, 에지의 위치 세 개 가운데 가장 큰 값이다. 직선은 정답을 썼다." %}

각도를 0.25도씩 바꾸며 재어 보니 다섯 기울기에서 오차가 29%에서 50%까지 커졌다. 1도와 10도 사이에서는 5%를 넘지 않았고 5도에서는 0.8%였다. 0도 근처에서도 오차가 크다. 100행에서 한 화소를 지나려면 $$\tan\theta\ge1/100$$, 곧 0.57도가 넘어야 한다.

## 계산 순서와 보정

계산은 네 단계다. 행마다 미분의 무게중심을 구해 직선을 맞춘다. 모든 화소를 거리에 따라 1/4화소 칸에 넣어 평균한다. 이웃한 칸의 차이를 구한다. Hamming 창을 곱해 DFT의 크기를 구하고 $$u=0$$의 값으로 나눈다.

이 과정도 단면을 흐리게 한다. 칸 안의 평균은 폭이 1/4인 사각형과의 합성곱이다. 이웃한 칸의 차이도 미분을 폭 1/4로 평균한 값이다.

$$
\frac{E(d+\tfrac18)-E(d-\tfrac18)}{1/4} = 4\int_{-1/8}^{1/8} l(d+t)\,dt
$$

두 단계가 $$\operatorname{sinc}(u/4)$$를 한 번씩 곱하므로 결과를 $$\operatorname{sinc}^2(u/4)$$로 나누어야 한다. Nyquist 주파수에서 이 값은 0.950이다. 보정하지 않은 결과는 정답의 0.953배였다. 표준의 초기 절차를 설명한 Burns(2000)는 미분에 $$[-\tfrac12, 0, \tfrac12]$$를 쓰고 이 영향은 보정하지 않는다고 적었다. 차이를 구하는 간격이 두 배이므로 $$\operatorname{sinc}(u/2)$$가 곱해져 Nyquist 주파수에서 10%가 낮아진다. 프로그램마다 결과가 조금씩 다를 때 확인할 부분이다.

## 직선이 틀렸을 때

맞춘 직선의 각도가 $$\delta$$만큼 틀리면 행 $$y$$의 거리가 $$\delta y$$만큼 어긋난다. $$L$$행을 모으면 단면이 폭 $$L\delta$$인 사각형으로 한 번 더 흐려진다.

$$
\frac{\mathrm{MTF}_\delta(u)}{\mathrm{MTF}(u)} = \operatorname{sinc}(L\delta u) \approx 1-\frac{(\pi L\delta u)^2}{6}
$$

100행을 쓸 때 Nyquist 주파수의 값이 1% 낮아지는 각도는 0.09도다. 200행에서 0.2도를 일부러 틀리게 했을 때 0.813배가 나왔고 식은 0.811배다. 무게중심으로 맞춘 직선은 이보다 훨씬 정확하다. 대비가 150이고 잡음의 표준편차가 2일 때 각도의 표준편차는 0.011도였다.

실제 사진에서는 에지가 휘어 있는 것이 더 문제다. 렌즈의 왜곡으로 가운데와 끝이 $$e$$화소만큼 벌어진 포물선이 되었다면 거리의 오차가 $$et^2$$ 꼴이 된다. $$t$$는 가운데에서 0, 끝에서 1인 위치다.

$$
\left\vert\int_0^1 e^{-i2\pi uet^2}\,dt\right\vert \approx 1-\frac{2}{45}(2\pi ue)^2
$$

근사는 $$t^2$$의 분산 $$1/5-1/9=4/45$$를 넣은 것이다. $$e=0.5$$화소이면 Nyquist 주파수에서 식은 0.895배, 휜 합성 에지로 잰 값은 0.899배다. 고양이 사진의 모니터 테두리는 250행을 모두 쓰면 직선에서 0.4화소까지 벗어나고 MTF50이 0.327이다. 아래쪽 100행만 쓰면 0.432로 올라간다. 2023년에 나온 ISO 12233의 네 번째 판은 이런 오차를 줄이도록 직선 대신 5차 다항식을 맞춘다.

## 잡음과 감마

행을 줄이면 잡음이 문제가 된다. 폭이 1/4화소인 칸에는 표본이 $$L/4$$개 들어가므로 칸의 분산은 $$4\sigma^2/L$$이다. 이웃한 칸의 차이를 구하면 주파수 $$u$$의 성분에 $$\vert1-e^{-i\pi u/2}\vert=2\sin(\pi u/4)$$가 곱해진다. 창의 폭이 $$W$$화소이면 칸이 $$4W$$개이고, 창을 제곱한 값의 평균을 $$\kappa$$라고 쓴다. 신호와 위상이 같은 성분만 크기를 바꾸므로 분산의 절반을 쓴다.

$$
\sigma_{\mathrm{MTF}}(u) = \frac{\sigma}{\Delta E}\sqrt{\frac{32W\kappa}{L}}\;\frac{\sin(\pi u/4)}{\operatorname{sinc}^2(u/4)}
$$

$$\Delta E$$는 에지의 대비이고 Hamming 창의 $$\kappa$$는 0.394다. 높은 주파수일수록 오차가 크고, 행을 네 배로 늘려야 절반이 된다. 잡음을 400번 바꾸어 잰 표준편차와 비교하면 다음과 같다. 대비는 150, 주파수는 0.5 cycles/화소다.

| 행 | 창의 폭 | 잡음 | 측정 | 식 |
|---:|---:|---:|---:|---:|
| 100 | 32 | 2 | 0.0103 | 0.0108 |
| 100 | 16 | 2 | 0.0075 | 0.0076 |
| 400 | 32 | 2 | 0.0050 | 0.0054 |
| 100 | 32 | 6 | 0.0333 | 0.0324 |

감마도 확인해야 한다. MTF는 빛의 양에 비례하는 값에서 정의했지만 파일에는 [감마](/영상처리/2024/04/03/Gamma-and-Color-Space/)가 적용된 값이 들어 있다. 합성 에지에 sRGB의 감마를 적용한 채로 재면 어두운 쪽과 밝은 쪽의 비가 클수록 MTF50이 낮아졌다. 비가 4일 때는 1.5%, 20일 때는 6%, 300일 때는 13% 낮았다. 고양이 사진의 모니터 테두리는 0.432에서 0.367로 15% 낮아진다. ISO 12233은 밝기가 잘리거나 카메라의 비선형 처리가 섞이는 것을 줄이려고 두 번째 판부터 대비가 낮은 에지를 쓴다.

## 코드

합성 에지는 화소 안을 구적법으로 적분해 정답을 식으로 알 수 있게 만들었다. 사진에서는 정답을 모르므로 같은 에지를 Gaussian으로 흐리게 만들고 두 MTF의 비를 식과 비교한다.

```python
import cv2
import numpy as np
from scipy.special import ndtr


def slanted_edge(rows, cols, deg, sigma, lo=50., hi=200.):
    """Gaussian과 화소의 넓이로 흐려진 에지. 화소 안은 구적법으로 적분"""
    g, w = np.polynomial.legendre.leggauss(6)
    y, x = np.mgrid[:rows, :cols].astype(float)
    y, x, s = y - (rows - 1) / 2, x - (cols - 1) / 2, 0
    c, d = np.cos(np.deg2rad(deg)), np.sin(np.deg2rad(deg))
    for a, p in zip(g / 2, w / 2):
        for b, q in zip(g / 2, w / 2):
            s = s + p * q * ndtr(((x + a) * c - (y + b) * d) / sigma)
    return lo + (hi - lo) * s


def fit_line(img, width=12):
    """행마다 미분의 무게중심을 구해 직선 x = a + b y를 맞춘다"""
    g = np.diff(img, axis=1)
    g = g * np.sign(g.sum())
    y, x = np.arange(len(g)), np.arange(g.shape[1]) + .5
    a, b = x[g.sum(0).argmax()], 0.
    for w in (4 * width, width, width, width):
        r = (x - (a + b * y)[:, None]) / w
        v = g * np.maximum(1 - r**2, 0)
        b, a = np.polyfit(y, (v * x).sum(1) / v.sum(1), 1)
    return a, b


def mtf(img, half=16, over=4):
    a, b = fit_line(img)
    y, x = np.indices(img.shape)
    d = (x - a - b * y) / np.hypot(1, b)            # 에지까지의 거리
    k = np.floor((d + half) * over).astype(int)     # 1/4화소 칸
    n = 2 * half * over
    ok = (k >= 0) & (k < n)
    esf = np.bincount(k[ok], img[ok], n) / np.bincount(k[ok], None, n)
    lsf = np.diff(esf) * np.hamming(n - 1)
    f = np.abs(np.fft.rfft(lsf, 8 * n))
    u = np.arange(len(f)) * over / (8 * n)
    return u, f / f[0] / np.sinc(u / over)**2, np.degrees(np.arctan(b))


def mtf50(u, m):
    i = np.argmax(m < .5)
    return np.interp(.5, [m[i], m[i - 1]], [u[i], u[i - 1]])


np.set_printoptions(precision=3, suppress=True, floatmode='fixed')
q = np.array([.1, .2, .3, .4, .5])
c, s = np.cos(np.deg2rad(5)), np.sin(np.deg2rad(5))
truth = np.exp(-2 * (np.pi * .4 * q)**2) * np.sinc(q * c) * np.sinc(q * s)
u, m, deg = mtf(slanted_edge(100, 64, 5, .4))
print('합성 에지, 정답', truth)
print('합성 에지, 측정', np.interp(q, u, m), f'{deg:.3f}도')

cat = cv2.imread('cat.webp')[150:250, 880:948] / 255.
lin = np.where(cat <= .04045, cat / 12.92, ((cat + .055) / 1.055)**2.4)
rgb = np.array([.0722, .7152, .2126])
edge = lin @ rgb
u, m, deg = mtf(edge)
print('고양이 사진    ', np.interp(q, u, m), f'{deg:.2f}도')
u, g, _ = mtf(cv2.GaussianBlur(edge, (0, 0), 1.))
print('흐린 뒤의 비   ', np.interp(q, u, g / m))
print('Gaussian의 식  ', np.exp(-2 * (np.pi * q)**2))
u, h, _ = mtf(cat @ rgb)
print(f'MTF50 원본 {mtf50(u, m):.3f}, 흐린 뒤 {mtf50(u, g):.3f},',
      f'감마를 풀지 않으면 {mtf50(u, h):.3f}')
```

```
합성 에지, 정답 [0.953 0.824 0.646 0.457 0.289]
합성 에지, 측정 [0.953 0.824 0.645 0.456 0.288] 5.000도
고양이 사진     [0.989 0.889 0.735 0.555 0.391] -5.19도
흐린 뒤의 비    [0.823 0.462 0.176 0.045 0.016]
Gaussian의 식   [0.821 0.454 0.169 0.042 0.007]
MTF50 원본 0.432, 흐린 뒤 0.176, 감마를 풀지 않으면 0.367
```

합성 에지에서는 다섯 주파수의 차이가 모두 0.001 이하다. 사진에서도 흐리기 전후의 비가 0.4 cycles/화소까지 Gaussian의 식과 0.01 안에서 맞는다. MTF를 정확히 모르는 사진으로도 처리 단계 하나의 응답은 잴 수 있다.

## 모델을 만들 때

처리가 선형이고 위치에 따라 바뀌지 않으면 에지로 잰 응답이 모든 무늬에 그대로 적용된다. 잡음 제거 방법은 대부분 그렇지 않다. 원본 $$X$$와 출력 $$Y$$가 모두 있으면 무늬의 응답을 직접 잴 수 있다. 두 영상의 푸리에 변환에서 $$\sqrt{u^2+v^2}$$가 비슷한 값끼리 모아 평균한다.

$$
R(u) = \frac{\mathrm{E}\bigl[\,Y\,\overline{X}\,\bigr]}{\mathrm{E}\bigl[\,\vert X\vert^2\,\bigr]}
$$

남은 잡음은 원본과 상관이 없어 분자의 평균에서 사라진다. 카메라 평가에서도 같은 문제가 있었다. Cao 등(2009)은 잡음 제거가 에지는 남기고 무늬만 지우는 경우를 잡아내려고, 크기가 여러 가지인 원을 겹쳐 그린 dead leaves 무늬를 촬영하자고 했다. Kirk 등(2014)은 무늬의 원본과 비교하는 위의 식을 썼다.

고양이 사진에 표준편차 8인 잡음을 더하고 여섯 방법으로 없앴다. 에지는 모니터 테두리, 털은 옆구리의 256×256 영역이다. 필터가 감마가 적용된 값에서 동작하므로 응답도 같은 값에서 쟀다. DnCNN(Zhang 등, 2017)은 공개된 흑백용 가중치를 썼다. 흑백으로 바꾸는 가중치가 코드와 달라서 원본의 MTF50도 0.367과 조금 다르다. 에지와 털은 0.2 cycles/화소의 응답을 원본의 응답으로 나눈 값이다.

| 방법 | MTF50 | 에지 | 털 |
|---|---:|---:|---:|
| 원본 | 0.364 | 1 | 1 |
| Gaussian, σ = 1 | 0.174 | 0.47 | 0.47 |
| median, 5×5 | 0.195 | 0.57 | 0.12 |
| bilateral | 0.291 | 0.71 | 0.23 |
| NLM | 0.300 | 0.91 | 0.21 |
| BM3D | 0.346 | 0.99 | 0.47 |
| DnCNN | 0.394 | 1.07 | 0.46 |

{% include plot.html src="mtf/tex" w=736 h=290 mw=350 mh=520 alt="Gaussian과 DnCNN의 주파수별 응답. Gaussian에서는 에지와 털의 곡선이 식과 겹치고, DnCNN에서는 에지가 1 위로 올라가고 털은 0.3 cycles/화소에서 0.2까지 떨어진다" text="잡음을 없앤 영상의 응답을 원본의 응답으로 나눈 값. Gaussian의 점선은 식으로 구한 값이다." %}

선형인 Gaussian만 에지와 털의 값이 같고, 식으로 구한 0.45와도 가깝다. 나머지 다섯 방법은 모두 에지를 더 많이 남겼다. BM3D와 DnCNN은 에지를 거의 그대로 두거나 더 선명하게 만들었지만 털은 절반이 안 되게 남겼다. 에지의 MTF50만 비교하면 DnCNN의 결과가 원본보다 선명하다는 결론이 나온다.

털이 줄어드는 것이 곧 모델의 결함은 아니다. 이 영역의 0.2 cycles/화소에서 털의 파워는 잡음의 0.14배다. 영역 전체의 스펙트럼으로 만든 [Wiener 필터](/영상처리/2023/09/22/Wiener-Filter/)라면 12%만 남긴다. [BM3D](/영상처리/2023/12/10/BM3D/)와 DnCNN은 위치마다 다르게 처리하므로 그보다 많이 남길 수 있었다. 다만 이런 손실은 PSNR만으로 구분할 수 없다. 털 영역의 PSNR은 Gaussian이 40.3 dB, NLM이 41.0 dB로 비슷하지만 털의 응답은 0.47과 0.21로 두 배 넘게 다르다.

$$R$$을 구하면 오차도 나눌 수 있다. 출력을 $$Y=RX+Z$$로 쓰면 $$Z$$는 $$X$$와 상관이 없다.

$$
\mathrm{E}\vert Y-X\vert^2 = (1-R)^2\,\mathrm{E}\vert X\vert^2 + \mathrm{E}\vert Z\vert^2
$$

첫째 항은 사라진 무늬이고 둘째 항은 남은 잡음과 새로 생긴 무늬다. 털 영역의 0.2 cycles/화소에서 첫째 항의 비율은 Gaussian이 16%, BM3D가 45%, DnCNN이 50%, NLM이 84%였다. Gaussian의 오차는 대부분 남은 잡음이고 NLM의 오차는 대부분 지워진 털이다. 검증 데이터에는 원본이 있으므로 PSNR과 함께 계산해 두면 모델이 어느 쪽으로 틀리는지 알 수 있다.

## 정리

기울인 에지는 행마다 다른 위치에서 표본을 얻으므로 화소보다 촘촘한 단면을 만든다. 각도는 5도 정도가 좋고 기울기가 간단한 분수인 각도는 피해야 한다. 계산에서는 $$\operatorname{sinc}^2(u/4)$$ 보정, 곧은 구간의 선택, 감마의 제거가 결과를 크게 바꾼다. 비선형 처리나 신경망을 거친 영상에서는 에지의 MTF가 무늬의 응답을 대신하지 못하므로 원본과의 교차 스펙트럼을 함께 재야 한다.

## 참고 문헌

- ISO 12233:2024, Digital cameras: Resolution and spatial frequency responses, 5th edition, 2024
- P. D. Burns, Slanted-Edge MTF for Digital Camera and Scanner Analysis, IS&T PICS Conference, 135-138, 2000
- F. Cao, F. Guichard, H. Hornung, Measuring texture sharpness of a digital camera, Proc. SPIE 7250, 72500H, 2009
- L. Kirk, P. Herzer, U. Artmann, D. Kunz, Description of texture loss using the dead leaves target: current issues and a new intrinsic approach, Proc. SPIE 9023, 90230C, 2014
- K. Zhang, W. Zuo, Y. Chen, D. Meng, L. Zhang, Beyond a Gaussian Denoiser: Residual Learning of Deep CNN for Image Denoising, IEEE Transactions on Image Processing 26(7), 3142-3155, 2017
