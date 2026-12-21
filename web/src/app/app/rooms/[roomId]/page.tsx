"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Loader2, Timer } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { OMRBubble } from "@/components/quiz/omr-bubble";
import { MathText } from "@/components/quiz/math-text";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { WinnerCelebration } from "@/components/rooms/winner-celebration";
import { shownName } from "@/lib/anon-name";
import {
  useJoinRoom,
  useMyRoomAnswers,
  useRoom,
  useRoomParticipants,
  useRoomQuestionsPublic,
  useSubmitRoomAnswer,
  type RoomParticipant,
} from "@/lib/queries/rooms";
import { useWhiteboardViewer } from "@/lib/queries/whiteboard";
import { useCurrentProfile } from "@/lib/queries/profile";
import { useT, type Language } from "@/lib/i18n/language-context";
import { LanguageToggle } from "@/components/app-shell/language-toggle";
import { cn } from "@/lib/utils";

type AnsweredState = { selectedOptionId: string; isCorrect: boolean; points: number; correctOptionIds: string[] };

// Self-paced: every student moves through the set's questions on their
// own, each question carrying its own fixed countdown from the moment
// they first land on it - nothing here waits on the host or autopilot
// pushing a question_shown/answers_locked event. The live leaderboard
// (useRoomParticipants) is unrelated to this pacing and stays realtime.
export default function RoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = use(params);
  const { language: appLanguage } = useT();
  const [language, setLanguage] = useState<Language>(appLanguage);
  const { user, profile } = useCurrentProfile();
  const queryClient = useQueryClient();

  const { data: room, isLoading: roomLoading } = useRoom(roomId);
  const joinRoom = useJoinRoom(roomId);
  const { data: participants } = useRoomParticipants(roomId);
  const { data: questions, isLoading: questionsLoading } = useRoomQuestionsPublic(
    room?.status === "live" ? room.set_id : undefined,
  );
  const { data: myAnswers, isLoading: myAnswersLoading } = useMyRoomAnswers(roomId);
  const submitAnswer = useSubmitRoomAnswer();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Map<string, AnsweredState>>(new Map());
  const [hydrated, setHydrated] = useState(false);
  const [selectError, setSelectError] = useState<string | null>(null);
  const startTimesRef = useRef<Map<string, number>>(new Map());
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

  // Reconstruct exactly where this student left off, once, the first
  // time both their graded answers and the question list are in - a
  // refresh, a dropped connection, or switching devices mid-contest
  // must never dump them back on question 1 having "lost" an already
  // scored question. Same idea as useOrCreateAttempt's "resume at the
  // first unanswered question" for solo Practice sets.
  useEffect(() => {
    if (hydrated || !myAnswers || !questions || questions.length === 0) return;
    if (myAnswers.length > 0) {
      setAnswers(
        new Map(
          myAnswers.map((a) => [
            a.question_id,
            {
              selectedOptionId: a.selected_option_ids[0] ?? "",
              isCorrect: a.is_correct,
              points: a.marks_awarded,
              correctOptionIds: a.correct_option_ids,
            },
          ]),
        ),
      );
      const answeredIds = new Set(myAnswers.map((a) => a.question_id));
      const firstUnanswered = questions.findIndex((q) => !answeredIds.has(q.id));
      setCurrentIndex(firstUnanswered === -1 ? questions.length - 1 : firstUnanswered);
    }
    setHydrated(true);
  }, [hydrated, myAnswers, questions]);

  const total = questions?.length ?? 0;
  const currentQuestion = questions?.[currentIndex];
  const currentAnswer = currentQuestion ? answers.get(currentQuestion.id) : undefined;

  const questionDurationSeconds = room?.question_duration_seconds || 30;

  // Start the clock for a question the first time it's actually shown -
  // never restarted just by navigating away and back to it.
  useEffect(() => {
    if (!currentQuestion || currentAnswer) return;
    if (!startTimesRef.current.has(currentQuestion.id)) {
      startTimesRef.current.set(currentQuestion.id, Date.now());
    }
  }, [currentQuestion, currentAnswer]);

  useEffect(() => {
    if (!currentQuestion || currentAnswer) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [currentQuestion, currentAnswer]);

  const startedAt = currentQuestion ? startTimesRef.current.get(currentQuestion.id) : undefined;
  // Once the countdown hits 0 it stays there (clamped by Math.max), so
  // "timed out" is just that reached-zero state - no separate status
  // needs tracking or re-deriving in an effect.
  const secondsLeft =
    currentQuestion && !currentAnswer && startedAt
      ? Math.max(0, questionDurationSeconds - Math.floor((now - startedAt) / 1000))
      : null;
  const currentTimedOut = secondsLeft === 0;

  const myRank = useMemo(() => {
    if (!participants || !user) return null;
    const idx = participants.findIndex((p) => p.user_id === user.id);
    return idx === -1 ? null : { rank: idx + 1, score: participants[idx].score };
  }, [participants, user]);

  async function handleSelect(optionId: string) {
    if (!currentQuestion || currentAnswer || currentTimedOut) return;
    setSelectError(null);
    try {
      const result = await submitAnswer.mutateAsync({
        roomId,
        questionId: currentQuestion.id,
        selectedOptionIds: [optionId],
      });
      const r = result as { is_correct: boolean; points: number; correct_option_ids: string[] };
      setAnswers((prev) =>
        new Map(prev).set(currentQuestion.id, {
          selectedOptionId: optionId,
          isCorrect: r.is_correct,
          points: r.points,
          correctOptionIds: r.correct_option_ids,
        }),
      );
      // Patch my own row on the leaderboard the instant the RPC
      // resolves, rather than waiting on the realtime broadcast + its
      // own refetch round trip to reflect a score I already know.
      if (user) {
        const added = Math.max(r.points, 0);
        queryClient.setQueryData<RoomParticipant[]>(["room-participants", roomId], (old) => {
          const list = old ? [...old] : [];
          const idx = list.findIndex((p) => p.user_id === user.id);
          if (idx === -1) {
            list.push({
              room_id: roomId,
              user_id: user.id,
              score: added,
              rank: null,
              name: shownName(user.id, [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || "Aspirant"),
            });
          } else {
            list[idx] = { ...list[idx], score: list[idx].score + added };
          }
          return list.sort((a, b) => b.score - a.score);
        });
      }
    } catch (err) {
      // Surfaced rather than silently swallowed - a failed submit
      // should never look like a dead button with no explanation.
      // Supabase/Postgrest errors are plain objects (not `instanceof
      // Error`), so pull `.message` off whatever shape came back
      // instead of only handling real Error instances.
      console.error("submit_room_answer failed", err);
      const message =
        (err && typeof err === "object" && "message" in err && typeof err.message === "string"
          ? err.message
          : undefined) ?? "Couldn't submit your answer. Please try again.";
      setSelectError(message);
    }
  }

  function goTo(index: number) {
    setCurrentIndex(Math.min(Math.max(total - 1, 0), Math.max(0, index)));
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
          <div className="flex items-center gap-2">
            <LanguageToggle value={language} onChange={setLanguage} />
            <Badge
              variant={room?.status === "live" ? "sindoor" : "outline"}
              className={cn("uppercase", room?.status !== "live" && "border-paper/40 text-paper")}
            >
              {room?.status ?? "…"}
            </Badge>
          </div>
        </div>

        {(roomLoading || (room?.status === "live" && (questionsLoading || myAnswersLoading || !hydrated))) && (
          <Card className="flex flex-col items-center gap-3 p-10 text-center">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Loading contest...</p>
          </Card>
        )}

        {!roomLoading && room?.status === "scheduled" && (
          <Card className="flex flex-col items-center gap-3 p-10 text-center">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Waiting for the host to start this contest...</p>
          </Card>
        )}

        {!roomLoading && room?.status === "live" && !questionsLoading && hydrated && currentQuestion && (
          <>
            <div className="flex items-center justify-between font-data text-xs text-muted-foreground">
              <span>
                Question {currentIndex + 1} / {total}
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

            {!currentAnswer && !currentTimedOut && (
              <Card className="flex flex-col items-center gap-6 p-8 text-center" data-whiteboard-anchor>
                <h2 className={cn("text-xl font-semibold", language === "ne" && "lang-ne")}>
                  <MathText text={language === "ne" ? currentQuestion.question_ne : currentQuestion.question_en} />
                </h2>
                <div className="grid w-full gap-2.5 sm:grid-cols-2">
                  {currentQuestion.options.map((opt) => (
                    <div key={opt.id} data-whiteboard-option={opt.label}>
                      <OMRBubble
                        letter={opt.label}
                        label={language === "ne" ? opt.text_ne : opt.text_en}
                        state="default"
                        onClick={() => handleSelect(opt.id)}
                      />
                    </div>
                  ))}
                </div>
                {selectError && <p className="text-sm text-wrong-fg">{selectError}</p>}
              </Card>
            )}

            {currentAnswer && (
              <Card className="space-y-5 p-6" data-whiteboard-anchor>
                <div className="flex items-center justify-between font-data text-xs text-muted-foreground">
                  <span>Answer locked in</span>
                  <span className={cn("font-semibold", currentAnswer.isCorrect ? "text-correct-fg" : "text-wrong-fg")}>
                    {currentAnswer.isCorrect ? "CORRECT" : "INCORRECT"}
                  </span>
                </div>
                <h2 className={cn("text-xl font-semibold", language === "ne" && "lang-ne")}>
                  <MathText text={language === "ne" ? currentQuestion.question_ne : currentQuestion.question_en} />
                </h2>
                <div className="space-y-2.5">
                  {currentQuestion.options.map((opt) => {
                    const isCorrect = currentAnswer.correctOptionIds.includes(opt.id);
                    const isMine = opt.id === currentAnswer.selectedOptionId;
                    return (
                      <OMRBubble
                        key={opt.id}
                        letter={opt.label}
                        label={language === "ne" ? opt.text_ne : opt.text_en}
                        state={isCorrect ? "correct" : isMine ? "wrong" : "default"}
                      />
                    );
                  })}
                </div>
                {(currentQuestion.explanation_en || currentQuestion.explanation_ne) && (
                  <div className="rounded-lg bg-muted p-4">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Explanation
                    </p>
                    <p className="text-sm">
                      <MathText
                        text={
                          (language === "ne" ? currentQuestion.explanation_ne : currentQuestion.explanation_en) ||
                          currentQuestion.explanation_en ||
                          currentQuestion.explanation_ne ||
                          ""
                        }
                      />
                    </p>
                  </div>
                )}
                <div className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm">
                  <span
                    className={cn(
                      "rounded-md px-2 py-1 font-data text-xs font-semibold",
                      currentAnswer.points > 0 ? "bg-correct/15 text-correct-fg" : "bg-wrong/15 text-wrong-fg",
                    )}
                  >
                    {currentAnswer.points > 0 ? "+" : ""}
                    {currentAnswer.points} this question
                  </span>
                </div>
              </Card>
            )}

            {currentTimedOut && !currentAnswer && (
              <Card className="flex flex-col items-center gap-4 p-8 text-center" data-whiteboard-anchor>
                <h2 className={cn("text-xl font-semibold", language === "ne" && "lang-ne")}>
                  <MathText text={language === "ne" ? currentQuestion.question_ne : currentQuestion.question_en} />
                </h2>
                <p className="text-sm text-wrong-fg">Time&apos;s up - you didn&apos;t answer this one in time.</p>
                <div className="grid w-full gap-2.5 sm:grid-cols-2">
                  {currentQuestion.options.map((opt) => (
                    <OMRBubble
                      key={opt.id}
                      letter={opt.label}
                      label={language === "ne" ? opt.text_ne : opt.text_en}
                      state="default"
                    />
                  ))}
                </div>
              </Card>
            )}

            <div className="flex items-center justify-between gap-2">
              <Button variant="outlined" disabled={currentIndex === 0} onClick={() => goTo(currentIndex - 1)}>
                Previous
              </Button>
              <Button disabled={currentIndex === total - 1} onClick={() => goTo(currentIndex + 1)}>
                Next
              </Button>
            </div>
          </>
        )}

        {!roomLoading && room?.status === "ended" && (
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
