# 지표 감사 (1d)

데이터 소스: KBL 공식 API (`api-stats.kbl.or.kr`). Scope: season 49 기준.

## 1. 팀 FG% — **불일치 확인**

| 화면 | 표시값 (삼성) | 코드 | 소스 | 실제 의미 |
|---|---:|---|---|---|
| 순위 (`FilterableStandings:173`) | **57.6%** | `t.stats.fgPct` | `team-filtered.json filters.all[].stats.fgPct` | **2P FG%** (분자 2P made, 분모 2P att) |
| 팀 상세 — 선수표 (`team/[short]:767`) | **57.6%** | `p.avg.fgPct` | 선수별 `fg/fgA` → 2P 전용 | 2P FG% |
| 비교 (`CompareClient:31,89`) | 팀값 동일 | `fgPct` | team-filtered | 2P FG% |
| 결승 매치업 카드 (`FinalsMatchupCard:43`) | 팀값 동일 | `x.stats.fgPct` | team-filtered | 2P FG% |
| 선수 게임로그 (`PlayerGameLog:245`) | **47.8%** (삼성 전 경기 sum/sum) | `ratio("fgt","fgtA")` | box `fgt/fgtA` (total FG, 2P+3P) | **진짜 FG%** |

**원인**: KBL `filtered` endpoint 의 `fg/fgA/fgRt` 는 **2점 전용**. fetch 와 매핑이 이것을 그대로 `fgMade/fgAtt/fgPct` 로 네이밍 ([app/api/team-stats/route.ts:117-125](app/api/team-stats/route.ts), [app/api/player-stats/route.ts:117-119](app/api/player-stats/route.ts)). 화면은 이를 "FG%" 로 표시 → 사용자 눈엔 두 지표가 같은 이름.

**집계 규칙 (현재 코드 그대로)**:
- 2P FG% (team-filtered 경로): 분자 = Σ 2P made / N_games, 분모 = Σ 2P att / N_games, pct = KBL 사전 계산 `fgRt`. 소수 1자리 반올림.
- 진짜 FG% (box 경로): Σ fgt / Σ fgtA × 100. 소수 1자리.
- 시간 단위: per-game 평균 (경기 경계, 쿼터 가중 없음). 표본: regular season final 만.

**권장 fix** (별도 승인 요):
- team-filtered 기반 모든 display 의 라벨을 "**2P%**" 로 변경, 혹은
- 라벨 유지 시 분자·분모를 box `fgt/fgtA` 집계로 교체 (게임 수 × per-game 평균).

## 2. LG-SK 프리뷰 3PA 비중 — **임팩트 수정 적용**

| 지표 | 수정 전 | 수정 후 | 위치 |
|---|---:|---:|---|
| 3PA 비중 (LG) | 78.6% | **44.0%** | `GamePreviewPoints:114` label="3점 시도 비중" |
| 3PA 비중 (소노) | **123.8%** (impossible) | 55.3% | 전체 teamStyle 소비처 |

**원인**: [`lib/teamStyle.ts`](lib/teamStyle.ts) `threeRate = threeAtt / fgAtt * 100`. 분모 `fgAtt` 는 2P only. 소노는 threeAtt(38.5) > fgAtt(31.1) 라 100% 초과.

**적용 fix (이 커밋 포함)**: 분모를 `fgAtt + threeAtt` (= 총 FGA) 로 교체. 결과값이 리그 36-55% 범위로 정상화. `lib/teamStyle.ts:53-59`.

**영향 화면**: `GamePreviewPoints` (경기 상세 프리뷰), `MatchupLab` (홈), `PlayerProfile` 의 pace/3pa 비교 — 모두 teamStyle 재사용.

## 3. 정관장 클러치 PPG 9.3 — **스코프 불일치, 표시 리뷰 필요**

| 요소 | 값 | 출처 |
|---|---:|---|
| 정관장 ≤5점차 game-level 횟수 (`cGames`) | 8경기 (5승 3패) | `ALL_GAMES` filter |
| sum(player.points × player.games) 합 | 74 | `clutch.json players.regular` 중 teamName4=정관장 (12 rows) |
| clutchPPG | **74/8 = 9.3** | [`app/team/[short]/page.tsx:281`](app/team/[short]/page.tsx:281) |
| 시즌 PPG (full-game) | 83.9 | `team-filtered.all.stats.points` |
| 표시된 Δ | **-74.6** | 비교 틀림 |

**원인**: `clutch.json players.regular[].points` 는 KBL 공식 "**4Q 마지막 5분 & 5점차 이내 상황**" 의 per-game 평균 득점 (NBA clutch 정의와 동일). 소수점 분 단위. 페이지 캡션(`"4쿼터 마지막 5분이 아닌 game-level"`) 은 `cGames` 측에만 해당 — `rows` 는 여전히 NBA-clutch 분 범위. 두 스코프를 섞어 Δ 를 계산 → 무의미.

**권장 fix (별도 승인 요)**:
- `clutchPPG` 타일 제거 또는 "클러치 분당 득점 (4Q 마지막 5분 · ≤5점차)" 로 리네임 + Δ 제거
- FG%·3P%·FT% 타일도 scope 가 player clutch-min 이라 "≤5점차 전체 경기 평균" 이 아님 — 같은 리네임 필요

## 4. Pace poss/48 → **poss/game 표기 수정 적용**

| 팀 | pace 값 | 의미 |
|---|---:|---|
| DB | 75.3 | KBL regulation 40분 경기 기준 per-game possessions |
| LG | 70.9 | 동일 |

**원인**: `lib/teamStyle.ts:42` 주석, `GamePreviewPoints:92` hint, `PlayerProfile:1436` hint, `TeamAnalytics:506` title 모두 "poss/48" 또는 "48m" 표기. KBL 1쿼터 10분 × 4 = 40분 공식. KBL API `pace` 는 per-game raw (40분 기준), 48분 정규화 아님.

**적용 fix (이 커밋 포함)**: `lib/teamStyle.ts:42` 주석 "poss / 48min" → "per-game poss" 교정. UI hint 는 승인 후 일괄 변경.

**권장 fix (별도 승인 요)**: 다음 hint/title 모두 "poss/48" → "poss/경기" 또는 "per game":
- [`components/GamePreviewPoints.tsx:92`](components/GamePreviewPoints.tsx:92) `hint="poss/48"`
- [`components/PlayerProfile.tsx:1436`](components/PlayerProfile.tsx:1436) `hint: "페이스 (포제션/48분)"`
- [`components/TeamAnalytics.tsx:506`](components/TeamAnalytics.tsx:506) `title="Pace (per 48m)"`

---

# 과거 시즌 득실점 자동 검증 (1e)

스크립트: [`scripts/verify-season-totals.mjs`](scripts/verify-season-totals.mjs).

| season | regular final | total pts | home-court Δ | Q+OT sum match | PPG consistency |
|---|---:|---:|---:|---|---|
| 49 | 87 | 14,718 | +190 | 87/87 | 10/10 (±0.05) |
| 47 | 270 | 42,161 | +447 | 290/290 | 10/10 |
| 45 | 270 | 41,695 | +35 | 307/307 | 10/10 |
| 43 | 270 | 45,109 | +497 | 306/306 | 10/10 |
| 41 | 270 | 43,176 | +296 | 307/307 | 7/7 |
| 39 | 270 | 43,567 | +453 | 289/289 | 7/7 |

**검증 항목**:
1. Σ wins = Σ losses (팀별 승·패 parity) ✓ 전 시즌
2. gmkey 중복 ✓ 없음
3. `status="final"` 인데 homeScore/awayScore 반쪽 null ✓ 없음
4. match-details `home[]+homeEq[]` sum = games.json homeScore ✓ 1,586/1,586 경기
5. games.json 경기합 PPG vs team-filtered `stats.points` ✓ 전 시즌 전 팀 (±0.05)

**제외한 identity**: Σhome vs Σaway — 홈 어드밴티지로 당연히 다름 (평균 +35 ~ +497점). identity 로 쓰면 안 됨. 스크립트 주석에 명시.

**시즌 41·39 가 "7/7"로 뜨는 이유**: 현재 10팀인데 당시 리스트가 7개 (team-filtered.all 길이 = 7). 데이터 소스 자체 특이. 수집 scope 확인 필요 (별도 조사 과제).
