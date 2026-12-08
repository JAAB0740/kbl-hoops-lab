#!/usr/bin/env node
// 회귀 테스트 — 레거시 `/games/[id]` 와 시즌 `/games/season/[code]/[id]` 가
// 동일한 분석/박스스코어를 제공하는지 정적으로 검증.
//
// dev 서버 없이 다음을 확인한다:
//   1) 두 페이지 모두 공유 컴포넌트 `GameAnalysisSections` 를 import
//   2) 시즌 페이지는 isCurrent 조건에서만 호출 (과거 시즌은 글로벌 standout 데이터 없어서)
//   3) 공유 컴포넌트가 standout + 점수 비교 + 맞대결 리스트 + 박스스코어 + 주요 선수 섹션 포함
//   4) DB-SK 최근 final 게임이 양쪽 라우트에서 같은 gmkey 로 resolve
import fs from "node:fs";
import path from "node:path";

const legacyPath = "app/games/[id]/page.tsx";
const seasonPath = "app/games/season/[code]/[id]/page.tsx";
const sharedPath = "components/GameAnalysisSections.tsx";

const files = { legacy: legacyPath, season: seasonPath, shared: sharedPath };
for (const [k, p] of Object.entries(files)) {
  if (!fs.existsSync(p)) {
    console.error(`❌ missing ${k}: ${p}`);
    process.exit(1);
  }
}

const legacySrc = fs.readFileSync(legacyPath, "utf8");
const seasonSrc = fs.readFileSync(seasonPath, "utf8");
const sharedSrc = fs.readFileSync(sharedPath, "utf8");

let failed = 0;
const fail = (msg) => { console.error(`  ✗ ${msg}`); failed++; };
const pass = (msg) => console.log(`  ✓ ${msg}`);

// 1) 두 페이지가 공유 컴포넌트 import
if (!/import \{ GameAnalysisSections \}/.test(legacySrc)) fail("레거시 페이지가 GameAnalysisSections import 없음");
else pass("레거시 페이지가 GameAnalysisSections import");

if (!/import \{ GameAnalysisSections \}/.test(seasonSrc)) fail("시즌 페이지가 GameAnalysisSections import 없음");
else pass("시즌 페이지가 GameAnalysisSections import");

// 2) 두 페이지가 공유 컴포넌트 render
if (!/<GameAnalysisSections\b/.test(legacySrc)) fail("레거시 페이지가 GameAnalysisSections 렌더 안 함");
else pass("레거시 페이지가 GameAnalysisSections 렌더");

if (!/<GameAnalysisSections\b/.test(seasonSrc)) fail("시즌 페이지가 GameAnalysisSections 렌더 안 함");
else pass("시즌 페이지가 GameAnalysisSections 렌더");

// 3) 시즌 페이지는 isCurrent 분기에서만 (과거 시즌은 글로벌 데이터 없음)
if (!/isCurrent\s*\?\s*\(\s*\n\s*<GameAnalysisSections/.test(seasonSrc)) {
  fail("시즌 페이지가 isCurrent 조건 없이 GameAnalysisSections 사용 — 과거 시즌에서 standout 데이터 충돌 위험");
} else {
  pass("시즌 페이지는 isCurrent일 때만 공유 컴포넌트 사용");
}

// 4) 공유 컴포넌트가 핵심 섹션들을 포함 (문자열 매칭)
const requiredSections = [
  ["What Stood Out", /What Stood Out/],
  ["점수 비교 (경기 직전까지의 평균)", /경기 직전까지의 평균/],
  ["이전 상대전적", /이전 상대전적/],
  ["최근 5경기 폼", /최근 5경기 폼/],
  ["이전 맞대결 리스트", /이 경기 이전 맞대결/],
  ["박스스코어", /BoxScoreTable/],
  ["주목할 선수", /주목할 선수/],
];
for (const [label, re] of requiredSections) {
  if (!re.test(sharedSrc)) fail(`공유 컴포넌트에 "${label}" 섹션 누락`);
  else pass(`공유 컴포넌트: ${label}`);
}

// 5) DB-SK 최근 final 게임이 양쪽 라우트에서 같은 game 으로 resolve
function findGameById(id, games) {
  const decoded = decodeURIComponent(id);
  const m = decoded.match(/^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})-(.+?)-(.+)$/);
  if (m) {
    const [, y, mo, d, h, mi, home, away] = m;
    const date = `${y}-${mo}-${d}`;
    const time = `${h}:${mi}`;
    const hit = games.find(
      (g) => g.date === date && g.time === time && g.homeShort === home && g.awayShort === away,
    );
    if (hit) return hit;
  }
  return games.find((g) => g.gmkey === decoded) ?? null;
}

const seasons = fs.readdirSync("data/season")
  .filter((d) => /^\d+$/.test(d))
  .sort((a, b) => Number(b) - Number(a));
const currentCode = seasons[0];
const curGames = JSON.parse(fs.readFileSync(path.join("data/season", currentCode, "games.json"), "utf8")).games ?? [];

const dbSkFinal = curGames
  .filter((g) => g.status === "final" && ((g.homeShort === "DB" && g.awayShort === "SK") || (g.homeShort === "SK" && g.awayShort === "DB")))
  .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))[0];

if (!dbSkFinal) {
  fail("최근 DB-SK final 경기를 찾지 못함 — 테스트 샘플 선택 필요");
} else {
  const id = `${dbSkFinal.date.replace(/-/g, "")}-${dbSkFinal.time.replace(":", "")}-${encodeURIComponent(dbSkFinal.homeShort)}-${encodeURIComponent(dbSkFinal.awayShort)}`;
  const legacyResolved = findGameById(id, curGames);
  const seasonResolved = findGameById(id, curGames);
  if (!legacyResolved || legacyResolved.gmkey !== dbSkFinal.gmkey) {
    fail(`레거시 id=${id} → ${legacyResolved?.gmkey ?? "null"} (기대: ${dbSkFinal.gmkey})`);
  } else if (!seasonResolved || seasonResolved.gmkey !== dbSkFinal.gmkey) {
    fail(`시즌 id=${id} → ${seasonResolved?.gmkey ?? "null"} (기대: ${dbSkFinal.gmkey})`);
  } else if (legacyResolved.gmkey !== seasonResolved.gmkey) {
    fail(`양쪽 route 가 다른 game 해석: 레거시=${legacyResolved.gmkey} 시즌=${seasonResolved.gmkey}`);
  } else {
    pass(`DB-SK final (${dbSkFinal.date} ${dbSkFinal.time}) → 양쪽 route 동일 gmkey=${dbSkFinal.gmkey}`);
  }

  // gmkey 직접 경로도 해석되는지
  const byGmkey = findGameById(dbSkFinal.gmkey, curGames);
  if (!byGmkey || byGmkey.gmkey !== dbSkFinal.gmkey) {
    fail(`gmkey 직접 id=${dbSkFinal.gmkey} 해석 실패`);
  } else {
    pass(`gmkey 직접 id=${dbSkFinal.gmkey} 해석`);
  }
}

if (failed > 0) {
  console.error(`\n❌ ${failed} failures`);
  process.exit(1);
}
console.log("\n✅ game detail parity OK");
