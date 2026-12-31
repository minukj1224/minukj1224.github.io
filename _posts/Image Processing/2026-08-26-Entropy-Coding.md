---
layout: post
title: "[영상처리] Huffman 부호와 산술 부호"
date: 2026-08-26 21:16:00 +0900
categories:
  - 영상처리
tags:
  - 영상처리
  - Image Compression
  - Entropy
  - Huffman Coding
  - Arithmetic Coding
excerpt: "기호 하나에 쓰는 비트 수의 하한이 엔트로피라는 것과 Huffman 부호가 1비트 아래로 내려가지 못하는 이유를 유도했다. 산술 부호에서 이웃 화소에 따라 확률을 바꾸면 28,800바이트인 고양이 마스크가 223바이트가 된다. 양자화한 ResNet-50 가중치가 얼마나 줄어드는지도 계산했다."
math: true
---

영상 압축의 마지막 단계는 기호를 비트열로 바꾸는 것이다. [JPEG](/영상처리/2023/03/13/DCT-and-JPEG/)에서는 양자화한 DCT 계수가 기호이고, [동영상 압축](/영상처리/2025/08/31/Motion-Compensation/)에서는 움직임 벡터와 잔차가 기호다. 자주 나오는 기호에 짧은 부호를 주면 전체가 짧아진다. 화소마다 몇 비트를 썼는지를 그림으로 나타냈다.

{% include plot.html src="entropy/hook" w=736 h=212 mw=350 mh=372 alt="고양이 사진과 마스크에서 화소마다 쓴 비트 수" text="색이 진할수록 비트를 많이 썼다. 모두 더하면 사진은 73.5 KB, 마스크는 223바이트다. 마스크의 비트는 2×2 화소의 최댓값으로 그렸다." %}

비트는 예측하기 어려운 곳에 쓰인다. 고양이의 윤곽과 털에는 많고, 마스크의 안쪽에는 거의 없다. 이 글에서 구한 내용은 다음과 같다.

1. 부호의 평균 길이는 엔트로피보다 짧을 수 없다. 다른 분포에 맞춘 부호를 쓰면 두 분포의 KL divergence만큼 길어진다.
2. Huffman 부호는 기호마다 길이가 정수인 부호 가운데 가장 짧다. 대신 기호 하나에 1비트보다 적게 쓸 수 없다.
3. 산술 부호는 기호열 전체를 구간 하나로 나타내서, 정수로 올리는 비용이 전체에서 1비트보다 작다.
4. 확률을 세는 데도 비트가 든다. 참고하는 이웃을 늘리면 어느 지점부터 파일이 다시 커진다.

## 부호의 길이와 확률

부호 사이에 구분하는 표시를 넣지 않으려면 어떤 부호도 다른 부호의 앞부분이 되면 안 된다. 이런 부호를 prefix 부호라고 한다. 부호 앞에 "0."을 붙여 이진 소수로 읽으면, 길이가 $$l$$인 부호로 시작하는 수들은 $$[0, 1)$$ 안에서 길이 $$2^{-l}$$인 구간이 된다. prefix 부호이면 구간들이 겹치지 않으므로 길이의 합이 1을 넘지 못한다.

$$ \sum_i 2^{-l_i} \le 1 \tag{1} $$

반대로 식 (1)을 만족하는 길이가 있으면 긴 구간부터 차례로 놓아서 prefix 부호를 만들 수 있다. 그래서 부호를 정하는 문제는 길이를 정하는 문제가 된다.

기호 $$i$$의 확률이 $$p_i$$일 때 평균 길이 $$L$$과 엔트로피 $$H = -\sum_i p_i \log_2 p_i$$의 차이를 구한다. $$q_i = 2^{-l_i}$$이라고 쓴다.

$$ L - H = \sum_i p_i \log_2 \frac{p_i}{q_i} \ge 0 \tag{2} $$

부등호는 $$\ln x \le x-1$$에서 나온다. $$\sum_i p_i \ln(q_i/p_i) \le \sum_i (q_i - p_i)$$이고, 오른쪽은 식 (1) 때문에 0보다 크지 않다 (Shannon, 1948).

확률이 $$p$$인 기호의 가장 좋은 길이는 $$-\log_2 p$$비트다. 분포 $$q$$에 맞춘 부호를 분포 $$p$$에 쓰면 식 (2)의 KL divergence만큼 길어진다. OpenCV는 JPEG 규격에 예로 실린 Huffman 표를 그대로 쓴다. `IMWRITE_JPEG_OPTIMIZE`를 켜서 사진마다 표를 새로 만들면 Kodak 사진 24장이 품질 50에서 평균 4.5%, 품질 75에서 1.9%, 품질 90에서 1.3% 작아진다. 계수는 그대로라서 화질은 같다.

## Huffman 부호

$$-\log_2 p$$는 대개 정수가 아니다. 정수로 바꿀 때 평균이 가장 짧아지는 방법이 Huffman 부호다 (Huffman, 1952). 확률이 가장 작은 두 기호를 합쳐 기호 하나로 만드는 일을 기호가 하나 남을 때까지 반복한다. 가장 짧은 이유는 세 단계로 보일 수 있다.

1. 가장 짧은 부호에서 길이가 가장 긴 부호에는 마지막 비트만 다른 짝이 있다. 짝이 없으면 마지막 비트를 지워도 prefix 부호이므로 더 짧아진다.
2. 그 짝의 자리에 확률이 가장 작은 두 기호 $$a$$, $$b$$를 넣어도 평균이 길어지지 않는다. 확률이 작은 기호가 긴 부호를 받기 때문이다.
3. $$a$$, $$b$$를 합치면 평균 길이는 정확히 $$p_a + p_b$$만큼 줄어든다. 그래서 합친 뒤의 문제에서 가장 짧은 부호를 구하면 원래 문제에서도 가장 짧다.

평균 길이는 합칠 때마다 나온 확률을 모두 더한 값이 된다. 모든 길이를 $$\lceil -\log_2 p_i \rceil$$로 정해도 식 (1)을 만족하므로, Huffman 부호의 평균은 엔트로피보다 1비트 이상 길지 않다.

480×480 고양이 사진의 밝기는 엔트로피가 7.537비트, Huffman 부호가 7.570비트다. 왼쪽 화소와의 차이로 바꾸면 3.224비트와 3.262비트가 된다. 기호가 많고 확률이 고르게 나뉘어 있으면 정수로 바꾸는 비용이 작다.

문제는 확률이 1에 가까운 기호다. $$-\log_2 p$$가 0에 가까워도 길이는 1비트다. 기호가 두 개뿐이면 확률과 상관없이 항상 1비트를 쓴다. 여러 기호를 묶어 하나로 보면 줄어든다.

{% include plot.html src="entropy/block" w=736 h=290 mw=350 mh=310 alt="흔한 기호의 확률에 따른 Huffman 부호의 길이와 엔트로피" text="기호가 두 종류일 때의 평균 길이. k개씩 묶어도 1/k비트보다 작아지지는 않는다." %}

확률이 90%이면 엔트로피는 0.469비트다. Huffman 부호는 2개씩 묶으면 0.645비트, 4개씩 묶으면 0.493비트다. JPEG도 같은 이유로 0의 개수와 그다음 계수의 크기를 묶어서 기호 하나로 만든다.

## 산술 부호

산술 부호는 기호마다 부호를 만들지 않고 기호열 전체를 구간 하나로 나타낸다 (Witten 외, 1987). $$[0, 1)$$에서 시작해서 기호가 나올 때마다 지금의 구간을 확률의 비율로 나누고 그 기호의 몫만 남긴다. 기호 $$n$$개를 처리한 뒤의 폭은 확률의 곱이다.

$$ w = \prod_{t=1}^{n} p(x_t) \tag{3} $$

복호할 때는 이 구간 안의 수 하나만 있으면 된다. 그 수가 어느 몫에 들어 있는지를 보면 첫 기호를 알 수 있다. 구간을 똑같이 나누면서 반복하면 나머지도 차례로 나온다.

폭이 $$2^{-m}$$ 이상인 구간에는 $$2^{-m}$$의 배수가 반드시 하나 있고, 그 수는 소수점 아래 $$m$$비트로 쓸 수 있다. 필요한 비트 수는 다음과 같다.

$$ \begin{aligned} m &= \lceil -\log_2 w \rceil \\[4pt] &\lt 1 - \sum_{t=1}^{n} \log_2 p(x_t) \end{aligned} \tag{4} $$

Huffman 부호에서 기호마다 들 수 있던 1비트가 전체에서 1비트로 바뀌었다.

실제로는 폭이 금방 부동소수점의 범위를 벗어나므로 정수로 계산한다. 폭을 32비트 정수로 두고, $$2^{24}$$보다 작아지면 폭과 시작 위치를 함께 256배 한다. 몫을 정수로 버려도 부호화와 복호가 똑같이 버리면 결과가 맞는다. 폭이 항상 $$2^{24}$$ 이상이므로 확률은 $$2^{-24}$$보다 적게 바뀐다. 고양이 마스크에서 식 (4)의 합은 222.5바이트이고 실제로 만든 파일은 223바이트다.

## 이웃에 따라 확률 바꾸기

식 (4)의 확률은 기호마다 달라도 된다. 복호하는 쪽에서 같은 확률을 계산할 수 있으면 된다. 그래서 먼저 부호화한 이웃 화소를 문맥 $$C$$로 삼아 확률을 바꾼다. 평균 길이는 조건부 엔트로피 $$H(X \vert C)$$가 되고, 줄어드는 양은 0보다 작을 수 없다.

$$ \begin{gathered} H(X) - H(X \vert C) \\[4pt] = \sum_c p(c)\, D\big(p(x \vert c)\, \Vert\, p(x)\big) \ge 0 \end{gathered} \tag{5} $$

이진 영상에 이 방법을 쓴 것은 오래되었다 (Langdon과 Rissanen, 1981). 고양이 마스크는 47%가 1이라서 화소를 따로 보면 0.997비트다. 왼쪽과 위쪽의 이웃 10개를 문맥으로 쓰면 화소당 0.008비트가 된다.

| 방법 | 크기 |
|---|---|
| 화소당 1비트 | 28,800바이트 |
| COCO의 run-length 문자열 | 1,294바이트 |
| PNG (1비트) | 1,045바이트 |
| 산술 부호, 이웃 10개 | 223바이트 |

윤곽을 이루는 화소가 1,455개이므로 윤곽 화소 하나에 1.2비트가 들었다. 사진에서도 이웃 화소의 변화량에 따라 문맥을 16개로 나누면 차이의 부호가 3.22비트에서 2.55비트로 줄어든다. 첫 그림의 사진이 이 결과다.

### 확률을 세는 비용

확률은 부호화하면서 센다. 어떤 문맥에서 0이 $$n_0$$번, 1이 $$n_1$$번 나왔으면 다음 기호가 1일 확률을 이렇게 둔다 (Krichevsky와 Trofimov, 1981).

$$ p(1) = \frac{n_1 + \frac12}{n_0 + n_1 + 1} \tag{6} $$

복호하는 쪽도 같은 수를 셀 수 있으므로 표를 보내지 않아도 된다. 대신 처음에는 확률이 맞지 않아서 비트를 더 쓴다. 기호 $$n = n_0 + n_1$$개에 대해 식 (6)을 모두 곱하면 순서와 상관없이 개수로만 정해지고, Stirling 공식으로 길이를 구할 수 있다.

$$ \begin{gathered} -\log_2 \frac{\Gamma(n_0+\frac12)\,\Gamma(n_1+\frac12)}{\pi\,\Gamma(n+1)} \\[4pt] \approx nH\!\left(\frac{n_1}{n}\right) + \frac12 \log_2 \frac{\pi n}{2} \end{gathered} \tag{7} $$

첫 항은 확률을 처음부터 알 때의 길이이고, 둘째 항이 확률을 세는 비용이다. 문맥 없이 마스크를 부호화하면 둘째 항은 식으로 9.23비트, 계산으로도 9.23비트다. 이 비용은 문맥마다 든다. 이웃을 하나 늘리면 문맥이 최대 두 배가 되므로 계속 늘릴 수는 없다. COCO의 물체 마스크 300개에서 이웃의 수를 바꾸어 보았다.

{% include plot.html src="entropy/ctx" w=736 h=290 mw=350 mh=310 alt="참고한 이웃 화소 수에 따른 COCO 마스크의 평균 크기" text="COCO 마스크 300개의 평균. 조건부 엔트로피는 확률을 처음부터 정확히 알 때의 크기다." %}

이웃 12개에서 143바이트로 가장 작고, 그 가운데 33바이트가 확률을 세는 비용이다. 다른 마스크 300개로 확률을 미리 구해 두고 그대로 쓰면 이웃 16개에서 123바이트가 된다. 작은 마스크를 많이 저장할 때는 표를 미리 만들어 두는 편이 낫다. 같은 마스크가 COCO의 run-length 문자열로는 평균 583바이트다.

확률을 몇 비트로 저장하는지도 중요하다. H.264의 산술 부호는 드문 기호의 확률을 0.01875보다 낮추지 않는다 (Marpe 외, 2003). 그러면 흔한 기호에도 $$-\log_2(1-0.01875) = 0.027$$비트가 든다. 같은 하한을 고양이 마스크에 두면 223바이트가 975바이트로 늘어난다. 거의 다 맞히는 기호를 화소마다 부호화할 때는 확률의 하한이 파일의 크기를 정한다. 16×16 블록마다 전체가 같은 값인지를 먼저 보내고 섞인 블록만 화소마다 부호화하면 304바이트가 된다.

## 코드

Huffman 부호의 길이와 이진 영상의 산술 부호를 구현했다. 시작 위치 `low`를 자릿수 제한이 없는 Python 정수로 두어서 자리올림을 따로 처리하지 않았다. 복호할 때는 시작 위치에서 얼마나 떨어져 있는지만 `code`에 둔다.

```python
import heapq
import cv2
import numpy as np

def huffman(count):
    """기호마다 부호의 길이를 구한다."""
    heap = [(int(c), i, [i]) for i, c in enumerate(count) if c > 0]
    heapq.heapify(heap)
    length = np.zeros(len(count), int)
    key = len(count)
    while len(heap) > 1:
        a, b = heapq.heappop(heap), heapq.heappop(heap)
        merged = a[2] + b[2]
        length[merged] += 1
        heapq.heappush(heap, (a[0] + b[0], key, merged))
        key += 1
    return length

NEAR = [(0, 1), (1, 0), (1, 1), (1, -1), (0, 2), (2, 0),
        (1, 2), (1, -2), (2, 1), (2, -1)]

def binary_coder(shape, image=None, data=None):
    """이진 영상을 산술 부호로 바꾼다. data를 주면 복호한다."""
    H, W = shape
    X = np.zeros((H + 2, W + 4), int)       # 위 두 행과 양옆 두 열은 0
    if image is not None:
        X[2:, 2:-2] = image
    X = X.tolist()
    count = {}
    low, width, size = 0, 1 << 32, 4
    if data:
        data = data + bytes(H * W)          # 뒤에는 0이 이어진다
        code = int.from_bytes(data[:4], 'big')
    for y in range(2, H + 2):
        for x in range(2, W + 2):
            key = 0
            for dy, dx in NEAR:
                key = 2 * key + X[y - dy][x - dx]
            c = count.setdefault(key, [1, 1])
            part = width * c[1] // (c[0] + c[1])
            if data:
                X[y][x] = int(code < part)
            bit = X[y][x]
            if bit:
                width = part
            else:
                low, width = low + part, width - part
                if data:
                    code -= part
            c[bit] += 2
            while width < 1 << 24:
                low, width = low << 8, width << 8
                if data:
                    code = code << 8 | data[size]
                size += 1
    if data:
        return np.array(X)[2:, 2:-2]
    s = width.bit_length() - 1              # 구간 안의 2^s의 배수
    value = -(-low >> s) << s
    return value.to_bytes(size, 'big').rstrip(b'\0')

img = cv2.imread('cat.webp', 0)
img = cv2.resize(img, (240, 240), interpolation=cv2.INTER_AREA)
diff = np.diff(img.astype(int), axis=1) + 255
for name, v in (('밝기', img), ('차이', diff)):
    c = np.bincount(v.ravel())
    p = c[c > 0] / c.sum()
    print('%s: 엔트로피 %.3f, Huffman %.3f' % (
        name, -(p * np.log2(p)).sum(), (c * huffman(c)).sum() / c.sum()))
mask = cv2.threshold(img, 0, 1, cv2.THRESH_BINARY | cv2.THRESH_OTSU)[1]
data = binary_coder(mask.shape, mask)
png = cv2.imencode('.png', mask * 255, [
    cv2.IMWRITE_PNG_BILEVEL, 1, cv2.IMWRITE_PNG_COMPRESSION, 9])[1]
print('이진 영상: 화소당 1비트 %d, PNG %d, 산술 부호 %d바이트' % (
    mask.size // 8, len(png), len(data)))
print('복호한 영상과 같음:',
      np.array_equal(binary_coder(mask.shape, data=data), mask))
```

```
밝기: 엔트로피 7.533, Huffman 7.566
차이: 엔트로피 4.027, Huffman 4.052
이진 영상: 화소당 1비트 7200, PNG 1115, 산술 부호 470바이트
복호한 영상과 같음: True
```

이진 영상은 사진에 [Otsu 이진화](/영상처리/2024/08/03/Otsu-Thresholding/)를 적용한 것이다. 크기는 절반이지만 털과 배경에 작은 조각이 많아서 앞의 마스크보다 파일이 크다.

## 모델을 만들 때

양자화한 가중치도 엔트로피 부호로 줄일 수 있다. 얼마나 줄어드는지는 분포의 폭으로 정해진다. 가중치를 [양자화](/영상처리/2023/09/04/Quantization-and-Dithering/)할 때 채널마다 절댓값의 최댓값을 단계 $$M$$에 맞추고(8비트이면 127), 그 최댓값이 표준편차의 $$r$$배라고 한다. 정규 분포의 미분 엔트로피 $$\log_2(\sigma\sqrt{2\pi e})$$에서 간격 $$r\sigma/M$$의 로그를 빼면 양자화한 값의 엔트로피가 된다.

$$ H \approx \log_2 \frac{M\sqrt{2\pi e}}{r} \tag{8} $$

ResNet-50의 가중치 2,550만 개에서 $$r$$은 평균 5.2다. 8비트이면 식은 6.66비트이고 직접 센 값은 6.68비트다.

| 가중치 | 엔트로피 | Huffman |
|---|---|---|
| 8비트 | 6.68 | 6.71 |
| 4비트 | 2.55 | 2.60 |
| 8비트, 90%가 0 | 1.17 | 1.71 |
| 4비트, 90%가 0 | 0.77 | 1.30 |

8비트 모델은 엔트로피 부호를 써도 16%만 줄어든다. 4비트는 36%가 줄어든다. 아래 두 행은 층마다 작은 가중치 90%를 0으로 바꾼 것이다. 0에 1비트를 써야 하는 Huffman 부호가 엔트로피보다 46%, 70% 길다. Deep Compression은 0이 아닌 값 사이의 거리를 저장한 뒤에 Huffman 부호를 써서 이 문제를 피한다 (Han 외, 2016).

이렇게 줄인 크기는 저장하고 전송할 때만 유효하다. 계산하려면 원래 비트 수로 풀어야 하므로 실행 중의 메모리는 그대로다.

식 (2)는 학습에서도 나온다. 분류 모델의 cross entropy는 모델의 확률에 맞춘 부호로 정답을 저장할 때의 평균 길이다. 정답의 분포를 $$p$$, 모델을 $$q$$라고 하면 엔트로피와 KL divergence의 합이고, 학습으로 줄일 수 있는 것은 뒤의 항뿐이다.

## 정리

- 기호 하나의 가장 좋은 길이는 $$-\log_2 p$$비트다.
- Huffman 부호는 기호가 많고 확률이 고를 때 쓴다. 흔한 기호의 확률이 1에 가까우면 묶거나 산술 부호를 쓴다.
- 산술 부호에서 압축률을 정하는 것은 부호기가 아니라 문맥으로 구한 확률이다.
- 문맥을 늘릴 때는 문맥마다 $$\frac12\log_2 n$$비트쯤 더 드는 것을 함께 계산한다.

## 참고 문헌

- C. E. Shannon, "A Mathematical Theory of Communication", Bell System Technical Journal, vol. 27, no. 3, pp. 379-423, 1948.
- D. A. Huffman, "A Method for the Construction of Minimum-Redundancy Codes", Proceedings of the IRE, vol. 40, no. 9, pp. 1098-1101, 1952.
- G. G. Langdon, J. Rissanen, "Compression of Black-White Images with Arithmetic Coding", IEEE Transactions on Communications, vol. 29, no. 6, pp. 858-867, 1981.
- R. E. Krichevsky, V. K. Trofimov, "The Performance of Universal Encoding", IEEE Transactions on Information Theory, vol. 27, no. 2, pp. 199-207, 1981.
- I. H. Witten, R. M. Neal, J. G. Cleary, "Arithmetic Coding for Data Compression", Communications of the ACM, vol. 30, no. 6, pp. 520-540, 1987.
- D. Marpe, H. Schwarz, T. Wiegand, "Context-Based Adaptive Binary Arithmetic Coding in the H.264/AVC Video Compression Standard", IEEE Transactions on Circuits and Systems for Video Technology, vol. 13, no. 7, pp. 620-636, 2003.
- S. Han, H. Mao, W. J. Dally, "Deep Compression: Compressing Deep Neural Networks with Pruning, Trained Quantization and Huffman Coding", ICLR, 2016.
