import Link from "next/link";
import { TEAM_COLORS } from "@/lib/data";
import {
  fmtDate,
  gameState,
  gameToId,
  headToHead,
  type RawGame,
  teamRecentForm,
  teamScoringBefore,
} from "@/lib/gamesUtil";
import {
  getBoxScore,
  teamPlayersBefore,
  teamPlayersRecentBefore,
  type PlayerInfo,
  type PlayerSeasonAvg,
} from "@/lib/boxscores";
import { BoxScoreTable } from "@/components/BoxScoreTable";
import { StandoutCards } from "@/components/StandoutCards";
import { PlayerStandoutCards } from "@/components/PlayerStandoutCards";
import { detectStandouts, detectPlayerStandouts } from "@/lib/standout";
import { GamePreviewPoints } from "@/components/GamePreviewPoints";
import { getTeamStyle, getTeamSplits, leagueStyleRange } from "@/lib/teamStyle";
import { buildGameNarratives } from "@/lib/gameNarrative";

function stripNickname(full: string): string {
  const parts = full.trim().split(/\s+/);
  if (parts.length <= 2) return full;
  return parts.slice(0, -1).join(" ");
}

/**
 * 게임 상세의 "분석" 섹션들 — 레거시 /games/[id] 와 시즌 /games/season/[code]/[id]
 * 둘 다에서 동일한 UI 를 보이도록 공유. 현재 시즌(49) 글로벌 데이터에 묶여 있어서
 * 과거 시즌 상세에서는 호출하지 말 것.
 *
 * 포함: 관전 포인트(!final) · What Stood Out(final) · 점수 비교 · H2H 리치 블록 ·
 *       최근 5경기 폼 · 이전 맞대결 리스트 · 박스스코어 · 주요 선수.
 */
export function GameAnalysisSections({
  game,
  playerLinkBase,
  gameLinkBase,
}: {
  game: RawGame;
  /** 선수 이름 클릭 시 가는 경로 prefix (예: "/players/season/49" 또는 "/players"). */
  playerLinkBase: string;
  /** 이전 맞대결 리스트에서 다른 게임 링크의 prefix (예: "/games/season/49" 또는 "/games"). */
  gameLinkBase: string;
}) {
  const homeColor = TEAM_COLORS[game.homeShort] ?? "#94a3b8";
  const awayColor = TEAM_COLORS[game.awayShort] ?? "#94a3b8";

  const state = gameState(game);
  const isFinal = state === "final";

  const homeForm = teamRecentForm(game.homeShort, 5, game.date, game.time);
  const awayForm = teamRecentForm(game.awayShort, 5, game.date, game.time);
  const h2h = headToHead(game.homeShort, game.awayShort, game.date, game.time);

  const homeSeasonScoring = teamScoringBefore(game.homeShort, game.date, game.time);
  const awaySeasonScoring = teamScoringBefore(game.awayShort, game.date, game.time);
  const homeRecent5 = teamScoringBefore(game.homeShort, game.date, game.time, { lastN: 5 });
  const awayRecent5 = teamScoringBefore(game.awayShort, game.date, game.time, { lastN: 5 });

  const homeKeyPlayers = pickKeyPlayers(game.homeShort, game.date, game.time);
  const awayKeyPlayers = pickKeyPlayers(game.awayShort, game.date, game.time);

  const boxScore = getBoxScore(game.gmkey);

  return (
    <>
      {/* 관전 포인트 — 예정/진행 중 */}
      {!isFinal && (() => {
        const homeSeasonAll = teamPlayersBefore(game.homeShort, game.date, game.time, 3);
        const awaySeasonAll = teamPlayersBefore(game.awayShort, game.date, game.time, 3);
        const homeRecent3 = teamPlayersRecentBefore(game.homeShort, game.date, game.time, 3, 2);
        const awayRecent3 = teamPlayersRecentBefore(game.awayShort, game.date, game.time, 3, 2);
        return (
          <GamePreviewPoints
            homeShort={game.homeShort} awayShort={game.awayShort}
            homeColor={homeColor}     awayColor={awayColor}
            homeSeason={homeSeasonAll} awaySeason={awaySeasonAll}
            homeRecent={homeRecent3}   awayRecent={awayRecent3}
            homeStyle={getTeamStyle(game.homeShort)}
            awayStyle={getTeamStyle(game.awayShort)}
            leagueRange={leagueStyleRange()}
            homeSplits={getTeamSplits(game.homeShort)}
            awaySplits={getTeamSplits(game.awayShort)}
            narratives={buildGameNarratives(game.homeShort, game.awayShort, game.date, game.time)}
          />
        );
      })()}

      {/* What stood out */}
      {isFinal && (() => {
        const teamStandouts = detectStandouts(game.gmkey, 6);
        const playerStandouts = detectPlayerStandouts(game.gmkey, 9);
        if (teamStandouts.length === 0 && playerStandouts.length === 0) return null;
        return (
          <div className="mb-6 space-y-6">
            {teamStandouts.length > 0 && (
              <StandoutCards
                items={teamStandouts}
                title="What Stood Out — 팀 단위"
                subtitle="이 경기의 박스스코어를 정규시즌 평균과 비교 · intensity 큰 순"
              />
            )}
            {playerStandouts.length > 0 && (
              <PlayerStandoutCards
                items={playerStandouts}
                title="What Stood Out — 주목할 개인 활약"
                subtitle="출장 5분 이상 + 시즌 5경기 이상 선수 중, 평소 대비 크게 달랐던 활약"
              />
            )}
          </div>
        );
      })()}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 경기 직전까지의 점수 통계 */}
        {(homeSeasonScoring.games > 0 || awaySeasonScoring.games > 0) && (
          <section className="card p-5">
            <div className="mb-3">
              <h3 className="text-sm font-semibold text-ink-50">
                경기 직전까지의 평균
              </h3>
              <p className="mt-0.5 text-[14px] text-ink-500">
                이 경기 직전까지 치른 모든 경기의 평균 ·{" "}
                <span style={{ color: homeColor }}>{game.homeShort}</span>{" "}
                {homeSeasonScoring.games}경기 ·{" "}
                <span style={{ color: awayColor }}>{game.awayShort}</span>{" "}
                {awaySeasonScoring.games}경기
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-[13px] uppercase tracking-wider text-ink-500 mt-1">
                시즌 누적 평균
              </div>
              <CompareRow label="PPG" l={homeSeasonScoring.ppg} r={awaySeasonScoring.ppg} fmt={(v) => v.toFixed(1)} homeColor={homeColor} awayColor={awayColor} />
              <CompareRow label="실점 (OPPG)" l={homeSeasonScoring.oppPpg} r={awaySeasonScoring.oppPpg} fmt={(v) => v.toFixed(1)} invert homeColor={homeColor} awayColor={awayColor} />
              <CompareRow label="평균 마진" l={homeSeasonScoring.margin} r={awaySeasonScoring.margin} fmt={(v) => `${v >= 0 ? "+" : ""}${v.toFixed(1)}`} homeColor={homeColor} awayColor={awayColor} />

              {homeRecent5.games > 0 && awayRecent5.games > 0 && (
                <>
                  <div className="text-[13px] uppercase tracking-wider text-ink-500 mt-3 pt-2 border-t border-court-700/40">
                    최근 5경기 평균 (이 경기 직전)
                  </div>
                  <CompareRow label="PPG" l={homeRecent5.ppg} r={awayRecent5.ppg} fmt={(v) => v.toFixed(1)} homeColor={homeColor} awayColor={awayColor} />
                  <CompareRow label="실점 (OPPG)" l={homeRecent5.oppPpg} r={awayRecent5.oppPpg} fmt={(v) => v.toFixed(1)} invert homeColor={homeColor} awayColor={awayColor} />
                  <CompareRow label="평균 마진" l={homeRecent5.margin} r={awayRecent5.margin} fmt={(v) => `${v >= 0 ? "+" : ""}${v.toFixed(1)}`} homeColor={homeColor} awayColor={awayColor} />
                </>
              )}
            </div>
            <p className="mt-3 text-[13px] text-ink-500">
              ※ 게임 단위 점수만 사용 (KBL API 박스스코어가 없어서 RPG/APG/FG% 등은 시점 기준 계산 불가).
            </p>
          </section>
        )}

        {/* H2H + 폼 — 상하 stack */}
        <div className="space-y-6">
          <section className="card p-5">
            <div className="mb-3 flex items-baseline gap-2">
              <h3 className="text-sm font-semibold text-ink-50">이전 상대전적</h3>
              <span className="text-[12px] text-ink-500">
                {h2h.games.length === 0 ? "맞대결 없음" : `H2H ${h2h.games.length}회 · 시간순`}
              </span>
            </div>
            <div className="grid grid-cols-3 items-end gap-2">
              <div className="text-right">
                <div className="text-[13px] uppercase tracking-wider text-ink-500">
                  {game.homeShort}
                </div>
                <div className="stat-num text-3xl font-bold" style={{ color: homeColor }}>
                  {h2h.aWins}
                </div>
              </div>
              <div className="text-center text-[15px] text-ink-500">vs</div>
              <div className="text-left">
                <div className="text-[13px] uppercase tracking-wider text-ink-500">
                  {game.awayShort}
                </div>
                <div className="stat-num text-3xl font-bold" style={{ color: awayColor }}>
                  {h2h.bWins}
                </div>
              </div>
            </div>

            {h2h.games.length > 0 && (() => {
              const homeSeq = h2h.games.map<"W" | "L">((g) => {
                const isHome = g.homeShort === game.homeShort;
                const my = isHome ? g.homeScore : g.awayScore;
                const opp = isHome ? g.awayScore : g.homeScore;
                if (my == null || opp == null) return "L";
                return my > opp ? "W" : "L";
              });
              const awaySeq = homeSeq.map((r) => (r === "W" ? "L" : "W") as "W" | "L");
              return (
                <div className="mt-4 space-y-2 border-t border-court-700/40 pt-3">
                  <H2HSequence short={game.homeShort} color={homeColor} seq={homeSeq} />
                  <H2HSequence short={game.awayShort} color={awayColor} seq={awaySeq} />
                  <p className="mt-1 text-[10px] text-ink-500 text-center">
                    ← 오래된 ····· 최근 →
                  </p>
                </div>
              );
            })()}
          </section>

          <section className="card p-5">
            <div className="mb-3 flex items-baseline gap-2">
              <h3 className="text-sm font-semibold text-ink-50">최근 5경기 폼</h3>
              <span className="text-[12px] text-ink-500">전체 (모든 상대) · 컨디션 지표</span>
            </div>
            <div className="space-y-3">
              <FormBlock short={game.homeShort} color={homeColor} form={homeForm} />
              <FormBlock short={game.awayShort} color={awayColor} form={awayForm} />
            </div>
          </section>
        </div>
      </div>

      {/* 이전 맞대결 리스트 */}
      {h2h.games.length > 0 && (
        <section className="card mt-6 p-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-ink-50">
                이 경기 이전 맞대결 ({h2h.games.length}경기)
              </h3>
              <p className="mt-0.5 text-[14px] text-ink-500">
                이 경기 직전까지의 시즌 H2H ·{" "}
                <span className="stat-num">
                  <span style={{ color: homeColor }}>
                    {game.homeShort} {h2h.aWins}
                  </span>
                  {" - "}
                  <span style={{ color: awayColor }}>
                    {h2h.bWins} {game.awayShort}
                  </span>
                </span>
              </p>
            </div>
          </div>
          <div className="space-y-1.5">
            {[...h2h.games].reverse().slice(0, 8).map((g, i) => {
              const homeWonGame = g.homeScore != null && g.awayScore != null && g.homeScore > g.awayScore;
              return (
                <Link
                  key={i}
                  href={`${gameLinkBase}/${gameToId(g)}`}
                  className="flex flex-col gap-0.5 rounded-md border border-court-700 bg-court-800/40 px-3 py-2 text-[14px] transition hover:border-court-600 sm:flex-row sm:items-center sm:justify-between sm:text-[15px]"
                >
                  <span className="whitespace-nowrap text-[13px] text-ink-400 sm:text-[15px]">
                    {fmtDate(g.date)} · {g.tag}
                  </span>
                  <span className="stat-num whitespace-nowrap">
                    <span
                      className={homeWonGame ? "text-ink-50 font-bold" : "text-ink-400"}
                      style={{ color: homeWonGame ? TEAM_COLORS[g.homeShort] : undefined }}
                    >
                      {g.homeShort} {g.homeScore}
                    </span>
                    <span className="mx-1.5 text-ink-500">-</span>
                    <span
                      className={!homeWonGame ? "text-ink-50 font-bold" : "text-ink-400"}
                      style={{ color: !homeWonGame ? TEAM_COLORS[g.awayShort] : undefined }}
                    >
                      {g.awayScore} {g.awayShort}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 박스스코어 */}
      {boxScore && (
        <section className="card mt-6 p-5">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-ink-50">
              박스스코어
            </h3>
            <p className="mt-0.5 text-[14px] text-ink-500">
              ★ = 선발 · MIN = 출장시간 (분:초) · REB 옆 (공/수) · KBL 공식 데이터
            </p>
          </div>
          <BoxScoreTable
            box={boxScore}
            homeShort={game.homeShort}
            awayShort={game.awayShort}
            homeFull={stripNickname(game.homeTeam)}
            awayFull={stripNickname(game.awayTeam)}
            playerLinkBase={playerLinkBase}
          />
        </section>
      )}

      {/* 주요 선수 */}
      {(homeKeyPlayers.scorer || awayKeyPlayers.scorer) && (
        <section className="card mt-6 p-5">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-ink-50">주목할 선수</h3>
            <p className="mt-0.5 text-[14px] text-ink-500">
              이 경기 직전까지의 누적 평균 (박스스코어 기반) · 클릭 시 선수 프로필
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <KeyPlayersBlock shortName={game.homeShort} color={homeColor} players={homeKeyPlayers} align="left" playerLinkBase={playerLinkBase} />
            <KeyPlayersBlock shortName={game.awayShort} color={awayColor} players={awayKeyPlayers} align="right" playerLinkBase={playerLinkBase} />
          </div>
        </section>
      )}
    </>
  );
}

// ─── helpers ──────────────────────────────────────────────

type KeyPlayer = { player: PlayerInfo; avg: PlayerSeasonAvg } | null;
type KeyPlayers = {
  scorer: KeyPlayer;
  playmaker: KeyPlayer;
  rebounder: KeyPlayer;
};

function pickKeyPlayers(
  teamShort: string,
  beforeDate: string,
  beforeTime: string,
): KeyPlayers {
  const list = teamPlayersBefore(teamShort, beforeDate, beforeTime, 1);
  if (list.length === 0) return { scorer: null, playmaker: null, rebounder: null };
  const top = (k: keyof PlayerSeasonAvg) =>
    [...list].sort((a, b) => (b.avg[k] as number) - (a.avg[k] as number))[0] ?? null;
  return {
    scorer: top("ppg"),
    playmaker: top("apg"),
    rebounder: top("rpg"),
  };
}

function KeyPlayersBlock({
  shortName,
  color,
  players,
  align,
  playerLinkBase,
}: {
  shortName: string;
  color: string;
  players: KeyPlayers;
  align: "left" | "right";
  playerLinkBase: string;
}) {
  const items: {
    label: string;
    entry: KeyPlayer;
    valueKey: keyof PlayerSeasonAvg;
    unit: string;
    tone: string;
  }[] = [
    { label: "득점왕", entry: players.scorer, valueKey: "ppg", unit: "PPG", tone: "text-flame-400" },
    { label: "어시스트왕", entry: players.playmaker, valueKey: "apg", unit: "APG", tone: "text-hoop-400" },
    { label: "리바운드왕", entry: players.rebounder, valueKey: "rpg", unit: "RPG", tone: "text-neon-400" },
  ];

  return (
    <div className={align === "right" ? "md:text-right" : ""}>
      <div
        className="mb-2 flex items-center gap-2"
        style={{ flexDirection: align === "right" ? "row-reverse" : "row" }}
      >
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
        <span className="text-[15px] font-semibold" style={{ color }}>
          {shortName}
        </span>
      </div>
      <div className="space-y-1.5">
        {items.map((it) => (
          <div
            key={it.label}
            className={[
              "flex items-baseline gap-2 text-[15px]",
              align === "right" ? "md:justify-end" : "",
            ].join(" ")}
          >
            <span className="text-[13px] uppercase tracking-wider text-ink-500 w-16 shrink-0">
              {it.label}
            </span>
            {it.entry ? (
              <Link
                href={`${playerLinkBase}/${it.entry.player.pcode}`}
                className="text-ink-100 hover:text-flame-400"
              >
                {it.entry.player.pname}
              </Link>
            ) : (
              <span className="text-ink-500">—</span>
            )}
            {it.entry && (
              <span className="stat-num">
                <span className={`font-semibold ${it.tone}`}>
                  {(it.entry.avg[it.valueKey] as number).toFixed(1)}
                </span>
                <span className="ml-0.5 text-[13px] text-ink-500">{it.unit}</span>
                <span className="ml-1 text-[13px] text-ink-600">
                  ({it.entry.avg.games}G)
                </span>
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function CompareRow({
  label,
  l,
  r,
  fmt,
  invert = false,
  homeColor,
  awayColor,
}: {
  label: string;
  l: number;
  r: number;
  fmt: (v: number) => string;
  invert?: boolean;
  homeColor: string;
  awayColor: string;
}) {
  const lBetter = invert ? l < r : l > r;
  const rBetter = invert ? r < l : r > l;
  const max = Math.max(l, r) || 1;
  return (
    <div className="grid grid-cols-[60px_1fr_60px_1fr_60px] items-center gap-2 text-[14px]">
      <span
        className={["stat-num text-right font-semibold", lBetter ? "" : "text-ink-400"].join(" ")}
        style={{ color: lBetter ? homeColor : undefined }}
      >
        {fmt(l)}
      </span>
      <div className="relative h-2 overflow-hidden rounded bg-court-800">
        <div
          className="absolute right-0 top-0 h-full"
          style={{
            width: `${(l / max) * 100}%`,
            backgroundColor: lBetter ? homeColor : "#475569",
            opacity: lBetter ? 0.85 : 0.45,
          }}
        />
      </div>
      <span className="text-center text-ink-500">{label}</span>
      <div className="relative h-2 overflow-hidden rounded bg-court-800">
        <div
          className="absolute left-0 top-0 h-full"
          style={{
            width: `${(r / max) * 100}%`,
            backgroundColor: rBetter ? awayColor : "#475569",
            opacity: rBetter ? 0.85 : 0.45,
          }}
        />
      </div>
      <span
        className={["stat-num font-semibold", rBetter ? "" : "text-ink-400"].join(" ")}
        style={{ color: rBetter ? awayColor : undefined }}
      >
        {fmt(r)}
      </span>
    </div>
  );
}

function FormBlock({
  short,
  color,
  form,
}: {
  short: string;
  color: string;
  form: ("W" | "L")[];
}) {
  const wins = form.filter((f) => f === "W").length;
  const losses = form.length - wins;
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[15px] font-medium" style={{ color }}>
        {short}
      </span>
      <div className="flex items-center gap-2">
        <span className="stat-num text-[14px] text-ink-400">
          {wins}-{losses}
        </span>
        <div className="flex gap-0.5">
          {form.length > 0 ? (
            form.map((r, i) => (
              <span
                key={i}
                className={[
                  "inline-flex h-5 w-5 items-center justify-center rounded text-[13px] font-bold",
                  r === "W"
                    ? "bg-hoop-500/30 text-hoop-300"
                    : "bg-buzzer-500/30 text-buzzer-300",
                ].join(" ")}
              >
                {r}
              </span>
            ))
          ) : (
            <span className="text-[13px] text-ink-500">최근 폼 없음</span>
          )}
        </div>
      </div>
    </div>
  );
}

function H2HSequence({
  short,
  color,
  seq,
}: {
  short: string;
  color: string;
  seq: ("W" | "L")[];
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-12 shrink-0 text-[13px] font-medium" style={{ color }}>
        {short}
      </span>
      <div className="flex flex-wrap gap-0.5">
        {seq.map((r, i) => (
          <span
            key={i}
            className={[
              "inline-flex h-5 w-5 items-center justify-center rounded text-[11px] font-bold",
              r === "W"
                ? "bg-hoop-500/30 text-hoop-300"
                : "bg-buzzer-500/30 text-buzzer-300",
            ].join(" ")}
          >
            {r}
          </span>
        ))}
      </div>
    </div>
  );
}
