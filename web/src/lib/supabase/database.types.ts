/**
 * Hand-written to match supabase/migrations/*.sql exactly. Once the
 * `supabase` CLI can authenticate against the project, prefer:
 *   npx supabase gen types typescript --project-id <ref> > database.types.ts
 * and this file becomes generated rather than hand-maintained.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Role = "student" | "staff" | "reviewer" | "admin";
type Difficulty = "easy" | "medium" | "hard";
type QuestionType = "mcq_single" | "mcq_multi" | "true_false" | "subjective" | "fill_blank" | "numeric";
type QuestionStatus = "draft" | "in_review" | "published" | "retired";
type SetMode = "practice" | "mock" | "daily" | "room";
type SetAccess = "free" | "premium";
type SetStatus = "draft" | "pending_review" | "published" | "archived";
type AttemptStatus = "in_progress" | "submitted" | "evaluated" | "abandoned";
type Language = "ne" | "en";

type Relationship = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne?: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

// Generic helper: Row = full shape; Insert = Row with defaults optional;
// Update = every field optional. `Relationships` is required by
// @supabase/postgrest-js's GenericTable for embedded-resource selects
// (`.select("questions(*)")`) to type-check, defaults to empty for
// tables nothing embeds through, pass a list for the ones that do.
type Table<Row extends object, InsertOnly extends keyof Row = never, R extends Relationship[] = []> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, InsertOnly>;
  Update: Partial<Row>;
  Relationships: R;
};

export type Database = {
  public: {
    Tables: {
      topic_documents: Table<
        {
          id: string;
          topic_id: string;
          title_en: string;
          title_ne: string;
          file_path: string;
          pin_hash: string | null;
          status: "draft" | "published";
          created_at: string;
          updated_at: string;
        },
        "topic_id" | "title_en" | "title_ne" | "file_path"
      >;
      topic_document_unlocks: Table<
        {
          document_id: string;
          user_id: string;
          unlocked_at: string;
        },
        "document_id" | "user_id"
      >;
      institutions: Table<
        {
          id: string;
          name: string;
          slug: string;
          owner_id: string | null;
          logo_url: string | null;
          seat_limit: number | null;
          status: "active" | "suspended";
          created_at: string;
          updated_at: string;
        },
        "name" | "slug"
      >;
      profiles: Table<
        {
          id: string;
          email: string | null;
          first_name: string | null;
          last_name: string | null;
          dob: string | null;
          phone: string | null;
          avatar_url: string | null;
          preferred_language: Language;
          role: Role;
          institution_id: string | null;
          xp: number;
          streak_days: number;
          longest_streak_days: number;
          last_active_date: string | null;
          onboarding_complete: boolean;
          preferred_category_ids: string[] | null;
          major_category_id: string | null;
          minor_category_ids: string[];
          daily_reminder_enabled: boolean;
          target_exam_date: string | null;
          target_exam_category_id: string | null;
          status: "active" | "suspended" | "deleted";
          is_premium: boolean;
          created_at: string;
          updated_at: string;
        },
        "id"
      >;
      categories: Table<
        {
          id: string;
          name_en: string;
          name_ne: string;
          slug: string;
          icon: string | null;
          sort_order: number;
          is_active: boolean;
          code: string | null;
          description_en: string | null;
          description_ne: string | null;
          image_url: string | null;
          created_at: string;
          updated_at: string;
        },
        "name_en" | "name_ne" | "slug"
      >;
      levels: Table<
        {
          id: string;
          category_id: string;
          name_en: string;
          name_ne: string;
          slug: string;
          sort_order: number;
          created_at: string;
          updated_at: string;
        },
        "category_id" | "name_en" | "name_ne" | "slug"
      >;
      subjects: Table<
        {
          id: string;
          level_id: string;
          name_en: string;
          name_ne: string;
          slug: string;
          sort_order: number;
          image_url: string | null;
          created_at: string;
          updated_at: string;
        },
        "level_id" | "name_en" | "name_ne" | "slug"
      >;
      topics: Table<
        {
          id: string;
          subject_id: string;
          name_en: string;
          name_ne: string;
          slug: string;
          sort_order: number;
          image_url: string | null;
          parent_topic_id: string | null;
          created_at: string;
          updated_at: string;
        },
        "subject_id" | "name_en" | "name_ne" | "slug"
      >;
      questions: Table<
        {
          id: string;
          type: QuestionType;
          question_en: string;
          question_ne: string;
          explanation_en: string;
          explanation_ne: string;
          image_url: string | null;
          difficulty: Difficulty;
          marks: number;
          negative_marks: number;
          source: string | null;
          status: QuestionStatus;
          created_by: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          review_comment: string | null;
          language_parity: boolean;
          version: number;
          year_asked: number | null;
          primary_language: "en" | "ne" | null;
          ai_generated: boolean;
          created_at: string;
          updated_at: string;
        },
        "type"
      >;
      question_answer_key: Table<
        {
          question_id: string;
          correct_text: string | null;
          correct_numeric: number | null;
          numeric_tolerance: number;
        },
        "question_id"
      >;
      question_options: Table<
        {
          id: string;
          question_id: string;
          label: "A" | "B" | "C" | "D" | "E";
          text_en: string;
          text_ne: string;
          is_correct: boolean;
          sort_order: number;
          created_at: string;
        },
        "question_id" | "label"
      >;
      question_rubrics: Table<
        {
          id: string;
          question_id: string;
          criterion_en: string;
          criterion_ne: string;
          points: number;
          sort_order: number;
        },
        "question_id" | "criterion_en" | "criterion_ne" | "points"
      >;
      question_model_answers: Table<
        { question_id: string; answer_en: string; answer_ne: string },
        "question_id"
      >;
      question_topics: Table<{ question_id: string; topic_id: string }, "question_id" | "topic_id">;
      question_sets: Table<
        {
          id: string;
          title_en: string;
          title_ne: string;
          slug: string;
          category_id: string | null;
          level_id: string | null;
          subject_id: string | null;
          topic_id: string | null;
          set_number: string | null;
          description_en: string | null;
          description_ne: string | null;
          duration_seconds: number;
          total_marks: number;
          pass_percentage: number;
          mode: SetMode;
          access: SetAccess;
          shuffle_questions: boolean;
          shuffle_options: boolean;
          pre_shuffle_question_order: string[] | null;
          show_answer_mode: "immediate" | "after_submit";
          status: SetStatus;
          published_at: string | null;
          exam_year: number | null;
          exam_body: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        },
        "title_en" | "title_ne" | "slug",
        [
          {
            foreignKeyName: "question_sets_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "question_sets_level_id_fkey";
            columns: ["level_id"];
            isOneToOne: false;
            referencedRelation: "levels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "question_sets_subject_id_fkey";
            columns: ["subject_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "question_sets_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
        ]
      >;
      set_questions: Table<
        { set_id: string; question_id: string; sort_order: number; marks_override: number | null },
        "set_id" | "question_id",
        [
          {
            foreignKeyName: "set_questions_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "set_questions_set_id_fkey";
            columns: ["set_id"];
            isOneToOne: false;
            referencedRelation: "question_sets";
            referencedColumns: ["id"];
          },
        ]
      >;
      attempts: Table<
        {
          id: string;
          user_id: string;
          set_id: string | null;
          room_id: string | null;
          started_at: string;
          submitted_at: string | null;
          duration_taken_seconds: number | null;
          score: number | null;
          max_score: number | null;
          percentage: number | null;
          correct_count: number;
          wrong_count: number;
          skipped_count: number;
          status: AttemptStatus;
          xp_awarded: number;
          is_first_attempt: boolean;
          created_at: string;
          updated_at: string;
        },
        "user_id",
        [
          {
            foreignKeyName: "attempts_set_id_fkey";
            columns: ["set_id"];
            isOneToOne: false;
            referencedRelation: "question_sets";
            referencedColumns: ["id"];
          },
        ]
      >;
      attempt_answers: Table<
        {
          id: string;
          attempt_id: string;
          question_id: string;
          selected_option_ids: string[];
          subjective_answer: string | null;
          is_correct: boolean | null;
          marks_awarded: number | null;
          is_bookmarked: boolean;
          time_spent_seconds: number;
          graded_by: string | null;
          ai_suggested_marks: number | null;
          ai_feedback: string | null;
          reviewer_feedback: string | null;
          created_at: string;
        },
        "attempt_id" | "question_id",
        [
          {
            foreignKeyName: "attempt_answers_attempt_id_fkey";
            columns: ["attempt_id"];
            isOneToOne: false;
            referencedRelation: "attempts";
            referencedColumns: ["id"];
          },
        ]
      >;
      user_mistakes: Table<
        {
          user_id: string;
          question_id: string;
          wrong_count: number;
          last_wrong_at: string;
          mastered: boolean;
          interval_days: number;
          next_review_at: string;
        },
        "user_id" | "question_id",
        [
          {
            foreignKeyName: "user_mistakes_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
        ]
      >;
      user_bookmarks: Table<
        { user_id: string; question_id: string; note: string | null; created_at: string },
        "user_id" | "question_id",
        [
          {
            foreignKeyName: "user_bookmarks_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
        ]
      >;
      xp_events: Table<
        {
          id: string;
          user_id: string;
          source: "attempt" | "streak" | "room_win" | "group_contribution" | "daily_bonus" | "typing_test";
          source_id: string | null;
          points: number;
          created_at: string;
        },
        "user_id" | "source" | "points"
      >;
      typing_results: Table<
        {
          id: string;
          user_id: string;
          lang: "en" | "ne";
          duration_seconds: 60 | 180 | 300;
          target_chars: number;
          typed_chars: number;
          correct_chars: number;
          gross_wpm: number;
          net_wpm: number;
          accuracy: number;
          xp_awarded: number;
          marks: number | null;
          correct_words: number | null;
          total_words: number | null;
          created_at: string;
        },
        never
      >;
      typing_passage_sets: Table<
        {
          id: string;
          title_en: string;
          title_ne: string;
          passage_en: string;
          passage_ne: string | null;
          lang: "en" | "ne";
          duration_seconds: number;
          mcq_set_id: string;
          topic_id: string | null;
          status: "draft" | "published";
          sort_order: number;
          created_at: string;
        },
        "title_en" | "title_ne" | "passage_en" | "mcq_set_id"
      >;
      comprehension_attempts: Table<
        {
          id: string;
          user_id: string;
          passage_set_id: string;
          gross_wpm: number;
          net_wpm: number;
          accuracy: number;
          typing_marks: number;
          mcq_attempt_id: string | null;
          status: "typed" | "completed";
          created_at: string;
        },
        never
      >;
      leaderboard_snapshots: Table<
        {
          id: string;
          scope: "global" | "category" | "level" | "institution" | "group";
          scope_id: string | null;
          period: "daily" | "weekly" | "monthly" | "all_time";
          user_id: string;
          xp: number;
          rank: number;
          computed_at: string;
        },
        "scope" | "period" | "user_id" | "rank"
      >;
      study_groups: Table<
        {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          avatar_url: string | null;
          owner_id: string;
          join_code: string;
          visibility: "private" | "public";
          member_limit: number;
          status: "active" | "archived";
          created_at: string;
          updated_at: string;
        },
        "name" | "slug" | "owner_id" | "join_code"
      >;
      group_members: Table<
        { group_id: string; user_id: string; role: "owner" | "moderator" | "member"; joined_at: string },
        "group_id" | "user_id",
        [
          {
            foreignKeyName: "group_members_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "study_groups";
            referencedColumns: ["id"];
          },
        ]
      >;
      group_messages: Table<
        {
          id: string;
          group_id: string;
          user_id: string;
          body: string | null;
          attachment_url: string | null;
          reply_to_id: string | null;
          created_at: string;
        },
        "group_id" | "user_id"
      >;
      group_resources: Table<
        {
          id: string;
          group_id: string;
          uploaded_by: string;
          title: string;
          file_url: string;
          file_type: string | null;
          size_bytes: number | null;
          created_at: string;
        },
        "group_id" | "uploaded_by" | "title" | "file_url"
      >;
      group_shared_questions: Table<
        { group_id: string; question_id: string; shared_by: string; note: string | null; created_at: string },
        "group_id" | "question_id" | "shared_by",
        [
          {
            foreignKeyName: "group_shared_questions_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
        ]
      >;
      rooms: Table<
        {
          id: string;
          title_en: string;
          title_ne: string;
          set_id: string;
          host_id: string;
          scheduled_at: string | null;
          started_at: string | null;
          ended_at: string | null;
          status: "scheduled" | "live" | "ended" | "cancelled";
          question_duration_seconds: number;
          max_participants: number | null;
          access: "public" | "invite" | "institution";
          join_code: string | null;
          autopilot: boolean;
          autopilot_reveal_pause_seconds: number;
          created_at: string;
          updated_at: string;
        },
        "title_en" | "title_ne" | "set_id" | "host_id"
      >;
      room_participants: Table<
        {
          room_id: string;
          user_id: string;
          joined_at: string;
          score: number;
          rank: number | null;
          finished_at: string | null;
        },
        "room_id" | "user_id"
      >;
      room_events: Table<
        {
          id: string;
          room_id: string;
          type: "question_shown" | "answers_locked" | "leaderboard_update" | "ended";
          payload: Json;
          created_at: string;
        },
        "room_id" | "type"
      >;
      notices: Table<
        {
          id: string;
          title_en: string;
          title_ne: string;
          body_en: string | null;
          body_ne: string | null;
          priority: "normal" | "high";
          audience: "all" | "level" | "institution";
          publish_at: string;
          expires_at: string | null;
          status: "draft" | "published" | "archived";
          created_at: string;
          updated_at: string;
        },
        "title_en" | "title_ne"
      >;
      notice_reads: Table<{ notice_id: string; user_id: string; read_at: string }, "notice_id" | "user_id">;
      gorkhapatra_entries: Table<
        {
          id: string;
          section: "mcq" | "bastugat" | "bisayagat";
          published_date: string;
          question_id: string | null;
          question_en: string;
          question_ne: string;
          answer_en: string;
          answer_ne: string;
          image_url: string | null;
          source_url: string | null;
          status: "draft" | "published" | "archived";
          sort_order: number;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        },
        "section",
        [
          {
            foreignKeyName: "gorkhapatra_entries_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
        ]
      >;
      study_materials: Table<
        {
          id: string;
          title_en: string;
          title_ne: string;
          category: string;
          content_en: string;
          content_ne: string;
          source_url: string | null;
          access: "free" | "premium";
          status: "draft" | "published" | "archived";
          sort_order: number;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        },
        "title_en" | "title_ne" | "category"
      >;
      nepal_facts: Table<
        {
          id: string;
          kind: "district" | "peak";
          slug: string;
          name_en: string;
          name_ne: string;
          province: number | null;
          headquarters_en: string | null;
          headquarters_ne: string | null;
          area_sq_km: number | null;
          population: number | null;
          elevation_m: number | null;
          famous_places_en: string | null;
          famous_places_ne: string | null;
          facts_en: string;
          facts_ne: string;
          status: "draft" | "published";
          created_by: string | null;
          created_at: string;
          updated_at: string;
        },
        "kind" | "slug" | "name_en" | "name_ne"
      >;
      community_questions: Table<
        {
          id: string;
          author_id: string;
          title: string;
          body: string | null;
          topic: "exam" | "question" | "syllabus" | "app" | "other";
          status: "published" | "hidden";
          author_is_staff: boolean;
          answer_count: number;
          official_answered: boolean;
          accepted_answer_id: string | null;
          created_at: string;
          last_activity_at: string;
        },
        "title",
        [
          {
            foreignKeyName: "community_questions_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ]
      >;
      community_answers: Table<
        {
          id: string;
          question_id: string;
          author_id: string;
          body: string;
          is_official: boolean;
          status: "published" | "hidden";
          created_at: string;
        },
        "question_id" | "body",
        [
          {
            foreignKeyName: "community_answers_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "community_questions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "community_answers_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ]
      >;
      question_reports: Table<
        {
          id: string;
          question_id: string;
          reported_by: string;
          reason: "wrong_answer" | "unclear" | "typo" | "duplicate" | "other";
          message: string | null;
          status: "open" | "reviewed" | "resolved" | "dismissed";
          created_at: string;
          reviewed_by: string | null;
          reviewed_at: string | null;
          admin_response: string | null;
        },
        "question_id" | "reported_by" | "reason",
        [
          {
            foreignKeyName: "question_reports_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "question_reports_reported_by_fkey";
            columns: ["reported_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ]
      >;
      contact_messages: Table<
        {
          id: string;
          name: string;
          email: string;
          message: string;
          status: "new" | "read" | "archived";
          created_at: string;
        },
        "name" | "email" | "message"
      >;
      current_affairs: Table<
        {
          id: string;
          title_en: string;
          title_ne: string;
          body_en: string | null;
          body_ne: string | null;
          event_date: string;
          tags: string[];
          source_url: string | null;
          image_url: string | null;
          status: "draft" | "published" | "archived";
          content_type: "news" | "notice" | "link" | "mcq";
          question_id: string | null;
          created_at: string;
          updated_at: string;
        },
        "title_en" | "title_ne" | "event_date",
        [
          {
            foreignKeyName: "current_affairs_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
        ]
      >;
      live_classes: Table<
        {
          id: string;
          title_en: string;
          title_ne: string;
          description_en: string | null;
          description_ne: string | null;
          instructor: string | null;
          starts_at: string;
          duration_minutes: number;
          join_url: string | null;
          category_id: string | null;
          access: "free" | "premium";
          status: "scheduled" | "live" | "ended" | "cancelled";
          recording_url: string | null;
          thumbnail_url: string | null;
          created_at: string;
          updated_at: string;
        },
        "title_en" | "title_ne" | "starts_at"
      >;
      live_class_joins: Table<
        { live_class_id: string; user_id: string; joined_at: string; user_agent: string | null },
        "live_class_id" | "user_id"
      >;
      notifications: Table<
        {
          id: string;
          user_id: string;
          type: string;
          title: string;
          body: string | null;
          deep_link: string | null;
          is_read: boolean;
          created_at: string;
        },
        "user_id" | "type" | "title"
      >;
      push_tokens: Table<
        { user_id: string; token: string; platform: "android" | "ios" | "web"; last_seen_at: string },
        "user_id" | "token" | "platform"
      >;
      audit_logs: Table<
        {
          id: string;
          actor_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          before: Json | null;
          after: Json | null;
          comment: string | null;
          ip: string | null;
          created_at: string;
        },
        "action" | "entity_type"
      >;
      import_jobs: Table<
        {
          id: string;
          uploaded_by: string;
          filename: string;
          file_url: string | null;
          row_count: number | null;
          success_count: number | null;
          error_count: number | null;
          created_taxonomy: Json | null;
          status: "pending" | "validating" | "committing" | "complete" | "failed";
          error_report_url: string | null;
          created_at: string;
        },
        "uploaded_by" | "filename"
      >;
      feature_flags: Table<
        { key: string; enabled: boolean; rollout_percent: number; description: string | null },
        "key"
      >;
      qr_login_requests: Table<
        {
          id: string;
          token_hash: string;
          status: "pending" | "approved" | "denied";
          created_at: string;
          expires_at: string;
          approved_by: string | null;
          access_token: string | null;
          refresh_token: string | null;
          request_ip: string | null;
          request_user_agent: string | null;
        },
        "token_hash" | "expires_at"
      >;
    };
    Views: {
      typing_best: {
        Row: {
          user_id: string;
          lang: "en" | "ne";
          net_wpm: number;
          accuracy: number;
          created_at: string;
        };
        Relationships: [];
      };
      public_profiles: {
        Row: {
          id: string;
          first_name: string | null;
          last_name: string | null;
          avatar_url: string | null;
          xp: number;
          streak_days: number;
          display_name: string;
        };
        Relationships: [];
      };
      question_options_public: {
        Row: {
          id: string;
          question_id: string;
          label: "A" | "B" | "C" | "D" | "E";
          text_en: string;
          text_ne: string;
          sort_order: number;
        };
        Relationships: [];
      };
      categories_with_content: {
        Row: {
          id: string;
          name_en: string;
          name_ne: string;
          slug: string;
          icon: string | null;
          sort_order: number;
          is_active: boolean;
          code: string | null;
          description_en: string | null;
          description_ne: string | null;
          created_at: string;
          updated_at: string;
        };
        Relationships: [];
      };
      levels_with_content: {
        Row: {
          id: string;
          category_id: string;
          name_en: string;
          name_ne: string;
          slug: string;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Relationships: [];
      };
      subjects_with_content: {
        Row: {
          id: string;
          level_id: string;
          name_en: string;
          name_ne: string;
          slug: string;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Relationships: [];
      };
    };
    Functions: {
      list_topic_documents: {
        Args: { p_topic_id: string };
        Returns: Json;
      };
      unlock_topic_document: {
        Args: { p_document_id: string; p_pin?: string | null };
        Returns: string | null;
      };
      admin_set_topic_document_pin: {
        Args: { p_document_id: string; p_pin: string | null };
        Returns: undefined;
      };
      has_unlocked_topic_document: {
        Args: { p_file_path: string };
        Returns: boolean;
      };
      topics_with_documents: {
        Args: { p_subject_id: string };
        Returns: string[];
      };
      admin_major_minor_stats: {
        Args: Record<string, never>;
        Returns: Json;
      };
      admin_student_focus_list: {
        Args: { p_search?: string; p_limit?: number; p_offset?: number };
        Returns: Json;
      };
      lookup_email_by_phone: {
        Args: { p_phone: string };
        Returns: string;
      };
      get_study_plan_stats: {
        Args: { p_category: string };
        Returns: { total_sets: number; remaining_sets: number }[];
      };
      get_leaderboard: {
        Args: { p_since?: string | null; p_category?: string | null; p_limit?: number };
        Returns: { user_id: string; display_name: string; points: number; rank: number; is_me: boolean }[];
      };
      submit_comprehension_typing: {
        Args: { p_passage_set_id: string; p_typed: string };
        Returns: {
          comprehensionAttemptId: string;
          grossWpm: number;
          netWpm: number;
          accuracy: number;
          typingMarks: number;
          mcqSetId: string;
        };
      };
      link_comprehension_mcq_attempt: {
        Args: { p_comprehension_attempt_id: string; p_mcq_attempt_id: string };
        Returns: undefined;
      };
      get_live_class_join_counts: {
        Args: { p_class_ids: string[] };
        Returns: { live_class_id: string; join_count: number }[];
      };
      get_homepage_demo_questions: {
        Args: { p_limit?: number };
        Returns: {
          question_id: string;
          question_en: string;
          option_id: string;
          label: string;
          text_en: string;
          is_correct: boolean;
        }[];
      };
      get_set_leaderboard: {
        Args: { p_set_id: string; p_limit?: number };
        Returns: {
          user_id: string;
          display_name: string;
          percentage: number;
          score: number;
          max_score: number;
          duration_taken_seconds: number | null;
          rank: number;
          is_me: boolean;
        }[];
      };
      list_my_sessions: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          created_at: string;
          updated_at: string | null;
          user_agent: string | null;
          ip: string | null;
          aal: string | null;
          is_current: boolean;
        }[];
      };
      revoke_my_session: {
        Args: { target_session_id: string };
        Returns: void;
      };
      record_login: {
        Args: { p_user_agent?: string | null };
        Returns: void;
      };
      admin_users_list: {
        Args: { p_search?: string; p_role?: string; p_limit?: number; p_offset?: number };
        Returns: Json;
      };
      admin_user_activity: {
        Args: { p_user_id: string };
        Returns: Json;
      };
      admin_insights: {
        Args: { p_from: string; p_to: string };
        Returns: Json;
      };
      admin_analytics: {
        Args: { p_days?: number };
        Returns: Json;
      };
      accept_community_answer: {
        Args: { p_question_id: string; p_answer_id: string | null };
        Returns: void;
      };
      submit_typing_result: {
        Args: { p_lang: string; p_duration_seconds: number; p_target: string; p_typed: string };
        Returns: {
          grossWpm: number;
          netWpm: number;
          accuracy: number;
          correctChars: number;
          incorrectChars: number;
          xpAwarded: number;
          marks: number | null;
          correctWords: number;
          totalWords: number;
        };
      };
      submit_attempt: {
        Args: { p_attempt_id: string };
        Returns: {
          attempt_id: string;
          score: number;
          max_score: number;
          percentage: number;
          correct_count: number;
          wrong_count: number;
          skipped_count: number;
          status: AttemptStatus;
          xp_awarded: number;
          is_first_attempt: boolean;
        };
      };
      get_attempt_review: {
        Args: { p_attempt_id: string };
        Returns: {
          question_id: string;
          question_en: string;
          question_ne: string;
          explanation_en: string;
          explanation_ne: string;
          source: string | null;
          type: QuestionType;
          marks: number;
          selected_option_ids: string[];
          subjective_answer: string | null;
          reviewer_feedback: string | null;
          is_correct: boolean | null;
          is_bookmarked: boolean;
          marks_awarded: number | null;
          correct_text: string | null;
          correct_numeric: number | null;
          options: {
            id: string;
            label: "A" | "B" | "C" | "D" | "E";
            text_en: string;
            text_ne: string;
            is_correct: boolean;
          }[];
        }[];
      };
      submit_room_answer: {
        Args: { p_room_id: string; p_question_id: string; p_selected_option_ids: string[] };
        Returns: { is_correct: boolean; correct_option_ids: string[]; points: number };
      };
      get_my_room_answers: {
        Args: { p_room_id: string };
        Returns: {
          question_id: string;
          selected_option_ids: string[];
          is_correct: boolean;
          marks_awarded: number;
          correct_option_ids: string[];
        }[];
      };
      grade_subjective_answer: {
        Args: { p_answer_id: string; p_marks: number; p_feedback: string | null };
        Returns: { answer_id: string; marks_awarded: number; attempt_evaluated: boolean };
      };
      check_rate_limit: {
        Args: { p_key: string; p_max: number; p_window_seconds: number };
        Returns: boolean;
      };
      check_import_rate_limit: {
        Args: Record<string, never>;
        Returns: void;
      };
      start_mistake_practice: {
        Args: { p_limit?: number };
        Returns: string;
      };
      join_group_by_code: {
        Args: { p_join_code: string };
        Returns: string;
      };
      get_current_affair_options: {
        Args: { p_current_affair_id: string };
        Returns: { id: string; label: string; text_en: string; text_ne: string; is_correct: boolean }[];
      };
      get_gorkhapatra_mcq_options: {
        Args: { p_entry_id: string };
        Returns: { id: string; label: string; text_en: string; text_ne: string; is_correct: boolean }[];
      };
      get_public_stats: {
        Args: Record<PropertyKey, never>;
        Returns: { total_questions: number; total_users: number; total_categories: number }[];
      };
      find_similar_questions: {
        Args: { p_text: string; p_threshold?: number; p_limit?: number };
        Returns: { id: string; question_en: string; status: QuestionStatus; similarity: number }[];
      };
    };
  };
};
