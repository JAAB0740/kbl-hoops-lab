// 게시(= Vercel 재배포) 여부 판단. 재배포마다 캐시가 비워져 Fast Origin Transfer 가 늘어나므로
// 경기 결과·일정이 바뀐 때, 그 외에는 마지막 게시 후 24시간이 지난 때에만 게시한다.

export const GATE_FILES = ["games.json", "boxscores.json", "match-details.json", "match-charts.json"];
const MAX_AGE_MS = 24 * 3600e3;

// 화면에서 중요한 것만 남긴다. 진행 중 스코어는 무시(live 는 scheduled 와 같게 취급).
function signature([games, ...extras]) {
  const list = games?.games ?? [];
  const finals = new Set(list.filter((g) => g.status === "final").map((g) => g.gmkey));
  const rows = list.map((g) => {
    const state = g.status === "final" ? `final ${g.homeScore}-${g.awayScore}` : g.status === "live" ? "scheduled" : g.status;
    return [g.gmkey, g.date, g.time, g.homeShort, g.awayShort, state].join("|");
  });
  const arrived = extras.map((x) => Object.keys(x?.byGmkey ?? {}).filter((k) => finals.has(k)).sort());
  return JSON.stringify([rows.sort(), arrived]);
}

/** prev = 마지막 게시본, cur = 이번 수집본 (GATE_FILES 순서의 파싱된 JSON 배열). 게시 사유 또는 null. */
export function publishReason(prev, cur, now = Date.now()) {
  if (signature(prev) !== signature(cur)) return "경기 결과·일정 변경";
  const last = Date.parse(prev[0]?.fetchedAt ?? "");
  if (!(now - last < MAX_AGE_MS)) return "마지막 게시 후 24시간 경과";
  return null;
}
