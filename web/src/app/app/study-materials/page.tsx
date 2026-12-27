"use client";

import { useState } from "react";
import Link from "next/link";
import { Lock, Loader2, Search } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/language-context";
import { useStudyMaterialCategoriesPublished, useStudyMaterials } from "@/lib/queries/study-materials";

export default function StudyMaterialsPage() {
  const { language } = useT();
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const { data: categories } = useStudyMaterialCategoriesPublished();
  const { data: materials, isLoading } = useStudyMaterials(category, search);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-headline text-2xl font-semibold sm:text-3xl">Study Materials</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Readable reference material, free to read, sign up for Premium to download.
        </p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Search study materials..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant={category === "" ? "primary" : "outlined"} size="sm" onClick={() => setCategory("")}>
          All
        </Button>
        {categories?.map((c) => (
          <Button key={c} variant={category === c ? "primary" : "outlined"} size="sm" onClick={() => setCategory(c)}>
            {c}
          </Button>
        ))}
      </div>

      {isLoading && (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading...
        </div>
      )}

      {!isLoading && materials && materials.length === 0 && (
        <Card className="p-6 text-center text-sm text-muted-foreground">
          No study materials {category ? `in "${category}"` : ""} found.
        </Card>
      )}

      <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {materials?.map((m) => (
          <Link key={m.id} href={`/app/study-materials/${m.id}`}>
            <Card className="tile-card flex h-full flex-col gap-3 p-5 transition-all hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-start justify-between gap-2">
                <Badge variant="outline">{m.category}</Badge>
                {m.access === "premium" && (
                  <span className="flex items-center gap-1 text-xs font-semibold text-flag-fg">
                    <Lock className="size-3" /> Premium
                  </span>
                )}
              </div>
              <h3 className={`font-headline text-base font-semibold ${language === "ne" ? "lang-ne" : ""}`}>
                {language === "ne" ? m.title_ne : m.title_en}
              </h3>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
