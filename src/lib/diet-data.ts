export type Macros = { kcal: number; protein: number; fat: number; carbs: number };
export type Ingredient = { name: string; amount: string };
export type Recipe = {
  id: string;
  name: string;
  macros: Macros;
  ingredients: Ingredient[];
  steps: string[];
  time?: number;
};
export type MealCategory = "sniadanie" | "ii-sniadanie" | "obiad" | "podwieczorek" | "kolacja";
export const MEAL_LABELS: Record<MealCategory, string> = {
  "sniadanie": "Śniadanie",
  "ii-sniadanie": "II Śniadanie",
  "obiad": "Obiad",
  "podwieczorek": "Podwieczorek",
  "kolacja": "Kolacja",
};

export const DAILY_TARGET: Macros = { kcal: 1900, protein: 103, fat: 78, carbs: 210 };

export const RECIPES: Record<MealCategory, Recipe[]> = {
  "sniadanie": [
    {
      id: "sn1", name: "Kanapki z awokado, jajkiem i papryką", time: 10,
      macros: { kcal: 457, protein: 21, fat: 20, carbs: 55 },
      ingredients: [
        { name: "Jajko kurze", amount: "100 g (2 szt)" },
        { name: "Awokado", amount: "30 g (2 plastry)" },
        { name: "Sok z cytryny", amount: "3 g" },
        { name: "Olej lniany", amount: "5 g" },
        { name: "Chleb orkiszowy na zakwasie", amount: "100 g (2.5 kromki)" },
        { name: "Papryka czerwona", amount: "40 g" },
        { name: "Sól, pieprz", amount: "do smaku" },
      ],
      steps: [
        "Ugotuj jajko na twardo.",
        "Rozgnieć awokado z sokiem z cytryny, olejem i przyprawami.",
        "Posmaruj chleb, wyłóż paprykę i pokrojone jajko.",
      ],
    },
    {
      id: "sn2", name: "Jogurtowy koktajl bananowy", time: 5,
      macros: { kcal: 520, protein: 32, fat: 19, carbs: 57 },
      ingredients: [
        { name: "Jogurt naturalny bez laktozy", amount: "200 g" },
        { name: "Niedojrzały banan", amount: "120 g" },
        { name: "Białko wegańskie PLANTFORCE", amount: "20 g" },
        { name: "Płatki owsiane", amount: "20 g" },
        { name: "Masło orzechowe bez soli", amount: "15 g" },
        { name: "Woda", amount: "100 g" },
      ],
      steps: ["Zblenduj wszystkie składniki na gładki koktajl."],
    },
    {
      id: "sn3", name: "Malinowy budyń owsiany", time: 15,
      macros: { kcal: 514, protein: 17, fat: 21, carbs: 68 },
      ingredients: [
        { name: "Budyń śmietankowy Celiko", amount: "20 g" },
        { name: "Płatki owsiane", amount: "40 g" },
        { name: "Jajko kurze", amount: "50 g" },
        { name: "Napój migdałowy z Ca", amount: "200 g" },
        { name: "Maliny mrożone", amount: "75 g" },
        { name: "Migdały płatki", amount: "10 g" },
        { name: "Tahini", amount: "11 g" },
        { name: "Syrop klonowy", amount: "10 g" },
      ],
      steps: [
        "Zblenduj płatki, maliny, jajko, budyń, syrop i mleko migdałowe.",
        "Gotuj na małym ogniu ciągle mieszając aż zgęstnieje.",
        "Udekoruj malinami i migdałami.",
      ],
    },
    {
      id: "sn4", name: "Nocna owsianka z truskawkami", time: 5,
      macros: { kcal: 420, protein: 22, fat: 19, carbs: 44 },
      ingredients: [
        { name: "Płatki owsiane", amount: "40 g" },
        { name: "Napój migdałowy z Ca", amount: "125 g" },
        { name: "Skyr naturalny bez laktozy", amount: "75 g" },
        { name: "Truskawki mrożone", amount: "60 g" },
        { name: "Masło orzechowe bez soli", amount: "30 g" },
      ],
      steps: [
        "Wymieszaj płatki z ciepłym mlekiem i jogurtem, wstaw na noc do lodówki.",
        "Rano dodaj owoce i masło orzechowe.",
      ],
    },
    {
      id: "sn5", name: "Serek wiejski z warzywami i pieczywem", time: 10,
      macros: { kcal: 426, protein: 22, fat: 19, carbs: 47 },
      ingredients: [
        { name: "Serek wiejski bez laktozy", amount: "150 g" },
        { name: "Rzodkiewka", amount: "30 g" },
        { name: "Ogórek", amount: "90 g" },
        { name: "Oliwa z oliwek", amount: "5 g" },
        { name: "Chleb orkiszowy na zakwasie", amount: "80 g" },
        { name: "Masło", amount: "7 g" },
        { name: "Koper, sól, pieprz", amount: "do smaku" },
      ],
      steps: [
        "Pokrój warzywa, wymieszaj z serkiem, oliwą i koperkiem.",
        "Zjedz z pieczywem z masłem.",
      ],
    },
    {
      id: "sn6", name: "Szakszuka pomidorowa z cukinią, szpinakiem i papryką", time: 20,
      macros: { kcal: 503, protein: 22, fat: 27, carbs: 49 },
      ingredients: [
        { name: "Passata pomidorowa", amount: "70 g" },
        { name: "Cukinia", amount: "60 g" },
        { name: "Papryka czerwona", amount: "40 g" },
        { name: "Szpinak", amount: "25 g" },
        { name: "Oliwa z oliwek", amount: "10 g" },
        { name: "Jajko kurze", amount: "100 g (2 szt)" },
        { name: "Chleb orkiszowy na zakwasie", amount: "80 g" },
        { name: "Masło", amount: "7 g" },
        { name: "Przyprawy", amount: "do smaku" },
      ],
      steps: [
        "Poddusić passatę i warzywa na oliwie ok. 5 min.",
        "Wbić jajka w zagłębienia, smażyć pod przykryciem 5-7 min.",
        "Zjeść z pieczywem z masłem.",
      ],
    },
    {
      id: "sn7", name: "Kanapki z pastą z twarożku i rzodkiewki", time: 10,
      macros: { kcal: 499, protein: 25, fat: 14, carbs: 71 },
      ingredients: [
        { name: "Twaróg półtłusty bez laktozy", amount: "120 g" },
        { name: "Jogurt naturalny bez laktozy", amount: "40 g" },
        { name: "Rzodkiewka", amount: "90 g" },
        { name: "Oliwa z oliwek", amount: "5 g" },
        { name: "Szczypiorek", amount: "10 g" },
        { name: "Chleb gryczany", amount: "120 g" },
      ],
      steps: [
        "Twaróg utrzeć z jogurtem, rzodkiewką, oliwą i szczypiorkiem.",
        "Posmarować chleb gryczany.",
      ],
    },
  ],
  "ii-sniadanie": [
    {
      id: "ii1", name: "Zielone smoothie z ananasem", time: 5,
      macros: { kcal: 369, protein: 12, fat: 20, carbs: 40 },
      ingredients: [
        { name: "Szpinak", amount: "25 g" },
        { name: "Ananas", amount: "80 g" },
        { name: "Napój migdałowy", amount: "240 g" },
        { name: "Masło orzechowe", amount: "30 g" },
        { name: "Płatki owsiane", amount: "30 g" },
      ],
      steps: ["Zblenduj wszystkie składniki."],
    },
    {
      id: "ii2", name: "Chia pudding z tahini i kiwi", time: 5,
      macros: { kcal: 335, protein: 9, fat: 19, carbs: 36 },
      ingredients: [
        { name: "Napój migdałowy", amount: "180 g" },
        { name: "Nasiona chia", amount: "30 g" },
        { name: "Tahini", amount: "15 g" },
        { name: "Syrop klonowy", amount: "10 g" },
        { name: "Kiwi", amount: "75 g" },
      ],
      steps: [
        "Wymieszaj składniki, odstaw na noc do lodówki.",
        "Udekoruj pokrojonym kiwi.",
      ],
    },
    {
      id: "ii3", name: "Pancakes z jogurtem i malinami", time: 15,
      macros: { kcal: 378, protein: 23, fat: 9, carbs: 52 },
      ingredients: [
        { name: "Płatki owsiane zmielone", amount: "50 g" },
        { name: "Napój migdałowy", amount: "60 g" },
        { name: "Jajko", amount: "50 g" },
        { name: "Soda", amount: "2 g" },
        { name: "Syrop klonowy", amount: "10 g" },
        { name: "Skyr bez laktozy", amount: "75 g" },
        { name: "Maliny", amount: "60 g" },
      ],
      steps: [
        "Zmiksuj składniki na ciasto, smaż placki z obu stron.",
        "Podawaj z jogurtem, malinami i syropem.",
      ],
    },
    {
      id: "ii4", name: "Jogurt borówkowy", time: 5,
      macros: { kcal: 347, protein: 28, fat: 5, carbs: 52 },
      ingredients: [
        { name: "Borówki amerykańskie", amount: "100 g" },
        { name: "Niedojrzały banan", amount: "120 g" },
        { name: "Siemię lniane", amount: "10 g" },
        { name: "Skyr naturalny bez laktozy", amount: "200 g" },
      ],
      steps: ["Zblenduj dokładnie wszystkie składniki."],
    },
    {
      id: "ii5", name: "Kanapki z łososiem i szpinakiem", time: 10,
      macros: { kcal: 405, protein: 30, fat: 14, carbs: 43 },
      ingredients: [
        { name: "Szpinak", amount: "50 g" },
        { name: "Oliwa", amount: "5 g" },
        { name: "Łosoś wędzony", amount: "100 g" },
        { name: "Chleb gryczany", amount: "80 g" },
        { name: "Pomidorki koktajlowe", amount: "40 g" },
      ],
      steps: [
        "Podsmaż szpinak na oliwie.",
        "Na chlebie ułóż łososia, szpinak i pomidorki.",
      ],
    },
    {
      id: "ii6", name: "Sałatka brokułowa z jajkiem i serkiem wiejskim", time: 15,
      macros: { kcal: 418, protein: 27, fat: 21, carbs: 34 },
      ingredients: [
        { name: "Brokuł", amount: "60 g" },
        { name: "Jajko na twardo", amount: "50 g" },
        { name: "Serek wiejski bez laktozy", amount: "150 g" },
        { name: "Ogórek", amount: "75 g" },
        { name: "Kukurydza konserwowa", amount: "30 g" },
        { name: "Majonez", amount: "10 g" },
        { name: "Chleb orkiszowy", amount: "40 g" },
        { name: "Koper", amount: "do smaku" },
      ],
      steps: [
        "Zblanszuj brokuła.",
        "Wymieszaj z pokrojonym jajkiem, serkiem, kukurydzą, ogórkiem, majonezem i koperkiem.",
        "Zjeść z pieczywem.",
      ],
    },
    {
      id: "ii7", name: "Jednoporcjowe brownie bananowe", time: 30,
      macros: { kcal: 364, protein: 12, fat: 14, carbs: 53 },
      ingredients: [
        { name: "Niedojrzały banan", amount: "100 g" },
        { name: "Mąka ryżowa", amount: "25 g" },
        { name: "Jajko", amount: "50 g" },
        { name: "Kakao", amount: "5 g" },
        { name: "Proszek do pieczenia", amount: "1 g" },
        { name: "Maliny", amount: "30 g" },
        { name: "Oliwa", amount: "3 g" },
        { name: "Migdały", amount: "10 g" },
      ],
      steps: [
        "Rozgnieć banana, wbij jajko, dodaj suche składniki.",
        "Przełóż do kokilki posmarowanej oliwą, dodaj maliny.",
        "Piecz 20-25 min w 180°C. Posyp migdałami.",
      ],
    },
  ],
  "obiad": [
    {
      id: "ob1", name: "Imbirowy gulasz z warzywami i kurczakiem", time: 30,
      macros: { kcal: 523, protein: 34, fat: 19, carbs: 57 },
      ingredients: [
        { name: "Ryż basmati", amount: "50 g" },
        { name: "Indyk filet", amount: "120 g" },
        { name: "Oliwa", amount: "15 g" },
        { name: "Marchew", amount: "60 g" },
        { name: "Papryka czerwona", amount: "40 g" },
        { name: "Cukinia", amount: "60 g" },
        { name: "Imbir", amount: "1 g" },
        { name: "Passata", amount: "105 g" },
        { name: "Natka pietruszki", amount: "do smaku" },
      ],
      steps: [
        "Ugotuj ryż.",
        "Podsmaż warzywa na oliwie z imbirem, dodaj passatę i przyprawy, dusić 5 min.",
        "Połącz z upieczonym indykiem i ryżem.",
      ],
    },
    {
      id: "ob2", name: "Kaszotto z fasolką szparagową, pomidorkami i indykiem", time: 30,
      macros: { kcal: 545, protein: 47, fat: 19, carbs: 53 },
      ingredients: [
        { name: "Indyk filet", amount: "150 g" },
        { name: "Oliwa", amount: "10 g" },
        { name: "Kasza gryczana niepalona", amount: "60 g" },
        { name: "Woda", amount: "250 g" },
        { name: "Fasolka szparagowa mrożona", amount: "50 g" },
        { name: "Parmezan", amount: "16 g" },
        { name: "Pomidorki koktajlowe", amount: "40 g" },
        { name: "Natka pietruszki", amount: "do smaku" },
      ],
      steps: [
        "Podsmaż indyka, dodaj kaszę, zalej wodą i dusić 10 min.",
        "Dodaj fasolkę, dusić kolejne 10 min.",
        "Posyp parmezanem i natką.",
      ],
    },
    {
      id: "ob3", name: "Paprykowy gulasz drobiowy z kaszą jaglaną", time: 30,
      macros: { kcal: 588, protein: 34, fat: 17, carbs: 75 },
      ingredients: [
        { name: "Kurczak pierś", amount: "100 g" },
        { name: "Marchew", amount: "70 g" },
        { name: "Papryka czerwona", amount: "38 g" },
        { name: "Oliwa", amount: "10 g" },
        { name: "Kasza jaglana", amount: "90 g" },
        { name: "Natka", amount: "do smaku" },
      ],
      steps: [
        "Podsmaż mięso i marchew na oliwie.",
        "Zalej wodą, dodaj paprykę i dusić 15-20 min.",
        "Podawaj z ugotowaną kaszą jaglaną.",
      ],
    },
    {
      id: "ob4", name: "Ziołowy ryż z łososiem, brokułem i marchewką", time: 30,
      macros: { kcal: 562, protein: 31, fat: 22, carbs: 61 },
      ingredients: [
        { name: "Ryż basmati", amount: "60 g" },
        { name: "Łosoś atlantycki", amount: "100 g" },
        { name: "Brokuł", amount: "60 g" },
        { name: "Marchew", amount: "70 g" },
        { name: "Oliwa", amount: "5 g" },
        { name: "Parmezan", amount: "8 g" },
        { name: "Natka", amount: "do smaku" },
      ],
      steps: [
        "Smaż ryż na oliwie, dodaj warzywa, stopniowo dolewaj wodę aż zmięknie (15-20 min).",
        "Łososia upiecz w piekarniku.",
        "Podawaj z ryżem i parmezanem.",
      ],
    },
    {
      id: "ob5", name: "Makaron z pesto bazyliowym, cukinią i mozzarellą (1/2 porcji)", time: 25,
      macros: { kcal: 605, protein: 22, fat: 28, carbs: 70 },
      ingredients: [
        { name: "Makaron kukurydziany", amount: "160 g" },
        { name: "Bazylia", amount: "15 g" },
        { name: "Oliwa", amount: "30 g" },
        { name: "Parmezan", amount: "30 g" },
        { name: "Migdały", amount: "10 g" },
        { name: "Cukinia", amount: "120 g" },
        { name: "Mozzarella bez laktozy", amount: "60 g" },
        { name: "Pomidorki", amount: "80 g" },
      ],
      steps: [
        "Zblenduj migdały, bazylię, parmezan i oliwę na pesto.",
        "Podduś cukinię.",
        "Wymieszaj makaron z pesto, zjedz połowę porcji z cukinią i mozzarellą.",
      ],
    },
    {
      id: "ob6", name: "Pulpety drobiowe z komosą ryżową i surówką (1/2 porcji)", time: 40,
      macros: { kcal: 544, protein: 39, fat: 25, carbs: 42 },
      ingredients: [
        { name: "Mielone z kurczaka", amount: "300 g" },
        { name: "Jajko", amount: "50 g" },
        { name: "Mąka owsiana", amount: "20 g" },
        { name: "Quinoa", amount: "80 g" },
        { name: "Marchew", amount: "120 g" },
        { name: "Oliwa", amount: "10 g" },
        { name: "Jogurt bez laktozy", amount: "80 g" },
        { name: "Koper", amount: "10 g" },
      ],
      steps: [
        "Uformuj pulpeciki z mięsa, jajka i mąki, ugotuj na parze.",
        "Podawaj z ugotowaną komosą, tartą marchewką z oliwą oraz sosem jogurtowo-koperkowym.",
      ],
    },
    {
      id: "ob7", name: "Zapiekanka z kurczakiem i warzywami (1/2 porcji)", time: 45,
      macros: { kcal: 523, protein: 31, fat: 21, carbs: 54 },
      ingredients: [
        { name: "Mielone z kurczaka", amount: "125 g" },
        { name: "Oliwa", amount: "5 g" },
        { name: "Brokuł", amount: "100 g" },
        { name: "Marchew", amount: "25 g" },
        { name: "Kukurydza", amount: "75 g" },
        { name: "Ziemniaki", amount: "150 g" },
        { name: "Mozzarella bez laktozy", amount: "60 g" },
        { name: "Ser Gouda", amount: "50 g" },
        { name: "Ryż basmati", amount: "75 g" },
      ],
      steps: [
        "Podsmaż kurczaka. Zblanszuj brokuła i marchew.",
        "Ugotuj ziemniaki i ryż.",
        "Wymieszaj składniki z częścią sera, przełóż do naczynia, posyp resztą sera i piecz w 180°C przez 20-25 min.",
      ],
    },
  ],
  "kolacja": [
    {
      id: "ko1", name: "Makaron ryżowy z tofu w sosie orzechowym", time: 20,
      macros: { kcal: 473, protein: 24, fat: 19, carbs: 55 },
      ingredients: [
        { name: "Makaron ryżowy", amount: "50 g" },
        { name: "Tofu naturalne", amount: "90 g" },
        { name: "Masło orzechowe", amount: "15 g" },
        { name: "Sos sojowy", amount: "10 g" },
        { name: "Imbir", amount: "6 g" },
        { name: "Brokuł", amount: "60 g" },
        { name: "Papryka", amount: "40 g" },
        { name: "Oliwa", amount: "5 g" },
        { name: "Czarnuszka", amount: "do smaku" },
      ],
      steps: [
        "Ugotuj makaron i warzywa.",
        "Podsmaż imbir i tofu na oliwie, dodaj masło orzechowe wymieszane z sosem sojowym i 2 łyżkami wody.",
        "Połącz z makaronem i warzywami.",
      ],
    },
    {
      id: "ko2", name: "Sałatka caprese z chlebem orkiszowym", time: 10,
      macros: { kcal: 497, protein: 24, fat: 27, carbs: 45 },
      ingredients: [
        { name: "Pomidor", amount: "60 g" },
        { name: "Mozzarella bez laktozy", amount: "60 g" },
        { name: "Bazylia", amount: "10 g" },
        { name: "Oliwa", amount: "10 g" },
        { name: "Oliwki czarne", amount: "15 g" },
        { name: "Pestki dyni", amount: "10 g" },
        { name: "Chleb orkiszowy na zakwasie", amount: "80 g" },
      ],
      steps: [
        "Pokrój pomidor i mozzarellę w plastry, układaj naprzemiennie z bazylią.",
        "Polej oliwą, posyp oliwkami i prażonymi pestkami dyni.",
        "Zjedz z chlebem.",
      ],
    },
    {
      id: "ko3", name: "Omlet z jogurtem i borówkami", time: 15,
      macros: { kcal: 519, protein: 30, fat: 17, carbs: 65 },
      ingredients: [
        { name: "Jajko kurze", amount: "100 g (2 szt)" },
        { name: "Mąka ryżowa", amount: "20 g" },
        { name: "Płatki owsiane", amount: "20 g" },
        { name: "Mleko migdałowe", amount: "50 g" },
        { name: "Skyr bez laktozy", amount: "75 g" },
        { name: "Banan niedojrzały", amount: "100 g" },
        { name: "Borówki", amount: "50 g" },
        { name: "Pestki dyni", amount: "10 g" },
      ],
      steps: [
        "Zmiksuj jajka, mąkę, płatki i mleko.",
        "Usmaż omlet pod przykryciem.",
        "Posmaruj skyrem i udekoruj owocami oraz pestkami.",
      ],
    },
    {
      id: "ko4", name: "Grzanki z pomidorami i mozzarellą", time: 10,
      macros: { kcal: 467, protein: 22, fat: 21, carbs: 53 },
      ingredients: [
        { name: "Chleb orkiszowy na zakwasie", amount: "100 g" },
        { name: "Oliwa", amount: "10 g" },
        { name: "Pomidor", amount: "60 g" },
        { name: "Mozzarella bez laktozy", amount: "60 g" },
        { name: "Zioła prowansalskie, bazylia", amount: "do smaku" },
      ],
      steps: [
        "Skrop chleb oliwą, ułóż pomidory i mozzarellę.",
        "Zapiekaj 5 min w piekarniku.",
        "Posyp bazylią.",
      ],
    },
    {
      id: "ko5", name: "Bowl z krewetkami, kaszą jaglaną i awokado", time: 20,
      macros: { kcal: 468, protein: 33, fat: 21, carbs: 40 },
      ingredients: [
        { name: "Kasza jaglana", amount: "45 g" },
        { name: "Krewetki", amount: "125 g" },
        { name: "Szpinak", amount: "25 g" },
        { name: "Awokado", amount: "40 g" },
        { name: "Oliwa", amount: "10 g" },
        { name: "Sezam", amount: "5 g" },
        { name: "Natka", amount: "do smaku" },
      ],
      steps: [
        "Ugotuj kaszę.",
        "Poddusić krewetki z natką na oliwie (1 min).",
        "Poddusić szpinak na drugiej patelni.",
        "Ułóż w misce kaszę, szpinak, krewetki i awokado. Posyp sezamem.",
      ],
    },
    {
      id: "ko6", name: "Grzanki z serkiem Bieluch i jajkiem", time: 15,
      macros: { kcal: 443, protein: 23, fat: 18, carbs: 52 },
      ingredients: [
        { name: "Jajko", amount: "50 g" },
        { name: "Chleb gryczany", amount: "80 g" },
        { name: "Serek naturalny bez laktozy Bieluch", amount: "75 g" },
        { name: "Szczypiorek", amount: "5 g" },
        { name: "Koper", amount: "5 g" },
        { name: "Pestki dyni", amount: "10 g" },
        { name: "Ogórek", amount: "90 g" },
        { name: "Rzodkiewka", amount: "45 g" },
      ],
      steps: [
        "Ugotuj jajko na twardo.",
        "Opiecz chleb.",
        "Wymieszaj serek ze szczypiorkiem i koperkiem, posmaruj grzanki.",
        "Ułóż plastry jajka, posyp pestkami dyni. Podawaj z warzywami.",
      ],
    },
    {
      id: "ko7", name: "Sałatka szpinakowa z łososiem i komosą ryżową", time: 20,
      macros: { kcal: 491, protein: 23, fat: 30, carbs: 37 },
      ingredients: [
        { name: "Szpinak", amount: "50 g" },
        { name: "Łosoś wędzony na gorąco", amount: "63 g" },
        { name: "Awokado", amount: "60 g" },
        { name: "Pomidorki", amount: "60 g" },
        { name: "Ogórek", amount: "90 g" },
        { name: "Quinoa", amount: "30 g" },
        { name: "Sos: oliwa 10g, musztarda 20g, syrop klonowy 5g, sok z cytryny 3g", amount: "" },
      ],
      steps: [
        "Ugotuj komosę.",
        "Wymieszaj szpinak, kawałki łososia, warzywa, awokado i komosę.",
        "Polej wymieszanym sosem musztardowo-klonowym.",
      ],
    },
  ],

  // Podwieczorek korzysta z przekąsek (II śniadanie)
  "podwieczorek": [],
};

export const MEAL_ORDER: MealCategory[] = ["sniadanie", "ii-sniadanie", "obiad", "kolacja"];

// Default selection: first proposal for each meal
export const DEFAULT_SELECTION: Record<MealCategory, string> = {
  "sniadanie": "sn1",
  "ii-sniadanie": "ii1",
  "obiad": "ob1",
  "podwieczorek": "ii2",
  "kolacja": "ko1",
};

/** Recipe pool for a meal slot (podwieczorek reuses snack recipes). */
export function recipesFor(cat: MealCategory): Recipe[] {
  return cat === "podwieczorek" ? RECIPES["ii-sniadanie"] : RECIPES[cat];
}

/** Recipe tab to open by default for a slot. */
export function sourceFor(cat: MealCategory): MealCategory {
  return cat === "podwieczorek" ? "ii-sniadanie" : cat;
}

export function findRecipeAnywhere(id: string): { recipe: Recipe; category: MealCategory } | null {
  for (const c of MEAL_ORDER) {
    const r = RECIPES[c].find((x) => x.id === id);
    if (r) return { recipe: r, category: c };
  }
  return null;
}
