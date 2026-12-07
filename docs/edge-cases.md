# 엣지 케이스 리스트 (0c)

실제 발견된 또는 발견 가능한 경계 조건. 운영자 혼자 보는 사이트지만 KBL 상위 피드가 간헐적으로 어긋나므로 데이터 결손·형상 변이는 상시 가능.

## 데이터 결손

| 케이스 | 어디서 발생 | 현재 처리 | 위험 |
|---|---|---|---|
| `homeScore == null && awayScore == null` (경기 완료인데 점수 미반영) | KBL API 피드 종료 플래그만 먼저 올 때 | `teamScoringBefore` 등 집계 함수가 `continue` 로 스킵 | 승률·마진 집계 누락, 당일 리더보드가 1경기 분량 늦게 반영 |
| boxscore 존재하지 않음 (`byGmkey[gmkey]` 없음) | 플레이오프·올스타·EASL 등 KBL stats API 가 박스스코어를 발행 안 하는 경기 | `getBoxScore()` 가 null 반환 → 상세 페이지에서 BoxScoreTable 섹션 생략 | 선수 game-log 가 해당 경기 라인을 못 그림 |
| `gmkey` 자체가 비어있음 (옛 시드 데이터) | 2024-25 이전 아카이브 일부 레거시 | `gameHref()` 가 `gameToId()` fallback | — |
| `homeShort` 혹은 `awayShort` 가 비어있음 | 외부 팀명 변경, EASL 신생 팀 | `gameToId()` 가 `-${short}` 로 빈 세그먼트 → `findGameById` 정규식 매칭 실패 → 404 | `gameHref()` 사용 강제 (Stage 1b) — 하지만 레거시 `Link href=/games/…` 가 남아있을 가능성 |
| 선수 pcode 는 있지만 `players-detail.json` 에 매칭 없음 | 아시아쿼터 중도 교체, 외국선수 트라이아웃 미등록 | `getPlayerProfileForSeason()` 가 null 반환 → `notFound()` | 홈 LeaguePulse 가 해당 선수를 레코드 상위로 뽑으면 링크 404 (헤드카드는 데이터 교차검증 전제라 저위험) |

## 상태 전이

| 케이스 | 처리 |
|---|---|
| 예정시각 지났는데 status 가 아직 `scheduled` | `gameState()` → `pending`, Scoreboard/상세에서 "집계 대기" chip |
| OT 전적 (`match-details.json` 의 `homeEq[]` 배열) | `QuarterScoreBox` 가 OT 열 자동 생성 (Stage 1e verify 통과) |
| 시즌 개막 전 (모든 팀 0-0) | `standingsAsOf()` 가 모든 팀 `rank: null` 반환, 홈 상단 "개막 전" 서브텍스트 |
| 플레이오프 시리즈 1차전 후 (3-0 vs 3-4) | `seriesGames` 는 같은 라운드·같은 쌍만 필터, G1/G7 숫자 표기 |
| 리뷰 시점이 다른 날 (오늘의 vs 어제의 퍼포먼스) | `pickTopPerformer()` 가 최신 종료일자 기준, LeaguePulse 타이틀 문자열 "오늘/어제" 로 분기 |

## URL·링크

| 케이스 | 처리 |
|---|---|
| 아카이브 시즌 경기 URL (`/games/season/47/…` vs 현재 `/games/[id]`) | 두 route 모두 `findGameById` 공통 사용, 2a 이후 상태 라벨도 통일 |
| `/players/[id]` (레거시 current-season only URL) | 리다이렉트 shim `app/players/[id]/page.tsx` 가 현재 시즌의 `/players/season/{code}/{id}` 로 보냄 |
| `/team?short=X` (레거시 query-string URL) | `/team/[short]` 로 리다이렉트 |
| Compare 딥링크 (`?mode=player&a=…&b=…`) 에서 pcode 가 유효하지 않을 때 | `teamIds`/`playerIds` Set 검사 후 invalid 면 기본 pair 로 리셋 (Stage 2d) |
| gmkey 안에 `/` 문자 (이론상 없지만) | `encodeURIComponent()` 로 보호 |

## 라벨/시각

| 케이스 | 처리 |
|---|---|
| hydration mismatch (server UTC vs client KST) | `gameState()` 가 KST 명시 (`+09:00`) 로 Date 파싱 → 서버·클라 결과 동일 |
| 360px 모바일에서 sticky header overflow | `-mx-3 md:mx-0` (Stage 2f 에서 `-mx-6` 버그 수정) |
| 모바일 테이블 (`w: 530px`) | 테이블 부모가 `overflow-x-auto` → body 는 안 넘침 (snapshot 확인) |
| 외국팀명 "San marcos University" 처럼 2단어 미만 | `stripNickname()` 이 1-2 단어는 그대로 유지 (별명 제거 안함) |
| 선수 archetype 분류 불가 | PlayerProfile 에서 "자동 분류된 archetype" fallback 라벨 |

## 소스 피드 변경

| 가능성 | 감지 수단 |
|---|---|
| KBL stats endpoint 스키마 변경 | `scripts/verify-season-totals.mjs` (Stage 1e) 가 Q 합 vs 최종 점수 식별 식 체크 |
| 쿼터 수 변경 (국제대회 식 전환) | QuarterScoreBox 는 `home[]` 배열 길이로 쿼터 수 유도 → 자동 적응 |
| 선수 소속팀 중도 이적 | `players-detail.json` 의 teamShort 가 피드 최신값 → trade 발생 시 리플렉트 |
| 로고 URL 변경 (team logos CDN) | `teamLogoSrc()` 가 로컬 fallback 사용 |

## 모니터링 공백 (아직 자동화 없음)

- 특정 경기의 boxscore 반영 지연 (final flag 는 있으나 byGmkey 결손) — 수동 cleanup 필요
- 아시아쿼터 신규 선수 추가 시 archetype thresholds 재계산 트리거 없음
- LeaguePulse 가 이상치 (예: 1경기만 뛴 선수의 PER 40+) 를 상위로 뽑을 가능성 — 최소 경기 수 필터 있는지 코드 확인 권장
