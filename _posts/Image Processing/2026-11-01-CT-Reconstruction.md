---
layout: post
title: "[영상처리] CT 영상 재구성"
date: 2026-11-01 11:38:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Frequency Analysis
  - CT
  - Radon Transform
  - Filtered Back-Projection
excerpt: "여러 방향에서 촬영한 투영으로 단면을 구하는 필터 역투영을 유도했다. 투영의 푸리에 변환은 단면의 2차원 푸리에 변환을 지나는 직선 위의 값이다. 필터를 주파수에서 바로 만들면 영상이 어두워지고, 검출기 한 칸의 오차는 링이 된다. 필요한 각도의 수와 잡음의 크기도 계산했다."
math: true
---

CT는 물체를 돌려 가며 X선으로 촬영하고 단면을 계산한다. 촬영한 값 하나는 광선이 지나간 길에 있는 값을 모두 더한 것이다. 이 합을 여러 각도에서 모으면 단면을 구할 수 있다.

{% include plot.html src="ct-reconstruction/hook" w=736 h=212 mw=350 mh=372 alt="고양이 사진을 단면으로 두었을 때의 투영과 역투영, 필터 역투영" text="고양이 사진을 단면이라고 두고 402개 각도에서 투영했다. 투영은 세로가 각도, 가로가 검출기의 위치다." %}

투영한 값을 지나온 길에 그대로 다시 더하면 흐린 영상이 나온다. 더하기 전에 필터를 한 번 적용하면 원래 단면이 나온다. 이 글에서 구한 내용은 다음과 같다.

1. 투영의 1차원 푸리에 변환은 단면의 2차원 푸리에 변환에서 같은 각도의 직선 위에 있는 값이다.
2. 역투영만 하면 단면이 $$1/r$$ 모양으로 흐려진다. 이것을 되돌리는 필터가 $$\vert\rho\vert$$다.
3. 한 변이 $$n$$화소이면 각도가 $$\pi n/2$$개쯤 필요하다. $$n=256$$이면 402개다.
4. 투영에 생긴 오차는 정해진 식대로 영상에 나타난다. 검출기 한 칸이 틀리면 링이 되고, 중심에 가까울수록 진하다.

## 투영과 Fourier slice theorem

세기가 $$N_0$$인 X선이 물체를 지나면 흡수 계수 $$f$$를 따라 줄어든다. 검출된 세기 $$N$$의 로그를 구하면 합이 남는다.

$$ p = -\log\frac{N}{N_0} = \int f\,ds $$

각도 $$\theta$$에서 검출기의 위치 $$t$$로 들어오는 광선은 $$x\cos\theta+y\sin\theta = t$$인 직선이다. 이 직선 위의 합을 $$p_\theta(t)$$라고 쓴다. 이 함수를 $$t$$에 대해 푸리에 변환한다. 직선을 따라 더한 뒤 $$t$$로 적분하는 것은 평면 전체를 적분하는 것과 같다. 아래에서 $$t$$는 $$x\cos\theta+y\sin\theta$$다.

$$ \begin{aligned} P_\theta(\rho) &= \int p_\theta(t)\,e^{-j2\pi\rho t}dt \\[4pt] &= \iint f(x,y)\,e^{-j2\pi\rho t}dx\,dy \\[4pt] &= F(\rho\cos\theta,\ \rho\sin\theta) \end{aligned} \tag{1} $$

오른쪽은 [2차원 푸리에 변환](/영상처리/2023/02/15/2D-Fourier-Transform/) $$F$$에서 원점을 지나고 각도가 $$\theta$$인 직선 위의 값이다. 각도를 바꾸며 모으면 $$F$$ 전체를 알 수 있다.

## 필터 역투영

$$F$$의 역변환을 극좌표로 쓴다. 넓이 요소가 $$\rho\,d\rho\,d\theta$$이므로 $$\rho$$가 곱해진다. 여기에서도 $$t = x\cos\theta+y\sin\theta$$다. 각도 $$\theta+\pi$$는 $$\rho$$의 부호를 바꾼 것과 같아서 각도의 범위를 절반으로 줄일 수 있다.

$$ \begin{aligned} f(x,y) &= \int_0^\pi q_\theta(t)\,d\theta \\[4pt] q_\theta(t) &= \int_{-\infty}^{\infty}\vert\rho\vert\,P_\theta(\rho)\,e^{j2\pi\rho t}d\rho \end{aligned} \tag{2} $$

투영마다 $$\vert\rho\vert$$를 곱하는 필터를 적용하고, 결과를 광선이 지나온 길에 다시 더하면 된다. 이 방법을 필터 역투영(filtered back-projection)이라고 한다.

필터가 없으면 스펙트럼이 $$F/\vert\rho\vert$$가 된다. $$1/\vert\rho\vert$$의 2차원 역변환은 $$1/r$$이므로 단면과 $$1/r$$의 합성곱이 나온다. 점 하나를 투영했다가 역투영하면 거리 10화소에서 0.103, 40화소에서 0.0256으로 $$1/r$$과 4% 안에서 같다. 천천히 줄어드는 함수라서 첫 그림의 역투영처럼 윤곽이 거의 보이지 않는다.

### 필터의 계수

검출기의 간격을 1이라고 하면 주파수는 1/2까지만 있다. $$\vert\rho\vert$$를 이 범위에서 역변환하면 계수가 나온다 (Ramachandran과 Lakshminarayanan, 1971).

$$ \begin{aligned} h[n] &= \int_{-1/2}^{1/2}\vert\rho\vert\,e^{j2\pi\rho n}d\rho \\[4pt] &= \begin{cases} 1/4, & n=0 \\ -1/(\pi n)^2, & n\text{이 홀수} \\ 0, & \text{나머지} \end{cases} \end{aligned} \tag{3} $$

FFT를 쓸 때는 이 계수를 필요한 길이만큼 자르고 변환한다. 주파수에서 $$\vert\rho\vert$$를 바로 표본화하면 결과가 다르다. 길이 512에서 주파수를 표본화하는 것은 $$h[n]$$을 512마다 반복해 더하는 것과 같다. 0에서 먼 계수는 모두 0이거나 음수이므로 영상이 어두워진다. 402개 각도에서 식 (3)을 쓰면 PSNR이 39.6 dB인데, $$\vert\rho\vert$$를 표본화하면 28.1 dB이고 평균 밝기가 0.038 낮다.

## 필요한 각도의 수

식 (1)의 직선들은 원점에서 멀수록 벌어진다. 가장 높은 주파수 1/2에서 이웃한 두 직선의 간격은 각도가 $$A$$개일 때 $$\pi/2A$$다. 폭이 $$n$$인 물체를 구하려면 [표본화 간격](/영상처리/2023/01/26/Sampling-and-Aliasing/)이 $$1/n$$보다 좁아야 한다.

$$ \frac{\pi}{2A} \le \frac1n \quad\Rightarrow\quad A \ge \frac{\pi n}{2} \tag{4} $$

$$n=256$$이면 402개다. 각도가 180개일 때 38.1 dB이고 402개에서 39.6 dB다. 더 적으면 물체 바깥까지 이어지는 줄무늬가 나타난다.

## 잡음과 링

투영마다 분산이 $$\sigma_p^2$$인 독립 잡음이 있으면 영상의 잡음은 식 (2)를 따라 계산된다. 역투영할 때 이웃한 두 값을 선형 보간하므로 필터의 자기상관이 필요하다.

$$ \begin{aligned} r_0 &= \sum_n h[n]^2 = \int_{-1/2}^{1/2}\rho^2d\rho = \frac{1}{12} \\[4pt] r_1 &= \sum_n h[n]h[n+1] = -\frac{1}{2\pi^2} \end{aligned} $$

보간 위치를 평균하면 분산은 $$\frac23r_0+\frac13r_1 = 0.0387$$배다. 각도 $$A$$개를 더하고 $$\pi/A$$를 곱하므로 다음과 같다.

$$ \sigma_f = \pi\sqrt{\frac{0.0387}{A}}\,\sigma_p = \frac{0.618}{\sqrt A}\,\sigma_p \tag{5} $$

402개에서 재면 0.0313이고 식은 0.0308이다. 적분에 $$\rho^2$$이 있으므로 높은 주파수가 잡음의 대부분을 만든다. 필터를 절반의 주파수에서 자르면 $$r_0$$가 1/8이 된다. 그만큼 흐려지는 대신 잡음이 줄어든다.

X선은 광자의 수를 세는 것이라 $$\sigma_p^2$$이 약 $$1/N$$이다. 투과한 광자가 적은 두꺼운 물체나 금속에서는 잡음이 지수로 커진다.

### 링

검출기 한 칸이 항상 $$\varepsilon$$만큼 틀리면 투영에는 세로줄이 생긴다. 역투영하면 중심에서 그 칸까지의 거리 $$r$$을 반지름으로 하는 원이 된다. 원 위의 점에서는 각도가 $$\theta$$만큼 달라져도 검출기의 위치가 $$r\theta^2/2$$만 움직인다. 그래서 틀린 값이 $$1/\sqrt r$$에 비례하는 각도 동안 겹친다. 식 (3)을 넣어 적분하면 링의 세기는 약 $$0.15\,\varepsilon/\sqrt r$$이다. 반지름 20.5화소에서 0.033, 80.5화소에서 0.015로 식의 0.033, 0.017과 비슷했다.

{% include plot.html src="ct-reconstruction/ring" w=736 h=270 mw=350 mh=142 alt="검출기 12칸이 틀린 투영과 링이 생긴 영상, 보정한 영상" text="검출기 256칸 가운데 12칸에 최댓값의 1~3%인 오차를 넣었다. PSNR은 28.9 dB이고 보정하면 38.6 dB다." %}

투영에서는 거의 보이지 않는 오차가 영상에서는 뚜렷하다. 투영을 각도 방향으로 평균하면 틀린 칸만 이웃과 다르다. 평균에 폭 7의 [median filter](/영상처리/2023/05/19/Median-Filter/)를 적용한 값과의 차이를 빼서 보정했다. 물체에 실제로 원형 구조가 있으면 함께 지워질 수 있다.

## 각도가 적을 때

촬영 시간을 줄이려고 각도를 줄이면 식 (4)를 만족하지 못한다. 이때는 투영을 행렬 $$M$$으로 쓰고 $$Mf = p$$를 반복해서 푼다. $$M$$의 행과 열의 합으로 나누어 고치는 방법이 SIRT다 (Gilbert, 1972).

$$ f \leftarrow f + C\,M^{T}R\,(p-Mf) \tag{6} $$

$$R$$과 $$C$$는 행의 합과 열의 합의 역수를 대각선에 놓은 행렬이다. 가중 최소제곱을 경사 하강법으로 푸는 것과 같다. 측정하지 않은 주파수는 정해지지 않으므로 영상에 대한 가정이 필요하다. [Total variation](/영상처리/2024/01/09/Total-Variation/)을 더해 [FISTA](/영상처리/2024/01/19/ISTA-and-FISTA/)로 풀면 평평한 영역이 많은 단면에 잘 맞는다 (Sidky와 Pan, 2008).

{% include plot.html src="ct-reconstruction/few" w=736 h=270 mw=350 mh=142 alt="각도 30개로 구한 세 가지 결과" text="각도 30개. PSNR은 22.7 dB, 28.0 dB, 32.4 dB다." %}

{% include plot.html src="ct-reconstruction/views" w=736 h=290 mw=350 mh=310 alt="각도의 수에 따른 PSNR" text="잡음이 없는 투영에서 비교했다. SIRT는 200번 반복했고, TV의 가중치는 각도의 수마다 가장 좋은 값을 골랐다." %}

TV는 각도 60개로 38.7 dB를 얻었다. 필터 역투영이 180개에서 얻은 값보다 높다. 대신 털처럼 약한 무늬가 평평하게 뭉개진다. 작은 결함을 찾는 검사에서는 이런 무늬가 필요할 수 있으므로 PSNR만으로 방법을 고르면 안 된다.

## 코드

```python
import cv2
import numpy as np


def radon(f, angles):
    """영상을 돌려 세로로 더한다."""
    n = len(f)
    c = (n - 1) / 2
    P = []
    for a in angles:
        M = cv2.getRotationMatrix2D((c, c), np.degrees(a), 1)
        P.append(cv2.warpAffine(f, M, (n, n)).sum(0))
    return np.array(P)


def ramp(m):
    """식 (3)의 계수를 FFT한 필터를 반환한다."""
    k = np.abs(np.fft.fftfreq(m, 1 / m)).astype(int)
    h = np.where(k % 2, -1 / (np.pi * np.maximum(k, 1))**2, 0)
    h[0] = 1 / 4
    return np.fft.fft(h).real


def fbp(P, angles, H):
    n = P.shape[1]
    c = (n - 1) / 2
    Q = np.fft.ifft(np.fft.fft(P, len(H)) * H).real[:, :n]
    y, x = np.mgrid[:n, :n] - c
    f = np.zeros((n, n))
    for q, a in zip(Q, angles):
        t = x * np.cos(a) + y * np.sin(a) + c
        f += np.interp(t, np.arange(n), q, left=0, right=0)
    return f * np.pi / len(angles)


n = 256
g = cv2.imread('cat.webp', 0)
g = cv2.resize(g, (n, n), interpolation=cv2.INTER_AREA) / 255
y, x = np.mgrid[:n, :n] - (n - 1) / 2
r = np.hypot(x, y)
g[r > n / 2 - 1] = 0
inside = r < n / 2 - 6


def psnr(f):
    return -10 * np.log10(np.mean((f - g)[inside]**2))


H = ramp(512)
for A in (30, 90, 180, 402):
    angles = np.arange(A) * np.pi / A
    P = radon(g, angles)
    print('각도 %3d개: PSNR %.2f dB' % (A, psnr(fbp(P, angles, H))))

f = fbp(P, angles, np.abs(np.fft.fftfreq(512)))
print('주파수에서 표본화한 필터: PSNR %.2f dB, 밝기 차이 %.4f' % (
    psnr(f), (f - g)[inside].mean()))

e = np.random.default_rng(0).normal(size=P.shape)
s = fbp(e, angles, H)[r < 60].std()
print('투영의 잡음이 1일 때 영상의 잡음 %.4f, 식 %.4f' % (
    s, 0.618 / np.sqrt(A)))
```

```
각도  30개: PSNR 22.70 dB
각도  90개: PSNR 33.11 dB
각도 180개: PSNR 38.14 dB
각도 402개: PSNR 39.60 dB
주파수에서 표본화한 필터: PSNR 28.06 dB, 밝기 차이 -0.0381
투영의 잡음이 1일 때 영상의 잡음 0.0313, 식 0.0308
```

## 모델을 만들 때

각도 30개의 필터 역투영에서 줄무늬를 없애는 작은 CNN을 학습했다. 역투영한 영상을 신경망으로 고치는 구성은 Jin 외(2017)와 같다. COCO 사진 600장을 128×128 단면으로 두었고, 시험에는 Kodak 사진 24장과 고양이 사진을 썼다. 표의 값은 PSNR(dB)이고 seed 두 개의 평균이다.

| 각도 | 필터 역투영 | SIRT | CNN | CNN+SIRT |
|---|---|---|---|---|
| 20 | 20.2 | 24.8 | 23.7 | 25.3 |
| 30 | 23.2 | 26.4 | 26.1 | 27.4 |
| 45 | 26.3 | 28.1 | 26.9 | 29.3 |

CNN의 출력을 다시 투영하면 측정한 투영과 1.0% 다르다. 영상만 보고 고치므로 측정값을 지켜야 한다는 조건이 없다. 출력을 시작값으로 두고 식 (6)을 100번 반복한 것이 마지막 열이다. 투영의 오차가 0.07%로 줄고 PSNR도 가장 높다. 투영으로 정해지는 성분은 측정값에 맞추고, 정해지지 않는 성분은 CNN의 값을 남기기 때문이다. 각도가 학습할 때와 달라져도 순서는 같았다.

다시 투영하는 것은 결과를 확인하는 방법이기도 하다. 투영의 차이가 잡음보다 크면 신경망이 없는 구조를 만들었거나 있는 구조를 지운 것이다.

## 정리

- 투영을 푸리에 변환하면 단면의 푸리에 변환을 직선 위에서 얻는다. 이 직선들의 밀도를 보정하는 것이 $$\vert\rho\vert$$ 필터다.
- 필터는 주파수가 아니라 공간의 계수에서 만든다.
- 각도는 $$\pi n/2$$개쯤 필요하다. 적으면 반복해서 풀고 영상에 대한 가정을 더한다.
- 링은 영상보다 투영에서 고치는 것이 쉽다.

## 참고 문헌

- G. N. Ramachandran, A. V. Lakshminarayanan, "Three-Dimensional Reconstruction from Radiographs and Electron Micrographs: Application of Convolutions Instead of Fourier Transforms", Proceedings of the National Academy of Sciences, vol. 68, no. 9, pp. 2236-2240, 1971.
- P. Gilbert, "Iterative Methods for the Three-Dimensional Reconstruction of an Object from Projections", Journal of Theoretical Biology, vol. 36, no. 1, pp. 105-117, 1972.
- E. Y. Sidky, X. Pan, "Image Reconstruction in Circular Cone-Beam Computed Tomography by Constrained, Total-Variation Minimization", Physics in Medicine and Biology, vol. 53, no. 17, pp. 4777-4807, 2008.
- K. H. Jin, M. T. McCann, E. Froustey, M. Unser, "Deep Convolutional Neural Network for Inverse Problems in Imaging", IEEE Transactions on Image Processing, vol. 26, no. 9, pp. 4509-4522, 2017.
