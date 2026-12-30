# minukj1224.github.io

영상처리와 컴퓨터비전 논문 리뷰 블로그. Jekyll로 만들고 GitHub Pages로 배포한다. <https://minukj1224.github.io>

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

- 제목의 약칭은 목록과 글 머리에 크게 나온다. 약칭이 제목 맨 앞에 있으면(`YOLO-Master: ...`) 괄호 없이 써도 된다.
- 맨 앞의 인용 블록에서 학회, 저자, 논문과 코드 주소를 읽어 글 머리의 표와 목록에 쓴다.
- 글의 주제는 태그로 정한다. 태그를 앞에서부터 보면서 `_data/topics.yml`의 `tags`에 처음으로 있는 주제를 쓴다.
- 수식은 `$$ ... $$`로 쓴다. 문장 안에서도 같다.

## 글에 붙는 그림

논문 리뷰의 제목 옆과 목록에는 그 논문의 구조 그림이 나온다. 글마다 파일 세 개를 넣는다. `이름`은 글 파일 이름에서 날짜를 빼고 빈칸을 `_`로 바꾼 것이다.

| 파일 | 내용 |
| --- | --- |
| `assets/img/figures/이름.webp` | 제목 옆에 나오는 그림 |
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
- 가로가 세로의 3배 이상인 그림은 제목 아래에 화면 폭으로 놓인다.
- LeNet, AlexNet, VGGNet은 논문의 층 구성을 보고 다시 그렸다.
- 영상처리 기초 글의 그림은 고양이 사진과 눈밭 나무 사진을 처리한 결과이다.
- 파일이 없는 글은 그림 없이 나온다.

## 본문 그림

영상처리 글의 본문에는 직접 계산한 그림을 넣는다. PC용 `assets/img/image-processing/폴더/이름.webp`와 휴대폰용 `이름-m.webp`를 같이 두고 글에서 이렇게 쓴다.

```liquid
{% include plot.html src="폴더/이름" w=736 h=430 mw=350 mh=640 alt="그림을 대신하는 설명" text="그림 아래에 나오는 설명" %}
```

`w`, `h`는 PC용 크기이고 `mw`, `mh`는 휴대폰용 크기이다. `text` 안의 수식은 `\( ... \)`로 쓴다.

## 그 밖의 그림

홈 상단 그림은 `assets/img/hero`에 있고, 칸의 이름과 연결할 주제는 `_data/hero.yml`에 적는다. 소개 페이지의 주제별 그림은 `assets/img/topics`에 있다. 모두 같은 두 사진을 모델에 넣어 얻은 출력이다.

| 그림 | 쓴 모델 |
| --- | --- |
| Detection | YOLOE-11L |
| Segmentation | SAM 2.1-L |
| Depth, Quantization | Depth Anything V2 |
| Features, Classification, Model Architecture | ViT-L/14 (TIPS, Depth Anything V2-L의 encoder) |
| Anomaly Detection | PatchCore (feature는 Depth Anything V2-L의 encoder) |
| OCR | PP-OCRv4 |
| Super-Resolution | SwinIR |
| Image Enhancement | MIRNetv2 |
| Image Restoration | Restormer |

## 구성

| 위치 | 내용 |
| --- | --- |
| `_data/topics.yml` | 주제 이름과 태그 |
| `_data/figures/` | 글마다 붙는 그림의 설명과 출처 |
| `_data/hero.yml` | 홈 상단 그림의 칸 |
| `_includes/meta.html` | 제목과 인용 블록에서 약칭, 학회, 주소를 뽑고 주제와 그림을 정하는 부분 |
| `assets/css/site.css` | 스타일 전체 |
| `assets/js/home.js` | 상단 그림의 원본 비교, 글 거르기와 검색 |
| `assets/js/site.js` | 화면 밝기 전환, 그림 크게 보기, 목차, 코드 복사 |
| `tools/paper_figure.py` | 논문 PDF에서 그림을 자르는 도구 |

## 로컬에서 보기

```sh
bundle install
bundle exec jekyll serve
```
