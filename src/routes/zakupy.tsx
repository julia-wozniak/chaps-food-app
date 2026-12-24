import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { AppShell } from "@/components/AppShell";
import { DateStrip } from "@/components/DateStrip";
import { ShoppingList } from "@/components/ShoppingList";
import { todayISO, useHydrated } from "@/lib/app-store";
import { useLanguage } from "@/lib/language";

export const Route = createFileRoute("/zakupy")({
  validateSearch: z.object({
    date: z.string().date().optional().catch(undefined),
  }),
  head: () => ({
    meta: [
      { title: "CHAPS – Zakupy" },
      { name: "description", content: "Lista zakupów z posiłków wybranego dnia." },
    ],
  }),
  component: ShoppingPage,
});

function ShoppingPage() {
  const { t } = useLanguage();
  const hydrated = useHydrated();
  const search = Route.useSearch();
  const [date, setDate] = useState(search.date ?? todayISO());
  return (
    <AppShell title={t("Zakupy")}>
      <DateStrip date={date} setDate={setDate} />
      {hydrated && <ShoppingList key={date} date={date} />}
    </AppShell>
  );
}
