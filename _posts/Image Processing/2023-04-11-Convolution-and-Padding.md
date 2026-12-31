---
layout: post
title: "[영상처리] 합성곱과 경계 처리"
date: 2023-04-11 21:11:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Filtering
  - Convolution
  - Padding
excerpt: "합성곱과 상관의 차이, kernel을 1차원 필터의 합으로 나누는 방법, 영상 바깥을 채우는 방법에 따른 오차를 유도했다. 사진에서는 가장자리 화소를 반복해 채우는 방법의 오차가 가장 작았다."
math: true
---

## 소개

가장자리의 화소에 필터를 적용하려면 영상 바깥의 값이 필요하다. 실제 값은 알 수 없으므로 정해진 방법으로 채운다. 아래는 고양이 사진의 일부를 잘라 31×31 평균 필터를 적용한 결과이다. 자르기 전의 사진이 있으므로 바깥에 실제로 있던 화소를 사용한 결과와 비교할 수 있다.

{% include plot.html src="padding/hook" w=736 h=215 mw=350 mh=400 alt="고양이 사진의 일부와 바깥을 0으로 채워 평균한 결과, reflect와 replicate의 오차. 0으로 채우면 가장자리가 어두워지고, 오차는 가장자리에만 있으며 replicate가 더 작다" text="31×31 평균 필터를 적용한 결과와 오차. 오차는 색이 진할수록 크다." %}

0으로 채우면 가장자리가 어두워진다. `cv2.blur`의 기본값인 reflect는 안쪽 화소를 거울처럼 뒤집어 채우고, replicate는 가장자리 화소를 반복해서 채운다. 이 글에서는 합성곱을 계산할 때 함께 정해야 하는 것들을 정리한다. 확인한 내용은 다음과 같다.

1. `cv2.filter2D`와 PyTorch의 `Conv2d`는 합성곱이 아니라 상관을 계산한다. 연속한 두 층을 하나로 합칠 때는 두 kernel의 합성곱을 써야 한다.
2. Kernel을 특이값 분해하면 1차원 필터의 합이 된다. 원 모양의 kernel은 항 3개로 거의 같은 결과를 얻고, 기울어진 직선 kernel에서는 이득이 없다.
3. 사진의 가장자리에서 replicate의 오차는 reflect의 0.7~0.8배이다. 이웃한 화소의 차이가 서로 독립이라고 가정하면 이 비율을 식으로 구할 수 있다.
4. 바깥을 0으로 채우는 3×3 평균을 $$L$$번 반복하면 가장자리의 값이 약 $$1/\sqrt L$$이 된다.

## 합성곱과 상관

영상 $$f$$와 kernel $$w$$의 합성곱과 상관은 다음과 같다. 2차원에서도 가로와 세로에 같은 식을 쓴다.

$$\begin{aligned}(f*w)[n]&=\sum_mf[n-m]\,w[m]\\[4pt](f\star w)[n]&=\sum_mf[n+m]\,w[m]\end{aligned}$$

한 화소만 1이고 나머지가 0인 영상에 1부터 9까지 적힌 3×3 kernel을 적용하면 합성곱의 결과는 kernel 그대로이고, `cv2.filter2D`의 결과는 9부터 1까지 거꾸로 적힌 배열이다. `cv2.filter2D`와 PyTorch의 `Conv2d`는 상관을 계산한다. Gaussian처럼 대칭인 kernel에서는 두 결과가 같고, Sobel처럼 부호가 반대로 대칭인 kernel에서는 부호가 바뀐다.

상관은 순서를 바꾸거나 묶는 규칙이 합성곱과 다르다. 상관을 두 번 이어서 계산해 본다.

$$\begin{aligned}&((f\star w)\star v)[n]\\[4pt]&=\sum_lv[l]\sum_mf[n+l+m]\,w[m]\\[4pt]&=\sum_kf[n+k]\sum_lv[l]\,w[k-l]\\[4pt]&=(f\star(v*w))[n]\end{aligned}$$

둘째 줄에서 $$k=l+m$$으로 놓았다. 층마다 상관을 계산하더라도 두 층을 합친 kernel은 두 kernel의 합성곱이다. PyTorch에서 활성화 함수 없이 이어진 3×3 층 두 개를 5×5 층 하나로 바꾸려면 두 번째 층의 kernel을 뒤집어 `conv2d`에 넣는다.

```
w = conv2d(w1.transpose(0, 1), w2.flip(2, 3), padding=2).transpose(0, 1)
```

채널이 3, 8, 4개인 두 층으로 확인하면 가장자리를 뺀 모든 위치에서 출력이 $$10^{-15}$$ 이내로 같다. 뒤집지 않으면 출력의 표준편차가 0.30일 때 차이가 1.87까지 커진다.

## Kernel을 1차원 필터로 나누기

$$k\times k$$ kernel을 그대로 적용하면 화소마다 곱셈이 $$k^2$$번 필요하다. Kernel이 세로 벡터와 가로 벡터의 곱이면 세로 방향과 가로 방향으로 한 번씩, $$2k$$번이면 된다. 일반적인 kernel $$W$$는 특이값 분해로 이런 kernel의 합이 된다.

$$W=\sum_{i=1}^{R}s_i\,\mathbf u_i\mathbf v_i^{\mathsf T}$$

$$s_1\ge s_2\ge\cdots$$가 특이값이고 $$R$$은 rank이다. Gaussian, 평균, Sobel은 $$R=1$$이고 Laplacian은 $$R=2$$이다. 큰 항부터 $$r$$개만 더한 kernel을 $$W_r$$이라고 하면 제곱 오차는 버린 특이값의 제곱의 합이다. $$\mathbf u_i\mathbf v_i^{\mathsf T}$$가 서로 직교하고 크기가 1이기 때문이다.

$$\Vert W-W_r\Vert_F^2=\sum_{i>r}s_i^2$$

Eckart와 Young은 1936년에 rank가 $$r$$인 행렬 가운데 이보다 오차가 작은 것이 없음을 증명했다. 따라서 분리할 수 있는 필터 $$r$$개로 만들 수 있는 가장 좋은 근사가 $$W_r$$이다. 반지름이 7.5인 원과 길이가 21인 직선으로 계산했다.

{% include plot.html src="padding/rank" w=736 h=270 mw=350 mh=430 alt="원, 30도 직선, 45도 직선 모양의 kernel과 더한 항의 수에 따라 남은 오차. 원은 항 다섯 개에서 오차가 0에 가까워지고 직선은 열 개를 더해도 0.2와 0.3이 남는다" text="kernel의 모양과 남은 오차의 비율 \(\Vert W-W_r\Vert_F/\Vert W\Vert_F\)." %}

원은 항 하나에서 27%, 세 개에서 9%가 남는다. 고양이 사진에 적용한 결과의 RMS 오차는 항이 1, 2, 3개일 때 0.92, 0.15, 0.03이다. 0이 아닌 값이 201개인 kernel을 곱셈 102번으로 바꾸고도 8비트 영상에서는 차이가 거의 없다. 초점이 맞지 않은 렌즈의 blur를 계산할 때 쓸 수 있다.

기울어진 직선은 특이값이 천천히 줄어든다. 45도 직선은 행마다 0이 아닌 값의 위치가 달라서 행끼리 거의 직교하기 때문이다. 항 하나에 곱셈이 46번 필요한데 kernel에서 0이 아닌 값이 모두 45개이므로 그대로 더하는 편이 낫다.

## 출력의 크기와 중심

길이가 $$N$$인 입력의 앞뒤에 $$p_0$$과 $$p_1$$개를 채우고 kernel의 크기를 $$k$$, dilation을 $$d$$, stride를 $$s$$라고 한다. 창이 차지하는 폭은 $$d(k-1)+1$$이고 첫 번째 창은 $$-p_0$$에서 시작한다. 창이 끝을 넘지 않을 때까지 $$s$$칸씩 옮길 수 있는 횟수를 세면 출력의 길이가 된다.

$$N'=\left\lfloor\frac{N+p_0+p_1-d(k-1)-1}{s}\right\rfloor+1$$

$$i$$번째 출력이 보는 창의 중심은 입력에서 $$c_i=s\,i-p_0+d(k-1)/2$$이다. $$k=3$$, $$s=2$$이고 $$N$$이 짝수일 때 양쪽에 하나씩 채우면 중심이 0, 2, 4, …에 놓인다. TensorFlow의 `SAME`은 필요한 개수를 먼저 구해 뒤쪽부터 채우므로 이 경우 $$p_0=0$$, $$p_1=1$$이고 중심은 1, 3, 5, …이다.

이런 층을 $$L$$개 지나면 앞의 방법은 $$2^Li$$, 뒤의 방법은 $$2^Li+2^L-1$$이 중심이다. $$L=5$$이면 32픽셀 폭인 칸의 가운데는 15.5인데, 한쪽은 0이고 다른 쪽은 31이다. 두 프레임워크 사이에서 가중치를 옮길 때 padding을 맞추지 않으면 특징의 위치가 31픽셀 어긋난다. PyTorch에서는 `F.pad(x, (0, 1, 0, 1))`을 먼저 적용하고 `padding=0`으로 계산하면 같아진다.

## 바깥을 채우는 방법

채우는 방법의 이름은 라이브러리마다 다르다. `abcd`의 양쪽을 두 칸씩 채운 결과로 정리했다.

| 결과 | NumPy | SciPy | PyTorch |
|---|---|---|---|
| `00abcd00` | constant | constant | zeros |
| `aaabcddd` | edge | nearest | replicate |
| `baabcddc` | symmetric | reflect | 없음 |
| `cbabcdcb` | reflect | mirror | reflect |
| `cdabcdab` | wrap | wrap | circular |

OpenCV에서는 위에서부터 `BORDER_CONSTANT`, `BORDER_REPLICATE`, `BORDER_REFLECT`, `BORDER_REFLECT_101`, `BORDER_WRAP`이다. `reflect`라는 이름은 특히 주의해야 한다. NumPy와 PyTorch에서는 가장자리 화소를 반복하지 않지만 SciPy와 OpenCV에서는 한 번 반복한다. 기본값도 다르다. OpenCV의 필터는 `BORDER_REFLECT_101`, `scipy.ndimage`는 `reflect`, `Conv2d`는 0이어서 같은 필터를 적용해도 가장자리의 값이 셋 모두 다르다. 아래에서는 NumPy의 이름을 따르고 `edge`만 replicate라고 쓴다.

## 가장자리의 오차

폭이 $$2r+1$$인 평균 필터를 가장자리 화소 0에 적용한다. 먼저 밝기가 $$f[i]=ai$$로 일정하게 변하는 영상을 생각한다. 바깥까지 이어진 영상이라면 결과는 0이다. 채운 값의 평균을 직접 더하면 오차는 다음과 같다.

| 방법 | 오차 | $$r=7$$ |
|---|---|---|
| replicate | $$\frac{r(r+1)}{2(2r+1)}\,a$$ | $$1.87a$$ |
| symmetric | $$\frac{r^2}{2r+1}\,a$$ | $$3.27a$$ |
| 안쪽 화소만 평균 | $$\frac r2\,a$$ | $$3.50a$$ |
| reflect | $$\frac{r(r+1)}{2r+1}\,a$$ | $$3.73a$$ |

실제 사진의 밝기는 일정하게 변하지 않는다. 이웃한 화소의 차이가 서로 독립이고 표준편차가 $$s$$라고 가정한다. 이런 신호를 random walk라고 하고, 전력 스펙트럼이 $$1/u^2$$에 비례해서 [사진의 스펙트럼](/영상처리/2023/02/15/2D-Fourier-Transform/)과 비슷하다. 가장자리 화소와의 차이를 바깥쪽은 $$b_j=f[-j]-f[0]$$, 안쪽은 $$a_j=f[j]-f[0]$$이라고 하면 $$b$$와 $$a$$는 서로 독립이고, 두 거리가 겹치는 구간만 공통이므로 $$\mathrm E[b_ib_j]=s^2\min(i,j)$$이다.

Replicate는 바깥의 화소를 모두 $$f[0]$$으로 놓으므로 오차는 $$b_j$$의 합을 $$2r+1$$로 나눈 값이다.

$$\begin{aligned}\mathrm{Var}&=\frac{s^2}{(2r+1)^2}\sum_{i=1}^{r}\sum_{j=1}^{r}\min(i,j)\\[4pt]&=\frac{s^2}{(2r+1)^2}\cdot\frac{r(r+1)(2r+1)}6\end{aligned}$$

Reflect는 $$f[-j]$$를 $$f[j]$$로 바꾸므로 오차가 $$b_j-a_j$$의 합이 되고, 독립인 두 항의 분산이 더해져 replicate의 정확히 두 배이다. RMS 오차는 $$\sqrt2$$배이다. 나머지도 같은 방법으로 구한다. Symmetric은 $$b_j-a_{j-1}$$을 더하고, 안쪽만 평균하면 $$a_j$$의 가중치가 $$1/(2r+1)$$에서 $$1/(r+1)$$로 바뀐다.

$$\begin{aligned}\text{symmetric}:&\ \sqrt{1+\frac{(r-1)(2r-1)}{(r+1)(2r+1)}}\\[6pt]\text{inside only}:&\ \sqrt{1+\left(\frac r{r+1}\right)^2}\end{aligned}$$

두 사진에서 무작위로 자른 위치를 가장자리로 놓고, 바깥에 실제로 있던 화소를 사용한 결과와 비교했다. $$r=7$$이고 replicate의 RMS 오차를 1로 놓은 값이다.

| 방법 | 식 | 고양이 | 나무 |
|---|---|---|---|
| replicate | 1 | 1 | 1 |
| symmetric | 1.28 | 1.30 | 1.14 |
| 안쪽 화소만 평균 | 1.33 | 1.33 | 1.17 |
| reflect | 1.41 | 1.42 | 1.24 |

고양이 사진은 식과 거의 같다. 나무 사진에서는 차이가 작지만 순서는 같다. Random walk에서는 안쪽 화소를 모두 알고 있어도 바깥 화소의 가장 좋은 예측이 $$f[0]$$이므로, replicate가 가장 작은 것은 우연이 아니다.

{% include plot.html src="padding/dist" w=736 h=290 mw=350 mh=520 alt="고양이와 나무 사진에서 가장자리까지의 거리에 따른 RMS 오차. 거리가 0에서 7로 늘면 세 방법 모두 0으로 줄어들고, 모든 거리에서 replicate가 가장 작다" text="폭이 15인 평균 필터의 오차. 8비트 밝기 단위이다." %}

잡음이 많으면 순서가 바뀐다. Replicate는 가장자리 화소 하나를 $$r+1$$번 사용하므로 그 화소의 잡음이 줄어들지 않는다. 잡음의 표준편차를 $$\sigma$$라고 하면 결과에 남는 분산은 다음과 같다.

$$\begin{aligned}\text{replicate}:&\ \frac{(r+1)^2+r}{(2r+1)^2}\,\sigma^2\\[6pt]\text{reflect}:&\ \frac{4r+1}{(2r+1)^2}\,\sigma^2\end{aligned}$$

두 방법의 전체 오차가 같아지는 $$\sigma$$는 위의 분산을 더해 비교하면 나온다.

$$\sigma^2=\frac{(r+1)(2r+1)}{6(r-1)}\,s^2$$

앞에서 측정한 오차로 $$s$$를 구해 넣으면 고양이 사진에서 13.4이다. 이 크기의 잡음을 더해 다시 측정하면 replicate가 9.24, reflect가 9.09로 거의 같았고, 잡음을 두 배로 늘리면 15.9와 12.3으로 reflect가 낫다. OpenCV의 기본값은 잡음이 많은 영상에 맞는 선택이다.

## 모르는 화소를 빼고 평균하기

바깥의 값을 만들지 않고 아는 화소만 사용할 수도 있다. 아는 화소에서 1, 모르는 화소에서 0인 $$m$$을 놓고 $$\sum_jw_jm_j(f_j-c)^2$$을 가장 작게 하는 $$c$$를 구하면 다음과 같다. 분자와 분모가 모두 필터의 결과이므로 필터를 두 번 적용하면 계산된다.

$$\hat f=\frac{w\star(m f)}{w\star m}$$

Knutsson과 Westin이 1993년에 제안한 normalized convolution의 가장 간단한 형태이다. 영상의 바깥을 $$m=0$$으로 두면 앞의 안쪽 화소만 평균하는 방법이 된다. 중간에 빠진 화소가 있어도 식은 같다. 고양이 사진에서 화소의 10%만 남기고 Gaussian kernel로 계산했다.

{% include plot.html src="padding/holes" w=736 h=215 mw=350 mh=400 alt="화소의 10%만 남긴 고양이 사진, 그대로 흐리게 한 결과, 가중치로 나눈 결과와 원본. 그대로 흐리게 하면 어둡고, 가중치로 나누면 원본과 비슷한 사진이 된다" text="남긴 화소로 채운 결과. \(\sigma=1.6\)인 Gaussian을 사용했다." %}

가장 좋은 $$\sigma$$는 남은 화소의 비율 $$p$$에 따라 달라진다. 비율이 0.5, 0.2, 0.1, 0.05일 때 PSNR이 가장 높은 $$\sigma$$는 0.7, 1.1, 1.6, 2.2였고, 모두 $$\sigma\sqrt p\approx0.5$$이다. Gaussian이 실제로 평균하는 화소의 수는 $$1/\sum w^2=4\pi\sigma^2$$이므로 $$4\pi\sigma^2p\approx3$$이다. 남은 화소가 세 개쯤 들어오는 크기가 가장 좋다는 뜻이다. 넓히면 흐려지고 좁히면 화소 하나의 값이 그대로 번진다.

## 0으로 채우기를 반복할 때

모든 값이 1인 특징 맵에 바깥을 0으로 채우는 3×3 평균을 $$L$$번 적용하면 가장자리가 점점 작아진다. 한 방향만 보면 3×3 평균은 $$-1$$, 0, 1칸 가운데 하나로 같은 확률로 움직이는 것과 같다. $$L$$번 뒤의 값은 가장자리에서 $$d$$칸 떨어진 곳에서 출발해 한 번도 영상 밖으로 나가지 않을 확률이다.

한 걸음의 분산은 $$2/3$$이므로 $$L$$번 움직인 거리 $$S$$는 분산이 $$2L/3$$인 정규분포에 가깝다. 경계에 닿은 경로를 그 뒤로 뒤집어도 확률이 같으므로, 경계에 닿을 확률은 $$S$$가 경계를 넘을 확률의 두 배이다.

$$\begin{aligned}P_L(d)&\approx1-2\,\Pr\left(S>d+1\right)\\[4pt]&=\mathrm{erf}\left(\frac{d+1}{\sqrt{4L/3}}\right)\end{aligned}$$

{% include plot.html src="padding/zero" w=736 h=300 mw=350 mh=300 alt="3×3 평균을 4번, 16번, 64번 반복한 뒤 가장자리에서의 거리에 따른 값. 반복할수록 가장자리의 값이 작아지고 영향을 받는 폭이 넓어지며, 점은 erf 식의 곡선 위에 있다" text="바깥을 0으로 채우고 평균 필터를 반복한 결과. 점은 계산한 값이다." %}

$$d=0$$에서 $$L$$이 크면 $$\sqrt{3/(\pi L)}\approx1/\sqrt L$$이다. 16번 뒤에 0.24, 64번 뒤에 0.12이고, 모서리에서는 두 방향의 값을 곱하므로 0.06과 0.015가 된다. 안쪽 값의 90%가 되는 폭은 $$1.34\sqrt L$$이어서 64번이면 11픽셀이다. Luo 등이 2016년에 effective receptive field의 폭이 $$\sqrt L$$에 비례한다고 설명한 것과 같은 이유이다.

## 구현

바깥의 번호를 안쪽의 번호로 바꾸는 함수만 있으면 채우는 방법을 모두 같은 코드로 계산할 수 있다. 나머지 연산을 쓰면 영상보다 큰 kernel에서도 맞는 번호가 나온다.

```python
import cv2
import numpy as np


def index(i, n, mode):
    """영상 바깥의 번호 i를 안쪽 화소의 번호로 바꾼다."""
    i = np.asarray(i)
    if mode == "replicate":
        return np.clip(i, 0, n - 1)
    if mode == "reflect":                       # cv2.BORDER_REFLECT_101
        i = i % (2 * n - 2)
        return np.minimum(i, 2 * n - 2 - i)
    if mode == "symmetric":                     # cv2.BORDER_REFLECT
        i = i % (2 * n)
        return np.minimum(i, 2 * n - 1 - i)
    return i % n                                # wrap


def correlate(x, w, mode):
    (h, n), r = x.shape, len(w) // 2
    rows = index(np.arange(-r, h + r), h, mode)
    cols = index(np.arange(-r, n + r), n, mode)
    p, out = x[np.ix_(rows, cols)], np.zeros(x.shape)
    for i in range(len(w)):
        for j in range(len(w)):
            out += w[i, j] * p[i:i + h, j:j + n]
    return out


rng = np.random.default_rng(0)
x, w = rng.random((12, 9)), rng.random((7, 7))
for mode, flag in [("replicate", cv2.BORDER_REPLICATE),
                   ("symmetric", cv2.BORDER_REFLECT),
                   ("reflect", cv2.BORDER_REFLECT_101)]:
    same = np.allclose(correlate(x, w, mode),
                       cv2.filter2D(x, -1, w, borderType=flag))
    print(mode, same, index(np.arange(-4, 0), 5, mode))
```

```
replicate True [0 0 0 0]
symmetric True [3 2 1 0]
reflect True [4 3 2 1]
```

아는 화소만 평균하는 함수는 필터를 두 번 적용하고 나눈다.

```python
def normalized(x, m, w):
    """m이 1인 화소만 사용한 가중 평균. 바깥의 화소도 m = 0으로 본다."""
    f = lambda a: cv2.filter2D(a, -1, w, borderType=cv2.BORDER_CONSTANT)
    return f(x * m) / f(m)


box = np.ones((3, 3)) / 9
x = np.tile(np.arange(6.0), (6, 1)) + 10       # 가로로 1씩 커지는 영상
zero = cv2.filter2D(x, -1, box, borderType=cv2.BORDER_CONSTANT)
print(zero[0].round(2))
print(normalized(x, np.ones_like(x), box)[0].round(2))

m = np.ones_like(x)
m[2, 2] = 0                                     # 값을 모르는 화소
x[2, 2] = 200
print(cv2.filter2D(x, -1, box)[2, 2].round(2),
      normalized(x, m, box)[2, 2].round(2))
```

```
[4.67 7.33 8.   8.67 9.33 6.44]
[10.5 11.  12.  13.  14.  14.5]
32.89 12.0
```

첫 줄은 0으로 채운 결과이고 둘째 줄은 안쪽 화소만 평균한 결과이다. 가로로 1씩 커지는 영상이어서 양 끝에서 0.5의 오차가 남는다. 마지막 줄은 값을 모르는 화소에 200이 들어 있을 때 그대로 평균한 값과 빼고 평균한 값이다.

## 신경망에서 주의할 점

앞에서 두 층을 하나로 합칠 때 가장자리는 같지 않았다. 첫 번째 층의 출력 바깥을 0으로 채우면 원래 있어야 할 편향까지 0이 되기 때문이다. 앞의 예에서 가장자리의 차이는 0.43으로 출력의 표준편차보다 컸다. 입력에 두 칸을 먼저 채우고 두 층을 모두 `padding=0`으로 계산하면 차이가 없다. 학습할 때 여러 층으로 두고 배포할 때 합치는 Diverse Branch Block은 첫 번째 층의 출력을 0이 아니라 편향으로 채워서 이 문제를 피한다.

0으로 채우는 합성곱은 위치를 알려 주는 신호가 된다. Islam 등은 2020년에 CNN이 절대 위치를 알고 있고, 그 정보가 zero padding에서 온다는 것을 실험으로 보였다. Alsallakh 등은 2021년에 stride가 있는 층에서 padding이 한쪽에만 쓰이면 가중치와 특징이 치우치고, SSD에서 작은 물체를 놓치는 위치가 생긴다고 보고했다. 가장자리에서만 검출이 되지 않거나 이상 점수가 높게 나온다면 값이 일정한 영상을 넣고 층마다 특징 맵의 가장자리를 확인해 볼 수 있다.

값이 없는 화소가 있는 입력에서는 0이 값인지 빈칸인지 모델이 구분할 수 없다. 깊이 센서의 빈 화소, 회전한 영상의 모서리, 자르기 전에 넣은 padding이 그런 경우이다. Partial convolution은 층마다 $$m$$을 함께 넘기며 앞의 식처럼 아는 화소의 수로 나눈다. 평균 pooling에서는 `count_include_pad=False`가 같은 계산이고, PyTorch의 기본값은 0까지 세는 `True`이다.

## 정리

필터를 적용한 결과는 kernel뿐 아니라 뒤집는지, 바깥을 무엇으로 채우는지, 창의 중심이 어디인지에 따라 달라진다. 사진에서는 가장자리 화소를 반복하는 방법의 오차가 가장 작고, 잡음이 크면 뒤집어 채우는 방법이 낫다. 모르는 화소가 있으면 채우는 대신 아는 화소의 가중치로 나눈다. 다른 라이브러리로 옮길 때 가장자리의 값이 다르면 채우는 방법의 이름부터 확인한다.

## 참고 문헌

- C. Eckart, G. Young, The Approximation of One Matrix by Another of Lower Rank, Psychometrika 1(3), 211-218, 1936
- H. Knutsson, C.-F. Westin, Normalized and Differential Convolution: Methods for Interpolation and Filtering of Incomplete and Uncertain Data, CVPR, 1993
- W. Luo, Y. Li, R. Urtasun, R. Zemel, Understanding the Effective Receptive Field in Deep Convolutional Neural Networks, NIPS, 2016, [arXiv 1701.04128](https://arxiv.org/abs/1701.04128)
- G. Liu, F. A. Reda, K. J. Shih, T.-C. Wang, A. Tao, B. Catanzaro, Image Inpainting for Irregular Holes Using Partial Convolutions, ECCV, 2018, [arXiv 1804.07723](https://arxiv.org/abs/1804.07723)
- M. A. Islam, S. Jia, N. D. B. Bruce, How Much Position Information Do Convolutional Neural Networks Encode?, ICLR, 2020, [arXiv 2001.08248](https://arxiv.org/abs/2001.08248)
- X. Ding, X. Zhang, J. Han, G. Ding, Diverse Branch Block: Building a Convolution as an Inception-like Unit, CVPR, 2021, [arXiv 2103.13425](https://arxiv.org/abs/2103.13425)
- B. Alsallakh, N. Kokhlikyan, V. Miglani, J. Yuan, O. Reblitz-Richardson, Mind the Pad: CNNs Can Develop Blind Spots, ICLR, 2021, [arXiv 2010.02178](https://arxiv.org/abs/2010.02178)
