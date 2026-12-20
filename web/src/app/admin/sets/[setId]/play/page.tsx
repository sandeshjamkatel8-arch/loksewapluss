"use client";

import { use, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, Loader2, Pencil, X } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ImageInsertButton } from "@/components/admin/image-insert-button";
import { TextareaWithInlinePreview } from "@/components/admin/textarea-with-inline-preview";
import { LanguageToggle } from "@/components/app-shell/language-toggle";
import { insertImageMarker } from "@/lib/parse-inline-images";
import { uploadQuestionImageWithDimensions } from "@/lib/upload-question-image";
import { cn } from "@/lib/utils";
import type { Language } from "@/lib/i18n/language-context";
import { useAdminPreviewSet, type AdminPreviewQuestion } from "@/lib/queries/admin/sets";
import { useUpdateQuestion } from "@/lib/queries/admin/questions";

const statusVariant: Record<string, "success" | "warning" | "default" | "danger"> = {
  published: "success",
  pending_review: "warning",
  draft: "default",
  archived: "danger",
};

const LABELS = ["A", "B", "C", "D"] as const;

// The full /admin/questions/[id]/edit form also handles taxonomy and
// subjective rubrics, which aren't the kind of mistake an admin spots
// mid-play - this inline editor covers the fields actually worth
// fixing on the spot (text, options, correct answer, image,
// explanation) for the types a live contest actually uses, without
// leaving the play flow. Subjective questions still go to the full
// editor since they need rubric editing this view doesn't fetch.
function QuickEditForm({
  q,
  onDone,
}: {
  q: AdminPreviewQuestion;
  onDone: () => void;
}) {
  const updateQuestion = useUpdateQuestion(q.id);
  const [questionEn, setQuestionEn] = useState(q.questionEn);
  const [questionNe, setQuestionNe] = useState(q.questionNe);
  const [explanationEn, setExplanationEn] = useState(q.explanationEn ?? "");
  const [explanationNe, setExplanationNe] = useState(q.explanationNe ?? "");
  const [imageUrl, setImageUrl] = useState(q.imageUrl);
  const [imageUploading, setImageUploading] = useState(false);
  const enCursorRef = useRef<number | null>(null);
  const neCursorRef = useRef<number | null>(null);
  const explEnCursorRef = useRef<number | null>(null);
  const explNeCursorRef = useRef<number | null>(null);

  function insertIntoQuestionBoth(url: string, dims?: { width: number; height: number }) {
    setQuestionNe((v) => insertImageMarker(v, neCursorRef.current ?? v.length, url, dims).text);
    setQuestionEn((v) => insertImageMarker(v, enCursorRef.current ?? v.length, url, dims).text);
  }
  function insertIntoExplanationBoth(url: string, dims?: { width: number; height: number }) {
    setExplanationNe((v) => insertImageMarker(v, explNeCursorRef.current ?? v.length, url, dims).text);
    setExplanationEn((v) => insertImageMarker(v, explEnCursorRef.current ?? v.length, url, dims).text);
  }
  const [optionsEn, setOptionsEn] = useState<Record<string, string>>(() => {
    const next: Record<string, string> = { A: "", B: "", C: "", D: "" };
    for (const o of q.options) next[o.label] = o.textEn;
    return next;
  });
  const [optionsNe, setOptionsNe] = useState<Record<string, string>>(() => {
    const next: Record<string, string> = { A: "", B: "", C: "", D: "" };
    for (const o of q.options) next[o.label] = o.textNe;
    return next;
  });
  const [correctLabels, setCorrectLabels] = useState<string[]>(
    q.options.filter((o) => o.isCorrect).map((o) => o.label).length
      ? q.options.filter((o) => o.isCorrect).map((o) => o.label)
      : ["A"],
  );
  const [correctText, setCorrectText] = useState(q.correctText ?? "");
  const [correctNumeric, setCorrectNumeric] = useState(q.correctNumeric !== null ? String(q.correctNumeric) : "");
  const [error, setError] = useState<string | null>(null);

  const isMcqLike = q.type === "mcq_single" || q.type === "mcq_multi" || q.type === "true_false";

  function toggleCorrectLabel(label: string) {
    if (q.type === "mcq_multi") {
      setCorrectLabels((prev) => (prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]));
    } else {
      setCorrectLabels([label]);
    }
  }

  async function save() {
    setError(null);
    const base = {
      questionEn,
      questionNe,
      explanationEn,
      explanationNe,
      difficulty: q.difficulty,
      marks: q.marks,
      source: q.source ?? "",
      imageUrl,
      topicIds: q.topicIds,
      status: q.status as "draft" | "in_review" | "published" | "retired",
    };
    try {
      await updateQuestion.mutateAsync(
        isMcqLike
          ? {
              ...base,
              type: q.type as "mcq_single" | "mcq_multi" | "true_false",
              options: LABELS.map((l) => ({ label: l, textEn: optionsEn[l], textNe: optionsNe[l] })),
              correctLabels: correctLabels as ("A" | "B" | "C" | "D" | "E")[],
              negativeMarks: q.negativeMarks,
            }
          : q.type === "fill_blank"
            ? { ...base, type: "fill_blank", correctText, negativeMarks: q.negativeMarks }
            : {
                ...base,
                type: "numeric",
                correctNumeric: Number(correctNumeric) || 0,
                numericTolerance: q.numericTolerance,
                negativeMarks: q.negativeMarks,
              },
      );
      onDone();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">Quick edit</p>
        {imageUrl && (
          <button type="button" onClick={() => setImageUrl(null)} className="flex items-center gap-1 text-xs font-medium text-wrong-fg hover:underline">
            <X className="size-3.5" /> Remove legacy attachment
          </button>
        )}
      </div>

      {imageUrl && (
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-border bg-muted/30 p-2 text-xs text-muted-foreground">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt="Legacy question attachment" className="size-9 rounded-md border border-border object-cover" />
          Legacy attachment from before inline images - paste or insert a new image into the text below instead.
        </div>
      )}

      {error && <Card className="mb-3 border-wrong/30 bg-wrong/5 p-2.5 text-sm text-wrong-fg">{error}</Card>}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <div className="mb-1 flex items-center justify-between">
            <p className="text-xs font-semibold text-muted-foreground">English</p>
            <ImageInsertButton
              uploading={imageUploading}
              onInsert={async (file) => {
                setImageUploading(true);
                try {
                  const { url, width, height } = await uploadQuestionImageWithDimensions(file);
                  insertIntoQuestionBoth(url, width && height ? { width, height } : undefined);
                } catch {
                  setError("Image upload failed. Try again.");
                } finally {
                  setImageUploading(false);
                }
              }}
            />
          </div>
          <TextareaWithInlinePreview
            className="min-h-20"
            text={questionEn}
            onChange={(e) => setQuestionEn(e.target.value)}
            onSelect={(e) => { enCursorRef.current = e.currentTarget.selectionStart; }}
            onClick={(e) => { enCursorRef.current = e.currentTarget.selectionStart; }}
            onKeyUp={(e) => { enCursorRef.current = e.currentTarget.selectionStart; }}
            onPaste={(e) => {
              const imageItem = Array.from(e.clipboardData.items).find((i) => i.type.startsWith("image/"));
              const imageFile = imageItem?.getAsFile();
              if (!imageFile) return;
              e.preventDefault();
              enCursorRef.current = e.currentTarget.selectionStart;
              setImageUploading(true);
              uploadQuestionImageWithDimensions(imageFile)
                .then(({ url, width, height }) => insertIntoQuestionBoth(url, width && height ? { width, height } : undefined))
                .catch(() => setError("Image paste failed. Try again."))
                .finally(() => setImageUploading(false));
            }}
          />
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between">
            <p className="text-xs font-semibold text-muted-foreground">नेपाली</p>
            <ImageInsertButton
              uploading={imageUploading}
              onInsert={async (file) => {
                setImageUploading(true);
                try {
                  const { url, width, height } = await uploadQuestionImageWithDimensions(file);
                  insertIntoQuestionBoth(url, width && height ? { width, height } : undefined);
                } catch {
                  setError("Image upload failed. Try again.");
                } finally {
                  setImageUploading(false);
                }
              }}
            />
          </div>
          <TextareaWithInlinePreview
            className="min-h-20 lang-ne"
            text={questionNe}
            onChange={(e) => setQuestionNe(e.target.value)}
            onSelect={(e) => { neCursorRef.current = e.currentTarget.selectionStart; }}
            onClick={(e) => { neCursorRef.current = e.currentTarget.selectionStart; }}
            onKeyUp={(e) => { neCursorRef.current = e.currentTarget.selectionStart; }}
            onPaste={(e) => {
              const imageItem = Array.from(e.clipboardData.items).find((i) => i.type.startsWith("image/"));
              const imageFile = imageItem?.getAsFile();
              if (!imageFile) return;
              e.preventDefault();
              neCursorRef.current = e.currentTarget.selectionStart;
              setImageUploading(true);
              uploadQuestionImageWithDimensions(imageFile)
                .then(({ url, width, height }) => insertIntoQuestionBoth(url, width && height ? { width, height } : undefined))
                .catch(() => setError("Image paste failed. Try again."))
                .finally(() => setImageUploading(false));
            }}
          />
        </div>
      </div>

      {isMcqLike && (
        <div className="mt-4 space-y-2">
          {LABELS.map((label) => {
            const isCorrect = correctLabels.includes(label);
            return (
              <div key={label} className={cn("flex items-center gap-2 rounded-lg border p-2.5", isCorrect ? "border-correct bg-correct/5" : "border-border")}>
                <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full font-data text-xs font-semibold", isCorrect ? "bg-correct text-white" : "border border-border")}>
                  {label}
                </span>
                <Input placeholder={`Option ${label}`} value={optionsEn[label]} onChange={(e) => setOptionsEn((p) => ({ ...p, [label]: e.target.value }))} />
                <Input placeholder={`विकल्प ${label}`} className="lang-ne" value={optionsNe[label]} onChange={(e) => setOptionsNe((p) => ({ ...p, [label]: e.target.value }))} />
                <button type="button" onClick={() => toggleCorrectLabel(label)} className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border-2", isCorrect ? "border-correct bg-correct" : "border-border")}>
                  {isCorrect && <Check className="size-3 text-white" />}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {q.type === "fill_blank" && (
        <div className="mt-4">
          <p className="mb-1.5 text-sm font-semibold">Correct answer(s)</p>
          <Input value={correctText} onChange={(e) => setCorrectText(e.target.value)} placeholder="Separate alternatives with |" />
        </div>
      )}

      {q.type === "numeric" && (
        <div className="mt-4">
          <p className="mb-1.5 text-sm font-semibold">Correct value</p>
          <Input type="number" step="any" value={correctNumeric} onChange={(e) => setCorrectNumeric(e.target.value)} />
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <div className="mb-1 flex items-center justify-between">
            <p className="text-xs font-semibold text-muted-foreground">Explanation (English)</p>
            <ImageInsertButton
              uploading={imageUploading}
              onInsert={async (file) => {
                setImageUploading(true);
                try {
                  const { url, width, height } = await uploadQuestionImageWithDimensions(file);
                  insertIntoExplanationBoth(url, width && height ? { width, height } : undefined);
                } catch {
                  setError("Image upload failed. Try again.");
                } finally {
                  setImageUploading(false);
                }
              }}
            />
          </div>
          <TextareaWithInlinePreview
            className="min-h-16"
            text={explanationEn}
            onChange={(e) => setExplanationEn(e.target.value)}
            onSelect={(e) => { explEnCursorRef.current = e.currentTarget.selectionStart; }}
            onClick={(e) => { explEnCursorRef.current = e.currentTarget.selectionStart; }}
            onKeyUp={(e) => { explEnCursorRef.current = e.currentTarget.selectionStart; }}
            onPaste={(e) => {
              const imageItem = Array.from(e.clipboardData.items).find((i) => i.type.startsWith("image/"));
              const imageFile = imageItem?.getAsFile();
              if (!imageFile) return;
              e.preventDefault();
              explEnCursorRef.current = e.currentTarget.selectionStart;
              setImageUploading(true);
              uploadQuestionImageWithDimensions(imageFile)
                .then(({ url, width, height }) => insertIntoExplanationBoth(url, width && height ? { width, height } : undefined))
                .catch(() => setError("Image paste failed. Try again."))
                .finally(() => setImageUploading(false));
            }}
          />
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between">
            <p className="text-xs font-semibold text-muted-foreground">Explanation (नेपाली)</p>
            <ImageInsertButton
              uploading={imageUploading}
              onInsert={async (file) => {
                setImageUploading(true);
                try {
                  const { url, width, height } = await uploadQuestionImageWithDimensions(file);
                  insertIntoExplanationBoth(url, width && height ? { width, height } : undefined);
                } catch {
                  setError("Image upload failed. Try again.");
                } finally {
                  setImageUploading(false);
                }
              }}
            />
          </div>
          <TextareaWithInlinePreview
            className="min-h-16 lang-ne"
            text={explanationNe}
            onChange={(e) => setExplanationNe(e.target.value)}
            onSelect={(e) => { explNeCursorRef.current = e.currentTarget.selectionStart; }}
            onClick={(e) => { explNeCursorRef.current = e.currentTarget.selectionStart; }}
            onKeyUp={(e) => { explNeCursorRef.current = e.currentTarget.selectionStart; }}
            onPaste={(e) => {
              const imageItem = Array.from(e.clipboardData.items).find((i) => i.type.startsWith("image/"));
              const imageFile = imageItem?.getAsFile();
              if (!imageFile) return;
              e.preventDefault();
              explNeCursorRef.current = e.currentTarget.selectionStart;
              setImageUploading(true);
              uploadQuestionImageWithDimensions(imageFile)
                .then(({ url, width, height }) => insertIntoExplanationBoth(url, width && height ? { width, height } : undefined))
                .catch(() => setError("Image paste failed. Try again."))
                .finally(() => setImageUploading(false));
            }}
          />
        </div>
      </div>

      <div className="mt-5 flex items-center justify-end gap-2">
        <Button variant="outlined" size="sm" onClick={onDone} disabled={updateQuestion.isPending}>
          Cancel
        </Button>
        <Button size="sm" onClick={save} disabled={updateQuestion.isPending}>
          {updateQuestion.isPending && <Loader2 className="size-4 animate-spin" />} Save
        </Button>
      </div>
    </Card>
  );
}

export default function AdminPlaySetPage({ params }: { params: Promise<{ setId: string }> }) {
  const { setId } = use(params);
  const { data, isLoading } = useAdminPreviewSet(setId);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [language, setLanguage] = useState<Language>("en");

  const questions = data?.questions ?? [];
  const q = questions[index];

  function goTo(nextIndex: number) {
    setIndex(nextIndex);
    setSelected(null);
    setRevealed(false);
    setEditing(false);
  }

  return (
    <AdminShell title="Play / Preview Set">
      <Link
        href="/admin/sets"
        className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> Back to sets
      </Link>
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

          {q && editing && (
            <QuickEditForm q={q} onDone={() => setEditing(false)} />
          )}

          {q && !editing && (
            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Question {index + 1} of {questions.length} · {q.marks} marks
                </p>
                <div className="flex items-center gap-2">
                  <LanguageToggle value={language} onChange={setLanguage} />
                  <Badge variant={statusVariant[q.status] ?? "default"}>{q.status}</Badge>
                </div>
              </div>

              <p className={cn("text-base font-medium", language === "ne" && "lang-ne")}>
                {language === "ne" ? q.questionNe : q.questionEn}
              </p>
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
                          language === "ne" && "lang-ne",
                        )}
                      >
                        <span>
                          <span className="font-data font-semibold">{o.label}.</span>{" "}
                          {language === "ne" ? o.textNe : o.textEn}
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

              {revealed && (q.explanationEn || q.explanationNe) && (
                <Card className={cn("mt-3 border-secondary/30 bg-secondary/5 p-3 text-sm text-muted-foreground", language === "ne" && "lang-ne")}>
                  <span className="font-medium text-foreground">Explanation: </span>
                  {(language === "ne" ? q.explanationNe : q.explanationEn) || q.explanationEn || q.explanationNe}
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
                ) : q.type === "subjective" ? (
                  <Button size="sm" variant="outlined" asChild>
                    <a href={`/admin/questions/${q.id}/edit`}>Edit this question</a>
                  </Button>
                ) : (
                  <Button size="sm" variant="outlined" onClick={() => setEditing(true)}>
                    <Pencil className="size-4" /> Fix this question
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
