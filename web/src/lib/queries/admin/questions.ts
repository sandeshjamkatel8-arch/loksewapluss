import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { useCurrentProfile } from "@/lib/queries/profile";
import { writeAuditLog } from "./audit-log";

export type AdminQuestionFilters = {
  status?: string;
  difficulty?: string;
  search?: string;
};

export function useAdminQuestions(filters: AdminQuestionFilters) {
  return useQuery({
    queryKey: ["admin-questions", filters],
    queryFn: async () => {
      const supabase = createClient();
      let query = supabase.from("questions").select("*").order("created_at", { ascending: false }).limit(300);

      if (filters.status) query = query.eq("status", filters.status as "draft" | "in_review" | "published" | "retired");
      if (filters.difficulty) query = query.eq("difficulty", filters.difficulty as "easy" | "medium" | "hard");
      if (filters.search) query = query.ilike("question_en", `%${filters.search}%`);

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
}

export type NewQuestionInput = {
  questionEn: string;
  questionNe: string;
  explanationEn: string;
  explanationNe: string;
  difficulty: "easy" | "medium" | "hard";
  marks: number;
  negativeMarks: number;
  source: string;
  imageUrl: string | null;
  topicIds: string[];
  // "published"/"retired" are only ever passed by the edit form,
  // useCreateQuestion's callers only pass draft/in_review, but the type
  // is shared with useUpdateQuestion, which also handles publish/retire.
  status: "draft" | "in_review" | "published" | "retired";
} & (
  | {
      type: "mcq_single" | "mcq_multi" | "true_false";
      options: { label: "A" | "B" | "C" | "D" | "E"; textEn: string; textNe: string }[];
      correctLabels: ("A" | "B" | "C" | "D" | "E")[];
    }
  | {
      type: "subjective";
      modelAnswerEn: string;
      modelAnswerNe: string;
      rubric: { criterionEn: string; criterionNe: string; points: number }[];
    }
  | {
      type: "fill_blank";
      correctText: string;
    }
  | {
      type: "numeric";
      correctNumeric: number;
      numericTolerance: number;
    }
);

export function useCreateQuestion() {
  const { user } = useCurrentProfile();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: NewQuestionInput) => {
      const supabase = createClient();

      const { data: question, error: qErr } = await supabase
        .from("questions")
        .insert({
          type: input.type,
          question_en: input.questionEn,
          question_ne: input.questionNe,
          explanation_en: input.explanationEn,
          explanation_ne: input.explanationNe,
          difficulty: input.difficulty,
          marks: input.marks,
          negative_marks: input.negativeMarks,
          source: input.source || null,
          image_url: input.imageUrl,
          status: input.status,
          created_by: user?.id ?? null,
        })
        .select()
        .single();
      if (qErr) throw qErr;

      if (input.type === "mcq_single" || input.type === "mcq_multi" || input.type === "true_false") {
        const { error: optErr } = await supabase.from("question_options").insert(
          input.options.map((o, i) => ({
            question_id: question.id,
            label: o.label,
            text_en: o.textEn,
            text_ne: o.textNe,
            is_correct: input.correctLabels.includes(o.label),
            sort_order: i + 1,
          })),
        );
        if (optErr) throw optErr;
      } else if (input.type === "subjective") {
        const { error: modelErr } = await supabase.from("question_model_answers").insert({
          question_id: question.id,
          answer_en: input.modelAnswerEn,
          answer_ne: input.modelAnswerNe,
        });
        if (modelErr) throw modelErr;

        if (input.rubric.length > 0) {
          const { error: rubricErr } = await supabase.from("question_rubrics").insert(
            input.rubric.map((r, i) => ({
              question_id: question.id,
              criterion_en: r.criterionEn,
              criterion_ne: r.criterionNe,
              points: r.points,
              sort_order: i + 1,
            })),
          );
          if (rubricErr) throw rubricErr;
        }
      } else if (input.type === "fill_blank") {
        const { error: keyErr } = await supabase
          .from("question_answer_key")
          .insert({ question_id: question.id, correct_text: input.correctText });
        if (keyErr) throw keyErr;
      } else if (input.type === "numeric") {
        const { error: keyErr } = await supabase.from("question_answer_key").insert({
          question_id: question.id,
          correct_numeric: input.correctNumeric,
          numeric_tolerance: input.numericTolerance,
        });
        if (keyErr) throw keyErr;
      }

      if (input.topicIds.length > 0) {
        const { error: topicErr } = await supabase
          .from("question_topics")
          .insert(input.topicIds.map((topicId) => ({ question_id: question.id, topic_id: topicId })));
        if (topicErr) throw topicErr;
      }

      if (user) {
        await writeAuditLog({
          actorId: user.id,
          action: input.status === "in_review" ? "submit_question_for_review" : "save_question_draft",
          entityType: "question",
          entityId: question.id,
          after: question,
        });
      }

      return question;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-questions"] }),
  });
}

/** Full question + its type-specific answer data, for pre-filling the edit form. */
export function useQuestionForEdit(questionId: string | undefined) {
  return useQuery({
    queryKey: ["admin-question-edit", questionId],
    enabled: !!questionId,
    queryFn: async () => {
      const supabase = createClient();

      const { data: question, error: qErr } = await supabase.from("questions").select("*").eq("id", questionId!).single();
      if (qErr) throw qErr;

      const [{ data: options }, { data: modelAnswer }, { data: rubric }, { data: answerKey }, { data: topicRows }] = await Promise.all([
        supabase.from("question_options").select("*").eq("question_id", questionId!).order("sort_order"),
        supabase.from("question_model_answers").select("*").eq("question_id", questionId!).maybeSingle(),
        supabase.from("question_rubrics").select("*").eq("question_id", questionId!).order("sort_order"),
        supabase.from("question_answer_key").select("*").eq("question_id", questionId!).maybeSingle(),
        supabase.from("question_topics").select("topic_id").eq("question_id", questionId!),
      ]);

      const firstTopicId = topicRows?.[0]?.topic_id ?? null;
      let taxonomy: { categoryId: string; levelId: string; subjectId: string; topicId: string } | null = null;
      if (firstTopicId) {
        const { data: topic } = await supabase.from("topics").select("subject_id").eq("id", firstTopicId).single();
        if (topic) {
          const { data: subject } = await supabase.from("subjects").select("level_id").eq("id", topic.subject_id).single();
          if (subject) {
            const { data: level } = await supabase.from("levels").select("category_id").eq("id", subject.level_id).single();
            if (level) {
              taxonomy = { categoryId: level.category_id, levelId: subject.level_id, subjectId: topic.subject_id, topicId: firstTopicId };
            }
          }
        }
      }

      return {
        question,
        options: options ?? [],
        modelAnswer,
        rubric: rubric ?? [],
        answerKey,
        topicIds: (topicRows ?? []).map((t) => t.topic_id),
        taxonomy,
      };
    },
  });
}

export function useUpdateQuestion(questionId: string) {
  const { user } = useCurrentProfile();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: NewQuestionInput) => {
      const supabase = createClient();

      const { data: question, error: qErr } = await supabase
        .from("questions")
        .update({
          type: input.type,
          question_en: input.questionEn,
          question_ne: input.questionNe,
          explanation_en: input.explanationEn,
          explanation_ne: input.explanationNe,
          difficulty: input.difficulty,
          marks: input.marks,
          negative_marks: input.negativeMarks,
          source: input.source || null,
          image_url: input.imageUrl,
          status: input.status,
        })
        .eq("id", questionId)
        .select()
        .single();
      if (qErr) throw qErr;

      // Simplest correct way to handle "options/rubric might change
      // count or labels between edits" without diffing row-by-row:
      // clear the type-specific answer data and re-insert it fresh.
      // These tables are wholly owned by this one question (cascade
      // delete already ties them to it), so this is safe.
      await Promise.all([
        supabase.from("question_options").delete().eq("question_id", questionId),
        supabase.from("question_model_answers").delete().eq("question_id", questionId),
        supabase.from("question_rubrics").delete().eq("question_id", questionId),
        supabase.from("question_answer_key").delete().eq("question_id", questionId),
        supabase.from("question_topics").delete().eq("question_id", questionId),
      ]);

      if (input.type === "mcq_single" || input.type === "mcq_multi" || input.type === "true_false") {
        const { error: optErr } = await supabase.from("question_options").insert(
          input.options.map((o, i) => ({
            question_id: questionId,
            label: o.label,
            text_en: o.textEn,
            text_ne: o.textNe,
            is_correct: input.correctLabels.includes(o.label),
            sort_order: i + 1,
          })),
        );
        if (optErr) throw optErr;
      } else if (input.type === "subjective") {
        const { error: modelErr } = await supabase.from("question_model_answers").insert({
          question_id: questionId,
          answer_en: input.modelAnswerEn,
          answer_ne: input.modelAnswerNe,
        });
        if (modelErr) throw modelErr;

        if (input.rubric.length > 0) {
          const { error: rubricErr } = await supabase.from("question_rubrics").insert(
            input.rubric.map((r, i) => ({
              question_id: questionId,
              criterion_en: r.criterionEn,
              criterion_ne: r.criterionNe,
              points: r.points,
              sort_order: i + 1,
            })),
          );
          if (rubricErr) throw rubricErr;
        }
      } else if (input.type === "fill_blank") {
        const { error: keyErr } = await supabase
          .from("question_answer_key")
          .insert({ question_id: questionId, correct_text: input.correctText });
        if (keyErr) throw keyErr;
      } else if (input.type === "numeric") {
        const { error: keyErr } = await supabase.from("question_answer_key").insert({
          question_id: questionId,
          correct_numeric: input.correctNumeric,
          numeric_tolerance: input.numericTolerance,
        });
        if (keyErr) throw keyErr;
      }

      if (input.topicIds.length > 0) {
        const { error: topicErr } = await supabase
          .from("question_topics")
          .insert(input.topicIds.map((topicId) => ({ question_id: questionId, topic_id: topicId })));
        if (topicErr) throw topicErr;
      }

      if (user) {
        await writeAuditLog({
          actorId: user.id,
          action: "update_question",
          entityType: "question",
          entityId: questionId,
          after: question,
        });
      }

      return question;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-questions"] });
      queryClient.invalidateQueries({ queryKey: ["admin-question-edit", questionId] });
      // Also used by the set play/preview page's inline editor, whose
      // query key is ["admin-preview-set", setId] - no setId is known
      // here, so match on the key's first segment instead.
      queryClient.invalidateQueries({ queryKey: ["admin-preview-set"] });
    },
  });
}

export function usePublishQuestion() {
  const { user } = useCurrentProfile();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (questionId: string) => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("questions")
        .update({ status: "published" })
        .eq("id", questionId)
        .select()
        .single();
      if (error) throw error;
      if (user) {
        await writeAuditLog({ actorId: user.id, action: "publish_question", entityType: "question", entityId: questionId, after: { status: "published" } });
      }
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-questions"] }),
  });
}

/** Bulk-publish version of usePublishQuestion, for the Questions
 *  list's "select shown, publish N" bar, so a batch of drafts/in-review
 *  rows (a CSV import, or several hand-entered ones like the New
 *  Question form's in_review default) doesn't need publishing one at
 *  a time. Publishing a row whose bilingual text is incomplete still
 *  fails at the database (check_publish_parity); that row simply
 *  isn't in the returned ids, the rest still go through. */
export function useBulkPublishQuestions() {
  const { user } = useCurrentProfile();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (questionIds: string[]) => {
      const supabase = createClient();
      const results = await Promise.allSettled(
        questionIds.map((id) => supabase.from("questions").update({ status: "published" }).eq("id", id).select("id").single()),
      );
      const publishedIds: string[] = [];
      for (const r of results) {
        if (r.status === "fulfilled" && !r.value.error && r.value.data) publishedIds.push(r.value.data.id);
      }
      if (user && publishedIds.length > 0) {
        await writeAuditLog({
          actorId: user.id,
          action: "bulk_publish_questions",
          entityType: "question",
          entityId: null,
          after: { published_count: publishedIds.length, question_ids: publishedIds },
        });
      }
      return { publishedCount: publishedIds.length, failedCount: questionIds.length - publishedIds.length };
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-questions"] }),
  });
}

export function useRetireQuestion() {
  const { user } = useCurrentProfile();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (questionId: string) => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("questions")
        .update({ status: "retired" })
        .eq("id", questionId)
        .select()
        .single();
      if (error) throw error;
      if (user) {
        await writeAuditLog({ actorId: user.id, action: "retire_question", entityType: "question", entityId: questionId, after: { status: "retired" } });
      }
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-questions"] }),
  });
}

/** Fuzzy-matches the text being typed against the existing question
 *  bank (pg_trgm similarity, see migration 0088) so an admin gets a
 *  heads-up before accidentally re-entering a question that's already
 *  there, worded slightly differently. Non-blocking -- just a warning,
 *  never prevents saving. Caller is responsible for debouncing `text`
 *  (e.g. only pass an updated value every 500ms) since this fires a
 *  real query per distinct value. */
export function useSimilarQuestions(text: string, excludeId?: string) {
  return useQuery({
    queryKey: ["similar-questions", text, excludeId],
    enabled: text.trim().length >= 15,
    queryFn: async () => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("find_similar_questions", { p_text: text.trim() });
      if (error) throw error;
      return (data ?? []).filter((q) => q.id !== excludeId);
    },
    staleTime: 30 * 1000,
  });
}
