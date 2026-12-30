---
layout: post
title: "[영상처리] 영상 잡음 모델"
date: 2026-02-12 20:58:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Noise Model
  - Anscombe Transform
excerpt: "센서 잡음의 분산이 밝기의 1차식이 되는 것을 유도하고, 사진으로 변환한 뒤에 달라지는 분포를 계산했다. 분산을 일정하게 만드는 변환과 사진에서 잡음을 추정하는 방법도 정리했다."
math: true
---

## 소개

잡음 제거를 다루는 글과 논문에서는 표준편차가 일정한 Gaussian 잡음을 가정하는 경우가 많다. 카메라에서 생기는 잡음은 밝기에 따라 크기가 다르다. 고양이 사진을 선형 밝기로 바꾸고, 가장 밝은 화소에 전자가 200개 모이는 센서로 찍었을 때의 잡음을 계산했다.

{% include plot.html src="noise/domain" w=736 h=215 mw=350 mh=400 alt="고양이 사진과 잡음을 더한 사진, 그리고 raw와 sRGB에서 화소별 잡음의 표준편차. raw에서는 밝은 털의 잡음이 크고 어두운 배경의 잡음이 작다. sRGB에서는 반대로 어두운 배경과 눈의 잡음이 크다" text="같은 잡음을 센서의 값(raw)과 화면에 표시하는 값(sRGB)에서 구한 표준편차. 색이 진할수록 크다." %}

센서에서는 밝은 곳의 잡음이 크지만 사진에서는 어두운 곳의 잡음이 크다. 이 글에서는 두 분포를 유도하고, 잡음을 다루는 데 필요한 변환과 추정 방법을 정리한다. 확인한 내용은 다음과 같다.

1. 센서 잡음의 분산은 밝기의 1차식 $$ax+b$$이다. $$a$$는 광자 수, $$b$$는 읽기 잡음으로 정해진다.
2. sRGB로 바꾸면 광자 잡음은 밝기와 거의 관계가 없어지고 읽기 잡음은 어두운 곳에서 커진다.
3. Anscombe transform을 적용하면 잡음의 표준편차가 1로 일정해진다. 고정한 임계값으로 잡음을 줄일 때 고양이 사진의 PSNR이 0.9~1.7dB 높아졌다.
4. 표준편차가 25인 잡음을 더하고 0보다 작은 값을 자르면 검은 화소의 평균이 10만큼 커진다.
5. 스마트폰 사진에서는 이웃한 화소의 잡음이 서로 비슷해서, 고주파의 중앙값으로 잡음을 추정하면 실제보다 작은 값이 나온다.

## 광자 잡음

빛의 세기가 일정해도 한 화소에 들어오는 광자의 수는 찍을 때마다 다르다. 노출 시간을 $$M$$개의 짧은 구간으로 나누고, 각 구간에 광자 한 개가 들어올 확률을 $$N/M$$이라고 하자. 구간들이 독립이면 광자의 수 $$K$$는 이항분포를 따르고, 구간을 계속 짧게 나누면 Poisson 분포가 된다.

$$\begin{aligned}P(K=k)&=\binom Mk\left(\frac NM\right)^k\left(1-\frac NM\right)^{M-k}\\[4pt]&\to\frac{N^k}{k!}\,e^{-N}\quad(M\to\infty)\end{aligned}$$

이항분포의 평균은 $$N$$이고 분산은 $$N(1-N/M)$$이므로 극한에서는 평균과 분산이 모두 $$N$$이다. 표준편차는 $$\sqrt N$$이고, 신호와 잡음의 비(SNR)도 $$N/\sqrt N=\sqrt N$$이다. 광자가 100개이면 10, 10,000개이면 100이다.

광자 중 $$\eta$$의 비율만 전자로 바뀌어도 분포의 종류는 달라지지 않는다. 광자가 $$K$$개일 때 전자의 수는 평균이 $$\eta K$$, 분산이 $$\eta(1-\eta)K$$이므로 전체 분산은 다음과 같다.

$$\eta^2N+\eta(1-\eta)N=\eta N$$

전자의 수도 평균과 분산이 같은 Poisson 분포를 따른다. 아래에서는 전자의 수로 계산한다.

## 센서의 잡음 모델

전자의 수를 전압으로 바꾸고 읽는 과정에서 밝기와 관계없는 읽기 잡음이 더해진다. 표준편차를 전자 $$r$$개라고 한다. 가장 밝은 값에 해당하는 전자의 수가 $$W$$이고 센서의 값을 0에서 1로 나타내면, 밝기가 $$x$$인 화소의 값과 분산은 다음과 같다.

$$\begin{aligned}K&\sim\mathrm{Poisson}(xW),\quad n\sim\mathcal N(0,r^2)\\[4pt]y&=\frac{K+n}W\\[4pt]\mathrm{Var}(y)&=\frac{xW+r^2}{W^2}=ax+b\end{aligned}$$

$$a=1/W$$이고 $$b=r^2/W^2$$이다. ISO를 두 배로 올리고 노출을 절반으로 줄이면 같은 밝기에 해당하는 전자가 절반이 되므로 $$W$$가 절반이 된다. $$W=2000$$, $$r=6$$인 센서의 값은 다음과 같다.

| 밝기 $$x$$ | 0.01 | 0.1 | 0.5 | 0.9 |
|---|---|---|---|---|
| 전자의 수 | 20 | 200 | 1000 | 1800 |
| 표준편차 (개) | 7.5 | 15.4 | 32.2 | 42.8 |
| SNR | 2.7 | 13 | 31 | 42 |

SNR은 $$N/\sqrt{N+r^2}$$이다. $$N$$이 $$r^2=36$$보다 훨씬 작으면 $$N/r$$에 가깝고, 훨씬 크면 $$\sqrt N$$에 가깝다. 노출을 절반으로 줄이면 전자가 1000개인 화소의 SNR은 0.70배가 되지만 전자가 4개인 화소에서는 0.51배가 된다. 어두운 곳은 노출에 더 민감하다.

$$a$$와 $$b$$는 균일한 화면을 두 번 찍어 구할 수 있다. 두 영상의 차이를 구하면 화소마다 다른 감도나 고정된 무늬가 없어지고 분산은 $$2(ax+b)$$가 된다. 밝기를 바꾸어 가며 차이의 분산의 절반을 평균 밝기에 대해 그리면 기울기가 $$a$$, 절편이 $$b$$이다.

## 사진으로 변환한 뒤의 잡음

센서의 값은 화면에 표시하기 전에 비선형 함수 $$f$$를 거친다. 잡음이 작으면 1차 근사로 표준편차를 구할 수 있다.

$$\begin{aligned}f(y)&\approx f(x)+f'(x)(y-x)\\[4pt]\sigma_{out}&\approx f'(x)\sqrt{ax+b}\end{aligned}$$

sRGB의 변환은 아주 어두운 구간을 빼면 $$f(x)=1.055\,x^{1/2.4}-0.055$$이고 미분은 $$0.44\,x^{-0.583}$$이다. 광자 잡음만 있으면 표준편차는 $$x^{0.5}\cdot x^{-0.583}=x^{-0.083}$$에 비례해 밝기가 달라져도 거의 변하지 않는다. 읽기 잡음은 $$x^{-0.583}$$에 비례하므로 어두울수록 커진다.

{% include plot.html src="noise/curves" w=736 h=290 mw=350 mh=540 alt="선형 밝기에 따른 raw와 sRGB의 표준편차. raw에서는 밝을수록 커지고, sRGB에서는 어두운 곳에서 크고 밝은 곳에서는 거의 일정하다" text="밝기에 따른 표준편차. 점은 무작위로 만든 잡음에서 측정한 값이고 선은 유도한 식이다. 전자의 수는 가장 밝은 화소의 값이다." %}

$$W=2000$$인 센서에서 8비트 값이 188인 화소의 표준편차는 2.7이고, 26인 화소는 6.7이다. 아주 어두운 곳에서는 잡음이 $$f$$가 휘어진 정도에 비해 커서 1차 근사가 맞지 않는다.

변환한 뒤에는 0에서 255 사이로 자른다. 평균이 $$\mu$$이고 표준편차가 $$\sigma$$인 정규분포를 0에서 자르면 평균이 다음과 같이 바뀐다. $$\Phi$$와 $$\varphi$$는 표준정규분포의 누적분포와 밀도이다.

$$\begin{aligned}\mathrm E[\max(y,0)]&=\int_{-\mu/\sigma}^{\infty}(\mu+\sigma t)\,\varphi(t)\,dt\\[4pt]&=\mu\,\Phi\!\left(\frac\mu\sigma\right)+\sigma\,\varphi\!\left(\frac\mu\sigma\right)\end{aligned}$$

$$\mu=0$$이면 $$0.40\sigma$$이다. $$\sigma=25$$일 때의 값은 다음과 같다.

| 원래 값 | 0 | 10 | 25 | 50 |
|---|---|---|---|---|
| 자른 뒤의 평균 | 10.0 | 15.8 | 27.1 | 50.2 |

자르고 나면 여러 장을 평균해도 원래 값이 나오지 않는다. 0인 화소를 400장 평균하면 자르지 않았을 때 0.0이고 잘랐을 때 10.0이었다.

## 분산을 일정하게 만드는 변환

잡음의 크기가 밝기에 따라 다르면 하나의 임계값이나 하나의 $$\sigma$$를 쓰는 방법을 적용하기 어렵다. 변환한 뒤의 표준편차가 1이 되도록 $$f$$를 정하면 이 문제가 없어진다. 위의 1차 근사에서 $$f'(x)\sqrt{ax+b}=1$$로 놓고 적분한다.

$$f(x)=\int\frac{dx}{\sqrt{ax+b}}=\frac2a\sqrt{ax+b}$$

전자의 수를 그대로 쓰는 Poisson 분포에서는 $$a=1$$, $$b=0$$이므로 $$2\sqrt y$$이다. $$N$$이 작을 때도 잘 맞도록 $$2\sqrt{y+c}$$로 놓고 $$c$$를 정한다. $$y=N+d$$로 쓰고 전개하면 다음과 같다.

$$\begin{aligned}2\sqrt{y+c}=\;&2\sqrt N+\frac{d+c}{\sqrt N}-\frac{(d+c)^2}{4N^{3/2}}\\[4pt]&+\frac{(d+c)^3}{8N^{5/2}}-\cdots\end{aligned}$$

Poisson 분포의 중심 모멘트는 $$\mathrm E[d^2]=N$$, $$\mathrm E[d^3]=N$$, $$\mathrm E[d^4]=3N^2+N$$이다. 분산을 $$1/N$$까지 모으면 1차항의 분산이 1이고, 1차항과 2차항의 공분산에서 $$-(1+2c)/2N$$, 2차항의 분산에서 $$1/8N$$, 1차항과 3차항의 공분산에서 $$3/4N$$이 나온다.

$$\mathrm{Var}\approx1+\frac1N\left(\frac38-c\right)$$

$$c=3/8$$이면 $$1/N$$항이 없어진다. Anscombe가 1948년에 제안한 변환이다. 읽기 잡음이 있는 센서에서는 다음과 같이 쓴다.

$$z=\frac2a\sqrt{ay+\frac38a^2+b}$$

{% include plot.html src="noise/anscombe" w=736 h=290 mw=350 mh=540 alt="평균 전자 수에 따른 변환 뒤의 표준편차와 역변환한 평균의 오차. c가 3/8이면 평균 전자 수가 3개만 되어도 표준편차가 1에 가깝다. 역변환에서 3/8을 빼면 평균이 0.25개 작고 1/8을 빼면 오차가 거의 없다" text="Poisson 분포에 \(2\sqrt{y+c}\)를 적용한 뒤의 표준편차와, \(c=3/8\)일 때 두 역변환의 오차." %}

역변환에는 주의가 필요하다. 잡음을 제거한 값은 $$z$$의 평균에 가까운데, 평균을 전개하면 $$\mathrm E[z]\approx2\sqrt{N+3/8}-1/(4\sqrt N)$$이다. 제곱해 4로 나누면 다음과 같다.

$$\frac{\mathrm E[z]^2}4\approx N+\frac38-\frac14=N+\frac18$$

식을 그대로 뒤집어 $$3/8$$을 빼면 전자 1/4개만큼 어두워지고, $$1/8$$을 빼야 평균이 맞는다. 전자 1/4개는 작아 보이지만 $$W=200$$인 센서의 검은 부분에서는 8비트 값으로 4이다. 전자가 3개보다 적으면 이 식도 맞지 않으므로 Mäkitalo와 Foi가 구한 정확한 역변환을 사용한다.

변환의 효과를 확인하기 위해 [Wavelet 변환](/영상처리/2026/01/25/Wavelet-Transform/)에서 사용한 방법으로 $$3\sigma$$보다 작은 계수를 0으로 바꾸었다. raw와 sRGB에서는 영상 전체에서 구한 하나의 $$\sigma$$를 쓰고, 변환한 영상에서는 $$\sigma=1$$을 썼다. PSNR(dB)은 모두 sRGB에서 구했다.

| $$W$$ | 고양이 2000 | 고양이 200 | 나무 2000 | 나무 200 |
|---|---|---|---|---|
| 잡음 영상 | 34.8 | 24.9 | 39.4 | 29.0 |
| raw | 39.3 | 32.9 | 44.7 | 37.9 |
| sRGB | 39.5 | 32.8 | 47.0 | 39.3 |
| Anscombe | 41.2 | 33.8 | 46.9 | 39.7 |

어두운 곳과 밝은 곳이 모두 있는 고양이 사진에서는 변환한 결과가 0.9~1.7dB 높다. 나무 사진은 화소의 98%가 밝은 하늘과 눈이어서 sRGB의 잡음이 이미 거의 일정하고 차이가 작다.

## 사진에서 잡음 추정

한 장의 raw 영상에서도 $$a$$와 $$b$$를 추정할 수 있다. 영상을 16×16 블록으로 나누고 블록마다 평균 밝기와 잡음의 표준편차를 구한다. 표준편차는 [Canny 에지 검출](/영상처리/2026/02/02/Canny-Edge-Detector/)에서 쓴 것처럼 대각선 성분의 중앙값으로 구한다. 무늬가 있는 블록은 값이 커지므로 밝기가 비슷한 블록끼리 모아 아래에서 20%인 값을 쓰고 직선을 맞춘다. $$W=2000$$인 고양이 영상에서 $$a$$는 실제 값의 0.95배, $$b$$는 0.92배로 추정되었다. 나무 영상에는 어두운 부분이 없어서 $$b$$가 4.7배로 추정되었다. 밝기의 범위가 좁으면 직선의 절편을 정할 수 없다.

이 방법은 이웃한 화소의 잡음이 독립이라고 가정한다. 카메라가 만든 사진에서는 이 가정이 맞지 않는다. 센서의 화소는 빨강, 초록, 파랑 중 하나만 측정하고 나머지는 주변 화소로 보간한다. 빨강을 bilinear로 보간하면 잡음의 파워 스펙트럼은 다음과 같이 고주파에서 0이 된다.

$$S(u,v)=4\sigma^2\cos^4\pi u\,\cos^4\pi v$$

한 주기에 대해 적분하면 $$\cos^4$$의 평균이 3/8이므로 표준편차는 $$2\sigma\cdot3/8=0.75\sigma$$이다. 대각선 성분의 응답은 $$4\sin^2\pi u\sin^2\pi v$$이고 $$\sin^2\cos^4$$의 평균은 1/16이므로, 대각선 성분으로 추정한 표준편차는 $$4\sigma/16=0.25\sigma$$이다. 실제의 1/3이다. 표준편차가 10인 백색 잡음을 만들어 확인하면 보간한 빨강의 표준편차가 7.5, 추정한 값이 2.5였다.

나무 사진의 원본은 스마트폰으로 찍은 JPEG이다. 무늬가 없는 부분에서 천천히 변하는 성분을 빼고 초록 채널을 측정했다.

| 위치 | 하늘 | 눈밭 | 구름 |
|---|---|---|---|
| 표준편차 | 0.86 | 0.76 | 1.20 |
| 이웃 화소와의 상관계수 | 0.63 | 0.65 | 0.56 |
| 대각선 성분의 추정 | 0.0 | 0.0 | 0.0 |

보간뿐 아니라 카메라의 잡음 제거와 JPEG 압축도 고주파를 줄인다. 8비트로 반올림한 값에서는 대각선 성분의 절반 이상이 0이어서 추정값이 0이 되었다.

## 구현

사진에 센서 잡음을 넣고 그 한 장에서 $$a$$와 $$b$$를 추정한다. 분위수를 고르면서 생기는 치우침은 같은 크기의 정규분포 표본으로 보정한다.

```python
import numpy as np
from skimage import data

rng = np.random.default_rng(0)

def to_linear(v):
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)

def sensor(x, white, read):
    electrons = rng.poisson(x * white) + rng.normal(0, read, x.shape)
    return electrons / white

def block_stats(y, size=16):
    H, W = (n // size * size for n in y.shape)
    y = y[:H, :W]
    d = (y[::2, ::2] - y[1::2, ::2] - y[::2, 1::2] + y[1::2, 1::2]) / 2
    k = size // 2
    mean = y.reshape(H // size, size, W // size, size).mean((1, 3))
    d = d.reshape(H // size, k, W // size, k).transpose(0, 2, 1, 3)
    d = np.abs(d.reshape(H // size, W // size, -1))
    return mean.ravel(), (np.median(d, -1) / 0.6745).ravel()

def estimate(y, bins=12, low=0.2):
    mean, std = block_stats(y)
    pure = np.abs(rng.normal(size=(100000, 64)))
    fix = np.quantile(np.median(pure, 1) / 0.6745, low)
    edges = np.quantile(mean, np.linspace(0, 1, bins + 1))
    m, v = [], []
    for lo, hi in zip(edges[:-1], edges[1:]):
        k = (mean >= lo) & (mean <= hi)
        m.append(np.median(mean[k]))
        v.append((np.quantile(std[k], low) / fix) ** 2)
    m, v = np.array(m), np.array(v)
    A = np.stack([m, np.ones_like(m)], 1) / v[:, None]
    return np.linalg.lstsq(A, np.ones_like(v), rcond=None)[0]

x = to_linear(data.camera() / 255)
for white, read in ((2000, 6), (500, 4), (200, 3)):
    a, b = estimate(sensor(x, white, read))
    print(f"white {white}: {1 / a:.0f}, read {read}: "
          f"{np.sqrt(max(b, 0)) / a:.1f}")
```

```
white 2000: 1809, read 6: 5.0
white 500: 461, read 4: 3.6
white 200: 175, read 3: 2.5
```

추정한 $$a$$, $$b$$에서 $$W=1/a$$와 $$r=\sqrt b/a$$를 다시 구해 출력했다. $$W$$는 8~13%, $$r$$은 10~17% 작게 나왔다. 무늬가 남은 블록 때문에 밝은 쪽의 분산이 크게 추정된 것으로 보인다.

다음은 Anscombe transform을 적용한 뒤 밝기별 표준편차와 두 역변환의 평균이다.

```python
def forward(y, a, b):
    return 2 / a * np.sqrt(np.clip(a * y + 3 / 8 * a * a + b, 0, None))

def inverse(z, a, b, c=1 / 8):
    return a * z ** 2 / 4 - c * a - b / a

white, read = 200, 3
a, b = 1 / white, (read / white) ** 2
for level in (0.05, 0.2, 0.8):
    y = sensor(np.full(1_000_000, level), white, read)
    z = forward(y, a, b)
    mean = [white * inverse(z.mean(), a, b, c) for c in (3 / 8, 1 / 8)]
    print(f"electrons {level * white:.0f}: raw std {white * y.std():.2f}, "
          f"std {z.std():.3f}, inverse {mean[0]:.2f} {mean[1]:.2f}")
```

```
electrons 10: raw std 4.36, std 1.007, inverse 9.74 9.99
electrons 40: raw std 7.00, std 1.001, inverse 39.74 39.99
electrons 160: raw std 13.01, std 1.001, inverse 159.74 159.99
```

## 모델을 만들 때 주의할 점

학습용 잡음은 sRGB 영상이 아니라 선형 밝기에서 넣어야 한다. sRGB에 표준편차가 일정한 잡음을 더하면 밝기에 따른 차이도, 이웃한 화소의 상관도 없다. Plötz와 Roth는 2017년에 실제 사진으로 만든 데이터에서, Gaussian 잡음으로 학습한 최신 방법들보다 BM3D의 결과가 좋다고 보고했다. Brooks 등은 2019년에 sRGB 영상을 raw로 되돌린 뒤 분산이 $$ax+b$$인 잡음을 넣어 학습하고, 실제 사진의 오차를 이전 방법보다 14~38% 줄였다. 이 모델은 화소별 표준편차 $$\sqrt{ax+b}$$를 입력으로 함께 받는다.

잡음을 더한 뒤 `np.clip`을 적용하면 어두운 화소의 평균이 커진다. L2 loss로 학습한 모델은 목표값의 평균을 출력하므로, 잡음이 있는 영상을 목표로 쓰는 Noise2Noise 같은 방법에서는 검은색이 밝게 복원된다. Noise2Noise 논문에서도 값을 자르면 평균이 달라진다고 설명한다. 학습 중에는 자르지 않은 실수 값을 그대로 쓰는 것이 안전하다. 평가할 때도 확인이 필요하다. 표준편차 25인 잡음을 더한 영상의 PSNR은 자르지 않으면 20.2dB이지만, 자르면 고양이 사진에서 20.6dB가 된다.

raw에서 L2 loss를 쓰면 잡음이 큰 밝은 화소가 loss의 대부분을 차지한다. 화소별 분산을 알고 있으면 다음과 같이 나누어 주거나 Anscombe transform을 적용한 값으로 loss를 구한다.

$$\sum_i\frac{(\hat x_i-y_i)^2}{a\hat x_i+b}$$

분모에 예측값을 넣으면 $$\hat x_i$$를 크게 해서 loss를 줄일 수 있으므로 분모의 gradient는 끊어야 한다.

영상을 줄이면 잡음도 줄지만 줄어드는 비율은 상관에 따라 다르다. 2×2 화소를 평균하면 백색 잡음은 0.5배가 되고, bilinear로 보간한 빨강의 잡음은 0.83배, 스마트폰 사진의 하늘에서는 0.86배가 되었다. 잡음의 세기를 정할 때는 모델에 넣는 크기로 줄인 영상에서 측정해야 한다.

어두운 곳에서 detection이 실패할 때는 SNR을 먼저 계산해 보는 것이 좋다. 노출이나 조명을 두 배로 늘리면 읽기 잡음이 큰 구간의 SNR은 거의 두 배가 되지만, 같은 노출로 두 장을 찍어 평균하면 1.41배이다. 어두운 장면에서는 여러 장을 평균하는 것보다 한 번에 길게 찍는 편이 유리하다.

## 정리

센서 잡음은 광자 수와 읽기 잡음으로 정해지고 분산이 밝기의 1차식이다. 비선형 변환, 자르기, 보간을 거치면 크기와 평균, 이웃한 화소의 상관이 모두 달라진다. 잡음 제거 방법을 고르기 전에 영상이 어느 단계의 값인지 확인하고, 가능하면 선형 밝기에서 모델을 세우는 것이 좋다.

다음 글에서는 잡음과 흐림이 함께 있는 영상을 되돌리는 Wiener filter를 다룬다.

## 참고 문헌

- A. Foi, M. Trimeche, V. Katkovnik, K. Egiazarian, Practical Poissonian-Gaussian Noise Modeling and Fitting for Single-Image Raw-Data, IEEE Transactions on Image Processing 17(10), 1737-1754, 2008
- F. J. Anscombe, The Transformation of Poisson, Binomial and Negative-Binomial Data, Biometrika 35, 246-254, 1948
- M. Mäkitalo, A. Foi, Optimal Inversion of the Generalized Anscombe Transformation for Poisson-Gaussian Noise, IEEE Transactions on Image Processing 22(1), 91-103, 2013
- T. Plötz, S. Roth, Benchmarking Denoising Algorithms with Real Photographs, CVPR, 2017, [arXiv 1707.01313](https://arxiv.org/abs/1707.01313)
- J. Lehtinen, J. Munkberg, J. Hasselgren, S. Laine, T. Karras, M. Aittala, T. Aila, Noise2Noise: Learning Image Restoration without Clean Data, ICML, 2018, [arXiv 1803.04189](https://arxiv.org/abs/1803.04189)
- T. Brooks, B. Mildenhall, T. Xue, J. Chen, D. Sharlet, J. T. Barron, Unprocessing Images for Learned Raw Denoising, CVPR, 2019, [arXiv 1811.11127](https://arxiv.org/abs/1811.11127)
