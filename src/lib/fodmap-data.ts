export type FodmapLevel = "green" | "orange" | "red";

export type FodmapProduct = {
  name: string;
  category: string;
  green?: string; // safe portion
  orange?: string; // moderate portion
  red?: string; // high FODMAP portion
  note?: string;
  aliases?: string[]; // approved other spellings, matched exactly
  source?: FodmapSource;
  /** Grams per portion. lowUpTo 0 means high in any amount. */
  limits?: { lowUpTo: number; moderateUpTo?: number };
};

export type FodmapSource = { title: string; url: string; checkedOn: string };

// The green/orange/red texts below have no recorded source, so the app does not show them.
// An entry becomes visible (RATED_PRODUCTS) once it has both a source and limits.
export const FODMAP_CATEGORIES = [
  "Warzywa",
  "Owoce",
  "Zboża i pieczywo",
  "Nabiał i zamienniki",
  "Białko",
  "Orzechy i nasiona",
  "Rośliny strączkowe",
  "Słodycze i dodatki",
  "Napoje",
] as const;

export const FODMAP_PRODUCTS: FodmapProduct[] = [
  // Warzywa
  { name: "Marchew", category: "Warzywa", green: "bez limitu", note: "bezpieczna w każdej ilości" },
  { name: "Ogórek", category: "Warzywa", green: "75 g", orange: "150 g", red: ">150 g" },
  { name: "Cukinia", category: "Warzywa", green: "65 g", orange: "75 g", red: ">75 g" },
  { name: "Bakłażan", category: "Warzywa", green: "75 g", orange: "180 g", red: ">180 g" },
  { name: "Papryka czerwona", category: "Warzywa", green: "75 g", orange: "150 g", red: ">150 g" },
  { name: "Papryka zielona", category: "Warzywa", green: "52 g", orange: "75 g", red: ">75 g" },
  { name: "Pomidor", category: "Warzywa", green: "75 g", orange: "180 g", red: ">180 g" },
  { name: "Pomidorki koktajlowe", category: "Warzywa", green: "75 g (5 szt)", red: ">150 g" },
  { name: "Sałata masłowa/lodowa", category: "Warzywa", green: "bez limitu" },
  { name: "Rukola", category: "Warzywa", green: "bez limitu" },
  { name: "Szpinak (baby)", category: "Warzywa", green: "75 g", orange: "150 g", red: ">150 g" },
  { name: "Brokuł (główki)", category: "Warzywa", green: "75 g", orange: "150 g", red: ">150 g" },
  { name: "Brokuł (łodygi)", category: "Warzywa", red: "od 45 g", note: "łodygi zawierają fruktany" },
  { name: "Kalafior", category: "Warzywa", red: "od 15 g", note: "wysokie w mannitolu" },
  { name: "Kapusta biała", category: "Warzywa", green: "75 g", orange: "100 g", red: ">100 g" },
  { name: "Kapusta pekińska", category: "Warzywa", green: "75 g" },
  { name: "Ziemniaki", category: "Warzywa", green: "bez limitu" },
  { name: "Bataty", category: "Warzywa", green: "75 g", orange: "100 g", red: ">100 g" },
  { name: "Dynia (piżmowa)", category: "Warzywa", green: "45 g", orange: "75 g", red: ">75 g" },
  { name: "Rzodkiewka", category: "Warzywa", green: "2 szt (~20 g)", orange: "100 g", red: ">100 g" },
  { name: "Fasolka szparagowa", category: "Warzywa", green: "75 g (~15 szt)", red: ">125 g" },
  { name: "Cebula", category: "Warzywa", red: "każda ilość", note: "wysokie w fruktanach" },
  { name: "Czosnek", category: "Warzywa", red: "każda ilość", note: "wysokie w fruktanach; użyj oleju czosnkowego" },
  { name: "Por (część zielona)", category: "Warzywa", green: "54 g", red: "część biała" },
  { name: "Szczypiorek", category: "Warzywa", green: "bez limitu" },
  { name: "Grzyby pieczarki", category: "Warzywa", red: "od 20 g", note: "wysokie w mannitolu" },
  { name: "Kukurydza (kolba)", category: "Warzywa", orange: "38 g (1/2 kolby)", red: "cała kolba" },
  { name: "Groszek zielony", category: "Warzywa", green: "15 g", orange: "35 g", red: ">35 g" },
  { name: "Awokado", category: "Warzywa", green: "30 g (1/8)", orange: "45 g", red: ">45 g" },
  { name: "Bób", category: "Warzywa", red: "każda ilość" },
  { name: "Karczoch", category: "Warzywa", red: "każda ilość" },

  // Owoce
  { name: "Banan niedojrzały (zielony)", category: "Owoce", green: "1 szt (~100 g)" },
  { name: "Banan dojrzały", category: "Owoce", green: "1/3 szt (~35 g)", orange: "1/2 szt", red: "cały" },
  { name: "Truskawki", category: "Owoce", green: "bez limitu", note: "praktycznie bez FODMAP" },
  { name: "Maliny", category: "Owoce", green: "30 g", orange: "60 g", red: ">60 g" },
  { name: "Borówki amerykańskie", category: "Owoce", green: "40 g (~20 szt)", red: ">125 g" },
  { name: "Winogrona", category: "Owoce", green: "150 g" },
  { name: "Kiwi (zielone)", category: "Owoce", green: "2 szt (~150 g)" },
  { name: "Pomarańcza", category: "Owoce", green: "1 szt (~130 g)" },
  { name: "Mandarynka", category: "Owoce", green: "1 szt" },
  { name: "Cytryna / limonka", category: "Owoce", green: "bez limitu" },
  { name: "Ananas", category: "Owoce", green: "140 g" },
  { name: "Melon miodowy", category: "Owoce", green: "90 g", red: ">120 g" },
  { name: "Kantalupa", category: "Owoce", green: "90 g", red: ">120 g" },
  { name: "Papaja", category: "Owoce", green: "140 g" },
  { name: "Rabarbar", category: "Owoce", green: "bez limitu" },
  { name: "Jabłko", category: "Owoce", red: "każda ilość", note: "wysokie we fruktozie i sorbitolu" },
  { name: "Gruszka", category: "Owoce", red: "każda ilość" },
  { name: "Arbuz", category: "Owoce", red: "każda ilość" },
  { name: "Mango", category: "Owoce", red: "od 40 g" },
  { name: "Brzoskwinia", category: "Owoce", red: "od 30 g" },
  { name: "Nektarynka", category: "Owoce", red: "każda ilość" },
  { name: "Śliwki", category: "Owoce", red: "każda ilość" },
  { name: "Wiśnie / czereśnie", category: "Owoce", red: "od 20 g" },
  { name: "Suszone owoce (rodzynki, morele)", category: "Owoce", red: "każda ilość" },
  { name: "Grejpfrut", category: "Owoce", orange: "80 g", red: ">80 g" },
  { name: "Awokado", category: "Owoce", green: "30 g", orange: "45 g", red: ">45 g" },

  // Zboża i pieczywo
  { name: "Ryż biały (basmati, jaśminowy)", category: "Zboża i pieczywo", green: "bez limitu" },
  { name: "Ryż brązowy", category: "Zboża i pieczywo", green: "100 g", orange: "190 g" },
  { name: "Kasza jaglana", category: "Zboża i pieczywo", green: "150 g (ugotowana)" },
  { name: "Kasza gryczana (niepalona)", category: "Zboża i pieczywo", green: "155 g (ugotowana)" },
  { name: "Quinoa (komosa ryżowa)", category: "Zboża i pieczywo", green: "155 g (ugotowana)" },
  { name: "Płatki owsiane", category: "Zboża i pieczywo", green: "52 g suche", orange: "75 g", red: ">75 g" },
  { name: "Makaron pszenny", category: "Zboża i pieczywo", red: "każda ilość" },
  { name: "Makaron ryżowy", category: "Zboża i pieczywo", green: "220 g (ugotowany)" },
  { name: "Makaron kukurydziany", category: "Zboża i pieczywo", green: "145 g (ugotowany)" },
  { name: "Makaron bezglutenowy", category: "Zboża i pieczywo", green: "145 g (ugotowany)" },
  { name: "Chleb pszenny", category: "Zboża i pieczywo", red: "każda ilość" },
  { name: "Chleb orkiszowy na zakwasie", category: "Zboża i pieczywo", green: "2 kromki (~80 g)" },
  { name: "Chleb gryczany", category: "Zboża i pieczywo", green: "2 kromki (~80 g)" },
  { name: "Chleb bezglutenowy", category: "Zboża i pieczywo", green: "2 kromki (~80 g)" },
  { name: "Wafle ryżowe", category: "Zboża i pieczywo", green: "2 szt" },
  { name: "Mąka pszenna", category: "Zboża i pieczywo", red: "każda ilość" },
  { name: "Mąka ryżowa", category: "Zboża i pieczywo", green: "100 g" },
  { name: "Mąka owsiana", category: "Zboża i pieczywo", green: "23 g", orange: "50 g", red: ">50 g" },
  { name: "Mąka gryczana", category: "Zboża i pieczywo", green: "60 g" },
  { name: "Kuskus", category: "Zboża i pieczywo", red: "każda ilość" },

  // Nabiał i zamienniki
  { name: "Mleko krowie", category: "Nabiał i zamienniki", red: "każda ilość", note: "wysokie w laktozie" },
  { name: "Mleko bez laktozy", category: "Nabiał i zamienniki", green: "250 ml" },
  { name: "Napój migdałowy", category: "Nabiał i zamienniki", green: "250 ml" },
  { name: "Napój ryżowy", category: "Nabiał i zamienniki", green: "200 ml", orange: "250 ml", red: ">250 ml" },
  { name: "Napój owsiany", category: "Nabiał i zamienniki", green: "120 ml", orange: "250 ml", red: ">250 ml" },
  { name: "Napój sojowy (z izolatu białka)", category: "Nabiał i zamienniki", green: "250 ml" },
  { name: "Napój sojowy (z całej soi)", category: "Nabiał i zamienniki", red: "każda ilość" },
  { name: "Napój kokosowy", category: "Nabiał i zamienniki", green: "250 ml" },
  { name: "Jogurt naturalny", category: "Nabiał i zamienniki", red: "od 50 g" },
  { name: "Jogurt bez laktozy", category: "Nabiał i zamienniki", green: "170 g" },
  { name: "Skyr bez laktozy", category: "Nabiał i zamienniki", green: "170 g" },
  { name: "Kefir", category: "Nabiał i zamienniki", red: "każda ilość" },
  { name: "Twaróg", category: "Nabiał i zamienniki", orange: "40 g", red: ">40 g" },
  { name: "Twaróg bez laktozy", category: "Nabiał i zamienniki", green: "125 g" },
  { name: "Serek wiejski (cottage)", category: "Nabiał i zamienniki", orange: "80 g", red: ">80 g" },
  { name: "Ser żółty (cheddar, gouda)", category: "Nabiał i zamienniki", green: "40 g" },
  { name: "Parmezan", category: "Nabiał i zamienniki", green: "40 g" },
  { name: "Mozzarella", category: "Nabiał i zamienniki", green: "40 g" },
  { name: "Feta", category: "Nabiał i zamienniki", green: "40 g" },
  { name: "Masło", category: "Nabiał i zamienniki", green: "bez limitu" },
  { name: "Lody mleczne", category: "Nabiał i zamienniki", red: "każda ilość" },

  // Białko
  { name: "Kurczak (pierś, udka)", category: "Białko", green: "bez limitu" },
  { name: "Indyk", category: "Białko", green: "bez limitu" },
  { name: "Wołowina", category: "Białko", green: "bez limitu" },
  { name: "Wieprzowina (chuda)", category: "Białko", green: "bez limitu" },
  { name: "Jajka", category: "Białko", green: "bez limitu" },
  { name: "Łosoś", category: "Białko", green: "bez limitu" },
  { name: "Tuńczyk", category: "Białko", green: "bez limitu" },
  { name: "Dorsz, pstrąg, mintaj", category: "Białko", green: "bez limitu" },
  { name: "Krewetki", category: "Białko", green: "bez limitu" },
  { name: "Tofu firm (twarde)", category: "Białko", green: "170 g" },
  { name: "Tofu jedwabiste", category: "Białko", red: "każda ilość" },
  { name: "Tempeh", category: "Białko", green: "100 g" },
  { name: "Kiełbasa/parówki z dodatkami", category: "Białko", red: "często zawiera cebulę/czosnek" },

  // Orzechy i nasiona
  { name: "Migdały", category: "Orzechy i nasiona", green: "10 szt (~12 g)", orange: "20 szt", red: ">20 szt" },
  { name: "Orzechy włoskie", category: "Orzechy i nasiona", green: "30 g (10 połówek)" },
  { name: "Orzechy makadamia", category: "Orzechy i nasiona", green: "40 g (20 szt)" },
  { name: "Orzechy brazylijskie", category: "Orzechy i nasiona", green: "20 g (10 szt)" },
  { name: "Orzeszki ziemne", category: "Orzechy i nasiona", green: "32 szt (~30 g)" },
  { name: "Nerkowce", category: "Orzechy i nasiona", red: "każda ilość" },
  { name: "Pistacje", category: "Orzechy i nasiona", red: "każda ilość" },
  { name: "Pestki dyni", category: "Orzechy i nasiona", green: "23 g" },
  { name: "Pestki słonecznika", category: "Orzechy i nasiona", green: "30 g" },
  { name: "Sezam", category: "Orzechy i nasiona", green: "15 g" },
  { name: "Nasiona chia", category: "Orzechy i nasiona", green: "24 g" },
  { name: "Siemię lniane", category: "Orzechy i nasiona", green: "15 g (1 łyżka)" },
  { name: "Masło orzechowe (bez soli i cukru)", category: "Orzechy i nasiona", green: "50 g (2 łyżki)" },
  { name: "Tahini", category: "Orzechy i nasiona", green: "20 g (1 łyżka)" },

  // Rośliny strączkowe
  { name: "Ciecierzyca z puszki (odsączona)", category: "Rośliny strączkowe", green: "42 g", orange: "84 g", red: ">84 g" },
  { name: "Ciecierzyca gotowana z suszonej", category: "Rośliny strączkowe", red: "każda ilość" },
  { name: "Soczewica z puszki (odsączona)", category: "Rośliny strączkowe", green: "46 g", orange: "90 g", red: ">90 g" },
  { name: "Soczewica gotowana z suszonej", category: "Rośliny strączkowe", orange: "23 g", red: ">46 g" },
  { name: "Fasola czerwona z puszki", category: "Rośliny strączkowe", orange: "35 g", red: ">40 g" },
  { name: "Fasola biała", category: "Rośliny strączkowe", red: "każda ilość" },
  { name: "Fasola czarna z puszki", category: "Rośliny strączkowe", green: "45 g", red: ">45 g" },
  { name: "Groch", category: "Rośliny strączkowe", red: "każda ilość" },
  { name: "Edamame", category: "Rośliny strączkowe", green: "90 g" },

  // Słodycze i dodatki
  { name: "Cukier trzcinowy / biały (sacharoza)", category: "Słodycze i dodatki", green: "1 łyżka" },
  { name: "Syrop klonowy", category: "Słodycze i dodatki", green: "2 łyżki (40 g)" },
  { name: "Miód", category: "Słodycze i dodatki", red: "każda ilość" },
  { name: "Syrop z agawy", category: "Słodycze i dodatki", red: "każda ilość" },
  { name: "Syrop glukozowo-fruktozowy (HFCS)", category: "Słodycze i dodatki", red: "każda ilość" },
  { name: "Stewia", category: "Słodycze i dodatki", green: "w umiarkowanych ilościach" },
  { name: "Ksylitol / sorbitol / mannitol", category: "Słodycze i dodatki", red: "każda ilość", note: "poliole – wysokie FODMAP" },
  { name: "Erytrytol", category: "Słodycze i dodatki", orange: "umiarkowane ilości" },
  { name: "Czekolada gorzka (85%)", category: "Słodycze i dodatki", green: "30 g" },
  { name: "Czekolada mleczna", category: "Słodycze i dodatki", green: "20 g", red: ">40 g" },
  { name: "Kakao", category: "Słodycze i dodatki", green: "8 g (1 łyżka)" },
  { name: "Sos sojowy", category: "Słodycze i dodatki", green: "2 łyżki" },
  { name: "Musztarda", category: "Słodycze i dodatki", green: "1 łyżka" },
  { name: "Majonez (bez czosnku)", category: "Słodycze i dodatki", green: "2 łyżki" },
  { name: "Ketchup", category: "Słodycze i dodatki", orange: "1 łyżka", red: ">2 łyżki" },
  { name: "Ocet balsamiczny", category: "Słodycze i dodatki", green: "1 łyżka", red: ">2 łyżki" },
  { name: "Olej czosnkowy", category: "Słodycze i dodatki", green: "bez limitu", note: "FODMAP nie są rozpuszczalne w tłuszczu" },

  // Napoje
  { name: "Woda", category: "Napoje", green: "bez limitu" },
  { name: "Herbata czarna", category: "Napoje", green: "1 filiżanka" },
  { name: "Herbata zielona", category: "Napoje", green: "bez limitu" },
  { name: "Herbata rumiankowa/koperkowa", category: "Napoje", red: "każda ilość" },
  { name: "Kawa czarna / espresso", category: "Napoje", green: "1 filiżanka" },
  { name: "Sok pomarańczowy", category: "Napoje", green: "125 ml", red: ">250 ml" },
  { name: "Sok jabłkowy", category: "Napoje", red: "każda ilość" },
  { name: "Sok z gruszki", category: "Napoje", red: "każda ilość" },
  { name: "Piwo", category: "Napoje", green: "1 szklanka (355 ml)" },
  { name: "Wino wytrawne", category: "Napoje", green: "1 lampka (150 ml)" },
  { name: "Rum, wódka, gin (czyste)", category: "Napoje", green: "30 ml" },
  { name: "Napoje słodzone HFCS", category: "Napoje", red: "każda ilość" },
];

/** The only products the app may rate or list. */
export const RATED_PRODUCTS = FODMAP_PRODUCTS.filter((p) => p.source && p.limits);
