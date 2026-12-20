"use client";

import { useMemo } from "react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { splitInlineImages } from "@/lib/parse-inline-images";
import { Textarea } from "@/components/ui/textarea";
import { MathText } from "@/components/quiz/math-text";

/** Textarea for editable question/explanation text that may contain inline
 *  image markers. Images can't render inside a native <textarea>, so a
 *  rendered preview (same order as the raw text - top, middle, or bottom,
 *  wherever the marker sits) is shown directly beneath it inside the same
 *  bordered box, instead of a thumbnail strip floating outside it. */
export function TextareaWithInlinePreview({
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
