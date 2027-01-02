# minukj1224.github.io

영상처리와 컴퓨터비전 논문 리뷰 블로그. Jekyll로 만들고 GitHub Pages로 배포한다. <https://minukj1224.github.io>

**© Jeong Minuk. 무단 전재 금지, 인용 시 출처 표기.** 글의 일부를 인용할 때는 제목과 주소를 함께 적는다. 논문 그림처럼 저작권이 다른 사람에게 있는 것과 테마의 라이선스는 [LICENSE.md](LICENSE.md)에 적었다.

## 글 쓰기

`_posts` 아래에 `YYYY-MM-DD-이름.md`로 저장한다.

```yaml
---
title: "[논문리뷰] 논문 원제 (약칭)"
last_modified_at: 2026-01-29
categories:
  - 논문리뷰
tags:
  - Object Detection
  - CVPR 2025
excerpt: "목록에 보이는 한두 문장"
math: true
---

> CVPR 2025. [[논문 링크](https://arxiv.org/abs/0000.00000)] [[Github](https://github.com/owner/repo)]  
> 저자: 이름 (소속)  
> 출판일: 2025년 1월 1일 (arXiv)
```

- 제목의 약칭은 목록에 크게 나온다. 약칭이 제목 맨 앞에 있으면(`YOLO-Master: ...`) 괄호 없이 써도 된다.
- 맨 앞의 인용 블록에서 학회, 저자, 소속, 출판일, 논문과 코드 주소를 읽어 글 머리와 목록에 쓴다.
- 글의 주제는 태그로 정한다. 태그를 앞에서부터 보면서 `_data/topics.yml`의 `tags`에 처음으로 있는 주제를 쓴다.
- 영상처리 글의 묶음도 태그로 정한다. `_data/series.yml`의 `tags`에 처음으로 있는 묶음에 들어가고, 묶음 안에서는 날짜 순서로 나온다. 맞는 태그가 없는 글은 맨 끝의 "그 밖의 글"에 들어간다.
- 수식은 `$$ ... $$`로 쓴다. 문장 안에서도 같다.
- 소개 절의 첫 번째 번호 목록에는 이 글에서 확인한 내용을 적는다. 글에서는 색이 있는 바탕에 나오고, 홈에는 항목마다 첫 문장이 나온다. 첫 문장은 72자 이내로 쓰고 수식을 넣지 않는다. 그보다 길거나 수식이 있는 문장은 홈에 나오지 않는다.
- `h2`, `h3` 제목으로 목차를 만든다. 제목 끝의 `(식 3)`, `(Table 2)`는 목차에서 빠진다.
- 글의 날짜를 바꾸면 주소도 바뀐다. 머리말에 옛 주소를 `redirect_from: /영상처리/2026/01/02/Fourier-Series/`처럼 적으면 옛 주소로 들어와도 새 주소로 넘어간다. 앞뒤의 `/`를 빼지 않는다.

## 글에 붙는 그림

논문 리뷰의 제목 아래, 목록, 아키텍처 모아 보기(`/architecture/`)에는 그 논문의 구조 그림이 나온다. 글마다 파일 세 개를 넣는다. `이름`은 글 파일 이름에서 날짜를 빼고 빈칸을 `_`로 바꾼 것이다.

| 파일 | 내용 |
| --- | --- |
| `assets/img/figures/이름.webp` | 제목 아래에 나오는 그림 |
| `assets/img/figures/이름-s.webp` | 목록에 나오는 그림 (880×440) |
| `_data/figures/이름.yml` | 설명(`text`), 논문의 그림 번호(`from`), 크기(`width`, `height`) |

`tools/paper_figure.py`가 논문 PDF에서 그림을 잘라 세 파일을 만든다.

```sh
pip install pymupdf pillow
python3 tools/paper_figure.py find paper.pdf               # 그림 설명과 쪽 번호
python3 tools/paper_figure.py view paper.pdf 4 view.png    # 눈금을 보고 상자를 고른다
python3 tools/paper_figure.py cut paper.pdf 4 55,60,556,292 PFT "PFT 전체 구조" "Figure 2"
```

- 전체 구조 그림을 쓴다. 구조 그림이 없는 논문은 제안 방법을 나타내는 그림을 쓴다.
- 그림 아래에 설명과 그림 번호가 나오고, 그림 번호는 논문으로 연결된다. `note`를 적으면 그림 번호 대신 그 문장이 나온다.
- LeNet, AlexNet, VGGNet은 논문의 층 구성을 보고 다시 그렸다.
- 영상처리 기초 글의 그림은 고양이 사진과 눈밭 나무 사진을 처리한 결과이다.
- 파일이 없는 글은 그림 없이 나온다.

## 본문 그림

영상처리 글의 본문에는 직접 계산한 그림을 넣는다. PC용 `assets/img/image-processing/폴더/이름.webp`와 휴대폰용 `이름-m.webp`를 같이 두고 글에서 이렇게 쓴다.

```liquid
{% include plot.html src="폴더/이름" w=736 h=430 mw=350 mh=640 alt="그림을 대신하는 설명" text="그림 아래에 나오는 설명" %}
```

`w`, `h`는 PC용 크기이고 `mw`, `mh`는 휴대폰용 크기이다. `text` 안의 수식은 `\( ... \)`로 쓴다.

## 첫 화면, 메뉴, 소개

- 첫 화면의 제목과 그 아래 문장은 `_data/profile.yml`의 `headline`과 `lead`에 적는다.
- 맨 아래의 "오늘 방문자"는 무료 카운터 [Abacus](https://github.com/JasonLovesDoggo/abacus)에 날짜마다 따로 센다. 브라우저마다 하루에 한 번만 세고, 날짜는 한국 시간이다. 카운터에서 쓰는 이름은 `_config.yml`의 `visitors`에 적는다. 지우면 세지 않고 화면에도 나오지 않는다. 카운터에 연결되지 않을 때는 숫자만 나오지 않는다.
- 소개 글은 `about.md`에 쓴다. 그 아래의 "경력"은 `_data/profile.yml`의 `career`에 적는다.
- 글 아래와 모든 페이지의 맨 아래에 나오는 저작권 문구는 `_data/profile.yml`의 `rights`에 적는다.
- 위쪽 메뉴는 `_data/navigation.yml`에 적는다. 논문 리뷰에서 펼쳐지는 주제는 `_data/topics.yml`에 적은 순서대로 `group`마다 나오고, 영상처리에서 펼쳐지는 묶음은 `_data/series.yml`에서 읽는다.
- 영상처리 글을 모은 페이지(`/image-processing/`)에는 글마다 `excerpt`의 첫 문장이 나온다. 앞의 번호는 날짜 순서이다.
- 글이 없는 묶음은 나오지 않는다. 묶음이 다섯 개를 넘으면 홈에는 묶음마다 네 편씩만 나오고 OpenCV 기초가 함께 나온다. 모은 페이지의 위쪽에는 묶음으로 바로 가는 목록이 생긴다.

## 그 밖의 그림

홈의 첫 화면은 눈 덮인 언덕의 나무 사진이다. PC에는 `assets/img/cover/wide.webp`, 휴대폰에는 `tall.webp`가 나온다. 영상처리 글의 묶음에는 `assets/img/series/id.webp`(800×500)가 나온다. `id`는 `_data/series.yml`에 적은 것이고, 그림이 없는 묶음은 글자만 나온다.

| 그림 | 만든 방법 |
| --- | --- |
| 주파수 분석 | 사각파의 푸리에 급수를 항의 수만큼 더한 결과 |
| 필터와 보간 | 고양이 사진의 기울기 크기 |
| 잡음과 복원 | 잡음을 더한 나무 사진(왼쪽)과 non-local means 결과(오른쪽) |
| 밝기와 색 | OKLab의 L = 0.76 단면에서 sRGB로 나타낼 수 있는 색 |
| 이진 영상과 형태 | Otsu로 나눈 나무와 나무까지의 거리 변환 |
| 특징점과 매칭 | 나무 사진과 회전하고 줄인 사진 사이의 SIFT 대응 |
| 기하와 카메라 | 렌즈 왜곡을 넣은 체커보드와 검출한 코너 |
| 분할과 움직임 | 고양이 사진의 superpixel(SLIC)과 고양이의 경계 |
| 압축과 표현 | 고양이 사진의 저계수 근사 (왼쪽부터 rank 2, 8, 28, 120) |
| OpenCV 기초 | 나무 사진의 밝기 조절, 회전, Canny 에지, 이진화 |

홈의 "주제"에는 주제마다 무엇을 하는 기술인지 보여 주는 그림(`assets/img/topics/id.webp`, 640×480)이 나온다. 납땜 볼과 칩 사진은 직접 그린 것이고, 그 위의 결과는 모델을 실행해서 얻었다.

| 그림 | 만든 방법 |
| --- | --- |
| `object-detection` | 고양이 사진에 RF-DETR을 실행해 점수가 0.5를 넘은 상자 |
| `anomaly-detection` | 납땜 볼 그림에 PatchCore를 실행한 이상 점수와 그 경계 |
| `segmentation` | 고양이 사진을 SAM 2.1로 나눈 영역 |
| `classification` | 고양이 사진에 EfficientNetV2를 실행한 상위 3개 class의 확률 |
| `ocr` | 칩 그림에 PP-OCR을 실행한 글자 영역과 인식 결과 |
| `restoration` | 잡음(σ = 50)을 더한 나무 사진과 SwinIR로 잡음을 없앤 결과 |
| `super-resolution` | 절반으로 줄인 고양이 사진과 Real-ESRGAN으로 4배 확대한 결과 |
| `enhancement` | 어둡게 만든 고양이 사진과 MIRNetv2로 밝힌 결과 |
| `generation` | DDPM의 noise schedule로 잡음을 더한 고양이 사진 (t = 999, 290, 105, 0) |
| `quantization` | ViT의 가중치 분포와 4비트로 양자화한 값의 분포 |
| `architecture` | 고양이 사진을 넣은 ResNet-50의 단계별 특징 맵 |

## 구성

| 위치 | 내용 |
| --- | --- |
| `_data/profile.yml` | 첫 화면의 문구, 소개의 경력, 저작권 문구 |
| `_data/topics.yml` | 주제 이름과 태그, 메뉴의 묶음 |
| `_data/series.yml` | 영상처리 글의 묶음 |
| `_data/figures/` | 글마다 붙는 그림의 설명과 출처 |
| `_data/navigation.yml` | 위쪽 메뉴 |
| `_layouts/home.html` | 홈 |
| `_layouts/post.html` | 글 |
| `_layouts/gallery.html` | 아키텍처 모아 보기 |
| `_layouts/series.html` | 영상처리 글 모음 |
| `_layouts/about.html` | 소개 |
| `_layouts/dates.html` | 전체 글 |
| `_layouts/redirect.html` | 날짜를 바꾼 글의 옛 주소에서 새 주소로 넘기는 화면 |
| `_includes/panel.html` | 메뉴에서 펼쳐지는 목록 |
| `_includes/ids.html` | 태그를 보고 글마다 주제나 묶음을 정하고 글 수를 세는 부분 |
| `_includes/meta.html` | 제목과 인용 블록에서 약칭, 학회, 주소를 뽑고 주제와 그림을 정하는 부분 |
| `_includes/record.html` | 인용 블록에서 저자, 소속, 출판일을 뽑는 부분 |
| `_includes/notes.html` | 소개 절의 번호 목록에서 홈에 보일 문장을 뽑는 부분 |
| `search.json` | 글 검색에 쓰는 목록 |
| `assets/css/site.css` | 스타일 전체 |
| `assets/css/fonts.css`, `assets/fonts` | 글꼴 (Pretendard, STIX Two Text, JetBrains Mono) |
| `assets/js/site.js` | 글 검색과 거르기, 그림 크게 보기, 목차, 화면 밝기 전환, 코드 복사 |
| `tools/paper_figure.py` | 논문 PDF에서 그림을 자르는 도구 |

글꼴은 모두 SIL Open Font License 1.1을 따른다. 라이선스 원문은 `assets/fonts`에 있다.

## 로컬에서 보기

```sh
bundle install
bundle exec jekyll serve
```
