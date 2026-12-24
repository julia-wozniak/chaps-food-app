import { useLanguage } from "@/lib/language";
import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, LoaderCircle, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuthState } from "@/lib/auth-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Test phase: accounts are invite-only. Also turn sign-ups off in Supabase, which is what enforces it. */
const SIGNUP_OPEN: boolean = false;

export function AccountForm() {
  const { t } = useLanguage();
  const { userId, ready } = useAuthState();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  if (!ready) return <LoaderCircle aria-label={t("Wczytywanie konta")} className="animate-spin" />;
  if (userId)
    return (
      <div className="space-y-4">
        <h2 className="font-editorial text-2xl">{t("Jeste\u015B zalogowana")}</h2>
        <Button asChild className="w-full">
          <Link to="/profil">{t("Przejd\u017A do profilu")}</Link>
        </Button>
        <Button
          variant="outline"
          className="w-full"
          onClick={async () => {
            await queryClient.cancelQueries();
            queryClient.clear();
            const { error } = await supabase.auth.signOut();
            if (error) setError(t("Nie udało się wylogować."));
            else
              await navigate({
                to: "/auth",
                replace: true,
              });
          }}
        >
          {t("Wyloguj si\u0119")}
        </Button>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    );
  const changeMode = (next: typeof mode) => {
    setMode(next);
    setError("");
    setMessage("");
    setPassword("");
  };
  return (
    <div className="space-y-6">
      {SIGNUP_OPEN && mode !== "forgot" && (
        <div className="grid grid-cols-2 gap-2" role="group" aria-label={t("Konto")}>
          <Button
            aria-pressed={mode === "login"}
            variant={mode === "login" ? "default" : "outline"}
            onClick={() => changeMode("login")}
          >
            {t("Logowanie")}
          </Button>
          <Button
            aria-pressed={mode === "signup"}
            variant={mode === "signup" ? "default" : "outline"}
            onClick={() => changeMode("signup")}
          >
            {t("Utw\xF3rz konto")}
          </Button>
        </div>
      )}
      <h2 className="font-editorial text-3xl">
        {mode === "signup"
          ? t("Miło Cię poznać")
          : mode === "forgot"
            ? t("Odzyskaj dostęp")
            : t("Dobrze Cię widzieć")}
      </h2>
      {!SIGNUP_OPEN && (
        <p className="text-sm text-muted-foreground">
          {t("CHAPS jest w fazie testów. Konta są na razie tylko na zaproszenie.")}
        </p>
      )}
      {mode !== "forgot" && (
        <div className="space-y-5">
          <Button
            type="button"
            variant="outline"
            className="google-sign-in w-full"
            disabled={busy}
            onClick={async () => {
              if (busy) return;
              setBusy(true);
              setError("");
              setMessage("");
              try {
                // Supabase redirects to Google; on return supabase-js reads the session from the URL.
                const { error } = await supabase.auth.signInWithOAuth({
                  provider: "google",
                  options: {
                    redirectTo: `${window.location.origin}/profil`,
                    queryParams: { prompt: "select_account" },
                  },
                });
                if (error) {
                  setError(
                    t("Nie udało się zalogować przez Google. Spróbuj ponownie lub użyj e-maila."),
                  );
                  return;
                }
              } catch {
                setError(t("Nie udało się połączyć z Google. Spróbuj ponownie lub użyj e-maila."));
              } finally {
                setBusy(false);
              }
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              width="18"
              height="18"
              aria-hidden="true"
              className="shrink-0"
            >
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>{" "}
            {t("Kontynuuj z Google")}
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            {t("lub przez e-mail")}
            <span className="h-px flex-1 bg-border" />
          </div>
        </div>
      )}
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          setBusy(true);
          setError("");
          setMessage("");
          try {
            if (mode === "signup") {
              const { data, error } = await supabase.auth.signUp({
                email: email.trim(),
                password,
                options: {
                  data: {
                    display_name: name.trim(),
                  },
                  emailRedirectTo: `${window.location.origin}/auth`,
                },
              });
              if (error)
                setError(
                  t(
                    "Nie udało się utworzyć konta. Sprawdź dane i wymagania hasła lub spróbuj później.",
                  ),
                );
              else if (data.session)
                await navigate({
                  to: "/profil",
                });
              else
                setMessage(
                  t(
                    "Sprawdź pocztę i potwierdź adres e-mail. Jeśli konto już istnieje, przejdź do logowania.",
                  ),
                );
            } else if (mode === "forgot") {
              const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
                redirectTo: `${window.location.origin}/reset-password`,
              });
              if (error) setError(t("Nie udało się wysłać wiadomości. Spróbuj później."));
              else
                setMessage(
                  t(
                    "Jeśli konto istnieje, otrzymasz e-mail z linkiem do zmiany hasła. Sprawdź także spam.",
                  ),
                );
            } else {
              const { error } = await supabase.auth.signInWithPassword({
                email: email.trim(),
                password,
              });
              if (error)
                setError(
                  t("Nie udało się zalogować. Sprawdź e-mail, hasło i potwierdzenie konta."),
                );
              else
                await navigate({
                  to: "/profil",
                });
            }
          } catch {
            setError(t("Brak połączenia. Spróbuj ponownie."));
          } finally {
            setBusy(false);
          }
        }}
      >
        {mode === "signup" && (
          <label className="block space-y-2 text-sm font-medium">
            {t("Imi\u0119")}
            <Input
              required
              maxLength={80}
              autoComplete="given-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={busy}
            />
          </label>
        )}
        <label className="block space-y-2 text-sm font-medium">
          {t("Adres e-mail")}
          <Input
            required
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={busy}
          />
        </label>
        {mode !== "forgot" && (
          <label className="block space-y-2 text-sm font-medium">
            {t("Has\u0142o")}
            <div className="relative">
              <Input
                required
                minLength={mode === "signup" ? 8 : undefined}
                type={show ? "text" : "password"}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={busy}
                className="pr-12"
              />
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-pressed={show}
                aria-label={show ? t("Ukryj hasło") : t("Pokaż hasło")}
                title={show ? t("Ukryj hasło") : t("Pokaż hasło")}
                className="absolute right-0 top-0"
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
            {mode === "signup" && (
              <span className="block text-xs text-muted-foreground">
                {t("Minimum 8 znak\xF3w.")}
              </span>
            )}
          </label>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="text-sm text-primary">
            {t(message)}
          </p>
        )}
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
          {mode === "signup"
            ? t("Utwórz konto")
            : mode === "forgot"
              ? t("Wyślij link do zmiany hasła")
              : t("Zaloguj się")}
        </Button>
      </form>
      <Button
        variant="link"
        className="px-0"
        onClick={() => changeMode(mode === "forgot" ? "login" : "forgot")}
      >
        {mode === "forgot" ? t("Wróć do logowania") : t("Nie pamiętam hasła")}
      </Button>
    </div>
  );
}
