/** Shop sections, in the order of a usual walk through a shop. */
export const AISLES = [
  "Warzywa i owoce",
  "Pieczywo",
  "Nabiał i jajka",
  "Mięso i ryby",
  "Mrożonki",
  "Kasze, mąki i płatki",
  "Puszki i słoiki",
  "Orzechy i nasiona",
  "Oleje i przyprawy",
  "Inne",
] as const;
export type Aisle = (typeof AISLES)[number];

export const fold = (text: string) =>
  text
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Two spellings of the same product in the recipes. Never joins lactose-free with regular, or ripe with unripe. */
const SAME: Record<string, string> = {
  oliwa: "oliwa z oliwek",
  jajko: "jajko kurze",
  "jajko na twardo": "jajko kurze",
  natka: "natka pietruszki",
  parmezan: "ser parmezan",
  passata: "passata pomidorowa",
  pomidorki: "pomidorki koktajlowe",
  quinoa: "komosa ryzowa (quinoa)",
  "banan niedojrzaly": "niedojrzaly banan",
};

/** The same key means the same product on the shopping list. */
export function productKey(name: string): string {
  const key = fold(name);
  return SAME[key] ?? key;
}

/**
 * [words in the folded name, section, whether it should be used up soon after buying or opening].
 * The first match wins. This only sorts the list and the week; it says nothing about health or FODMAP.
 */
const RULES: [RegExp, Aisle, boolean][] = [
  [/mrozon/, "Mrożonki", false],
  [/suszon.*zalew|oliwki|musztard|majonez|pasta curry|sos sojowy|ocet/, "Puszki i słoiki", false],
  [/w proszku|suszon|przypraw|cynamon|pieprz|\bsol\b|ziola|czarnuszka|oregano|kurkum/, "Oleje i przyprawy", false],
  [/puszce|puszki|konserwow|mleczko kokos|passata|pesto|hummus|ciecierzyc/, "Puszki i słoiki", true],
  [/maslo orzech|orzech|migdaly|pestki|nasiona|sezam|siemie|tahini|wiorki/, "Orzechy i nasiona", false],
  [/bialko|budyn|kakao|czekolad|erytrytol|cukier|miod|syrop|proszek do|\bsoda\b/, "Kasze, mąki i płatki", false],
  [/\bolej\b|oliwa/, "Oleje i przyprawy", false],
  [/tortilla/, "Pieczywo", true],
  [/chleb|bulka|bajgiel|pieczywo/, "Pieczywo", false],
  [/platki|kasza|\bmaka\b|ryz\b|makaron|komosa|quinoa/, "Kasze, mąki i płatki", false],
  [/jajk|^maslo\b|parmezan/, "Nabiał i jajka", false],
  [/jogurt|skyr|serek|\bser\b|twarog|mozzarella|camembert|feta|napoj|mleko|tofu|kefir|smietan/, "Nabiał i jajka", true],
  [/losos|tunczyk|krewetki|dorsz|kurczak|indyk|wolowin|mielone|szynka|wieprzow/, "Mięso i ryby", true],
  [/wywar|bulion|^woda$/, "Inne", false],
  [/czosnek|ziemniak|sok z (cytryny|limonki)/, "Warzywa i owoce", false],
  [
    /jablk|pomidor|ogorek|szczypior|borowk|banan|szpinak|awokado|rukola|papry|baklazan|kolendr|kiwi|truskawk|sliwk|dynia|brokul|salata|mango|pieczark|natka|batat|malin|mieta|ananas|bazylia|cukinia|imbir|koper|marchew|rzodkiew|fasolka|kukurydza|cytryn|limonk/,
    "Warzywa i owoce",
    true,
  ],
];

export type ProductFacts = { aisle: Aisle; short: boolean; known: boolean };

/** An unknown product goes to "Inne" and isn't treated as short-lived. */
export function productFacts(name: string): ProductFacts {
  const text = fold(name);
  const rule = RULES.find(([words]) => words.test(text));
  return rule
    ? { aisle: rule[1], short: rule[2], known: true }
    : { aisle: "Inne", short: false, known: false };
}
