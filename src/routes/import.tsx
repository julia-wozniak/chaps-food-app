import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { RecipeImporter } from "@/components/RecipeImporter";

export const Route = createFileRoute("/import")({
  head: () => ({ meta: [
    { title: "CHAPS — Import jadłospisu PDF" },
    { name: "description", content: "Importuj jadłospis PDF, sprawdź odczytane składniki i instrukcje, a następnie zapisz własne przepisy." },
    { property: "og:title", content: "CHAPS — Import jadłospisu PDF" },
    { property: "og:description", content: "Twój jadłospis PDF i przepisy odczytane przez AI, z podglądem przed zapisem." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <AppShell title="Import PDF"><RecipeImporter /></AppShell>,
});