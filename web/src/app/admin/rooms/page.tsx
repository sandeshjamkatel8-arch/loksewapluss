"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, Loader2, Plus, Radio, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CascadingTopicSelect } from "@/components/admin/cascading-topic-select";
import { useAdminCategories, useAdminLevels, useAdminSubjects } from "@/lib/queries/admin/taxonomy";
import { useAdminSets } from "@/lib/queries/admin/sets";
import { useAdminRoomsList, useCreateRoom, useDeleteRoom, useUpdateRoomScheduledAt } from "@/lib/queries/rooms";

/** Formats an ISO timestamp for a <input type="datetime-local">, in the
 *  browser's local timezone (the input ignores timezone offsets in its
 *  value, so this has to match what the browser itself would produce). */
function toDatetimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const statusVariant: Record<string, "success" | "warning" | "default" | "danger"> = {
  live: "danger",
  scheduled: "warning",
  ended: "default",
  cancelled: "default",
};

const SELECT_CLS = "w-full rounded-lg border border-input bg-surface px-3 py-2 text-sm disabled:opacity-50";

export default function AdminRoomsPage() {
  const { data: rooms, isLoading } = useAdminRoomsList();
  const createRoom = useCreateRoom();
  const deleteRoom = useDeleteRoom();
  const updateScheduledAt = useUpdateRoomScheduledAt();

  const [rescheduling, setRescheduling] = useState<{ id: string; title: string; value: string } | null>(null);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  function openReschedule(e: React.MouseEvent, roomId: string, title: string, scheduledAt: string | null) {
    e.preventDefault();
    e.stopPropagation();
    setRescheduleError(null);
    setRescheduling({ id: roomId, title, value: toDatetimeLocal(scheduledAt) });
  }

  async function handleReschedule() {
    if (!rescheduling) return;
    setRescheduleError(null);
    try {
      await updateScheduledAt.mutateAsync({
        roomId: rescheduling.id,
        scheduledAt: rescheduling.value ? new Date(rescheduling.value).toISOString() : null,
      });
      setRescheduling(null);
    } catch (e) {
      setRescheduleError((e as Error).message);
    }
  }

  const [open, setOpen] = useState(false);
  const [titleEn, setTitleEn] = useState("");
  const [titleNe, setTitleNe] = useState("");

  // Set picker drills down the real taxonomy (Category -> Level ->
  // Subject -> Topic -> Set) instead of one flat <select> listing
  // every published set in the whole bank at once - that list runs
  // into the hundreds and has no way to tell which exam/subject a set
  // even belongs to.
  const [categoryId, setCategoryId] = useState("");
  const [levelId, setLevelId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [topicId, setTopicId] = useState<string | undefined>(undefined);
  const [setId, setSetId] = useState("");

  const { data: categories } = useAdminCategories();
  const { data: levels } = useAdminLevels(categoryId || undefined);
  const { data: subjects } = useAdminSubjects(levelId || undefined);
  // Drafts are allowed here on purpose - a contest can run off a set
  // that's still draft (and students can't find it in Practice while
  // it's draft or while a room is using it anyway, see migrations
  // 0102/0103), and it gets auto-published the moment the room ends.
  const { data: allSets } = useAdminSets({
    categoryId: categoryId || undefined,
    levelId: levelId || undefined,
    subjectId: subjectId || undefined,
    topicId,
  });
  const sets = allSets?.filter((s) => s.status === "published" || s.status === "draft");

  useEffect(() => {
    setLevelId("");
    setSubjectId("");
    setTopicId(undefined);
    setSetId("");
  }, [categoryId]);
  useEffect(() => {
    setSubjectId("");
    setTopicId(undefined);
    setSetId("");
  }, [levelId]);
  useEffect(() => {
    setTopicId(undefined);
    setSetId("");
  }, [subjectId]);
  useEffect(() => {
    setSetId("");
  }, [topicId]);

  const [duration, setDuration] = useState("30");
  const [scheduledAt, setScheduledAt] = useState("");
  const [autopilot, setAutopilot] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate() {
    if (!titleEn.trim() || !titleNe.trim() || !setId) {
      setError("Title (both languages) and a question set are required.");
      return;
    }
    if (autopilot && !scheduledAt) {
      setError("Autopilot needs a scheduled start time - it's what tells the room when to go live on its own.");
      return;
    }
    setError(null);
    try {
      await createRoom.mutateAsync({
        titleEn: titleEn.trim(),
        titleNe: titleNe.trim(),
        setId,
        questionDurationSeconds: Number(duration) || 30,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
        autopilot,
      });
      setTitleEn("");
      setTitleNe("");
      setCategoryId("");
      setScheduledAt("");
      setAutopilot(false);
      setOpen(false);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function handleDelete(e: React.MouseEvent, roomId: string, title: string) {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm(`Delete contest "${title}" permanently? This cannot be undone.`)) return;
    deleteRoom.mutate(roomId);
  }

  return (
    <AdminShell title="Live Contests">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Host synchronized live quiz contests.</p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="size-4" /> New contest
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create a live contest</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              {error && <p className="text-sm text-wrong-fg">{error}</p>}
              <Input placeholder="Title (English)" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} />
              <Input placeholder="शीर्षक (नेपाली)" className="lang-ne" value={titleNe} onChange={(e) => setTitleNe(e.target.value)} />

              <div className="space-y-2 rounded-lg border border-dashed border-border p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Find the set
                </p>
                <select className={SELECT_CLS} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                  <option value="">Category...</option>
                  {categories?.map((c) => <option key={c.id} value={c.id}>{c.name_en}</option>)}
                </select>
                <select
                  className={SELECT_CLS}
                  value={levelId}
                  onChange={(e) => setLevelId(e.target.value)}
                  disabled={!categoryId}
                >
                  <option value="">Level...</option>
                  {levels?.map((l) => <option key={l.id} value={l.id}>{l.name_en}</option>)}
                </select>
                <select
                  className={SELECT_CLS}
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  disabled={!levelId}
                >
                  <option value="">Subject...</option>
                  {subjects?.map((s) => <option key={s.id} value={s.id}>{s.name_en}</option>)}
                </select>
                <CascadingTopicSelect
                  subjectId={subjectId || undefined}
                  value={topicId}
                  onChange={setTopicId}
                  disabled={!subjectId}
                  firstPlaceholder="Topic (optional)..."
                  className={SELECT_CLS}
                  wrapClassName="space-y-2"
                />
                <select
                  className={SELECT_CLS}
                  value={setId}
                  onChange={(e) => setSetId(e.target.value)}
                  disabled={!subjectId}
                >
                  <option value="">Set...</option>
                  {sets?.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title_en}
                      {s.status === "draft" ? " (draft - hidden from Practice, publishes when the contest ends)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <p className="mb-1.5 text-xs text-muted-foreground">Seconds per question</p>
                <Input type="number" value={duration} onChange={(e) => setDuration(e.target.value)} />
              </div>

              <div>
                <p className="mb-1.5 text-xs text-muted-foreground">Scheduled start (optional - leave blank to start it yourself)</p>
                <Input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
              </div>

              <label className="flex items-start gap-2.5 rounded-lg border border-dashed border-border p-3 text-sm">
                <input
                  type="checkbox"
                  checked={autopilot}
                  onChange={(e) => setAutopilot(e.target.checked)}
                  className="mt-0.5 size-4 shrink-0"
                />
                <span>
                  <span className="font-medium">Autopilot - runs without a host</span>
                  <span className="block text-xs text-muted-foreground">
                    Goes live at the scheduled time on its own, shows each question for the duration above, auto-locks
                    &amp; reveals, then moves to the next one - all the way through the set, with nobody needing to be
                    on this page. Needs a scheduled start time above.
                  </span>
                </span>
              </label>

              <Button className="w-full" onClick={handleCreate} disabled={createRoom.isPending}>
                {createRoom.isPending && <Loader2 className="size-4 animate-spin" />} Create live contest
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading contests...
        </div>
      )}

      {!isLoading && rooms && rooms.length === 0 && (
        <Card className="p-6 text-center text-sm text-muted-foreground">No live contests yet. Create one.</Card>
      )}

      <div className="space-y-3">
        {rooms?.map((r) => (
          <Link key={r.id} href={`/admin/rooms/${r.id}`}>
            <Card className="flex items-center gap-4 p-4 hover:border-ink/40">
              <span className="flex size-11 items-center justify-center rounded-full bg-secondary/10 text-secondary-fg">
                <Radio className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{r.title_en}</p>
                <p className="truncate text-sm text-muted-foreground">{r.title_ne}</p>
              </div>
              {r.autopilot && (
                <Badge variant="outline" title="Runs on its own - no host needed">Autopilot</Badge>
              )}
              <Badge variant={statusVariant[r.status]} className="uppercase">{r.status}</Badge>
              {r.status === "scheduled" && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => openReschedule(e, r.id, r.title_en, r.scheduled_at)}
                  className="shrink-0"
                  title="Change scheduled start time"
                >
                  <Clock className="size-4" /> Reschedule
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={(e) => handleDelete(e, r.id, r.title_en)}
                disabled={deleteRoom.isPending}
                className="shrink-0 text-wrong-fg hover:bg-wrong/10"
              >
                <Trash2 className="size-4" />
              </Button>
            </Card>
          </Link>
        ))}
      </div>

      <Dialog open={!!rescheduling} onOpenChange={(v) => !v && setRescheduling(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reschedule &quot;{rescheduling?.title}&quot;</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {rescheduleError && <p className="text-sm text-wrong-fg">{rescheduleError}</p>}
            <div>
              <p className="mb-1.5 text-xs text-muted-foreground">Scheduled start (leave blank to unschedule)</p>
              <Input
                type="datetime-local"
                value={rescheduling?.value ?? ""}
                onChange={(e) => setRescheduling((r) => (r ? { ...r, value: e.target.value } : r))}
              />
            </div>
            <Button className="w-full" onClick={handleReschedule} disabled={updateScheduledAt.isPending}>
              {updateScheduledAt.isPending && <Loader2 className="size-4 animate-spin" />} Save new time
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
