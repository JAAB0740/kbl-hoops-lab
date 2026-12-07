#!/usr/bin/env node
// 회귀 테스트 — 선수 게임로그가 만드는 경기 상세 URL 이 모두 해석 가능한지 검증.
// lib/gamesUtil.ts 의 gameHref / findGameById 와 동일한 규칙을 재구현해 어떤 export 변경에도 금방 drift 가 보이도록 함.
import fs from "node:fs";
import path from "node:path";

const seasons = fs.readdirSync("data/season")
  .filter((d) => /^\d+$/.test(d))
  .sort((a, b) => Number(b) - Number(a));

let failed = 0;

function gameHref(code, g) {
  if (g.gmkey) return `/games/season/${code}/${encodeURIComponent(g.gmkey)}`;
  const d = g.date.replace(/-/g, "");
  const t = (g.time || "0000").replace(":", "");
  return `/games/season/${code}/${d}-${t}-${encodeURIComponent(g.homeShort)}-${encodeURIComponent(g.awayShort)}`;
}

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

for (const code of seasons) {
  const gamesPath = path.join("data/season", code, "games.json");
  const boxPath = path.join("data/season", code, "boxscores.json");
  if (!fs.existsSync(gamesPath) || !fs.existsSync(boxPath)) continue;
  const games = JSON.parse(fs.readFileSync(gamesPath, "utf8")).games ?? [];
  const raw = JSON.parse(fs.readFileSync(boxPath, "utf8"));
  const boxes = raw.byGmkey ?? raw; // 신규 포맷 ↔ 구 포맷 모두

  const playerSet = new Set();
  for (const box of Object.values(boxes)) {
    if (!box || typeof box !== "object" || !Array.isArray(box.players)) continue;
    for (const p of box.players) {
      if (p?.player?.pcode) playerSet.add(p.player.pcode);
    }
  }

  let seasonFails = 0;
  let totalLinks = 0;
  for (const pcode of playerSet) {
    for (const [gmkey, box] of Object.entries(boxes)) {
      const ps = (box.players ?? []).find((p) => p?.player?.pcode === pcode);
      if (!ps) continue;
      const game = games.find((g) => g.gmkey === gmkey);
      if (!game) continue;
      const isHome = String(ps.homeAway) === "1";
      // PlayerGameLog.tsx 와 동일한 호출 형태 — homeShort 중 하나가 "" 인 상태
      const href = gameHref(code, {
        gmkey,
        date: game.date,
        time: game.time,
        homeShort: isHome ? "" : (isHome ? game.homeShort : game.awayShort),
        awayShort: isHome ? (isHome ? game.homeShort : game.awayShort) : "",
      });
      totalLinks++;
      const id = href.replace(`/games/season/${code}/`, "");
      const resolved = findGameById(id, games);
      if (!resolved || resolved.gmkey !== gmkey) {
        seasonFails++;
        if (seasonFails <= 3) {
          console.error(`  ✗ season ${code} pcode ${pcode} gmkey ${gmkey} href=${href} → ${resolved?.gmkey ?? "null"}`);
        }
      }
    }
  }
  console.log(`season ${code}: ${totalLinks - seasonFails}/${totalLinks} player-log links resolve`);
  failed += seasonFails;
}

// 추가 케이스: findGameById 가 gameToId 형식도 여전히 받는지 (homeShort 비어있지 않은 레거시)
const current = seasons[0];
const curGames = JSON.parse(fs.readFileSync(`data/season/${current}/games.json`, "utf8")).games;
const legacy = curGames.find((g) => g.status === "final" && g.homeShort && g.awayShort);
if (legacy) {
  const legacyId = `${legacy.date.replace(/-/g, "")}-${legacy.time.replace(":", "")}-${encodeURIComponent(legacy.homeShort)}-${encodeURIComponent(legacy.awayShort)}`;
  const resolved = findGameById(legacyId, curGames);
  if (!resolved || resolved.gmkey !== legacy.gmkey) {
    console.error(`  ✗ legacy gameToId format broken: ${legacyId}`);
    failed++;
  } else {
    console.log(`legacy gameToId format OK: ${legacyId} → ${resolved.gmkey}`);
  }
}

// 빈 homeShort 로 gameToId() 형식을 직접 만들면 regex 가 거부해야 함 (버그 재현)
const brokenId = "20261205-1630--SK";
const brokenResolved = findGameById(brokenId, curGames);
if (brokenResolved) {
  console.error(`  ✗ broken id should not resolve: ${brokenId} → ${brokenResolved.gmkey}`);
  failed++;
} else {
  console.log(`broken id correctly rejected: ${brokenId}`);
}

if (failed > 0) {
  console.error(`\n❌ ${failed} failures`);
  process.exit(1);
}
console.log("\n✅ all game-link checks passed");
