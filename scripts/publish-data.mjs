#!/usr/bin/env node
/**
 * KBL 데이터 게시 파이프라인: 수집 → 검증 → data/season 만 커밋 → 푸시(재시도) → 공개 반영 확인.
 * 로컬 전용 클론(Windows 예약 작업)과 GitHub Actions 가 같은 코드를 쓴다.
 *
 *   node scripts/publish-data.mjs [--dry-run] [--reset-to-remote] [--verify-site <url>]
 *                                 [--max-attempts 3] [--result-file <path>]
 *
 *   --dry-run          수집 + 검증만. 커밋/푸시 없음.
 *   --reset-to-remote  시작·재시도 때 origin/main 으로 reset --hard + data 정리.
 *                      전용 클론(.publish-clone 마커) 또는 GitHub Actions 에서만 허용.
 *   --verify-site URL  푸시 후 신규 종료 경기가 공개 상세 페이지에 보일 때까지 확인.
 *
 * 종료코드 0: 게시 완료(공개 확인 포함) 또는 새 데이터 없음 / 1: 실패. 실패해도 원격은 바뀌지 않는다
 * (강제 푸시 없음 — 푸시가 거부되면 최신 원격 위에서 다시 수집한다).
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getCurrentSeason, getSeasonDataDir } from "./kblSeason.mjs";
import { GATE_FILES, publishReason } from "./publish-gate.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(n);
const opt = (n, d) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : d);
const DRY = flag("--dry-run");
const RESET = flag("--reset-to-remote");
const SITE = opt("--verify-site", "").replace(/\/$/, "");
const MAX = Number(opt("--max-attempts", 3));
const RESULT_FILE = opt("--result-file", "");

const IN_ACTIONS = process.env.GITHUB_ACTIONS === "true";
const SOURCE = IN_ACTIONS ? "actions" : "local";
const RESET_ALLOWED = IN_ACTIONS || existsSync(join(ROOT, ".publish-clone"));
const SEASON_DIR = getSeasonDataDir();
const SEASON_CODE = getCurrentSeason().code;

// 결과 화면에 직접 쓰이는 파일. 하나라도 검증 실패면 전체 중단. 그 외 파일은 실패 시 그 파일만 되돌림.
const REQUIRED_STEPS = new Set(["fetch:kbl-schedule", "fetch:kbl-boxscores"]);
const REQUIRED_FILES = new Set(["games.json", "boxscores.json"]);
const STRICT_COLLECTIONS = new Set(["games", "byGmkey", "byPcode"]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const kstNow = () => new Date(Date.now() + 9 * 3600e3).toISOString();
const log = (m) => console.log(`[${kstNow().slice(11, 19)} KST] ${m}`);

function git(args, { ok = false } = {}) {
  const r = spawnSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 });
  if (r.status !== 0 && !ok) {
    throw new Error(`git ${args.join(" ")} → ${r.status}: ${(r.stderr || "").trim().slice(0, 400)}`);
  }
  // trimEnd 만: porcelain 첫 줄의 앞 공백(" M path")을 지우면 경로가 한 글자 잘린다.
  return { code: r.status, out: (r.stdout || "").trimEnd(), err: (r.stderr || "").trim() };
}

function syncToRemote() {
  git(["fetch", "--depth", "1", "origin", "main"]);
  git(["reset", "--hard", "FETCH_HEAD"]);
  git(["clean", "-fdq", "--", "data"]);
}

function discard() {
  if (!RESET_ALLOWED) return log("  (전용 클론이 아니라 작업트리를 정리하지 않음 — 수집 결과가 남아 있음)");
  // data/ 만 되돌린다. 전용 클론이어도 스크립트·워크플로 수정은 건드리지 않는다.
  git(["reset", "-q", "HEAD", "--", "data"], { ok: true });
  git(["checkout", "--", "data"]);
  git(["clean", "-fdq", "--", "data"]);
}

// package.json 의 fetch:all 순서를 그대로 쓰되 필수/선택을 구분한다.
function collectSteps() {
  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  const steps = pkg.scripts["fetch:all"]
    .split("&&")
    .map((s) => s.trim().replace(/^npm run /, ""))
    .map((name) => {
      const m = /^node\s+(\S+)$/.exec(pkg.scripts[name] ?? "");
      if (!m) throw new Error(`fetch:all 단계 해석 실패: ${name} = ${pkg.scripts[name]}`);
      return { name, file: m[1], required: REQUIRED_STEPS.has(name) };
    });
  for (const n of REQUIRED_STEPS) {
    if (!steps.some((s) => s.name === n)) throw new Error(`필수 단계 ${n} 이 fetch:all 에 없음`);
  }
  return steps;
}

function runStep(s) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [s.file], {
    cwd: ROOT,
    encoding: "utf8",
    maxBuffer: 1 << 28,
    env: { ...process.env, NODE_TLS_REJECT_UNAUTHORIZED: "0" },
  });
  const ok = r.status === 0;
  log(`  ${ok ? "✓" : "✗"} ${s.name} (${Math.round((Date.now() - t0) / 1000)}s)${s.required ? " [필수]" : ""}${ok ? "" : ` exit=${r.status}`}`);
  if (!ok) {
    const tail = ((r.stderr || "") + (r.stdout || "")).trim().split("\n").slice(-6).join("\n      ");
    log(`      ${tail}`);
  }
  return ok;
}

const isColl = (v) => v !== null && typeof v === "object";
const size = (v) => (Array.isArray(v) ? v.length : Object.keys(v).length);
const gkey = (g) => g.gmkey ?? `${g.date}|${g.time}|${g.homeShort}|${g.awayShort}`;

function changedJson() {
  const tracked = git(["diff", "--name-only", "HEAD", "--", SEASON_DIR]).out.split("\n");
  const fresh = git(["ls-files", "-o", "--exclude-standard", "--", SEASON_DIR]).out.split("\n");
  return [...new Set([...tracked, ...fresh])].filter((f) => f.endsWith(".json"));
}

function validateFile(f) {
  let cur;
  try {
    cur = JSON.parse(readFileSync(join(ROOT, f), "utf8"));
  } catch (e) {
    return [`JSON 파싱 실패: ${e.message}`];
  }
  const head = git(["show", `HEAD:${f}`], { ok: true });
  if (head.code !== 0) return [];
  let prev;
  try {
    prev = JSON.parse(head.out);
  } catch {
    return [];
  }
  const issues = [];
  if (prev.fetchedAt && cur.fetchedAt && cur.fetchedAt < prev.fetchedAt) {
    issues.push(`fetchedAt 역행 ${prev.fetchedAt} → ${cur.fetchedAt}`);
  }
  for (const [k, pv] of Object.entries(prev)) {
    if (!isColl(pv)) continue;
    const cv = cur[k];
    if (!isColl(cv)) {
      issues.push(`${k}: 컬렉션 소실`);
      continue;
    }
    const a = size(pv);
    const b = size(cv);
    if (b < (STRICT_COLLECTIONS.has(k) ? a : Math.floor(a * 0.9))) issues.push(`${k}: ${a} → ${b} 감소`);
  }
  if (f.endsWith("/games.json")) {
    const now = new Map((cur.games ?? []).map((g) => [gkey(g), g]));
    for (const g of prev.games ?? []) {
      if (g.status !== "final") continue;
      const n = now.get(gkey(g));
      if (!n || n.status !== "final" || n.homeScore !== g.homeScore || n.awayScore !== g.awayScore) {
        issues.push(`기존 종료 경기 훼손: ${gkey(g)} ${g.homeScore}-${g.awayScore} → ${n ? `${n.status} ${n.homeScore}-${n.awayScore}` : "없음"}`);
      }
    }
  }
  return issues;
}

function validateAll() {
  const fatal = [];
  const reverted = [];
  const kept = [];
  for (const f of changedJson()) {
    const issues = validateFile(f);
    const base = f.split("/").pop();
    if (!issues.length) {
      kept.push(f);
    } else if (REQUIRED_FILES.has(base)) {
      fatal.push(...issues.map((i) => `${base}: ${i}`));
    } else {
      log(`  ⚠ ${base} 되돌림 — ${issues.join("; ")}`);
      if (git(["checkout", "HEAD", "--", f], { ok: true }).code !== 0) unlinkSync(join(ROOT, f));
      reverted.push(base);
    }
  }
  return { fatal, kept, reverted };
}

const readHead = (p) => {
  const r = git(["show", `HEAD:${p}`], { ok: true });
  return r.code === 0 ? JSON.parse(r.out) : null;
};
const readTree = (p) => (existsSync(join(ROOT, p)) ? JSON.parse(readFileSync(join(ROOT, p), "utf8")) : null);

function newFinals() {
  const head = git(["show", `HEAD:${SEASON_DIR}/games.json`], { ok: true });
  const prevFinal = new Set(
    head.code === 0 ? (JSON.parse(head.out).games ?? []).filter((g) => g.status === "final").map(gkey) : [],
  );
  const cur = JSON.parse(readFileSync(join(ROOT, SEASON_DIR, "games.json"), "utf8"));
  const box = JSON.parse(readFileSync(join(ROOT, SEASON_DIR, "boxscores.json"), "utf8")).byGmkey ?? {};
  return (cur.games ?? [])
    .filter((g) => g.status === "final" && !prevFinal.has(gkey(g)))
    .map((g) => ({
      gmkey: g.gmkey,
      date: g.date,
      home: g.homeShort,
      away: g.awayShort,
      hs: g.homeScore,
      as: g.awayScore,
      box: Boolean(g.gmkey && box[g.gmkey]),
    }));
}

const strip = (h) =>
  h
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<[^>]+>/g, "|")
    .replace(/\|+/g, "|");

async function checkPage(g) {
  try {
    const res = await fetch(`${SITE}/games/season/${SEASON_CODE}/${g.gmkey}?v=${Date.now()}`, {
      headers: { "cache-control": "no-cache" },
    });
    if (!res.ok) return `HTTP ${res.status}`;
    const t = strip(await res.text());
    if (!t.includes(`|${g.hs}|-|${g.as}|`)) return "스코어 미표시";
    if (!t.includes("|종료|")) return "종료 표기 없음";
    return null;
  } catch (e) {
    return `요청 실패 ${e.message}`;
  }
}

async function vercelState(sha) {
  const slug = /github\.com[:/](.+?)(?:\.git)?$/.exec(git(["remote", "get-url", "origin"]).out)?.[1];
  if (!slug) return null;
  try {
    const res = await fetch(`https://api.github.com/repos/${slug}/commits/${sha}/status`, {
      headers: { accept: "application/vnd.github+json" },
    });
    if (!res.ok) return null;
    return (await res.json()).statuses?.find((s) => s.context === "Vercel")?.state ?? null;
  } catch {
    return null;
  }
}

async function verifyPublic(sha, list) {
  if (!SITE) return { status: "skipped" };
  const targets = list.filter((g) => g.gmkey).slice(0, 8);
  if (!targets.length) return { status: "no-new-finals" };
  const t0 = Date.now();
  const last = {};
  for (let i = 0; Date.now() - t0 < 12 * 60e3; i++) {
    const pending = [];
    for (const g of targets) {
      const err = await checkPage(g);
      // 402 = Vercel 계정 정지(사용량 초과). 기다려도 안 풀리고, 데이터 푸시는 끝났으므로 실패가 아니다.
      if (err === "HTTP 402") return { status: "site-paused" };
      if (err) {
        pending.push(g);
        last[g.gmkey] = err;
      }
    }
    if (!pending.length) return { status: "verified", checked: targets.map((g) => g.gmkey), waitedSec: Math.round((Date.now() - t0) / 1000) };
    // 비인증 GitHub API 는 시간당 60회 제한 — 배포 실패 조회는 1분에 한 번만.
    const st = i % 3 === 2 ? await vercelState(sha) : null;
    log(`  공개 반영 대기 중${st ? ` (Vercel=${st})` : ""} — ${pending.map((g) => `${g.gmkey}:${last[g.gmkey]}`).join(", ")}`);
    if (st === "failure" || st === "error") return { status: `deploy-${st}`, pending: pending.map((g) => g.gmkey) };
    await sleep(20e3);
  }
  return { status: "timeout", pending: targets.filter((g) => last[g.gmkey]).map((g) => `${g.gmkey}:${last[g.gmkey]}`) };
}

function finish(result, code) {
  const out = { finishedAt: kstNow().replace("T", " ").slice(0, 19) + " KST", source: SOURCE, ...result };
  log(`결과: ${out.status}${out.sha ? ` sha=${out.sha}` : ""}`);
  console.log(`RESULT ${JSON.stringify(out)}`);
  if (RESULT_FILE) writeFileSync(RESULT_FILE, JSON.stringify(out, null, 2));
  process.exitCode = code;
  return out;
}

async function main() {
  if (RESET && !RESET_ALLOWED) {
    return finish({ status: "refused", detail: "--reset-to-remote 는 전용 클론(.publish-clone) 또는 GitHub Actions 에서만 허용" }, 1);
  }
  log(`게시 파이프라인 시작 (source=${SOURCE}${DRY ? ", dry-run" : ""}, season=${SEASON_CODE})`);
  let sha = null;
  let nf = [];
  let optionalFailed = [];
  let files = [];

  for (let attempt = 1; attempt <= MAX; attempt++) {
    log(`── 시도 ${attempt}/${MAX}`);
    if (RESET) syncToRemote();
    log(`기준 커밋 ${git(["rev-parse", "--short", "HEAD"]).out}`);

    // --no-collect(테스트용): 수집을 건너뛰고 작업트리의 현재 data 를 수집 결과로 간주해 검증·커밋 경로만 탄다.
    const steps = flag("--no-collect") ? [] : collectSteps();
    optionalFailed = [];
    for (const s of steps) {
      if (runStep(s)) continue;
      if (s.required) {
        discard();
        return finish({ status: "collect-failed", detail: `필수 수집 실패: ${s.name}` }, 1);
      }
      optionalFailed.push(s.name);
    }

    const v = validateAll();
    if (v.fatal.length) {
      v.fatal.forEach((m) => log(`  ✗ ${m}`));
      discard();
      return finish({ status: "validation-failed", detail: v.fatal }, 1);
    }
    files = v.kept;
    const outside = git(["status", "--porcelain"]).out
      .split("\n")
      .filter(Boolean)
      .map((l) => l.slice(3).replace(/^"|"$/g, ""))
      .filter((p) => !files.includes(p));
    if (outside.length) {
      discard();
      return finish({ status: "unexpected-changes", detail: outside }, 1);
    }
    if (!files.length) {
      log("새 데이터 없음 — 커밋 생략");
      return finish({ status: "no-change", optionalFailed }, 0);
    }

    const reason = publishReason(
      GATE_FILES.map((f) => readHead(`${SEASON_DIR}/${f}`)),
      GATE_FILES.map((f) => readTree(`${SEASON_DIR}/${f}`)),
    );
    if (!reason) {
      log("경기 결과·일정 변화 없음 — 재배포를 아끼려고 게시 보류");
      discard();
      return finish({ status: "no-change", detail: "deferred", optionalFailed }, 0);
    }
    log(`게시 사유: ${reason}`);

    nf = newFinals();
    log(`변경 파일 ${files.length}개 · 신규 종료 경기 ${nf.length}건${nf.map((g) => ` [${g.gmkey} ${g.home} ${g.hs}-${g.as} ${g.away}${g.box ? "" : " (박스스코어 대기)"}]`).join("")}`);
    if (optionalFailed.length) log(`  ⚠ 선택 수집 실패(기존 파일 유지): ${optionalFailed.join(", ")}`);
    if (DRY) {
      if (RESET) discard();
      return finish({ status: "dry-run", files, newFinals: nf, optionalFailed }, 0);
    }

    git(["add", "--", ...files]);
    const who = IN_ACTIONS ? [] : ["-c", "user.name=kbl-hoops-lab publisher", "-c", "user.email=kbl-publisher@users.noreply.github.com"];
    git([...who, "commit", "-q", "-m", `chore(data): auto-update ${kstNow().replace("T", " ").slice(0, 16)} KST [${SOURCE}]`]);
    sha = git(["rev-parse", "HEAD"]).out;
    const push = git(["push", "origin", "HEAD:main"], { ok: true });
    if (push.code === 0) {
      log(`푸시 완료 ${sha}`);
      break;
    }
    log(`푸시 거부: ${push.err.split("\n").slice(-2).join(" / ")}`);
    sha = null;
    if (!RESET_ALLOWED) return finish({ status: "push-rejected", detail: push.err.slice(-300) }, 1);
    if (attempt === MAX) {
      discard();
      return finish({ status: "push-failed", detail: push.err.slice(-300) }, 1);
    }
    log("원격이 먼저 갱신됨 — 최신 원격 기준으로 처음부터 다시 수집");
  }

  const pub = await verifyPublic(sha, nf);
  log(`공개 반영 확인: ${pub.status}${pub.checked ? ` (${pub.checked.join(", ")}, ${pub.waitedSec}s)` : ""}`);
  const ok = pub.status === "verified" || pub.status === "skipped" || pub.status === "no-new-finals" || pub.status === "site-paused";
  return finish({ status: ok ? "published" : "published-unverified", sha, files: files.length, newFinals: nf, optionalFailed, public: pub }, ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  finish({ status: "error", detail: String(e.message ?? e) }, 1);
});
