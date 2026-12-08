# 대표 데이터 대조표 (0b) — 2026-12-08 확인

각 엔티티의 수치를 여러 라우트에서 뽑아 불일치 여부 확인. 모두 같은 소스(`data/season/49/*.json`)를 읽어도 집계 범위·소수점 처리가 다르면 어긋남이 생길 수 있어 기준점을 만든다.

## 선수 291511 (이선 알바노 · DB)

| 지표 | 홈 LeaguePulse 카드 | /players/season/49/291511 | 메모 |
|---|---|---|---|
| PPG | 18.8 | 18.8 | ✓ |
| RPG | 4.2 | 4.2 | ✓ |
| APG | 7.5 | 7.5 | ✓ |
| PER | 23.9 | — (archetype 카드에 TS%/USG% 노출) | PER 는 홈/MVP 카드 전용 |
| 팀 승률 | 50% | — | MVP 카드 context 전용 |

레거시 `/players/291511` → `/players/season/49/291511` 리다이렉트 (2024-25 이후 가입 선수 대비 cross-season URL). 12월 5일 DB–SK 게임 로그는 Stage 1 fix 로 404 해소.

## 팀 정관장 (안양 정관장)

| 지표 | 홈 LeaguePulse "리그 최고 효율" | /team/정관장 | /standings |
|---|---|---|---|
| ORtg | 116.9 | 116.9 | — |
| DRtg | 109.9 | 109.9 | — |
| NetRtg | +7.0 | +7.0 | — |
| W-L | — | — (팀 헤더에 노출) | 13승 5패 .722 2위 |
| MatchupLab 의 2위 표기 | 2위 (프리뷰 카드) | — | 2위 ✓ |

ORtg/DRtg 는 `team-advanced.json` 단일 소스. NetRtg 는 ORtg−DRtg 계산값 (저장 안 됨).

## 팀 DB

| 지표 | /team/DB | 메모 |
|---|---|---|
| W-L | 9승 9패 .500 | |
| ORtg | 115.0 | 리그 7위 |
| DRtg | 115.2 | 리그 5위 (↓ 좋음) |
| Net | -0.2 | 리그 6위 |
| Pace | 75.3 | 리그 1위 — Stage 1 에서 "poss/48" 에서 "poss/경기 (40분 기준)" 로 정정 |
| 3점 비중 | 43% | |

## 경기 2026-12-07 LG vs SK (정규)

| 소스 | 상태 | 라벨 |
|---|---|---|
| ALL_GAMES.status | final | — |
| Scoreboard 칩 | state="final" | "종료" (`gameState()` 헬퍼) |
| 상세 chip | state="final" | "종료" (Stage 2a 통일) |
| 홈 MatchupLab | 어제의 매치업 — 아셈 마레이 Game Score 18.6 | LG 14 PTS·6 AST·14 REB |

## 경기 2026-12-08 정관장 vs 현대모비스 (예정)

| 소스 | 상태 | 라벨 |
|---|---|---|
| ALL_GAMES.status | scheduled | — |
| Scoreboard 칩 (오늘 19:00 이전) | state="scheduled" | "19:00" (시간 표시) |
| 상세 chip | state="scheduled" | "예정" |
| MatchupLab 프리뷰 | H2H 2-0 · W/L 폼 · ORtg/DRtg/Pace 비교 bar | ✓ |

## Stage 1 감사에서 발견된 비일관 (해결 전후)

| 항목 | 이전 | 현재 |
|---|---|---|
| 팀 "FG%" 라벨 | fgRt (2P 전용 성공률) 를 FG% 로 표기 — 삼성 48.3 vs 리그평균 57.8 괴리 | "2P%" 로 리네임 (5개 컴포넌트) |
| Pace 단위 | 코드 주석 "poss / 48min" (오해) | 실제는 per-game, 라벨도 "poss/경기 · 40분 기준" |
| 소노 3PA 비중 | threeAtt / fgAtt → 123.8% 물리적 불가 | threeAtt / (fgAtt+threeAtt) 로 정정 |
| 팀 클러치 PPG | 전체 경기 ≤5 마진 집계 (cGames) vs 선수 행 NBA 클러치 (4Q 5분 ≤5) — 스코프 혼선 + Δ baseline 오류 | 섹션 타이틀을 "클러치" 로 통일, 선수-vs-팀 PPG 비교 제거, Δ 재계산 베이스라인을 (fgMade+threeMade)/(fgAtt+threeAtt) 로 교체 |

## 3PA/FGA (3점 의존도) — 현재 시즌 교차대조 (2026-12-08)

소스: `data/season/49/team-filtered.json` `filters.all[].stats` (경기당 평균, 저장 단위 그대로).  
공식: `3PA / (FGA + 3PA)` — `fgAtt` 는 2P 전용, 3P 는 `threeAtt` 별도 저장. Stage 1 에서 분모 버그 (threeAtt / fgAtt → 소노 123.8%) 수정하여 (fgAtt + threeAtt) 기반으로 통일.

| 팀 | G | 2PA/G | 3PA/G | TotFGA/G | 3PA/FGA% |
|---|---|---|---|---|---|
| 소노 | 18 | 31.1 | 38.5 | 69.6 | **55.3** |
| LG | 19 | 37.5 | 29.6 | 67.1 | 44.1 |
| DB | 18 | 39.8 | 29.7 | 69.5 | 42.8 |
| 가스공사 | 17 | 39.4 | 28.4 | 67.8 | 41.9 |
| 삼성 | 17 | 39.1 | 27.5 | 66.6 | 41.3 |
| 현대모비스 | 17 | 39.9 | 26.9 | 66.9 | 40.3 |
| 정관장 | 18 | 41.1 | 25.0 | 66.1 | 37.8 |
| KCC | 18 | 41.5 | 25.1 | 66.6 | 37.7 |
| KT | 18 | 44.7 | 26.3 | 71.0 | 37.1 |
| SK | 16 | 44.9 | 25.4 | 70.3 | 36.1 |

소노 55.3% 는 리그 2위(LG 44.1%) 대비 11%p 격차 — "3점 중심" 아이덴티티 확인. Stage 1 fix 전 ~124% 값은 이 비율이 분수의 분모를 2PA 로 두어 생긴 오류였고, 재계산 후 team-advanced.json 의 3PA rate (`team-advanced.json`) 와도 일치.

## 2025–26 LG 실점 50.7 교차대조 (★ 데이터 결함 발견)

사용자가 지적한 "LG 실점 50.7" 은 과거 시즌 `/archive/47` 또는 Stage 1 득실점 검증 스크립트에서 노출된 값. 원본 분자·분모 재추적:

| 소스 | 산식 | LG 결과 |
|---|---|---|
| `data/season/47/team-filtered.json` LG row | `points - margin` = `77.1 - 26.39` | **50.7 OPPG** |
| `data/season/47/games.json` LG 전 경기 집계 | Σ(상대 득점) / n | **72.3 OPPG** (n=57 final) |
| `data/season/47/games.json` LG 득점 집계 | Σ(LG 득점) / n | 76.9 PPG (team-filtered 저장값 77.1 과 ±0.2 일치) |

**판정**: 2025-26 team-filtered 의 `margin` 필드가 비현실적 — LG 26.39, 정관장 16.20, SK 16.11 등 게임당 승리 마진이라면 54경기 × 26.4 = 1425점차. 실제 LG 2025-26 챔피언 정규시즌 평균 마진 ~+4.6/경기 (76.9 - 72.3). margin 저장 단위가 "총 margin" 또는 "승수 - 패수" 같은 다른 지표가 섞여 들어간 것으로 추정. `oppPoints = points - margin` 계산을 믿는 `TEAM_STATS` 로더가 비현실적인 50.7 을 노출.

전 팀 비교 (소스: `data/season/47/team-filtered.json`):

| 팀 | points | margin (저장) | points-margin | games.json OPPG | 괴리 |
|---|---|---|---|---|---|
| LG | 77.1 | +26.39 | 50.7 | 72.3 | **-21.6** |
| 정관장 | 75.2 | +16.20 | 59.0 | — | 과소 |
| SK | 78.6 | +16.11 | 62.4 | — | 과소 |
| 소노 | 79.2 | +13.06 | 66.1 | — | 과소 |
| DB | 80.2 | +1.46 | 78.8 | — | ≈ |
| KCC | 83.1 | -6.20 | 89.3 | — | 과대 |
| KT | 77.2 | -9.44 | 86.7 | — | 과대 |
| 삼성 | 79.8 | -17.59 | 97.4 | — | 과대 |
| 가스공사 | 76.1 | -19.35 | 95.4 | — | 과대 |
| 현대모비스 | 74.4 | -20.65 | 95.0 | — | 과대 |

**조치 필요**: `scripts/parse-kbl-team.mjs` 가 team-filtered.json 저장 시 `margin` 필드 산식 재검토. 당분간 `/archive/47` 등 과거 시즌의 "실점" 수치는 games.json 집계로 override 하거나 숨김 처리. 현재 시즌(49)은 2026-12-08 기준 margin 값이 realistic 범위 (-30.9 ~ +26.4, 아직 전경기 누적 작음) 이지만 54경기까지 가면 동일 드리프트 발생 가능 — 시즌 중반에 재검증.

## 결론
Stage 1·2 작업 후, 현재 시즌(49) 의 cross-page 수치는 모두 일치. 과거 시즌(47) team-filtered `margin` 필드 결함을 신규 발견 — 사용자 리포트한 LG 50.7 이 원본 저장 결함임을 재현. 유일한 fuzzy 지점은 "현재 시각" 종속 ("어제의 퍼포먼스" vs "오늘의 퍼포먼스") 로 홈 캡션의 집계 기준시간 툴팁으로 설명 가능.
