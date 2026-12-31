---
layout: post
title: "[영상처리] DCT와 JPEG 압축"
date: 2023-03-13 07:31:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Frequency Analysis
  - Image Compression
excerpt: "DCT를 거울 확장의 DFT와 이계 차분 행렬의 고유벡터로 유도하고, JPEG의 양자화 오차를 품질마다 계산했다. PNG 파일에서 이전에 JPEG로 저장한 흔적을 찾는 방법도 정리했다."
math: true
redirect_from:
  - /영상처리/2026/01/22/DCT-and-JPEG/
---

## 소개

JPEG는 영상을 8×8 블록으로 나누고 블록마다 DCT(discrete cosine transform)를 계산한 뒤 계수를 거칠게 반올림한다. 아래 그림은 나무 사진을 752×1008 크기의 회색조로 만들고 품질 10으로 저장한 결과이다. 758 KB인 화소 값이 11.4 KB가 되었다. 하늘의 완만한 밝기 변화는 계단으로 바뀌었고, 나무 주변에는 원래 없던 줄무늬가 생겼다.

{% include plot.html src="dct/blocks" w=736 h=215 mw=350 mh=400 alt="나무 사진의 일부, 품질 10으로 저장한 결과, 둘의 차이, 블록마다 남은 계수의 수. 하늘은 8×8 블록 모양의 계단이 되었고 나무 부분에만 계수가 여러 개 남았다" text="품질 10으로 저장한 나무 사진의 일부. 마지막 그림은 블록마다 0이 아닌 계수의 수이고, 색이 진할수록 많다." %}

전체 블록의 87%에서 평균 밝기를 나타내는 계수 하나만 남았다. 그런데도 PSNR은 35.3 dB이다. 확인한 내용은 다음과 같다.

1. DCT는 신호를 뒤집어 이어 붙인 뒤 계산한 DFT이다. 끝에서 값이 이어지므로 계수가 $$1/k^2$$으로 감소한다. DFT는 $$1/k$$이다.
2. 사진에서 이웃한 화소 여덟 개의 공분산을 구하면 그 고유벡터가 DCT 기저와 거의 같다. 여덟 개 모두 cosine similarity가 0.994 이상이다.
3. 양자화 오차를 $$q^2/12$$로 계산하면 위 사진은 12.4 dB여야 한다. 계수의 분포를 넣어 유도한 식은 여섯 장의 영상에서 실제 JPEG와 1.1 dB 안으로 일치했다.
4. JPEG를 PNG로 바꾸어도 양자화의 흔적이 남는다. 고양이 사진의 화소 값만으로 양자화 간격 28개를 구했고, 모두 원본 JPEG 파일에 적힌 값과 같았다.

JPEG의 전체 순서는 다음과 같다.

| 단계 | 계산 | 손실 |
|---|---|---|
| 색 변환 | RGB를 밝기 Y와 색차 Cb, Cr로 바꿈 | 반올림 |
| 색차 줄이기 | Cb와 Cr의 가로, 세로를 1/2로 줄임 | 있음 |
| DCT | 8×8 블록을 계수 64개로 바꿈 | 없음 |
| 양자화 | 계수를 $$q$$로 나누고 반올림 | 있음 |
| 부호화 | 0이 이어지는 길이와 값을 Huffman 부호로 저장 | 없음 |

색차를 줄이는 단계는 선택할 수 있다. OpenCV와 Pillow는 따로 지정하지 않으면 줄인다.

## 거울 확장과 DCT

길이가 $$N$$인 신호의 DFT는 신호가 주기 $$N$$으로 반복된다고 놓고 계산한다. 마지막 값 다음에 첫 값이 이어지므로 두 값이 다르면 불연속이 생긴다. [푸리에 급수](/영상처리/2023/01/12/Fourier-Series/)에서 불연속이 있는 신호의 계수는 $$1/k$$로 감소했다. 블록이 여덟 화소뿐이면 이 계수들이 차지하는 비중이 크다.

신호를 뒤집어 이어 붙이면 불연속이 없어진다. 길이가 $$2N$$인 신호를 $$n<N$$에서 $$y[n]=x[n]$$, $$n\ge N$$에서 $$y[n]=x[2N-1-n]$$으로 만든다.

{% include plot.html src="dct/mirror" w=736 h=330 mw=350 mh=560 alt="신호를 그대로 반복하면 끝에서 값이 뛰고, 뒤집어 반복하면 값이 이어진다. DFT 계수는 1/k로, DCT 계수는 1/k²으로 감소한다" text="같은 신호를 두 방법으로 반복한 모양과 계수의 크기. 오른쪽은 \(N=512\)로 계산했다." %}

$$y$$의 DFT에서 $$x[n]$$이 곱해지는 두 항을 묶는다.

$$\begin{aligned}Y[k]&=\sum_{n=0}^{N-1}x[n]\left(e^{-i\frac{\pi kn}{N}}+e^{i\frac{\pi k(n+1)}{N}}\right)\\[4pt]&=2e^{i\frac{\pi k}{2N}}\sum_{n=0}^{N-1}x[n]\cos\frac{\pi(2n+1)k}{2N}\end{aligned}$$

앞의 지수 함수는 대칭의 중심이 두 화소의 사이에 있어서 생기는 위상이다. 나머지는 실수이고, 여기에 크기를 1로 맞추는 상수를 곱한 것이 DCT이다.

$$X[k]=\alpha_k\sum_{n=0}^{N-1}x[n]\cos\frac{\pi(2n+1)k}{2N}$$

$$\alpha_0=\sqrt{1/N}$$이고 나머지는 $$\alpha_k=\sqrt{2/N}$$이다. 뒤집어 이은 신호는 값이 이어지고 기울기만 끝에서 바뀌므로 계수가 $$1/k^2$$으로 감소한다. 2차원에서는 가로와 세로에 차례로 적용한다. 8×8 블록의 계수를 $$X[u,v]$$로 쓰면 $$X[0,0]$$은 블록 평균의 8배이고 DC 계수라고 한다. 나머지는 AC 계수이다.

## 이계 차분 행렬의 고유벡터

cosine 기저가 서로 직교한다는 것은 합을 직접 계산해도 되지만, 어떤 행렬의 고유벡터인지 찾으면 더 많은 것을 알 수 있다. 양 끝을 뒤집어 이은 신호에서 이계 차분을 계산하는 행렬을 $$A$$라고 한다.

$$(A\mathbf x)[n]=2x[n]-x[n-1]-x[n+1]$$

$$x[-1]=x[0]$$, $$x[N]=x[N-1]$$이다. OpenCV의 `BORDER_REFLECT`와 같은 방식이다. 기저를 $$c_k[n]=\cos\left((n+\tfrac12)\theta_k\right)$$, $$\theta_k=\pi k/N$$으로 놓으면 cosine의 덧셈 공식에서 $$c_k[n-1]+c_k[n+1]=2\cos\theta_k\,c_k[n]$$이다.

$$A\mathbf c_k=(2-2\cos\theta_k)\,\mathbf c_k=4\sin^2\frac{\pi k}{2N}\,\mathbf c_k$$

끝에서도 $$c_k[-1]=\cos(-\theta_k/2)=c_k[0]$$이므로 성립한다. 반대쪽 끝도 같다. $$A$$는 대칭이고 $$N$$개의 고윳값이 모두 다르므로 고유벡터는 서로 직교한다. 크기를 1로 맞춘 기저를 행으로 놓은 행렬 $$C$$는 $$C^\top C=I$$를 만족하고, 역변환은 $$C^\top$$을 곱하는 것이다.

$$\mathbf x^\top A\mathbf x$$는 이웃한 값의 차이를 제곱해 더한 것이다. 그래서 다음 식도 얻는다.

$$\sum_{n=0}^{N-2}(x[n+1]-x[n])^2=\sum_{k}4\sin^2\!\frac{\pi k}{2N}\,X[k]^2$$

이웃 화소의 값이 비슷하면 $$k$$가 큰 계수는 작을 수밖에 없다.

## KLT와 비교

블록을 어떤 직교 변환으로 바꾸어야 가장 적은 비트로 저장할 수 있는지 계산한다. 계수 $$k$$의 분산을 $$\sigma_k^2$$, 배정한 비트를 $$b_k$$라고 하면 간격이 충분히 작을 때 오차는 $$\sigma_k^22^{-2b_k}$$에 비례한다. 비트의 합을 고정하고 오차의 합을 최소로 하면 모든 계수의 오차가 같아지고, 그 값은 분산의 기하 평균에 비례한다. 변환하지 않고 화소를 바로 저장하면 분산의 산술 평균에 비례한다. 두 값의 비를 coding gain이라고 한다.

$$G=\frac{\frac1N\sum_k\sigma_k^2}{\left(\prod_k\sigma_k^2\right)^{1/N}}$$

직교 변환은 분산의 합을 바꾸지 않으므로 분자는 항상 같다. 분모를 가장 작게 하는 것은 공분산 행렬의 고유벡터를 기저로 쓰는 KLT(Karhunen-Loève transform)이다. 문제는 영상마다 공분산이 달라 기저를 함께 저장해야 한다는 것이다.

이웃한 화소의 상관이 $$\rho$$이고 거리가 $$d$$이면 $$\rho^d$$인 신호를 생각한다. 공분산은 $$R_{mn}=\rho^{\vert m-n\vert}$$이고, 역행렬은 대각선과 그 옆에만 값이 있다. 이것을 앞의 $$A$$로 정리하면 다음과 같다.

$$(1-\rho^2)R^{-1}=(1-\rho)^2I+\rho A+\rho(1-\rho)E$$

$$E$$는 첫 번째와 마지막 대각 성분만 1인 행렬이다. 단위행렬 $$I$$는 고유벡터를 바꾸지 않는다. $$E$$가 없으면 $$R$$의 고유벡터는 $$A$$의 고유벡터, 즉 DCT 기저이다. $$E$$의 계수는 $$\rho$$가 1에 가까울수록 작아지므로 상관이 큰 신호에서 DCT는 KLT에 가까워진다.

실제 사진에서도 확인했다. 나무와 고양이 사진에서 가로나 세로로 이웃한 화소 여덟 개를 모두 모아 공분산을 구하고 고유벡터를 계산했다.

{% include plot.html src="dct/basis" w=736 h=330 mw=350 mh=560 alt="k가 0부터 7까지인 DCT 기저와 사진에서 구한 고유벡터. 여덟 개 모두 점이 곡선 위에 놓인다" text="DCT 기저(선)와 두 사진의 공분산에서 구한 고유벡터(점)." %}

아래 표는 coding gain이다. 앞의 두 열은 위의 모델에서 $$N=8$$로 계산한 값이고, 뒤의 두 열은 사진의 8×8 블록에서 구한 분산으로 계산한 값이다.

| 변환 | $$\rho=0.95$$ | $$\rho=0.99$$ | 나무 | 고양이 |
|---|---|---|---|---|
| DFT | 7.59 dB | 13.43 dB | 14.4 dB | 20.2 dB |
| DCT | 8.83 dB | 14.88 dB | 15.6 dB | 23.7 dB |
| KLT | 8.85 dB | 14.89 dB | 16.4 dB | 24.3 dB |

6.02 dB가 화소당 1비트이다. DCT는 사진마다 구한 KLT보다 0.6~0.8 dB 낮지만 기저를 저장할 필요가 없다.

## 양자화 오차

JPEG는 계수를 $$q$$로 나누어 반올림한 정수를 저장하고, 복원할 때 $$q$$를 다시 곱한다. $$q$$는 $$(u,v)$$마다 다르고 주파수가 높을수록 크다. 품질은 기본 표에 곱하는 비율을 정한다. 흔히 쓰는 libjpeg에서는 품질 $$Q$$가 50 이상이면 $$200-2Q$$%, 50보다 작으면 $$5000/Q$$%이다.

$$C$$가 직교 행렬이므로 화소 오차의 제곱합과 계수 오차의 제곱합이 같다. 따라서 복원하지 않고 계수만으로 PSNR을 구할 수 있다. 오차가 $$-q/2$$와 $$q/2$$ 사이에 고르게 분포하면 분산은 $$q^2/12$$이고, 품질 10의 표를 넣으면 12.4 dB이다. 실제 값인 35.3 dB와 크게 다르다. 계수의 98%가 $$q/2$$보다 작아 0이 되고, 이때의 오차는 계수 자신이기 때문이다.

AC 계수가 Laplace 분포 $$\frac\lambda2e^{-\lambda\vert x\vert}$$을 따른다고 놓는다. 블록마다 분산이 다른 정규 분포를 섞으면 이 분포에 가까워진다는 설명이 Lam과 Goodman의 논문에 있다. 분산은 $$\sigma^2=2/\lambda^2$$이다. 0이 아닌 구간들의 확률을 등비급수로 더하면 오차의 크기 $$t$$는 $$0\le t\le q/2$$에서 다음 분포를 따른다.

$$p(t)=\frac{\lambda\cosh\left(\lambda(\frac q2-t)\right)}{\sinh\frac{\lambda q}2}$$

$$t^2$$을 곱해 두 번 부분적분하면 오차의 분산 $$D$$를 얻는다.

$$\begin{aligned}D&=\frac2{\lambda^2}-\frac q{\lambda\sinh\frac{\lambda q}2}\\[4pt]&=\sigma^2\left(1-\frac z{\sinh z}\right),\qquad z=\frac q{\sqrt2\,\sigma}\end{aligned}$$

$$z$$가 작으면 $$z/\sinh z\approx1-z^2/6$$이므로 $$D\approx q^2/12$$이다. $$z$$가 크면 $$D\approx\sigma^2$$이다. 간격을 아무리 키워도 오차는 계수의 분산을 넘지 않는다.

하늘과 나무처럼 부분마다 $$\sigma$$가 크게 다르면 사진 전체에 하나의 분포를 쓸 수 없다. AC 계수의 제곱합으로 블록을 16묶음으로 나누고 묶음마다 위의 식을 계산해 평균했다. DC는 분산이 크므로 $$q^2/12$$를 사용했다.

{% include plot.html src="dct/psnr" w=736 h=310 mw=350 mh=560 alt="품질에 따른 PSNR. 유도한 식은 실제 JPEG의 결과를 따라가고 q²/12로 계산한 값은 품질 95 아래에서 크게 낮다" text="품질에 따른 PSNR. 압축하지 않고 계수의 분산만으로 계산한 값(선)과 실제 JPEG의 결과(점)." %}

scikit-image에 들어 있는 astronaut, camera, coffee와 두 사진(나무는 크기가 다른 두 장)을 품질 10, 20, 30, 50, 75, 90, 95, 100으로 저장했을 때 차이는 최대 1.1 dB였다.

파일 크기는 0이 아닌 계수의 수로 어림할 수 있다. 같은 여섯 장의 모든 품질에서 0이 아닌 계수 하나에 5.6~6.8비트가 쓰였다. 품질 10인 나무 사진에는 이런 계수가 14,460개 있고, 6비트로 계산하면 10.8 KB이다. 실제 파일은 11.4 KB이다.

## 블록 경계의 계단

하늘처럼 밝기가 일정한 기울기로 변하는 부분을 생각한다. 가로로 한 화소에 $$s$$씩 밝아지는 블록에서는 가로 방향의 홀수 번째 계수만 0이 아니다.

$$X[0,v]=-\frac s{\sqrt2}\,\frac{\cos\frac{\pi v}{16}}{\sin^2\frac{\pi v}{16}}$$

$$v=1$$이면 $$-18.2s$$이고 $$v=3$$이면 $$-1.9s$$이다. $$18.2\vert s\vert<q/2$$이면 블록 안의 기울기가 모두 없어지고 평균만 남는다. DC의 간격이 $$q$$이면 블록의 밝기는 $$q/8$$ 단위로만 표현된다. 밝기 채널의 표로 계산했다.

| 품질 | 10 | 30 | 50 | 75 | 90 |
|---|---|---|---|---|---|
| $$X[0,1]$$의 간격 | 55 | 18 | 11 | 6 | 2 |
| 없어지는 기울기 | 1.51 | 0.49 | 0.30 | 0.16 | 0.05 |
| 블록 밝기의 간격 | 10 | 3.4 | 2 | 1 | 0.4 |
| 값이 일정한 블록 | 87% | 57% | 44% | 30% | 11% |
| 경계와 안쪽의 비 | 27.8 | 9.2 | 5.0 | 3.2 | 2.0 |

아래의 두 행은 나무 사진에서 구했다. 마지막 행은 하늘 부분에서 블록 경계의 밝기 차이를 블록 안쪽의 밝기 차이로 나눈 값이고, 원본에서는 1.0이다. 품질 90에서도 경계의 차이가 안쪽의 두 배이다. 눈으로는 보이지 않지만 8화소마다 반복되므로 스펙트럼에서는 1/8의 배수인 주파수에 나타난다.

## JPEG로 저장한 흔적

압축한 영상을 복원해 PNG로 다시 저장해도 계수가 $$q$$의 배수였다는 사실은 남는다. 화소를 정수로 반올림할 때 생기는 오차는 분산이 $$1/12$$이고, DCT가 직교 변환이므로 계수의 오차도 분산이 $$1/12$$이다. $$q$$가 2 이상이면 배수들이 서로 구분된다. 어떤 간격 $$q$$의 배수에 모여 있는지는 다음 값으로 잰다.

$$S(q)=\left\vert\frac1M\sum_{j=1}^{M}e^{i2\pi X_j/q}\right\vert$$

모두 $$q$$의 배수이면 1이고, 고르게 퍼져 있으면 0에 가깝다. 분산이 $$1/12$$인 정규 분포의 오차가 더해지면 기댓값은 $$e^{-\pi^2/(6q^2)}$$이다. $$q$$가 2, 3, 5, 9일 때 0.66, 0.83, 0.94, 0.98이고, 임의의 계수로 만든 영상에서 잰 값도 0.66, 0.83, 0.94, 0.98이었다.

고양이 사진은 원래 460×460 크기의 JPEG 파일이고, 여기서는 PNG로 바꾼 파일을 사용한다. PNG의 화소 값에서 밝기를 구해 8×8 블록의 계수 $$X[1,1]$$을 모았다. 0으로 양자화된 계수를 빼려고 $$\vert X\vert$$가 $$q/2$$보다 큰 것만 사용했다.

{% include plot.html src="dct/history" w=736 h=270 mw=350 mh=800 alt="고양이 사진의 계수 분포는 9의 배수에 모여 있고, S(q)는 q가 9일 때 0.96으로 가장 크다. 0에 가까운 계수의 비율은 격자 위치가 (0, 0)일 때 0.90이고 다른 위치에서는 0.4에서 0.65이다" text="PNG로 저장된 고양이 사진에서 찾은 JPEG의 흔적. 마지막 그림은 8×8 블록의 시작 위치를 바꾸며 구했다." %}

계수가 9의 배수에 모여 있고 $$S(9)=0.96$$이다. 다른 계수에서도 $$S(q)$$가 가장 큰 간격을 구했다. $$S$$가 0.9를 넘은 위치는 28개였고, 28개 모두 원본 JPEG 파일에 적힌 표와 같았다. 나머지 위치는 0이 아닌 계수가 거의 없어 구할 수 없었다.

블록의 시작 위치도 알 수 있다. 위치가 맞으면 0으로 양자화된 계수가 다시 0 근처에 모이고, 어긋나면 흩어진다. 이 사진에서는 (0, 0)의 비율이 0.90으로 가장 높다.

나무 사진의 원본 JPEG에서 1024×1024 부분을 잘라 같은 방법을 적용하면 AC 계수 63개의 간격이 모두 파일의 표와 같았다. scikit-image에 PNG로 들어 있는 예제에서도 흔적을 찾았다.

| 파일 | 블록의 시작 위치 | 추정한 첫 행 | 표 |
|---|---|---|---|
| coins.png | (0, 0) | 5, 3, 3, 5, 7, 12 | 표준 표의 품질 85 |
| ihc.png | (3, 5) | 8, 6, 5, 8, 12, 20 | 표준 표의 품질 75 |
| page.png | (0, 0) | 12, 8, 8, 12, 17, 21 | 표준 표가 아님 |

ihc.png는 시작 위치가 8의 배수가 아니므로 JPEG로 저장한 영상을 잘라서 만든 것으로 보인다. 이런 흔적으로 JPEG 이력을 추정하는 방법은 Fan과 de Queiroz가 2003년 논문에서 다루었다.

## 구현

DCT 행렬을 만들고 이계 차분 행렬과 비교한다. JPEG의 밝기 채널을 직접 계산해 OpenCV의 결과와도 맞춰 본다.

```python
import cv2
import numpy as np
from skimage import data

n = np.arange(8)
C = np.sqrt(2 / 8) * np.cos(np.pi * (2 * n + 1) * n[:, None] / 16)
C[0] /= np.sqrt(2)
A = 2 * np.eye(8) - np.eye(8, k=1) - np.eye(8, k=-1)
A[0, 0] = A[7, 7] = 1
eig = 4 * np.sin(np.pi * n / 16) ** 2
print("C C^T = I", np.allclose(C @ C.T, np.eye(8)))
print("C A C^T diagonal", np.allclose(C @ A @ C.T, np.diag(eig)))

def dct_blocks(x):
    h, w = x.shape[0] // 8 * 8, x.shape[1] // 8 * 8
    b = x[:h, :w].reshape(h // 8, 8, w // 8, 8).swapaxes(1, 2)
    return C @ b @ C.T

def idct_blocks(D):
    b = C.T @ D @ C
    return b.swapaxes(1, 2).reshape(b.shape[0] * 8, b.shape[1] * 8)

BASE = np.array([
    [16, 11, 10, 16, 24, 40, 51, 61], [12, 12, 14, 19, 26, 58, 60, 55],
    [14, 13, 16, 24, 40, 57, 69, 56], [14, 17, 22, 29, 51, 87, 80, 62],
    [18, 22, 37, 56, 68, 109, 103, 77], [24, 35, 55, 64, 81, 104, 113, 92],
    [49, 64, 78, 87, 103, 121, 120, 101],
    [72, 92, 95, 98, 112, 100, 103, 99]])

def quant_table(quality):
    s = 5000 // quality if quality < 50 else 200 - 2 * quality
    return np.clip((BASE * s + 50) // 100, 1, 255)

def psnr(a, b):
    return 10 * np.log10(255 ** 2 / np.mean((a.astype(float) - b) ** 2))

x = data.camera()
D = dct_blocks(x - 128.0)
for quality in (10, 50, 90):
    T = quant_table(quality)
    Q = np.round(D / T)
    mine = np.clip(np.round(idct_blocks(Q * T) + 128), 0, 255)
    buf = cv2.imencode(".jpg", x, [cv2.IMWRITE_JPEG_QUALITY, quality])[1]
    y = cv2.imdecode(buf, cv2.IMREAD_GRAYSCALE)
    print(f"quality {quality}: mine {psnr(mine, x):.2f} dB,",
          f"cv2 {psnr(y, x):.2f} dB, {buf.size} bytes,",
          f"{buf.size * 8 / np.count_nonzero(Q):.2f} bits/nonzero")
```

```
C C^T = I True
C A C^T diagonal True
quality 10: mine 28.43 dB, cv2 28.43 dB, 7496 bytes, 6.13 bits/nonzero
quality 50: mine 32.60 dB, cv2 32.60 dB, 22050 bytes, 5.59 bits/nonzero
quality 90: mine 40.34 dB, cv2 40.34 dB, 59366 bytes, 5.79 bits/nonzero
```

다음은 유도한 식으로 PSNR을 예측하는 코드이다.

```python
def laplace_error(q, var):
    z = q / np.sqrt(2 * np.maximum(var, 1e-12))
    return var * (1 - z / np.sinh(np.minimum(z, 500)))

def predict_psnr(D, T, groups=16):
    D = D.reshape(-1, 8, 8)
    ac = (D ** 2).sum(axis=(1, 2)) - D[:, 0, 0] ** 2
    mse = 0
    for g in np.array_split(np.argsort(ac), groups):
        e = laplace_error(T, (D[g] ** 2).mean(axis=0))
        e[0, 0] = T[0, 0] ** 2 / 12
        mse += e.mean() * len(g) / len(D)
    return 10 * np.log10(255 ** 2 / mse)

for quality in (10, 50, 90):
    T = quant_table(quality)
    uniform = 10 * np.log10(255 ** 2 / np.mean(T ** 2 / 12))
    print(f"quality {quality}: predicted {predict_psnr(D, T):.2f} dB,",
          f"q^2/12 {uniform:.2f} dB")
```

```
quality 10: predicted 28.48 dB, q^2/12 12.43 dB
quality 50: predicted 32.80 dB, q^2/12 22.39 dB
quality 90: predicted 40.42 dB, q^2/12 36.37 dB
```

마지막은 화소 값만으로 이전 JPEG의 블록 위치와 양자화 간격을 구하는 함수이다.

```python
def block_origin(y):
    u = np.add.outer(n, n)
    mid = (u >= 3) & (u <= 8)
    score = np.array([[np.mean(np.abs(dct_blocks(y[i:, j:])[..., mid]) < 0.8)
                       for j in range(8)] for i in range(8)])
    i, j = np.unravel_index(score.argmax(), (8, 8))
    return (int(i), int(j)), score.max(), np.sort(score.ravel())[-2]

def quant_step(c, q_max=60, need=30):
    best = (0.0, 0)
    for q in range(2, q_max):
        v = c[np.abs(c) > q / 2]
        if v.size < need:
            break
        best = max(best, (abs(np.exp(2j * np.pi * v / q).mean()), q))
    return best

def luma(a):
    return a @ [0.299, 0.587, 0.114] if a.ndim == 3 else a.astype(float)

for name in ("coins", "immunohistochemistry", "page", "camera"):
    y = luma(getattr(data, name)()) - 128
    (i, j), top, second = block_origin(y)
    D = dct_blocks(y[i:, j:])
    steps = [quant_step(D[..., 0, v].ravel()) for v in range(1, 6)]
    print(f"{name[:8]:8s} origin {i, j} {top:.2f} (next {second:.2f})",
          "q", [q for s, q in steps], "S", [f"{s:.2f}" for s, q in steps])
```

```
coins    origin (0, 0) 0.58 (next 0.24) q [3, 3, 5, 7, 12] S ['0.84', '0.85', '0.94', '0.97', '0.99']
immunohi origin (3, 5) 0.64 (next 0.29) q [6, 5, 8, 12, 20] S ['0.88', '0.83', '0.93', '0.97', '0.99']
page     origin (0, 0) 0.63 (next 0.37) q [8, 8, 12, 17, 21] S ['0.94', '0.96', '0.97', '0.99', '0.99']
camera   origin (2, 1) 0.37 (next 0.37) q [58, 43, 59, 41, 58] S ['0.12', '0.16', '0.14', '0.19', '0.23']
```

camera는 두 비율이 거의 같고 $$S$$도 작으므로 흔적이 없다고 판단한다.

## 모델을 만들 때 주의할 점

초해상도나 잡음 제거의 정답 영상은 PNG라도 JPEG 이력을 확인하는 것이 좋다. 정답에 블록 경계가 있으면 모델이 그것을 만들도록 학습된다. 위의 `block_origin`에서 가장 큰 값이 다음 값과 뚜렷하게 다르면 이력이 있는 영상이다. 크기를 줄인 영상은 화소의 격자가 달라져 이 방법으로 찾기 어렵지만 압축의 영향도 함께 줄어든다.

색이 있는 글자를 읽는 모델은 색차를 줄이는 단계에 주의해야 한다. 아래 그림은 품질 95로 저장한 결과이다. 색차를 줄이지 않으면 39.5 dB이고, 1/2로 줄이면 21.8 dB이다. 획의 폭이 한두 화소이면 색차가 주변의 흰색과 평균되기 때문이다. 검은 글자는 색차가 없으므로 영향이 거의 없다. 저장할 때 Pillow에서는 `subsampling=0`, OpenCV에서는 `IMWRITE_JPEG_SAMPLING_FACTOR`로 지정할 수 있다.

{% include plot.html src="dct/text" w=736 h=160 mw=350 mh=590 alt="빨간 글자와 파란 글자의 원본, 색차를 줄이지 않고 저장한 결과, 색차를 1/2로 줄여 저장한 결과. 색차를 줄이면 글자가 어둡고 탁해지며 주변에 색이 번진다" text="품질 95로 저장한 색 글자. 글자 크기는 15픽셀이다." %}

JPEG를 다시 저장할 때는 블록의 위치가 중요하다. 품질 75로 저장한 나무 사진을 같은 품질로 열 번 다시 저장해도 화소가 하나도 바뀌지 않았다. 복원한 화소의 반올림 오차가 $$q/2$$보다 작아 같은 정수로 돌아가기 때문이다. 가로와 세로로 4화소를 자르고 저장하면 화소의 50%가 바뀌고 PSNR이 45.2 dB에서 43.4 dB로 떨어진다. 잘라서 저장한 데이터를 다시 자르는 과정이 있으면 손실이 계속 더해진다.

품질 100도 무손실이 아니다. 모든 $$q$$가 1이므로 계수의 오차가 $$1/12$$이고, 화소의 오차는 표준편차가 0.29인 정규 분포에 가깝다. 크기가 0.5를 넘을 확률은 8.3%이다. 나무 사진에서는 화소의 9.0%가 1씩 달라졌고, 파일은 255 KB로 PNG의 241 KB보다 컸다.

큰 사진을 작게 줄여 입력하는 모델은 디코딩할 때 바로 줄일 수 있다. OpenCV의 `IMREAD_REDUCED_COLOR_2`, `4`, `8`은 낮은 주파수의 계수만으로 작은 블록을 복원한다. 1/8이면 DC만 쓰므로 블록의 평균과 같다. 3024×4032 사진을 1/4로 읽는 데 22 ms가 걸렸고, 전체를 읽고 `INTER_AREA`로 줄이면 68 ms가 걸렸다. 두 결과의 차이는 55.6 dB이다. 전체를 읽고 `INTER_LINEAR`로 줄인 것과의 차이는 44.9 dB이다.

DCT 계수를 그대로 입력으로 쓰는 모델도 있다. DCT는 직교 변환이므로 patch embedding의 weight를 $$W$$라고 하면 $$W\mathbf x=(WC^\top)(C\mathbf x)$$이다. ImageNet으로 학습한 ViT-S/16의 weight를 이렇게 바꾸어 계산하면 출력의 차이가 $$10^{-13}$$ 이하이다. 첫 층이 선형인 모델은 IDCT를 생략해도 같은 함수를 표현할 수 있다. 색차가 1/2로 줄어든 JPEG에서는 16×16 patch의 입력이 768개에서 384개가 된다.

## 정리

DCT는 신호를 뒤집어 이은 DFT이고, 이계 차분 행렬의 고유벡터이며, 이웃 화소의 상관이 클 때 KLT에 가깝다. 세 가지 모두 이웃 화소의 값이 비슷하다는 성질에서 나온다. JPEG의 오차는 대부분 0이 된 계수에서 생기므로 $$q^2/12$$가 아니라 계수의 분산으로 정해진다. 양자화한 계수의 간격은 PNG로 다시 저장해도 남는다.

DCT는 모든 블록을 같은 크기로 나누기 때문에 블록 경계가 생기고, 넓은 하늘과 가는 가지에 같은 크기의 기저를 쓴다. 다음 글에서는 위치와 크기를 함께 바꾸는 wavelet 변환을 유도한다.

## 참고 문헌

- N. Ahmed, T. Natarajan, K. R. Rao, Discrete Cosine Transform, IEEE Transactions on Computers C-23(1), 90-93, 1974
- G. K. Wallace, The JPEG Still Picture Compression Standard, Communications of the ACM 34(4), 30-44, 1991
- G. Strang, [The Discrete Cosine Transform](https://epubs.siam.org/doi/10.1137/S0036144598336745), SIAM Review 41(1), 135-147, 1999
- E. Y. Lam, J. W. Goodman, A Mathematical Analysis of the DCT Coefficient Distributions for Images, IEEE Transactions on Image Processing 9(10), 1661-1666, 2000
- Z. Fan, R. L. de Queiroz, Identification of Bitmap Compression History: JPEG Detection and Quantizer Estimation, IEEE Transactions on Image Processing 12(2), 230-235, 2003
- L. Gueguen, A. Sergeev, B. Kadlec, R. Liu, J. Yosinski, [Faster Neural Networks Straight from JPEG](https://papers.nips.cc/paper/2018/hash/7af6266cc52234b5aa339b16695f7fc4-Abstract.html), NeurIPS 2018
- J. Park, J. Johnson, [RGB No More: Minimally-Decoded JPEG Vision Transformers](https://arxiv.org/abs/2211.16421), CVPR 2023
