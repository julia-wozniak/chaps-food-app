import { useLanguage } from "@/lib/language";
import { Button } from "@/components/ui/button";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { RecipeSections } from "@/components/RecipeSections";
import { FodmapShape } from "@/components/FodmapBadge";
import type { RiskLevel } from "@/lib/fodmap-risk";
import { AppShell } from "@/components/AppShell";
import { Input } from "@/components/ui/input";
import { FODMAP_CATEGORIES, RATED_PRODUCTS, type FodmapProduct } from "@/lib/fodmap-data";
import { FodmapLegend } from "@/components/FodmapLegend";
import { FodmapLimits } from "@/components/FodmapPortion";
import { Search } from "lucide-react";
export const Route = createFileRoute("/fodmap")({
  head: () => ({
    meta: [
      {
        title: "CHAPS – Lista FODMAP – produkty wg poziomu",
      },
      {
        name: "description",
        content: "Produkty z oceną FODMAP, porcją i źródłem.",
      },
      {
        property: "og:title",
        content: "CHAPS – Lista FODMAP – produkty wg poziomu",
      },
      {
        property: "og:description",
        content: "Produkty z oceną FODMAP, porcją i źródłem.",
      },
      {
        property: "og:type",
        content: "website",
      },
      {
        name: "twitter:card",
        content: "summary_large_image",
      },
    ],
  }),
  component: FodmapPage,
});
type Filter = "all" | "green" | "orange" | "red";
function FodmapPage() {
  const { t } = useLanguage();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [cat, setCat] = useState<string | "all">("all");
  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return RATED_PRODUCTS.filter((p) => {
      if (cat !== "all" && p.category !== cat) return false;
      if (query && !p.name.toLowerCase().includes(query)) return false;
      if (filter !== "all" && bestLevel(p) !== filter) return false;
      return true;
    });
  }, [q, filter, cat]);
  const grouped = useMemo(() => {
    const map = new Map<string, FodmapProduct[]>();
    for (const p of filtered) {
      const arr = map.get(p.category) ?? [];
      arr.push(p);
      map.set(p.category, arr);
    }
    return Array.from(map.entries());
  }, [filtered]);
  if (RATED_PRODUCTS.length === 0)
    return (
      <AppShell title={t("Produkty i FODMAP")}>
      <RecipeSections />
        <section className="space-y-3 rounded-lg border border-border bg-card p-4 text-sm leading-relaxed">
          <h2 className="text-lg font-semibold">
            {t("Nie mamy jeszcze sprawdzonych danych o produktach")}
          </h2>
          <p>
            {t(
              "Wcześniejsze oceny i porcje nie miały podanego źródła, dlatego je ukryliśmy. Wrócą, gdy każda będzie miała źródło i datę sprawdzenia.",
            )}
          </p>
          <p>
            {t(
              "Do tego czasu kieruj się zaleceniami dietetyka i oficjalną aplikacją Monash University FODMAP Diet. CHAPS nie jest z nią powiązany.",
            )}
          </p>
          <Button asChild variant="outline" className="w-full whitespace-normal text-center">
            <a href="https://www.monashfodmap.com/" target="_blank" rel="noreferrer">
              {t("Otwórz stronę Monash FODMAP")}
            </a>
          </Button>
        </section>
      </AppShell>
    );
  return (
    <AppShell title={t("Produkty i FODMAP")}>
      <RecipeSections />
      <div className="mb-4 space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label={t("Szukaj produktu FODMAP")}
            placeholder={t("Szukaj produktu...")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-card p-1 sm:grid-cols-4">
          <FilterChip
            active={filter === "all"}
            onClick={() => setFilter("all")}
            label={t("Wszystkie")}
          />
          <FilterChip
            active={filter === "green"}
            onClick={() => setFilter("green")}
            level="green"
            label={t("Niskie")}
          />
          <FilterChip
            active={filter === "orange"}
            onClick={() => setFilter("orange")}
            level="orange"
            label={t("Umiarkowane")}
          />
          <FilterChip
            active={filter === "red"}
            onClick={() => setFilter("red")}
            level="red"
            label={t("Wysokie")}
          />
        </div>

        <div className="flex gap-1 overflow-x-auto">
          <CatChip active={cat === "all"} onClick={() => setCat("all")} label={t("Wszystkie")} />
          {FODMAP_CATEGORIES.map((c) => (
            <CatChip key={c} active={cat === c} onClick={() => setCat(c)} label={c} />
          ))}
        </div>
      </div>

      <div className="mb-4">
        <FodmapLegend />
        <p className="mt-2 px-1 text-xs text-muted-foreground">
          {t("Każda ocena dotyczy podanej porcji. Źródło i data są przy produkcie.")}
        </p>
      </div>

      <div className="space-y-5">
        {grouped.length === 0 && (
          <p className="py-8 text-center text-sm text-muted-foreground">{t("Brak wynik\xF3w.")}</p>
        )}
        {grouped.map(([category, items]) => (
          <section key={category}>
            <h2 className="mb-2 text-lg">{t(category)}</h2>
            <div className="space-y-2">
              {items.map((p) => (
                <ProductRow key={p.name + p.category} p={p} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </AppShell>
  );
}
function FilterChip({
  active,
  onClick,
  label,
  level,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  level?: RiskLevel;
}) {
  const { t } = useLanguage();
  return (
    <Button
      variant="ghost"
      onClick={onClick}
      aria-pressed={active}
      className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"}`}
    >
      {level && <FodmapShape level={level} className={active ? "text-current" : ""} />}
      {t(label)}
    </Button>
  );
}
function CatChip({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  const { t } = useLanguage();
  return (
    <Button
      variant="ghost"
      onClick={onClick}
      aria-pressed={active}
      className={`whitespace-nowrap rounded-md border px-3 py-1 text-xs transition-colors ${active ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-accent"}`}
    >
      {t(label)}
    </Button>
  );
}
function ProductRow({ p }: { p: FodmapProduct }) {
  const { t } = useLanguage();
  const bar = borderClass(bestLevel(p));
  return (
    <div className={`rounded-xl border-l-4 ${bar} border border-border bg-card p-3`}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">{p.name}</h3>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        <FodmapLimits product={p} />
      </div>
      {p.source && (
        <a
          href={p.source.url}
          target="_blank"
          rel="noreferrer"
          className="mt-2 block text-xs underline"
        >
          {p.source.title}, {p.source.checkedOn}
        </a>
      )}
      {p.note && <div className="mt-2 text-xs text-muted-foreground">ℹ {p.note}</div>}
    </div>
  );
}
/** The lowest level this product can have in some portion. */
function bestLevel(p: FodmapProduct): "green" | "orange" | "red" {
  if (p.limits?.lowUpTo) return "green";
  return p.limits?.moderateUpTo ? "orange" : "red";
}
function borderClass(level: string) {
  if (level === "green") return "border-l-success";
  if (level === "orange") return "border-l-warning";
  return "border-l-danger";
}
