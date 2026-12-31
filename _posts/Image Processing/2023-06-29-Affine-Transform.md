---
layout: post
title: "[영상처리] 아핀 변환과 영상 Warping"
date: 2023-06-29 21:29:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Filtering
  - Affine Transform
  - Warping
  - Interpolation
excerpt: "영상을 회전하고 늘리고 미는 아핀 변환을 회전과 배율로 나누고, 회전할 때 비는 화소의 비율, 회전 중심의 오차, 세 번의 shear로 나눈 회전, 한 방향으로 줄일 때의 aliasing, 대응점에서 변환을 구하는 식을 유도했다."
math: true
---

## 소개

사진을 30도 돌릴 때 입력 화소마다 새 위치를 계산해서 그 자리에 옮겨 적으면 출력에 빈 화소가 생긴다.

{% include plot.html src="affine/hook" w=736 h=215 mw=350 mh=400 alt="고양이의 눈 부분을 30도 돌린 네 장. 화소를 옮겨 적으면 흰 점처럼 빈 화소가 규칙적으로 남고, 출력에서 거꾸로 찾거나 세 번 밀면 빈 곳이 없다" text="고양이의 눈 주변을 30도 돌린 결과. 흰 점은 값이 적히지 않은 화소이다." %}

빈 화소는 전체의 13.4%이고, 이 비율은 사진의 내용과 관계없이 각도만으로 정해진다. 이 글에서는 이 값을 유도하고, 아핀 변환을 구현할 때 결과가 달라지는 부분을 계산한다. 확인한 내용은 다음과 같다.

1. 마스크를 nearest로 30도 돌리면 1픽셀 크기의 물체는 13.4%의 확률로 사라진다.
2. OpenCV에서 회전 중심에 $$(w/2, h/2)$$를 넣으면 90도 회전에서 1픽셀이 밀린다.
3. 회전을 세 번의 shear로 나누면 정수만큼만 밀어도 빈 화소가 없고, 거꾸로 돌리면 원본과 완전히 같아진다.
4. 한 방향으로만 줄이는 변환에서는 그 방향만 흐리게 한 뒤 읽어야 한다. 나무 사진에서 PSNR이 32.1dB에서 49.3dB로 올라갔다.

## 회전과 배율로 나누기

아핀 변환은 $$2\times2$$ 행렬 $$A$$와 이동 $$\mathbf t$$로 쓴다.

$$\mathbf y=A\mathbf x+\mathbf t$$

평행한 직선은 평행하게 남고, 한 직선 위에서 길이의 비율도 유지된다. $$A$$를 특잇값 분해로 나누면 다음과 같다.

$$A=U\begin{pmatrix}s_1&0\\0&s_2\end{pmatrix}V^{\mathsf T}$$

$$U$$와 $$V$$는 회전이나 뒤집기이다. 어떤 아핀 변환이든 한 번 돌리고, 가로와 세로를 $$s_1$$배와 $$s_2$$배로 바꾸고, 다시 돌린 것과 같다. 입력의 작은 원은 출력에서 반지름이 각각 $$s_1$$배, $$s_2$$배인 타원이 되고 넓이는 $$s_1s_2=\vert\det A\vert$$배가 된다.

가로로 20도 미는 shear도 이렇게 나눌 수 있다. 넓이는 그대로이지만 특잇값이 1.20과 0.83이므로, 한 방향으로 20% 늘이고 수직인 방향으로 17% 줄인 것이다. 증강에서 배율 0.8~1.2와 shear 20도를 함께 쓰면 물체의 폭은 방향에 따라 0.67배에서 1.44배까지 바뀐다.

## 빈 화소의 비율

입력 화소를 $$\theta$$만큼 돌리면 간격이 1인 기울어진 격자가 되고, 각 점은 반올림해서 가장 가까운 출력 화소에 적힌다. 기울어진 격자의 점마다 한 변이 1인 정사각형을 놓으면, 그 안에 중심이 들어오는 출력 화소가 값을 받는다.

{% include plot.html src="affine/tiles" w=736 h=300 mw=350 mh=560 alt="30도 돌린 격자점마다 단위 정사각형을 놓은 그림. 이웃한 정사각형이 주황색으로 겹치고 그 사이에 흰 정사각형 모양의 빈 곳이 남는다. 그래프에서 빈 화소의 비율은 10도 2.5%, 20도 7.9%, 30도 13.4%, 45도 17.2%이다" text="30도 돌린 격자점에 놓은 정사각형과 각도에 따른 빈 화소의 비율. 주황색은 겹친 곳이고 흰색은 빈 곳이다. 그래프의 점은 OpenCV로 회전시켜 센 값이다." %}

이웃한 두 정사각형은 $$(\cos\theta,\sin\theta)$$만큼 떨어져 있으므로 $$1-\cos\theta$$와 $$1-\sin\theta$$를 두 변으로 하는 직사각형만큼 겹친다. 격자점마다 이런 이웃이 두 개씩 있다. 정사각형의 넓이가 격자점 하나가 맡는 넓이와 같은 1이므로, 겹친 넓이만큼 빈 곳이 생긴다.

$$\begin{aligned}\rho(\theta)&=2(1-\cos\theta)(1-\sin\theta)\\[4pt]&=(\cos\theta+\sin\theta-1)^2\end{aligned}$$

둘째 식은 그림에 있는 흰 정사각형 하나의 넓이이다. 45도에서 17.2%로 가장 크다.

그래서 warping은 출력 화소마다 역변환으로 입력의 위치를 찾고, [보간](/영상처리/2023/06/21/Interpolation-and-Resizing/)으로 값을 읽는다.

$$\mathbf x=A^{-1}(\mathbf y-\mathbf t)$$

출력에는 빈 화소가 없어지지만 nearest로 읽으면 같은 식이 입력에 적용된다. 어떤 출력 화소도 읽지 않는 입력 화소가 $$\rho(\theta)$$만큼 있고, 같은 수의 화소는 두 번 읽힌다. 그래프의 점은 OpenCV의 nearest로 돌리면서 한 번도 읽히지 않은 화소를 센 값이다.

세그멘테이션 마스크를 nearest로 돌리면 1픽셀 크기의 결함은 30도에서 13.4%가 사라지고, 13.4%는 두 화소가 된다. 한 변이 2픽셀이면 정사각형 안에 반지름 1인 원이 들어가고, 간격이 1인 격자에서 반지름 1인 원 안에는 항상 점이 있으므로 사라지지 않는다. 그래도 $$2\times2$$ 크기인 물체 628개를 돌렸을 때 넓이의 표준편차는 17%였다.

## 회전 중심

OpenCV는 첫 화소의 중심을 $$(0,0)$$으로 센다. 폭이 $$w$$인 영상의 중심은 $$w/2$$가 아니라 $$(w-1)/2$$이다. 회전 행렬을 $$R$$이라고 하고 중심을 $$\mathbf c$$만큼 잘못 넣으면, 모든 화소가 다음만큼 밀린다.

$$\vert(I-R)\,\mathbf c\vert=2\sin\frac\theta2\,\vert\mathbf c\vert$$

$$\mathbf c=(0.5,0.5)$$이면 90도에서 정확히 1픽셀이고 한 행이나 열이 빈다. 180도에서는 가로와 세로로 1픽셀씩 밀린다. 10도에서는 0.12픽셀이라 눈으로는 알 수 없지만, 좌표를 예측하는 모델에서는 영상과 라벨이 그만큼 어긋난다.

화소의 모서리를 $$(0,0)$$으로 세는 라이브러리도 있다. 이런 라이브러리에서 만든 $$3\times3$$ 행렬 $$M$$을 OpenCV에서 쓰려면, 가로와 세로로 $$a$$만큼 옮기는 행렬을 $$T_a$$라고 할 때 $$T_{-0.5}\,M\,T_{0.5}$$로 바꾼다.

## 세 번의 shear로 나눈 회전

가로로 미는 행렬 $$X$$와 세로로 미는 행렬 $$Y$$를 차례로 곱한다.

$$X=\begin{pmatrix}1&\alpha\\0&1\end{pmatrix},\quad Y=\begin{pmatrix}1&0\\\beta&1\end{pmatrix}$$

$$XYX=\begin{pmatrix}1+\alpha\beta&\alpha(2+\alpha\beta)\\\beta&1+\alpha\beta\end{pmatrix}$$

회전 행렬과 같으려면 $$\beta=\sin\theta$$, $$1+\alpha\beta=\cos\theta$$이어야 한다. $$\cos\theta-1=-2\sin^2(\theta/2)$$와 $$\sin\theta=2\sin(\theta/2)\cos(\theta/2)$$를 넣으면 $$\alpha=-\tan(\theta/2)$$이고, 오른쪽 위의 원소도 $$-\sin\theta$$가 된다.

Shear는 행이나 열을 한 줄씩 옮기는 계산이다. 옮기는 거리를 정수로 반올림하면 화소의 자리만 바뀌므로 빈 화소나 두 번 읽히는 화소가 없다. 반대 방향으로 세 번 밀면 원본과 완전히 같아진다. Paeth가 1986년에 제안한 방법이다.

대신 위치에 오차가 생긴다. 세 번의 반올림 오차 $$e_1,e_2,e_3$$이 $$\pm0.5$$ 안에서 고르게 분포하고 서로 독립이라고 가정한다. $$e_1$$은 뒤의 두 shear를 거쳐 $$(\cos\theta,\sin\theta)e_1$$이 되고, $$e_2$$는 $$(\alpha,1)e_2$$가 된다. $$e_3$$은 가로 방향에만 더해진다. 분산이 각각 $$1/12$$이므로 제곱 오차의 평균은 다음과 같다.

$$\frac{1}{12}\left[1+(\alpha^2+1)+1\right]=\frac{3+\tan^2(\theta/2)}{12}$$

20도에서 RMS는 0.50픽셀이고 모든 화소에서 계산한 값도 0.50픽셀이다. Nearest의 $$\sqrt{2/12}=0.41$$픽셀보다 크므로 앞의 그림에서 눈의 경계가 조금 더 거칠다. 고양이 사진을 30도 돌렸다가 되돌렸을 때 원본과의 PSNR은 nearest 42.5dB, bilinear 45.3dB였고, 세 번의 shear는 차이가 없었다.

정수로 반올림하지 않고 행마다 1차원 보간으로 밀 수도 있다. Unser 등은 1995년에 spline과 sinc로 이 방법을 구현했다. 1차원 필터만 쓰므로 차수가 높은 보간을 적은 계산으로 쓸 수 있다.

## 한 방향으로만 줄일 때

출력에서 반지름이 1픽셀인 원은 입력에서 반지름이 $$1/s_1$$, $$1/s_2$$인 타원이다. Bilinear는 타원의 크기와 관계없이 네 화소만 읽으므로, 1보다 작은 특잇값이 있으면 그 방향에서 [aliasing](/영상처리/2023/01/26/Sampling-and-Aliasing/)이 생긴다.

출력에서 표준편차가 $$\sigma_0$$인 Gaussian을 입력으로 옮기면 공분산이 $$\sigma_0^2A^{-1}A^{-\mathsf T}$$이다. 입력 영상에 이미 있는 화소 하나만큼의 흐림을 빼면, 읽기 전에 적용할 Gaussian의 공분산이 나온다.

$$C=\sigma_0^2\left(A^{-1}A^{-\mathsf T}-I\right)$$

고윳값은 $$\sigma_0^2(1/s_i^2-1)$$이다. 늘어나는 방향에서는 음수가 되므로 0으로 바꾼다. Heckbert가 1989년에 정리한 resampling filter에 Gaussian을 넣은 형태이다.

{% include plot.html src="affine/shrink" w=736 h=215 mw=350 mh=400 alt="입력 격자 위에 놓인 길쭉한 타원과 bilinear가 읽는 네 화소, 나무를 25도 방향으로 1/6로 줄인 결과 세 장. Bilinear는 거친 점이 많고, 원형으로 흐리게 하면 가지가 뭉개지고, 타원으로 흐리게 하면 가지의 결이 남는다" text="25도 방향으로만 1/6로 줄인 나무. 첫 그림의 타원은 출력 화소 하나가 읽어야 할 영역이고 주황색 점은 bilinear가 읽는 화소이다." %}

출력 화소의 넓이에서 평균을 낸 결과와 비교한 PSNR이 bilinear는 32.1dB, 타원 Gaussian은 $$\sigma_0=0.3$$에서 49.3dB였다. 모든 방향을 같은 크기로 흐리게 하면 $$\sigma_0$$을 가장 잘 고른 때에도 37.6dB였다. OpenCV의 `warpAffine`에 `INTER_AREA`를 넣어도 이 처리는 하지 않는다. 결과가 `INTER_LINEAR`와 완전히 같다.

## 대응점에서 변환 구하기

얼굴 인식에서는 눈, 코, 입의 다섯 점을 정해진 위치에 맞추는 변환으로 얼굴을 정렬한다. 회전, 배율, 이동만 있는 변환을 similarity라고 한다. 점의 좌표를 복소수로 쓰면 회전과 배율이 곱셈 한 번이 되므로 $$q=kp+m$$이다. $$\vert k\vert$$가 배율이고 $$k$$의 편각이 회전각이다. 평균을 뺀 좌표를 $$p_i'$$, $$q_i'$$라고 하면 제곱 오차의 합이 가장 작은 값은 다음과 같다.

$$k=\frac{\sum_i\overline{p_i'}\,q_i'}{\sum_i\vert p_i'\vert^2},\qquad m=\bar q-k\bar p$$

$$n$$개의 점에서 가로와 세로 좌표에 표준편차가 $$\sigma$$인 오차가 있으면, 평균에서 $$d$$만큼 떨어진 곳에서 결과의 제곱 오차는 평균적으로 다음과 같다.

$$2\sigma^2\left(\frac1n+\frac{d^2}{\sum_i\vert p_i'\vert^2}\right)$$

아핀 변환은 구할 숫자가 4개에서 6개로 늘고, 둘째 항이 $$\mathbf d^{\mathsf T}S^{-1}\mathbf d$$로 바뀐다. $$\mathbf d$$는 평균에서의 위치 벡터이고 $$S$$는 점들의 $$\mathbf d\,\mathbf d^{\mathsf T}$$를 더한 행렬이다. 점들이 한 직선에 가까우면 $$S$$의 작은 고윳값 때문에 그 수직 방향의 오차가 아주 커진다.

ArcFace의 공개 구현에 있는 $$112\times112$$ 얼굴의 기준점 다섯 개로 $$\sigma=2$$픽셀일 때를 20만 번 계산했다. 값은 RMS 오차이고 단위는 픽셀이다.

| 위치 | Similarity | 아핀 |
|---|---|---|
| 맞춘 점의 잔차 | 2.19 | 1.79 |
| 눈의 실제 오차 | 1.93 | 2.44 |
| 이마의 실제 오차 | 3.85 | 4.82 |

잔차는 아핀이 작지만 실제 오차는 아핀이 크다. 구할 숫자가 많으면 점의 오차에도 맞추게 되기 때문이다. 아핀은 얼굴의 가로세로 비율까지 기준에 맞추므로 사람마다 다른 비율도 없앤다. 점이 많고 실제 변형에 shear가 있을 때는 아핀이 맞다.

## 구현

회전 중심과 세 번의 shear를 확인한다. 음수에서도 대칭으로 반올림하는 `np.rint`를 써야 되돌릴 때 같은 거리만큼 밀린다.

```python
import cv2
import numpy as np

f = np.arange(16, dtype=np.uint8).reshape(4, 4)
for center in ((2, 2), (1.5, 1.5)):
    M = cv2.getRotationMatrix2D(center, 90, 1)
    g = cv2.warpAffine(f, M, (4, 4), flags=cv2.INTER_NEAREST)
    print(center, g[0], np.array_equal(g, np.rot90(f)))


def shift_rows(f, k):
    """i번째 행을 k(i - 중심)만큼 반올림해서 옆으로 민다."""
    d = np.rint(k * (np.arange(len(f)) - (len(f) - 1) / 2)).astype(int)
    return np.stack([np.roll(row, s) for row, s in zip(f, d)])


def rotate(f, t):
    f = shift_rows(f, -np.tan(t / 2))
    f = shift_rows(f.T, np.sin(t)).T
    return shift_rows(f, -np.tan(t / 2))


t = np.deg2rad(30)
cat = np.pad(cv2.imread("cat.webp", 0), 360)
g = rotate(cat, t)
print(np.array_equal(np.sort(g, None), np.sort(cat, None)),
      np.array_equal(rotate(g, -t), cat))
```

```
(2, 2) [0 0 0 0] False
(1.5, 1.5) [ 3  7 11 15] True
True True
```

둘째 코드는 타원 Gaussian을 넣은 warping과 similarity의 계산이다. 30도 돌리고 절반으로 줄인 점에서 구한 행렬이 원래 변환의 역행렬과 같다.

```python
def warp(f, A, t, size, s0=0.3):
    """y = A x + t. 줄어드는 방향만 Gaussian으로 흐리게 한 뒤 읽는다."""
    u, s, _ = np.linalg.svd(np.linalg.inv(A))
    C = s0 ** 2 * u @ np.diag(np.maximum(s ** 2 - 1, 0)) @ u.T
    v = np.fft.fftfreq(f.shape[0])[:, None]
    h = np.fft.rfftfreq(f.shape[1])[None]
    q = C[0, 0] * h ** 2 + 2 * C[0, 1] * h * v + C[1, 1] * v ** 2
    f = np.fft.irfft2(np.fft.rfft2(f) * np.exp(-2 * np.pi ** 2 * q), f.shape)
    return cv2.warpAffine(f, np.c_[A, t], size, borderMode=cv2.BORDER_REFLECT)


def similarity(p, q):
    """점 p를 q로 옮기는 회전, 배율, 이동의 2×3 행렬"""
    p, q = p @ [1, 1j], q @ [1, 1j]
    a, b = p - p.mean(), q - q.mean()
    k = (a.conj() @ b) / (a.conj() @ a).real
    m = q.mean() - k * p.mean()
    return np.array([[k.real, -k.imag, m.real], [k.imag, k.real, m.imag]])


face = np.array([[38.3, 51.7], [73.5, 51.5], [56.0, 71.7],
                 [41.5, 92.4], [70.7, 92.2]])
R = np.array([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]])
print(similarity(face @ (0.5 * R).T + [10, 20], face).round(3))
print((np.linalg.inv(R) * 2).round(3))
```

```
[[  1.732   1.    -37.321]
 [ -1.      1.732 -24.641]]
[[ 1.732  1.   ]
 [-1.     1.732]]
```

## 모델에서 쓸 때

PyTorch의 `affine_grid`는 가로와 세로를 모두 $$-1$$부터 1까지로 바꾼 좌표를 쓴다. $$640\times480$$ 영상에 회전 행렬 $$R$$을 그대로 넣으면 화소 좌표에서는 $$N^{-1}RN$$, $$N=\mathrm{diag}(2/w,2/h)$$가 된다. 30도에서 특잇값이 1.16과 0.86이라 원이 타원이 된다. 반지름 150픽셀인 원을 그려 확인하면 두 반지름이 1.157배와 0.865배가 된다. $$NRN^{-1}$$을 넣으면 원으로 남는다.

`grid_sample`도 입력에서 네 화소만 읽는다. 배율이 절반보다 작은 증강을 쓰면 학습 영상에 aliasing이 섞이므로, 먼저 줄이거나 흐리게 한 뒤 변환한다. 작은 결함의 마스크는 화소를 돌리지 않고 좌표나 윤곽선을 변환한 뒤 다시 그리면 사라지지 않는다.

좌표의 기준은 뒤집기에서도 같다. 폭이 $$w$$인 영상을 좌우로 뒤집으면 $$x$$는 $$w-x$$가 아니라 $$w-1-x$$로 간다. Huang 등은 2020년에 자세 추정에서 영상의 크기를 화소의 수로 재면 뒤집은 영상의 결과가 원래 결과와 어긋난다는 것을 보이고, 화소 사이의 간격으로 재는 방법을 제안했다.

## 정리

아핀 변환은 회전, 두 방향의 배율, 회전으로 나뉜다. 출력에서 입력을 찾아 읽고, 줄어드는 방향이 있으면 그 방향만 먼저 흐리게 한다. 회전 중심은 $$(w-1)/2$$이고, 원본으로 완전히 되돌려야 하면 정수만큼 미는 세 번의 shear를 쓴다.

## 참고 문헌

- A. W. Paeth, A Fast Algorithm for General Raster Rotation, Graphics Interface, 77-81, 1986
- P. S. Heckbert, Fundamentals of Texture Mapping and Image Warping, UC Berkeley Technical Report UCB/CSD-89-516, 1989
- M. Unser, P. Thévenaz, L. Yaroslavsky, Convolution-Based Interpolation for Fast, High-Quality Rotation of Images, IEEE Transactions on Image Processing 4(10), 1371-1381, 1995
- J. Deng, J. Guo, N. Xue, S. Zafeiriou, ArcFace: Additive Angular Margin Loss for Deep Face Recognition, CVPR, 2019
- J. Huang, Z. Zhu, F. Guo, G. Huang, The Devil Is in the Details: Delving Into Unbiased Data Processing for Human Pose Estimation, CVPR, 2020
