import { Game } from "@/components/game/Game";
import { SeedBar } from "@/components/seed/SeedBar";
import { dailySeed, parseSeed, utcDate } from "@/lib/seed";
import { listQuestions } from "@/server/questions";

export default async function PlayPage({ searchParams }: { searchParams: Promise<{ seed?: string | string[] }> }) {
  const { seed: param } = await searchParams;
  const raw = Array.isArray(param) ? param[0] : param;
  const parsed = raw === undefined ? null : parseSeed(raw);
  const seed = parsed ?? dailySeed(utcDate());
  const questions = await listQuestions();
  return (
    <>
      <SeedBar seed={seed} invalid={raw !== undefined && parsed === null ? raw : null} />
      <Game key={seed} seed={seed} questions={questions} />
    </>
  );
}
