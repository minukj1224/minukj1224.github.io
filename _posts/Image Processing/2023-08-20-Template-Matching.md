---
layout: post
title: "[영상처리] Template Matching"
date: 2023-08-20 15:37:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Features
  - Template Matching
  - ZNCC
  - Image Registration
excerpt: "템플릿과 같은 모양을 영상에서 찾는 ZNCC를 최소제곱으로 유도하고, 관계없는 두 조각에서 값이 얼마나 높게 나오는지 계산했다. 회전 허용 범위와 부분 픽셀 오차의 식을 구하고 ResNet-50의 특징과도 비교했다."
math: true
---

## 소개

작은 영상(템플릿)을 큰 영상 위에서 한 픽셀씩 옮기며 가장 비슷한 위치를 찾는 것을 template matching이라고 한다. 부품의 위치를 맞추거나 화면에서 아이콘을 찾는 것처럼 찾을 모양이 정해져 있으면 학습 데이터 없이 바로 쓸 수 있다.

{% include plot.html src="template/hook" w=736 h=215 mw=350 mh=400 alt="고양이 코를 자른 템플릿과 대비를 줄이고 잡음을 더한 영상. 제곱 차이로 찾은 위치는 눈 쪽으로 벗어나 있고 ZNCC로 찾은 위치는 코에 있다" text="대비를 절반으로 줄이고 밝기를 70 더한 뒤 표준편차가 8인 잡음을 넣었다. 파란 상자는 제곱 차이, 주황 상자는 ZNCC로 찾은 위치이다." %}

밝기와 대비가 달라지면 제곱 차이로는 엉뚱한 곳을 찾는다. 보통은 평균과 표준편차로 정규화한 ZNCC를 쓰는데, 값이 0.7이면 찾았다고 해도 되는지, 몇 도까지 회전해도 되는지는 식만 봐서는 알기 어렵다. 정리한 내용은 다음과 같다.

1. ZNCC의 제곱은 밝기를 $$aT+b$$로 맞춘 뒤 템플릿으로 설명되는 분산의 비율이다.
2. 사진에서 관계없는 48×48 조각끼리 비교해도 ZNCC의 표준편차가 0.35이다. 화소는 2,304개이지만 독립적인 화소는 16개 정도뿐이기 때문이다.
3. LoG를 먼저 적용하면 표준편차가 0.09로 줄어드는 대신 회전에 더 약해진다. 두 성질은 같은 값 $$g$$로 정해진다.
4. 회전이 없으면 화소로도 충분하다. 15° 회전하면 화소의 ZNCC는 52%, ResNet-50의 특징은 98%의 위치를 맞혔다.

## 제곱 차이에서 ZNCC로

위치를 하나 정하고 템플릿 $$T$$와 같은 크기로 자른 부분을 $$I$$라고 한다. 화소의 수는 $$n$$이다. 두 값의 차이가 분산이 같은 Gaussian 잡음뿐이라면, 가능도가 가장 큰 위치는 제곱 차이가 가장 작은 위치이다.

$$\mathrm{SSD}=\sum_i(I_i-T_i)^2$$

조명이나 노출이 바뀌면 $$I$$는 $$aT+b$$에 가깝다. $$a$$와 $$b$$를 모르므로 위치마다 가장 잘 맞는 값을 구한다. $$b$$로 미분하면 $$b=\bar I-a\bar T$$이고, 평균을 뺀 값을 $$I'$$, $$T'$$라고 하면 $$a$$만 남는다.

$$\min_a\sum_i(I'_i-aT'_i)^2\;\Rightarrow\;a=\frac{\sum I'_iT'_i}{\sum T_i'^2}$$

이 값을 다시 넣으면 남는 오차는 다음과 같다.

$$\begin{gathered}\sum_iI_i'^2\left(1-\rho^2\right)\\[4pt]\rho=\frac{\sum I'_iT'_i}{\sqrt{\sum I_i'^2\sum T_i'^2}}\end{gathered}$$

$$\rho$$가 ZNCC이고 통계의 상관계수와 같은 식이다. $$\rho^2$$은 자른 부분의 분산 가운데 템플릿으로 설명되는 비율이다. $$a\lt0$$이면 명암이 뒤집힌 경우이고 $$\rho$$도 음수가 된다.

분자와 분모를 따로 계산하면 빠르다. $$\sum I'T'$$은 $$\sum T'=0$$이므로 $$\sum IT'$$과 같고, 모든 위치의 값을 [합성곱 정리](/영상처리/2023/02/18/Convolution-Theorem/)로 한 번에 구한다. $$\sum I'^2$$은 $$\sum I^2-(\sum I)^2/n$$이므로 [integral image](/영상처리/2023/05/16/Integral-Image/) 두 장이면 된다. Lewis가 1995년에 정리한 방법이다.

```python
import cv2
import numpy as np


def zncc(img, tpl):
    """템플릿이 완전히 들어가는 모든 위치의 ZNCC"""
    h, w = tpl.shape
    t = tpl - tpl.mean()
    rows, cols = img.shape
    size = cv2.getOptimalDFTSize(rows), cv2.getOptimalDFTSize(cols)
    f = np.fft.rfft2(img, size) * np.conj(np.fft.rfft2(t, size))
    num = np.fft.irfft2(f, size)[:rows - h + 1, :cols - w + 1]

    def box(s):
        return s[h:, w:] - s[:-h, w:] - s[h:, :-w] + s[:-h, :-w]

    s1, s2 = cv2.integral2(img.astype(np.float64))
    var = box(s2) - box(s1) ** 2 / t.size
    ok = var > 1e-3 * t.size
    return np.where(ok, num / np.sqrt(np.where(ok, var, 1) * (t**2).sum()), 0)


def find(score):
    y, x = np.unravel_index(score.argmax(), score.shape)
    return int(y), int(x)


cat = cv2.imread("cat.webp", 0).astype(np.float32)[190:590, 330:730]
tpl = cat[150:246, 180:276]
rng = np.random.default_rng(1)
img = 0.5 * cat + 70 + rng.normal(0, 8, cat.shape)
img = np.clip(img, 0, 255).astype(np.float32)

ours = zncc(img, tpl)
theirs = cv2.matchTemplate(img, tpl, cv2.TM_CCOEFF_NORMED)
print("SSD ", find(-cv2.matchTemplate(img, tpl, cv2.TM_SQDIFF)))
print("ZNCC", find(ours), f"{ours.max():.3f}")
print(f"difference from OpenCV {np.abs(ours - theirs).max():.0e}")
```

```
SSD  (105, 150)
ZNCC (150, 180) 0.778
difference from OpenCV 2e-05
```

2016×1512 영상에서 64×64 템플릿을 직접 계산하면 곱셈이 125억 번이다. 위의 코드는 0.21초, OpenCV는 스레드 하나로 0.05초였다. 하늘처럼 평평한 곳은 분모가 0에 가까워 값이 정해지지 않으므로 코드에서는 0으로 두었다.

## 관계없는 조각의 ZNCC

임계값을 정하려면 틀린 위치에서 값이 얼마나 나오는지 알아야 한다. $$I'$$와 $$T'$$이 화소마다 독립인 잡음이면 $$\rho$$의 평균은 0이고 표준편차는 $$1/\sqrt n$$이다. 잡음의 세기와는 관계가 없다. 크기가 64×64인 난수로 계산하면 0.0156이고 식의 값과 같다.

사진은 이웃한 화소끼리 비슷하므로 다르다. $$T'$$를 $$d$$만큼 순환 이동하면서 구한 값의 제곱 평균은 상관 정리와 에너지 등식으로 계산된다. $$P_I$$와 $$P_T$$는 두 조각의 power spectrum이다.

$$\begin{aligned}\frac1n\sum_d\rho(d)^2&=\frac{\sum_kP_I[k]\,P_T[k]}{\sum_kP_I[k]\,\sum_kP_T[k]}\\[4pt]&=\frac1{n_\mathrm{eff}}\end{aligned}$$

$$P$$가 모두 같으면 $$n_\mathrm{eff}=n$$이고, 에너지가 낮은 주파수 몇 개에 모여 있으면 그 수만큼으로 줄어든다. 사진의 power spectrum은 대략 $$1/f^2$$이므로 뒤의 경우에 가깝다.

고양이 사진과 나무 사진에서 표준편차가 12보다 큰 48×48 조각을 60개씩 골라 3,600쌍의 ZNCC를 구했다.

| 전처리 | 표준편차 | 식 | $$n_\mathrm{eff}$$ | $$\vert\rho\vert>0.5$$ |
|---|---|---|---|---|
| 없음 | 0.354 | 0.245 | 17 | 18.7% |
| 기울기 크기 | 0.127 | 0.113 | 78 | 0.2% |
| LoG, σ=4 | 0.167 | 0.160 | 39 | 0.9% |
| LoG, σ=2 | 0.085 | 0.082 | 149 | 0.1% |
| Laplacian | 0.023 | 0.022 | 1993 | 0% |

{% include plot.html src="template/hist" w=736 h=270 mw=350 mh=300 alt="관계없는 두 조각의 ZNCC 분포. 화소를 그대로 쓰면 -0.8부터 0.8까지 넓게 퍼지고, LoG를 적용하면 0 근처에 모인다" text="고양이 사진과 나무 사진에서 자른 조각끼리 비교한 결과. 서로 닮은 곳이 없어도 화소의 ZNCC는 0.5를 자주 넘는다." %}

전처리가 없을 때 식보다 넓게 퍼지는 것은 조각 전체에 걸쳐 서서히 밝아지는 부분이 많기 때문으로 보인다. 방향이 비슷한 두 경사는 $$\rho$$가 1에 가깝고, 이런 조각은 순환 이동으로 가정한 것과 다르게 움직인다.

ZNCC가 0.6인 것만으로는 찾았다고 할 수 없다. 십만 곳을 비교하면 가장 큰 값은 $$\sqrt{2\ln10^5/n_\mathrm{eff}}$$ 정도인데, $$n_\mathrm{eff}=180$$이어도 0.36이고 16이면 1을 넘어서 임계값을 정할 수 없다. 템플릿을 고를 때는 화소 수보다 잔무늬가 많은지를 봐야 한다.

## 전처리와 잡음

Laplacian은 틀린 위치의 값을 크게 낮추지만 높은 주파수의 잡음도 키운다. [합성곱 정리](/영상처리/2023/02/18/Convolution-Theorem/)에서 구한 가중치는 섞인 성분의 power spectrum의 역수였다. 여기서는 틀린 위치의 사진이 $$1/f^2$$, 잡음이 일정한 값이므로 낮은 주파수를 줄이면서 높은 주파수도 줄이는 필터가 맞고, LoG가 그런 모양이다.

48×48 템플릿 120개를 주변 150픽셀 안에서 찾아 2픽셀 안으로 맞힌 비율을 구했다. 고르지 않은 조명은 20픽셀 규모로 변하고 표준편차가 25인 밝기를 더한 것이다. 단위는 %이다.

| 조건 | SSD | ZNCC | Laplacian | LoG, σ=2 |
|---|---|---|---|---|
| 밝기 0.6배, +30 | 38 | 100 | 94 | 100 |
| 잡음 10 | 98 | 82 | 71 | 92 |
| 잡음 30 | 82 | 55 | 44 | 77 |
| 고르지 않은 조명 | 47 | 67 | 89 | 100 |
| 40%를 가림 | 13 | 18 | 41 | 20 |

밝기가 전혀 바뀌지 않고 잡음만 있으면 SSD가 가장 낫다. ZNCC는 밝기와 대비라는 정보를 버린 것이므로 당연한 결과이다. 조명이 위치마다 다르면 $$a$$와 $$b$$가 조각 안에서도 변해서 ZNCC도 틀리는데, LoG는 느린 변화를 먼저 없애므로 영향을 받지 않는다. 다른 사진으로 40%를 가렸을 때는 모두 실패가 더 많았다. 가려질 수 있는 물체라면 템플릿을 여러 조각으로 나누어 따로 찾는 편이 낫다.

## 회전과 크기의 허용 범위

템플릿이 $$\theta$$만큼 회전하면 중심에서 $$R$$만큼 떨어진 화소가 $$\theta R$$만큼 움직인다. 거리 $$d$$만큼 떨어진 두 화소의 상관계수를 먼저 구한다. 방향에 관계없는 무늬라고 가정하면 $$\mathrm E(\mathbf d\cdot\nabla T)^2=d^2\,\mathrm E\Vert\nabla T\Vert^2/2$$이다.

$$\begin{gathered}2\,\mathrm{Var}(T)\,(1-r)=\frac{d^2}2\,\mathrm E\Vert\nabla T\Vert^2\\[4pt]\Rightarrow\;1-r=\frac{g^2d^2}4,\quad g^2=\frac{\mathrm E\Vert\nabla T\Vert^2}{\mathrm{Var}(T)}\end{gathered}$$

한 변이 $$N$$픽셀인 정사각형에서 $$R^2$$의 평균은 $$N^2/6$$이다. $$d=\theta R$$를 넣어 평균하면 회전에 따른 ZNCC가 나온다.

$$1-\rho\approx\frac{(N\theta g)^2}{24}$$

크기가 $$s$$배로 바뀌면 $$d=\vert s-1\vert R$$이므로 $$\theta$$ 자리에 $$\vert s-1\vert$$을 넣으면 된다.

```python
def z(p):
    p = p - p.mean()
    return p / np.sqrt((p**2).sum())


def effective_pixels(a, b):
    """한쪽을 순환 이동하며 구한 ZNCC의 분산의 역수"""
    p, q = (np.abs(np.fft.fft2(v - v.mean())) ** 2 for v in (a, b))
    return p.sum() * q.sum() / (p * q).sum()


def rotate(p, deg):
    c = (p.shape[1] - 1) / 2, (p.shape[0] - 1) / 2
    m = cv2.getRotationMatrix2D(c, deg, 1)
    return cv2.warpAffine(p, m, p.shape[::-1], flags=cv2.INTER_CUBIC)


full = cv2.imread("cat.webp", 0).astype(np.float32)
log = cv2.Laplacian(cv2.GaussianBlur(full, (0, 0), 2), cv2.CV_32F, ksize=1)
corners = [c for c in rng.integers(0, 960 - 96, (400, 2))
           if full[c[0]:c[0] + 96, c[1]:c[1] + 96].std() > 15][:101]
cut, n = np.s_[24:72, 24:72], 48
for name, src in (("pixel", full), ("LoG", log)):
    p = [src[y:y + 96, x:x + 96] for y, x in corners]
    m = [effective_pixels(a[cut], b[cut]) for a, b in zip(p, p[1:])]
    print(f"{name}: effective pixels {np.median(m):.0f}")
    for deg in (2, 4):
        r = [(z(a[cut]) * z(rotate(a, deg)[cut])).sum() for a in p]
        g2 = [sum((d**2).mean() for d in np.gradient(a[cut])) / a[cut].var()
              for a in p]
        e = 1 - (n * np.deg2rad(deg)) ** 2 * np.median(g2) / 24
        print(f"  {deg} degrees: {np.median(r):.3f} (formula {e:.3f})")
```

```
pixel: effective pixels 16
  2 degrees: 0.994 (formula 0.995)
  4 degrees: 0.978 (formula 0.980)
LoG: effective pixels 180
  2 degrees: 0.959 (formula 0.963)
  4 degrees: 0.842 (formula 0.854)
```

식과 측정값이 0.012 안에서 같다. $$g$$는 화소에서 0.21, LoG에서 0.56이다. 회전한 템플릿을 간격 $$\Delta$$로 준비하면 각도가 가장 많이 어긋나는 경우가 $$\Delta/2$$이므로, 손실을 0.05로 제한하는 간격은 $$\Delta=2\sqrt{24\cdot0.05}/(Ng)$$이다. $$N=48$$이면 화소는 12.6°(29개), LoG는 4.7°(77개)이다.

$$g$$가 크면 높은 주파수가 많고 $$n_\mathrm{eff}$$도 크다. 틀린 위치를 잘 거르는 템플릿은 회전과 크기 변화에 약할 수밖에 없다. 그래서 [피라미드](/영상처리/2023/07/12/Image-Pyramid/)의 작은 영상에서 넓은 간격으로 후보를 고르고, 큰 영상에서는 후보 주변만 좁은 간격으로 찾는다.

## 부분 픽셀 위치

가장 큰 값과 양쪽 이웃 $$\rho_{-1},\rho_0,\rho_1$$에 포물선을 맞추면 픽셀보다 작은 단위의 위치가 나온다.

$$\hat\delta=\frac{\rho_1-\rho_{-1}}{2(2\rho_0-\rho_1-\rho_{-1})}$$

봉우리가 정확한 포물선이 아니면 이 값은 치우친다. 봉우리를 $$1-\alpha\tau^2+\beta\tau^4$$로 두고 실제 위치가 $$\delta$$일 때의 세 값을 넣은 뒤, $$\beta/\alpha$$의 1차까지 남긴다.

$$\hat\delta-\delta\approx-\frac{\beta}{\alpha}\,\delta\,(1-4\delta^2)$$

$$\delta$$가 0이나 $$\pm0.5$$이면 0이고 $$\pm0.29$$에서 가장 크다. 폭이 $$w$$인 Gaussian 모양의 봉우리는 $$\beta/\alpha=1/(4w^2)$$이어서 최대 $$0.048/w^2$$픽셀이 틀린다.

{% include plot.html src="template/rot" w=736 h=270 mw=350 mh=480 alt="회전 각도에 따라 위치를 맞힌 비율과 포물선 보간의 오차. 화소와 LoG는 15도에서 절반 이하로 떨어지고 ResNet-50은 20도까지 높다. 포물선 보간의 오차는 봉우리가 좁을수록 크고 0과 0.5픽셀에서 0이다" text="회전에 대한 결과는 마지막 절의 실험이다. w는 봉우리의 폭이다." %}

나무 사진을 1/8로 줄이기 전에 자르는 위치를 바꿔 이동 거리를 정확히 아는 두 장을 만들고, 32×32 템플릿 150개로 측정했다. 실제 이동이 0.25픽셀일 때 치우침이 화소에서 0.056, LoG($$\sigma=1$$)에서 0.026, LoG($$\sigma=2$$)에서 0.008픽셀이다. 봉우리가 넓을수록 작아진다. 치우침은 실제 위치에 따라 부호가 바뀌므로 Shimizu와 Okutomi는 반 픽셀 옮긴 영상에서 한 번 더 구해 평균하는 방법을 제안했다.

기준 영상과 빼서 결함을 찾는 검사에서는 이 오차가 바로 가짜 결함이 된다. 대비가 $$C$$이고 폭이 $$s$$인 에지가 $$\delta$$만큼 어긋나면 차이가 최대 $$C\delta/(\sqrt{2\pi}s)$$이다. $$C=100$$, $$s=1$$이면 0.1픽셀에서 4단계, 0.25픽셀에서 10단계이다. 위의 나무 사진은 1/8픽셀만 어긋나도 차이가 최대 17단계였다.

## 화소 대신 CNN의 특징

ZNCC의 식에서 화소 대신 CNN의 특징을 써도 계산은 같다. 채널마다 평균을 빼고 분자와 분모를 채널 전체에서 더하면 된다. 고양이와 나무 사진에서 64×64 템플릿 50개를 고르고, 회전한 256×256 영상 안에서 8픽셀 안으로 맞힌 비율을 ImageNet으로 학습된 ResNet-50과 비교했다.

| 회전 | 화소 | LoG, σ=2 | layer1 | layer2 |
|---|---|---|---|---|
| 5° | 80 | 72 | 100 | 100 |
| 15° | 52 | 38 | 84 | 98 |
| 20° | 28 | 22 | 60 | 88 |
| 30° | 12 | 2 | 20 | 38 |
| 45° | 2 | 2 | 8 | 10 |

layer2의 특징은 20°까지 거의 맞지만 45°에서는 화소와 다를 것이 없다. 분류를 위해 학습하면서 작은 변형에는 둔해졌어도 큰 회전은 학습하지 않았기 때문으로 보인다.

처음에는 찾을 부분을 항상 영상 가운데에 두고 실험했는데 layer2가 30°에서 62%였다. 위치를 최대 44픽셀까지 무작위로 옮기니 38%로 낮아졌다. [합성곱과 Padding](/영상처리/2023/04/11/Convolution-and-Padding/)에서 본 것처럼 0으로 채우는 padding이 특징에 위치 정보를 남기고, 템플릿과 정답의 위치가 같으면 그 정보까지 일치하기 때문이다. 템플릿과 비슷한 영역을 찾아 물체를 추적하는 SiamFC는 특징의 상관을 구하는 층을 쓰면서, 이동에 대한 성질이 깨진다는 이유로 backbone에서 padding을 모두 뺐다.

템플릿 한 장으로 위치를 찾아야 하고 회전과 크기가 거의 고정되어 있다면 LoG를 적용한 ZNCC가 간단하고 정확하다. 자세가 바뀌거나 물체마다 모양이 다르면 특징을 쓰는 편이 낫고, 이때도 정밀한 위치는 화소로 다시 맞춰야 한다. layer2의 한 칸은 8픽셀이다.

## 정리

- ZNCC는 밝기의 배율과 이동을 최소제곱으로 맞춘 뒤의 일치도이고, FFT와 integral image로 계산한다.
- 관계없는 위치에서 나오는 값의 크기는 $$1/\sqrt{n_\mathrm{eff}}$$이고, 사진에서는 $$n_\mathrm{eff}$$가 화소 수의 1% 정도이다.
- LoG는 틀린 위치의 값을 낮추고 고르지 않은 조명에 강하다. 대신 회전과 크기의 간격을 더 좁게 해야 한다.
- 포물선 보간은 $$\delta(1-4\delta^2)$$에 비례하는 치우침이 있고 봉우리가 넓으면 줄어든다.
- CNN의 특징은 15° 정도의 회전을 견디지만 padding 때문에 실험 조건에 따라 성능이 과장될 수 있다.

## 참고 문헌

- J. P. Lewis, [Fast normalized cross-correlation](https://scribblethink.org/Work/nvisionInterface/), Vision Interface, 1995
- M. Shimizu, M. Okutomi, [Sub-pixel estimation error cancellation on area-based matching](https://doi.org/10.1007/s11263-005-6878-5), International Journal of Computer Vision 63(3), 207-224, 2005
- L. Bertinetto, J. Valmadre, J. F. Henriques, A. Vedaldi, P. H. S. Torr, [Fully-convolutional Siamese networks for object tracking](https://arxiv.org/abs/1606.09549), ECCV Workshops, 2016
- OpenCV, [Template Matching](https://docs.opencv.org/4.x/de/da9/tutorial_template_matching.html)
