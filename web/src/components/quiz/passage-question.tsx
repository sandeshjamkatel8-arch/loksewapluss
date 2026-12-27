import type { ParsedPassageQuestion } from "@/lib/parse-passage-question";
import { cn } from "@/lib/utils";
import { MathText } from "@/components/quiz/math-text";

/** Renders a parsed passage + question as reading material (regular
 *  weight, comfortable line height) followed by the actual question,
 *  kept bold and short, instead of one undifferentiated bold block. */
export function PassageQuestionBlock({ parsed, langNe }: { parsed: ParsedPassageQuestion; langNe?: boolean }) {
  return (
    <div className="space-y-3">
      {parsed.intro && (
        <p className={cn("text-sm text-muted-foreground", langNe && "lang-ne")}><MathText text={parsed.intro} /></p>
      )}
      <p className={cn("reading-content whitespace-pre-line rounded-lg bg-muted/50 p-3.5 text-sm font-normal leading-relaxed sm:p-4", langNe && "lang-ne")}>
        <MathText text={parsed.passage} />
      </p>
      <p className={cn("whitespace-pre-line text-lg font-semibold", langNe && "lang-ne")}><MathText text={parsed.question} /></p>
    </div>
  );
}
