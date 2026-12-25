import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  applyStoredDays,
  getStoredDays,
  getStoreOwner,
  getProfileSettings,
  subscribeStoreChanges,
  todayISO,
} from "@/lib/app-store";
import { journalSchema, type Journal } from "@/lib/daily-journal";
import { useLanguage } from "@/lib/language";
import { Button } from "@/components/ui/button";

const JournalContext = createContext({ status: "", ready: false });
export const useJournalStatus = () => useContext(JournalContext);
export function DailyJournalSync({ userId, children }: { userId: string; children: ReactNode }) {
  const { t } = useLanguage();
  const client = useQueryClient();
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true,
      timer: ReturnType<typeof setTimeout> | undefined;
    let unsubscribe = () => {};
    const known = new Map<string, Journal>();
    const saved = new Map<string, string>();
    // On its way to the account. A change undone meanwhile must be compared with this, not with `saved`.
    const sent = new Map<string, string>();
    const latest = (day: string) => sent.get(day) ?? saved.get(day);
    const pendingKey = `chaps-journal-pending:${userId}`;
    const pending = new Map<string, Journal>();
    try {
      const cache = JSON.parse(localStorage.getItem(pendingKey) ?? "{}");
      for (const [day, value] of Object.entries(cache)) {
        const parsed = journalSchema.safeParse(value);
        if (parsed.success) pending.set(day, parsed.data);
      }
    } catch {}
    const persistPending = () => {
      try {
        localStorage.setItem(pendingKey, JSON.stringify(Object.fromEntries(pending)));
      } catch {}
    };
    let queue = Promise.resolve();
    const validOwner = () => active && getStoreOwner() === userId;
    const flush = () => {
      if (!validOwner()) return;
      const days = getStoredDays();
      const rows = Object.entries(days).flatMap(([day, state]) => {
        const journal = {
          state,
          targets:
            day >= todayISO()
              ? { ...getProfileSettings() }
              : (known.get(day)?.targets ?? { ...getProfileSettings() }),
        };
        const signature = JSON.stringify(journal);
        if (signature === latest(day)) return [];
        sent.set(day, signature);
        known.set(day, journal);
        pending.set(day, journal);
        return [{ day, journal, signature }];
      });
      if (!rows.length) return;
      persistPending();
      setStatus("Zapisywanie dziennika…");
      queue = queue
        .then(async () => {
          if (!validOwner()) return;
          for (const row of rows) journalSchema.parse(row.journal);
          const { error } = await supabase.from("daily_journals").upsert(
            rows.map(({ day, journal }) => ({
              owner_id: userId,
              day,
              state: JSON.parse(JSON.stringify(journal.state)),
              targets: JSON.parse(JSON.stringify(journal.targets)),
              updated_at: new Date().toISOString(),
            })),
            { onConflict: "owner_id,day" },
          );
          if (!validOwner()) return;
          if (error) throw error;
          rows.forEach((row) => {
            saved.set(row.day, row.signature);
            if (sent.get(row.day) === row.signature) sent.delete(row.day);
            if (JSON.stringify(pending.get(row.day)) === row.signature) pending.delete(row.day);
          });
          persistPending();
          setStatus("Dziennik zapisany na koncie.");
          await client.invalidateQueries({ queryKey: ["daily-history", userId] });
        })
        .catch(() => {
          rows.forEach((row) => {
            if (sent.get(row.day) === row.signature) sent.delete(row.day);
          });
          if (validOwner()) setStatus("Nie zapisano dziennika. Sprawdź połączenie i ponów zapis.");
        });
    };
    const schedule = () => {
      if (!validOwner()) return;
      let changed = false;
      for (const [day, state] of Object.entries(getStoredDays())) {
        const journal = {
          state,
          targets:
            day >= todayISO()
              ? { ...getProfileSettings() }
              : (known.get(day)?.targets ?? { ...getProfileSettings() }),
        };
        if (JSON.stringify(journal) !== latest(day)) {
          pending.set(day, journal);
          changed = true;
        } else if (pending.has(day)) {
          // Changed and undone before saving: without this the undone version would return on reload.
          if (sent.has(day)) pending.set(day, journal);
          else pending.delete(day);
          persistPending();
        }
      }
      if (!changed) return;
      persistPending();
      setStatus("Zapisywanie dziennika…");
      clearTimeout(timer);
      timer = setTimeout(flush, 500);
    };
    const init = async () => {
      setReady(false);
      try {
        const { data, error } = await supabase
          .from("daily_journals")
          .select("day,state,targets")
          .eq("owner_id", userId)
          .order("day");
        if (error) throw error;
        if (!validOwner()) return;
        const merged = { ...getStoredDays() };
        for (const row of data) {
          const journal = journalSchema.parse({ state: row.state, targets: row.targets });
          known.set(row.day, journal);
          saved.set(row.day, JSON.stringify(journal));
          merged[row.day] = journal.state;
        }
        for (const [day, journal] of pending) {
          merged[day] = journal.state;
          known.set(day, journal);
        }
        applyStoredDays(merged);
        unsubscribe = subscribeStoreChanges(schedule);
        setReady(true);
        setStatus("Dziennik zapisany na koncie.");
        flush();
      } catch {
        if (validOwner()) setStatus("Nie udało się wczytać dziennika.");
      }
    };
    void init();
    window.addEventListener("online", flush);
    return () => {
      active = false;
      clearTimeout(timer);
      unsubscribe();
      window.removeEventListener("online", flush);
    };
  }, [userId, attempt, client]);
  return (
    <JournalContext.Provider value={{ status, ready }}>
      {!ready ? (
        <div className="mx-auto max-w-xl p-5">
          <p role="status">{t(status || "Wczytywanie dziennika…")}</p>
          <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>
            {t("Spróbuj ponownie")}
          </Button>
        </div>
      ) : (
        <>
          {children}
          {status.startsWith("Nie ") && (
            <div
              role="alert"
              className="fixed bottom-20 left-4 right-4 z-50 border border-border bg-background p-3 text-sm"
            >
              <p>{t(status)}</p>
              <Button onClick={() => setAttempt((n) => n + 1)}>{t("Spróbuj ponownie")}</Button>
            </div>
          )}
        </>
      )}
    </JournalContext.Provider>
  );
}
