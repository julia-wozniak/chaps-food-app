import { useLanguage } from "@/lib/language";
import { Suspense, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { profileQuery } from "@/lib/profile-data";
import { useAuthState } from "@/lib/auth-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoaderCircle, LogOut, SquarePen } from "lucide-react";

export function AccountDetails() {
  const { t } = useLanguage();
  const { userId, ready } = useAuthState();
  if (!ready)
    return <LoaderCircle aria-label={t("Wczytywanie konta")} className="h-5 w-5 animate-spin" />;
  if (!userId)
    return (
      <section className="space-y-3 border-b border-border pb-6">
        <h2 className="font-editorial text-2xl">{t("Twoje konto")}</h2>
        <Button asChild className="w-full">
          <Link to="/auth">{t("Zaloguj się lub utwórz konto")}</Link>
        </Button>
      </section>
    );
  return (
    <Suspense fallback={<LoaderCircle className="h-5 w-5 animate-spin" />}>
      <Details key={userId} userId={userId} />
    </Suspense>
  );
}

function Details({ userId }: { userId: string }) {
  const { t } = useLanguage();
  const { data } = useSuspenseQuery(profileQuery(userId));
  const savedName = data.display_name ?? "";
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(savedName);
  const [savingName, setSavingName] = useState(false);
  const cancelled = useRef(false);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const startEditing = () => {
    cancelled.current = false;
    setDraft(savedName);
    setEditing(true);
  };

  const saveName = async () => {
    if (cancelled.current) {
      cancelled.current = false;
      return;
    }
    const next = draft.trim();
    setEditing(false);
    if (!next || next === savedName) {
      setDraft(savedName);
      return;
    }
    setSavingName(true);
    setMessage("");
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ display_name: next })
        .eq("id", userId);
      setMessage(error ? t("Nie udało się zapisać imienia.") : t("Imię zapisane."));
    } catch {
      setMessage(t("Nie udało się zapisać imienia."));
    } finally {
      setSavingName(false);
      void queryClient.invalidateQueries({ queryKey: ["profile", userId] });
    }
  };

  return (
    <section className="space-y-4 border-b border-border pb-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-editorial text-2xl">{t("Moje konto")}</h2>
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await queryClient.cancelQueries();
              queryClient.clear();
              const { error } = await supabase.auth.signOut();
              if (error) setMessage(t("Nie udało się wylogować."));
              else await navigate({ to: "/auth", replace: true });
            } catch {
              setMessage(t("Nie udało się wylogować."));
            } finally {
              setBusy(false);
            }
          }}
        >
          <LogOut className="h-4 w-4" />
          {t("Wyloguj")}
        </Button>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t("Imię")}
          </p>
          {editing ? (
            <>
              <Input
                autoFocus
                aria-label={t("Imię")}
                maxLength={80}
                className="mt-1"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={saveName}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void saveName();
                  }
                  if (e.key === "Escape") {
                    e.preventDefault();
                    cancelled.current = true;
                    setDraft(savedName);
                    setEditing(false);
                  }
                }}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                {t("Enter zapisuje, Esc anuluje.")}
              </p>
            </>
          ) : (
            <p className="truncate text-lg font-semibold">{savedName || t("Brak imienia")}</p>
          )}
        </div>
        {!editing && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("Zmień imię")}
            title={t("Zmień imię")}
            disabled={savingName}
            onClick={startEditing}
          >
            <SquarePen className="h-4 w-4" />
          </Button>
        )}
      </div>

      <details>
        <summary className="cursor-pointer text-sm font-medium">
          {t("Zmień hasło")}
        </summary>
        <form
          className="mt-4 space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setMessage("");
            try {
              const { error } = await supabase.auth.updateUser({
                password,
                current_password: current,
              });
              setMessage(
                error
                  ? t("Nie udało się zmienić hasła. Sprawdź obecne hasło i wymagania nowego.")
                  : t("Hasło zmienione."),
              );
              if (!error) {
                setCurrent("");
                setPassword("");
              }
            } catch {
              setMessage(t("Nie udało się zmienić hasła."));
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="block space-y-2 text-sm">
            {t("Obecne hasło")}
            <Input
              required
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </label>
          <label className="block space-y-2 text-sm">
            {t("Nowe hasło")}
            <Input
              required
              minLength={8}
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <Button disabled={busy}>{t("Zmień hasło")}</Button>
        </form>
      </details>
      {message && (
        <p role="status" className="text-sm text-muted-foreground">
          {t(message)}
        </p>
      )}
    </section>
  );
}
