import { createFileRoute, useCanGoBack, useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { BellRing, List, Timer, X } from "lucide-react";
import { Chapsik } from "@/components/Brand";
import { RecipeGate } from "@/components/RecipeGate";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { actions, useDay, useHydrated, useStore } from "@/lib/app-store";
import type { CookbookEntry } from "@/lib/cookbook";
import { DEFAULT_SELECTION, type Ingredient } from "@/lib/diet-data";
import { useLanguage } from "@/lib/language";
import { formatCountdown, mentionsAmount, scaleAmount, stepText, stepTimers } from "@/lib/portions";
import { cookSearch } from "@/lib/recipe-search";
import { hideToast } from "@/lib/toast";
import { useCookTimers } from "@/lib/use-cook-timers";
import { useWakeLock } from "@/lib/use-wake-lock";

export const Route = createFileRoute("/gotuj/$id")({
  validateSearch: cookSearch,
  head: () => ({
    meta: [
      { title: "CHAPS – Gotowanie" },
      { name: "description", content: "Przepis krok po kroku, z minutnikiem." },
    ],
  }),
  component: CookPage,
});

const LIGHT = "bg-highlight text-foreground hover:bg-highlight/90";
const OUTLINE = "border-[1.5px] border-background/70 not-aria-pressed:hover:bg-background/15";

function CookPage() {
  const { id } = Route.useParams();
  const hydrated = useHydrated();
  return (
    <div className="min-h-dvh bg-foreground text-background [--ring:var(--highlight)]">
      <main className="mx-auto flex min-h-dvh max-w-2xl flex-col px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-[calc(0.75rem+env(safe-area-inset-top))]">
        {hydrated && <RecipeGate id={id}>{(entry) => <Cooking entry={entry} />}</RecipeGate>}
      </main>
    </div>
  );
}

/** Screen 0 lists the ingredients, then one screen per step, then the end. */
function Cooking({ entry: { recipe } }: { entry: CookbookEntry }) {
  const { t } = useLanguage();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const people = useStore((s) => s.people);
  const portions = search.porcje ?? people;
  const last = recipe.steps.length + 1;
  const at = Math.min(search.krok ?? 0, last);
  const { timers, start, stop, stopAll } = useCookTimers();
  const [ready, setReady] = useState<number[]>([]);
  const [leaving, setLeaving] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useWakeLock();
  useEffect(hideToast, []);

  const go = (krok: number) => {
    moved.current = true;
    void navigate({ search: (prev) => ({ ...prev, krok }), replace: true });
  };
  // Reads the new step aloud in a screen reader and keeps the keyboard in place.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [at]);

  const leave = () => {
    stopAll();
    if (canGoBack) router.history.back();
    else
      void router.navigate({
        to: "/przepis/$id",
        params: { id: recipe.id },
        search: { date: search.date, posilek: search.posilek, porcje: search.porcje },
        replace: true,
      });
  };
  const finish = () => {
    stopAll();
    void router.navigate({ to: "/", replace: true });
  };
  const step = at > 0 && at < last ? stepText(recipe.steps[at - 1], at - 1) : null;
  const counting = timers.some((timer) => timer.left > 0);

  return (
    <>
      <header className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("Zakończ gotowanie")}
          title={t("Zakończ gotowanie")}
          onClick={() => (counting ? setLeaving(true) : leave())}
          className="-ml-2.5 not-aria-pressed:hover:bg-background/15"
        >
          <X aria-hidden className="!size-6" />
        </Button>
        <p className="min-w-0 flex-1 truncate">{recipe.name}</p>
        {step && (
          <IngredientsDialog ingredients={recipe.ingredients} portions={portions}>
            <Button variant="ghost" size="sm" className="-mr-2 not-aria-pressed:hover:bg-background/15">
              <List aria-hidden /> {t("Składniki")}
            </Button>
          </IngredientsDialog>
        )}
      </header>

      <div className="mt-2 flex gap-1" aria-hidden="true">
        {recipe.steps.map((_, index) => (
          <span
            key={index}
            className={`h-1.5 flex-1 rounded-full ${index < at ? "bg-highlight" : "bg-background/25"}`}
          />
        ))}
      </div>

      {at === 0 ? (
        <div className="flex-1 pt-7">
          <h1 ref={heading} tabIndex={-1} className="text-3xl outline-none">
            {t("Przygotuj składniki")}
          </h1>
          <p className="mt-1 opacity-80">
            {t("Porcje")}: {portions}
          </p>
          <ul className="mt-4">
            {recipe.ingredients.map((i, index) => (
              <li key={index} className="border-b border-background/20">
                <label className="flex min-h-14 cursor-pointer items-center gap-3.5 py-2 text-lg">
                  <input
                    type="checkbox"
                    checked={ready.includes(index)}
                    onChange={() =>
                      setReady((list) =>
                        list.includes(index) ? list.filter((n) => n !== index) : [...list, index],
                      )
                    }
                    className="size-6 shrink-0 accent-highlight"
                  />
                  <span className={`flex-1 ${ready.includes(index) ? "line-through opacity-70" : ""}`}>
                    {i.name}
                  </span>
                  <span className="max-w-40 text-right text-base font-bold">
                    {scaleAmount(i.amount, portions)}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      ) : step ? (
        <div className="flex flex-1 flex-col pt-7">
          <h1 ref={heading} tabIndex={-1} className="font-sans text-base font-normal opacity-80 outline-none">
            {t("Krok")} {at} {t("z")} {recipe.steps.length}
          </h1>
          <p
            className={`my-auto whitespace-pre-line py-6 font-display font-semibold leading-snug ${step.length > 260 ? "text-xl" : "text-[1.75rem] sm:text-4xl sm:leading-snug"}`}
          >
            {step}
          </p>
          {portions > 1 && mentionsAmount(step) && (
            <p className="mb-4 text-sm opacity-80">
              {t("Ilości w opisie są na jedną porcję z przepisu.")}
            </p>
          )}
          <div className="flex flex-wrap gap-2.5">
            {stepTimers(step)
              .filter((timer) => !timers.some((running) => running.id === `${recipe.id}:${at}:${timer.seconds}`))
              .map((timer) => (
                <Button
                  key={timer.seconds}
                  variant="ghost"
                  onClick={() => start(`${recipe.id}:${at}:${timer.seconds}`, `${t("Krok")} ${at}`, timer.seconds)}
                  className={`min-h-14 flex-1 ${OUTLINE}`}
                >
                  <Timer aria-hidden className="!size-5" /> {t("Włącz minutnik")} {timer.label}
                </Button>
              ))}
          </div>
        </div>
      ) : (
        <CookingDone recipeId={recipe.id} headingRef={heading} onClose={leave} onEaten={finish} />
      )}

      {timers.length > 0 && (
        <ul className="mt-4 space-y-2">
          {timers.map((timer) => {
            const over = timer.left <= 0;
            return (
              <li
                key={timer.id}
                className={`flex items-center gap-3 rounded-lg py-1.5 pl-4 pr-1.5 ${over ? "bg-highlight text-foreground" : "bg-background/15"}`}
              >
                {over ? (
                  <BellRing aria-hidden className="size-5 shrink-0" />
                ) : (
                  <Timer aria-hidden className="size-5 shrink-0" />
                )}
                <span className="flex-1" role={over ? "alert" : undefined}>
                  {timer.label}{" "}
                  <b className="ml-1 text-xl tabular-nums">
                    {over ? t("Czas minął") : formatCountdown(timer.left)}
                  </b>
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => stop(timer.id)}
                  className="not-aria-pressed:hover:bg-background/15"
                >
                  {t(over ? "Wyłącz" : "Zatrzymaj")}
                </Button>
              </li>
            );
          })}
          {counting && (
            <li className="text-sm opacity-80">
              {t("Zostaw ten ekran otwarty, wtedy usłyszysz minutnik.")}
            </li>
          )}
        </ul>
      )}

      {at < last && (
        <div className="sticky bottom-0 -mx-5 mt-4 flex gap-2.5 bg-foreground px-5 py-3">
          {at > 0 && (
            <Button variant="ghost" onClick={() => go(at - 1)} className={`min-h-[62px] flex-1 text-lg ${OUTLINE}`}>
              {t("Wstecz")}
            </Button>
          )}
          <Button onClick={() => go(at + 1)} className={`min-h-[62px] flex-[2] text-lg ${LIGHT}`}>
            {t(at === 0 ? "Zaczynam" : at === last - 1 ? "Gotowe" : "Dalej")}
          </Button>
        </div>
      )}

      <Dialog open={leaving} onOpenChange={setLeaving}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Minutnik jeszcze odlicza")}</DialogTitle>
            <DialogDescription>{t("Jeśli teraz wyjdziesz, zostanie wyłączony.")}</DialogDescription>
          </DialogHeader>
          <Button onClick={() => setLeaving(false)}>{t("Gotuję dalej")}</Button>
          <Button variant="outline" onClick={leave}>
            {t("Wyłącz i zakończ")}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

function CookingDone({
  recipeId,
  headingRef,
  onClose,
  onEaten,
}: {
  recipeId: string;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onClose: () => void;
  onEaten: () => void;
}) {
  const { t } = useLanguage();
  const { date, posilek } = Route.useSearch();
  const day = useDay(date ?? "");
  const planned =
    date &&
    posilek &&
    (day.selection[posilek] ?? DEFAULT_SELECTION[posilek]) === recipeId &&
    !day.eaten[posilek];
  return (
    <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
      <h1 ref={headingRef} tabIndex={-1} className="text-5xl outline-none">
        {t("Smacznego!")}
      </h1>
      <div className="mt-6 size-60 overflow-hidden rounded-full bg-highlight-soft px-6 pt-8 text-foreground">
        <Chapsik />
      </div>
      <div className="mt-8 grid w-full gap-2.5">
        {planned && (
          <Button
            onClick={() => {
              actions.setEaten(date, posilek, true);
              onEaten();
            }}
            className={`min-h-[62px] text-lg ${LIGHT}`}
          >
            {t("Zjedzone, wróć do Dziś")}
          </Button>
        )}
        <Button
          variant={planned ? "ghost" : "default"}
          onClick={onClose}
          className={`min-h-[62px] text-lg ${planned ? OUTLINE : LIGHT}`}
        >
          {t("Zakończ")}
        </Button>
      </div>
    </div>
  );
}

function IngredientsDialog({
  ingredients,
  portions,
  children,
}: {
  ingredients: Ingredient[];
  portions: number;
  children: React.ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Składniki")}</DialogTitle>
          <DialogDescription>
            {t("Porcje")}: {portions}
          </DialogDescription>
        </DialogHeader>
        <ul>
          {ingredients.map((i, index) => (
            <li key={index} className="flex justify-between gap-4 border-b border-border py-3 last:border-0">
              <span>{i.name}</span>
              <b className="text-right">{scaleAmount(i.amount, portions)}</b>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
