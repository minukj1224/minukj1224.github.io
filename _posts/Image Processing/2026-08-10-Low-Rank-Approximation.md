---
layout: post
title: "[영상처리] SVD와 저계수 근사"
date: 2026-08-10 07:40:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Representation
  - SVD
  - Low-Rank
  - Denoising
excerpt: "SVD를 앞에서부터 k개 남기면 계수가 k인 행렬 가운데 원래 행렬에 가장 가깝다. 이 정리를 증명하고, 기울어진 에지가 있는 사진의 계수가 왜 높은지, 잡음이 있을 때 몇 개를 남겨야 하는지를 식으로 유도했다. 비슷한 조각을 모은 행렬에 적용해 잡음도 제거했다."
math: true
---

[PCA](/영상처리/2026/07/21/PCA-and-Eigenface/)는 여러 장의 영상을 행으로 쌓은 행렬에서 방향을 찾는다. 사진 한 장도 행렬이므로 같은 방법으로 나눌 수 있다. 480×480 사진의 특이값을 큰 것부터 5개, 20개, 60개만 남긴 결과다.

{% include plot.html src="low-rank/hook" w=736 h=212 mw=350 mh=372 alt="특이값 5개, 20개, 60개로 나타낸 고양이 사진과 원본" text="특이값을 적게 남기면 가로와 세로 방향의 줄무늬가 생긴다. 60개의 PSNR은 37.7 dB다." %}

줄무늬가 가로와 세로로만 생기는 것은 SVD의 성분 하나가 세로 벡터와 가로 벡터의 곱이기 때문이다. 이 글에서 구한 내용은 다음과 같다.

1. 특이값을 큰 것부터 $$k$$개 남긴 행렬이 계수(rank)가 $$k$$인 행렬 가운데 가장 가깝다. 그래도 사진의 압축으로는 JPEG보다 4~6배 크다.
2. 45도로 기울어진 에지는 $$k$$개를 남긴 뒤에도 $$2/(\pi^2 k)$$의 오차가 남는다.
3. 잡음이 있으면 잡음이 만드는 가장 큰 특이값의 1.15배까지 버린다. 남길 특이값도 그대로 쓰지 않고 줄여야 한다.
4. 신경망의 가중치를 줄일 때는 가중치의 오차가 아니라 출력의 오차를 가장 작게 해야 한다.

## 가장 가까운 저계수 행렬

행렬 $$\mathbf{A}$$를 특이값 $$\sigma_1 \ge \sigma_2 \ge \cdots$$로 나누고 앞의 $$k$$개만 더한 것을 $$\mathbf{A}_k$$라고 쓴다.

$$ \begin{aligned} \mathbf{A} &= \sum_i \sigma_i\, \mathbf{u}_i \mathbf{v}_i^\top \\[4pt] \mathbf{A}_k &= \sum_{i \le k} \sigma_i\, \mathbf{u}_i \mathbf{v}_i^\top \end{aligned} \tag{1} $$

$$\mathbf{A}_k$$의 오차는 버린 특이값의 제곱합이다. 계수가 $$k$$인 어떤 행렬 $$\mathbf{B}$$도 이보다 가까울 수 없다는 것이 Eckart-Young 정리다 (Eckart와 Young, 1936). 두 행렬을 더했을 때의 특이값에 대한 부등식에서 바로 나온다.

$$ \sigma_{i+j-1}(\mathbf{X}+\mathbf{Y}) \le \sigma_i(\mathbf{X}) + \sigma_j(\mathbf{Y}) \tag{2} $$

$$\mathbf{X}$$에서 가장 크게 늘어나는 방향 $$i-1$$개와 $$\mathbf{Y}$$에서 가장 크게 늘어나는 방향 $$j-1$$개를 뺀 공간을 생각한다. 그 안에서는 어떤 단위벡터도 $$\mathbf{X}$$로 $$\sigma_i(\mathbf{X})$$, $$\mathbf{Y}$$로 $$\sigma_j(\mathbf{Y})$$보다 길어지지 않는다. 뺀 방향이 $$i+j-2$$개뿐이므로 합의 $$i+j-1$$번째 특이값은 두 값의 합을 넘지 못한다.

식 (2)에 $$\mathbf{X} = \mathbf{A}-\mathbf{B}$$, $$\mathbf{Y} = \mathbf{B}$$, $$j = k+1$$을 넣는다. $$\mathbf{B}$$의 계수가 $$k$$라서 $$\sigma_{k+1}(\mathbf{B}) = 0$$이다.

$$ \begin{gathered} \sigma_{i+k}(\mathbf{A}) \le \sigma_i(\mathbf{A}-\mathbf{B}) \\[4pt] \Rightarrow\ \Vert \mathbf{A}-\mathbf{B} \Vert_F^2 \ge \sum_{i \gt k} \sigma_i(\mathbf{A})^2 \end{gathered} \tag{3} $$

제곱해서 모두 더하면 오른쪽은 $$\mathbf{A}_k$$의 오차와 같다.

## 사진의 계수

$$k$$개를 남기면 특이값 $$k$$개와 길이 480인 벡터 $$2k$$개를 저장해야 한다. 같은 PSNR이 되는 JPEG 파일의 크기와 비교했다.

| $$k$$ | 저장할 숫자 | PSNR | JPEG |
|---|---|---|---|
| 20 | 19,220개 | 29.9 dB | 4.5 KB |
| 60 | 57,660개 | 37.7 dB | 10.1 KB |
| 100 | 96,100개 | 42.0 dB | 18.2 KB |

숫자 하나를 1바이트로 저장한다고 해도 JPEG의 4~6배다. 가장 가까운 저계수 행렬인데도 이렇게 큰 이유는 두 가지다. 첫째, SVD는 사진마다 기저가 달라서 기저도 저장해야 한다. [DCT](/영상처리/2023/03/13/DCT-and-JPEG/)는 기저가 정해져 있어서 기저마다 곱할 값만 저장한다. 8×8 DCT에서 큰 값을 19,220개 남기면 PSNR이 44.4 dB다. 어느 기저의 값인지를 저장하는 비용은 넣지 않았다.

둘째, 기울어진 에지는 계수가 높다. 가로나 세로 에지는 한쪽 벡터가 계단이고 다른 쪽이 상수라서 특이값 하나로 끝난다. 45도 에지는 대각선 아래가 1이고 위가 0인 삼각행렬 $$\mathbf{T}$$다. 이 행렬은 누적합이고 그 역행렬은 이웃과의 차이다. 그래서 $$(\mathbf{T}\mathbf{T}^\top)^{-1}$$은 이계 차분 행렬이 되고, 고윳값은 DCT를 유도할 때처럼 사인으로 나온다.

$$ \begin{aligned} \sigma_i(\mathbf{T}) &= \frac{1}{2\sin\!\left(\frac{(2i-1)\pi}{2(2n+1)}\right)} \\[4pt] &\approx \frac{2n}{(2i-1)\pi} \end{aligned} \tag{4} $$

480×480에서 직접 구한 특이값과의 차이는 $$10^{-13}$$보다 작다. 특이값이 $$1/i$$로 천천히 줄어들므로 버린 부분의 비율도 천천히 줄어든다. 전체 제곱합은 1의 개수인 약 $$n^2/2$$다.

$$ \begin{aligned} \frac{\sum_{i \gt k} \sigma_i^2}{\sum_i \sigma_i^2} &\approx \frac{8}{\pi^2} \sum_{i \gt k} \frac{1}{(2i-1)^2} \\[4pt] &\approx \frac{2}{\pi^2 k} \end{aligned} \tag{5} $$

{% include plot.html src="low-rank/edge" w=736 h=290 mw=350 mh=310 alt="에지의 각도에 따라 특이값을 남긴 뒤의 오차" text="480×480 영상에 직선 에지 하나를 그리고 특이값을 k개 남겼다. 각도는 세로에서 기울어진 정도다." %}

오차를 1%로 줄이려면 45도에서 19개, 10도에서 4개, 2도에서 2개가 필요하다. 0.1%로 줄이려면 108개, 23개, 5개다. 에지가 하나뿐인데도 그렇다. 여러 방향의 에지가 있는 사진은 계수가 더 높다.

## 잡음이 있을 때

잡음이 섞인 행렬 $$\mathbf{Y}$$에서는 몇 개를 남길지가 달라진다. 크기가 $$n \times n$$이고 잡음의 표준편차가 $$\sigma$$일 때 모든 특이값을 $$\sigma\sqrt{n}$$으로 나눈 값으로 쓴다. 실제 특이값을 $$x$$, 잡음이 섞인 뒤의 특이값을 $$y$$라고 한다.

PCA 글에서 구한 식에 $$\gamma = 1$$, $$\ell = x^2$$을 넣으면 된다. 잡음만 있으면 특이값은 2를 넘지 않는다. $$x \gt 1$$이면 신호가 보이고, 특이값은 커지고 방향은 틀어진다.

$$ y = x + \frac{1}{x}, \quad c = 1 - \frac{1}{x^2} \tag{6} $$

$$c$$는 왼쪽 벡터의 $$\cos$$과 오른쪽 벡터의 $$\cos$$을 곱한 값이다. 이 성분을 크기 $$\eta$$로 남겼을 때의 오차는 두 계수 1 행렬의 차이다.

$$ x^2 + \eta^2 - 2x\eta c \tag{7} $$

잡음이 섞인 값을 그대로 써서 $$\eta = y$$이면 식 (6)을 넣어 $$2 + 3/x^2$$이 된다. 버리면 $$\eta = 0$$이라서 $$x^2$$이다. 두 값이 같아지는 곳은 $$x^4 - 2x^2 - 3 = 0$$, 곧 $$x = \sqrt{3}$$이다. 측정값으로 바꾸면 문턱값이 나온다.

$$ y = \sqrt{3} + \frac{1}{\sqrt{3}} = \frac{4}{\sqrt{3}} \approx 2.31 \tag{8} $$

잡음의 끝인 2보다 15% 크다 (Gavish와 Donoho, 2014). 2와 2.31 사이의 특이값은 신호에서 나온 것이 맞지만, 방향이 많이 틀어져서 남기면 오차가 더 커진다.

그대로 남기는 것보다 줄이는 편이 낫다. 식 (7)을 $$\eta$$로 미분하면 $$\eta = xc$$에서 가장 작다.

$$ \eta = x - \frac{1}{x} = \sqrt{y^2 - 4} \tag{9} $$

이때의 오차는 $$2 - 1/x^2$$이다 (Gavish와 Donoho, 2017). $$x$$를 몰라도 $$y$$만으로 계산되고, 2에서 끊기지 않고 0이 되므로 문턱값도 필요 없다.

{% include plot.html src="low-rank/rule" w=736 h=290 mw=350 mh=320 alt="실제 특이값에 따른 세 방법의 오차" text="신호 성분 하나의 오차. 점은 버리는 것과 남기는 것의 오차가 같은 \( x=\sqrt{3} \)이다. 단위는 \( \sigma^2 n \)이다." %}

500×500 난수 행렬로 20번씩 재면 $$x = 2$$에서 그대로 남긴 오차가 2.71(식 2.75), 줄인 오차가 1.74(식 1.75)다.

## 사진의 잡음 제거

표준편차 25인 잡음을 섞은 고양이 사진에 적용했다. 사진 전체를 한 행렬로 보면 식 (8)로 자른 결과가 27.30 dB다. 정답을 보고 가장 좋은 $$k$$를 골라도 27.31 dB이므로 문턱값은 잘 맞는다. 식 (9)로 줄이면 27.92 dB가 된다. 그런데 [Gaussian filter](/영상처리/2023/05/10/Gaussian-Filter/)는 30.57 dB다. 사진 한 장은 계수가 높아서 신호의 많은 부분이 문턱값 아래로 내려간다.

계수가 낮은 행렬은 비슷한 조각을 모아서 만든다. [BM3D](/영상처리/2023/12/10/BM3D/)처럼 8×8 조각마다 주변에서 비슷한 조각 64개를 찾아 행으로 쌓으면 64×64 행렬이 된다. 조각의 화소 수와 조각의 수를 같게 했으므로 식 (9)를 그대로 쓸 수 있다. 조각의 평균을 빼고, 특이값을 줄이고, 평균을 더해서 원래 자리에 겹쳐 놓는다.

{% include plot.html src="low-rank/noise" w=736 h=270 mw=350 mh=142 alt="사진 전체의 SVD와 비슷한 조각의 SVD로 잡음을 제거한 결과" text="표준편차 25인 잡음을 제거했다. 사진 전체의 SVD에는 가로세로 줄무늬가 남는다." %}

결과는 34.37 dB이고 BM3D는 35.11 dB다. 조각의 크기와 개수, 탐색 범위 말고는 고른 값이 없다. 평균을 뺀 뒤 남은 특이값은 모음마다 평균 0.7개뿐이다. 대부분의 모음에서 조각들의 차이가 잡음과 구별되지 않아서 평균만 남는다. WNNM도 비슷한 조각의 행렬에서 특이값마다 다른 크기로 줄인다 (Gu 외, 2014).

## 코드

크기를 절반으로 줄인 사진에서 저계수 근사와 두 가지 잡음 제거를 계산한다.

```python
import cv2
import numpy as np

def shrink(Y, sigma):
    """잡음 σ가 섞인 정사각 행렬의 특이값을 √(y²−4)로 줄인다"""
    U, s, Vt = np.linalg.svd(Y, full_matrices=False)
    c = sigma * np.sqrt(len(Y))
    y = np.maximum((s / c) ** 2 - 4, 0) ** 0.5
    return (U * (c * y)) @ Vt, np.count_nonzero(y)

def denoise(Y, sigma, p=8, r=12, step=4):
    """비슷한 p×p 조각 p²개를 모아 p²×p² 행렬로 만들고 줄인다"""
    H, W = Y.shape
    P = np.lib.stride_tricks.sliding_window_view(Y, (p, p))
    total, count = np.zeros((H, W)), np.zeros((H, W))
    for y in range(0, H - p + 1, step):
        for x in range(0, W - p + 1, step):
            y0, x0 = max(y - r, 0), max(x - r, 0)
            C = P[y0:y + r + 1, x0:x + r + 1]
            d = ((C - P[y, x]) ** 2).sum((2, 3)).ravel()
            i, j = np.unravel_index(np.argpartition(d, p * p)[:p * p],
                                    C.shape[:2])
            M = C[i, j].reshape(p * p, p * p)
            m = M.mean(0)
            X, k = shrink(M - m, sigma)
            X = (X + m).reshape(-1, p, p)
            for a, b, q in zip(i + y0, j + x0, X):
                total[a:a + p, b:b + p] += q / (1 + k)
                count[a:a + p, b:b + p] += 1 / (1 + k)
    return total / count

def psnr(A, B):
    return 10 * np.log10(255**2 / np.mean((A - B) ** 2))

img = cv2.imread('cat.webp', 0)
img = cv2.resize(img, (240, 240), interpolation=cv2.INTER_AREA)
img = img.astype(float)
U, s, Vt = np.linalg.svd(img)
for k in (5, 20, 60):
    A = (U[:, :k] * s[:k]) @ Vt[:k]
    print('%2d개: 숫자 %5d개, PSNR %.2f' % (
        k, k * (2 * 240 + 1), psnr(A, img)))

rng = np.random.default_rng(0)
noisy = img + rng.normal(size=img.shape) * 25
whole, k = shrink(noisy - noisy.mean(), 25)
print('잡음 %.2f' % psnr(noisy, img))
print('사진 전체 %.2f (%d개)' % (psnr(whole + noisy.mean(), img), k))
print('조각 모음 %.2f' % psnr(denoise(noisy, 25), img))
```

```
 5개: 숫자  2405개, PSNR 21.52
20개: 숫자  9620개, PSNR 30.86
60개: 숫자 28860개, PSNR 40.88
잡음 20.17
사진 전체 26.49 (21개)
조각 모음 32.16
```

겹치는 화소는 남은 특이값이 적은 모음에 더 큰 가중치를 주었다. 특이값이 적게 남을수록 잡음도 적게 남기 때문이다.

## 모델을 만들 때

완전 연결 층의 가중치 $$\mathbf{W}$$가 $$m \times n$$이면 곱셈이 $$mn$$번이다. 계수 $$k$$로 나누어 작은 행렬 두 개로 바꾸면 $$k(m+n)$$번이 된다. ViT-Ti/16의 MLP는 192×768이라서 $$k$$가 153 이하여야 계산이 줄어든다.

가중치의 SVD를 자르면 $$\Vert \mathbf{W} - \hat{\mathbf{W}} \Vert_F$$가 가장 작다. 하지만 모델에 중요한 것은 출력 $$\mathbf{x}\mathbf{W}$$의 오차다. 입력의 이차 적률을 $$\mathbf{S} = E[\mathbf{x}^\top\mathbf{x}]$$라고 쓰면 다음과 같다.

$$ E\Vert \mathbf{x}(\mathbf{W}-\hat{\mathbf{W}}) \Vert^2 = \Vert \mathbf{S}^{1/2}(\mathbf{W}-\hat{\mathbf{W}}) \Vert_F^2 $$

그래서 $$\mathbf{S}^{1/2}\mathbf{W}$$에 Eckart-Young 정리를 적용한다. 이 행렬의 오른쪽 특이벡터는 출력의 적률 $$\mathbf{W}^\top\mathbf{S}\mathbf{W}$$의 고유벡터이고, 앞의 $$k$$개를 열로 모아 $$\mathbf{Q}$$라고 하면 답은 출력을 그 방향에 투영한 것이다.

$$ \hat{\mathbf{W}} = (\mathbf{W}\mathbf{Q})\,\mathbf{Q}^\top \tag{10} $$

응답을 복원하도록 층을 나누는 방법과 같다 (Zhang 외, 2016). ViT-Ti/16의 MLP 행렬 24개를 한꺼번에 바꾸고 ImageNet 예시 사진 200장의 정확도를 쟀다. $$\mathbf{S}$$는 COCO 영상 120장에서 구했다. 원래 정확도는 86.0%다.

| $$k$$ | 기준 | 출력 오차 | 정확도 |
|---|---|---|---|
| 144 | 가중치 | 6.1% | 59.0% |
| 144 | 출력 | 2.4% | 73.5% |
| 96 | 가중치 | 18.7% | 2.0% |
| 96 | 출력 | 8.7% | 21.0% |

식 (10)은 가중치의 오차가 7.6%에서 10.9%로 더 큰데도 정확도가 높다. 다만 이 모델에서는 쓸 수 없는 결과다. $$k$$가 144이면 계산은 6%밖에 줄지 않는데 정확도가 12.5%p 떨어졌다. 특이값을 보면 이유를 알 수 있다. 큰 특이값 절반이 가진 제곱합이 평균 77%로, 같은 크기의 난수 행렬의 71%와 비슷하다. 192개 가운데 난수 행렬의 끝을 넘는 것은 평균 10개다. 작은 모델의 가중치에는 버릴 만한 방향이 거의 없다. 저계수로 바꾸기 전에 특이값의 분포를 난수 행렬과 비교해 보면 가능성을 미리 알 수 있다.

## 정리

- 앞의 특이값 $$k$$개를 남긴 행렬이 계수 $$k$$의 행렬 가운데 가장 가깝다.
- 사진 한 장은 계수가 높다. 기울어진 에지 하나만으로도 오차가 $$1/k$$로 느리게 줄어든다.
- 잡음의 크기를 알면 정사각 행렬의 특이값은 $$\sqrt{y^2-4}$$로 줄인다. 단위는 $$\sigma\sqrt{n}$$이다.
- 가중치를 저계수로 바꿀 때는 실제 입력을 넣어 출력의 오차를 기준으로 삼는다.

## 참고 문헌

- C. Eckart, G. Young, "The Approximation of One Matrix by Another of Lower Rank", Psychometrika, vol. 1, no. 3, pp. 211-218, 1936.
- M. Gavish, D. L. Donoho, "The Optimal Hard Threshold for Singular Values Is 4/√3", IEEE Transactions on Information Theory, vol. 60, no. 8, pp. 5040-5053, 2014.
- M. Gavish, D. L. Donoho, "Optimal Shrinkage of Singular Values", IEEE Transactions on Information Theory, vol. 63, no. 4, pp. 2137-2152, 2017.
- S. Gu, L. Zhang, W. Zuo, X. Feng, "Weighted Nuclear Norm Minimization with Application to Image Denoising", CVPR, 2014.
- X. Zhang, J. Zou, K. He, J. Sun, "Accelerating Very Deep Convolutional Networks for Classification and Detection", IEEE Transactions on Pattern Analysis and Machine Intelligence, vol. 38, no. 10, pp. 1943-1955, 2016.
