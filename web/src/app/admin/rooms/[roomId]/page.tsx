"use client";

import { use, useEffect, useState } from "react";
import { Check, Loader2, Pencil, X } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  useEndRoom,
  useLockAndReveal,
  useRoom,
  useRoomEvents,
  useRoomParticipants,
  useRoomQuestions,
  useRoomResultsHistory,
  useShowQuestion,
  useStartRoom,
  useUpdateRoomDuration,
} from "@/lib/queries/rooms";
export default function AdminRoomControlPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = use(params);
  const [questionIndex, setQuestionIndex] = useState(0);

  const { data: room, isLoading: roomLoading } = useRoom(roomId);
  const { data: questions } = useRoomQuestions(room?.set_id);
  const { data: latestEvent } = useRoomEvents(roomId);
  const { data: participants } = useRoomParticipants(roomId);

  const startRoom = useStartRoom();
  const showQuestion = useShowQuestion(roomId);
  const lockAndReveal = useLockAndReveal(roomId);
  const endRoom = useEndRoom();
  const updateDuration = useUpdateRoomDuration();
  const { data: resultsHistory } = useRoomResultsHistory(roomId, room?.status === "ended");

  const [editingDuration, setEditingDuration] = useState(false);
  const [durationDraft, setDurationDraft] = useState("");

  const total = questions?.length ?? 0;
  const currentQuestion = questions?.[questionIndex];
  const isRevealed = latestEvent?.type === "answers_locked";
  const distribution = latestEvent?.type === "answers_locked" ? latestEvent.payload.distribution : undefined;
  const correctOptionIds = latestEvent?.type === "answers_locked" ? latestEvent.payload.correct_option_ids : undefined;
  const isShown = latestEvent?.type === "question_shown" && latestEvent.payload.question_id === currentQuestion?.id;
  const endsAt = isShown ? latestEvent?.payload.ends_at : undefined;

  // Live countdown while a question is shown, computed from the shared
  // ends_at every client (host and students) received in the same
  // question_shown event - not a separate timer each side could drift
  // on. Auto-locks the moment it hits 0, but the host can still lock
  // early at any time via the button below - this never takes manual
  // control away, it just stops a slow host from leaving a question
  // open past its own configured duration.
  //
  // These hooks must run on every render, including the loading state
  // below (React throws "rendered more hooks than previous render" -
  // error #310 - the moment a hook after an early return gets called
  // for the first time once loading finishes) - so they're declared
  // before that early return, not after it.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAt) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [endsAt]);
  // Hitting 0 only stops the countdown display and (server-side, see
  // submit_room_answer) stops accepting new answers - it deliberately
  // does NOT auto-reveal. Reveal, and the explanation that comes with
  // it, only happens when the host actually clicks "Lock & reveal":
  // some hosts want a beat to keep talking before showing the answer,
  // and auto-revealing the instant the clock hit zero took that away.
  const secondsLeft = endsAt ? Math.max(0, Math.ceil((new Date(endsAt).getTime() - now) / 1000)) : null;

  if (roomLoading || !room) {
    return (
      <AdminShell title="Contest Control">
        <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading room...
        </div>
      </AdminShell>
    );
  }

  async function handleShowQuestion() {
    if (!currentQuestion || !room) return;
    await showQuestion.mutateAsync({
      questionId: currentQuestion.id,
      questionIndex,
      totalQuestions: total,
      durationSeconds: room.question_duration_seconds,
    });
  }

  async function handleLockAndReveal() {
    if (!currentQuestion) return;
    await lockAndReveal.mutateAsync(currentQuestion.id);
  }

  function handleNext() {
    setQuestionIndex((i) => Math.min(total - 1, i + 1));
    // Whatever was drawn narrating the question just left behind is
    // meaningless once a different question is up - clears it for
    // the host and broadcasts the clear so a candidate's screen
    // doesn't keep carrying it either.
    window.dispatchEvent(new CustomEvent("loksewaplus:whiteboard-clear"));
  }

  function startEditingDuration() {
    setDurationDraft(String(room?.question_duration_seconds ?? 30));
    setEditingDuration(true);
  }

  async function saveDuration() {
    const seconds = Number(durationDraft);
    if (!seconds || seconds <= 0) return;
    await updateDuration.mutateAsync({ roomId, durationSeconds: seconds });
    setEditingDuration(false);
  }

  const questionsById = new Map((questions ?? []).map((q) => [q.id, q]));

  return (
    <AdminShell title="Contest Control">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-xl font-semibold">{room.title_en}</h2>
          <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            {room.participantCount} candidates joined &middot; {room.status} &middot;
            {editingDuration ? (
              <span className="inline-flex items-center gap-1">
                <Input
                  type="number"
                  min="5"
                  value={durationDraft}
                  onChange={(e) => setDurationDraft(e.target.value)}
                  className="h-7 w-16 px-2 text-xs"
                  autoFocus
                />
                <span className="text-xs">sec/question</span>
                <button type="button" onClick={saveDuration} disabled={updateDuration.isPending} className="text-correct-fg">
                  <Check className="size-3.5" />
                </button>
                <button type="button" onClick={() => setEditingDuration(false)} className="text-wrong-fg">
                  <X className="size-3.5" />
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={startEditingDuration}
                className="inline-flex items-center gap-1 underline decoration-dashed underline-offset-2 hover:text-foreground"
              >
                {room.question_duration_seconds}s per question <Pencil className="size-3" />
              </button>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={room.status === "live" ? "danger" : "warning"} className="uppercase">{room.status}</Badge>
          {room.status === "scheduled" && (
            <Button size="sm" onClick={() => startRoom.mutate(roomId)} disabled={startRoom.isPending}>
              Start room
            </Button>
          )}
          {room.status === "live" && (
            <Button size="sm" variant="destructive" onClick={() => endRoom.mutate(roomId)} disabled={endRoom.isPending}>
              End room
            </Button>
          )}
        </div>
      </div>

      <div className="grid min-w-0 gap-5 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-4">
          <p className="text-xs font-semibold uppercase text-muted-foreground">
            Question {questionIndex + 1} of {total}
          </p>
          {currentQuestion && (
            <Card className="p-5" data-whiteboard-anchor>
              <div className="mb-2 flex items-start justify-between gap-3">
                <h3 className="lang-ne text-lg font-semibold">{currentQuestion.question_ne}</h3>
                {secondsLeft !== null && (() => {
                  const totalSecs = room.question_duration_seconds || 1;
                  const pct = Math.max(0, Math.min(100, (secondsLeft / totalSecs) * 100));
                  const urgent = secondsLeft <= 5;
                  return (
                    <div className="flex shrink-0 flex-col items-center gap-1">
                      <div
                        className={`relative flex size-16 items-center justify-center rounded-full ${
                          urgent ? "animate-pulse" : ""
                        }`}
                        style={{
                          background: `conic-gradient(${urgent ? "var(--color-wrong)" : "var(--color-secondary)"} ${pct}%, var(--color-muted) ${pct}%)`,
                        }}
                      >
                        <div className="flex size-12 items-center justify-center rounded-full bg-card">
                          <span className={`font-data text-xl font-bold tabular-nums ${urgent ? "text-wrong-fg" : "text-foreground"}`}>
                            {secondsLeft}
                          </span>
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        seconds left
                      </span>
                    </div>
                  );
                })()}
              </div>
              <p className="mb-4 text-sm text-muted-foreground">{currentQuestion.question_en}</p>

              {/* Host-only option list - visible as soon as a question is
                  queued up, not just once students have answered. Lets
                  the host actually read the options aloud while narrating,
                  same as a live quizmaster would off a cue card. Laid out
                  as the same sm:grid-cols-2 grid the student's own option
                  grid uses, so a mark drawn "near option B" here lands in
                  the same relative spot on a student's screen instead of
                  a single-column list mapping onto a 2-column grid. */}
              <div className="mb-4 grid gap-1.5 sm:grid-cols-2">
                {currentQuestion.options.map((opt) => (
                  <div key={opt.id} data-whiteboard-option={opt.label} className="flex items-center gap-2.5 rounded-lg border border-border px-3 py-2 text-sm">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-border bg-muted font-data text-xs text-muted-foreground">
                      {opt.label}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{opt.text_en}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-3">
                <Button
                  onClick={handleShowQuestion}
                  disabled={room.status !== "live" || showQuestion.isPending}
                >
                  {showQuestion.isPending && <Loader2 className="size-4 animate-spin" />} Show question
                </Button>
                <Button
                  variant="outlined"
                  onClick={handleLockAndReveal}
                  disabled={room.status !== "live" || lockAndReveal.isPending}
                >
                  {lockAndReveal.isPending && <Loader2 className="size-4 animate-spin" />} Lock &amp; reveal
                </Button>
                <Button variant="outlined" onClick={handleNext} disabled={questionIndex >= total - 1}>
                  Next question
                </Button>
              </div>

              {isRevealed && (currentQuestion.explanation_en || currentQuestion.explanation_ne) && (
                <div className="mt-4 rounded-lg border border-dashed border-border bg-muted/30 p-3">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Explanation &middot; narrate after revealing
                  </p>
                  {currentQuestion.explanation_en && <p className="text-sm">{currentQuestion.explanation_en}</p>}
                  {currentQuestion.explanation_ne && (
                    <p className="lang-ne mt-1 text-sm text-muted-foreground">{currentQuestion.explanation_ne}</p>
                  )}
                </div>
              )}
            </Card>
          )}

          {isRevealed && distribution && currentQuestion && (() => {
            const totalAnswers = Object.values(distribution).reduce((s, v) => s + v, 0);
            return (
              <Card className="p-5">
                <div className="mb-4 flex items-baseline justify-between">
                  <p className="text-sm font-semibold">Live poll results</p>
                  <p className="font-data text-xs text-muted-foreground">
                    Based on {totalAnswers} response{totalAnswers === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="space-y-2.5">
                  {currentQuestion.options.map((opt) => {
                    const count = distribution[opt.label] ?? 0;
                    const pct = totalAnswers > 0 ? Math.round((count / totalAnswers) * 100) : 0;
                    const isCorrect = correctOptionIds?.includes(opt.id) ?? opt.is_correct;
                    return (
                      <div
                        key={opt.id}
                        data-whiteboard-option={opt.label}
                        className={`relative h-11 overflow-hidden rounded-lg border ${
                          isCorrect ? "border-correct" : "border-border"
                        }`}
                      >
                        {/* The fill IS the poll bar - a real Kahoot/Slido-
                            style result bar instead of a thin progress
                            line next to the text, so the answer spread
                            reads at a glance. */}
                        <div
                          className={`absolute inset-y-0 left-0 transition-[width] duration-500 ${
                            isCorrect ? "bg-correct/25" : "bg-muted"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                        <div className="relative flex h-full items-center gap-2.5 px-3">
                          <span
                            className={`flex size-6 shrink-0 items-center justify-center rounded-full border font-data text-xs ${
                              isCorrect ? "border-correct bg-correct text-white" : "border-border bg-card text-muted-foreground"
                            }`}
                          >
                            {isCorrect ? <Check className="size-3.5" /> : opt.label}
                          </span>
                          <span className={`min-w-0 flex-1 truncate text-sm ${isCorrect ? "font-semibold" : ""}`}>
                            {opt.text_en}
                          </span>
                          <span className="shrink-0 font-data text-xs text-muted-foreground">{count}</span>
                          <span className={`w-11 shrink-0 text-right font-data text-sm font-semibold ${isCorrect ? "text-correct-fg" : ""}`}>
                            {pct}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })()}

          {/* Final results: every locked question's correct answer and
              distribution shown together once the room ends, instead of
              only ever being visible one question at a time during the
              live session. */}
          {room.status === "ended" && resultsHistory && resultsHistory.length > 0 && (
            <Card className="p-5">
              <p className="mb-4 text-sm font-semibold">Final results, all questions</p>
              <div className="space-y-5">
                {resultsHistory.map((payload, i) => {
                  const q = payload.question_id ? questionsById.get(payload.question_id) : undefined;
                  if (!q || !payload.distribution) return null;
                  const totalAnswers = Object.values(payload.distribution).reduce((s, v) => s + v, 0) || 1;
                  return (
                    <div key={q.id} className="border-b border-dashed border-border pb-5 last:border-0 last:pb-0">
                      <p className="mb-2 text-sm font-semibold">
                        {i + 1}. {q.question_en}
                      </p>
                      <div className="space-y-1.5">
                        {q.options.map((opt) => {
                          const count = payload.distribution?.[opt.label] ?? 0;
                          const pct = Math.round((count / totalAnswers) * 100);
                          const isCorrect = payload.correct_option_ids?.includes(opt.id) ?? opt.is_correct;
                          return (
                            <div key={opt.id} className="flex items-center gap-2 text-xs">
                              <span className={isCorrect ? "font-semibold text-correct-fg" : "text-muted-foreground"}>
                                {opt.label}
                              </span>
                              <span className={`flex-1 truncate ${isCorrect ? "font-semibold" : ""}`}>{opt.text_en}</span>
                              <span className="w-10 shrink-0 text-right text-muted-foreground">{pct}%</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <Card className="p-4">
            <p className="mb-3 font-semibold">Live Leaderboard</p>
            {(!participants || participants.length === 0) && (
              <p className="text-sm text-muted-foreground">No participants yet.</p>
            )}
            <div className="space-y-2">
              {participants?.slice(0, 12).map((p, i) => (
                <div key={p.user_id} className="flex items-center gap-2 text-sm">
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
      </div>
    </AdminShell>
  );
}
