import Link from "next/link";
import { Check, CloudDownload, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useDownloadedSetIds, useDownloadSet } from "@/lib/offline/downloads";

export type ExamSet = {
  id: string;
  title_en: string;
  title_ne: string;
  set_number: string | null;
  duration_seconds: number;
  total_marks: number;
  mode: string;
  access: string;
  exam_year?: number | null;
  exam_body?: string | null;
  set_questions: { count: number }[];
};

export function SetCard({ set }: { set: ExamSet }) {
  const questionCount = set.set_questions?.[0]?.count ?? 0;
  const { downloadedIds, refresh } = useDownloadedSetIds();
  const downloadSet = useDownloadSet();
  const isDownloaded = downloadedIds.has(set.id);

  return (
    <Card className="tile-card flex flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-2">
        <span className="flex size-8 items-center justify-center rounded-md bg-muted font-data text-xs font-semibold">
          {set.set_number ?? "-"}
        </span>
        {set.exam_body && set.exam_year ? (
          <Badge variant="sindoor">
            {set.exam_body} {set.exam_year}
          </Badge>
        ) : (
          <Badge variant="outline" className="capitalize">
            {set.mode}
          </Badge>
        )}
      </div>
      <div>
        <h3 className="lang-ne font-headline text-base font-semibold">{set.title_ne}</h3>
        <p className="text-sm text-muted-foreground">{set.title_en}</p>
      </div>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span>{questionCount} questions</span>
        <span>·</span>
        <span>{Math.round(set.duration_seconds / 60)} min</span>
        <span>·</span>
        <span>{set.total_marks} marks</span>
      </div>
      {set.access === "premium" && <Badge variant="warning">Premium</Badge>}
      <div className="mt-auto flex items-center gap-2 pt-1">
        <Button asChild variant="outlined" className="flex-1">
          <Link href={`/app/play/${set.id}`}>Start</Link>
        </Button>
        <Button
          type="button"
          variant="outlined"
          size="icon"
          aria-label={isDownloaded ? "Downloaded for offline practice" : "Download for offline practice"}
          disabled={downloadSet.isPending}
          onClick={(e) => {
            e.preventDefault();
            if (isDownloaded) return;
            downloadSet.mutate(set.id, { onSuccess: refresh });
          }}
          className={isDownloaded ? "border-correct/40 text-correct-fg" : undefined}
        >
          {downloadSet.isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : isDownloaded ? (
            <Check className="size-4" />
          ) : (
            <CloudDownload className="size-4" />
          )}
        </Button>
      </div>
    </Card>
  );
}
