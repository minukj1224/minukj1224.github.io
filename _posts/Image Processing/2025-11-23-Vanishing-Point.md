---
layout: post
title: "[영상처리] 소실점과 Cross Ratio"
date: 2025-11-23 14:03:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Camera Geometry
  - Vanishing Point
  - Cross Ratio
  - Single View Metrology
excerpt: "평행한 선이 영상에서 만나는 점의 위치를 유도하고, 이 점으로 초점 거리와 카메라의 자세, 물체의 높이를 구한다. 선분에서 소실점을 찾을 때 먼 소실점이 가깝게 나오는 오차를 식으로 계산하고, 직접 만든 방의 영상에서 상자의 높이를 재어 확인한다."
math: true
---

## 소개

타일 바닥의 줄은 실제로는 평행하지만 사진에서는 한 점을 향해 모인다. 이 점을 소실점이라고 한다. 소실점의 위치는 선의 방향과 카메라만으로 정해지므로, 체커보드 없이도 사진 한 장에서 초점 거리와 카메라의 자세를 구할 수 있다. 높이를 아는 물체가 하나 있으면 다른 물체의 높이도 잴 수 있다.

{% include plot.html src="vpoint/hook" w=736 h=372 mw=350 mh=590 alt="방의 영상에서 찾은 선분을 세 방향으로 나눈 결과와, 세 소실점이 만드는 삼각형. 두 소실점은 영상 양옆에, 세로 방향의 소실점은 영상보다 훨씬 아래에 있다" text="선분을 찾아 세 방향으로 나눈 결과(점선은 지평선)와 세 소실점의 위치. 가로 방향은 주황, 앞뒤 방향은 초록, 세로 방향은 파랑이다. 삼각형의 세 수선은 영상의 중심에서 만난다." %}

확인한 내용은 다음과 같다.

1. 소실점에서 각 직선까지의 거리를 최소로 하면 먼 소실점이 가깝게 나온다. 실험한 조건에서는 실제 위치가 아무리 멀어도 구한 거리의 중앙값이 1만 화소 정도에서 더 커지지 않았다.
2. 직교하는 두 소실점으로 구한 초점 거리의 상대 오차는 물체를 보는 각도 $$\varphi$$에 대해 $$1/\sin2\varphi$$에 비례한다. 45도일 때 가장 작고 정면에서 보면 구할 수 없다.
3. 높이 0.9 m인 상자를 기준으로 1.3 m 상자를 재면 1.301 m, 0.5 m 상자를 재면 0.503 m가 나왔다.
4. 잡음과 JPEG 압축보다 보정하지 않은 렌즈 왜곡이 결과를 더 많이 바꾼다.

## 소실점과 지평선

공간의 직선은 한 점 $$\mathbf{A}$$와 방향 $$\mathbf{d}$$로 나타낼 수 있다. 직선 위의 점 $$\mathbf{A}+s\mathbf{d}$$를 카메라 행렬 $$K$$와 자세 $$R$$, $$\mathbf{t}$$로 투영하면 다음과 같다.

$$
\begin{aligned}
\mathbf{x} &\sim K\bigl(R(\mathbf{A}+s\mathbf{d})+\mathbf{t}\bigr) \\[4pt]
&= K(R\mathbf{A}+\mathbf{t}) + s\,KR\mathbf{d}
\end{aligned}
$$

$$s$$가 커지면 뒤의 항만 남는다.

$$
\mathbf{v} = KR\,\mathbf{d}
$$

$$\mathbf{A}$$가 없으므로 방향이 같은 직선은 모두 같은 점으로 모인다. 카메라의 위치 $$\mathbf{t}$$도 없어서, 카메라를 돌리지 않고 옮기기만 하면 소실점은 움직이지 않는다.

법선이 $$\mathbf{n}$$인 평면 위의 방향은 $$\mathbf{n}^\top\mathbf{d}=0$$을 만족한다. 이 방향들의 소실점은 모두 다음 직선 위에 있다.

$$
\begin{gathered}
\mathbf{l} = K^{-\top}R\,\mathbf{n} \\[4pt]
\mathbf{l}^\top\mathbf{v} = \mathbf{n}^\top R^\top K^{-1}KR\,\mathbf{d} = \mathbf{n}^\top\mathbf{d} = 0
\end{gathered}
$$

바닥 평면에서 이 직선이 지평선이다. 지평선은 카메라를 지나고 바닥과 평행한 평면이 보이는 위치이기도 하다. 그래서 카메라와 높이가 같은 점은 거리와 관계없이 지평선 위에 놓인다. 카메라보다 낮은 물체는 전체가 지평선 아래에 보인다.

## 초점 거리와 자세

직교하는 두 방향의 소실점 $$\mathbf{v}_1$$, $$\mathbf{v}_2$$에서 $$\mathbf{d}_i\sim R^\top K^{-1}\mathbf{v}_i$$이므로 $$\mathbf{d}_1^\top\mathbf{d}_2=0$$은 $$\mathbf{v}_1^\top K^{-\top}K^{-1}\mathbf{v}_2=0$$이 된다. 화소가 정사각형이고 주점이 $$\mathbf{p}$$이면 화소 좌표로 다음과 같이 쓸 수 있다(Caprile과 Torre, 1990).

$$
f^2 = -(\mathbf{v}_1-\mathbf{p})\cdot(\mathbf{v}_2-\mathbf{p})
$$

방이나 건물처럼 직교하는 방향이 셋이면 두 식을 빼서 $$f$$를 없앨 수 있다.

$$
(\mathbf{v}_1-\mathbf{p})\cdot(\mathbf{v}_2-\mathbf{v}_3) = 0
$$

$$\mathbf{v}_1$$과 $$\mathbf{p}$$를 잇는 선이 맞은편 변에 수직이다. 나머지 두 꼭짓점에서도 같으므로 주점은 세 소실점이 만드는 삼각형의 수심이다. 주점까지 정해지면 $$K^{-1}\mathbf{v}_i$$를 단위 벡터로 만든 것이 회전 행렬의 세 열이 된다.

두 소실점으로 구한 초점 거리가 얼마나 정확한지는 물체를 보는 각도에 따라 다르다. 카메라가 수평이고 상자의 한 축이 정면에서 $$\varphi$$만큼 돌아가 있으면 두 소실점은 주점에서 $$f\tan\varphi$$와 $$-f/\tan\varphi$$만큼 떨어져 있다. 두 방향에 각각 $$\delta_1$$, $$\delta_2$$의 각도 오차가 있을 때 $$f^2=-v_1v_2$$의 로그를 미분하면 다음과 같다.

$$
\frac{\delta f}{f} = \frac{\delta_1-\delta_2}{\sin2\varphi}, \qquad \frac{\sigma_f}{f} = \frac{\sqrt2\,\sigma_\psi}{\sin2\varphi}
$$

$$\sigma_\psi$$는 소실점 방향의 표준편차다. 두 방향이 같은 만큼 틀리면 초점 거리는 변하지 않는다.

{% include plot.html src="vpoint/foc" w=736 h=260 mw=350 mh=290 alt="물체를 보는 각도에 따른 초점 거리의 상대 오차. 45도에서 0.25퍼센트로 가장 작고, 10도와 80도에서 0.72퍼센트, 3도에서 2.4퍼센트로 커진다" text="소실점 방향에 0.1도의 오차를 넣고 6,000번 계산한 초점 거리의 표준편차. 선은 위의 식이다." %}

정면에서 촬영한 건물은 한쪽 소실점이 무한히 멀어져서 초점 거리를 정할 수 없다. 모서리가 보이도록 비스듬히 촬영한 사진이 필요하다.

## 선분에서 소실점 찾기

선분을 여러 개 찾으면 잡음 때문에 직선들이 한 점에서 만나지 않는다. 가장 간단한 방법은 각 직선까지의 거리의 제곱합이 최소가 되는 점을 구하는 것이다. 직선의 단위 법선이 $$\mathbf{n}_i$$, 선분의 중점이 $$\mathbf{m}_i$$이면 $$\mathbf{n}_i\cdot(\mathbf{v}-\mathbf{m}_i)=0$$을 최소제곱으로 푼다.

이 방법은 먼 소실점을 가깝게 추정한다. 소실점이 $$x$$축 위의 거리 $$D$$에 있고, 높이 $$y_i$$에 있는 선분의 방향에 표준편차 $$\sigma_\theta$$의 오차가 있다고 놓는다. 가로 위치 $$x$$에서 이 직선까지의 거리는 $$y_i(1-x/D)+x\,e_i$$이므로 제곱합의 기댓값과 최솟값의 위치는 다음과 같다.

$$
\begin{gathered}
\sum_i y_i^2\Bigl(1-\frac{x}{D}\Bigr)^2 + Nx^2\sigma_\theta^2 \\[4pt]
\hat D = \frac{D}{1+\sigma_\theta^2D^2/\overline{y^2}}
\end{gathered}
$$

$$\overline{y^2}$$은 선분 높이의 제곱 평균이다. $$x$$가 작을수록 방향 오차가 만드는 거리가 줄어들기 때문에 가까운 점이 선택된다. [짧은 호에 원을 맞출 때](/영상처리/2025/10/26/Ellipse-Fitting/) 반지름이 작아지는 것과 같은 구조다. $$\hat D$$는 $$D=\sqrt{\overline{y^2}}/\sigma_\theta$$에서 최대가 되고, 그보다 먼 소실점은 오히려 더 가깝게 나온다.

{% include plot.html src="vpoint/bias" w=736 h=290 mw=350 mh=320 alt="실제 거리와 구한 거리의 비교. 직선까지의 거리를 줄이는 방법은 2만 화소에서 1만 화소로 최대가 된 뒤 다시 줄어들고, 끝점의 오차를 줄이는 방법은 8만 화소까지 실제 거리를 따라간다" text="길이 100화소인 선분 30개의 끝점에 0.5화소의 잡음을 넣고 500번 구한 소실점까지 거리의 중앙값." %}

오차를 소실점이 아니라 선분에서 재면 이 문제가 없어진다. 선분의 중점과 소실점을 잇는 선을 긋고, 선분의 끝점이 그 선에서 떨어진 거리를 줄인다. 선분의 길이를 $$L_i$$라고 하면 다음과 같다.

$$
r_i = \frac{L_i}{2}\,\frac{\mathbf{n}_i\cdot(\mathbf{v}-\mathbf{m}_i)}{\Vert\mathbf{v}-\mathbf{m}_i\Vert}
$$

미지수는 화소 좌표 대신 단위 방향 벡터 $$K^{-1}\mathbf{v}/\Vert K^{-1}\mathbf{v}\Vert$$로 둔다. 화소 좌표는 소실점이 무한히 멀어지면 발산하지만 방향은 항상 유한하다. 오차도 방향으로 나타내면 유한하다. 광축에서 잰 각을 $$\psi$$라고 하면 $$D=f\tan\psi$$이고, 방향의 표준편차는 다음과 같다.

$$
\sigma_\psi = \frac{f\sin^2\psi\,\sigma_\theta}{\sqrt{N\,\overline{y^2}}}
$$

그림의 조건에서 $$f=1000$$이면 무한히 먼 소실점의 방향도 0.51도까지 정할 수 있다.

## 방의 영상에 적용

모든 물체가 벽과 나란한 방을 만들고 1472×1040 크기로 렌더링한 다음 표준편차 2의 잡음을 넣었다. 초점 거리는 1133.3화소, 카메라의 높이는 1.6 m이고 아래로 13도 숙였다. LSD(Grompone von Gioi 외, 2010)로 선분을 찾아 40화소보다 긴 396개를 쓰고, [RANSAC](/영상처리/2025/02/02/Homography-and-RANSAC/)으로 소실점을 하나씩 찾았다. 선분 두 개의 교점을 후보로 두고 $$r_i$$가 1화소보다 작은 선분의 길이를 합해 가장 큰 후보를 고른 뒤, 속한 선분 전체로 다시 최적화했다.

가로 방향 190개, 앞뒤 방향 167개, 세로 방향 28개로 나뉘었다. 가로와 앞뒤 소실점으로 구한 초점 거리는 1133.5화소이고 자세의 오차는 0.01도보다 작았다. 세 소실점의 수심은 영상의 중심에서 0.6화소 떨어져 있었다.

영상의 조건을 바꾸면 결과가 다음과 같이 달라진다.

| 조건 | 초점 거리 오차 | 자세 오차 |
|---|---|---|
| 절반 크기 | 0.03% | 0.03도 |
| 절반 크기, 잡음 10 | 0.3% 이내 | 0.10도 이내 |
| 잡음 10과 JPEG 50 | 0.3% 이내 | 0.15도 이내 |
| 왜곡 $$k_1=-0.05$$ | −2.2% | 0.28도 |
| 왜곡 $$k_1=-0.1$$ | +1.7% | 0.89도 |

왜곡이 있으면 직선이 휘어 여러 선분으로 끊어지고 각각 다른 방향을 향한다. 어떤 선분을 고르는지에 따라 결과도 달라진다. $$k_1=-0.1$$에서 허용 거리를 1화소에서 2화소로 늘리면 초점 거리 오차가 −5.4%로 바뀐다. 소실점을 쓰기 전에 [렌즈 왜곡](/영상처리/2025/04/04/Camera-Calibration/)을 먼저 없애야 한다.

## Cross Ratio

투영하면 길이도, 길이의 비도 보존되지 않는다. 한 직선 위의 점 네 개로 만드는 cross ratio는 보존된다. 직선 위의 좌표 $$x$$는 투영에서 $$x'=(ax+b)/(cx+d)$$로 바뀌므로 두 점의 차이는 다음과 같다.

$$
x_i'-x_j' = \frac{(ad-bc)(x_i-x_j)}{(cx_i+d)(cx_j+d)}
$$

각 점이 분자와 분모에 한 번씩 들어가도록 비를 만들면 $$ad-bc$$와 $$cx_i+d$$가 모두 약분된다.

$$
\frac{(x_3'-x_1')(x_4'-x_2')}{(x_2'-x_1')(x_4'-x_3')} = \frac{(x_3-x_1)(x_4-x_2)}{(x_2-x_1)(x_4-x_3)}
$$

네 번째 점이 무한히 멀면 오른쪽 식은 $$(x_3-x_1)/(x_2-x_1)$$, 즉 실제 길이의 비가 된다. 영상에서 네 번째 점은 소실점이다. 소실점을 알면 영상에서 잰 거리로 실제 길이의 비를 구할 수 있다.

## 사진 한 장으로 높이 재기

바닥에 서 있는 물체의 세로 모서리에 이 식을 적용한다. 모서리를 위로 늘인 직선 위에는 높이가 0인 아래 끝 $$b$$, 높이가 $$h$$인 위 끝 $$t$$, 지평선과 만나는 점 $$i$$, 세로 방향의 소실점 $$v$$가 있다. $$i$$의 실제 높이는 카메라의 높이 $$H$$와 같다. 네 점에 cross ratio를 쓰면 다음과 같다.

$$
\frac{h}{H} = \frac{\overline{bt}\;\overline{iv}}{\overline{bi}\;\overline{tv}}
$$

막대는 영상에서 잰 거리이고 방향이 반대이면 음수로 쓴다. 카메라가 수평이면 $$v$$가 무한히 멀어 $$\overline{bt}/\overline{bi}$$만 남는다. Criminisi 외(2000)는 이 관계를 이용해 사진 한 장에서 여러 길이를 재는 방법을 정리했다.

{% include plot.html src="vpoint/hgt" w=736 h=420 mw=350 mh=204 alt="방의 영상에서 잰 상자의 높이. 높이 0.90 m인 파란 상자를 기준으로 주황색 상자는 1.30 m, 초록색 상자는 0.50 m로 나오고, 세로 모서리를 늘인 선이 지평선과 만난다" text="파란 상자의 높이 0.90 m를 기준으로 구한 다른 상자의 높이. 세로 점선은 모서리를 지평선까지 늘인 것이다." %}

꼭짓점은 검출한 선분의 교점으로 정했다. 파란 상자를 기준으로 하면 주황색 상자는 1.301 m, 초록색 상자는 0.503 m, 카메라의 높이는 1.598 m로 나왔다. 실제 값은 1.30, 0.50, 1.60 m다. 카메라가 13도 숙인 것을 무시하고 $$\overline{bt}/\overline{bi}$$만 쓰면 1.337 m와 0.486 m로 3%씩 틀린다.

## 지평선의 오차와 거리

카메라가 수평에 가까우면 바닥의 한 점까지의 거리도 지평선에서 구할 수 있다. 지평선의 위치를 $$y_0$$, 점의 위치를 $$y$$라고 하면 다음과 같다.

$$
Z = \frac{fH}{y-y_0}, \qquad \delta Z = \frac{Z^2}{fH}\,\delta y
$$

$$f=1000$$화소, $$H=1.5$$ m인 카메라에서 계산하면 다음과 같다. 마지막 열은 카메라가 위아래로 0.5도 흔들려 지평선이 8.7화소 움직였는데 반영하지 않은 경우다.

| 거리 | 지평선 아래 | 1화소 오차 | 0.5도 흔들림 |
|---|---|---|---|
| 10 m | 150화소 | 0.07 m | 9.5~10.6 m |
| 20 m | 75화소 | 0.27 m | 17.9~22.6 m |
| 30 m | 50화소 | 0.6 m | 25.5~36.3 m |
| 50 m | 30화소 | 1.7 m | 38.7~70.5 m |

거리의 제곱에 비례해 커지므로 먼 물체일수록 지평선을 정확히 알아야 한다.

## 코드

앞부분은 소실점의 거리를 바꾸며 두 방법을 비교하고, 뒷부분은 방의 영상에서 찾은 소실점과 꼭짓점으로 초점 거리와 높이를 구한다.

```python
import numpy as np


def split(S):
    """선분(x1 y1 x2 y2)의 중점, 단위 법선, 길이"""
    d = S[:, 2:] - S[:, :2]
    L = np.hypot(*d.T)
    n = np.c_[-d[:, 1], d[:, 0]] / L[:, None]
    return (S[:, :2] + S[:, 2:]) / 2, n, L


def by_distance(S):
    """소실점에서 직선까지 거리의 제곱합을 최소로 한다"""
    m, n, _ = split(S)
    return np.linalg.lstsq(n, (n * m).sum(1), rcond=None)[0]


def by_segment(S, f, it=30):
    """선분 끝점의 오차를 최소로 하는 방향(단위 벡터)을 찾는다"""
    m, n, L = split(S)
    K = np.diag([f, f, 1.0])

    def res(x):
        v = K @ x
        u = v[:2] - v[2] * m
        return L / 2 * (n * u).sum(1) / np.hypot(*u.T)

    line = np.c_[n, -(n * m).sum(1)] @ K
    line /= np.linalg.norm(line, axis=1)[:, None]
    x = np.linalg.svd(line)[2][2]
    for _ in range(it):
        B = np.linalg.svd(x[None])[2][1:]         # x에 수직인 두 방향
        J = np.stack([(res(x + 1e-6 * b) - res(x - 1e-6 * b)) / 2e-6
                      for b in B], 1)
        x = x - np.linalg.lstsq(J, res(x), rcond=None)[0] @ B
        x /= np.linalg.norm(x)
    return x


rng = np.random.default_rng(0)
f, n, half, s = 1000.0, 30, 50.0, 0.5
st = np.sqrt(2) * s / (2 * half)                  # 선분 방향의 오차
print('실제 거리  거리 합   식    방향 오차(도)  식')
for D in (1000, 5000, 20000, 100000):
    a, b, y2 = [], [], []
    for _ in range(300):
        m = np.c_[rng.uniform(-300, 300, n), rng.uniform(-250, 250, n)]
        u = np.array([D, 0]) - m
        u *= half / np.hypot(*u.T)[:, None]
        S = np.c_[m - u, m + u] + s * rng.standard_normal((n, 4))
        a.append(by_distance(S)[0])
        x = by_segment(S, f)
        b.append(np.arctan2(x[2], x[0]) if x[0] > 0
                 else np.arctan2(-x[2], -x[0]))
        y2.append((m[:, 1] ** 2).mean())
    y2 = np.mean(y2)
    e = np.degrees(np.std(b))
    sin2 = D * D / (D * D + f * f)
    print('%8d %8.0f %7.0f %10.2f %9.2f' % (
        D, np.median(a), D / (1 + (st * D) ** 2 / y2), e,
        np.degrees(f * sin2 * st / np.sqrt(n * y2))))

# 방의 영상에서 찾은 세 소실점 (가로, 세로, 앞뒤)과 영상 중심
vx, vz = np.array([2396.8, 257.9]), np.array([-79.0, 258.1])
vy = np.array([735.3, 5425.9])
p = np.array([735.5, 519.5])
print('초점 거리 %.1f' % np.sqrt(-(vx - p) @ (vz - p)))


def height(base, top):
    """카메라 높이를 1로 한 물체의 높이 (cross ratio)"""
    h = np.cross([*vx, 1], [*vz, 1])              # 지평선
    i = np.cross(np.cross([*base, 1], [*vy, 1]), h)
    i = i[:2] / i[2]
    u = (vy - base) / np.linalg.norm(vy - base)
    t, i, v = (top - base) @ u, (i - base) @ u, (vy - base) @ u
    return t * (v - i) / (i * (v - t))


box = {'파랑': ((213.6, 714.3), (186.3, 467.8)),
       '주황': ((786.6, 632.5), (789.9, 332.0)),
       '초록': ((1180.8, 802.7), (1196.1, 643.9))}
r = {k: height(*map(np.array, v)) for k, v in box.items()}
for k in r:
    print(k, '%.3f m' % (0.9 * r[k] / r['파랑']))
print('카메라 높이 %.3f m' % (0.9 / r['파랑']))
```

```
실제 거리  거리 합   식    방향 오차(도)  식
    1000      998     998       0.23      0.26
    5000     4701    4716       0.51      0.49
   20000     9957   10171       0.52      0.51
  100000     3830    4055       0.55      0.51
초점 거리 1133.5
파랑 0.900 m
주황 1.301 m
초록 0.503 m
카메라 높이 1.598 m
```

거리의 합을 줄이는 방법은 식과 같은 정도로 가깝게 나온다. 소실점이 10만 화소 떨어져 있으면 4천 화소 근처로 나온다. 끝점의 오차를 줄이면 소실점이 아무리 멀어도 방향의 오차가 0.5도 정도에서 더 커지지 않는다.

## 모델을 만들 때

소실점을 찾는 모델에서 화소 좌표를 직접 회귀하면 먼 소실점이 loss를 지배한다. $$x=f\tan\psi$$이므로 같은 각도 오차가 만드는 좌표 오차는 $$f/\cos^2\psi$$배이고 제곱 오차는 $$1/\cos^4\psi$$에 비례한다. 광축에서 80도 떨어진 방향은 10도인 방향의 1,034배가 된다. NeurVPS(Zhou 외, 2019)는 소실점을 단위 방향 벡터로 나타내고 정답과 이루는 각도로 정확도를 잰다.

영상을 잘라 쓰면 주점이 영상의 중심에 있다는 가정이 깨진다. 주점의 가로 위치가 $$\delta$$만큼 어긋난 채로 앞의 식을 쓰면 초점 거리는 다음과 같이 나온다.

$$
\hat f^2 = f^2 - \frac{2f\delta}{\tan2\varphi} - \delta^2
$$

$$f=1000$$, $$\varphi=30$$도에서 $$\delta$$가 100화소이면 935, 200화소이면 854가 된다. 잘라내기 증강을 쓰면 잘라낸 시작 위치만큼 주점도 함께 옮겨야 한다.

사진 한 장에서 깊이를 추정하는 모델도 지평선의 영향을 받는다. van Dijk과 de Croon(2019)은 MonoDepth가 장애물의 겉보기 크기가 아니라 영상에서의 세로 위치로 거리를 정한다는 것을 보였다. 그런데 카메라가 위아래로 움직였을 때 깊이 지도에서 구한 지평선은 실제로 움직인 양의 60%만 따라갔다. 이 비율을 앞의 표에 적용하면 0.5도 흔들렸을 때 3.5화소가 남고, 30 m 물체의 거리가 28.0~32.3 m로 7% 정도 달라진다. 카메라의 설치 각도가 학습 데이터와 다를 때도 같은 이유로 거리가 한쪽으로 치우칠 수 있다.

## 정리

- 소실점은 $$KR\mathbf{d}$$이고 선의 위치나 카메라의 위치와 관계없다. 바닥 방향의 소실점은 모두 지평선 위에 있다.
- 직교하는 두 소실점에서 초점 거리를, 셋에서 주점까지 구할 수 있다. 오차는 $$1/\sin2\varphi$$에 비례한다.
- 소실점은 단위 방향으로 나타내고 오차는 선분에서 잰다. 직선까지의 거리를 줄이면 먼 소실점이 가깝게 나온다.
- cross ratio에 소실점을 넣으면 실제 길이의 비가 된다. 지평선과 높이 하나를 알면 다른 물체의 높이를 잴 수 있다.
- 바닥까지의 거리는 지평선 오차에 $$Z^2/(fH)$$배로 민감하다.

## 참고 문헌

- B. Caprile, V. Torre, "Using Vanishing Points for Camera Calibration," International Journal of Computer Vision, 4(2), 127–139, 1990.
- A. Criminisi, I. Reid, A. Zisserman, "Single View Metrology," International Journal of Computer Vision, 40, 123–148, 2000.
- R. Grompone von Gioi, J. Jakubowicz, J.-M. Morel, G. Randall, "LSD: A Fast Line Segment Detector with a False Detection Control," IEEE Transactions on Pattern Analysis and Machine Intelligence, 32(4), 722–732, 2010.
- Y. Zhou, H. Qi, J. Huang, Y. Ma, "NeurVPS: Neural Vanishing Point Scanning via Conic Convolution," NeurIPS, 2019.
- T. van Dijk, G. de Croon, "How Do Neural Networks See Depth in Single Images?," ICCV, 2019.
