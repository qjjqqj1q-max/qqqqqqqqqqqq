# 배송 한 번의 지연, 멤버십 하나의 이탈 — Final Project Site

한림대학교 경영학과 AI 스마트워크 PBL 최종 프로젝트 웹사이트 (정적 사이트, 빌드 불필요).

## 구조
- `index.html` 메인 (데이터 시각화 · BGM/볼륨 · 모션 · 전자책 · 슬라이드 · AI 워크플로우)
- `motion.html` 모션 영상 페이지 (`/motion`)
- `ebook/` 인터랙티브 전자책 (`/ebook/`, StPageFlip 기반, 내용은 `ebook/content.js`에서 수정)
- `VERIFICATION.md` 원본 CSV 재계산 검증 기록
- `assets/` 보고서 PDF/DOCX, 슬라이드 PPTX, MP4, 전자책 이미지, 그래프, BGM

## 배포 (GitHub Pages)
1. 저장소 생성 후 이 폴더 전체를 푸시
2. Settings → Pages → Branch: `main` / `(root)` 선택
3. `https://<계정>.github.io/<저장소>/` 접속

## 로컬 실행
`python3 -m http.server 8000` 후 http://localhost:8000
