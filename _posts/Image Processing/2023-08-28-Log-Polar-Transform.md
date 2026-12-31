---
layout: post
title: "[영상처리] Log-polar 변환과 영상 정합"
date: 2023-08-28 21:09:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Frequency Analysis
  - Log-Polar Transform
  - Image Registration
  - Phase Correlation
excerpt: "회전과 확대를 이동으로 바꾸는 log-polar 좌표를 복소수의 로그로 유도하고, 진폭 스펙트럼과 위상 상관으로 두 영상의 각도, 배율, 이동을 구했다. 창 함수와 보간이 만드는 오류를 확인하고 쓸 수 있는 범위를 쟀다."
math: true
---

## 소개

[위상 상관](/영상처리/2023/02/18/Convolution-Theorem/)은 두 영상이 얼마나 이동했는지를 FFT 세 번으로 구한다. 하지만 영상이 회전하거나 확대되면 정점이 나오지 않는다. [ZNCC](/영상처리/2023/08/20/Template-Matching/)도 15° 회전에서 절반 가까이 틀렸다. 각도와 배율을 조금씩 바꾸며 모두 비교할 수도 있지만, 좌표를 바꾸면 회전과 확대도 이동이 되므로 같은 방법을 그대로 쓸 수 있다.

{% include plot.html src="logpolar/hook" w=736 h=215 mw=350 mh=400 alt="고양이 사진과 45도 회전하고 1.35배 확대한 사진, 두 사진의 log-polar 영상. log-polar 영상에서는 눈의 위치가 가로와 세로로 이동했을 뿐 모양은 같다" text="log-polar 영상의 가로축은 중심까지 거리의 로그, 세로축은 각도이다. 주황 원은 네 장에서 모두 같은 눈동자를 표시한다." %}

정리한 내용은 다음과 같다.

1. 극좌표의 반지름에 로그를 취하면 중심에 대한 회전과 확대가 세로와 가로 이동이 된다. 이런 성질을 갖는 반지름의 함수는 로그뿐이다.
2. 중심을 2픽셀만 잘못 잡아도 성공률이 69%로 떨어진다. 중심을 모르면 이동에 영향을 받지 않는 진폭 스펙트럼을 쓴다.
3. 창 함수를 곱하지 않으면 100쌍 중 18쌍만 맞았고, 틀린 것은 거의 모두 0°나 90°로 나왔다. Hann window를 곱하면 92쌍이 맞았다.
4. 진폭에 로그를 취하면 bilinear 보간이 남기는 무늬 때문에 다시 0°와 90°가 나온다. 영상의 내용과 관계없는 무늬라 잡음 두 장으로도 확인할 수 있었다.

## 회전과 확대를 이동으로

영상의 점을 복소수 $$z=x+iy=re^{i\theta}$$로 쓴다. 원점을 중심으로 $$\varphi$$만큼 회전하고 $$s$$배 확대하는 것은 $$se^{i\varphi}$$를 곱하는 것이고, 로그를 취하면 곱셈이 덧셈이 된다.

$$\begin{aligned}\log z&=\ln r+i\theta\\[4pt]\log(se^{i\varphi}z)&=(\ln r+\ln s)+i(\theta+\varphi)\end{aligned}$$

가로축을 $$\rho=\ln r$$, 세로축을 $$\theta$$로 두고 다시 표본화한 것이 log-polar 영상이다. 회전하면 세로로 $$\varphi$$, 확대하면 가로로 $$\ln s$$만큼 이동한다.

반지름에 로그가 아닌 함수 $$u(r)$$를 써도 되는지 따져 봤다. 확대가 이동이 되려면 모든 $$r$$과 $$s$$에서 $$u(sr)=u(r)+h(s)$$여야 한다. 양변을 $$s$$로 미분하고 $$s=1$$을 넣는다.

$$r\,u'(r)=h'(1)\;\Rightarrow\;u(r)=h'(1)\ln r+c$$

배율과 원점을 정하는 상수를 빼면 로그 하나만 남는다.

$$\log z$$의 도함수는 $$1/z$$이다. 작은 영역은 $$1/r$$배가 되고 $$-\theta$$만큼 회전할 뿐이므로, 두 축의 간격을 같게 하면 작은 모양이 찌그러지지 않는다. 대신 배율이 위치마다 다르다. $$dx\,dy=r^2d\rho\,d\theta$$이므로 표본 하나가 담당하는 넓이가 $$r^2$$에 비례한다. 중심에서는 표본이 촘촘하고 바깥에서는 성기다.

아래 코드는 256×256 영상에서 $$\Delta\theta=0.5^\circ$$, $$\Delta\rho=\ln32/256$$을 쓴다. 가장 바깥에서 이웃한 표본의 간격은 $$r\Delta\theta=1.1$$픽셀과 $$r\Delta\rho=1.7$$픽셀이다. 한 칸의 이동이 0.5°와 1.4%에 해당하므로 한 칸보다 작은 이동까지 구해야 쓸 만한 값이 나온다.

## 중심의 오차

이 성질은 회전의 중심이 원점일 때만 성립한다. 중심을 $$\varepsilon$$픽셀 잘못 잡으면 거리가 $$r$$인 점의 각도가 최대 $$\varepsilon/r$$만큼 달라지고, 그 양이 방향마다 다르므로 이동으로 표현되지 않는다.

고양이와 나무 사진에서 자른 256×256 조각 100쌍을 $$\pm180^\circ$$ 회전하고 0.8~1.25배로 확대한 뒤, 중심을 일부러 틀리게 놓고 log-polar 영상의 위상 상관으로 각도와 배율을 구했다. 각도가 2°, 배율이 4% 안이면 맞은 것으로 셌다.

| 중심의 오차 | 맞은 비율 | 각도 오차의 중앙값 |
|---|---|---|
| 0픽셀 | 100% | 0.02° |
| 1픽셀 | 99% | 0.29° |
| 2픽셀 | 69% | 0.68° |
| 4픽셀 | 22% | 1.5° |
| 8픽셀 | 6% | 2.1° |

턴테이블처럼 회전축을 미리 아는 장치라면 영상에 바로 적용하면 된다. 중심을 모르면 다른 방법이 필요하다.

## 진폭 스펙트럼으로 이동 없애기

$$b(\mathbf p)=a(M^{-1}(\mathbf p-\mathbf t))$$로 두 영상을 나타내면 [affine 변환의 푸리에 변환](/영상처리/2023/02/15/2D-Fourier-Transform/)은 다음과 같다.

$$B(\mathbf f)=\vert\det M\vert\,e^{-2\pi i\,\mathbf f\cdot\mathbf t}\,A(M^{\mathsf T}\mathbf f)$$

이동 $$\mathbf t$$는 위상에만 있어서 진폭을 취하면 없어진다. $$M=sR_\varphi$$이면 $$M^{\mathsf T}=sR_{-\varphi}$$이므로 진폭을 log-polar 좌표로 쓴 식은 이렇게 된다.

$$\vert B(\rho,\theta)\vert=s^2\,\vert A(\rho+\ln s,\;\theta-\varphi)\vert$$

진폭 스펙트럼의 중심은 언제나 주파수 0이므로 중심을 찾을 필요가 없다. 회전은 영상과 같은 방향의 이동이고, 확대하면 스펙트럼이 낮은 주파수 쪽으로 옮겨 간다.

실수 영상은 $$\vert A(-\mathbf f)\vert=\vert A(\mathbf f)\vert$$이다. $$\theta$$는 180°까지만 있으면 되고, 그 대신 $$\varphi$$와 $$\varphi+180^\circ$$를 구별하지 못한다. 둘 다 되돌려 본 뒤 원래 영상과 더 잘 맞는 쪽을 골라야 한다. 순서는 다음과 같다.

1. 두 영상에 창 함수를 곱해 진폭 스펙트럼을 구하고 log-polar로 바꾼다.
2. 두 스펙트럼의 위상 상관에서 $$\varphi$$와 $$\ln s$$를 구한다.
3. $$\varphi$$와 $$\varphi+180^\circ$$로 b를 되돌리고 a와 위상 상관을 구해 정점이 높은 쪽을 고른다.
4. 그 정점의 위치가 남은 이동이다.

Casasent와 Psaltis가 1976년에 같은 변환을 광학 장치로 구현했고, Reddy와 Chatterji가 1996년에 FFT와 위상 상관으로 정리했다. $$\rho$$ 방향의 푸리에 변환이 $$r$$에 대한 Mellin 변환과 같아서 Fourier–Mellin 정합이라고도 한다.

$$\int f(e^\rho)\,e^{-ik\rho}\,d\rho=\int_0^\infty f(r)\,r^{-ik-1}\,dr$$

{% include plot.html src="logpolar/reg" w=736 h=500 mw=350 mh=600 alt="기준 영상과 37도 회전하고 1.2배 확대한 영상, 두 영상의 log-polar 스펙트럼, 두 스펙트럼의 위상 상관, 되돌린 영상을 격자무늬로 겹친 결과. 위상 상관의 정점이 하나이고 겹친 영상의 눈과 코가 이어진다" text="b는 a를 37° 회전하고 1.2배 확대해 (14, −9)만큼 옮긴 뒤 대비를 0.7배로 줄이고 잡음을 더한 영상이다. 위상 상관의 정점은 아래로 74칸(37°), 왼쪽으로 14칸(1.21배)에 있다. 마지막 그림은 a와 되돌린 b를 64픽셀 격자로 번갈아 놓은 것이다." %}

## 구현

정점은 한 칸 단위이므로 그 주변에서 다시 정확한 값을 구한다. 이동을 되돌린 뒤 남은 위상에 평면을 맞추는 [최소제곱](/영상처리/2023/02/18/Convolution-Theorem/)을 두 번 쓴다. 한 번은 log-polar 스펙트럼, 한 번은 되돌린 영상에 쓴다.

```python
import cv2
import numpy as np

N, T, R = 256, 360, 256
theta = np.pi * np.arange(T)[:, None] / T
radius = 4 * (N / 8) ** (np.arange(R) / R)
MAP = [(N / 2 + radius * f(theta)).astype(np.float32)
       for f in (np.cos, np.sin)]
WIN = np.outer(*[np.hanning(N + 1)[:N]] * 2)


def spectrum(img):
    """행은 방향, 열은 주파수의 로그인 진폭 스펙트럼"""
    f = np.fft.fftshift(np.fft.fft2((img - img.mean()) * WIN))
    return cv2.remap(np.abs(f).astype(np.float32), *MAP, cv2.INTER_LINEAR)


def peaks(a, b, win, k):
    """위상 상관이 큰 순서로 고른 이동 k개와 상관의 값"""
    c = np.conj(np.fft.fft2(a * win)) * np.fft.fft2(b * win)
    r = np.fft.ifft2(c / (np.abs(c) + 1e-9 * np.abs(c).max())).real
    half, out = np.array(r.shape) // 2, []
    for _ in range(k):
        i = np.array(np.unravel_index(r.argmax(), r.shape))
        out.append(((i + half) % r.shape - half, r.max()))
        r[np.ix_(*[np.arange(j - 3, j + 4) % n
                   for j, n in zip(i, r.shape)])] = -1
    return out


def refine(a, b, win, d):
    """남은 위상에 평면을 맞춰 이동을 소수점까지 구한다"""
    v = np.fft.fftfreq(a.shape[0])[:, None]
    u = np.fft.fftfreq(a.shape[1])[None]
    k = (np.hypot(u, v) < 0.2) & (np.hypot(u, v) > 0)
    x = np.stack([(v + 0 * u)[k], (u + 0 * v)[k]], 1)
    fa, fb = np.fft.fft2((a - a.mean()) * win), np.fft.fft2(b - b.mean())
    d = np.array(d, float)
    for _ in range(3):
        s = np.fft.ifft2(fb * np.exp(2j * np.pi * (v * d[0] + u * d[1])))
        c = (np.conj(fa) * np.fft.fft2(s.real * win))[k]
        xw = x * np.abs(c)[:, None]
        d -= np.linalg.solve(xw.T @ x, xw.T @ np.angle(c)) / (2 * np.pi)
    return d


def undo(img, deg, s):
    """영상의 중심을 기준으로 한 회전과 배율을 되돌린다"""
    c, q = s * np.cos(np.deg2rad(deg)), s * np.sin(np.deg2rad(deg))
    m = np.array([[c, -q], [q, c]])
    m = np.column_stack([m, N / 2 * (1 - m.sum(1))])
    return cv2.warpAffine(img, m, (N, N), borderMode=cv2.BORDER_REFLECT_101,
                          flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP)


def register(a, b, k=5):
    """a를 회전하고 확대한 뒤 이동하면 b가 되는 각도, 배율, 이동"""
    a, b = a - a.mean(), b - b.mean()
    sa, sb, win = spectrum(a), spectrum(b), np.hanning(R)[None]
    best = (-1,)
    for d, _ in peaks(sa, sb, win, k):
        for flip in (0, T):
            t = (d[0] + flip) * 180 / T, (8 / N) ** (d[1] / R)
            move, score = peaks(a, undo(b, *t), WIN, 1)[0]
            best = max(best, (score, flip, tuple(d)))
    la, lb = (np.log1p(s) - np.log1p(s).mean(0) for s in (sa, sb))
    d = refine(la, lb, win, best[2])
    t = (d[0] + best[1]) * 180 / T, (8 / N) ** (d[1] / R)
    c = undo(b, *t)
    y, x = refine(a, c, WIN, peaks(a, c, WIN, 1)[0][0])
    z = t[1] * np.exp(1j * np.deg2rad(t[0])) * (x + 1j * y)
    return *t, (z.real, z.imag)


cat = cv2.imread("cat.webp", 0).astype(np.float32)
cx, cy = 530, 390
a = cat[cy - N // 2:cy + N // 2, cx - N // 2:cx + N // 2]
m = cv2.getRotationMatrix2D((cx, cy), -37, 1.2)
m[:, 2] += N / 2 + 14 - cx, N / 2 - 9 - cy
b = 0.7 * cv2.warpAffine(cat, m, (N, N), flags=cv2.INTER_CUBIC) + 20
b += np.random.default_rng(0).normal(0, 3, b.shape).astype(np.float32)

deg, s, (tx, ty) = register(a, b)
print(f"각도 {deg:.2f}, 배율 {s:.4f}, 이동 ({tx:.2f}, {ty:.2f})")
```

```
각도 36.97, 배율 1.2014, 이동 (14.11, -9.03)
```

각도는 0.03°, 배율은 0.12%, 이동은 0.1픽셀 정도 다르게 나왔다. 스레드 하나로 한 쌍에 0.1초가 걸린다.

가장 높은 정점 하나만 보지 않고 다섯 개를 후보로 두었다. 180° 때문에 어차피 영상을 되돌려 비교해야 하므로 후보를 늘려도 코드는 그대로이고, 100쌍 중 맞은 것이 92쌍에서 96쌍으로 늘었다.

평면을 맞출 때는 진폭의 로그에서 방향에 대한 평균을 뺀 값을 썼다. 식의 $$s^2$$은 로그를 취하면 상수가 되어 평균과 함께 없어진다. 주파수가 높아질수록 진폭이 줄어드는 경향은 $$\rho$$만의 함수라서 두 스펙트럼에 공통으로 남는데, 이것도 방향에 대한 평균을 빼면 사라진다.

## 창 함수와 보간이 만드는 정점

정점을 찾을 때는 로그를 쓰지 않았다. 창 함수와 진폭의 형태를 바꾸면서 후보 하나만으로 맞힌 수를 세어 보니 이유가 분명했다. 100쌍의 조건은 앞과 같고, ±25픽셀의 이동과 표준편차 3인 잡음을 더했다.

| 창 함수 | 진폭 | 진폭의 로그 |
|---|---|---|
| 없음 | 18 | 38 |
| 가로세로 Hann | 92 | 71 |
| 원형 Hann | 86 | 69 |

창을 곱하지 않으면 조각의 왼쪽 끝과 오른쪽 끝, 위쪽 끝과 아래쪽 끝의 밝기 차이가 스펙트럼에 십자 모양을 만든다. 사진이 회전해도 자르는 틀은 그대로이므로 십자는 회전하지 않는다. 두 스펙트럼에 같은 십자가 있으니 위상 상관은 0°를 답으로 내고, 십자는 90° 회전해도 모양이 같으므로 90°도 나온다. 틀린 82쌍 중 80쌍이 0°나 90°에서 1° 안쪽이었다.

Hann window를 곱하면 십자가 거의 없어진다. 그런데 로그를 취하면 창을 곱했어도 틀린 29쌍 중 28쌍이 다시 0°나 90°였고, 십자를 만들지 않는 원형 창에서도 마찬가지였다.

원인은 보간이었다. log-polar로 바꿀 때 격자점과 겹치는 표본은 값 하나를 그대로 읽고, 격자점 사이의 표본은 네 값을 평균한다. 잡음이 있는 진폭에 로그를 취하면 평균을 많이 한 곳일수록 기댓값이 커지므로, 영상과 관계없이 늘 같은 자리에 같은 무늬가 생긴다. $$\theta$$가 0°와 90°인 행은 모든 표본이 격자선 위에 있어서 차이가 가장 크다.

서로 관계없는 잡음 영상 두 장을 만들어 확인했다. 로그 진폭의 위상 상관은 40번 중 39번 0°나 90°에 정점이 있었다. 잡음 300장으로 구한 평균 무늬를 빼면 1번으로 줄었다. 무늬의 표준편차는 0.03으로 스펙트럼 한 장의 표준편차 0.47보다 훨씬 작지만, 위상 상관은 모든 주파수의 크기를 1로 맞추므로 이렇게 약한 공통 성분도 정점이 된다.

## 사용할 수 있는 범위

같은 코드로 배율과 이동을 하나씩 바꾸면서 100쌍을 다시 계산했다. 각도는 모두 $$\pm180^\circ$$에서 무작위로 정했다.

{% include plot.html src="logpolar/lim" w=736 h=255 mw=350 mh=440 alt="배율과 이동에 따른 성공률. 배율은 0.7에서 1.25 사이, 이동은 40픽셀까지 90% 안팎이고 그 밖에서는 빠르게 떨어진다" text="256×256 조각 100쌍씩 측정했다. 배율을 바꿀 때는 이동을 0으로, 이동을 바꿀 때는 배율을 1로 두었다." %}

배율은 0.7~1.25, 이동은 영상 폭의 15% 정도까지 90% 안팎이 맞았다. 진폭 스펙트럼이 이동에 영향을 받지 않는 것은 두 영상에 같은 내용이 모두 들어 있을 때뿐이다. 128픽셀을 옮기면 겹치는 넓이가 절반 이하이고, Hann window를 곱하면 겹친 부분의 대부분이 가장자리로 밀려 작은 값만 남는다.

확대가 축소보다 먼저 나빠진다. 2배로 확대한 영상에는 나이퀴스트 주파수의 절반보다 높은 성분이 없어서 비교할 수 있는 대역이 줄어들기 때문으로 보인다. 배율의 범위가 더 넓으면 [피라미드](/영상처리/2023/07/12/Image-Pyramid/)로 크기가 다른 영상을 몇 장 만들어 각각 비교하면 된다.

배율 0.8~1.25와 ±25픽셀 이동을 함께 준 100쌍 가운데 맞은 96쌍의 오차는 각도 rms 0.20°, 배율 0.4%였다. 조각의 모서리에서 위치 오차로 바꾸면 중앙값이 0.54픽셀이다. 두 영상을 겹쳐 볼 때는 충분하지만, 빼서 차이를 찾으려면 이 값에서 시작해 화소 값의 차이를 직접 줄이는 계산으로 한 번 더 맞춰야 한다.

## CNN에 log-polar 입력을 쓸 때

합성곱은 이동에 대해서만 등변이다. 입력을 log-polar로 바꾸면 회전과 확대가 이동이 되므로 같은 합성곱이 회전과 확대에 등변인 연산이 된다. Polar Transformer Networks가 이 방법을 쓴다. 작은 fully convolutional network가 만든 heatmap의 무게중심을 원점으로 잡고, 그 점을 기준으로 log-polar 변환을 한 뒤 분류한다. 앞의 표에서 본 것처럼 중심이 어긋나면 이동으로 바뀌지 않으므로 원점을 찾는 부분이 필요하다.

padding도 바꿔야 한다. 세로축은 각도라서 맨 위와 맨 아래가 이어져 있는데, 0으로 채우면 이어진 곳이 끊긴다. 가중치가 난수인 3×3 합성곱 여섯 층에 고양이 사진과 45° 회전한 사진의 log-polar 영상을 넣고, 한쪽 출력을 이동해 비교했다. 출력의 차이는 각도 방향을 순환 padding으로 채우면 1.1%, 0으로 채우면 21.5%였다. 입력의 보간 오차가 0.4%이므로 순환 padding에서는 등변성이 거의 그대로 유지된다. 논문에서도 순환 padding을 빼면 회전한 MNIST의 오류율이 1.12%에서 1.31%로 올라간다.

## 정리

회전과 확대는 복소수의 곱이고, 로그를 취하면 이동이 된다. 중심을 모를 때는 진폭 스펙트럼이 이동을 없애 주므로 각도와 배율을 먼저 구하고 이동을 나중에 구한다. 좌표 변환 자체는 간단하지만 실제 성공률은 창 함수와 보간에 따라 크게 달랐다. 위상 상관은 크기를 버리기 때문에 두 영상에 공통으로 들어간 약한 무늬에도 반응한다. 결과가 0°나 90°로 자주 나온다면 영상보다 전처리를 먼저 확인하는 것이 좋다.

## 참고 문헌

- D. Casasent, D. Psaltis, "Position, rotation, and scale invariant optical correlation", Applied Optics 15(7), 1795-1799, 1976.
- B. S. Reddy, B. N. Chatterji, "An FFT-based technique for translation, rotation, and scale-invariant image registration", IEEE Transactions on Image Processing 5(8), 1266-1271, 1996.
- C. Esteves, C. Allen-Blanchette, X. Zhou, K. Daniilidis, "Polar Transformer Networks", ICLR 2018. [arXiv:1709.01889](https://arxiv.org/abs/1709.01889)
