import { Link } from "@tanstack/react-router";
import { FileUp } from "lucide-react";
import { Chapsik } from "@/components/Brand";
import { ChoiceRow } from "@/components/ChoiceRow";
import { Button } from "@/components/ui/button";
import { actions, useStore } from "@/lib/app-store";
import { useAuthState } from "@/lib/auth-state";
import { useLanguage } from "@/lib/language";

/** Shown once on Dziś, to someone without any saved day, favourite or recipe. */
export function FirstSteps() {
  const { t } = useLanguage();
  const { userId } = useAuthState();
  const people = useStore((s) => s.people);
  const meals = useStore((s) => s.mealsPerDay);
  return (
    <div className="mx-auto max-w-md">
      <div className="rounded-2xl bg-highlight-soft px-6 pt-6 text-center">
        <h1 className="text-3xl">{t("Trzy krótkie pytania")}</h1>
        <p className="mt-1">{t("Wszystko zmienisz potem w profilu.")}</p>
        <Chapsik className="mx-auto mt-3 w-36" />
      </div>
      <div className="mt-7 space-y-7">
        <section>
          <h2 className="mb-3 text-xl">{t("Dla ilu osób gotujesz?")}</h2>
          <ChoiceRow
            label={t("Dla ilu osób gotujesz?")}
            options={[1, 2, 3, 4]}
            value={people}
            onChange={actions.setPeople}
          />
        </section>
        <section>
          <h2 className="mb-3 text-xl">{t("Ile posiłków dziennie?")}</h2>
          <ChoiceRow
            label={t("Ile posiłków dziennie?")}
            options={[3, 4, 5]}
            value={meals}
            onChange={actions.setMealsPerDay}
          />
        </section>
        <section>
          <h2 className="mb-3 text-xl">{t("Od czego zaczynamy?")}</h2>
          <div className="grid gap-2.5">
            <Button asChild onClick={actions.finishIntro}>
              <Link to="/import">
                <FileUp aria-hidden /> {t("Mam PDF od dietetyka")}
              </Link>
            </Button>
            <Button asChild variant="outline" onClick={actions.finishIntro}>
              <Link to="/posilki">{t("Najpierw obejrzę przepisy")}</Link>
            </Button>
            <Button variant="ghost" onClick={actions.finishIntro}>
              {t("Przejdź od razu do Dziś")}
            </Button>
          </div>
        </section>
        <p className="text-sm text-muted-foreground">
          {t(
            userId
              ? "Dane z konta pobierzesz lub usuniesz w profilu, kiedy zechcesz."
              : "Bez konta Twoje zapiski zostają tylko na tym urządzeniu.",
          )}{" "}
          {t("CHAPS porządkuje dietę, ale nie zastępuje dietetyka ani lekarza.")}
        </p>
      </div>
    </div>
  );
}
