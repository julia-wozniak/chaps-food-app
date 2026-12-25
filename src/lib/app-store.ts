import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { DAILY_TARGET, DEFAULT_SELECTION, MEAL_ORDER, type MealCategory } from "./diet-data";
import type { Variety, WeekPlan } from "./week-plan";
import type { ProfileSettings } from "./profile-settings";
import { addDrink, removeDrink, type DrinkEntry, type DrinkType } from "./daily-journal";

export type DayState = {
  selection: Record<MealCategory, string>;
  eaten: Record<MealCategory, boolean>;
  hydration: number; // ml
  steps: number;
  notes: string;
  stress: number; // 0 = nieustawione, 1-5
  breathwork: boolean;
  drinks?: DrinkEntry[];
};

type Store = {
  days: Record<string, DayState>;
  favorites: string[];
  weightHistory: { date: string; kg: number }[];
  targetWeight: number;
  hydrationTarget: number;
  mealsPerDay: number;
  kcalTarget: number;
  /** How many people the user cooks for. Kept on this device. */
  people: number;
  introDone: boolean;
  /** Meals the week planner must leave alone, as "2026-12-28|obiad". Kept on this device, like the rest below. */
  locked: string[];
  variety: Variety;
  /** The user's own package sizes in grams, by product key. */
  packSizes: Record<string, number>;
  /** Products at home, by product key: the last day they cover, or "always". */
  atHome: Record<string, string>;
};

export const mealKey = (date: string, meal: MealCategory) => `${date}|${meal}`;

export const MAX_PEOPLE = 8;

const STORAGE_KEY = "fodmap-app-v1";
let storageKey = STORAGE_KEY;
let storeOwner: string | null = null;

const EMPTY_DAY: DayState = {
  selection: { ...DEFAULT_SELECTION },
  eaten: {
    sniadanie: false,
    "ii-sniadanie": false,
    obiad: false,
    podwieczorek: false,
    kolacja: false,
  },
  hydration: 0,
  steps: 0,
  notes: "",
  stress: 0,
  breathwork: false,
};

function defaultDay(): DayState {
  return { ...EMPTY_DAY, selection: { ...DEFAULT_SELECTION }, eaten: { ...EMPTY_DAY.eaten } };
}

const INITIAL_STORE: Store = {
  days: {},
  favorites: [],
  weightHistory: [],
  targetWeight: 65,
  hydrationTarget: 2000,
  mealsPerDay: 4,
  kcalTarget: DAILY_TARGET.kcal,
  people: 1,
  introDone: false,
  locked: [],
  variety: "even",
  packSizes: {},
  atHome: {},
};

let store: Store = INITIAL_STORE;
let hydrated = false;
const listeners = new Set<() => void>();

function load() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      store = { ...INITIAL_STORE, ...JSON.parse(raw) };
      notify();
    }
  } catch {}
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(store));
  } catch {}
}

function notify() {
  persist();
  listeners.forEach((l) => l());
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== storageKey || !e.newValue) return;
    try {
      store = { ...INITIAL_STORE, ...JSON.parse(e.newValue) };
      listeners.forEach((l) => l());
    } catch {}
  });
}

function subscribe(cb: () => void) {
  load();
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useHydrated() {
  const [h, setH] = useState(false);
  useEffect(() => {
    load();
    setH(true);
  }, []);
  return h;
}

export function useStore<T>(selector: (s: Store) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(store),
    () => selector(INITIAL_STORE),
  );
}

export function setStoreOwner(userId: string | null) {
  storeOwner = userId;
  storageKey = userId ? `${STORAGE_KEY}:${userId}` : STORAGE_KEY;
  store = INITIAL_STORE;
  hydrated = false;
  load();
  notify();
}

export function getProfileSettings(): ProfileSettings {
  return {
    kcalTarget: store.kcalTarget,
    mealsPerDay: store.mealsPerDay as 3 | 4 | 5,
    hydrationTarget: store.hydrationTarget,
    targetWeight: store.targetWeight,
  };
}

export function applyProfileSettings(settings: ProfileSettings) {
  store = { ...store, ...settings };
  notify();
}

export const subscribeStoreChanges = subscribe;
export function getStoreOwner() {
  return storeOwner;
}
export function getStoredDays() {
  return store.days;
}
export function applyStoredDays(days: Record<string, DayState>) {
  store = { ...store, days };
  notify();
}

export function getDay(date: string): DayState {
  return store.days[date] ?? EMPTY_DAY;
}

export function useDay(date: string) {
  return useStore((s) => s.days[date] ?? EMPTY_DAY);
}

function mutateDay(date: string, fn: (d: DayState) => DayState) {
  const current = store.days[date] ?? defaultDay();
  store = { ...store, days: { ...store.days, [date]: fn(current) } };
  notify();
}

export const actions = {
  toggleEaten(date: string, cat: MealCategory) {
    mutateDay(date, (d) => ({ ...d, eaten: { ...d.eaten, [cat]: !d.eaten[cat] } }));
  },
  setEaten(date: string, cat: MealCategory, value: boolean) {
    mutateDay(date, (d) => ({ ...d, eaten: { ...d.eaten, [cat]: value } }));
  },
  setSelection(date: string, cat: MealCategory, recipeId: string) {
    mutateDay(date, (d) => ({ ...d, selection: { ...d.selection, [cat]: recipeId } }));
  },
  /** Puts many dishes at once and returns a function that puts the previous ones back. */
  applyPlan(plan: WeekPlan): () => void {
    const before: WeekPlan = {};
    const days = { ...store.days };
    for (const [date, meals] of Object.entries(plan)) {
      // A day without changes must not get a journal entry.
      if (!Object.keys(meals).length) continue;
      const day = days[date] ?? defaultDay();
      before[date] = Object.fromEntries(
        (Object.keys(meals) as MealCategory[]).map((meal) => [meal, day.selection[meal]]),
      );
      days[date] = { ...day, selection: { ...day.selection, ...meals } };
    }
    store = { ...store, days };
    notify();
    return () => void actions.applyPlan(before);
  },
  setLocked(date: string, meal: MealCategory, locked: boolean) {
    const key = mealKey(date, meal);
    const today = todayISO();
    // Locks of past days no longer matter.
    const others = store.locked.filter((k) => k !== key && k.slice(0, 10) >= today);
    store = { ...store, locked: locked ? [...others, key] : others };
    notify();
  },
  setVariety(variety: Variety) {
    store = { ...store, variety };
    notify();
  },
  /** Null removes the user's size, so the one from the recipes counts again. */
  setPackSize(product: string, grams: number | null) {
    const { [product]: _, ...rest } = store.packSizes;
    store = { ...store, packSizes: grams ? { ...rest, [product]: grams } : rest };
    notify();
  },
  setAtHome(product: string, until: string | null) {
    const { [product]: _, ...rest } = store.atHome;
    store = { ...store, atHome: until ? { ...rest, [product]: until } : rest };
    notify();
  },
  addHydration(date: string, ml: number) {
    if (ml > 0) actions.addDrink(date, "water", ml);
    else actions.removeDrink(date, "water", -ml);
  },
  addDrink(date: string, type: DrinkType, ml: number) {
    if (!Number.isFinite(ml) || ml <= 0) return;
    mutateDay(date, (d) =>
      addDrink(d, { id: crypto.randomUUID(), type, ml, time: new Date().toISOString() }),
    );
  },
  removeDrink(date: string, type: DrinkType, ml: number) {
    mutateDay(date, (d) => removeDrink(d, type, ml));
  },
  setSteps(date: string, steps: number) {
    mutateDay(date, (d) => ({ ...d, steps: Math.max(0, steps) }));
  },
  setNotes(date: string, notes: string) {
    mutateDay(date, (d) => ({ ...d, notes }));
  },
  setStress(date: string, stress: number) {
    mutateDay(date, (d) => ({ ...d, stress: Math.max(0, Math.min(5, stress)) }));
  },
  toggleBreathwork(date: string) {
    mutateDay(date, (d) => ({ ...d, breathwork: !d.breathwork }));
  },
  toggleFavorite(id: string) {
    const has = store.favorites.includes(id);
    store = {
      ...store,
      favorites: has ? store.favorites.filter((x) => x !== id) : [...store.favorites, id],
    };
    notify();
  },
  addWeight(kg: number) {
    const date = new Date().toISOString().slice(0, 10);
    store = { ...store, weightHistory: [...store.weightHistory, { date, kg }] };
    notify();
  },
  setTargetWeight(kg: number) {
    store = { ...store, targetWeight: kg };
    notify();
  },
  setMealsPerDay(n: number) {
    store = { ...store, mealsPerDay: Math.max(3, Math.min(5, n)) };
    notify();
  },
  setPeople(n: number) {
    store = { ...store, people: Math.max(1, Math.min(MAX_PEOPLE, Math.round(n) || 1)) };
    notify();
  },
  finishIntro() {
    store = { ...store, introDone: true };
    notify();
  },
  setKcalTarget(kcal: number) {
    if (!Number.isFinite(kcal)) return;
    store = { ...store, kcalTarget: Math.round(Math.max(800, Math.min(6000, kcal))) };
    notify();
  },
  setHydrationTarget(ml: number) {
    store = { ...store, hydrationTarget: ml };
    notify();
  },
};

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function shiftDate(iso: string, days: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export { MEAL_ORDER };

export const SLOTS_BY_COUNT: Record<number, MealCategory[]> = {
  3: ["sniadanie", "obiad", "kolacja"],
  4: ["sniadanie", "ii-sniadanie", "obiad", "kolacja"],
  5: ["sniadanie", "ii-sniadanie", "obiad", "podwieczorek", "kolacja"],
};

export function useMealSlots(): MealCategory[] {
  return useStore((s) => SLOTS_BY_COUNT[s.mealsPerDay] ?? SLOTS_BY_COUNT[4]);
}

/** Daily target from the user's kcal; macros keep the diet's base proportions. */
export function useDailyTarget() {
  const kcal = useStore((s) => s.kcalTarget ?? DAILY_TARGET.kcal);
  return useMemo(() => {
    const f = kcal / DAILY_TARGET.kcal;
    return {
      kcal,
      protein: Math.round(DAILY_TARGET.protein * f),
      fat: Math.round(DAILY_TARGET.fat * f),
      carbs: Math.round(DAILY_TARGET.carbs * f),
    };
  }, [kcal]);
}
