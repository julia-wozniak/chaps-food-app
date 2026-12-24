import { useLanguage } from "@/lib/language";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "CHAPS — Ustaw nowe hasło" },
      { name: "description", content: "Bezpieczna zmiana hasła do konta CHAPS." },
      { property: "og:title", content: "CHAPS — Ustaw nowe hasło" },
      { property: "og:description", content: "Odzyskaj dostęp do swojego konta CHAPS." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPassword,
});
function ResetPassword() {
  const { t } = useLanguage();
  const [valid, setValid] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    // The root subscriber records PASSWORD_RECOVERY before the auth client clears the hash.
    // Invited testers set their first password here too.
    const recovery =
      ["recovery", "invite"].includes(params.get("type") ?? "") ||
      sessionStorage.getItem("chaps-recovery") === "yes";
    void supabase.auth.getUser().then(({ data }) => setValid(recovery && Boolean(data.user)));
  }, []);
  return (
    <AppShell title={t("Nowe hasło")}>
      {done ? (
        <div className="space-y-4">
          <p role="status">{t("Has\u0142o zosta\u0142o zmienione.")}</p>
          <Button asChild>
            <Link to="/profil">{t("Przejd\u017A do profilu")}</Link>
          </Button>
        </div>
      ) : !valid ? (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t("Otw\xF3rz aktualny link z wiadomo\u015Bci e-mail, aby zmieni\u0107 has\u0142o.")}
          </p>
          <Button asChild variant="outline">
            <Link to="/auth">{t("Przejd\u017A do logowania")}</Link>
          </Button>
        </div>
      ) : (
        <form
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            if (password !== confirm) {
              setError(t("Hasła muszą być takie same."));
              return;
            }
            setBusy(true);
            setError("");
            try {
              const { error } = await supabase.auth.updateUser({ password });
              if (error)
                setError(
                  t(
                    "Nie udało się zmienić hasła. Spróbuj silniejszego hasła lub poproś o nowy link.",
                  ),
                );
              else {
                sessionStorage.removeItem("chaps-recovery");
                setDone(true);
              }
            } catch {
              setError(t("Nie udało się połączyć. Spróbuj ponownie."));
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="block space-y-2 text-sm">
            {t("Nowe has\u0142o")}
            <Input
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <label className="block space-y-2 text-sm">
            {t("Powt\xF3rz has\u0142o")}
            <Input
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button disabled={busy} className="w-full">
            {busy ? "Zapisywanie…" : t("Zapisz nowe hasło")}
          </Button>
        </form>
      )}
    </AppShell>
  );
}
