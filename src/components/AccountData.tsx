import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Download, LoaderCircle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { deleteAccount, exportAccountData } from "@/lib/account.functions";
import { todayISO } from "@/lib/app-store";
import { useAuthState } from "@/lib/auth-state";
import { useLanguage } from "@/lib/language";
import { clearLocalAccountData, readLocalAccountData } from "@/lib/local-account-data";

export function AccountData() {
  const { userId } = useAuthState();
  return userId ? <Content userId={userId} /> : null;
}

function Content({ userId }: { userId: string }) {
  const { t } = useLanguage();
  const exportData = useServerFn(exportAccountData);
  const remove = useServerFn(deleteAccount);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const word = t("USUŃ");

  const download = async () => {
    setBusy(true);
    setMessage("");
    try {
      const account = await exportData();
      const data = { exportedAt: new Date().toISOString(), account, thisDevice: readLocalAccountData(localStorage, userId) };
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `chaps-${todayISO()}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setMessage("Plik z danymi jest gotowy.");
    } catch {
      setMessage("Nie udało się przygotować danych. Spróbuj ponownie.");
    } finally {
      setBusy(false);
    }
  };

  const deleteForever = async () => {
    setBusy(true);
    setError("");
    try {
      await remove();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nie udało się usunąć konta. Spróbuj ponownie.");
      setBusy(false);
      return;
    }
    // The account is gone, so only this device is left to clean up.
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    clearLocalAccountData(localStorage, userId);
    window.location.replace("/auth");
  };

  return (
    <section className="space-y-3 border-b border-border py-5" aria-labelledby="data-heading">
      <h2 id="data-heading" className="text-lg">
        {t("Twoje dane")}
      </h2>
      <p className="text-sm text-muted-foreground">
        {t("Plik zawiera profil, importy, przepisy i dziennik. Zdjęcia i pliki PDF nie są w nim zapisane.")}
      </p>
      <Button variant="outline" className="w-full" disabled={busy} onClick={download}>
        {busy ? (
          <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" />
        ) : (
          <Download className="h-4 w-4" />
        )}
        {t("Pobierz swoje dane")}
      </Button>
      {message && (
        <p role="status" className="text-sm text-muted-foreground">
          {t(message)}
        </p>
      )}
      <Dialog
        onOpenChange={() => {
          setTyped("");
          setError("");
        }}
      >
        <DialogTrigger asChild>
          <Button variant="ghost" className="w-full text-destructive" disabled={busy}>
            <Trash2 className="h-4 w-4" />
            {t("Usuń konto")}
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Usunąć konto na zawsze?")}</DialogTitle>
            <DialogDescription>
              {t(
                "Znikną wszystkie Twoje przepisy, importy, zdjęcia, plan i dziennik. Tego nie da się cofnąć.",
              )}
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (typed.trim() === word && !busy) void deleteForever();
            }}
          >
            <label className="block space-y-2 text-sm">
              <span>
                {t("Aby potwierdzić, wpisz:")} <strong>{word}</strong>
              </span>
              <Input
                autoComplete="off"
                value={typed}
                disabled={busy}
                onChange={(e) => setTyped(e.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {t(error)}
              </p>
            )}
            <Button
              type="submit"
              variant="destructive"
              className="w-full"
              disabled={busy || typed.trim() !== word}
            >
              {busy ? t("Usuwanie…") : t("Usuń konto na zawsze")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
