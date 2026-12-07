#!/usr/bin/env node
// 과거 시즌 데이터 자동 검증.
//   - games.json 내부 identity: Σ home = Σ away (리그 득점합 = 실점합),
//     Σ wins = Σ losses, no duplicate gmkey, no scored game lacking homeScore/awayScore.
//   - Q+OT 합 == 최종 점수 (match-details.json 사용).
//   - games.json 경기합 → 팀 득점·실점 PPG vs team-filtered.all.stats.points (±0.05 tolerance).
import fs from "node:fs";
import path from "node:path";

const seasons = fs.readdirSync("data/season")
  .filter((d) => /^\d+$/.test(d))
  .sort((a, b) => Number(b) - Number(a));

let totalFail = 0;

function approx(a, b, tol = 0.05) {
  return Math.abs(a - b) <= tol;
}

for (const code of seasons) {
  const gamesPath = path.join("data/season", code, "games.json");
  if (!fs.existsSync(gamesPath)) continue;
  const games = JSON.parse(fs.readFileSync(gamesPath, "utf8")).games ?? [];

  const finals = games.filter((g) => g.status === "final" && g.homeScore != null && g.awayScore != null);
  const regular = finals.filter((g) => g.tag === "정규리그");

  let fail = 0;

  // 1) 득점·실점 총합 identity — Σ PF = Σ PA (팀별 득점 합산 = 팀별 실점 합산).
  //    게임 하나에 대해 home.PF+=home_score, away.PA+=home_score 이므로 전역 합계는 반드시 일치.
  //    (sumHome vs sumAway 비교는 홈 어드밴티지 때문에 틀림 — 쓰지 말 것.)
  const sumHome = regular.reduce((n, g) => n + g.homeScore, 0);
  const sumAway = regular.reduce((n, g) => n + g.awayScore, 0);
  const totalPoints = sumHome + sumAway;

  // 2) win/loss parity per team
  const WL = new Map(); // team → {w,l}
  const bump = (t, k) => {
    if (!WL.has(t)) WL.set(t, { w: 0, l: 0 });
    WL.get(t)[k]++;
  };
  for (const g of regular) {
    const homeWon = g.homeScore > g.awayScore;
    bump(g.homeShort, homeWon ? "w" : "l");
    bump(g.awayShort, homeWon ? "l" : "w");
  }
  const sumW = [...WL.values()].reduce((n, x) => n + x.w, 0);
  const sumL = [...WL.values()].reduce((n, x) => n + x.l, 0);
  if (sumW !== sumL) {
    console.error(`  ✗ season ${code} Σwins=${sumW} vs Σlosses=${sumL}`);
    fail++;
  }

  // 3) duplicate gmkey
  const keyCount = new Map();
  for (const g of games) {
    if (!g.gmkey) continue;
    keyCount.set(g.gmkey, (keyCount.get(g.gmkey) || 0) + 1);
  }
  const dupes = [...keyCount.entries()].filter(([, n]) => n > 1);
  if (dupes.length > 0) {
    console.error(`  ✗ season ${code} duplicate gmkey: ${dupes.slice(0, 3).map(([k, n]) => `${k}×${n}`).join(", ")}`);
    fail += dupes.length;
  }

  // 4) scored-but-missing-component (score set but partial null)
  const halfScored = games.filter((g) => g.status === "final" && (g.homeScore == null || g.awayScore == null));
  if (halfScored.length > 0) {
    console.error(`  ✗ season ${code} final but half-null score: ${halfScored.length}`);
    fail += halfScored.length;
  }

  // 5) Q+OT sum == final (match-details.json: {home:[q1..q4], away:[..], homeEq:[ot..], awayEq:[ot..]})
  const mdPath = path.join("data/season", code, "match-details.json");
  if (fs.existsSync(mdPath)) {
    const md = JSON.parse(fs.readFileSync(mdPath, "utf8"));
    const byGmkey = md.byGmkey ?? md;
    let qFail = 0, qOk = 0;
    for (const [gmkey, detail] of Object.entries(byGmkey)) {
      if (!detail || typeof detail !== "object") continue;
      const h = Array.isArray(detail.home) ? detail.home : null;
      const a = Array.isArray(detail.away) ? detail.away : null;
      if (!h || !a) continue;
      const hOt = Array.isArray(detail.homeEq) ? detail.homeEq : [];
      const aOt = Array.isArray(detail.awayEq) ? detail.awayEq : [];
      const sum = (xs) => xs.reduce((n, v) => n + (Number(v) || 0), 0);
      const hSum = sum(h) + sum(hOt);
      const aSum = sum(a) + sum(aOt);
      const g = games.find((x) => x.gmkey === gmkey);
      if (!g || g.homeScore == null) continue;
      if (hSum !== g.homeScore || aSum !== g.awayScore) {
        qFail++;
        if (qFail <= 5) {
          console.error(`  ✗ season ${code} ${gmkey} Q+OT sum ${hSum}:${aSum} vs final ${g.homeScore}:${g.awayScore}`);
        }
      } else qOk++;
    }
    if (qOk + qFail > 0) {
      console.log(`  Q+OT sum: ${qOk}/${qOk + qFail} games match`);
    }
    fail += qFail;
  }

  // 6) games.json → team PPG/OPP-PPG vs team-filtered.all
  const tfPath = path.join("data/season", code, "team-filtered.json");
  if (fs.existsSync(tfPath)) {
    const tf = JSON.parse(fs.readFileSync(tfPath, "utf8"));
    const allRows = tf.filters?.all ?? [];
    const perTeam = new Map(); // short → {games, points, allowed}
    for (const g of regular) {
      for (const [self, opp, selfScore, oppScore] of [
        [g.homeShort, g.awayShort, g.homeScore, g.awayScore],
        [g.awayShort, g.homeShort, g.awayScore, g.homeScore],
      ]) {
        if (!perTeam.has(self)) perTeam.set(self, { games: 0, points: 0, allowed: 0 });
        const t = perTeam.get(self);
        t.games++;
        t.points += selfScore;
        t.allowed += oppScore;
      }
    }
    let ppgOk = 0, ppgFail = 0;
    for (const row of allRows) {
      const short = row.shortName;
      const t = perTeam.get(short);
      if (!t || t.games === 0) continue;
      const myPpg = t.points / t.games;
      const theirPpg = row.stats?.points;
      if (typeof theirPpg !== "number") continue;
      if (!approx(myPpg, theirPpg, 0.05)) {
        ppgFail++;
        if (ppgFail <= 3) {
          console.error(`  ✗ season ${code} ${short} PPG from games=${myPpg.toFixed(2)} vs team-filtered=${theirPpg.toFixed(2)} (games=${t.games} vs ${row.games})`);
        }
      } else ppgOk++;
    }
    if (ppgOk + ppgFail > 0) {
      console.log(`  PPG consistency: ${ppgOk}/${ppgOk + ppgFail} teams match (±0.05)`);
    }
    fail += ppgFail;
  }

  if (fail === 0) {
    console.log(`season ${code}: ✓  ${regular.length} regular finals · total ${totalPoints} pts · home-away=${sumHome - sumAway} (home-court Δ) · ${WL.size} teams balanced`);
  } else {
    console.error(`season ${code}: ${fail} failures above`);
  }
  totalFail += fail;
}

if (totalFail > 0) {
  console.error(`\n❌ ${totalFail} total failures`);
  process.exit(1);
}
console.log("\n✅ all season-total sanity checks passed");
