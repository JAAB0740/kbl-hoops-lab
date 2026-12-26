// 수집 데이터 검증 (게시 파이프라인과 로컬 스냅샷이 공유).

// 결과 화면에 직접 쓰이는 파일. 하나라도 검증 실패면 전체 중단. 그 외 파일은 실패 시 그 파일만 직전본 유지.
export const REQUIRED_FILES = new Set(["games.json", "boxscores.json"]);
const STRICT_COLLECTIONS = new Set(["games", "byGmkey", "byPcode"]);

const isColl = (v) => v !== null && typeof v === "object";
const size = (v) => (Array.isArray(v) ? v.length : Object.keys(v).length);
export const gkey = (g) => g.gmkey ?? `${g.date}|${g.time}|${g.homeShort}|${g.awayShort}`;

/** prevText = 직전 정상본(없으면 null), curText = 이번 수집본. 문제 목록을 돌려준다(없으면 []). */
export function checkData(name, prevText, curText) {
  let cur;
  try {
    cur = JSON.parse(curText);
  } catch (e) {
    return [`JSON 파싱 실패: ${e.message}`];
  }
  let prev;
  try {
    prev = JSON.parse(prevText);
  } catch {
    return [];
  }
  if (!prev) return [];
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
  if (name === "games.json") {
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
