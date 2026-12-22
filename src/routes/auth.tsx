import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { AccountForm } from "@/components/AccountForm";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [
    { title: "CHAPS — Logowanie i rejestracja" },
    { name: "description", content: "Zaloguj się lub utwórz konto CHAPS i zapisz swoje ustawienia." },
    { property: "og:title", content: "CHAPS — Logowanie i rejestracja" },
    { property: "og:description", content: "Twoje konto, przepisy i osobiste cele w CHAPS." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <AppShell title="Twoje konto"><AccountForm /></AppShell>,
});