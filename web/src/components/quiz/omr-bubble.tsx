import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";
import { MathText } from "@/components/quiz/math-text";

export type OMRState = "default" | "selected" | "correct" | "wrong" | "disabled";

const letterClasses: Record<OMRState, string> = {
  default: "border-border text-foreground bg-transparent",
  // Translucent paper ring/fill, not solid border-ink/bg-ink - the row
  // itself is now solid ink when selected, so a same-color badge would
  // have no visible edge against it.
  selected: "border-paper/40 bg-paper/10 text-paper",
  correct: "border-correct bg-correct text-white",
  wrong: "border-wrong bg-wrong text-white",
  disabled: "border-border text-muted-foreground bg-transparent",
};

const rowClasses: Record<OMRState, string> = {
  // bg-muted (a light bluish-gray in the light theme) instead of plain
  // transparent-on-white — unselected options read as flat white cards
  // otherwise, indistinguishable from the surrounding Card.
  default: "border-border bg-muted/40 hover:border-ink/40 hover:bg-muted/70",
  // Was bg-ink/5 - barely a tint, read as a faint shadow rather than a
  // clear "this one's picked" state. Solid ink fill instead, inverted
  // text like the letter badge already does.
  selected: "border-ink bg-ink text-paper",
  correct: "border-correct/50 bg-correct/10",
  wrong: "border-wrong/50 bg-wrong/10",
  disabled: "border-border opacity-60",
};

export function OMRBubble({
  letter,
  label,
  sublabel,
  state = "default",
  onClick,
  className,
}: {
  letter: string;
  label: string;
  sublabel?: string;
  state?: OMRState;
  onClick?: () => void;
  className?: string;
}) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={
        onClick
          ? () => {
              haptic("tap");
              onClick();
            }
          : undefined
      }
      className={cn(
        "flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-all active:scale-[0.98] sm:p-4",
        rowClasses[state],
        state === "correct" && "animate-answer-pop",
        state === "wrong" && "animate-answer-shake",
        className,
      )}
    >
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full border-2 font-data text-sm font-semibold",
          letterClasses[state],
        )}
      >
        {state === "correct" ? <Check className="size-4" /> : state === "wrong" ? <X className="size-4" /> : letter}
      </span>
      <span className="flex-1">
        <span className="block text-[15px] font-medium"><MathText text={label} /></span>
        {sublabel && <span className="block text-sm text-muted-foreground">{sublabel}</span>}
      </span>
    </Comp>
  );
}
