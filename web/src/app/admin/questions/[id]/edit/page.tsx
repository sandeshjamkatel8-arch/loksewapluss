"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import type { ComponentProps } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { insertTableTemplate } from "@/lib/table-question-template";
import { parsePastedTable, buildTableQuestionText } from "@/lib/paste-table-into-question";
import { insertImageMarker, splitInlineImages } from "@/lib/parse-inline-images";
import { uploadQuestionImageWithDimensions } from "@/lib/upload-question-image";
import { ImageInsertButton } from "@/components/admin/image-insert-button";
import { SimilarQuestionsWarning } from "@/components/admin/similar-questions-warning";
import { AdminShell } from "@/components/admin/admin-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { MathText } from "@/components/quiz/math-text";
import {
  useAdminCategories,
  useAdminLevels,
  useAdminSubjects,
  useAdminTopics,
  useCreateLevel,
} from "@/lib/queries/admin/taxonomy";
import { CascadingTopicSelect } from "@/components/admin/cascading-topic-select";
import { useQuestionForEdit, useUpdateQuestion } from "@/lib/queries/admin/questions";

/** Textarea for editable question/explanation text that may contain inline
 *  image markers. Images can't render inside a native <textarea>, so a
 *  rendered preview (same order as the raw text - top, middle, or bottom,
 *  wherever the marker sits) is shown directly beneath it inside the same
 *  bordered box, instead of a thumbnail strip floating outside it. */
function TextareaWithInlinePreview({
  text,
  className,
  ...props
}: Omit<ComponentProps<typeof Textarea>, "value"> & { text: string }) {
  const hasImage = useMemo(() => splitInlineImages(text).some((s) => s.type === "image"), [text]);
  return (
    <div className="overflow-hidden rounded-lg border border-input transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
      <Textarea
        {...props}
        value={text}
        className={cn("rounded-none border-0 focus-visible:border-0 focus-visible:ring-0", className)}
      />
      {hasImage && (
        <div className="border-t border-input bg-muted/30 px-3.5 py-2.5 text-sm leading-relaxed">
          <MathText text={text} />
        </div>
      )}
    </div>
  );
}

const LABELS = ["A", "B", "C", "D"] as const;
const TRUE_FALSE_OPTIONS = [
  { label: "A" as const, textEn: "True", textNe: "सत्य" },
  { label: "B" as const, textEn: "False", textNe: "गलत" },
];

type QType = "mcq_single" | "mcq_multi" | "true_false" | "subjective" | "fill_blank" | "numeric";
type Rubric = { criterionEn: string; criterionNe: string; points: number };

export default function EditQuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const { data: existing, isLoading: loadingExisting } = useQuestionForEdit(id);
  const updateQuestion = useUpdateQuestion(id);

  const [loaded, setLoaded] = useState(false);
  const [type, setType] = useState<QType>("mcq_single");
  const [questionEn, setQuestionEn] = useState("");
  const [questionNe, setQuestionNe] = useState("");
  const [explanationEn, setExplanationEn] = useState("");
  const [explanationNe, setExplanationNe] = useState("");
  const [optionsEn, setOptionsEn] = useState<Record<string, string>>({ A: "", B: "", C: "", D: "" });
  const [optionsNe, setOptionsNe] = useState<Record<string, string>>({ A: "", B: "", C: "", D: "" });
  const [correctLabels, setCorrectLabels] = useState<string[]>(["A"]);
  const [modelAnswerEn, setModelAnswerEn] = useState("");
  const [modelAnswerNe, setModelAnswerNe] = useState("");
  const [rubric, setRubric] = useState<Rubric[]>([{ criterionEn: "", criterionNe: "", points: 1 }]);
  const [correctText, setCorrectText] = useState("");
  const [correctNumeric, setCorrectNumeric] = useState("");
  const [numericTolerance, setNumericTolerance] = useState("0");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [marks, setMarks] = useState("1");
  const [negativeMarks, setNegativeMarks] = useState("0");
  const [source, setSource] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageUploading, setImageUploading] = useState(false);
  const neCursorRef = useRef<number | null>(null);
  const enCursorRef = useRef<number | null>(null);
  const explNeCursorRef = useRef<number | null>(null);
  const explEnCursorRef = useRef<number | null>(null);

  // A pasted/browsed image almost always illustrates both languages at
  // once (a diagram, a table, a map) - previously it only landed in
  // whichever textarea received the paste, so admins had to copy the
  // same image a second time to put it in the other language too (and
  // on some browsers a clipboard image can only be read once, making
  // that second paste silently fail). Inserting into both up front
  // removes the need for a second paste entirely.
  function insertIntoQuestionBoth(url: string, dims?: { width: number; height: number }) {
    setQuestionNe((v) => insertImageMarker(v, neCursorRef.current ?? v.length, url, dims).text);
    setQuestionEn((v) => insertImageMarker(v, enCursorRef.current ?? v.length, url, dims).text);
  }
  function insertIntoExplanationBoth(url: string, dims?: { width: number; height: number }) {
    setExplanationNe((v) => insertImageMarker(v, explNeCursorRef.current ?? v.length, url, dims).text);
    setExplanationEn((v) => insertImageMarker(v, explEnCursorRef.current ?? v.length, url, dims).text);
  }
  const [status, setStatus] = useState<"draft" | "in_review" | "published" | "retired">("draft");
  const [categoryId, setCategoryId] = useState<string | undefined>();
  const [levelId, setLevelId] = useState<string | undefined>();
  const [subjectId, setSubjectId] = useState<string | undefined>();
  const [topicId, setTopicId] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);

  const { data: categories } = useAdminCategories();
  const { data: levels } = useAdminLevels(categoryId);
  const { data: subjects } = useAdminSubjects(levelId);
  const { data: topics } = useAdminTopics(subjectId);
  const createLevel = useCreateLevel();

  // No separate "Level" step in this form - same hidden-"General"-level
  // convention as the create form (admin/questions/new/page.tsx). Only
  // kicks in once `loaded`, so it never races the pre-fill effect below
  // setting the question's real (existing) levelId first.
  useEffect(() => {
    if (!loaded || !categoryId || levelId) return;
    if (levels === undefined) return; // still loading
    if (levels.length > 0) {
      setLevelId(levels[0].id);
    } else if (!createLevel.isPending) {
      createLevel.mutate(
        { categoryId, nameEn: "General", nameNe: "General", slug: "general" },
        { onSuccess: (level) => setLevelId(level.id) },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, categoryId, levels, levelId]);

  // One-shot pre-fill once the existing question loads, guarded by
  // `loaded` so re-fetches after a save don't stomp on further edits.
  useEffect(() => {
    if (!existing || loaded) return;
    const q = existing.question;
    setType(q.type as QType);
    setQuestionEn(q.question_en);
    setQuestionNe(q.question_ne);
    setExplanationEn(q.explanation_en ?? "");
    setExplanationNe(q.explanation_ne ?? "");
    setDifficulty(q.difficulty as "easy" | "medium" | "hard");
    setMarks(String(q.marks));
    setNegativeMarks(String(q.negative_marks));
    setSource(q.source ?? "");
    setImageUrl(q.image_url ?? null);
    setStatus(q.status as typeof status);

    if (q.type === "mcq_single" || q.type === "mcq_multi" || q.type === "true_false") {
      const nextEn: Record<string, string> = { A: "", B: "", C: "", D: "" };
      const nextNe: Record<string, string> = { A: "", B: "", C: "", D: "" };
      const correct: string[] = [];
      for (const o of existing.options) {
        nextEn[o.label] = o.text_en;
        nextNe[o.label] = o.text_ne;
        if (o.is_correct) correct.push(o.label);
      }
      setOptionsEn(nextEn);
      setOptionsNe(nextNe);
      setCorrectLabels(correct.length ? correct : ["A"]);
    } else if (q.type === "subjective") {
      setModelAnswerEn(existing.modelAnswer?.answer_en ?? "");
      setModelAnswerNe(existing.modelAnswer?.answer_ne ?? "");
      setRubric(
        existing.rubric.length
          ? existing.rubric.map((r) => ({ criterionEn: r.criterion_en, criterionNe: r.criterion_ne, points: r.points }))
          : [{ criterionEn: "", criterionNe: "", points: 1 }],
      );
    } else if (q.type === "fill_blank") {
      setCorrectText(existing.answerKey?.correct_text ?? "");
    } else if (q.type === "numeric") {
      setCorrectNumeric(existing.answerKey?.correct_numeric != null ? String(existing.answerKey.correct_numeric) : "");
      setNumericTolerance(existing.answerKey?.numeric_tolerance != null ? String(existing.answerKey.numeric_tolerance) : "0");
    }

    if (existing.taxonomy) {
      setCategoryId(existing.taxonomy.categoryId);
      setLevelId(existing.taxonomy.levelId);
      setSubjectId(existing.taxonomy.subjectId);
      setTopicId(existing.taxonomy.topicId);
    }

    setLoaded(true);
  }, [existing, loaded]);

  const isMcqLike = type === "mcq_single" || type === "mcq_multi" || type === "true_false";

  function selectType(next: QType) {
    setType(next);
    setCorrectLabels(["A"]);
    if (next === "true_false") {
      setOptionsEn((p) => ({ ...p, A: TRUE_FALSE_OPTIONS[0].textEn, B: TRUE_FALSE_OPTIONS[1].textEn }));
      setOptionsNe((p) => ({ ...p, A: TRUE_FALSE_OPTIONS[0].textNe, B: TRUE_FALSE_OPTIONS[1].textNe }));
    }
  }

  function toggleCorrectLabel(label: string) {
    if (type === "mcq_multi") {
      setCorrectLabels((prev) => (prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]));
    } else {
      setCorrectLabels([label]);
    }
  }

  const parity =
    type === "mcq_single" || type === "mcq_multi"
      ? questionEn.trim().length > 0 &&
        questionNe.trim().length > 0 &&
        LABELS.every((l) => optionsEn[l].trim().length > 0 && optionsNe[l].trim().length > 0) &&
        correctLabels.length > 0
      : type === "true_false"
        ? questionEn.trim().length > 0 && questionNe.trim().length > 0
        : type === "fill_blank"
          ? questionEn.trim().length > 0 && questionNe.trim().length > 0 && correctText.trim().length > 0
          : type === "numeric"
            ? questionEn.trim().length > 0 && questionNe.trim().length > 0 && correctNumeric.trim().length > 0
            : questionEn.trim().length > 0 &&
              questionNe.trim().length > 0 &&
              modelAnswerEn.trim().length > 0 &&
              modelAnswerNe.trim().length > 0;

  async function submit(nextStatus: "draft" | "in_review" | "published" | "retired") {
    setError(null);
    if ((nextStatus === "in_review" || nextStatus === "published") && !parity) {
      setError("Every field in both languages is required before publishing or submitting for review.");
      return;
    }
    if (!questionEn.trim() && !questionNe.trim()) {
      setError("Enter the question text in at least one language.");
      return;
    }
    try {
      const base = {
        questionEn,
        questionNe,
        explanationEn,
        explanationNe,
        difficulty,
        marks: Number(marks) || 1,
        source,
        imageUrl,
        topicIds: topicId ? [topicId] : [],
        status: nextStatus,
      };
      await updateQuestion.mutateAsync(
        isMcqLike
          ? {
              ...base,
              type,
              options:
                type === "true_false"
                  ? TRUE_FALSE_OPTIONS
                  : LABELS.map((l) => ({ label: l, textEn: optionsEn[l], textNe: optionsNe[l] })),
              correctLabels: correctLabels as ("A" | "B" | "C" | "D" | "E")[],
              negativeMarks: Number(negativeMarks) || 0,
            }
          : type === "subjective"
            ? {
                ...base,
                type,
                modelAnswerEn,
                modelAnswerNe,
                rubric: rubric.filter((r) => r.criterionEn.trim() || r.criterionNe.trim()),
                negativeMarks: 0,
              }
            : type === "fill_blank"
              ? { ...base, type, correctText, negativeMarks: Number(negativeMarks) || 0 }
              : { ...base, type, correctNumeric: Number(correctNumeric) || 0, numericTolerance: Number(numericTolerance) || 0, negativeMarks: Number(negativeMarks) || 0 },
      );
      setStatus(nextStatus);
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 3000);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const selectedTopic = topics?.find((t) => t.id === topicId);

  if (loadingExisting || !loaded) {
    return (
      <AdminShell title="Edit question">
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading question...
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell title="Edit question">
      <button
        type="button"
        onClick={() => {
          // Return to wherever the editor was opened from (filtered list,
          // analytics, a set...) rather than always the questions root.
          if (window.history.length > 1) router.back();
          else router.push("/admin/questions");
        }}
        className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> Back
      </button>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Badge variant={status === "published" ? "success" : status === "retired" ? "danger" : "default"} className="capitalize">
          {status}
        </Badge>
        <div className="flex flex-wrap gap-2">
          <Button variant="outlined" onClick={() => submit("draft")} disabled={updateQuestion.isPending}>
            {updateQuestion.isPending && <Loader2 className="size-4 animate-spin" />} Save draft
          </Button>
          {status !== "retired" && (
            <Button variant="outlined" onClick={() => submit("retired")} disabled={updateQuestion.isPending}>
              {updateQuestion.isPending && <Loader2 className="size-4 animate-spin" />} Retire
            </Button>
          )}
          <Button onClick={() => submit("published")} disabled={updateQuestion.isPending}>
            {updateQuestion.isPending && <Loader2 className="size-4 animate-spin" />} Save &amp; publish
          </Button>
        </div>
      </div>

      {savedFlash && (
        <Card className="mb-4 flex items-center gap-2 border-correct/30 bg-correct/5 p-3 text-sm text-correct-fg">
          <Check className="size-4" /> Changes saved.
        </Card>
      )}

      {error && (
        <Card className="mb-4 border-wrong/30 bg-wrong/5 p-3 text-sm text-wrong-fg">{error}</Card>
      )}

      <div className="grid min-w-0 gap-5 lg:grid-cols-[1fr_320px]">
        <Card className="min-w-0 p-5">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-semibold">Question text</p>
            {imageUrl && (
              <div className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageUrl} alt="Legacy question attachment" className="size-9 rounded-md border border-border object-cover" />
                <span className="text-xs text-muted-foreground">Shown above the question (older style)</span>
                <button
                  type="button"
                  onClick={() => setImageUrl(null)}
                  className="flex items-center gap-1 text-xs font-medium text-wrong-fg hover:underline"
                >
                  <X className="size-3.5" /> Remove
                </button>
              </div>
            )}
          </div>
          <p className="mb-3 -mt-2 text-xs text-muted-foreground">
            Paste (Ctrl+V) a copied image right where you want it to appear - top, middle, or bottom of the text - or
            click &quot;Insert image&quot; to browse. Either way it lands exactly at your cursor.
          </p>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-semibold">नेपाली</p>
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
                placeholder="प्रश्न यहाँ टाइप गर्नुहोस्..."
                className="min-h-24 lang-ne"
                text={questionNe}
                onChange={(e) => setQuestionNe(e.target.value)}
                onSelect={(e) => { neCursorRef.current = e.currentTarget.selectionStart; }}
                onClick={(e) => { neCursorRef.current = e.currentTarget.selectionStart; }}
                onKeyUp={(e) => { neCursorRef.current = e.currentTarget.selectionStart; }}
                onPaste={(e) => {
                  const imageItem = Array.from(e.clipboardData.items).find((i) => i.type.startsWith("image/"));
                  const imageFile = imageItem?.getAsFile();
                  if (imageFile) {
                    e.preventDefault();
                    neCursorRef.current = e.currentTarget.selectionStart;
                    setImageUploading(true);
                    uploadQuestionImageWithDimensions(imageFile)
                      .then(({ url, width, height }) => insertIntoQuestionBoth(url, width && height ? { width, height } : undefined))
                      .catch(() => setError("Image paste failed. Try again."))
                      .finally(() => setImageUploading(false));
                    return;
                  }
                  const table = parsePastedTable(e.clipboardData.getData("text/plain"));
                  if (!table) return;
                  e.preventDefault();
                  setQuestionNe((v) => insertTableTemplate(v, buildTableQuestionText(table, "ne")));
                }}
              />
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-semibold">English</p>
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
                placeholder="Type the question here..."
                className="min-h-24"
                text={questionEn}
                onChange={(e) => setQuestionEn(e.target.value)}
                onSelect={(e) => { enCursorRef.current = e.currentTarget.selectionStart; }}
                onClick={(e) => { enCursorRef.current = e.currentTarget.selectionStart; }}
                onKeyUp={(e) => { enCursorRef.current = e.currentTarget.selectionStart; }}
                onPaste={(e) => {
                  const imageItem = Array.from(e.clipboardData.items).find((i) => i.type.startsWith("image/"));
                  const imageFile = imageItem?.getAsFile();
                  if (imageFile) {
                    e.preventDefault();
                    enCursorRef.current = e.currentTarget.selectionStart;
                    setImageUploading(true);
                    uploadQuestionImageWithDimensions(imageFile)
                      .then(({ url, width, height }) => insertIntoQuestionBoth(url, width && height ? { width, height } : undefined))
                      .catch(() => setError("Image paste failed. Try again."))
                      .finally(() => setImageUploading(false));
                    return;
                  }
                  const table = parsePastedTable(e.clipboardData.getData("text/plain"));
                  if (!table) return;
                  e.preventDefault();
                  setQuestionEn((v) => insertTableTemplate(v, buildTableQuestionText(table, "en")));
                }}
              />
              <SimilarQuestionsWarning text={questionEn} excludeId={id} />
            </div>
          </div>

          {type === "mcq_single" || type === "mcq_multi" ? (
            <div className="mt-6">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-semibold">Options</p>
                <p className="text-xs text-muted-foreground">
                  {type === "mcq_multi" ? "Select all correct answers" : "Select correct answer"}
                </p>
              </div>
              <div className="space-y-2.5">
                {LABELS.map((label) => {
                  const isCorrect = correctLabels.includes(label);
                  return (
                    <div
                      key={label}
                      className={`flex items-center gap-3 rounded-lg border p-3 ${isCorrect ? "border-correct bg-correct/5" : "border-border"}`}
                    >
                      <span className={`flex size-7 shrink-0 items-center justify-center rounded-full font-data text-xs font-semibold ${isCorrect ? "bg-correct text-white" : "border border-border"}`}>
                        {label}
                      </span>
                      <Input
                        placeholder={`विकल्प ${label}`}
                        className="lang-ne"
                        value={optionsNe[label]}
                        onChange={(e) => setOptionsNe((p) => ({ ...p, [label]: e.target.value }))}
                      />
                      <Input
                        placeholder={`Option ${label}`}
                        value={optionsEn[label]}
                        onChange={(e) => setOptionsEn((p) => ({ ...p, [label]: e.target.value }))}
                      />
                      <button
                        type="button"
                        onClick={() => toggleCorrectLabel(label)}
                        className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${isCorrect ? "border-correct bg-correct" : "border-border"} ${type === "mcq_single" ? "rounded-full" : "rounded-md"}`}
                      >
                        {isCorrect && <Check className="size-3 text-white" />}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : type === "true_false" ? (
            <div className="mt-6">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-semibold">Options</p>
                <p className="text-xs text-muted-foreground">Select correct answer</p>
              </div>
              <div className="space-y-2.5">
                {TRUE_FALSE_OPTIONS.map((opt) => {
                  const isCorrect = correctLabels.includes(opt.label);
                  return (
                    <div
                      key={opt.label}
                      className={`flex items-center gap-3 rounded-lg border p-3 ${isCorrect ? "border-correct bg-correct/5" : "border-border"}`}
                    >
                      <span className={`flex size-7 shrink-0 items-center justify-center rounded-full font-data text-xs font-semibold ${isCorrect ? "bg-correct text-white" : "border border-border"}`}>
                        {opt.label}
                      </span>
                      <p className="flex-1 text-sm lang-ne">{opt.textNe}</p>
                      <p className="flex-1 text-sm">{opt.textEn}</p>
                      <button
                        type="button"
                        onClick={() => toggleCorrectLabel(opt.label)}
                        className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${isCorrect ? "border-correct bg-correct" : "border-border"}`}
                      >
                        {isCorrect && <Check className="size-3 text-white" />}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : type === "fill_blank" ? (
            <div className="mt-6">
              <p className="mb-1.5 text-sm font-semibold">Correct answer(s)</p>
              <p className="mb-2 text-xs text-muted-foreground">
                Separate accepted alternatives with a pipe, e.g. Kathmandu|kathmandu city
              </p>
              <Input
                placeholder="Correct answer..."
                value={correctText}
                onChange={(e) => setCorrectText(e.target.value)}
              />
            </div>
          ) : type === "numeric" ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-sm font-semibold">Correct value</p>
                <Input
                  type="number"
                  step="any"
                  placeholder="e.g. 42"
                  value={correctNumeric}
                  onChange={(e) => setCorrectNumeric(e.target.value)}
                />
              </div>
              <div>
                <p className="mb-1.5 text-sm font-semibold">Tolerance (±)</p>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0"
                  value={numericTolerance}
                  onChange={(e) => setNumericTolerance(e.target.value)}
                />
              </div>
            </div>
          ) : (
            <div className="mt-6 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="mb-2 text-sm font-semibold">Model Answer (नेपाली)</p>
                  <Textarea
                    placeholder="नमूना उत्तर..."
                    className="min-h-24 lang-ne"
                    value={modelAnswerNe}
                    onChange={(e) => setModelAnswerNe(e.target.value)}
                  />
                </div>
                <div>
                  <p className="mb-2 text-sm font-semibold">Model Answer (English)</p>
                  <Textarea
                    placeholder="Model answer..."
                    className="min-h-24"
                    value={modelAnswerEn}
                    onChange={(e) => setModelAnswerEn(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-sm font-semibold">Grading rubric</p>
                  <p className="text-xs text-muted-foreground">
                    {rubric.reduce((s, r) => s + (Number(r.points) || 0), 0)} / {marks} pts allocated
                  </p>
                </div>
                <div className="space-y-2">
                  {rubric.map((r, i) => (
                    <div key={i} className="flex items-center gap-2 rounded-lg border border-border p-2.5">
                      <Input
                        placeholder="Criterion (नेपाली)"
                        className="lang-ne"
                        value={r.criterionNe}
                        onChange={(e) =>
                          setRubric((rows) => rows.map((row, j) => (j === i ? { ...row, criterionNe: e.target.value } : row)))
                        }
                      />
                      <Input
                        placeholder="Criterion (English)"
                        value={r.criterionEn}
                        onChange={(e) =>
                          setRubric((rows) => rows.map((row, j) => (j === i ? { ...row, criterionEn: e.target.value } : row)))
                        }
                      />
                      <Input
                        type="number"
                        step="0.5"
                        min="0"
                        className="w-20"
                        value={r.points}
                        onChange={(e) =>
                          setRubric((rows) => rows.map((row, j) => (j === i ? { ...row, points: Number(e.target.value) || 0 } : row)))
                        }
                      />
                      <button aria-label="Remove"
                        type="button"
                        onClick={() => setRubric((rows) => rows.filter((_, j) => j !== i))}
                        className="shrink-0 text-muted-foreground hover:text-wrong-fg"
                        disabled={rubric.length === 1}
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outlined"
                  size="sm"
                  className="mt-2"
                  onClick={() => setRubric((rows) => [...rows, { criterionEn: "", criterionNe: "", points: 1 }])}
                >
                  Add criterion
                </Button>
              </div>
            </div>
          )}

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <p className="text-sm font-semibold">Explanation (Optional)</p>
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
                placeholder="स्पष्टीकरण..."
                className="lang-ne"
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
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <p className="text-sm font-semibold opacity-0">.</p>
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
                placeholder="Explanation..."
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
          </div>
        </Card>

        <div className="space-y-4">
          <Card
            className={`flex items-center gap-2 p-4 ${parity ? "border-correct/30 bg-correct/5" : "border-flag/40 bg-flag/5"}`}
          >
            <Check className={`size-4 shrink-0 ${parity ? "text-correct-fg" : "text-flag-fg"}`} />
            <div>
              <p className={`text-sm font-semibold ${parity ? "text-correct-fg" : "text-flag-fg"}`}>Translation Parity</p>
              <p className="text-xs text-muted-foreground">
                {parity ? "Both languages complete. Ready to publish." : "Fill in both languages for every field to publish or submit for review."}
              </p>
            </div>
          </Card>

          <Card className="space-y-4 p-4">
            <div>
              <p className="mb-1.5 text-sm font-semibold">Type</p>
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-border p-1">
                {(
                  [
                    { value: "mcq_single" as const, label: "Single choice" },
                    { value: "mcq_multi" as const, label: "Multi choice" },
                    { value: "true_false" as const, label: "True/False" },
                    { value: "fill_blank" as const, label: "Fill in blank" },
                    { value: "numeric" as const, label: "Numeric" },
                    { value: "subjective" as const, label: "Subjective" },
                  ]
                ).map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => selectType(t.value)}
                    className={`rounded-md py-1.5 text-sm ${type === t.value ? "bg-ink text-paper" : "text-muted-foreground"}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-sm font-semibold">Difficulty</p>
              <div className="flex gap-1 rounded-lg border border-border p-1">
                {(["easy", "medium", "hard"] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => setDifficulty(d)}
                    className={`flex-1 rounded-md py-1.5 text-sm capitalize ${difficulty === d ? "bg-ink text-paper" : "text-muted-foreground"}`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
            <div className={type !== "subjective" ? "grid grid-cols-2 gap-3" : ""}>
              <div>
                <p className="mb-1.5 text-sm font-semibold">Marks</p>
                <Input value={marks} onChange={(e) => setMarks(e.target.value)} type="number" step="0.5" min="0" />
              </div>
              {type !== "subjective" && (
                <div>
                  <p className="mb-1.5 text-sm font-semibold text-wrong-fg">Negative</p>
                  <Input value={negativeMarks} onChange={(e) => setNegativeMarks(e.target.value)} type="number" step="0.1" min="0" />
                </div>
              )}
            </div>
            <div>
              <p className="mb-1.5 text-sm font-semibold">Source Reference</p>
              <Input placeholder="e.g., Nepal Gazette 2079" value={source} onChange={(e) => setSource(e.target.value)} />
            </div>
            <div>
              <p className="mb-1.5 text-sm font-semibold">Syllabus Topic</p>
              <div className="space-y-2">
                <select
                  className="w-full rounded-lg border border-input bg-surface px-3 py-2 text-sm"
                  value={categoryId ?? ""}
                  onChange={(e) => { setCategoryId(e.target.value || undefined); setLevelId(undefined); setSubjectId(undefined); setTopicId(undefined); }}
                >
                  <option value="">Category...</option>
                  {categories?.map((c) => <option key={c.id} value={c.id}>{c.name_en}</option>)}
                </select>
                <select
                  className="w-full rounded-lg border border-input bg-surface px-3 py-2 text-sm disabled:opacity-50"
                  value={subjectId ?? ""}
                  disabled={!levelId}
                  onChange={(e) => { setSubjectId(e.target.value || undefined); setTopicId(undefined); }}
                >
                  <option value="">Subject...</option>
                  {subjects?.map((s) => <option key={s.id} value={s.id}>{s.name_en}</option>)}
                </select>
                <CascadingTopicSelect
                  subjectId={subjectId}
                  value={topicId}
                  onChange={setTopicId}
                  disabled={!subjectId}
                  firstPlaceholder="Topic..."
                  className="w-full rounded-lg border border-input bg-surface px-3 py-2 text-sm disabled:opacity-50"
                />
              </div>
              {selectedTopic && (
                <div className="mt-2">
                  <Badge variant="outline">
                    {selectedTopic.name_en} <X className="ml-1 size-3 cursor-pointer" onClick={() => setTopicId(undefined)} />
                  </Badge>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}
