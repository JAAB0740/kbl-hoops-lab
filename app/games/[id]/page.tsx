import Link from "next/link";
import { notFound } from "next/navigation";
import { TEAM_COLORS } from "@/lib/data";
import { teamLogoSrc } from "@/lib/teamLogos";
import {
  ALL_GAMES,
  fmtDate,
  findGameById,
  gameState,
  gameToId,
  standingsAsOf,
} from "@/lib/gamesUtil";
import { QuarterScoreBox } from "@/components/QuarterScoreBox";
import { getMatchDetail, fmtKblTime } from "@/lib/matchDetails";
import { GameAnalysisSections } from "@/components/GameAnalysisSections";

/** "서울 SK 나이츠" → "서울 SK" — 3단어 이상일 때만 마지막 토큰(별명) 제거. */
function stripNickname(full: string): string {
  const parts = full.trim().split(/\s+/);
  if (parts.length <= 2) return full;
  return parts.slice(0, -1).join(" ");
}

interface Props {
  params: { id: string };
}

export const dynamicParams = true;

export default function GameDetailPage({ params }: Props) {
  const game = findGameById(params.id);
  if (!game) return notFound();

  const homeColor = TEAM_COLORS[game.homeShort] ?? "#94a3b8";
  const awayColor = TEAM_COLORS[game.awayShort] ?? "#94a3b8";

  const state = gameState(game);
  const isFinal = state === "final";
  const stateLabel =
    state === "final" ? "종료"
    : state === "live" ? "진행 중"
    : state === "pending" ? "집계 대기"
    : "예정";

  const standingsAtTime = standingsAsOf(game.date, game.time);
  const homeStandingAt = standingsAtTime.find((s) => s.team === game.homeShort);
  const awayStandingAt = standingsAtTime.find((s) => s.team === game.awayShort);

  const seriesGames = game.tag !== "정규리그"
    ? ALL_GAMES.filter(
        (g) =>
          g.tag === game.tag &&
          ((g.homeShort === game.homeShort && g.awayShort === game.awayShort) ||
            (g.homeShort === game.awayShort && g.awayShort === game.homeShort)),
      ).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    : [];

  let seriesHomeWins = 0,
    seriesAwayWins = 0;
  for (const g of seriesGames) {
    if (g.status !== "final" || g.homeScore == null || g.awayScore == null)
      continue;
    const homeWonGame = g.homeScore > g.awayScore;
    const winner = homeWonGame ? g.homeShort : g.awayShort;
    if (winner === game.homeShort) seriesHomeWins++;
    else seriesAwayWins++;
  }

  const myIndex = seriesGames.findIndex(
    (g) =>
      g.date === game.date &&
      g.time === game.time &&
      g.homeShort === game.homeShort,
  );

  return (
    <div className="min-h-screen">
      <main className="mx-auto max-w-6xl px-3 py-8 md:px-6">
        <Link
          href="/games"
          className="mb-4 inline-flex items-center gap-1 text-[15px] text-ink-400 hover:text-ink-100"
        >
          ← 경기 목록
        </Link>

        <header className="mb-8 card p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={[
                  "chip",
                  game.tag === "정규리그"
                    ? "border-court-700 bg-court-800/70 text-ink-300"
                    : game.tag === "챔피언결정전"
                      ? "border-flame-500/50 bg-flame-500/15 text-flame-300"
                      : "border-neon-500/40 bg-neon-500/10 text-neon-300",
                ].join(" ")}
              >
                {game.tag}
              </span>
              {seriesGames.length > 1 && (
                <span className="chip border-court-700 bg-court-800/70 text-ink-300">
                  G{myIndex + 1} / {seriesGames.length}
                </span>
              )}
              <span className="text-[15px] text-ink-400">
                {fmtDate(game.date)} · {game.time}
                {game.stadium && (
                  <>
                    <span className="mx-1 text-ink-600">·</span>
                    <span className="text-ink-300">{game.stadium}</span>
                  </>
                )}
              </span>
            </div>
            <span
              className={[
                "chip",
                state === "final"
                  ? "border-court-700 bg-court-800/60 text-ink-400"
                  : state === "live"
                    ? "border-buzzer-500/40 bg-buzzer-500/10 text-buzzer-400"
                    : state === "pending"
                      ? "border-ink-500/30 bg-ink-500/15 text-ink-300"
                      : "border-flame-500/30 bg-flame-500/10 text-flame-400",
              ].join(" ")}
            >
              {stateLabel}
            </span>
          </div>

          <div className="mt-6 flex items-center justify-between gap-2 md:gap-6">
            <TeamHeader
              short={game.homeShort}
              full={stripNickname(game.homeTeam)}
              color={homeColor}
              role="홈"
              standing={homeStandingAt}
              logoSrc={teamLogoSrc(game.homeShort)}
            />
            <div className="flex shrink-0 flex-col items-center">
              {isFinal ? (
                <div className="font-extrabold leading-none">
                  <span
                    className="stat-num text-[40px] md:text-[48px]"
                    style={{
                      color:
                        (game.homeScore ?? 0) > (game.awayScore ?? 0)
                          ? homeColor
                          : "#3f4754",
                    }}
                  >
                    {game.homeScore}
                  </span>
                  <span className="stat-num mx-[12px] text-[40px] text-ink-500 md:text-[48px]">
                    -
                  </span>
                  <span
                    className="stat-num text-[40px] md:text-[48px]"
                    style={{
                      color:
                        (game.awayScore ?? 0) > (game.homeScore ?? 0)
                          ? awayColor
                          : "#3f4754",
                    }}
                  >
                    {game.awayScore}
                  </span>
                </div>
              ) : (
                <div className="stat-num text-2xl text-ink-300">VS</div>
              )}
              {isFinal &&
                game.homeScore != null &&
                game.awayScore != null &&
                seriesGames.length <= 1 &&
                (() => {
                  const diff = (game.homeScore ?? 0) - (game.awayScore ?? 0);
                  if (diff === 0) return null;
                  const winnerColor = diff > 0 ? homeColor : awayColor;
                  const winnerShort = diff > 0 ? game.homeShort : game.awayShort;
                  const absDiff = Math.abs(diff);
                  const tag = absDiff <= 3 ? "박빙" : absDiff >= 20 ? "대승" : "";
                  return (
                    <div className="mt-2 whitespace-nowrap text-[12px] md:text-[13px]">
                      <span
                        className="font-semibold"
                        style={{ color: winnerColor }}
                      >
                        {winnerShort}
                      </span>
                      <span
                        className="ml-1 stat-num font-semibold"
                        style={{ color: winnerColor }}
                      >
                        +{absDiff}
                      </span>
                      {tag && (
                        <span className="ml-1 text-ink-500">{tag}</span>
                      )}
                    </div>
                  );
                })()}
              {seriesGames.length > 1 && (
                <div className="mt-3 whitespace-nowrap text-[13px] text-ink-400 md:text-[15px]">
                  시리즈:{" "}
                  <span className="font-semibold" style={{ color: homeColor }}>
                    {seriesHomeWins}
                  </span>{" "}
                  -{" "}
                  <span className="font-semibold" style={{ color: awayColor }}>
                    {seriesAwayWins}
                  </span>
                </div>
              )}
            </div>
            <TeamHeader
              short={game.awayShort}
              full={stripNickname(game.awayTeam)}
              color={awayColor}
              role="원정"
              standing={awayStandingAt}
              logoSrc={teamLogoSrc(game.awayShort)}
            />
          </div>
        </header>

        {/* 쿼터별 스코어 + 관중 */}
        {isFinal && getMatchDetail(game.gmkey) && (
          <section className="card mb-6 p-5">
            <div className="mb-3 flex items-end justify-between gap-3">
              <h3 className="text-sm font-semibold text-ink-50">쿼터별 스코어</h3>
              <div className="flex items-center gap-3 text-[14px] text-ink-500">
                {(() => {
                  const md = getMatchDetail(game.gmkey)!;
                  const parts: string[] = [];
                  if (md.gameStart) parts.push(`시작 ${fmtKblTime(md.gameStart)}`);
                  if (md.gameEnd)   parts.push(`종료 ${fmtKblTime(md.gameEnd)}`);
                  if (md.crowds != null) parts.push(`관중 ${md.crowds.toLocaleString()}명`);
                  return parts.length > 0 ? <span>{parts.join(" · ")}</span> : null;
                })()}
              </div>
            </div>
            <QuarterScoreBox
              gmkey={game.gmkey}
              homeShort={game.homeShort}
              awayShort={game.awayShort}
              homeFull={stripNickname(game.homeTeam)}
              awayFull={stripNickname(game.awayTeam)}
              size="md"
            />
          </section>
        )}

        {/* 시리즈 게임 리스트 */}
        {seriesGames.length > 1 && (
          <section className="card mb-6 p-5">
            <h3 className="mb-3 text-sm font-semibold text-ink-50">
              시리즈 ({seriesGames.length}경기)
            </h3>
            <div className="space-y-1.5">
              {seriesGames.map((g, i) => {
                const isCurrent =
                  g.date === game.date &&
                  g.time === game.time &&
                  g.homeShort === game.homeShort;
                const f = g.status === "final";
                const homeWonGame =
                  f && g.homeScore != null && g.awayScore != null && g.homeScore > g.awayScore;
                return (
                  <Link
                    key={i}
                    href={`/games/${gameToId(g)}`}
                    className={[
                      "flex flex-col gap-0.5 rounded-md border px-3 py-2 text-[14px] transition sm:flex-row sm:items-center sm:justify-between sm:text-[15px]",
                      isCurrent
                        ? "border-flame-500/40 bg-flame-500/10"
                        : "border-court-700 bg-court-800/40 hover:border-court-600",
                    ].join(" ")}
                  >
                    <span className="flex items-center gap-3 whitespace-nowrap">
                      <span className="stat-num text-ink-500">G{i + 1}</span>
                      <span className="text-ink-400">{fmtDate(g.date)}</span>
                    </span>
                    <span className="stat-num whitespace-nowrap font-medium">
                      {f ? (
                        <>
                          <span
                            className={
                              homeWonGame ? "text-ink-50 font-bold" : "text-ink-400"
                            }
                          >
                            {g.homeShort} {g.homeScore}
                          </span>
                          <span className="mx-1 text-ink-500">-</span>
                          <span
                            className={
                              !homeWonGame ? "text-ink-50 font-bold" : "text-ink-400"
                            }
                          >
                            {g.awayScore} {g.awayShort}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="text-ink-400">
                            {g.homeShort} vs {g.awayShort}
                          </span>
                          <span className="ml-2 text-ink-500">{g.time}</span>
                        </>
                      )}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        <GameAnalysisSections
          game={game}
          playerLinkBase="/players"
          gameLinkBase="/games"
        />

        <p className="mt-8 text-center text-[14px] text-ink-500">
          {game.gmkey ? (
            <>
              KBL 공식 데이터 · 게임 코드 {game.gmkey}
              {game.gmkey && (
                <>
                  {" · "}
                  <a
                    href={`https://www.kbl.or.kr/match/record/${game.gmkey}/${game.date.replace(/-/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-flame-400 hover:underline"
                  >
                    KBL 공식 페이지 →
                  </a>
                </>
              )}
            </>
          ) : (
            <a
              href={`https://www.kbl.or.kr/match/schedule/regular`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-flame-400 hover:underline"
            >
              KBL 공식 →
            </a>
          )}
        </p>
      </main>
    </div>
  );
}

function TeamHeader({
  short,
  full,
  color,
  role,
  standing,
  logoSrc,
}: {
  short: string;
  full: string;
  color: string;
  role: string;
  standing?: {
    rank: number | null;
    wins: number;
    losses: number;
    winPct: number;
  };
  logoSrc: string | null;
}) {
  return (
    <div className="flex min-w-0 max-w-[78px] shrink-0 flex-col items-center gap-1 sm:max-w-none">
      <div className="whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.1em] text-ink-500">
        {role}
      </div>
      <Link
        href={`/team/${encodeURIComponent(short)}`}
        className="flex flex-col items-center gap-1 transition hover:opacity-80"
      >
        <div className="flex h-10 w-10 items-center justify-center md:h-12 md:w-12">
          {logoSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoSrc}
              alt={short}
              className="h-full w-full object-contain"
            />
          ) : (
            <div
              className="h-full w-full rounded-full opacity-70"
              style={{ backgroundColor: color }}
            />
          )}
        </div>
        <div
          className="break-keep text-center text-[12px] font-bold leading-tight md:text-[15px]"
          style={{ color }}
        >
          {full}
        </div>
      </Link>
      {standing && standing.rank != null && (
        <div
          className="stat-num whitespace-nowrap text-[11px] md:text-[12px]"
          style={{ color: "#94a3b8" }}
        >
          <span className="font-medium text-ink-200">{standing.rank}위</span>
          <span className="mx-1 text-ink-600">·</span>
          {standing.wins}승 {standing.losses}패
        </div>
      )}
      {standing && standing.rank == null && (
        <div className="text-[11px] text-ink-500 md:text-[12px]">개막 전</div>
      )}
    </div>
  );
}
