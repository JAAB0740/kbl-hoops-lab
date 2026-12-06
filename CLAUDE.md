# KBL HOOPS LAB — CLAUDE.md

Next.js 14.2.5 + React 18.3.1 + Tailwind 3.4.4 + TypeScript 5.4.5. 로컬·Vercel 양쪽 배포. 데이터는 파일 기반 (`data/season/{code}/*.json`), DB 없음. 크론은 GitHub Actions ([.github/workflows/auto-fetch.yml](.github/workflows/auto-fetch.yml)).

## 핵심 명령어

```powershell
npm run dev                   # localhost:3000
npm run build                 # production build
npm run lint
npm run fetch:all             # 전체 KBL API 수집 (NODE_TLS_REJECT_UNAUTHORIZED=0 로컬만)
```

## 데이터 흐름

1. `.github/workflows/auto-fetch.yml` cron (평일 21:33/21:53/22:17 KST, 주말 16:33/16:53/19:03/19:23, 매일 23:07/06:07) → `scripts/fetch-*.mjs` → `data/season/{code}/*.json` → `git commit chore(data):`.
2. 서버 컴포넌트가 JSON 정적 import ([lib/data.ts](lib/data.ts), [lib/heroCards.ts](lib/heroCards.ts), [lib/seasonStatus.ts](lib/seasonStatus.ts)).
3. 클라이언트 컴포넌트는 서버가 계산한 값을 prop으로 받음 (hydration mismatch 방지 — [components/Scoreboard.tsx](components/Scoreboard.tsx) `todayKey` prop 참조).

## 데이터 레이아웃

`data/season/{code}/`: boxscores, clutch, four-factors, games, hustle, match-charts, match-details, players{,-info,-detail,-advanced}, shooting, standings, team-{stats,advanced,filtered}, last-fetch.log.

- `code`=49는 2026-27 현재 시즌. 과거 시즌 39/41/43/45/47 아카이브. 매핑은 [lib/kblSeason.ts:28](lib/kblSeason.ts:28) `getCurrentSeason`.
- 각 JSON top-level에 `fetchedAt` ISO 문자열 존재. 참조 전 freshness 확인.
- 팀 코드 매핑: [lib/data.ts](lib/data.ts), [lib/teamMarker.ts](lib/teamMarker.ts), [lib/teamLogos.ts](lib/teamLogos.ts).

## 농구 산식 (검증됨, 재사용 필수)

- Game Score (Hollinger): [lib/heroCards.ts:182](lib/heroCards.ts:182) `gameScore(r: BoxRecord)` — 재구현 금지, 호출.
- 선수 아키타입 임계값: [lib/archetype.ts:85](lib/archetype.ts:85) `ARCHETYPE_THRESHOLDS` — 조정은 export된 상수 수정으로.
- Standout (시즌 평균 대비 Δ): [lib/standout.ts](lib/standout.ts) `recentPlayerStandouts`.
- Team Style (ORtg/DRtg/Pace/3PA%): [lib/teamStyle.ts](lib/teamStyle.ts) — team-advanced JSON에서 로드, 재계산 안 함.
- 시즌 상태 분기: [lib/seasonStatus.ts:25](lib/seasonStatus.ts:25) `SeasonStage` (`regular-ongoing`/`semi-*`/`final-*`/`final-done` 등).

PER, ORtg, DRtg, Pace, NetRtg는 KBL API `players-advanced.json`/`team-advanced.json`에서 로드되며 **사이트에서 재계산하지 않음**. 공식 변경 금지.

## 레이아웃

```
app/               page.tsx(홈), api/{player-stats,team-stats}, {standings,team,players,games,compare,playoffs,archive}/season/[code]/
components/        58개 (HeroCards, Scoreboard, MatchupLab, StandingsTable, LeadersTabs, StandoutList, PlayersExplorer, TeamAnalytics, PlayoffBracket 등)
lib/               30+ 서버/클라이언트 공유 유틸
scripts/           node ESM fetch/parse 스크립트
data/season/{N}/   시즌별 JSON
public/teams/      팀 로고 svg/png (약자 파일명)
.github/workflows/ auto-fetch.yml
```

## 디자인 시스템

Tailwind 팔레트 ([tailwind.config.ts](tailwind.config.ts)): court(배경 950→500), ink(텍스트 50→700), flame(주황 CTA), hoop(초록 승), buzzer(핑크 패/라이브), neon(스카이 정보). 기본 폰트 14px, card rounded-lg, chip 유틸은 `.chip`.

**디자인 원칙** (Impeccable audit 통과 기준):
- ink-500은 구분자/장식 전용. 캡션/라벨 텍스트는 ink-400 이상 (WCAG AA 4.5:1).
- 기능성 텍스트 하한 11px. 10px 금지.
- `.card` 중첩 금지 (nested-card antipattern).
- live/pulsing dot은 실시간 데이터에만. cron 기반 정적 데이터에는 정적 dot.
- 수치는 `.stat-num` (tabular-nums).
- 모바일 nav 가로 스크롤 시 우측 fade 힌트 유지 ([components/TopNav.tsx](components/TopNav.tsx)).

## Windows 환경

- Shell: PowerShell 5.1 (`&&`/`||` 없음). Bash 도구 병용.
- 콘솔 UTF-8 자동. 
- `npm run fetch:*`는 로컬에서 `NODE_TLS_REJECT_UNAUTHORIZED=0` 필요 (KBL SSL 체인 깨짐). CI는 env로 설정됨. prod 코드에 넣지 말 것.

## 배포

Vercel 자동 배포 (main branch). `.vercel/project.json` 미커밋. `vercel` CLI 미설치 — 상태 확인은 `https://kbl-hoops-lab.vercel.app/` live 사이트 확인 또는 GitHub Actions UI.

## 개발 원칙 (수정 시 지킬 것)

1. **기존 기능·데이터 보존** — refactor 시 UI output/데이터 shape 변경 금지. [data/season/](data/season/) 파일은 크론만 수정.
2. **공통 컴포넌트 재사용** — HeroCards/Scoreboard/MatchupLab/StandingsTable/LeadersTabs/StandoutList/PlayersExplorer/TeamAnalytics 먼저 확인.
3. **산식·데이터 정의 일관성** — [lib/heroCards.ts:182](lib/heroCards.ts:182) `gameScore`, [lib/archetype.ts:85](lib/archetype.ts:85) `ARCHETYPE_THRESHOLDS`, [lib/teamStyle.ts](lib/teamStyle.ts) 외 재정의 금지.
4. **KST 기준 처리** — `new Date()` 로 날짜 문자열 만들 때 반드시 `+9h` 오프셋 또는 `+09:00` suffix 사용. 서버(UTC)/클라이언트(KST) 불일치 = hydration 에러. 패턴: [app/page.tsx:35](app/page.tsx:35) `todayKstISO()`, [components/Scoreboard.tsx:25](components/Scoreboard.tsx:25) `todayKey` prop.
5. **임의 데이터 금지** — 실제 JSON에 없는 수치/선수/경기를 화면에 렌더링 금지. 데이터 없음은 빈 상태로 표시 (예: MatchupPendingCard).
6. **수집 시각 ≠ 현재 시각** — `fetchedAt` 는 데이터 생성 시각, 사용자에게 보이는 "업데이트" 캡션에만 표시. 경기 상태 판정은 `Date.now()` 기준.
7. **회귀 테스트** — 수정 후 로컬 `npm run dev` + Playwright 또는 built-in browser로 영향 페이지 검증.
8. **UI 수정 = 브라우저 검증 필수** — type check/lint만으론 불충분. `.claude/skills/impeccable/scripts/impeccable shot <url>` 또는 browser pane으로 실제 렌더 확인.
9. **반응형 검증** — 1920/1440/768/390 4개 뷰포트에서 `docW ≤ innerWidth+1` 확인. nav 모바일 스크롤 clip, 테이블 가로 overflow 체크.
10. **민감정보 보호** — KBL API는 공개(no key). `.env*` 생성 금지. 토큰 로컬 사용 시 `.gitignore` 확인.
11. **홈페이지 밀도·가독성 유지** — 14px base + rounded-lg + 2열 pair 레이아웃 ([app/page.tsx](app/page.tsx)). 섹션 추가 시 above-fold 2 screens 이하.

## 커스텀 스킬 ([.claude/skills/](.claude/skills/))

프로젝트 전용 skill: `kbl-data-validator`, `basketball-analytics`, `sports-dashboard-design`, `game-preview-generator`, `kbl-site-qa`, `performance-audit`, `data-pipeline-monitor`, `seo-optimizer`. 각 SKILL.md 참조.

## 알려진 이슈

- recharts 2.12.7 `XAxis`/`YAxis` `defaultProps` React 경고 ([components/CustomScatter.tsx:139](components/CustomScatter.tsx:139)) — recharts 3.x 업그레이드 필요. 런타임 영향 없음.
- `.git/objects/pack` commit-graph 쓰기 경고 반복 (파일 lock). 기능 영향 없음, `git gc --prune=now` 로 정리 가능.
