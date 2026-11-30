# 📈 Stock Compass AI — Next.js 모바일웹

> AI 코칭 기반 주식 투자 플랫폼 — 모바일 최적화 Next.js 앱

## 🗂️ 화면 구성

| 탭 | 설명 |
|---|---|
| 🧭 나침반 `app/page.jsx` | 10종목 시세 · AI 종목 분석 |
| 💹 모의투자 `app/simulator/page.jsx` | 초기자금 1천만원 · 가격 변동 · AI 코치 채팅 |
| 📰 뉴스분석 `app/news/page.jsx` | Claude AI or 네이버 API 감성 분석 (-100~+100) |
| 📚 학습 `app/learn/page.jsx` | 7단계 주식 기초 커리큘럼 · 퀴즈 |

## ✨ 주요 기능

- **모바일 최적화**: 최대 너비 430px, 하단 탭 네비게이션
- **다크 사이버펑크 테마**: `bg:#06090f`, `accent:#00c8f0`, `accent2:#00e8a0`
- **AI 종목 분석**: Claude API 연동 (투자 점수·리스크·체크리스트)
- **실시간 가격 변동**: 4초마다 종목별 변동성(vol) 반영
- **뉴스 감성 분석**: Claude 웹서치 or 네이버 검색 API
- **API 키 보안**: `sessionStorage` 저장 (브라우저 세션 종료 시 자동 삭제)

## 🛠️ 기술 스택

- **Next.js 16** (App Router, JSX)
- **React 19**
- **Claude API** (`claude-sonnet-4-20250514`)
- **네이버 검색 API** (선택)
- **Vercel** 배포

## 🚀 로컬 실행

```bash
npm install
npm run dev
# http://localhost:3000
```

## 🔑 API 키 설정

앱 실행 후 나침반 탭 > 종목 선택 > API 키 입력 모달에서 설정

- **Claude API Key**: [console.anthropic.com](https://console.anthropic.com)
- **네이버 Client ID/Secret**: [developers.naver.com](https://developers.naver.com) (선택)

## 📱 배포

[Vercel](https://vercel.com)에 GitHub 연동 후 자동 배포
