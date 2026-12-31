---
layout: post
title: "[영상처리] White Balance"
date: 2024-05-14 22:05:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Color and Tone
  - White Balance
  - Color Constancy
  - Illuminant Estimation
excerpt: "조명의 색을 추정해서 없애는 white balance를 정리했다. 채널마다 상수를 곱하면 되는 조건을 적분식에서 유도하고, 측정된 스펙트럼으로 남는 오차를 계산했다. Gray-world와 gray-edge를 식 하나로 묶고, 이득을 곱하는 위치가 틀리면 생기는 오차도 구했다."
math: true
---

## 소개

흰 종이는 백열등 아래에서도 희게 보이지만 카메라에는 주황색으로 기록된다. White balance는 조명의 색을 추정한 다음 채널마다 이득을 곱해 흰 물체를 다시 희게 만드는 과정이다.

{% include plot.html src="white-balance/hook" w=736 h=215 mw=350 mh=400 alt="나무 사진과 고양이 사진에 gray-world를 적용한 결과. 푸르스름하던 눈과 하늘이 회색이 되고, 누르스름하던 고양이의 털이 회색에 가까워진다" text="평균이 회색이 되도록 보정한 결과이다. 나무 사진에서는 하늘의 파란색까지 줄었다." %}

어려운 부분은 조명의 색을 알아내는 일이다. 사진의 파란색이 조명 때문인지 하늘 때문인지는 값만으로 알 수 없다. 가장 단순한 방법은 영상의 평균이 회색이라고 가정하는 gray-world이다. 고양이 사진에서는 전체를 덮은 누런색이 줄었지만, 하늘과 눈이 대부분인 나무 사진에서는 하늘의 색도 함께 줄었다.

1. 채널마다 상수를 곱하는 보정은 센서가 좁은 파장만 받을 때 정확하다. 실제 카메라의 감도로 계산하면 백열등에서 평균 20.6도였던 색의 오차가 2.3도로 줄고, 나머지는 이득으로 없앨 수 없다.
2. 이득은 빛의 양에 비례하는 값에 곱해야 한다. 저장된 sRGB 값에 곱하면 더해야 할 항이 빠진다.
3. 추정이 얼마나 틀렸는지를 재는 각도는 조명에 따라 달라진다. 보정한 결과가 완전히 같은데도 6.4도와 13.7도가 나왔다.

## 센서의 값과 조명

센서의 한 채널이 받는 값은 조명의 스펙트럼 $$e$$, 물체의 반사율 $$r$$, 채널의 감도 $$s_c$$를 곱해서 파장에 대해 더한 것이다.

$$\rho_c=\int e(\lambda)\,r(\lambda)\,s_c(\lambda)\,d\lambda$$

흰 물체는 모든 파장에서 $$r=1$$이므로 $$\int e\,s_c\,d\lambda$$가 된다. White balance는 이 값으로 나누는 것이다.

$$\frac{\rho_c}{\rho_c^{\mathrm{white}}}=\frac{\int e\,s_c\,r\,d\lambda}{\int e\,s_c\,d\lambda}$$

오른쪽은 반사율 $$r$$을 $$e\,s_c$$로 가중 평균한 값이다. 감도가 한 파장 $$\lambda_c$$에만 있으면 $$r(\lambda_c)$$가 되어 조명이 없어진다. 감도에 폭이 있으면 조명이 바뀔 때 가중치의 모양도 바뀌므로 같은 물체에서도 값이 조금 달라진다.

얼마나 달라지는지는 측정된 스펙트럼으로 계산할 수 있다. ColorChecker 24색의 반사율과 백열등(A), 주광(D65)의 스펙트럼을 쓰고, 채널의 감도는 610, 540, 455 nm에 놓인 Gaussian으로 두었다. 두 조명에서 각각 흰색으로 나눈 값이 이루는 각도를 구했다.

{% include plot.html src="white-balance/width" w=736 h=280 mw=350 mh=290 alt="센서가 받는 파장의 폭에 따라 이득으로 보정한 뒤 남은 각도. 폭이 10 nm이면 거의 0이고, 60 nm에서 평균 1.4도와 최대 3.9도, 120 nm에서 평균 3.6도와 최대 9.4도이다" text="백열등에서 찍고 주광으로 보정했을 때의 오차이다. 폭은 감도가 절반이 되는 두 파장의 간격이다." %}

실제 카메라인 Nikon D5100의 측정된 감도로 계산하면 보정하기 전에는 두 조명의 색이 평균 20.6도 달랐고 보정한 뒤에는 2.3도, 가장 큰 색은 5.2도가 남았다. 조명을 정확히 알아도 이만큼은 틀린다.

## 색온도

백열등이나 햇빛은 흑체가 내는 빛에 가까워서 온도 하나로 나타낸다. Planck의 식에서 $$h$$, $$c_0$$, $$k$$는 Planck 상수, 빛의 속도, Boltzmann 상수이다.

$$e(\lambda,T)\propto\frac{\lambda^{-5}}{\exp\bigl(\frac{hc_0}{\lambda kT}\bigr)-1}$$

{% include plot.html src="white-balance/gains" w=736 h=280 mw=350 mh=290 alt="색온도에 따른 흰 물체의 선형 RGB를 초록이 1이 되도록 나눈 값. 2000 K에서 빨강은 3.9, 파랑은 거의 0이다. 6500 K 근처에서 둘 다 1이고 12000 K에서 빨강은 0.8, 파랑은 1.6이다" text="sRGB의 원색으로 나타낸 값이다. 이득은 이 값의 역수이다." %}

3000 K에서 흰 물체는 (2.10, 1, 0.32)로 기록되므로 파랑에 3.1배를 곱해야 한다. 파랑의 잡음도 3.1배가 된다. 어두운 백열등 사진에서 파란 채널이 유난히 거친 이유이다.

그래프는 낮은 온도에서 훨씬 가파르다. 분모의 1은 이 범위에서 무시할 수 있고, 두 채널의 비에 로그를 취하면 온도의 역수에 대한 직선이 된다.

$$\ln\frac{\rho_B}{\rho_R}\approx a-\frac{hc_0}{k}\Bigl(\frac1{\lambda_B}-\frac1{\lambda_R}\Bigr)\frac1T$$

$$a$$는 온도와 관계없는 상수이다. 2500 K에서 10000 K까지 계산해 보면 이 직선에서 벗어난 정도가 0.02를 넘지 않았다. 그래서 사진에서는 색온도의 차이를 $$T$$가 아니라 $$10^6/T$$(mired)로 나타낸다. 3000 K와 3500 K의 차이가 48 mired이고 6500 K와 9500 K의 차이가 49 mired이다.

## 조명의 색을 추정하는 식

영상만 보고 $$\rho_c^{\mathrm{white}}$$를 추정하는 고전적인 방법들은 가정 하나씩을 둔다.

- Gray-world: 장면의 반사율을 평균하면 회색이다.
- White-patch: 채널마다 가장 큰 값은 흰 물체에서 나온다.
- Gray-edge: 옆 화소와의 차이를 평균하면 회색이다.

Van de Weijer 등은 이 가정들을 식 하나로 묶었다. $$f_c$$는 채널 $$c$$의 영상을 조금 흐리게 한 것, $$n$$은 미분 차수, $$N$$은 화소 수이다.

$$\hat e_c=\Bigl(\frac1N\sum_i\vert\partial^nf_c(i)\vert^p\Bigr)^{1/p}$$

$$n=0,p=1$$이 gray-world이고 $$n=1$$이 gray-edge이다. $$p$$가 커지면 큰 값의 비중이 커져서 white-patch가 된다. 가장 큰 값을 $$m$$, 그 값을 가진 화소의 수를 $$K$$라고 하면 다음 부등식이 성립한다.

$$m\Bigl(\frac KN\Bigr)^{1/p}\le\Bigl(\frac1N\sum_i\vert f_c(i)\vert^p\Bigr)^{1/p}\le m$$

$$p\to\infty$$이면 왼쪽도 $$m$$이 된다. Finlayson과 Trezzi는 그 사이의 $$p=6$$이 여러 데이터에서 좋다고 보고했다. 이 방법이 shades of gray이다.

채널에 상수를 곱하면 $$\hat e_c$$에도 같은 상수가 곱해진다. 미분과 거듭제곱 평균이 모두 상수를 밖으로 내보내기 때문이다.

$$\hat e(g\odot f)=g\odot\hat e(f)$$

따라서 추정이 틀리는 정도는 조명이 아니라 장면이 정한다. 고양이 사진에 어떤 조명을 곱해도 추정한 색을 조명의 색으로 나눈 값은 (1.31, 1, 0.71)로 같다.

장면마다 색표를 함께 찍어 조명을 잰 Gehler–Shi 데이터의 결과를 Barron의 논문에서 가져오면 다음과 같다. 단위는 도이다.

| 방법 | 평균 | 중앙값 | 나쁜 25% |
|:--|--:|--:|--:|
| White-patch | 7.6 | 5.7 | 16.1 |
| Gray-world | 6.4 | 6.3 | 10.6 |
| Gray-edge ($$n=1$$) | 5.3 | 4.5 | 10.0 |
| Gray-edge ($$n=2$$) | 5.1 | 4.4 | 9.3 |
| Shades of gray | 4.9 | 4.0 | 10.2 |

평균은 5도쯤이지만 나쁜 25%에서는 10도 안팎이다. 한 가지 색이 넓게 차지하는 장면에서 가정이 깨지기 때문이다.

완성된 사진으로 이런 비교를 하면 white-patch가 지나치게 좋게 나온다. Kodak 24장과 COCO 24장이 이미 보정되었다고 보고 회색에서 벗어난 각도를 재면 중앙값이 gray-world 8.4도, gray-edge 8.2도인데 white-patch는 0.6도였다. 밝은 부분이 이미 흰색으로 잘려 저장되어 있어서, 가장 큰 값만 읽으면 답이 나온다. 조명을 추정하는 방법은 센서의 값이 있고 색표가 함께 찍힌 데이터로 평가해야 한다.

## 각도로 재는 오차

조명의 밝기는 알 필요가 없으므로 오차는 방향만 비교한다.

$$\theta=\arccos\frac{\hat e^\top e}{\Vert\hat e\Vert\,\Vert e\Vert}$$

회색 조명에서 한 채널의 추정이 4% 틀리면 1.1도이다. 이 값에는 문제가 하나 있다. 고양이 사진에 조명을 곱하고 gray-world를 적용하면 보정한 결과가 조명과 관계없이 같아야 한다. 그런데 각도는 다르다.

| 곱한 조명 | $$\theta$$ | 재현 오차 |
|:--|--:|--:|
| 회색 | 13.7 | 14.1 |
| 3000 K | 6.4 | 14.1 |
| 10000 K | 14.6 | 14.1 |

3000 K에서는 $$e$$의 빨강이 커서, 나머지 채널의 비율이 많이 틀려도 각도는 작다. Finlayson과 Zakizadeh는 흰 물체를 보정한 결과인 $$e/\hat e$$가 회색에서 벗어난 각도를 쓰자고 제안했다.

$$\theta_{\mathrm{rep}}=\arccos\frac{\sum_ce_c/\hat e_c}{\sqrt3\,\Vert e/\hat e\Vert}$$

$$\hat e$$에 조명이 그대로 곱해지므로 $$e/\hat e$$에서는 조명이 없어진다. 표의 마지막 열이 이 값이고, 세 조명에서 모두 14.1도이다.

## 이득을 곱하는 위치

센서의 값은 빛의 양에 비례하지만 저장된 sRGB는 [감마](/영상처리/2024/04/03/Gamma-and-Color-Space/)를 거친 값이다. 저장된 값 $$v$$에서 빛의 양 $$l$$로 바꾸고 $$g$$를 곱한 다음 다시 저장하는 과정을 식으로 쓰면 다음과 같다. 어두운 직선 구간은 제외한다.

$$\begin{aligned}v'&=1.055\,(g\,l)^{1/2.4}-0.055\\[4pt]&=g^{1/2.4}(v+0.055)-0.055\\[4pt]&=g^{1/2.4}\,v+0.055\,(g^{1/2.4}-1)\end{aligned}$$

저장된 값에 $$g^{1/2.4}$$를 곱하기만 하면 뒤의 항이 빠진다. $$g=2$$일 때 255단계에서 4.7만큼 틀리고 어두운 색일수록 비율로는 큰 오차이다. 이득이 1에 가까우면 문제가 되지 않는다. $$g=1.25$$에서는 1.4였다.

어느 색 공간에서 나누는지도 결과를 바꾼다. 백열등에서 본 24색의 XYZ를 주광의 색으로 바꾸고, 주광에서 직접 계산한 색과의 거리를 CIELAB에서 쟀다. 먼저 행렬 $$M$$으로 세 채널로 바꾸고, 채널마다 흰색의 비를 곱한 다음 되돌린다. $$w_1$$과 $$w_2$$는 두 조명에서 흰색의 XYZ이다.

$$X'=M^{-1}\,\mathrm{diag}\Bigl(\frac{Mw_2}{Mw_1}\Bigr)M\,X$$

| $$M$$ | 평균 거리 | 가장 큰 색 |
|:--|--:|--:|
| XYZ 그대로 | 7.8 | 21.1 |
| 원추세포 | 6.8 | 14.5 |
| CAT02 | 4.5 | 11.3 |
| Bradford | 3.7 | 11.4 |
| 3×3 전체 (최소제곱) | 2.9 | 10.4 |

보정하지 않으면 40.6이다. Bradford 행렬은 세 채널의 감도를 원추세포보다 좁게 만든 것이라 앞의 그래프와 같은 이유로 오차가 작다. ICC 프로파일에서 D65와 D50을 오갈 때도 이 행렬을 쓴다. 선형 sRGB의 채널에서 나누면 31.5로 나빠졌다. 백열등은 sRGB에서 파랑이 흰색의 0.23밖에 안 되고, 24색 중 네 개는 음수인 채널이 생긴다. 4000 K에서는 4.7, 5000 K에서는 1.9로 줄어든다. 완성된 사진을 고칠 때 조명이 주광과 많이 다르면 채널별 이득으로는 부족하다.

카메라는 센서의 값에서 이득을 곱한 다음 3×3 행렬로 XYZ에 맞춘다. D65에서 구한 행렬을 백열등에도 쓰면 거리가 6.7이고 백열등에서 따로 구하면 4.3이다. DNG 파일에 두 조명의 행렬이 들어 있고, 색온도의 역수로 그 사이를 보간하는 이유이다.

## 포화된 화소

센서가 포화되면 세 채널이 모두 최댓값 1이 되고, 이득을 곱하면 $$(g_R,g_G,g_B)$$가 된다. 다시 1에서 잘라 흰색이 되려면 세 이득이 모두 1 이상이어야 한다. 초록의 이득을 1로 두면 이 조건이 깨질 수 있다. 앞의 계산에서 Nikon D5100은 백열등에서 (0.94, 1, 2.21)이고, 다른 센서인 Sigma SD Merrill은 주광에서 (1.83, 1, 0.89)이다.

{% include plot.html src="white-balance/clip" w=736 h=290 mw=350 mh=400 alt="노출이 과한 나무 사진. 초록의 이득을 1로 두면 포화된 눈이 노란색을 띠고, 가장 작은 이득을 1로 맞추면 눈이 흰색이 된다" text="노출을 1.9배로 올려 눈밭이 포화된 경우이다. Sigma SD Merrill의 이득을 썼다." %}

가장 작은 이득이 1이 되도록 전체를 나누면 포화된 곳은 항상 흰색이다. 대신 이득이 큰 채널은 센서가 포화되기 전에 잘린다.

## 코드

다음 코드는 고양이 사진에 3000 K의 조명을 곱하고 세 방법으로 추정한다.

```python
import cv2
import numpy as np

def decode(v):
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)

def encode(l):
    l = np.clip(l, 0, 1)
    return np.where(l <= 0.0031308, 12.92 * l, 1.055 * l ** (1 / 2.4) - 0.055)

def illuminant(lin, order=0, p=1, sigma=2):
    f = lin
    if order:
        f = cv2.GaussianBlur(lin, (0, 0), sigma)
        f = np.hypot(np.gradient(f, axis=0), np.gradient(f, axis=1))
    m = f.max()
    e = m * np.mean((f / m) ** p, axis=(0, 1)) ** (1 / p)
    return e / np.linalg.norm(e)

def balance(lin, e):
    g = 1 / e
    return lin * g / g.min()

def angle(a, b):
    c = a @ b / np.linalg.norm(a) / np.linalg.norm(b)
    return np.degrees(np.arccos(min(c, 1)))

img = cv2.imread('cat.webp')[:, :, ::-1] / 255
lin = decode(img)
light = np.array([2.095, 1.0, 0.322])
light /= light.max()
seen = lin * light
for name, k in (('gray-world', dict()), ('p=6', dict(p=6)),
                ('gray-edge', dict(order=1))):
    a, b = illuminant(lin, **k), illuminant(seen, **k)
    fixed = encode(balance(seen, b))
    print(f'{name:10s} 조명과의 각도 {angle(b, light):4.1f}  '
          f'원본의 치우침 {angle(a, np.ones(3)):4.1f}  '
          f'추정/조명 {np.round(b / light / (b / light)[1], 2)}')
    cv2.imwrite(f'{name}.png', np.uint8(np.round(fixed * 255))[:, :, ::-1])
```

```
gray-world 조명과의 각도  6.4  원본의 치우침 13.7  추정/조명 [1.31 1.   0.71]
p=6        조명과의 각도  5.7  원본의 치우침 12.0  추정/조명 [1.27 1.   0.74]
gray-edge  조명과의 각도  5.5  원본의 치우침 11.4  추정/조명 [1.26 1.   0.76]
```

추정을 조명으로 나눈 값은 조명을 곱하기 전의 치우침과 같고, 각도만 다르다. OpenCV는 contrib 모듈인 `cv2.xphoto`에 gray-world와 학습 기반 방법을 제공한다.

## 인식 모델과 white balance

조명의 색이 인식에 주는 영향을 확인하려고 ImageNet 예시 사진 200장에 조명을 곱해 ResNet-50으로 분류했다. RandAugment로 색을 바꿔 가며 학습한 모델이다. 학습에 쓰인 사진일 수 있으므로 정확도 자체보다 변화를 본다.

| 색온도 | 그대로 (%) | Gray-world (%) |
|:--|--:|--:|
| 2000 K | 91.5 | 95.5 |
| 3000 K | 94.5 | 94.0 |
| 6500 K | 95.5 | 94.5 |
| 15000 K | 95.0 | 94.0 |

2500 K에서 15000 K까지는 거의 변하지 않았다. 200장에서 1%는 두 장이므로 차이가 있다고 말하기 어렵다. 파랑이 거의 없어지는 2000 K에서만 정확도가 떨어졌고 이때는 보정이 도움이 되었다. 물체의 종류를 맞히는 문제라면 학습할 때 색을 바꿔 주는 것으로 충분해 보인다.

색 자체가 답인 문제는 다르다. 도장이나 인쇄의 색을 비교하는 검사에서는 영상만으로 조명을 추정하지 말고, 회색 카드를 함께 찍어 이득을 구해야 한다. 조명이 고정된 장비에서도 LED의 색은 시간이 지나면 변하므로 이득을 다시 재는 주기를 정해 두는 편이 안전하다.

## 정리

- 채널별 이득은 센서가 좁은 파장을 받을 때 맞는 근사이고, 실제 카메라에서는 2도 정도의 오차가 남는다.
- Gray-world, white-patch, gray-edge는 미분 차수와 지수만 다른 같은 식이다. 추정이 틀리는 정도는 장면이 정한다.
- 이득은 센서의 값이나 선형으로 되돌린 값에 곱하고, 가장 작은 이득을 1로 맞춘다.
- 추정 방법을 비교할 때는 조명과 관계없는 재현 오차를 함께 본다.

## 참고 문헌

- G. Buchsbaum, A Spatial Processor Model for Object Colour Perception, Journal of the Franklin Institute 310(1), 1-26, 1980
- G. D. Finlayson, E. Trezzi, Shades of Gray and Colour Constancy, IS&T Color and Imaging Conference, 37-41, 2004
- J. van de Weijer, T. Gevers, A. Gijsenij, Edge-Based Color Constancy, IEEE Transactions on Image Processing 16(9), 2207-2214, 2007
- G. D. Finlayson, R. Zakizadeh, Reproduction Angular Error: An Improved Performance Metric for Illuminant Estimation, BMVC, 2014
- J. T. Barron, Convolutional Color Constancy, ICCV, 2015
- M. M. Darrodi, G. Finlayson, T. Goodman, M. Mackiewicz, Reference Data Set for Camera Spectral Sensitivity Estimation, Journal of the Optical Society of America A 32(3), 381, 2015
