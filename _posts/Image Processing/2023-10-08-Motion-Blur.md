---
layout: post
title: "[영상처리] 모션 블러와 PSF 추정"
date: 2023-10-08 22:39:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Restoration
  - Motion Blur
  - Blind Deconvolution
  - Cepstrum
excerpt: "흔들린 사진 한 장에서 움직임을 추정하는 방법을 정리했다. 등속 운동은 cepstrum으로 길이와 방향을 구하고, 임의의 궤적은 에지만 남긴 중간 영상과 최소제곱으로 PSF를 구했다. 원본을 알아도 PSF를 구할 수 없는 사진이 있다는 것도 확인했다."
math: true
---

## 소개

[Wiener filter](/영상처리/2023/09/22/Wiener-Filter/)와 [Richardson-Lucy](/영상처리/2023/09/26/Richardson-Lucy/)는 흐려진 모양(PSF)을 알고 있을 때 쓰는 방법이다. 손떨림이나 움직이는 물체 때문에 흐려진 사진은 PSF를 모르는 경우가 대부분이고, 사진 한 장에서 PSF부터 찾아야 한다.

{% include plot.html src="motionblur/hook" w=736 h=215 mw=350 mh=400 alt="흔들린 나무 사진과 실제 PSF, 사진 한 장에서 추정한 PSF, 그 PSF로 복원한 사진. 추정한 PSF는 갈라진 궤적의 모양이 실제와 비슷하고, 복원한 사진에서는 가지가 구분된다" text="궤적을 임의로 만들어 흔들고 광자 잡음을 넣었다. 추정에는 흔들린 사진만 썼다." %}

움직임이 단순한 경우부터 차례로 정리했다.

1. 모션 블러의 PSF는 노출 동안 각 위치에 머문 시간의 비율이다. 같은 길이를 움직여도 속도가 어떻게 변했는지에 따라 사라지는 주파수가 다르다.
2. 등속 직선 운동은 스펙트럼에 일정한 간격의 0을 만든다. 로그 스펙트럼을 다시 푸리에 변환하면(cepstrum) 길이와 방향이 한 점으로 나온다.
3. 궤적이 임의일 때 미분이 작은 영상을 찾는 방식으로 풀면 흔들린 사진 자체가 답으로 나온다. 뚜렷한 에지만 남긴 중간 영상을 쓰면 PSF가 구해진다.
4. 고양이 사진은 선명한 원본을 알아도 PSF가 정확히 나오지 않았다. PSF를 얼마나 자세히 구할 수 있는지는 사진에 들어 있는 주파수가 정한다.

## 머문 시간과 PSF

노출 시간 $$T$$ 동안 영상이 궤적 $$\mathbf r(t)$$를 따라 움직이면 센서에는 이동한 영상의 평균이 기록된다.

$$\begin{gathered}y(\mathbf p)=\frac1T\int_0^Tx(\mathbf p-\mathbf r(t))\,dt=(h*x)(\mathbf p)\\[4pt]h(\mathbf p)=\frac1T\int_0^T\delta(\mathbf p-\mathbf r(t))\,dt\end{gathered}$$

$$h$$는 위치 $$\mathbf p$$에 머문 시간의 비율이고, 푸리에 변환은 궤적의 위상을 평균한 값이다.

$$H(\mathbf f)=\frac1T\int_0^Te^{-2\pi i\,\mathbf f\cdot\mathbf r(t)}dt$$

길이 $$L$$을 움직이는 세 가지 운동에서 $$H$$를 구했다.

- 등속: $$h$$는 폭이 $$L$$인 상자이고 $$H=\mathrm{sinc}(Lf)$$이다. $$f=1/L,\,2/L,\dots$$에서 0이 된다.
- 진폭 $$L/2$$로 여러 번 진동: 양 끝에서 느려지므로 $$h$$가 양 끝에 몰린다. $$H=J_0(\pi Lf)$$이고 첫 번째 0은 $$0.765/L$$에 있다.
- 정지 상태에서 가속: $$r=L(t/T)^2$$이면 $$h=1/(2\sqrt{Lr})$$이다. 출발점에 오래 머물러서 0이 되는 주파수가 없고, 첫 번째 최솟값이 0.29이다.

{% include plot.html src="motionblur/spectrum" w=736 h=285 mw=350 mh=500 alt="세 가지 운동의 PSF와 주파수별로 남는 비율. 등속은 주파수와 길이의 곱이 1, 2, 3일 때 0이 되고, 진동은 0.77에서 처음 0이 된다. 정지에서 가속한 운동은 0이 되지 않는다" text="진동의 PSF는 양 끝에서, 가속의 PSF는 출발점에서 값이 커진다. 같은 거리를 움직였을 때 진동이 가장 먼저 0에 닿는다." %}

궤적을 20만 개의 시각으로 나누어 위상을 평균한 값도 sinc와 $$J_0$$의 식과 소수 넷째 자리까지 같았다. 설비의 진동 때문에 흐려졌다면 같은 진폭의 등속 운동보다 낮은 주파수부터 사라진다.

흔들린 길이는 촬영 조건으로 계산할 수 있다. 카메라가 각속도 $$\omega$$로 돌고 초점 거리가 화소 단위로 $$F$$이면 $$L=F\omega T$$이다. 35mm 환산 초점 거리의 역수를 노출 시간으로 쓰는 규칙을 따르면 $$F$$가 약분되어 $$L=\omega W/36$$이 남는다. $$W$$는 가로 화소 수이다. 각속도가 1°/s이면 가로 2,000화소에서 1.0픽셀, 6,000화소에서 2.9픽셀이다. 같은 규칙으로 찍어도 화소가 많은 카메라에서 더 흔들린다.

물체가 움직이는 검사 장비에서는 $$L=vT/s$$이다. 이송 속도 $$v$$가 500mm/s이고 화소 하나가 $$s=0.02$$mm에 해당하면, 흔들림을 0.5픽셀 이하로 만드는 노출 시간은 20µs이다.

카메라가 광축을 중심으로 돌면 PSF가 위치마다 다르다. 중심에서 $$\rho$$픽셀 떨어진 곳은 회전 각도에 $$\rho$$를 곱한 만큼 움직인다. 0.1° 회전에 중심은 그대로이고 2,500픽셀 떨어진 모서리는 4.4픽셀 흐려진다. 아래에서 다루는 방법은 PSF가 하나인 경우이므로, 이런 사진은 영역을 나누어 적용해야 한다.

## 등속 운동과 cepstrum

등속 운동이면 구할 값이 길이와 방향 둘뿐이다. 흐림은 스펙트럼의 곱이므로 로그를 취하면 원본과 PSF가 합으로 분리된다.

$$\log\vert Y\vert^2=\log\vert X\vert^2+\log\vert H\vert^2$$

움직인 방향의 주파수를 $$f$$라고 하면 $$\log\vert H\vert^2$$에서 주기적으로 변하는 부분은 $$2\log\vert\sin\pi Lf\vert$$이다. 이 함수의 푸리에 급수는 알려져 있다.

$$2\log\vert2\sin\pi Lf\vert=-\sum_{k=1}^{\infty}\frac2k\cos(2\pi kLf)$$

역변환하면 위치 $$\pm kL$$에 크기 $$-1/k$$인 점이 생긴다. 나머지 $$-2\log\vert\pi Lf\vert$$와 원본의 로그 스펙트럼은 완만하게 변해서 원점 근처에 모인다. 따라서 원점에서 떨어진 곳의 최솟값이 $$\pm(L\cos\theta,L\sin\theta)$$이고, 거리와 각도가 흔들린 길이와 방향이다. 화소 단위로 표본화한 길이 $$L$$의 상자에서는 이 값이 $$-1+1/L$$이 된다. $$L=12$$일 때 계산한 값이 $$-0.916$$으로 식과 같다.

{% include plot.html src="motionblur/cepstrum" w=736 h=215 mw=350 mh=400 alt="흔들린 고양이 사진의 로그 스펙트럼과 cepstrum. 스펙트럼에는 움직인 방향에 수직인 줄무늬가 있고, cepstrum에는 원점에서 15픽셀 떨어진 두 곳에 음의 값이 모인다" text="앞의 세 그림은 15픽셀, 30°로 흔들린 사진이고 마지막은 24픽셀, 110°로 흔들린 사진의 cepstrum이다. 음의 값만 진하게 표시했다." %}

```python
import cv2
import numpy as np


def line_psf(length, angle):
    """등속 직선 운동의 PSF. 각도는 영상 좌표 기준이라 양수이면 아래로 기운다"""
    r, a = int(length / 2) + 2, np.radians(angle)
    psf, t = np.zeros((2 * r + 1, 2 * r + 1)), np.linspace(-0.5, 0.5, 4001)
    y, x = r + length * t * np.sin(a), r + length * t * np.cos(a)
    np.add.at(psf, (np.rint(y).astype(int), np.rint(x).astype(int)), 1)
    return psf / psf.sum()


def motion_from_cepstrum(y, rmin=4, rmax=40):
    h, w = y.shape
    window = np.outer(np.hanning(h), np.hanning(w))
    power = np.abs(np.fft.fft2((y - y.mean()) * window)) ** 2
    c = np.fft.fftshift(np.fft.ifft2(np.log(power + 1e-12)).real)
    c = cv2.GaussianBlur(c, (0, 0), 0.7)
    dy, dx = np.mgrid[:h, :w] - np.array([h // 2, w // 2])[:, None, None]
    r = np.hypot(dx, dy)
    i = np.argmin(np.where((r >= rmin) & (r <= rmax) & (dy >= 0), c, 0))
    return r.flat[i], np.degrees(np.arctan2(dy.flat[i], dx.flat[i])) % 180


cat = cv2.imread("cat.webp", 0) / 255
cat = np.where(cat < 0.04045, cat / 12.92, ((cat + 0.055) / 1.055) ** 2.4)
rng = np.random.default_rng(0)
for length, angle in ((12, 0), (15, 30), (24, 110), (30, 75)):
    blurred = cv2.filter2D(cat, -1, line_psf(length, angle))[190:446, 400:656]
    y = rng.poisson(blurred * 10000) / 10000
    l, a = motion_from_cepstrum(y)
    print(f"실제 {length}픽셀 {angle}°, 추정 {l:.1f}픽셀 {a:.0f}°")
```

```
실제 12픽셀 0°, 추정 13.0픽셀 4°
실제 15픽셀 30°, 추정 15.3픽셀 32°
실제 24픽셀 110°, 추정 24.7픽셀 111°
실제 30픽셀 75°, 추정 30.1픽셀 75°
```

최솟값을 화소 단위로 찾았으므로 1픽셀 정도의 오차가 있다. 길이 8~30픽셀과 방향을 임의로 바꿔 40번씩 시험하고, 끝점의 오차가 2픽셀 이내인 횟수를 셌다.

| 가장 밝은 곳의 광자 수 | 고양이 | 나무 |
|---|---|---|
| 잡음 없음 | 40 | 40 |
| 10,000 | 38 | 40 |
| 1,000 | 17 | 40 |
| 100 | 1 | 17 |

잡음이 있으면 0이어야 할 주파수에 잡음의 세기가 남고, 로그를 취한 값의 골이 얕아진다. 고양이 사진은 높은 주파수의 성분이 작아서 먼저 실패한다. 이 방법을 쓸 때는 털이나 글자처럼 무늬가 많은 영역을 골라야 한다. Cannon이 1976년에 발표한 방법이고, 초점이 맞지 않은 경우에도 원의 반지름을 같은 방식으로 구할 수 있다.

## 궤적을 모르는 경우

손떨림의 궤적은 직선이 아니다. $$x$$와 $$h$$를 모두 모르므로 원본에 대한 가정이 필요하고, 가장 먼저 떠오르는 것은 미분이 대부분 0에 가깝다는 성질이다.

$$\min_{x,h}\ \Vert h*x-y\Vert^2+\lambda\sum\vert\nabla x\vert^\alpha$$

이 식은 PSF를 찾지 못한다. $$h=\delta$$, $$x=y$$를 넣으면 첫 항이 0이고, 둘째 항도 대개 흔들린 사진이 더 작다. 위의 PSF로 흔든 사진과 원본에서 둘째 항의 비를 계산했다. 1보다 작으면 흔들린 쪽이 선택된다.

| $$\alpha$$ | 고양이 | 나무 |
|---|---|---|
| 2 | 0.17 | 0.05 |
| 1 | 0.62 | 0.30 |
| 0.5 | 1.01 | 0.62 |
| 0.3 | 1.26 | 0.83 |
| 0.1 | 1.61 | 1.13 |

에지 하나만 있으면 $$\alpha\lt1$$일 때 선명한 쪽의 값이 작다. 사진에는 작은 무늬가 훨씬 많고, 무늬는 흔들리면 대비가 줄어 값이 작아진다. Levin 등은 $$\alpha=0.5$$에서도 45×45 크기의 창에서는 항상 흐린 쪽이 선택된다고 보고했다. 정규화의 세기를 조절해서 해결되는 문제가 아니다.

그래서 많이 쓰는 방법은 $$x$$를 정확히 구하는 것을 포기하고, 뚜렷한 에지만 남긴 중간 영상 $$\tilde x$$를 만들어 PSF를 구하는 데에만 쓰는 것이다. Cho와 Lee는 필터로 에지를 강조했고, Xu 등은 0이 아닌 미분의 개수를 벌점으로 썼다. 여기서는 뒤의 방법을 단순하게 구현했다. 두 단계를 번갈아 계산한다.

첫 단계는 $$h$$를 고정하고 미분이 0이 아닌 화소의 수를 줄이는 것이다.

$$\min_{\tilde x}\ \Vert h*\tilde x-y\Vert^2+\lambda\,\#\{\nabla\tilde x\ne0\}$$

보조 변수 $$\mathbf g$$를 두고 $$\beta\Vert\nabla\tilde x-\mathbf g\Vert^2$$을 더하면 두 계산으로 나뉜다. $$\mathbf g$$는 크기의 제곱이 $$\lambda/\beta$$보다 작은 미분을 0으로 바꾼 것이고, $$\tilde x$$는 주파수마다 나눗셈 한 번이다. $$D_d$$는 $$d$$ 방향 차분의 푸리에 변환이다.

$$\tilde X=\frac{\bar HY+\beta\sum_d\bar D_dG_d}{\vert H\vert^2+\beta\sum_d\vert D_d\vert^2}$$

$$\beta$$를 두 배씩 키우며 반복하면 작은 미분부터 0으로 고정된다.

둘째 단계는 $$\tilde x$$를 고정하고 $$h$$를 구하는 최소제곱이다. 밝기 대신 미분을 쓰면 넓은 면의 밝기가 결과를 좌우하지 않는다.

$$\hat H=\frac{\sum_d\overline{D_d\tilde X}\,D_dY}{\sum_d\vert D_d\tilde X\vert^2+\gamma}$$

음수와 최댓값의 5%보다 작은 값을 0으로 바꾸고 합을 1로 맞춘다.

$$\lambda$$는 0.008에서 시작해 반복마다 1.1로 나누고, $$\gamma$$는 8로 두었다. 흔들림이 길면 처음부터 원래 크기로 계산했을 때 엉뚱한 에지를 고르는 경우가 있다. 영상을 0.18배로 줄이면 25픽셀의 흔들림도 5픽셀 이내가 되므로, 작은 영상에서 구한 PSF를 키워 다음 크기의 초깃값으로 쓴다.

{% include plot.html src="motionblur/scales" w=736 h=165 mw=350 mh=300 alt="영상의 크기를 키우며 추정한 PSF. 0.18배에서는 가로로 퍼진 덩어리이고, 0.5배에서 두 갈래가 나타나며, 원래 크기에서는 실제 PSF와 비슷하다. 중간 영상은 나무와 눈의 경계만 남은 단순한 그림이다" text="크기를 1/√2배 간격으로 여섯 단계로 나누고 단계마다 다섯 번 반복했다. 중간 영상은 PSF를 구하는 데에만 쓴다." %}

임의의 궤적 여덟 개로 나무 사진을 흔들어 시험했다. PSF의 상관은 위치를 맞춘 뒤의 정규화한 상관이고, 복원에는 [TV를 더한 RL](/영상처리/2023/09/26/Richardson-Lucy/)을 썼다.

| 나무 사진 8번의 평균 | PSF의 상관 | PSNR |
|---|---|---|
| 흔들린 사진 | - | 21.7 dB |
| 추정한 PSF로 복원 | 0.89 | 28.9 dB |
| 실제 PSF로 복원 | 1 | 31.0 dB |

여덟 번 모두 상관이 0.7을 넘었다. 원래 크기에서만 같은 횟수를 반복하면 두 번은 0.52와 0.61에서 멈췄다. 첫 단계의 벌점을 미분의 제곱으로 바꾸면 여덟 번 모두 0.34~0.61이었다. 이때의 PSF는 값이 한 점에 모여 있어서 흔들림이 없다는 답에 가깝다. 앞에서 본 문제가 그대로 나타난 것이다.

## 원본을 알아도 PSF를 구할 수 없는 사진

같은 프로그램을 고양이 사진에 쓰면 실패한다. 상관이 0.5 정도이고, 영역을 512×512로 넓히거나 $$\lambda$$와 $$\gamma$$를 바꿔도 비슷했다.

알고리즘의 문제인지 확인하려고 $$\tilde x$$에 선명한 원본을 넣어 보았다. 나무 사진은 상관이 0.996인데 고양이 사진은 0.81이다. 잡음의 분산이 $$\sigma^2$$일 때 주파수마다 추정한 $$\hat H$$의 분산은 다음과 같다.

$$\mathrm{Var}[\hat H(\mathbf f)]\propto\frac{\sigma^2}{\vert X(\mathbf f)\vert^2}$$

원본에 없는 주파수에서는 $$H$$를 알 수 없다. 광자가 10,000개일 때 고양이 사진의 성분은 $$f=0.28$$에서 잡음과 같아지고, 나무 사진은 $$f=0.5$$까지 잡음보다 크다. 고양이 사진에서 구한 PSF는 높은 주파수가 빠져서 뭉개진 모양이 된다. 아래 코드는 원본을 알 때의 최소제곱이다.

```python
import cv2
import numpy as np


def estimate_psf(sharp, blurred, size, gamma=1.0):
    """미분한 두 영상에서 최소제곱으로 PSF를 구한다"""
    h, w = sharp.shape
    window = np.outer(np.hanning(h), np.hanning(w))
    num, den = 0, gamma
    for axis in (0, 1):
        s = np.fft.fft2((np.roll(sharp, -1, axis) - sharp) * window)
        b = np.fft.fft2((np.roll(blurred, -1, axis) - blurred) * window)
        num, den = num + s.conj() * b, den + np.abs(s) ** 2
    psf = np.roll(np.fft.ifft2(num / den).real, size // 2, (0, 1))
    psf = psf[:size, :size]
    psf[psf < 0.05 * psf.max()] = 0
    return psf / psf.sum()


# 천천히 움직이다가 빨라지는 곡선 궤적
t = np.linspace(0, 1, 4001)
true = np.zeros((25, 25))
row, col = 5 + 14 * t ** 2, 4 + 16 * t - 6 * np.sin(np.pi * t)
np.add.at(true, (np.rint(row).astype(int), np.rint(col).astype(int)), 1)
true /= true.sum()

cat = cv2.imread("cat.webp", 0) / 255
cat = np.where(cat < 0.04045, cat / 12.92, ((cat + 0.055) / 1.055) ** 2.4)
rng = np.random.default_rng(0)
dots = cv2.GaussianBlur((rng.random((400, 400)) < 0.5) * 1.0, (0, 0), 0.7)
for name, scene in (("고양이 사진", cat[150:550, 350:750]), ("무작위 점 무늬", dots)):
    blurred = cv2.filter2D(scene, -1, cv2.flip(true, -1))
    y = rng.poisson(blurred * 10000) / 10000
    psf = estimate_psf(scene, y, 25)
    corr = (psf * true).sum() / np.sqrt((psf ** 2).sum() * (true ** 2).sum())
    print(f"{name}: 실제 PSF와의 상관 {corr:.3f}")
```

```
고양이 사진: 실제 PSF와의 상관 0.751
무작위 점 무늬: 실제 PSF와의 상관 0.999
```

무작위 점 무늬는 모든 주파수를 고르게 가지고 있어서 거의 정확한 PSF가 나온다. 카메라나 렌즈의 PSF를 미리 측정할 때는 일반 사진보다 이런 무늬를 인쇄해 찍는 편이 낫다.

노출을 짧게 한 사진을 한 장 더 찍는 방법도 있다. 노출이 1/30이면 잡음은 많지만 흔들림이 거의 없으므로 $$\tilde x$$ 대신 쓸 수 있다. 고양이 사진 여덟 번의 평균에서 짧은 노출 사진은 32.1 dB였고, 이것으로 PSF를 구해 긴 노출 사진을 복원하면 37.8 dB였다. 실제 PSF를 쓴 42.0 dB보다는 낮다. PSF의 상관은 0.68에 그쳤지만, 틀린 부분이 원본에 거의 없는 주파수라 복원 결과에는 덜 나타난다.

## 셔터를 나누어 여는 방법

등속 운동의 0은 셔터를 계속 열어 두기 때문에 생긴다. Raskar 등은 노출 시간을 52칸으로 나누고 절반인 26칸만 골라 여는 방법을 제안했다. PSF가 상자 대신 띄엄띄엄 놓인 점들이 되고, 0이 되는 주파수가 없도록 순서를 고른다.

30픽셀을 움직인 경우 $$\vert H\vert$$가 0.05보다 작은 주파수가 상자에서는 75%, 논문에 나온 코드에서는 13%이다. 들어오는 빛은 절반이다. 노출을 1/30로 줄인 경우까지 함께 비교했다. 짧은 노출의 결과에도 TV로 잡음을 줄였고, $$\lambda$$는 각각 가장 좋은 값을 썼다. 표의 숫자는 노출 전체를 열었을 때의 광자 수이고 값은 PSNR(dB)이다.

| 셔터 | 나무 1,000 | 나무 10,000 | 고양이 1,000 | 고양이 10,000 |
|---|---|---|---|---|
| 계속 연다 | 27.3 | 29.3 | 35.8 | 38.4 |
| 코드 | 27.6 | 32.5 | 34.7 | 38.6 |
| 1/30만 연다 | 22.3 | 31.4 | 25.7 | 35.7 |

{% include plot.html src="motionblur/coded" w=736 h=215 mw=350 mh=400 alt="30픽셀 움직인 나무 사진의 복원. 셔터를 계속 연 사진은 복원해도 가지가 뭉쳐 있고, 코드로 여닫은 사진은 가지가 구분된다" text="가장 밝은 곳의 광자가 10,000개인 경우이다. 코드 셔터는 빛을 절반만 받았다." %}

빛이 충분하고 무늬가 많은 나무 사진에서 차이가 가장 크다. 어두운 곳에서 찍은 고양이 사진은 어차피 높은 주파수가 없어서 빛을 더 받는 쪽이 낫다. 네 경우 중 세 경우에서는 짧게 찍는 것보다 흔들리더라도 길게 찍고 복원하는 편이 나았다. PSF를 정확히 알 때의 결과이다.

## 프레임을 평균한 학습 데이터

Deblurring 모델의 학습에는 흔들린 사진과 선명한 사진의 쌍이 필요하다. 널리 쓰는 GoPro 데이터는 240fps로 찍은 프레임을 7~13장 평균해서 만들었다. 이렇게 만든 흐림은 실제 흔들림과 세 가지가 다르다.

첫째, 궤적이 끊긴다. 밝은 곳에서는 프레임 하나의 노출이 1/240초보다 짧아서 프레임 사이에 빈 시간이 생긴다. 프레임 수를 $$N$$, 프레임 간격 중 셔터가 열린 비율을 $$\eta$$라고 하면 다음과 같다.

$$H(f)=\frac{\sin\pi Lf}{N\sin(\pi Lf/N)}\,\mathrm{sinc}\Bigl(\frac{\eta Lf}N\Bigr)$$

앞의 항은 $$f=N/L$$에서 다시 1이 된다. 11장으로 30픽셀을 움직이면 $$f=0.37$$이고, $$\eta=1/4$$이면 이 주파수의 성분이 90% 남는다. 실제 흔들림에서는 0이 되는 주파수이다.

둘째, 감마를 적용한 값을 평균하면 밝은 점의 자국이 어두워진다. 밝기가 1인 점이 노출의 10% 동안 지나간 화소는 실제로는 선형 값이 0.1이고 sRGB로 0.35인데, sRGB 값을 평균하면 0.1이 된다. 셋째, 여러 장을 평균하면서 잡음이 줄어든다.

Rim 등은 같은 장면의 실제 흔들린 사진과 고속 프레임을 함께 찍어 차이를 측정했다. 모델은 같고 학습 데이터만 다르며, 실제 흔들린 사진에서 평가한 값이다.

| 학습 데이터 | PSNR |
|---|---|
| 프레임의 평균 | 30.12 dB |
| 감마를 고려한 평균 | 30.90 dB |
| 감마 + 잡음 | 31.69 dB |
| 감마 + 프레임 보간 + 잡음 | 31.77 dB |
| 포화와 ISP까지 재현 | 32.06 dB |
| 실제 흔들린 사진 | 32.53 dB |

잡음을 넣는 것만으로 0.8 dB가 올랐다. 프레임 보간은 잡음을 넣지 않으면 오히려 결과가 나빠졌다고 한다. 보간한 프레임까지 평균하면서 잡음이 더 줄어들기 때문이다. 네트워크 구조를 바꾸기 전에 흐림을 만드는 과정부터 확인할 필요가 있다.

## 정리

움직임을 알면 길이와 속도로 PSF를 계산하고, 등속 운동이면 cepstrum으로 두 값을 찾는다. 임의의 궤적은 에지만 남긴 중간 영상으로 추정할 수 있지만, 무늬가 적은 사진에서는 어떤 방법을 써도 PSF의 높은 주파수를 알 수 없다. 촬영을 바꿀 수 있는 환경이라면 노출 시간을 줄이거나 셔터를 나누어 여는 것이 먼저이고, PSF가 필요하면 점 무늬로 미리 측정해 두는 편이 정확하다.

## 참고 문헌

- M. Cannon, "Blind deconvolution of spatially invariant image blurs with phase", IEEE Transactions on Acoustics, Speech, and Signal Processing 24(1), 58-63, 1976.
- R. Raskar, A. Agrawal, J. Tumblin, "Coded exposure photography: motion deblurring using fluttered shutter", ACM Transactions on Graphics 25(3), 795-804, 2006.
- A. Levin, Y. Weiss, F. Durand, W. T. Freeman, "Understanding and evaluating blind deconvolution algorithms", CVPR 2009.
- S. Cho, S. Lee, "Fast motion deblurring", ACM Transactions on Graphics 28(5), 145, 2009.
- L. Xu, S. Zheng, J. Jia, "Unnatural L0 sparse representation for natural image deblurring", CVPR 2013.
- S. Nah, T. H. Kim, K. M. Lee, "Deep multi-scale convolutional neural network for dynamic scene deblurring", CVPR 2017.
- J. Rim, G. Kim, J. Kim, J. Lee, S. Lee, S. Cho, "Realistic blur synthesis for learning image deblurring", ECCV 2022.
