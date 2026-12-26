#!/usr/bin/env node
/**
 * 수집 폴더의 data/season 을 검증해 개발용 스냅샷으로 승격한다. git 은 읽기만 한다.
 *   node scripts/snapshot-data.mjs <dest season dir>
 * 필수 파일 검증이 하나라도 실패하면 아무것도 쓰지 않는다(직전 정상 스냅샷 유지, exit 1).
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getCurrentSeason } from "./kblSeason.mjs";
import { REQUIRED_FILES, checkData } from "./validate-data.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
if (!process.argv[2]) throw new Error("사용법: node scripts/snapshot-data.mjs <dest season dir>");
const DEST = resolve(process.argv[2]);
const SRC = join(ROOT, "data", "season");
const CUR = getCurrentSeason().code;

const headText = (rel) => {
  const r = spawnSync("git", ["show", `HEAD:data/season/${rel}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 });
  return r.status === 0 ? r.stdout : null;
};

const writes = [];
const fatal = [];
for (const season of readdirSync(SRC)) {
  for (const name of readdirSync(join(SRC, season)).filter((f) => f.endsWith(".json"))) {
    const rel = `${season}/${name}`;
    const target = join(DEST, season, name);
    const text = readFileSync(join(SRC, season, name), "utf8");
    const old = existsSync(target) ? readFileSync(target, "utf8") : null;
    if (text === old) continue;
    const baseline = old ?? headText(rel);
    const issues = checkData(name, season === String(CUR) ? baseline : null, text);
    if (!issues.length) writes.push([target, text]);
    else if (season === String(CUR) && REQUIRED_FILES.has(name)) fatal.push(...issues.map((i) => `${rel}: ${i}`));
    else {
      console.log(`  ⚠ ${rel} 직전본 유지 — ${issues.join("; ")}`);
      if (old === null && baseline !== null) writes.push([target, baseline]);
    }
  }
}
for (const name of REQUIRED_FILES) {
  if (!existsSync(join(SRC, String(CUR), name))) fatal.push(`${CUR}/${name}: 파일 없음`);
}

if (fatal.length) {
  fatal.forEach((m) => console.log(`  ✗ ${m}`));
  console.log("스냅샷 유지: 필수 데이터 검증 실패");
  process.exit(1);
}
for (const [target, text] of writes) {
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(`${target}.tmp`, text);
  renameSync(`${target}.tmp`, target);
}
const { fetchedAt } = JSON.parse(readFileSync(join(DEST, String(CUR), "games.json"), "utf8"));
console.log(`스냅샷 갱신: ${writes.length}개 파일, games.json fetchedAt=${fetchedAt}`);
