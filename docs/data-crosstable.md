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

## 결론
Stage 1·2 작업 후, 대조한 모든 엔티티에서 cross-page 수치가 일치. 유일한 fuzzy 지점은 "현재 시각" 종속 ("어제의 퍼포먼스" vs "오늘의 퍼포먼스") 로 홈 캡션의 집계 기준시간 툴팁으로 설명 가능.
