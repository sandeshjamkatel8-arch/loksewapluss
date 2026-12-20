"use client";

import { use, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Loader2, X } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAdminPreviewSet } from "@/lib/queries/admin/sets";

const statusVariant: Record<string, "success" | "warning" | "default" | "danger"> = {
  published: "success",
  pending_review: "warning",
  draft: "default",
  archived: "danger",
};

export default function AdminPlaySetPage({ params }: { params: Promise<{ setId: string }> }) {
  const { setId } = use(params);
  const { data, isLoading } = useAdminPreviewSet(setId);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);

  const questions = data?.questions ?? [];
  const q = questions[index];

  function goTo(nextIndex: number) {
    setIndex(nextIndex);
    setSelected(null);
    setRevealed(false);
  }

  return (
    <AdminShell title="Play / Preview Set">
      {isLoading && (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading set...
        </div>
      )}

      {!isLoading && data && (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-headline text-lg font-semibold">{data.set.title_en}</p>
              <p className="text-xs text-muted-foreground">
                This is a staff-only review view - it shows every question regardless of draft/published status
                and never persists an attempt or score. Students never see this page.
              </p>
            </div>
            <Badge variant={statusVariant[data.set.status] ?? "default"}>Set: {data.set.status}</Badge>
          </div>

          {questions.length === 0 && (
            <Card className="p-6 text-center text-sm text-muted-foreground">This set has no questions yet.</Card>
          )}

          {q && (
            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Question {index + 1} of {questions.length} · {q.marks} marks
                </p>
                <Badge variant={statusVariant[q.status] ?? "default"}>{q.status}</Badge>
              </div>

              <p className="text-base font-medium">{q.questionEn}</p>
              {q.questionNe && q.questionNe !== q.questionEn && (
                <p className="lang-ne mt-1 text-base font-medium text-muted-foreground">{q.questionNe}</p>
              )}
              {q.imageUrl && <img src={q.imageUrl} alt="" className="mt-3 max-h-64 rounded-lg border border-border" />}

              {q.options.length > 0 && (
                <div className="mt-4 space-y-2">
                  {q.options.map((o) => {
                    const isSelected = selected === o.id;
                    const showCorrect = revealed && o.isCorrect;
                    const showWrongSelected = revealed && isSelected && !o.isCorrect;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => !revealed && setSelected(o.id)}
                        disabled={revealed}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 rounded-lg border p-3 text-left text-sm transition-colors",
                          isSelected && !revealed && "border-secondary bg-secondary/5",
                          showCorrect && "border-correct bg-correct/10",
                          showWrongSelected && "border-wrong bg-wrong/10",
                          !isSelected && !showCorrect && "border-border",
                        )}
                      >
                        <span>
                          <span className="font-data font-semibold">{o.label}.</span> {o.textEn}
                          {o.textNe && o.textNe !== o.textEn && (
                            <span className="lang-ne block text-muted-foreground">{o.textNe}</span>
                          )}
                        </span>
                        {showCorrect && <Check className="size-4 shrink-0 text-correct-fg" />}
                        {showWrongSelected && <X className="size-4 shrink-0 text-wrong-fg" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {q.options.length === 0 && (q.correctText || q.correctNumeric !== null) && (
                <Card className={cn("mt-4 p-3 text-sm", revealed ? "block" : "hidden")}>
                  <span className="font-medium">Accepted answer: </span>
                  {q.correctText ?? q.correctNumeric}
                </Card>
              )}

              {revealed && q.explanationEn && (
                <Card className="mt-3 border-secondary/30 bg-secondary/5 p-3 text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">Explanation: </span>
                  {q.explanationEn}
                  {q.explanationNe && q.explanationNe !== q.explanationEn && (
                    <p className="lang-ne mt-1">{q.explanationNe}</p>
                  )}
                </Card>
              )}

              <div className="mt-5 flex items-center justify-between gap-2">
                <Button variant="outlined" size="sm" disabled={index === 0} onClick={() => goTo(index - 1)}>
                  <ArrowLeft className="size-4" /> Previous
                </Button>
                {!revealed ? (
                  <Button size="sm" onClick={() => setRevealed(true)}>
                    Reveal answer
                  </Button>
                ) : (
                  <Button size="sm" variant="outlined" asChild>
                    <Link href={`/admin/questions/${q.id}/edit`}>Edit this question</Link>
                  </Button>
                )}
                <Button size="sm" disabled={index === questions.length - 1} onClick={() => goTo(index + 1)}>
                  Next <ArrowRight className="size-4" />
                </Button>
              </div>
            </Card>
          )}
        </>
      )}
    </AdminShell>
  );
}
