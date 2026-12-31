---
layout: post
title: "[영상처리] 지문 영상의 방향장과 특징점"
date: 2025-01-23 22:32:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Features
  - Fingerprint
  - Orientation Field
  - Gabor Filter
  - Biometrics
excerpt: "지문에서 융선의 방향을 구하고 특징점을 찾는 과정을 식으로 정리했다. 방향 오차에서 미분 필터의 폭을, 융선의 굽은 정도에서 Gabor 필터의 길이를 정하는 식을 유도했다. 특징점은 위상이 한 바퀴 도는 점이고, 융선이 벌어지는 정도에서 그 수를 계산할 수 있다."
math: true
---

## 소개

지문은 거의 일정한 간격의 융선이 천천히 휘어지는 무늬이다. 지문을 비교할 때는 융선이 끝나거나 갈라지는 점을 특징점(minutiae)으로 쓴다. 땀이나 상처로 융선이 끊긴 영상을 바로 이진화하면 없는 특징점이 많이 생긴다. 그래서 먼저 융선의 방향을 구하고, 방향을 따라 길게 평균하는 필터로 무늬를 복원한 다음 특징점을 찾는다. 이 과정에서 쓰는 필터의 크기를 식으로 정해 보았다.

{% include plot.html src="fingerprint/hook" w=736 h=250 mw=350 mh=460 alt="합성한 지문, 표준편차가 융선 진폭의 두 배인 잡음을 더한 지문, 잡음 영상에서 구한 방향장과 중심점과 삼각점, 필터를 적용해 찾은 특징점" text="방향장의 동그라미는 중심점이고 세모는 삼각점이다. 두 점과 특징점은 모두 잡음을 더한 영상에서 찾았다." %}

확인한 내용은 다음과 같다.

1. 잡음이 강할 때 방향 오차를 가장 작게 하는 미분 필터의 표준편차는 융선 주기의 0.195배이다. 주기가 9화소이면 1.75화소이다.
2. 반지름 $$R$$로 휘어진 융선에서 Gabor 필터의 가장 좋은 길이는 $$\sqrt{RP/2\pi}$$이다. $$P$$는 융선의 주기이다.
3. 특징점은 위상이 한 바퀴 도는 점이다. 끝점과 분기점은 밝기를 뒤집으면 서로 바뀐다.
4. 융선이 벌어지는 곳에서는 새 융선이 반드시 생긴다. 부채꼴 무늬에서 식은 104.7개, 센 값은 101개였다.
5. 잡음이 융선 진폭의 두 배일 때 이진화와 thinning만 쓰면 F1이 0.23이고, 방향을 따라 거른 다음 위상으로 찾으면 0.97이었다.

지문도 사람을 식별하는 정보라서 모든 실험에 합성한 지문을 썼다. 정한 방향장을 따라 Gabor 필터를 무작위 잡음에 반복해서 적용하면 지문과 비슷한 무늬가 생긴다.

## 방향장

기울기는 융선에 수직이다. 하지만 융선의 양쪽에서 기울기의 부호가 반대라서 기울기를 그대로 평균하면 0이 된다. 각도를 두 배로 하면 $$\phi$$와 $$\phi+180$$도가 같은 값이 되므로 평균할 수 있다. 기울기 $$(g_x,g_y)$$를 복소수로 보고 제곱하면 각도가 두 배가 된다.

$$(g_x+ig_y)^2=(g_x^2-g_y^2)+2ig_xg_y$$

이 값을 창 안에서 Gauss 가중으로 평균하고, 각도를 절반으로 나눈 다음 90도를 더하면 융선의 방향 $$\theta$$이다.

$$\theta=\frac12\operatorname{atan2}\!\left(\overline{2g_xg_y},\;\overline{g_x^2-g_y^2}\right)+\frac\pi2$$

## 미분 필터의 폭

융선이 진폭 $$A$$, 주기 $$P$$인 파동이고 화소마다 표준편차 $$\sigma$$인 잡음이 있다고 한다. 미분 필터의 표준편차는 $$s$$, 평균하는 창의 표준편차는 $$w$$이다. 융선에 수직인 기울기를 $$g_n$$, 융선 방향의 기울기를 $$g_t$$라고 쓰면 방향의 오차는 근사적으로 다음과 같다.

$$\Delta\theta\approx\frac{\overline{g_ng_t}}{\overline{g_n^2}-\overline{g_t^2}}$$

분모는 신호의 기울기 에너지 $$E$$이다. 잡음의 기울기 에너지는 방향에 관계없이 같아서 빼면 없어진다.

$$E=\frac12\left(\frac{2\pi A}{P}\right)^2e^{-4\pi^2s^2/P^2}$$

분자에는 신호와 잡음의 곱, 잡음과 잡음의 곱이 있다. 첫째 항은 융선 방향으로 신호가 변하지 않기 때문에 창의 가장자리에서만 남고 $$w^4$$에 반비례해서 빨리 작아진다. 잡음이 강하면 둘째 항이 대부분이다. 잡음 기울기의 자기상관을 적분하면 분산이 나온다.

$$\operatorname{Var}(\Delta\theta)\approx\frac{\sigma^2P^2}{16\pi^3A^2w^4}+\frac{\sigma^4}{256\pi^2s^6w^2E^2}$$

둘째 항에서 $$s$$가 들어 있는 부분은 $$s^{-6}e^{8\pi^2s^2/P^2}$$이다. 로그를 미분해서 0으로 놓으면 가장 좋은 폭이 나온다.

$$\begin{gathered}-\frac6s+\frac{16\pi^2s}{P^2}=0\\[4pt]s=\frac{\sqrt6}{4\pi}P=0.195P\end{gathered}$$

진폭이나 잡음의 크기와 관계없이 주기만으로 정해진다. 주기가 9화소이고 잡음이 진폭의 두 배일 때 확인하면, 표준편차가 1이면 오차가 4.2도이고 1.75이면 2.2도로 줄었다. 3×3 Sobel 필터를 쓰면 같은 창에서 12.6도였다.

{% include plot.html src="fingerprint/rule" w=736 h=280 mw=350 mh=520 alt="미분 필터의 표준편차에 따른 방향 오차와 Gabor 필터의 길이에 따른 상대 SNR. 방향 오차는 1.75화소에서 가장 작고, 가장 좋은 필터 길이는 융선의 반지름이 클수록 길다" text="융선의 주기는 9화소이다. 첫 그래프의 창은 표준편차 8화소이다. 둘째 그래프의 선은 식이고 점은 휜 무늬에 필터를 적용해 잰 값이다." %}

## 중심점과 삼각점

방향이 정해지지 않는 점이 두 종류 있다. 융선이 휘어 돌아 나가는 중심점과, 세 방향의 융선이 만나는 삼각점이다. 점을 도는 원을 따라 방향의 변화를 더하면 구분할 수 있다.

$$\text{지수}=\frac1{2\pi}\oint d\theta$$

방향은 180도를 돌면 제자리이므로 이 값은 항상 1/2의 배수이다. 중심점은 1/2, 삼각점은 -1/2이고 보통 위치는 0이다. 거꾸로 두 점의 위치 $$z_c$$, $$z_d$$를 정하면 지문의 방향장을 만들 수 있다. Sherlock과 Monro의 모형이고, 이 글의 합성 지문도 이 식으로 만들었다.

$$\theta(z)=\frac12\left[\arg(z-z_c)-\arg(z-z_d)\right]$$

지수는 중간값이 없어서 잡음이 조금 있어도 바뀌지 않는다. 합성 지문 8개에 진폭의 세 배인 잡음을 더해도 두 점을 빠짐없이 하나씩 찾았고, 위치 오차는 8화소 이하였다.

## Gabor 필터의 길이

융선에 수직인 방향으로는 주기 $$P$$에 맞춘 파동이고 융선 방향으로는 표준편차 $$\ell$$인 Gauss인 [Gabor 필터](/영상처리/2023/08/12/Gabor-Filter/)를 쓴다. 필터가 길수록 잡음이 많이 평균되지만 융선이 휘어져 있으면 끝부분의 위상이 맞지 않는다. 반지름이 $$R$$이면 중심에서 $$a$$만큼 떨어진 곳에서 융선이 $$a^2/2R$$만큼 벗어나고, 응답은 다음 비율로 줄어든다.

$$\frac{\left\vert\int e^{-a^2/2\ell^2}\,e^{i\pi a^2/PR}\,da\right\vert}{\int e^{-a^2/2\ell^2}\,da}=\left(1+q^2\right)^{-1/4}$$

여기서 $$q=2\pi\ell^2/PR$$이다. 잡음의 표준편차는 $$1/\sqrt\ell$$에 비례하므로 SNR은 $$\sqrt\ell\,(1+q^2)^{-1/4}$$에 비례한다. 로그를 $$\ell$$로 미분하면 $$q=1$$에서 가장 크다.

$$\ell=\sqrt{\frac{RP}{2\pi}}$$

$$P$$가 9화소이면 반지름 20, 40, 80화소에서 5.4, 7.6, 10.7화소이고, 필터를 적용해 찾은 값은 5, 8, 10화소였다. 길이를 4화소로 고정하면 반지름 11화소에 맞춘 것이어서, 심하게 휘어진 중심점 주변에는 맞고 완만한 가장자리에는 짧다.

## 특징점과 위상

무늬를 $$\cos\psi(\mathbf x)$$로 쓰면 $$\psi$$는 융선을 하나 지날 때마다 $$2\pi$$씩 늘어난다. 융선이 하나 끝나는 점을 작은 원으로 한 바퀴 돌면, 지나는 융선의 수가 양쪽에서 하나 다르기 때문에 위상이 0으로 돌아오지 않고 $$2\pi$$가 남는다. 끝점 주변의 위상은 다음과 같이 쓸 수 있다.

$$\psi=\frac{2\pi y}{P}\pm\arg(x+iy)+\psi_0$$

{% include plot.html src="fingerprint/phase" w=736 h=255 mw=350 mh=145 alt="융선 하나가 끝나는 무늬, 그 위상, 밝기를 뒤집어 분기점이 된 무늬" text="검은 줄이 융선이다. 위상은 0에서 2π까지를 흰색에서 파란색으로 나타냈다." %}

상수 $$\psi_0$$에 $$\pi$$를 더하면 밝기가 뒤집히고 끝점이 분기점이 된다. 두 특징점은 위상에서 같은 것이다. 합성 지문 8개를 뒤집으니 끝점 407개 가운데 396개가 분기점으로 검출되었다. 손가락을 세게 누르면 골이 메워져 끝점이 분기점으로 바뀌기도 하므로, 비교할 때 종류보다 위치와 방향을 믿는 것이 맞다.

그래서 Gabor 필터의 실수부와 허수부에서 위상을 구하고, 화소 2×2개를 도는 위상의 합이 0이 아닌 곳을 찾으면 특징점이 된다. 이진화와 thinning이 필요 없다. 잡음 때문에 생긴 점은 부호가 반대인 두 점이 가까이 붙어 나타나므로, 반 주기 안에 있는 쌍은 지운다.

## 융선이 벌어질 때

특징점의 수는 융선의 간격과 방향으로 정해지는 부분이 있다. 융선 방향의 단위 벡터를 $$\mathbf t$$, 단위 길이당 융선의 수를 $$f=1/P$$라고 쓴다. 영역의 경계에서 밖으로 향하는 법선을 $$\mathbf m$$이라고 하면 길이 $$dl$$을 지나 나가는 융선은 $$f\,\mathbf t\cdot\mathbf m\,dl$$개이다. 나가는 융선과 들어오는 융선의 차이는 영역 안에서 새로 생긴 융선의 수와 같다.

$$N=\oint f\,\mathbf t\cdot\mathbf m\,dl=\iint\nabla\cdot(f\,\mathbf t)\,dA$$

간격이 일정해도 융선이 벌어지면 발산이 0이 아니므로 새 융선이 생겨야 한다. 중심에서 퍼지는 무늬는 $$\nabla\cdot\mathbf t=1/r$$이고, 반지름 $$r_1$$에서 $$r_2$$까지 $$2\pi(r_2-r_1)/P$$개가 생긴다.

{% include plot.html src="fingerprint/balance" w=736 h=300 mw=350 mh=580 alt="중심에서 퍼지는 융선에서 찾은 특징점과, 중심에서의 거리에 따른 특징점의 누적 개수. 센 값이 식의 직선을 따라간다" text="융선의 주기를 9화소로 유지하며 만든 무늬이다. 반지름 40화소부터 세었다." %}

반지름 40화소에서 190화소까지 식은 104.7개이고 실제로는 101개였다. 모두 같은 방향의 특징점이고, 반대 방향으로 끝나는 융선은 없었다. 합성 지문의 오른쪽 부분에서는 식이 8.8개, 9개 지문의 평균이 9.0개였다. 이 수는 부호를 더한 값이고, 여기에 방향이 반대인 쌍이 무작위로 더 생긴다. 앞의 것은 방향장이 같으면 어느 지문에나 있으므로 사람을 구분하는 정보는 뒤의 것이 더 많이 담고 있다. Wieditz 등은 실제 지문에서 두 종류를 나누는 통계 모형을 만들었다.

## 잡음에서 비교

합성 지문 8개의 특징점 776개를 정답으로 두고, 잡음을 더한 영상에서 7화소 안에 찾으면 맞은 것으로 세었다. 방향장도 잡음을 더한 영상에서 구했다. 이진화 앞의 평활화는 잡음마다 가장 좋은 폭을 골랐다. 표는 F1이다.

| 잡음/진폭 | 이진화와 thinning | Gabor 뒤 thinning | Gabor의 위상 |
|:--|--:|--:|--:|
| 1 | 0.88 | 0.99 | 0.99 |
| 2 | 0.23 | 0.96 | 0.97 |
| 3 | 0.13 | 0.88 | 0.93 |

이진화만 쓰면 잡음이 두 배일 때 특징점이 5,557개 나온다. 찾은 비율은 95%이지만 대부분 가짜이다. 필터의 길이는 4화소를 썼다. 11화소로 늘리면 잡음이 두 배일 때 F1이 0.93으로 떨어졌다. 특징점에서는 융선이 끊겨 있어서 긴 필터가 가까운 특징점을 지우기 때문이다. 앞에서 구한 길이는 융선만 생각한 값이므로 특징점이 필요하면 더 짧게 잡아야 한다.

## 코드

방향장을 정해 무늬를 만들고, 위상으로 새 융선을 센 다음 잡음에서 방향과 두 특이점을 찾는다.

```python
import cv2
import numpy as np
from scipy.ndimage import gaussian_filter as blur

P = 9                                        # 융선의 주기 (화소)
rng = np.random.default_rng(0)
y, x = np.mgrid[:320, :320].astype(float)

def gabor(t, sn=3.2, st=4.0):
    """융선 방향이 t인 복소 Gabor 필터"""
    v, u = np.mgrid[-12:13, -12:13].astype(float)
    a, n = u * np.cos(t) + v * np.sin(t), v * np.cos(t) - u * np.sin(t)
    g = np.exp(-n ** 2 / (2 * sn ** 2) - a ** 2 / (2 * st ** 2))
    k = g * np.exp(-2j * np.pi * n / P)
    return k - g * k.sum() / g.sum()

bank = [gabor(i * np.pi / 36) for i in range(37)]

def ridges(img, theta):
    """화소마다 방향이 가장 가까운 필터의 복소 응답"""
    idx = np.rint(theta / np.pi * 36).astype(int)
    out = np.zeros(img.shape, complex)
    for i in np.unique(idx):
        re = cv2.filter2D(img, -1, bank[i].real)
        im = cv2.filter2D(img, -1, bank[i].imag)
        out[idx == i] = (re + 1j * im)[idx == i]
    return out

def synthesize(theta, steps=15):
    img = rng.standard_normal(theta.shape)
    for _ in range(steps):
        z = ridges(img, theta).real
        img = np.tanh(3 * z / np.sqrt(blur(z * z, 12)))
    return img

def orientation(img, sd=1.75, s=8):
    gx, gy = blur(img, sd, order=(0, 1)), blur(img, sd, order=(1, 0))
    t = np.arctan2(blur(2 * gx * gy, s), blur(gx ** 2 - gy ** 2, s)) / 2
    return (t + np.pi / 2) % np.pi

def residue(z, theta):
    """2×2 화소를 따라 한 바퀴 돌 때 위상이 변한 양 / 2π"""
    h, w = z.shape
    ring = []
    for i, j in (0, 0), (0, 1), (1, 1), (1, 0):
        q = z[i:h - 1 + i, j:w - 1 + j]
        t = theta[i:h - 1 + i, j:w - 1 + j]
        flip = np.cos(t - theta[:-1, :-1]) < 0     # 법선의 부호를 맞춘다
        ring.append(np.angle(np.where(flip, q.conj(), q)))
    d = np.diff(ring + ring[:1], axis=0)
    d = (d + np.pi) % (2 * np.pi) - np.pi
    return np.rint(d.sum(0) / (2 * np.pi))

# 부채꼴로 벌어지는 융선에서 새로 생기는 융선의 수
r, phi = np.hypot(x - 160, y - 160), np.arctan2(y - 160, x - 160)
theta = phi % np.pi
count = residue(ridges(synthesize(theta), theta), theta)
count *= np.sign(np.cos(theta - phi))[:-1, :-1]   # 바깥쪽을 양으로
ring = (r > 50) & (r < 140)
print(f'새 융선 {count[ring[:-1, :-1]].sum():.0f}개, '
      f'식 {2 * np.pi * (140 - 50) / P:.1f}개')

# 중심점과 삼각점이 하나씩 있는 지문에 잡음을 더한다
theta = (np.arctan2(y - 110, x - 160) - np.arctan2(y - 250, x - 230)) / 2
theta %= np.pi
img = synthesize(theta) + 2 * rng.standard_normal(x.shape)
est = orientation(img)
err = (est - theta + np.pi / 2) % np.pi - np.pi / 2
print(f'방향 오차의 중앙값 {np.degrees(np.median(abs(err))):.1f}도')

# Poincaré 지수: 반지름 8화소인 원을 따라 방향의 변화를 더한다
a = np.arange(33) * np.pi / 16
shift = np.rint(-8 * np.c_[np.sin(a), np.cos(a)]).astype(int)
path = [np.roll(est, s, (0, 1)) for s in shift]
d = np.diff(path, axis=0)
index = ((d + np.pi / 2) % np.pi - np.pi / 2).sum(0) / (2 * np.pi)
index[:9] = index[-9:] = index[:, :9] = index[:, -9:] = 0
for name, m in ('중심점', index > 0.4), ('삼각점', index < -0.4):
    print(f'{name} ({x[m].mean():.0f}, {y[m].mean():.0f})')
```

```
새 융선 63개, 식 62.8개
방향 오차의 중앙값 2.5도
중심점 (164, 112)
삼각점 (232, 246)
```

## 신경망으로 바꾸기

지금까지의 단계는 모두 미분할 수 있는 식으로 쓸 수 있다. FingerNet은 기울기와 창 평균, 방향별 Gabor 필터, 특징점 template을 합성곱으로 바꿔 고정된 가중치의 얕은 신경망을 만들고, 여기에 층을 더해 학습했다. 범죄 현장의 흐린 지문처럼 배경이 복잡한 경우에 고정된 식보다 좋은 결과를 보고했다. 방향은 각도를 나눈 칸마다 확률로 예측하고, 평균할 때는 앞에서 쓴 두 배 각을 그대로 쓴다.

방향을 직접 회귀하는 모델에서도 $$\theta$$ 대신 $$(\cos2\theta,\sin2\theta)$$를 예측해야 한다. 0도와 180도가 같은 방향인데 $$\theta$$로 학습하면 두 값의 평균인 90도를 답하는 곳이 생긴다. 회전한 상자나 결의 방향을 예측할 때도 같다.

## 정리

지문의 처리 순서는 방향, 필터, 특징점이고 각 단계의 크기는 융선의 주기와 곡률에서 정해진다. 미분 필터는 주기의 0.195배, 필터의 길이는 $$\sqrt{RP/2\pi}$$가 기준이다. 특징점을 위상으로 보면 끝점과 분기점이 하나로 묶이고, 방향장이 요구하는 특징점의 수도 계산할 수 있다.

## 참고 문헌

- L. Hong, Y. Wan, A. Jain, Fingerprint Image Enhancement: Algorithm and Performance Evaluation, IEEE TPAMI 20(8), 1998
- B. G. Sherlock, D. M. Monro, A Model for Interpreting Fingerprint Topology, Pattern Recognition 26(7), 1993
- K. G. Larkin, P. A. Fletcher, A Coherent Framework for Fingerprint Analysis: Are Fingerprints Holograms?, Optics Express 15(14), 2007
- J. Wieditz, Y. Pokern, D. Schuhmacher, S. Huckemann, Characteristic and Necessary Minutiae in Fingerprints, arXiv:2009.07910, 2020
- Y. Tang, F. Gao, J. Feng, Y. Liu, FingerNet: An Unified Deep Network for Fingerprint Minutiae Extraction, arXiv:1709.02228, 2017
