---
layout: post
title: "[영상처리] Plug-and-Play 복원"
date: 2024-02-14 23:12:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Restoration
  - Plug-and-Play
  - Denoising
  - Deconvolution
excerpt: "영상 복원 식에서 영상의 성질을 나타내는 항을 잡음 제거 알고리즘으로 바꾸는 Plug-and-Play를 정리했다. 선형 필터를 넣으면 Wiener filter가 되는 것, 가중치가 정해지는 조건, 평균을 내는 denoiser와 확률분포의 관계를 유도하고 사진으로 확인했다."
math: true
---

## 소개

흐린 사진을 복원하는 식은 두 항으로 이루어진다. 하나는 측정값과 맞는 정도이고, 다른 하나는 영상이 얼마나 자연스러운지를 나타내는 항이다. 앞의 항은 카메라와 렌즈로 정해지지만 뒤의 항은 사람이 만들어야 한다. [Total variation](/영상처리/2024/01/09/Total-Variation/)이나 wavelet 계수의 절댓값을 써 왔는데, 잡음을 지우는 성능만 보면 [BM3D](/영상처리/2023/12/10/BM3D/)나 신경망이 훨씬 좋다. 이런 알고리즘에는 식이 없어서 그대로 대입할 수 없다.

Venkatakrishnan 등이 2013년에 제안한 Plug-and-Play는 계산을 두 단계로 나누면 뒤의 항이 잡음 제거 문제로 바뀌는 점을 이용한다. 그 단계를 원하는 denoiser로 바꾸면 된다.

{% include plot.html src="plug-and-play/hook" w=736 h=215 mw=350 mh=400 alt="초점이 맞지 않은 고양이 눈 사진의 복원. Wiener filter 결과는 약간 선명하지만 잡음이 남고, BM3D와 신경망을 넣은 결과는 눈의 윤곽이 또렷하고 잡음이 없다" text="반지름 4픽셀의 원판으로 흐리고 표준편차 2의 잡음을 더했다. 입력은 31.8 dB, 복원한 결과는 차례로 34.2, 40.7, 41.2 dB이다." %}

확인한 내용은 다음과 같다.

1. Denoiser 자리에 Gaussian filter를 넣으면 결과가 Wiener filter와 같다. 품질이 좋아지려면 영상에 따라 달라지는 비선형 필터를 넣어야 한다.
2. 측정값을 맞추는 단계에서 커진 잡음이 denoiser가 지울 수 있는 세기를 넘으면 발산한다. 넘지 않는 조건을 계산하면 논문에서 실험으로 고른 가중치의 범위와 맞는다.
3. 제곱 오차로 학습한 신경망은 정답 없이도 자기 오차를 알려 준다. 잡음 20에서 실제 오차가 2.79일 때 예측한 값은 2.75였다.

## 두 단계로 나누기

흐려지는 과정을 행렬 $$H$$, 잡음의 표준편차를 $$\sigma$$라고 하면 최소화할 식은 다음과 같다. $$R$$은 영상이 자연스러울수록 작아지는 항이다.

$$\min_x\ \frac1{2\sigma^2}\Vert Hx-y\Vert^2+\lambda R(x)$$

$$R$$에 들어가는 $$x$$를 다른 변수 $$z$$로 바꾸고, 둘이 가까워지도록 제곱 항을 더한다.

$$\min_{x,z}\ \frac1{2\sigma^2}\Vert Hx-y\Vert^2+\lambda R(z)+\frac{\mu}{2}\Vert x-z\Vert^2$$

$$z$$를 고정하면 $$x$$에 대한 이차식이다. $$\alpha=\mu\sigma^2$$으로 두면 해는 다음과 같고, 흐림이 합성곱이면 푸리에 변환에서 나눗셈 한 번으로 끝난다.

$$x=(H^{\mathsf T}H+\alpha I)^{-1}(H^{\mathsf T}y+\alpha z)$$

$$x$$를 고정하면 $$H$$가 식에서 사라진다. $$s^2=\lambda/\mu$$로 두고 정리한다.

$$z=\arg\min_z\ \frac1{2s^2}\Vert z-x\Vert^2+R(z)$$

이것은 표준편차가 $$s$$인 잡음이 섞인 영상 $$x$$에서 잡음을 지우는 문제와 같은 식이다. 그래서 이 줄을 $$z=D(x,s)$$로 바꾼다. $$D$$는 잡음의 세기를 입력으로 받는 denoiser이면 무엇이든 된다. 두 식의 $$\mu$$가 같으므로 $$\alpha$$와 $$s$$는 함께 움직인다.

$$\alpha=\frac{\lambda\sigma^2}{s^2}$$

$$s$$를 큰 값에서 시작해 줄이면서 두 단계를 반복한다. $$s$$가 작아지면 $$\mu$$가 커져서 $$x$$와 $$z$$가 가까워진다.

## 선형 필터를 넣으면

$$D$$가 Gaussian filter처럼 주파수마다 정해진 값 $$W$$를 곱하는 필터라면 결과를 식으로 쓸 수 있다. 세기를 고정하고 반복이 멈춘 상태를 대입한다. 대문자는 푸리에 변환이다.

$$\begin{gathered}X=\frac{\bar HY+\alpha WX}{\vert H\vert^2+\alpha}\\[4pt]\Rightarrow\ X=\frac{\bar HY}{\vert H\vert^2+\alpha(1-W)}\end{gathered}$$

[Wiener filter](/영상처리/2023/09/22/Wiener-Filter/)의 잡음 대 신호 비율 자리에 $$\alpha(1-W)$$가 들어간 식이다. 폭이 $$b$$인 Gaussian이면 낮은 주파수 $$\rho$$에서 $$1-W\approx2\pi^2b^2\rho^2$$이다. 신호의 에너지가 $$1/\rho^2$$에 비례한다고 가정한 Wiener filter와 같고, 자연 영상의 평균 스펙트럼도 그 정도이다. 4,000번 반복한 결과와 이 식의 차이는 $$6\times10^{-14}$$이었다.

Gaussian filter는 모든 위치에서 똑같이 평균하므로 새로 얻는 것이 없다. 에지와 평평한 곳을 구분하는 denoiser를 넣어야 차이가 생긴다. 여덟 번 반복한 결과이다. 신경망은 Zhang 등이 공개한 DRUNet(파라미터 3,264만 개)이고, Wiener filter의 상수는 원본과 비교해 가장 좋은 값을 썼다.

| PSNR (dB) | 고양이 | 나무 |
|---|---:|---:|
| 입력 | 31.8 | 29.6 |
| Wiener filter | 34.2 | 31.1 |
| Total variation | 38.5 | 32.6 |
| Non-local means | 39.6 | 32.8 |
| BM3D | 40.7 | 33.1 |
| DRUNet | 41.2 | 33.3 |

잡음을 잘 지우는 순서와 복원 결과의 순서가 같다. 어느 것도 흐린 사진으로 학습하거나 조정하지 않았다.

## 지워진 주파수

원판의 푸리에 변환은 여러 주파수에서 0이 된다. 그 주파수는 측정에 남지 않으므로 Wiener filter로는 복원되지 않는다. 스펙트럼을 보면 고리 모양으로 비어 있다. Denoiser를 넣은 결과에서는 이 자리가 채워진다.

{% include plot.html src="plug-and-play/lost" w=736 h=215 mw=350 mh=400 alt="입력, Wiener filter, 신경망을 넣은 결과, 원본의 스펙트럼. 입력은 가운데만 신호가 있고, Wiener filter 결과에는 검은 고리가 여러 개 있다. 신경망을 넣은 결과는 고리가 채워져 원본과 비슷한 무늬가 보인다" text="고양이 사진의 스펙트럼(로그). 가운데가 낮은 주파수이다." %}

채워진 값이 맞는지는 원본과 비교해야 안다. $$\vert H\vert\lt0.02$$인 계수(전체의 26%)만 모아서 원본과의 상관계수를 구했다. 괄호는 원본에 대한 에너지의 비율이다.

| | 고양이 | 나무 |
|---|---:|---:|
| Wiener filter | 0.05 (0.00) | 0.06 (0.00) |
| Total variation | 0.82 (0.89) | 0.42 (0.15) |
| BM3D | 0.89 (0.81) | 0.43 (0.17) |
| DRUNet | 0.90 (0.80) | 0.47 (0.18) |

고양이 사진에서는 지워진 주파수도 대부분 맞게 복원되었다. 에지의 위치와 높이를 남은 주파수로 알 수 있으면, 에지가 가진 나머지 주파수도 정해지기 때문이다. 나무의 잔가지는 그렇지 않아서 에너지의 18%만 채워졌다. 모델이 좋아도 측정에 없는 무늬를 알아낼 수는 없다.

## 가중치가 정해지는 조건

$$x$$를 구하는 단계는 흐려진 주파수를 키우면서 잡음도 함께 키운다. 주파수마다 남는 잡음의 표준편차는 다음과 같다.

$$\frac{\vert H\vert}{\vert H\vert^2+\alpha}\,\sigma\ \le\ \frac{\sigma}{2\sqrt\alpha}=\frac{s}{2\sqrt\lambda}$$

$$\vert H\vert=\sqrt\alpha$$일 때 가장 크다. $$\lambda=1/4$$이면 어느 주파수에서도 잡음이 $$s$$를 넘지 않는다. 그보다 작으면 일부 주파수의 잡음이 denoiser가 가정한 세기보다 커진다. 지워지지 않은 잡음은 다음 단계에서 더 커진다. DRUNet으로 $$\lambda$$를 바꿔 가며 확인했다.

| $$\lambda$$ | 가장 큰 잡음 | 고양이 | 나무 |
|---:|---:|---:|---:|
| 0.03 | $$2.89s$$ | 10.3 | 9.1 |
| 0.1 | $$1.58s$$ | 17.7 | 17.6 |
| 0.16 | $$1.25s$$ | 41.3 | 33.4 |
| 0.25 | $$1.00s$$ | 41.1 | 33.2 |
| 0.6 | $$0.65s$$ | 39.8 | 32.2 |

0.1에서는 여덟 번 만에 입력보다 훨씬 나빠졌다. 가장 큰 잡음이 $$s$$인 주파수는 일부이고 전체 평균은 더 작아서 0.16까지는 괜찮았다. DRUNet 논문은 검증 데이터로 찾은 범위가 0.19~0.55라고 적고 0.23을 썼다. 위 식으로는 $$1.15s$$에서 $$0.67s$$까지이다.

$$s$$를 줄여 가는 이유도 같은 방법으로 볼 수 있다. 각 반복에서 denoiser에 들어간 영상이 원본과 실제로 얼마나 다른지 쟀다.

{% include plot.html src="plug-and-play/level" w=736 h=300 mw=350 mh=560 alt="49에서 2로 줄인 세기와 입력의 실제 오차가 나란히 줄어든다. PSNR은 세기를 줄일 때 여덟 번 만에 41 dB가 되고, 8로 고정하면 16번에 40 dB, 3으로 고정하면 37 dB이다" text="고양이 사진에 DRUNet을 넣은 결과이다." %}

줄여 가면 일곱 번째까지 실제 오차가 denoiser에 알려 준 세기의 58~79%를 유지하며 함께 줄었다. 처음부터 3으로 고정하면 흐림으로 생긴 큰 오차를 잡음으로 보지 않아 조금씩만 고친다. 30으로 고정하면 다섯 번 안에 멈추지만 32.5 dB에 그친다.

## Denoiser에 대응하는 식이 있을까

$$R$$이 있다면 $$z=D(x)$$에서 미분이 0이어야 한다.

$$x=z+s^2\nabla R(z)$$

$$D$$의 역함수가 $$\frac12\Vert z\Vert^2+s^2R(z)$$의 기울기라는 뜻이다. 기울기를 한 번 더 미분한 행렬은 대칭이므로 $$D$$의 야코비안도 대칭이다.

$$J=\frac{\partial D}{\partial x}=(I+s^2\nabla^2R)^{-1}$$

$$R$$이 볼록하면 고윳값은 0과 1 사이에 있다. 거꾸로 $$J$$가 대칭이 아니면 그 denoiser는 어떤 $$R$$도 최소화하지 않는다. 고양이와 나무에서 24×24 영역을 잘라 잡음 20을 더하고 $$576\times576$$ 야코비안을 직접 구했다. 비대칭은 $$\Vert J-J^{\mathsf T}\Vert/(2\Vert J\Vert)$$로 계산했고, 무작위 행렬이면 0.71이 된다.

| | 비대칭 | 가장 큰 특잇값 |
|---|---:|---:|
| Gaussian filter | 0 | 1.00 |
| Bilateral filter | 0.11, 0.10 | 1.04, 1.88 |
| Non-local means | 0.37, 0.38 | 1.42, 2.58 |
| DRUNet | 0.10, 0.16 | 1.20, 2.34 |

[Non-local means](/영상처리/2023/12/02/Non-Local-Means/)는 가중치의 합을 화소마다 1로 나눈다. 비슷한 patch가 많은 화소와 적은 화소가 서로에게 주는 가중치가 달라져서 대칭이 깨진다. 특잇값이 1보다 크면 입력의 차이를 키우는 방향이 있다는 뜻이다. 이런 denoiser를 넣은 반복은 최소화하는 식이 없으므로, 식의 값을 보고 멈출 수 없고 수렴도 보장되지 않는다. Ryu 등은 $$D(x)-x$$가 입력의 차이를 크게 키우지 않도록 학습을 제한하면 수렴한다는 것을 증명했는데, 데이터 항이 강하게 볼록할 때의 결과이다. 여기처럼 $$H$$가 0이 되는 주파수가 있으면 그 조건에 맞지 않는다. 그래서 반복 횟수를 정해 두고 쓴다.

## 제곱 오차로 학습한 denoiser

신경망의 비대칭이 작은 데는 이유가 있다. 제곱 오차를 가장 작게 하는 출력은 조건부 평균 $$\mathbb E[x\vert v]$$이다. 원본의 분포가 $$p(x)$$이고 $$v$$가 잡음이 더해진 입력이면, $$v$$의 분포는 $$p$$를 $$s$$만큼 흐린 것이다.

$$p_s(v)=\int p(x)\,\mathcal N(v;x,s^2I)\,dx$$

$$v$$로 미분하면 정규분포에서 $$(x-v)/s^2$$가 나온다.

$$\nabla p_s(v)=\int p(x)\,\frac{x-v}{s^2}\,\mathcal N(v;x,s^2I)\,dx$$

양변을 $$p_s(v)$$로 나누면 오른쪽이 조건부 평균이 된다.

$$\mathbb E[x\vert v]=v+s^2\nabla\log p_s(v)$$

Tweedie의 식이라고 부르는 결과이다. Denoiser가 바꾼 양은 흐린 분포의 로그를 미분한 값에 비례하고, 영상을 확률이 높은 쪽으로 옮긴다. Diffusion 모델이 학습하는 것도 이 값이다. 한 번 더 미분하면 야코비안이 나온다.

$$J=\frac1{s^2}\,\mathrm{Cov}(x\vert v)$$

공분산이므로 대칭이고 고윳값이 음수가 아니다. 다만 1보다 클 수는 있다. 에지가 여기에 있는지 옆에 있는지 확실하지 않으면 원본의 후보가 두 무리로 나뉘어 공분산이 $$s^2$$보다 커진다. 위의 표에서 DRUNet은 비대칭이 0.10과 0.16이고 대칭 부분의 고윳값이 -0.02보다 작아지지 않아서 이 성질에 가까웠다.

대각 성분의 합을 구하면 남은 오차가 된다.

$$\mathbb E\bigl[\Vert x-D(v)\Vert^2\,\vert\,v\bigr]=s^2\,\mathrm{tr}\,J$$

$$\mathrm{tr}\,J$$는 ±1을 무작위로 뽑은 $$q$$로 $$q^{\mathsf T}Jq$$를 계산하면 되고, denoiser를 두 번 더 실행하면 구할 수 있다. 원본을 쓰지 않고 예측한 오차를 실제와 비교했다.

| 잡음 | DRUNet 실제 | 예측 | BM3D 실제 | 예측 |
|---:|---:|---:|---:|---:|
| 5 | 1.36 | 1.28 | 1.44 | 1.61 |
| 20 | 2.79 | 2.75 | 3.32 | 4.45 |
| 50 | 4.47 | 4.56 | 5.82 | 9.18 |

고양이 사진의 RMS 오차이다. 나무에서는 DRUNet이 1.55, 4.09, 6.70이고 예측은 1.49, 3.97, 5.81이었다. 조건부 평균을 구하도록 만들지 않은 BM3D에서는 잘 맞지 않았다. 신경망으로 잡음을 지울 때 이 값을 위치별로 구하면 어느 부분이 불확실한지 정답 없이 표시할 수 있다.

## 구현

Denoiser를 함수로 받는다. 세기를 입력으로 받는 함수이면 바꿔 넣을 수 있다.

```python
import cv2
import numpy as np
from skimage.restoration import denoise_nl_means, denoise_tv_chambolle


def disk_otf(n, r):
    a = (np.arange(n) + n / 2) % n - n / 2
    k = np.zeros((n, n))
    for dy in np.arange(8) / 8 - 7 / 16:       # 화소 안의 넓이 비율
        for dx in np.arange(8) / 8 - 7 / 16:
            k += (a[:, None] + dy) ** 2 + (a + dx) ** 2 <= r * r
    return np.fft.fft2(k / k.sum())


def plug_and_play(y, H, sigma, denoise, count=8, start=49, lam=0.25):
    """y = h * x + 잡음(sigma)을 복원한다. denoise(v, s)는 아무 함수나 된다"""
    Y = np.fft.fft2(y)
    z = y
    for s in np.geomspace(start, sigma, count):
        a = lam * sigma ** 2 / s ** 2
        V = (H.conj() * Y + a * np.fft.fft2(z)) / (np.abs(H) ** 2 + a)
        z = denoise(np.fft.ifft2(V).real, s)
    return z


def tv(v, s):
    return denoise_tv_chambolle(v, weight=0.7 * s, eps=1e-5, max_num_iter=200)


def nlm(v, s):
    return denoise_nl_means(v, patch_size=7, patch_distance=9, h=0.6 * s,
                            sigma=s, fast_mode=True)


def psnr(a, b):
    return 10 * np.log10(255 ** 2 / np.mean((a - b) ** 2))


x = cv2.imread("cat.webp", 0)[190:510, 330:650].astype(np.float64)
H = disk_otf(320, 4)
rng = np.random.default_rng(0)
y = np.fft.ifft2(H * np.fft.fft2(x)).real + rng.normal(0, 2, x.shape)
print(f"입력 {psnr(y, x):.1f} dB")
for name, denoise in (("TV", tv), ("NLM", nlm)):
    z = plug_and_play(y, H, 2, denoise)
    print(f"{name} {psnr(z, x):.1f} dB")
```

```
입력 31.8 dB
TV 38.6 dB
NLM 39.5 dB
```

## 사용할 때 주의할 점

같은 신경망으로 다른 문제도 풀 수 있다. 화소의 80%를 지우고 $$x$$를 구하는 단계만 "남은 화소는 측정값을 쓴다"로 바꾸면, 24번 반복해서 고양이는 33.3에서 39.2 dB, 나무는 30.7에서 31.0 dB가 되었다. 33.3과 30.7은 주변 화소를 거리로 가중 평균해 채운 값이다.

반대로 $$H$$가 틀리면 좋은 denoiser도 소용이 없다. 반지름 4인 흐림을 다른 값으로 가정하고 non-local means를 넣어 복원했다.

| 가정한 반지름 | 고양이 | 나무 |
|---:|---:|---:|
| 3 | 34.4 | 30.3 |
| 3.5 | 38.0 | 31.6 |
| 4 | 39.5 | 32.7 |
| 4.5 | 38.7 | 31.4 |
| 5 | 34.3 | 28.3 |

1픽셀 크게 잡으면 나무 사진은 입력(29.6 dB)보다 나빠지고, 같은 조건의 Wiener filter(30.3 dB)보다도 낮다. 측정값을 맞추는 단계가 틀린 에지를 만들면 denoiser는 그것을 잡음이 아니라 구조로 보고 남긴다. 실제 카메라에서는 denoiser를 고르는 것보다 PSF를 정확히 재는 일이 먼저이다.

신경망을 고를 때는 잡음 세기를 입력으로 받는 모델인지 확인해야 한다. 세기를 스스로 추정하는 blind 모델에는 $$s$$를 지정할 수 없다.

## 정리

복원 식을 두 단계로 나누면 영상의 성질을 담당하는 부분이 잡음 제거로 바뀌고, 여기에 아무 denoiser나 넣을 수 있다. 선형 필터를 넣으면 Wiener filter가 되고, 잡음을 잘 지우는 denoiser를 넣을수록 복원 결과도 좋았다. 측정값을 맞추는 단계에서 커지는 잡음은 $$s/(2\sqrt\lambda)$$로 계산되므로 $$\lambda$$를 0.25 근처에서 시작하면 된다. 제곱 오차로 학습한 신경망은 확률분포의 기울기를 구하는 함수로 볼 수 있고, 자기 오차를 예측하는 데도 쓸 수 있다.

## 참고 문헌

- S. V. Venkatakrishnan, C. A. Bouman, B. Wohlberg, Plug-and-Play Priors for Model Based Reconstruction, IEEE GlobalSIP, 945-948, 2013
- K. Zhang, Y. Li, W. Zuo, L. Zhang, L. Van Gool, R. Timofte, Plug-and-Play Image Restoration with Deep Denoiser Prior, IEEE Transactions on Pattern Analysis and Machine Intelligence 44(10), 6360-6376, 2022
- B. Efron, Tweedie's Formula and Selection Bias, Journal of the American Statistical Association 106(496), 1602-1614, 2011
- E. K. Ryu, J. Liu, S. Wang, X. Chen, Z. Wang, W. Yin, Plug-and-Play Methods Provably Converge with Properly Trained Denoisers, ICML, 2019
