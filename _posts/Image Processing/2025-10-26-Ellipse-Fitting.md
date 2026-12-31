---
layout: post
title: "[영상처리] 원과 타원 맞춤"
date: 2025-10-26 21:45:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Binary Image
  - Ellipse Fitting
  - Circle Fitting
  - Least Squares
excerpt: "가장자리 점에서 원과 타원의 크기를 재는 최소제곱 방법을 비교하고, 짧은 호에서 반지름이 작게 나오는 이유를 식으로 구한다. 보이는 호의 길이에 따른 오차의 하한, OpenCV의 타원 맞춤 함수가 점의 수에 따라 같은 결과를 내는 문제, 비스듬히 본 원의 중심 오차도 계산한다."
math: true
---

## 소개

구멍이나 동전의 지름을 잴 때, 눈동자나 렌즈의 중심을 찾을 때는 가장자리의 점에 원이나 타원을 맞춘다. [Hough 변환](/영상처리/2025/10/15/Hough-Transform/)은 칸을 나누어 투표하므로 대략의 위치를 찾는 데 쓰고, 정확한 값은 찾은 점에 최소제곱을 적용해 구한다. 점이 원 전체에 고르게 있으면 어떤 방법을 써도 결과가 비슷하다. 일부가 가려져 호만 보일 때는 방법에 따라 반지름이 크게 달라진다.

{% include plot.html src="ellfit/hook" w=736 h=212 mw=350 mh=372 alt="고양이 눈의 홍채에서 찾은 점과 맞춤 결과. 눈꺼풀에 가려 위쪽 점이 없지만 원과 타원이 보이지 않는 부분까지 이어지고, 90도 호만 쓰면 원은 비슷하지만 타원은 절반 크기로 줄어든다" text="고양이의 홍채에서 가장 밝은 고리를 따라 찾은 점(초록)과 맞춘 결과(주황). 위쪽은 눈꺼풀에 가려 있다. 마지막 그림의 파란 타원은 같은 점에 타원을 맞춘 것이다." %}

확인한 내용은 다음과 같다.

1. 가장 간단한 Kåsa 방법은 짧은 호에서 반지름을 작게 추정한다. 이 치우침은 점을 많이 써도 줄지 않는다.
2. 점의 수가 같을 때 보이는 호가 절반이 되면 원의 반지름 오차는 4배, 타원의 긴반지름 오차는 16배가 된다.
3. OpenCV 4.10의 타원 맞춤 함수 세 개는 점이 180개 정도를 넘으면 모두 같은 결과를 낸다. 타원 조건을 쓰는 함수가 보통의 최소제곱으로 바뀌기 때문이다.
4. 비스듬히 본 원에서는 맞춘 타원의 중심이 실제 원의 중심과 다르다.

## 원의 최소제곱

중심이 $$(x_c, y_c)$$이고 반지름이 $$R$$인 원의 방정식을 풀어 쓰면 미지수에 대해 선형인 식이 된다.

$$
\begin{gathered}
x^2+y^2 = 2x_c\,x + 2y_c\,y + c \\[4pt]
c = R^2-x_c^2-y_c^2
\end{gathered}
$$

점마다 이 식을 세워 최소제곱으로 푸는 것이 Kåsa(1976)의 방법이다. 행렬 계산 한 번으로 끝난다. 다만 줄이는 값이 점과 원 사이의 거리가 아니다. 점에서 중심까지의 거리를 $$r$$, 원까지의 거리를 $$d=r-R$$이라고 하면 줄이는 값은 다음과 같다.

$$
\sum(r^2-R^2)^2 = \sum(r+R)^2d^2 \approx 4R^2\sum d^2
$$

같은 거리 오차라도 반지름이 작은 원에서 값이 작아진다. 점들이 반지름을 분명하게 정해 주지 못하면 작은 원이 선택된다.

## 짧은 호에서 반지름이 작아지는 이유

얼마나 작아지는지는 회귀 식으로 구할 수 있다. 원점이 실제 중심이고 호가 $$y$$축 방향으로 반각 $$\theta$$만큼 펼쳐져 있다고 놓는다. 점마다 가로와 세로에 분산이 $$\sigma^2$$인 잡음이 있다. Kåsa 방법은 $$z=x^2+y^2$$을 $$y$$로 회귀하고 그 기울기의 절반을 $$y_c$$로 쓴다. $$y$$축에서 잰 점의 각을 $$\varphi$$라고 하면 $$y$$의 분산은 실제 높이의 차이와 잡음의 합이고, $$z$$와 $$y$$는 잡음을 통해서만 함께 변한다.

$$
\begin{gathered}
\mathrm{Var}(y) = S+\sigma^2, \quad S = R^2\,\mathrm{Var}(\cos\varphi) \\[4pt]
\mathrm{Cov}(z,y) = 2R\sigma^2\,E[\cos\varphi]
\end{gathered}
$$

실제 중심이 원점이므로 기울기는 0이어야 하는데, 잡음 때문에 0이 아닌 값이 나온다.

$$
y_c = \frac{R\,\sigma^2 E[\cos\varphi]}{S+\sigma^2}
$$

추정한 중심이 호 쪽으로 $$y_c$$만큼 옮겨 가고 반지름은 그만큼 작아진다. 호가 짧으면 $$E[\cos\varphi]\approx1$$, $$\mathrm{Var}(\cos\varphi)\approx\theta^4/45$$이므로 다음과 같이 정리된다.

$$
\frac{\hat R}{R} \approx \frac{1}{1+45\sigma^2/(R^2\theta^4)}
$$

식에 점의 개수가 없다. 점을 더 많이 찾아도 이 오차는 그대로 남는다.

{% include plot.html src="ellfit/bias" w=736 h=270 mw=350 mh=300 alt="호의 반각에 따라 맞춘 반지름의 중앙값. Kåsa 방법은 반각 30도 아래에서 작아지기 시작해 10도에서 47이 되고, Taubin 방법은 모든 각도에서 실제 값 100에 가깝다" text="반지름이 100화소인 원의 호에 표준편차 0.5화소의 잡음을 넣고 500번 맞춘 결과의 중앙값. 선은 짧은 호의 근사를 쓰지 않은 식이다." %}

식으로는 반각이 30도이면 1.4%, 20도이면 7%, 15도이면 19% 작게 나온다. 실측과의 차이는 가장 짧은 10도에서도 2화소 정도다.

Taubin(1991)의 방법은 같은 값을 원의 식의 기울기 $$2r$$의 제곱합으로 나눈다.

$$
\min\ \frac{\sum(r^2-R^2)^2}{4\sum r^2}
$$

원의 크기에 비례하던 부분이 사라져서 작은 원이 유리하지 않다. 이 식도 반복 없이 3×3 고유값 문제로 풀린다. 그림에서 Taubin의 결과는 반각 10도까지 치우치지 않았다. 거리의 제곱합 $$\sum d^2$$을 직접 줄이려면 이 값에서 시작해 Gauss-Newton을 반복한다. 원에서는 Taubin과 거의 차이가 없었다.

## 호의 길이와 오차의 하한

치우침이 없어도 호가 짧으면 결과가 많이 흔들린다. 거리 $$d$$를 중심과 반지름으로 미분하면 점마다 $$-(\sin\varphi, \cos\varphi, 1)$$이 되고, 이것을 모은 행렬에서 추정값의 공분산이 나온다. 호가 대칭이면 반지름의 분산은 다음 식으로 정리된다.

$$
\sigma_R = \frac{\sigma}{\sqrt N}\sqrt{\frac{E[\cos^2\varphi]}{\mathrm{Var}(\cos\varphi)}} \approx \frac{6.7\,\sigma}{\sqrt N\,\theta^2}
$$

원 전체가 보이면 $$\sigma/\sqrt N$$이다. 반지름 100화소의 둘레에 1화소마다 점이 있고 $$\sigma=0.5$$이면 0.02화소까지 정밀해진다. 짧은 호에서는 $$\theta^2$$에 반비례하므로 점의 수가 같을 때 호가 절반이 되면 오차가 4배가 된다.

타원은 중심 두 개, 반지름 두 개, 각도 하나로 미지수가 다섯 개다. 짧은 호에서 다섯 미지수를 바꾸었을 때의 변화는 $$\varphi$$의 4차 다항식까지로 나타낼 수 있고, 그중 가장 정하기 어려운 방향은 $$\varphi^4$$의 계수로 정해진다. 그래서 오차가 $$\theta^4$$에 반비례한다. 긴 축의 끝을 중심으로 한 호에서 점의 수를 고정하고 반각을 5도에서 10도로 바꾸면, 계산한 공분산에서 지수가 −3.99로 나왔다.

{% include plot.html src="ellfit/std" w=736 h=270 mw=350 mh=300 alt="호의 반각에 따른 표준편차. 원의 반지름은 20도에서 3.1, 180도에서 0.02화소이고, 타원의 긴반지름은 45도에서 15.7, 180도에서 0.05화소로 훨씬 가파르게 변한다" text="반지름 100화소인 원과 100×60화소인 타원에서 잰 표준편차(점)와 하한(선). 점의 간격은 1화소, 잡음은 0.5화소이고 타원의 호는 긴 축의 끝을 중심으로 잡았다." %}

보이는 호가 90도(반각 45도)이면 원의 반지름은 0.4화소까지 정할 수 있지만 타원의 긴반지름은 16화소 흔들린다. 물체가 원이라는 것을 알고 있다면 타원이 아니라 원을 맞춰야 한다.

## 타원 맞춤

타원은 2차 곡선 $$Q = Ax^2+Bxy+Cy^2+Dx+Ey+F = 0$$으로 나타낸다. 계수를 모두 0으로 놓으면 $$\sum Q^2$$이 0이 되므로 크기를 정하는 조건이 필요하다. Fitzgibbon 외(1999)는 $$4AC-B^2=1$$을 조건으로 쓴다. $$4AC-B^2$$이 양수인 2차 곡선은 타원뿐이므로 결과가 항상 타원이 된다. 이 문제는 일반화 고유값 문제이고, 조건을 만족하는 고유값이 하나뿐이라 답도 하나로 정해진다. Halíř와 Flusser(1998)는 이것을 3×3 행렬로 줄여 수치 오차를 작게 만들었다.

이 조건에도 크기에 대한 치우침이 있다. 반지름이 $$a$$, $$b$$인 타원의 계수를 조건에 맞추면 $$Q$$는 다음과 같다. $$u$$와 $$v$$는 두 축 방향의 좌표다.

$$
Q = \frac{ab}{2}\left(\frac{u^2}{a^2}+\frac{v^2}{b^2}-1\right)
$$

가장자리에서 바깥으로 $$d$$만큼 떨어진 점의 $$Q$$는 긴 축의 끝에서 $$b\,d$$, 짧은 축의 끝에서 $$a\,d$$다. 타원이 클수록 같은 거리의 값이 커지므로 Kåsa의 원처럼 작은 타원이 선택된다. $$Q$$를 기울기의 크기로 나눈 Sampson 거리를 쓰면 이 치우침이 없어진다.

$$
d \approx \frac{Q}{\Vert\nabla Q\Vert} = \frac{u^2/a^2+v^2/b^2-1}{2\sqrt{u^2/a^4+v^2/b^4}}
$$

100×60 타원에서 긴 축의 끝을 중심으로 한 호를 4,000번씩(Sampson 거리는 800번) 맞추고 긴반지름의 중앙값을 구했다.

| 방법 | 반각 60도 | 50도 | 40도 |
|---|---|---|---|
| `fitEllipse` | 98.8 | 96.8 | 92.3 |
| `fitEllipseAMS` | 100.1 | 99.8 | 100.8 |
| `fitEllipseDirect` | 88.6 | 71.3 | 43.3 |
| Sampson 거리 반복 | 99.7 | 100.1 | 100.3 |
| 표준편차의 하한 | 4.2 | 9.4 | 25.4 |

`fitEllipseDirect`가 Fitzgibbon의 방법이고 `fitEllipseAMS`는 Taubin의 방법이다. Fitzgibbon의 방법은 항상 타원을 주지만 반각 40도에서 긴반지름이 절반 아래로 줄어든다. 이때 표준편차는 2.2화소로 다른 방법의 10분의 1 정도다. 여러 번 재면 값이 일정하게 나오기 때문에 반복 측정으로는 문제를 알기 어렵다.

## 점이 많을 때의 OpenCV 함수

표를 만들면서 점의 수를 늘리자 세 함수의 결과가 소수점 끝까지 같아졌다. 소스 코드를 보면 `fitEllipseDirect`와 `fitEllipseAMS`는 평균을 뺀 좌표에 $$100/\sum(\vert x\vert+\vert y\vert)$$를 곱한 다음, 행렬식이 $$10^{-10}$$보다 작으면 `fitEllipse`와 같은 최소제곱으로 넘어간다. 배율이 평균이 아니라 합으로 되어 있어서 점이 많아질수록 좌표가 $$1/N$$에 비례해 작아진다. 3×3 행렬의 원소는 좌표의 4제곱을 평균한 크기이므로 행렬식은 $$N^{-12}$$에 비례한다.

축의 비가 1, 0.6, 0.3인 타원 전체에 점을 놓고 시험하면 170~180개부터 항상 같은 결과가 나왔다. 물체의 크기와는 관계가 없다. OpenCV 4.10과 4.12에서 모두 그랬다. 윤곽을 따라 얻은 점은 대부분 이보다 많으므로, 실제로는 이름과 다른 방법이 실행된다. 타원 조건이 필요하면 점을 150개 이하로 골라 넣거나 3×3 고유값 문제를 직접 푼다.

## 비스듬히 본 원

원을 비스듬히 촬영하면 타원으로 보인다. 카메라에 가까운 쪽 절반이 더 크게 보이기 때문에 타원의 중심은 원의 중심이 투영된 점과 다르다. 거리 $$Z$$에 있는 반지름 $$r$$의 원이 $$\theta$$만큼 기울어 있으면, 가장 가까운 점과 먼 점의 투영을 평균해서 차이를 구할 수 있다. 초점 거리는 $$f$$ 화소다.

$$
\begin{aligned}
\Delta &= \frac{1}{2}\left(\frac{fr\cos\theta}{Z-r\sin\theta}-\frac{fr\cos\theta}{Z+r\sin\theta}\right) \\[4pt]
&= \frac{f r^2\sin\theta\cos\theta}{Z^2-r^2\sin^2\theta} \approx \frac{\rho^2\sin 2\theta}{2f}
\end{aligned}
$$

$$\rho=fr/Z$$는 화면에서의 반지름이다. $$f=1500$$, $$\rho=100$$이고 45도 기울어 있으면 3.3화소 어긋난다. 투영한 점에 타원을 맞춰 확인하면 3.34화소로 식과 같다. 원의 중심으로 [카메라를 보정](/영상처리/2025/04/04/Camera-Calibration/)하거나 위치를 잴 때는 원이 화면에서 작게 보이도록 하거나 이 값을 빼야 한다.

## 고양이의 눈

고양이 사진에서 홍채의 밝은 고리를 찾아 같은 방법을 적용했다. 중심에서 2도 간격으로 선을 긋고 선마다 밝기의 봉우리를 소수점까지 구했다. 왼쪽 눈에서는 117개 점을 찾았고 타원을 맞추면 27.4×27.0화소로 원에 가깝다. 오른쪽 눈은 29.1×24.8화소이고, 원을 맞추면 잔차가 0.24에서 1.08화소로 늘어난다.

원에 가까운 왼쪽 눈에서 아래쪽 호만 남기고 다시 맞췄다. 점을 모두 쓴 원의 반지름은 27.2화소다.

| 남긴 호 | 원 | `fitEllipse` | `fitEllipseDirect` |
|---|---|---|---|
| 180도 | 27.4 | 30.5×27.9 | 30.0×27.8 |
| 120도 | 26.6 | 29.7×27.7 | 26.2×25.2 |
| 90도 | 26.3 | 23.0×18.4 | 20.1×13.1 |
| 60도 | 28.1 | 15.8×7.6 | 12.3×3.4 |

원은 호가 60도여도 5% 안에 있다. 타원은 90도부터 쓸 수 없는 값이 나온다. 90도 호에 있는 45개 점의 잔차는 0.24화소뿐이지만, 하한을 계산하면 원의 반지름은 0.4화소, 타원의 두 반지름은 5.2화소와 9.3화소다. 표에서 타원이 벗어난 정도와 비슷하다.

## 코드

원을 맞추는 세 방법을 구현해 앞의 식과 비교하고, OpenCV의 두 함수가 같은 결과를 내는 점의 수를 확인한다.

```python
import cv2
import numpy as np


def arc(R, half, sigma, rng):
    """반각 half(도)인 호 위의 점. 간격은 1화소"""
    h = np.deg2rad(half)
    n = int(2 * R * h)
    t = h * ((2 * np.arange(n) + 1) / n - 1)
    p = np.c_[R * np.sin(t), R * np.cos(t)]
    return p + sigma * rng.standard_normal(p.shape)


def kasa(p):
    A = np.c_[2 * p, np.ones(len(p))]
    a, b, c = np.linalg.lstsq(A, (p ** 2).sum(1), rcond=None)[0]
    return np.array([a, b, np.sqrt(c + a * a + b * b)])


def taubin(p):
    m = p.mean(0)
    q = p - m
    z = (q ** 2).sum(1)
    zm = z.mean()
    B = np.c_[(z - zm) / (2 * np.sqrt(zm)), q]
    v = np.linalg.svd(B, full_matrices=False)[2][2]
    a = v[0] / (2 * np.sqrt(zm))
    r = np.sqrt((v[1:] ** 2).sum() + 4 * zm * a * a) / (2 * abs(a))
    return np.array([*(m - v[1:] / (2 * a)), r])


def geometric(p, it=20):
    """점과 원 사이 거리의 제곱합을 Gauss-Newton으로 줄인다"""
    x = taubin(p)
    for _ in range(it):
        d = p - x[:2]
        r = np.hypot(*d.T)
        J = np.c_[-d / r[:, None], -np.ones(len(p))]
        x = x - np.linalg.lstsq(J, r - x[2], rcond=None)[0]
    return x


rng = np.random.default_rng(0)
R, s = 100.0, 0.5
print('반각  Kasa   식    Taubin  기하   표준편차  식')
for half in (12, 15, 20, 30, 60, 180):
    th = np.deg2rad(half)
    c, c2 = np.sin(th) / th, 0.5 + np.sin(2 * th) / (4 * th)
    S = R * R * (c2 - c * c)                    # 호의 높이가 흩어진 정도
    b = R * c * s * s / (S + s * s)
    pred = np.sqrt(R * R + 2 * s * s - 2 * b * R * c + b * b)
    fits = []
    for _ in range(400):
        p = arc(R, half, s, rng)
        fits.append([f(p)[2] for f in (kasa, taubin, geometric)])
    k, t, g = np.array(fits).T
    med = np.median
    print('%4d %6.1f %6.1f %7.1f %6.1f %8.3f %7.3f'
          % (half, med(k), pred, med(t), med(g), g.std(),
             s * np.sqrt(c2 / (len(p) * (c2 - c * c)))))

# 타원 맞춤 함수가 서로 다른 답을 내는지
for n in (100, 150, 200, 1000):
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    p = np.c_[100 * np.cos(t), 60 * np.sin(t)]
    p = (p + s * rng.standard_normal(p.shape)).astype(np.float32)[:, None]
    a, b = cv2.fitEllipse(p)[1], cv2.fitEllipseDirect(p)[1]
    print('점 %4d개: fitEllipse와 fitEllipseDirect의 결과가 %s'
          % (n, '같다' if np.allclose(a, b, rtol=1e-6) else '다르다'))
```

```
반각  Kasa   식    Taubin  기하   표준편차  식
  12   65.2   63.7   100.3  100.4   13.995  11.892
  15   81.6   81.0    99.8   99.8    7.226   6.742
  20   93.6   93.1   100.3  100.3    3.144   3.276
  30   98.6   98.6   100.0  100.0    1.204   1.169
  60   99.9   99.9   100.0  100.0    0.191   0.192
 180  100.0  100.0   100.0  100.0    0.020   0.020
점  100개: fitEllipse와 fitEllipseDirect의 결과가 다르다
점  150개: fitEllipse와 fitEllipseDirect의 결과가 다르다
점  200개: fitEllipse와 fitEllipseDirect의 결과가 같다
점 1000개: fitEllipse와 fitEllipseDirect의 결과가 같다
```

Kåsa의 중앙값은 반각이 15도 이상이면 식과 1화소 안에서 맞고, 나머지 두 방법은 치우치지 않는다. 반각이 12도이면 표준편차가 14화소라서 식의 11.9화소보다 크다. 하한은 오차가 작다고 보고 구한 값이기 때문이다. 마지막 네 줄에서 점이 200개가 되면 두 함수의 결과가 같아진다.

## 모델을 만들 때

분할 모델의 마스크에서 치수를 잴 때도 무작위 오차와 치우침을 나누어 보아야 한다. 원 전체의 둘레를 쓰면 무작위 오차는 $$\sigma/\sqrt N$$으로 줄어든다. 그런데 낮은 해상도의 출력을 확대한 마스크에서는 이웃한 가장자리의 오차가 함께 움직인다. 이웃한 점의 상관이 $$q$$이고 거리에 따라 거듭제곱으로 줄어들면 평균의 분산은 $$(1+q)/(1-q)$$배가 된다. 앞의 왼쪽 눈에서는 이웃한 잔차의 상관이 0.74였다. 이 값이면 6.7배이므로 점 600개가 90개 정도의 역할만 한다. 상관이 있는 잡음을 둘레의 점 628개에 넣어 확인하면 반지름의 표준편차가 $$0.107\sigma$$이고 식으로는 $$0.103\sigma$$다.

문턱을 잘못 고른 치우침은 점이 아무리 많아도 남는다. 경계 근처의 확률이 $$1/(1+e^{(r-R)/s})$$이면 문턱 $$t$$에서 자른 반지름은 다음과 같다.

$$
\hat R = R + s\ln\frac{1-t}{t}
$$

$$R=100$$, $$s=2$$화소이고 문턱이 0.3이면 1.7화소 커진다. 확률 지도를 만들어 자르면 넓이로 구한 반지름이 101.68로 식의 101.69와 맞는다. 반지름을 구하는 방법에 따라서도 달라진다. 문턱이 0.5인 마스크에서 넓이로 구하면 100.02인데 `findContours`의 점에 원을 맞추면 99.56이다. 윤곽 점이 물체 안쪽에 있는 화소의 중심이기 때문이다. 치수를 비교할 때는 문턱과 반지름을 구하는 방법을 고정하고, 크기를 아는 물체로 치우침을 먼저 재야 한다.

## 정리

- Kåsa 방법은 간단하지만 호가 짧으면 반지름을 작게 추정한다. 반각이 30도보다 작으면 Taubin이나 거리를 직접 줄이는 방법을 쓴다.
- 점의 수가 같을 때 반지름의 오차는 원에서 $$\theta^{-2}$$, 타원에서 $$\theta^{-4}$$으로 커진다. 원이라고 알고 있으면 원을 맞춘다.
- `fitEllipseDirect`는 항상 타원을 주지만 짧은 호에서 작게 추정하고, 점이 180개 정도를 넘으면 `fitEllipse`와 같아진다.
- 비스듬히 본 원의 중심은 $$\rho^2\sin2\theta/(2f)$$만큼 어긋난다.
- 점을 늘려 줄일 수 있는 오차와 줄일 수 없는 치우침을 구분해야 한다.

## 참고 문헌

- I. Kåsa, "A Circle Fitting Procedure and Its Error Analysis," IEEE Transactions on Instrumentation and Measurement, IM-25(1), 8–14, 1976.
- G. Taubin, "Estimation of Planar Curves, Surfaces, and Nonplanar Space Curves Defined by Implicit Equations with Applications to Edge and Range Image Segmentation," IEEE Transactions on Pattern Analysis and Machine Intelligence, 13, 1115–1138, 1991.
- R. Halíř, J. Flusser, "Numerically Stable Direct Least Squares Fitting of Ellipses," WSCG, 125–132, 1998.
- A. Fitzgibbon, M. Pilu, R. B. Fisher, "Direct Least Square Fitting of Ellipses," IEEE Transactions on Pattern Analysis and Machine Intelligence, 21(5), 476–480, 1999.
- A. Al-Sharadqah, N. Chernov, "Error Analysis for Circle Fitting Algorithms," Electronic Journal of Statistics, 3, 886–911, 2009.
