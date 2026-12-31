---
layout: post
title: "[영상처리] 미분 필터"
date: 2023-05-21 16:50:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Filtering
  - Edge Detection
excerpt: "Sobel과 Scharr의 방향 오차, Gaussian을 미분한 필터의 잡음, 곡선인 에지의 위치 오차를 식으로 유도했다. Sobel loss가 격자무늬를 구분하지 못하는 이유도 정리했다."
math: true
redirect_from:
  - /영상처리/2026/01/31/Derivative-Filters/
---

## 소개

Sobel filter로 구한 gradient의 방향은 실제 방향과 다르다. 아래 그림은 가장자리로 갈수록 간격이 좁아지는 동심원에서 방향을 구해 실제 방향과 비교한 것이다. 간격은 변의 가운데에서 3.3픽셀이다.

{% include plot.html src="derivative/angle" w=736 h=215 mw=350 mh=400 alt="동심원 무늬와 Sobel, Scharr, Gaussian 미분으로 구한 방향의 오차. Sobel은 가장자리로 갈수록 오차가 커지고 45도마다 부호가 바뀐다. Scharr는 옅고 Gaussian 미분은 거의 0이다" text="gradient 방향의 오차. 파란색은 음수, 주황색은 양수이고 가장 진한 색이 5도이다. Gaussian 미분의 \(\sigma\)는 1이다." %}

최대 오차는 Sobel이 4.9도, Scharr가 0.3도, Gaussian을 미분한 필터가 0.01도이다. 이 글에서는 이런 차이가 생기는 이유를 유도하고 잡음과 위치 오차까지 계산한다. 확인한 내용은 다음과 같다.

1. 낮은 주파수에서 방향 오차가 없는 3×3 kernel은 Sobel의 (1, 2, 1)/4를 (1, 4, 1)/6으로 바꾼 것이다. Laplacian의 회전 오차를 없앨 때도 같은 1/6이 나온다.
2. Gaussian을 미분한 필터에서 에지의 응답과 잡음의 비는 $$\sigma$$에 비례한다. $$\sigma=2$$이면 Sobel의 약 3.5배이다.
3. 반지름이 $$R$$인 원을 흐리게 하면 gradient가 최대인 위치는 $$\sigma^2/(2R)$$만큼 안쪽으로, Laplacian이 0인 위치는 같은 거리만큼 바깥쪽으로 옮겨진다.
4. Sobel로 만든 gradient loss는 두 픽셀마다 반복되는 무늬를 전혀 구분하지 못한다.

## 차분의 응답

이 글의 kernel은 뒤집지 않고 이웃한 값에 순서대로 곱한다. OpenCV와 같은 방식이다. 앞뒤 픽셀의 값을 Taylor 급수로 전개한다.

$$f(x\pm1)=f\pm f'+\frac{f''}{2}\pm\frac{f'''}{6}+\cdots$$

두 값을 빼면 $$f''$$이 없어진다.

$$\frac{f(x+1)-f(x-1)}{2}=f'+\frac{f'''}{6}+\cdots$$

이웃한 두 값의 차이 $$f(x+1)-f(x)$$는 두 픽셀의 가운데인 $$x+\frac12$$에서 구한 미분이다. 간격이 절반이므로 오차는 $$f'''/24$$로 줄어든다. 신호 $$e^{i2\pi ux}$$를 넣으면 응답이 나온다.

| kernel | 응답 |
|---|---|
| 미분 | $$i2\pi u$$ |
| (−1, 0, 1)/2 | $$i\sin2\pi u$$ |
| (−1, 1) | $$2i\sin(\pi u)\,e^{i\pi u}$$ |

$$e^{i\pi u}$$는 위치가 반 픽셀 옮겨졌다는 뜻이다. (−1, 0, 1)/2의 응답은 $$u=\frac14$$에서 가장 크고 $$u=\frac12$$에서 0이다. 한 픽셀마다 밝기가 바뀌는 무늬에서는 양옆의 값이 같기 때문이다.

{% include plot.html src="derivative/response" w=736 h=310 mw=350 mh=580 alt="두 차분의 응답과 미분의 응답, 그리고 주파수에 따른 방향 오차의 최댓값. Prewitt, Sobel, Scharr 순서로 오차가 작고 a가 6분의 1인 kernel은 낮은 주파수에서 오차가 가장 작다" text="차분의 응답과 방향 오차. 방향 오차는 각도를 바꾸며 구한 값 중 가장 큰 것이다." %}

## 방향 오차와 1/6

Prewitt, Sobel, Scharr는 가로로 미분하면서 세로로 평균을 낸다. 세로 방향의 kernel을 $$(a,\,1-2a,\,a)$$로 놓으면 Prewitt는 $$a=1/3$$, Sobel은 $$1/4$$, Scharr는 $$3/16$$이다. 이 kernel은 원래 값에 이차 차분 (1, −2, 1)의 $$a$$배를 더한 것이고, 이차 차분은 이차 미분에 가깝다. 미분을 $$\partial_x$$, $$\partial_y$$로 쓰면 두 필터는 다음과 같다.

$$\begin{aligned}D_x&\approx\partial_x\left(1+\tfrac16\partial_x^2+a\,\partial_y^2\right)\\[4pt]D_y&\approx\partial_y\left(1+\tfrac16\partial_y^2+a\,\partial_x^2\right)\end{aligned}$$

방향은 두 값의 비로 정해지므로 괄호 안이 같으면 오차가 없다. $$a=1/6$$이면 둘 다 $$1+\frac16\nabla^2$$이 된다. $$\nabla^2=\partial_x^2+\partial_y^2$$은 회전해도 같은 값이다. Bickley가 1948년에 정사각형 격자에서 얻은 차분식이 이 kernel이다.

오차의 크기도 구할 수 있다. 방향이 $$\theta$$이고 주파수의 크기가 $$\rho$$인 무늬에서 $$\partial_x^2$$은 $$-\omega^2\cos^2\theta$$, $$\partial_y^2$$은 $$-\omega^2\sin^2\theta$$를 곱하는 것과 같다. $$\omega=2\pi\rho$$이다. 필터로 구한 방향을 $$\hat\theta$$라고 하면 두 값의 비는 다음과 같다.

$$\tan\hat\theta\approx\tan\theta\left(1+\omega^2\left(\tfrac16-a\right)\cos2\theta\right)$$

$$\tan\theta$$가 비율로 $$\varepsilon$$만큼 바뀌면 각도는 $$\frac12\varepsilon\sin2\theta$$만큼 바뀐다. 이것을 적용하면 방향 오차가 나온다.

$$\hat\theta-\theta\approx\frac{\omega^2}{4}\left(\frac16-a\right)\sin4\theta$$

오차는 0도와 45도에서 0이고 22.5도에서 가장 크다. $$\rho=0.1$$일 때 Sobel에 넣으면 $$0.628^2/48=0.0082$$ rad, 즉 0.47도이다. 실제로 필터를 적용해 구한 최댓값(도)은 다음과 같다.

| $$\rho$$ (cycles/pixel) | 0.05 | 0.1 | 0.2 | 0.3 |
|---|---|---|---|---|
| Prewitt | 0.24 | 0.98 | 4.42 | 12.7 |
| Sobel | 0.12 | 0.48 | 2.00 | 4.89 |
| Scharr | 0.03 | 0.11 | 0.31 | 0.07 |
| (1, 4, 1)/6 | 0.001 | 0.013 | 0.24 | 1.54 |

(1, 4, 1)/6은 $$\omega^2$$의 항이 없으므로 주파수가 절반이 되면 오차가 1/16로 줄어든다. 대신 높은 주파수에서는 Scharr보다 오차가 크다. Scharr의 kernel은 주파수 영역에서 각도 오차의 제곱합이 작아지도록 정한 것이다. 주파수가 0.3 이하인 무늬를 모두 같은 비중으로 놓고 가장 좋은 $$a$$를 계산하면 0.183으로 $$3/16=0.1875$$에 가깝다.

평균을 내지 않은 (−1, 0, 1)/2는 $$a=0$$이므로 Prewitt와 오차의 크기가 거의 같고 부호만 반대이다. Sobel의 크기를 5×5나 7×7로 늘려도 한 가지 무늬에서 구한 방향 오차는 그대로이다. 큰 kernel은 3×3 Sobel에 (1, 2, 1)/4를 가로와 세로로 더 적용한 것이어서 $$D_x$$와 $$D_y$$에 같은 값이 곱해진다.

## Gaussian 미분과 잡음

영상을 $$\sigma$$인 Gaussian $$g$$로 흐리게 한 뒤 미분하는 것은 미분한 Gaussian을 한 번 적용하는 것과 같다.

$$\begin{gathered}\partial_x(g*f)=(\partial_xg)*f\\[4pt]\partial_xg=-\frac{x}{\sigma^2}\,g(x,y)\end{gathered}$$

응답은 $$i2\pi u$$에 $$e^{-2\pi^2\sigma^2(u^2+v^2)}$$을 곱한 값이다. 세로 방향으로 미분할 때도 같은 값이 곱해지므로 방향 오차가 없다. 픽셀에서는 [Gaussian Filter](/영상처리/2023/05/10/Gaussian-Filter/)에서 본 표본 간격의 영향이 남지만, $$\sigma=1$$이면 $$\rho=0.3$$까지 0.012도 이하이다.

픽셀마다 독립인 잡음의 표준편차가 $$\sigma_n$$이면 필터를 적용한 뒤의 분산은 kernel의 제곱합을 곱한 값이다. $$g^2$$은 분산이 $$\sigma^2/2$$인 Gaussian을 $$4\pi\sigma^2$$으로 나눈 것이므로 $$x^2$$의 평균은 $$\sigma^2/2$$이다.

$$\iint\frac{x^2}{\sigma^4}\,g^2\,dx\,dy=\frac{1}{\sigma^4}\cdot\frac{1}{4\pi\sigma^2}\cdot\frac{\sigma^2}{2}=\frac{1}{8\pi\sigma^4}$$

잡음의 표준편차는 $$\sigma_n/(\sqrt{8\pi}\,\sigma^2)$$이 된다. 밝기 차이가 $$A$$인 에지에서 응답의 최댓값은 $$A/(\sqrt{2\pi}\,\sigma)$$이다. 두 값을 나눈다.

$$\frac{A/(\sqrt{2\pi}\,\sigma)}{\sigma_n/(\sqrt{8\pi}\,\sigma^2)}=\frac{2\sigma A}{\sigma_n}$$

에지와 잡음의 비는 $$\sigma$$에 비례해 커진다. Sobel은 에지의 응답이 $$A/2$$, 잡음의 표준편차가 $$\sqrt{3/16}\,\sigma_n$$이어서 비가 $$1.15\,A/\sigma_n$$이다. $$\sigma=2$$이면 $$4A/\sigma_n$$이므로 약 3.5배이다.

{% include plot.html src="derivative/noise" w=736 h=215 mw=350 mh=400 alt="잡음을 더한 고양이 사진과 Sobel, σ가 1.5와 3인 Gaussian 미분으로 구한 gradient의 크기. Sobel은 잡음이 화면 전체에 남고 σ가 커질수록 윤곽만 남지만 선이 굵어진다" text="표준편차가 15인 잡음을 더한 사진에서 구한 gradient의 크기. 색의 범위는 장마다 따로 정했다." %}

$$\sigma$$를 늘리면 가까이 있는 에지가 합쳐진다. $$\sigma=3$$에서는 털의 윤곽이 없어지고 눈 주위의 선도 굵어졌다. 곡선에서는 위치도 바뀐다.

## 이차 미분과 Laplacian

이차 차분도 Taylor 급수로 오차를 구할 수 있다.

$$f(x+1)-2f(x)+f(x-1)\approx f''+\frac{f''''}{12}$$

가로와 세로의 이차 미분을 더한 $$\nabla^2f$$가 Laplacian이다. 응답이 $$-4\pi^2\rho^2$$이므로 방향과 관계없이 같은 값을 준다. 픽셀에서 가로와 세로의 차분을 더하면 오차는 $$(\partial_x^4+\partial_y^4)/12$$이고, 이 값은 방향에 따라 달라진다. 여기에 $$\partial_x^2\partial_y^2/6$$을 더하면 회전해도 같은 값이 된다.

$$\frac{\partial_x^4+2\partial_x^2\partial_y^2+\partial_y^4}{12}=\frac{(\nabla^2)^2}{12}$$

$$\partial_x^2\partial_y^2$$은 (1, −2, 1)을 가로와 세로로 이어서 적용하면 된다. 1/6을 곱해 더한 kernel은 다음과 같다.

$$\frac16\begin{pmatrix}1&4&1\\4&-20&4\\1&4&1\end{pmatrix}$$

$$\rho=0.2$$인 무늬에서 응답을 $$-4\pi^2\rho^2$$으로 나누면, 가로와 세로만 더한 kernel은 방향에 따라 0.875에서 0.936까지 바뀌고 위의 kernel은 0.875에서 0.878까지 바뀐다. OpenCV의 `Laplacian`은 `ksize=1`일 때 가로와 세로의 이웃만, `ksize=3`일 때 대각선의 이웃만 사용한다.

Marr와 Hildreth는 1980년에 Gaussian으로 흐리게 한 영상의 Laplacian이 0이 되는 위치를 에지로 정했다. 직선 에지라면 이 위치는 gradient가 최대인 위치와 같다.

## 곡선인 에지의 위치

반지름이 $$R$$이고 안쪽이 $$A$$만큼 밝은 원을 $$\sigma$$로 흐리게 한다. 중심에서 거리 $$r$$인 점의 gradient는 원둘레를 따라 Gaussian을 적분한 값이다. 원둘레의 점을 각도 $$\varphi$$로 나타내면 두 점 사이의 거리는 다음과 같다.

$$r^2+R^2-2rR\cos\varphi\approx(r-R)^2+rR\,\varphi^2$$

$$R$$이 $$\sigma$$보다 충분히 크면 $$\varphi$$가 작은 부분만 남는다. $$\varphi$$로 적분하면 gradient의 크기가 나온다.

$$\begin{aligned}G(r)&\approx\frac{AR}{2\pi\sigma^2}\,e^{-\frac{(r-R)^2}{2\sigma^2}}\int e^{-\frac{rR\varphi^2}{2\sigma^2}}d\varphi\\[4pt]&=\frac{A}{\sqrt{2\pi}\,\sigma}\sqrt{\frac Rr}\;e^{-\frac{(r-R)^2}{2\sigma^2}}\end{aligned}$$

직선 에지와 비교하면 $$\sqrt{R/r}$$이 곱해져 있다. 안쪽으로 갈수록 큰 값이므로 최댓값의 위치도 안쪽으로 옮겨진다. 로그를 취해 미분한 값을 0으로 놓는다.

$$-\frac{1}{2r}-\frac{r-R}{\sigma^2}=0\quad\Rightarrow\quad r\approx R-\frac{\sigma^2}{2R}$$

Laplacian은 극좌표에서 $$-(G'+G/r)$$이다. 0이 되려면 $$G'/G=-1/r$$이어야 한다.

$$-\frac{1}{2r}-\frac{r-R}{\sigma^2}=-\frac1r\quad\Rightarrow\quad r\approx R+\frac{\sigma^2}{2R}$$

두 위치는 같은 거리만큼 반대로 옮겨진다. 밝기가 $$A/2$$인 위치를 찾아도 안쪽으로 $$\sigma^2/(2R)$$만큼 옮겨진다.

{% include plot.html src="derivative/edge" w=736 h=310 mw=350 mh=580 alt="흐려진 직선 에지의 밝기와 일차, 이차 미분, 그리고 반지름에 따라 gradient가 최대인 위치와 Laplacian이 0인 위치가 옮겨진 거리. 두 위치는 0을 중심으로 대칭이고 유도한 식과 일치한다" text="직선 에지의 미분은 최댓값을 1로 맞추었다. 원에서 옮겨진 거리는 근사하지 않고 계산했으며 양수가 바깥쪽이다." %}

두 위치의 평균을 쓰면 $$\sigma^2/(2R)$$이 없어진다. Verbeek와 van Vliet는 1994년에 gradient 방향의 이차 미분과 Laplacian을 더하면 원과 구에서 위치 오차가 한 차수 작아진다고 보고했다.

## 구현

정현파에 필터를 적용하고 가운데 화소에서 방향을 구한다. 각도를 0도에서 45도까지 바꾸며 가장 큰 오차를 출력한다. 열은 $$\rho$$가 0.05, 0.1, 0.2, 0.3인 경우이다.

```python
import cv2
import numpy as np

diff = np.array([-1, 0, 1]) / 2
smooth = {"Prewitt": np.array([1, 1, 1]) / 3,
          "Sobel": np.array([1, 2, 1]) / 4,
          "Scharr": np.array([3, 10, 3]) / 16,
          "(1, 4, 1)": np.array([1, 4, 1]) / 6}
pairs = {name: (diff, s) for name, s in smooth.items()}

def gaussian_pair(sigma):
    r = int(np.ceil(5 * sigma))
    n = np.arange(-r, r + 1)
    g = np.exp(-n ** 2 / (2 * sigma ** 2))
    g /= g.sum()
    d = n * g
    return d / np.sum(n * d), g

for sigma in (1, 2, 4):
    pairs[f"sigma {sigma}"] = gaussian_pair(sigma)

def gradient(x, d, s):
    dx = cv2.sepFilter2D(x, cv2.CV_64F, d, s)
    dy = cv2.sepFilter2D(x, cv2.CV_64F, s, d)
    return dx, dy

def angle_error(rho, theta, d, s):
    y, x = np.mgrid[:65, :65] - 32.0
    phase = 2 * np.pi * rho * (x * np.cos(theta) + y * np.sin(theta))
    dx, dy = gradient(np.sin(phase), d, s)
    return np.degrees(np.arctan(dy[32, 32] / dx[32, 32]) - theta)

angles = np.linspace(0.01, np.pi / 4, 100)
for name in ("Prewitt", "Sobel", "Scharr", "(1, 4, 1)", "sigma 1"):
    worst = [max(abs(angle_error(r, t, *pairs[name])) for t in angles)
             for r in (0.05, 0.1, 0.2, 0.3)]
    print(f"{name:10s}", " ".join(f"{e:7.3f}" for e in worst))
```

```
Prewitt      0.238   0.978   4.415  12.678
Sobel        0.118   0.478   2.003   4.890
Scharr       0.029   0.109   0.309   0.073
(1, 4, 1)    0.001   0.013   0.236   1.535
sigma 1      0.000   0.000   0.000   0.012
```

밝기 차이가 20인 에지와 표준편차가 10인 잡음에 적용한다. 식 $$2\sigma A/\sigma_n$$으로 구한 비는 $$\sigma$$가 1, 2, 4일 때 4, 8, 16이다.

```python
rng = np.random.default_rng(0)
edge = np.zeros((400, 400))
edge[:, 200:] = 20
noise = rng.normal(0, 10, edge.shape)
for name in ("Sobel", "sigma 1", "sigma 2", "sigma 4"):
    signal = gradient(edge, *pairs[name])[0].max()
    spread = gradient(noise, *pairs[name])[0].std()
    print(f"{name}: edge {signal:.2f}, noise {spread:.2f},",
          f"ratio {signal / spread:.1f}")
```

```
Sobel: edge 10.00, noise 4.33, ratio 2.3
sigma 1: edge 7.28, noise 1.99, ratio 3.7
sigma 2: edge 3.91, noise 0.50, ratio 7.9
sigma 4: edge 1.98, noise 0.13, ratio 15.8
```

픽셀로 그린 원에서 두 위치를 찾는다. 90개 방향에서 뽑은 값을 평균해 0.001픽셀 간격으로 계산했다.

```python
from scipy.ndimage import map_coordinates

def disk(R, size=128, sub=16):
    y, x = (np.mgrid[:size * sub, :size * sub] + 0.5) / sub - size / 2
    inside = x ** 2 + y ** 2 <= R ** 2
    return inside.reshape(size, sub, size, sub).mean((1, 3))

def radial(f, r, count=90):
    t = np.linspace(0, 2 * np.pi, count, endpoint=False)[:, None]
    c = (f.shape[0] - 1) / 2
    points = [c + r * np.sin(t), c + r * np.cos(t)]
    return map_coordinates(f, points).mean(0)

sigma = 2
d, g = pairs["sigma 2"]
for R in (6, 10, 20):
    x = disk(R)
    r = np.arange(R - 2, R + 2, 0.001)
    slope = radial(np.hypot(*gradient(x, d, g)), r)
    lap = cv2.Laplacian(cv2.sepFilter2D(x, -1, g, g), cv2.CV_64F)
    a = r[slope.argmax()] - R
    b = r[np.abs(radial(lap, r)).argmin()] - R
    print(f"R {R}: gradient {a:+.3f}, Laplacian {b:+.3f},",
          f"mean {(a + b) / 2:+.3f}, formula {sigma ** 2 / (2 * R):.3f}")
```

```
R 6: gradient -0.317, Laplacian +0.363, mean +0.023, formula 0.333
R 10: gradient -0.198, Laplacian +0.215, mean +0.008, formula 0.200
R 20: gradient -0.101, Laplacian +0.107, mean +0.003, formula 0.100
```

## 모델을 만들 때 주의할 점

초해상도나 깊이 추정에서는 출력과 정답의 gradient를 비교하는 loss를 더하기도 한다. Sobel의 응답에는 $$\sin2\pi u$$가 있으므로 가로와 세로 방향 모두 주파수가 0 또는 $$\frac12$$이면 0이 된다. 두 픽셀마다 반복되는 무늬는 이 주파수로만 이루어진다. Stride가 2인 transposed convolution에서 생기는 격자무늬가 여기에 해당한다.

{% include plot.html src="derivative/checker" w=736 h=215 mw=350 mh=400 alt="고양이 사진의 오른쪽 절반에 격자무늬를 더하고 Sobel과 이웃 차분으로 gradient의 크기를 구한 결과. Sobel에서는 격자무늬가 전혀 나타나지 않고 이웃 차분에서는 오른쪽 절반이 모두 큰 값이다" text="오른쪽 절반에 크기가 12인 격자무늬를 더한 사진에서 구한 gradient의 크기." %}

고양이 사진을 네 가지로 바꾸고 loss를 계산했다. 바뀐 정도는 PSNR 34~36 dB로 비슷하게 맞추었다. 차분의 절대 오차를 평균한 값이다.

| | L1 | Sobel | (−1, 1) | Laplacian |
|---|---|---|---|---|
| 격자무늬 | 5.00 | 0.00 | 10.0 | 40.0 |
| 세로줄 무늬 | 5.00 | 0.00 | 5.00 | 20.0 |
| 잡음 | 3.99 | 1.71 | 5.65 | 17.9 |
| 흐림 | 1.97 | 1.03 | 1.85 | 4.81 |

L1 loss를 함께 쓰면 격자무늬에도 loss가 생기지만 Sobel 항은 도움이 되지 않는다. 격자무늬를 줄이려면 (−1, 1)로 계산하는 것이 맞다. Laplacian도 kernel을 확인해야 한다. 대각선의 이웃만 쓰는 `ksize=3`에서는 격자무늬의 loss가 0이다.

OpenCV를 사용할 때는 자료형과 배율을 확인해야 한다. 8비트 영상에 `cv2.Sobel(x, -1, 1, 0)`을 적용하면 음수가 0으로 잘린다. 고양이 사진에서는 전체 화소의 54%가 음수였다. 출력 형식을 `cv2.CV_32F`나 `cv2.CV_16S`로 지정하면 된다. 배율은 크기에 따라 다르다. 기울기가 1인 영상에서 얻는 값은 다음과 같다.

| `ksize` | 1 | 3 | 5 | 7 | Scharr |
|---|---|---|---|---|---|
| `Sobel` | 2 | 8 | 128 | 2048 | 32 |

크기를 3에서 5로 바꾸면 값이 16배가 된다. 임계값을 정해 두었거나 gradient를 모델의 입력으로 쓴다면 배율로 나누어야 한다.

영상으로 구멍이나 핀의 지름을 재면 $$\sigma^2/R$$만큼 작게 나온다. $$\sigma=2$$이고 반지름이 10픽셀이면 0.4픽셀이고 지름의 2%이다. 잡음과 달리 여러 번 재서 평균해도 없어지지 않는다. $$\sigma$$에는 필터뿐 아니라 렌즈와 센서에서 생긴 흐림도 포함된다. 같은 크기의 물체만 잰다면 기준 물체로 보정할 수 있지만 크기가 다르면 $$R$$에 맞추어 따로 보정해야 한다.

## 정리

차분은 가로와 세로의 오차가 같은 모양일 때 방향이 맞는다. 3×3에서는 $$a=1/6$$이 이 조건을 만족하고, Gaussian을 미분하면 모든 주파수에서 만족한다. $$\sigma$$를 늘리면 잡음은 $$1/\sigma^2$$로 줄어들지만 곡선에서는 위치가 $$\sigma^2/(2R)$$만큼 옮겨진다.

다음 글에서는 gradient의 크기와 방향으로 한 픽셀 굵기의 에지를 뽑는 Canny 에지 검출을 유도한다.

## 참고 문헌

- W. G. Bickley, Finite Difference Formulae for the Square Lattice, The Quarterly Journal of Mechanics and Applied Mathematics 1(1), 35-42, 1948
- D. Marr, E. Hildreth, Theory of Edge Detection, Proceedings of the Royal Society of London B 207, 187-217, 1980
- P. W. Verbeek, L. J. van Vliet, On the Location Error of Curved Edges in Low-Pass Filtered 2-D and 3-D Images, IEEE Transactions on Pattern Analysis and Machine Intelligence 16(7), 726-733, 1994
- H. Scharr, Optimale Operatoren in der Digitalen Bildverarbeitung, 박사 학위 논문, Universität Heidelberg, 2000
- A. Odena, V. Dumoulin, C. Olah, [Deconvolution and Checkerboard Artifacts](https://distill.pub/2016/deconv-checkerboard/), Distill, 2016
