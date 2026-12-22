import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useAuthState } from "@/lib/auth-state";
import { useLanguage } from "@/lib/language";
import { DEFAULT_REMINDERS, dueReminders, type ReminderSettings } from "@/lib/reminders";
import { getDay, getProfileSettings, todayISO, useStore } from "@/lib/app-store";
import { summarizeDay } from "@/lib/daily-journal";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ReminderContext = createContext({
  settings: DEFAULT_REMINDERS,
  update: (_value: ReminderSettings) => {},
  permission: "unsupported",
  enable: async () => {},
  message: "",
});
export function ReminderProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuthState();
  const { t } = useLanguage();
  const [settings, setSettings] = useState(DEFAULT_REMINDERS);
  const [permission, setPermission] = useState("unsupported");
  const [message, setMessage] = useState("");
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    setLoaded(false);
    setSettings(DEFAULT_REMINDERS);
    setMessage("");
    setPermission("Notification" in window ? Notification.permission : "unsupported");
    if (userId)
      try {
        const value = JSON.parse(localStorage.getItem(`chaps-reminders:${userId}`) ?? "null");
        if (value) setSettings({ ...DEFAULT_REMINDERS, ...value });
      } catch {
        /* Keep disabled defaults. */
      }
    setLoaded(true);
  }, [userId]);
  const update = (value: ReminderSettings) => {
    setSettings(value);
    if (userId)
      try {
        localStorage.setItem(`chaps-reminders:${userId}`, JSON.stringify(value));
      } catch {}
  };
  const enable = async () => {
    if (!("Notification" in window)) {
      setMessage("Ta przeglądarka nie obsługuje tych powiadomień.");
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== "granted")
        setMessage("Powiadomienia są zablokowane. Zmień zgodę w ustawieniach przeglądarki.");
    } catch {
      setMessage("Nie udało się włączyć powiadomień w tej przeglądarce.");
    }
  };
  useEffect(() => {
    if (!loaded || !userId || permission !== "granted") return;
    const tick = () => {
      const now = new Date(),
        date = todayISO();
      const targets = getProfileSettings();
      const totals = summarizeDay({ state: getDay(date), targets });
      const due = dueReminders(
        settings,
        now,
        targets.mealsPerDay,
        totals.count,
        totals.hydration,
        targets.hydrationTarget,
      );
      for (const type of ["meal", "water"] as const)
        if (due[type]) {
          const key = `chaps-reminder-sent:${userId}:${date}:${now.getHours()}:${now.getMinutes()}:${type}`;
          if (localStorage.getItem(key)) continue;
          try {
            new Notification("CHAPS", {
              body: t(
                type === "meal"
                  ? "Pora na zaplanowany posiłek."
                  : "Pora na napój i chwilę przerwy.",
              ),
              tag: key,
            });
            localStorage.setItem(key, "yes");
          } catch {
            setMessage("Nie udało się wyświetlić powiadomienia w tej przeglądarce.");
          }
        }
    };
    tick();
    const timer = setInterval(tick, 15000);
    return () => clearInterval(timer);
  }, [loaded, userId, permission, settings, t]);
  return (
    <ReminderContext.Provider value={{ settings, update, permission, enable, message }}>
      {children}
    </ReminderContext.Provider>
  );
}
export function ReminderSettingsPanel() {
  const mealsPerDay = useStore((s) => s.mealsPerDay);
  const { userId } = useAuthState();
  const { t } = useLanguage();
  const { settings, update, permission, enable, message } = useContext(ReminderContext);
  return (
    <section className="space-y-4 border-b border-border py-5">
      <h2 className="text-sm font-semibold">{t("Przypomnienia")}</h2>
      <p className="text-xs text-muted-foreground">
        {t(
          "Na tym urządzeniu, gdy aplikacja jest otwarta. Zamknięta aplikacja nie wysyła przypomnień.",
        )}
      </p>
      {!userId ? (
        <p className="text-sm">{t("Zaloguj się, aby ustawić przypomnienia.")}</p>
      ) : (
        <>
          {permission !== "granted" && (
            <Button
              variant="outline"
              onClick={() => void enable()}
              disabled={permission === "unsupported"}
            >
              {t("Zezwól na powiadomienia")}
            </Button>
          )}
          {permission === "unsupported" && (
            <p className="text-xs text-muted-foreground">
              {t("Ta przeglądarka nie obsługuje tych powiadomień.")}
            </p>
          )}
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="meal-reminders">{t("Przypomnienia o posiłkach")}</label>
            <Switch
              id="meal-reminders"
              checked={settings.meals}
              disabled={permission !== "granted"}
              onCheckedChange={(meals) => update({ ...settings, meals })}
            />
          </div>
          {settings.meals && (
            <div className="grid grid-cols-2 gap-3">
              {settings.mealTimes.slice(0, mealsPerDay).map((time, index) => (
                <label key={index} className="text-xs">
                  {t("Posiłek")} {index + 1}
                  <Input
                    type="time"
                    value={time}
                    onChange={(e) => {
                      if (!e.target.value) return;
                      const mealTimes = [...settings.mealTimes];
                      mealTimes[index] = e.target.value;
                      update({ ...settings, mealTimes });
                    }}
                  />
                </label>
              ))}
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="water-reminders">{t("Przypomnienia o nawodnieniu")}</label>
            <Switch
              id="water-reminders"
              checked={settings.water}
              disabled={permission !== "granted"}
              onCheckedChange={(water) => update({ ...settings, water })}
            />
          </div>
          {settings.water && (
            <div className="space-y-3">
              <Select
                value={String(settings.waterMinutes)}
                onValueChange={(value) => update({ ...settings, waterMinutes: Number(value) })}
              >
                <SelectTrigger aria-label={t("Częstotliwość przypomnień")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[30, 60, 90, 120].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {t("Co")} {n} min
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs">
                  {t("Od")}
                  <Input
                    type="time"
                    value={settings.start}
                    onChange={(e) =>
                      e.target.value && update({ ...settings, start: e.target.value })
                    }
                  />
                </label>
                <label className="text-xs">
                  {t("Do")}
                  <Input
                    type="time"
                    value={settings.end}
                    onChange={(e) => e.target.value && update({ ...settings, end: e.target.value })}
                  />
                </label>
              </div>
            </div>
          )}
          {message && (
            <p role="status" className="text-xs text-muted-foreground">
              {t(message)}
            </p>
          )}
        </>
      )}
    </section>
  );
}
