"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { LogOut, Loader2, Timer } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { OMRBubble } from "@/components/quiz/omr-bubble";
import { MathText } from "@/components/quiz/math-text";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { WinnerCelebration } from "@/components/rooms/winner-celebration";
import { createClient } from "@/lib/supabase/client";
import { useQuery } from "@tanstack/react-query";
import {
  useJoinRoom,
  useRoom,
  useRoomEvents,
  useRoomParticipants,
  useSubmitRoomAnswer,
} from "@/lib/queries/rooms";
import { useWhiteboardViewer } from "@/lib/queries/whiteboard";
import { useCurrentProfile } from "@/lib/queries/profile";
import { useT } from "@/lib/i18n/language-context";
import { cn } from "@/lib/utils";

function useLiveQuestion(questionId: string | undefined) {
  return useQuery({
    queryKey: ["room-live-question", questionId],
    enabled: !!questionId,
    queryFn: async () => {
      const supabase = createClient();
      const { data: question, error } = await supabase
        .from("questions")
        .select("id, question_en, question_ne, explanation_en, explanation_ne")
        .eq("id", questionId!)
        .single();
      if (error) throw error;

      const { data: options } = await supabase
        .from("question_options_public")
        .select("*")
        .eq("question_id", questionId!)
        .order("sort_order");

      return { ...question, options: options ?? [] };
    },
  });
}

export default function RoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = use(params);
  const { language } = useT();
  const { user } = useCurrentProfile();

  const { data: room } = useRoom(roomId);
  const joinRoom = useJoinRoom(roomId);
  const { data: latestEvent } = useRoomEvents(roomId);
  const { data: participants } = useRoomParticipants(roomId);
  const submitAnswer = useSubmitRoomAnswer();

  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{ isCorrect: boolean; points: number } | null>(null);
  const [answeredQuestionId, setAnsweredQuestionId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const whiteboardCanvasRef = useRef<HTMLCanvasElement>(null);
  useWhiteboardViewer(roomId, whiteboardCanvasRef);

  useEffect(() => {
    const canvas = whiteboardCanvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      canvas.getContext("2d")?.scale(dpr, dpr);
    };
    resize();
    // A plain window "resize" listener misses this box settling into
    // its final fixed-viewport size after mount (e.g. while an entrance
    // transition elsewhere on the page still has a transform applied,
    // which briefly gives position:fixed a different containing block
    // than the viewport) - a ResizeObserver catches every actual box
    // change, not just literal window resizes.
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    joinRoom.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  const currentQuestionId = latestEvent?.payload.question_id;
  const { data: liveQuestion } = useLiveQuestion(currentQuestionId);

  // Reset local answer state whenever a new question is shown.
  useEffect(() => {
    if (latestEvent?.type === "question_shown") {
      setSelectedOptionId(null);
      setSubmittedResult(null);
      setAnsweredQuestionId(null);
    }
  }, [latestEvent]);

  const myRank = useMemo(() => {
    if (!participants || !user) return null;
    const idx = participants.findIndex((p) => p.user_id === user.id);
    return idx === -1 ? null : { rank: idx + 1, score: participants[idx].score };
  }, [participants, user]);

  // Snapshot of my rank right before this question's results land, so
  // the reveal can show how the rank actually moved instead of just
  // restating the same cumulative number the sidebar already shows.
  // Frozen the moment the phase flips to answers_locked, kept updated
  // every other phase.
  const phase = latestEvent?.type ?? "waiting";
  const rankBeforeRevealRef = useRef<number | null>(null);
  useEffect(() => {
    if (phase !== "answers_locked") rankBeforeRevealRef.current = myRank?.rank ?? null;
  }, [phase, myRank]);

  const endsAt = phase === "question_shown" ? latestEvent?.payload.ends_at : undefined;
  useEffect(() => {
    if (!endsAt) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [endsAt]);
  const secondsLeft = endsAt ? Math.max(0, Math.ceil((new Date(endsAt).getTime() - now) / 1000)) : null;

  async function handleSelect(optionId: string) {
    if (!currentQuestionId || answeredQuestionId === currentQuestionId) return;
    setSelectedOptionId(optionId);
    try {
      const result = await submitAnswer.mutateAsync({
        roomId,
        questionId: currentQuestionId,
        selectedOptionIds: [optionId],
      });
      const r = result as { is_correct: boolean; points: number };
      setSubmittedResult({ isCorrect: r.is_correct, points: r.points });
      setAnsweredQuestionId(currentQuestionId);
    } catch {
      // Time ran out server-side between the click and the request
      // landing - just leave it unanswered rather than show an error
      // for what's really just a missed deadline.
      setSelectedOptionId(null);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
      {/* Read-only mirror of whatever the host draws/writes via the
          admin annotation tool - narration aid only, never intercepts
          clicks on the real quiz UI underneath. */}
      <canvas
        ref={whiteboardCanvasRef}
        className="pointer-events-none fixed inset-0 z-40 size-full"
        style={{ width: "100%", height: "100%" }}
      />

      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-xl bg-ink px-4 py-3 text-paper">
          <p className="font-headline text-sm font-semibold sm:text-base">{room?.title_en ?? "Contest"}</p>
          <Badge variant={room?.status === "live" ? "sindoor" : "outline"} className="uppercase">
            {room?.status ?? "…"}
          </Badge>
        </div>

        {phase === "waiting" && (
          <Card className="flex flex-col items-center gap-3 p-10 text-center">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Waiting for the host to start the next question...</p>
          </Card>
        )}

        {phase === "question_shown" && liveQuestion && (
          <Card className="flex flex-col items-center gap-6 p-8 text-center" data-whiteboard-anchor>
            <div className="flex w-full items-center justify-between font-data text-xs text-muted-foreground">
              <span>
                Question {(latestEvent?.payload.question_index ?? 0) + 1} / {latestEvent?.payload.total_questions ?? "?"}
              </span>
              {secondsLeft !== null && (
                <span
                  className={cn(
                    "flex items-center gap-1 text-sm font-semibold tabular-nums",
                    secondsLeft <= 5 && "text-wrong-fg",
                  )}
                >
                  <Timer className="size-4" /> {secondsLeft}s
                </span>
              )}
            </div>
            <h2 className={cn("text-xl font-semibold", language === "ne" && "lang-ne")}>
              <MathText text={language === "ne" ? liveQuestion.question_ne : liveQuestion.question_en} />
            </h2>
            <p className="text-sm text-muted-foreground">
              <MathText text={language === "ne" ? liveQuestion.question_en : liveQuestion.question_ne} />
            </p>
            <div className="grid w-full gap-2.5 sm:grid-cols-2">
              {liveQuestion.options.map((opt) => (
                <div key={opt.id} data-whiteboard-option={opt.label}>
                  <OMRBubble
                    letter={opt.label}
                    label={language === "ne" ? opt.text_ne : opt.text_en}
                    sublabel={language === "ne" ? opt.text_en : opt.text_ne}
                    state={selectedOptionId === opt.id ? "selected" : "default"}
                    onClick={() => handleSelect(opt.id)}
                  />
                </div>
              ))}
            </div>
            {answeredQuestionId === currentQuestionId && (
              <p className="text-xs text-muted-foreground">Answer locked in. Waiting for the host to reveal.</p>
            )}
          </Card>
        )}

        {phase === "answers_locked" && liveQuestion && (
          <Card className="space-y-5 p-6" data-whiteboard-anchor>
            <div className="flex items-center justify-between font-data text-xs text-muted-foreground">
              <span>Answers locked</span>
              {submittedResult && (
                <span className={cn("font-semibold", submittedResult.isCorrect ? "text-correct-fg" : "text-wrong-fg")}>
                  {submittedResult.isCorrect ? "CORRECT" : "INCORRECT"}
                </span>
              )}
            </div>
            <h2 className={cn("text-xl font-semibold", language === "ne" && "lang-ne")}>
              <MathText text={language === "ne" ? liveQuestion.question_ne : liveQuestion.question_en} />
            </h2>
            <p className="text-sm text-muted-foreground">
              <MathText text={language === "ne" ? liveQuestion.question_en : liveQuestion.question_ne} />
            </p>
            <div className="space-y-2.5">
              {liveQuestion.options.map((opt) => {
                const isCorrect = latestEvent?.payload.correct_option_ids?.includes(opt.id);
                const isMine = opt.id === selectedOptionId;
                return (
                  <OMRBubble
                    key={opt.id}
                    letter={opt.label}
                    label={language === "ne" ? opt.text_ne : opt.text_en}
                    sublabel={language === "ne" ? opt.text_en : opt.text_ne}
                    state={isCorrect ? "correct" : isMine ? "wrong" : "default"}
                  />
                );
              })}
            </div>
            {(liveQuestion.explanation_en || liveQuestion.explanation_ne) && (
              <div className="rounded-lg bg-muted p-4">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Explanation
                </p>
                <p className="text-sm">
                  <MathText
                    text={
                      (language === "ne" ? liveQuestion.explanation_ne : liveQuestion.explanation_en) ||
                      liveQuestion.explanation_en ||
                      liveQuestion.explanation_ne ||
                      ""
                    }
                  />
                </p>
                {liveQuestion.explanation_en &&
                  liveQuestion.explanation_ne &&
                  liveQuestion.explanation_en !== liveQuestion.explanation_ne && (
                    <p className="mt-1 text-sm text-muted-foreground">
                      <MathText
                        text={language === "ne" ? liveQuestion.explanation_en : liveQuestion.explanation_ne}
                      />
                    </p>
                  )}
              </div>
            )}
            {submittedResult && (
              <div className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm">
                <span
                  className={cn(
                    "rounded-md px-2 py-1 font-data text-xs font-semibold",
                    submittedResult.points > 0 ? "bg-correct/15 text-correct-fg" : "bg-wrong/15 text-wrong-fg",
                  )}
                >
                  {submittedResult.points > 0 ? "+" : ""}
                  {submittedResult.points} this question
                </span>
              </div>
            )}
            {myRank && (
              <div className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm">
                <span className="rounded-md bg-muted px-2 py-1 font-data text-xs">RANK {myRank.rank}</span>
                <span className="flex-1 font-semibold">{myRank.score} pts</span>
                {rankBeforeRevealRef.current !== null && rankBeforeRevealRef.current !== myRank.rank && (
                  <span
                    className={cn(
                      "font-data text-xs font-semibold",
                      myRank.rank < rankBeforeRevealRef.current ? "text-correct-fg" : "text-wrong-fg",
                    )}
                  >
                    {myRank.rank < rankBeforeRevealRef.current
                      ? `↑ up from ${rankBeforeRevealRef.current}`
                      : `↓ down from ${rankBeforeRevealRef.current}`}
                  </span>
                )}
              </div>
            )}
            {/* Standings: visible on every screen size now, not just
                desktop - previously the only leaderboard was the
                sidebar below which is hidden on mobile (lg:block), so
                a phone user never saw a leaderboard at all. */}
            {participants && participants.length > 0 && (
              <div className="w-full space-y-1.5 text-left lg:hidden">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Standings</p>
                {participants.slice(0, 5).map((p, i) => (
                  <div
                    key={p.user_id}
                    className={cn(
                      "flex items-center gap-2 text-sm",
                      p.user_id === user?.id && "font-semibold text-secondary-fg",
                    )}
                  >
                    <span className="w-5 text-center font-data text-xs text-muted-foreground">{i + 1}</span>
                    <span className="flex-1 truncate">{p.name}</span>
                    <span className="font-data text-xs font-semibold">{p.score}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {phase === "ended" && (
          <div className="space-y-4">
            <WinnerCelebration participants={participants ?? []} myRank={myRank} />
            <div className="text-center">
              <Link href="/app/rooms" className="text-sm font-medium text-secondary-fg">
                Back to rooms
              </Link>
            </div>
          </div>
        )}

        <Link
          href="/app/rooms"
          className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card p-2 text-xs text-wrong-fg lg:hidden"
        >
          <LogOut className="size-4" /> Exit room
        </Link>
      </div>

      <Card className="h-fit p-4">
        <p className="mb-3 font-semibold">Live Leaderboard</p>
        {(!participants || participants.length === 0) && (
          <p className="text-sm text-muted-foreground">No one has scored yet.</p>
        )}
        <div className="space-y-2">
          {participants?.slice(0, 10).map((p, i) => (
            <div key={p.user_id} className={cn("flex items-center gap-2 text-sm", p.user_id === user?.id && "font-semibold text-secondary-fg")}>
              <span className="w-5 text-center font-data text-xs text-muted-foreground">{i + 1}</span>
              <Avatar className="size-7">
                <AvatarFallback className="text-xs">{p.name.charAt(0)}</AvatarFallback>
              </Avatar>
              <span className="flex-1 truncate">{p.name}</span>
              <span className="font-data text-xs font-semibold">{p.score}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
