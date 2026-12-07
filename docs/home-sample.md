# 홈 샘플 (Stage 2 종료 시점)

## 베이스
- `html { font-size: 14px }` (`app/globals.css:12`) — 데이터 밀도 우선 (기존 19px 에서 축소)
- 모든 Tailwind text-* 수치가 14px 베이스 기준으로 작동 (예: `text-[11px]` 의 실제 렌더 크기 = 11px)

## 디자인 토큰 (`tailwind.config.ts`)
- 배경: `court-950 → 500` (dark → 밝은 중립)
- 텍스트: `ink-50 → 700`
- 포인트:
  - `flame-*` (앰버/오렌지) — primary brand
  - `hoop-*` (에메랄드) — 승·긍정 지표
  - `buzzer-*` (로즈) — 라이브·경고
  - `neon-*` (스카이) — 정보 보조
- 쉐도우: `court-glow`, `card-hover`
- 폰트: Pretendard (`next/font/local`), fallback Inter

## 샘플 스크린샷
- 데스크톱 1440: `home-desktop-1440.jpg`
- 모바일 390: `home-mobile-390.jpg`

## Stage 2 적용분
- Scoreboard · MatchupLab · LeadersTabs · StandoutList · HeroCarousel 모두 14px 베이스 + 토큰 팔레트
- 홈 상단 캡션 3분화: 수집 시각 / 최신 반영 경기 / 집계 기준 (각 `title` 툴팁 포함)
- MatchupLab 관전 포인트 한 줄 (`line-clamp-2`) + 두 팀 비교 딥링크 (`?mode=team&a=…&b=…`)
- PlayerProfile sticky 헤더 `-mx-3` 모바일 overflow fix (이전: `-mx-6` → 360px 뷰포트에서 21px overshoot)
