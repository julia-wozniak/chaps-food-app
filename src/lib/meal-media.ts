import breakfastImg from "@/assets/meal-breakfast.jpg";
import snackImg from "@/assets/meal-snack.jpg";
import lunchImg from "@/assets/meal-lunch.jpg";
import dinnerImg from "@/assets/meal-dinner.jpg";
import sn1 from "@/assets/recipes/sn1.jpg";
import sn2 from "@/assets/recipes/sn2.jpg";
import sn3 from "@/assets/recipes/sn3.jpg";
import sn4 from "@/assets/recipes/sn4.jpg";
import sn5 from "@/assets/recipes/sn5.jpg";
import sn6 from "@/assets/recipes/sn6.jpg";
import sn7 from "@/assets/recipes/sn7.jpg";
import ii1 from "@/assets/recipes/ii1.jpg";
import ii2 from "@/assets/recipes/ii2.jpg";
import ii3 from "@/assets/recipes/ii3.jpg";
import ii4 from "@/assets/recipes/ii4.jpg";
import ii5 from "@/assets/recipes/ii5.jpg";
import ii6 from "@/assets/recipes/ii6.jpg";
import ii7 from "@/assets/recipes/ii7.jpg";
import ob1 from "@/assets/recipes/ob1.jpg";
import ob2 from "@/assets/recipes/ob2.jpg";
import ob3 from "@/assets/recipes/ob3.jpg";
import ob4 from "@/assets/recipes/ob4.jpg";
import ob5 from "@/assets/recipes/ob5.jpg";
import ob6 from "@/assets/recipes/ob6.jpg";
import ob7 from "@/assets/recipes/ob7.jpg";
import ko1 from "@/assets/recipes/ko1.jpg";
import ko2 from "@/assets/recipes/ko2.jpg";
import ko3 from "@/assets/recipes/ko3.jpg";
import ko4 from "@/assets/recipes/ko4.jpg";
import ko5 from "@/assets/recipes/ko5.jpg";
import ko6 from "@/assets/recipes/ko6.jpg";
import ko7 from "@/assets/recipes/ko7.jpg";
import type { MealCategory } from "./diet-data";

export const MEAL_IMAGES: Record<MealCategory, string> = {
  "sniadanie": breakfastImg,
  "ii-sniadanie": snackImg,
  "obiad": lunchImg,
  "podwieczorek": snackImg,
  "kolacja": dinnerImg,
};

export const RECIPE_IMAGES: Record<string, string> = {
  sn1, sn2, sn3, sn4, sn5, sn6, sn7,
  ii1, ii2, ii3, ii4, ii5, ii6, ii7,
  ob1, ob2, ob3, ob4, ob5, ob6, ob7,
  ko1, ko2, ko3, ko4, ko5, ko6, ko7,
};

export function recipeImage(recipeId: string, category: MealCategory): string {
  return RECIPE_IMAGES[recipeId] ?? MEAL_IMAGES[category];
}


// Culinary swap ideas. Not checked for FODMAP content, and labelled that way in the app.
export const INGREDIENT_SWAPS: Record<string, string[]> = {
  "Jajko kurze": ["Tofu naturalne (100g)", "Ser feta bez laktozy (60g)"],
  "Jajko": ["Tofu naturalne (100g)", "Ser feta bez laktozy (60g)"],
  "Jajko na twardo": ["Tofu wędzone (100g)"],
  "Awokado": ["Oliwki (30g)", "Tahini (15g)"],
  "Chleb orkiszowy na zakwasie": ["Chleb gryczany", "Chleb ryżowy", "Wafle ryżowe"],
  "Chleb gryczany": ["Chleb orkiszowy na zakwasie", "Wafle ryżowe"],
  "Papryka czerwona": ["Pomidor", "Marchew", "Ogórek"],
  "Pomidor": ["Papryka czerwona", "Ogórek"],
  "Pomidorki koktajlowe": ["Pomidor", "Papryka czerwona"],
  "Ogórek": ["Rzodkiewka", "Papryka czerwona"],
  "Rzodkiewka": ["Ogórek", "Marchew"],
  "Cukinia": ["Bakłażan", "Marchew"],
  "Marchew": ["Cukinia", "Pasternak"],
  "Brokuł (główki)": ["Fasolka szparagowa", "Szpinak"],
  "Brokuł": ["Fasolka szparagowa", "Szpinak"],
  "Szpinak": ["Rukola", "Sałata masłowa"],
  "Fasolka szparagowa": ["Brokuł (główki)", "Cukinia"],
  "Fasolka szparagowa mrożona": ["Brokuł (główki)", "Cukinia"],
  "Kukurydza konserwowa": ["Marchew gotowana", "Papryka czerwona"],
  "Kukurydza": ["Marchew gotowana"],
  "Ryż basmati": ["Kasza jaglana", "Quinoa", "Kasza gryczana niepalona"],
  "Kasza jaglana": ["Ryż basmati", "Quinoa"],
  "Quinoa": ["Ryż basmati", "Kasza jaglana"],
  "Kasza gryczana niepalona": ["Ryż basmati", "Quinoa"],
  "Makaron kukurydziany": ["Makaron ryżowy", "Makaron gryczany"],
  "Makaron ryżowy": ["Makaron kukurydziany", "Makaron gryczany"],
  "Płatki owsiane": ["Płatki ryżowe", "Płatki gryczane"],
  "Płatki owsiane zmielone": ["Mąka ryżowa", "Mąka owsiana"],
  "Mąka ryżowa": ["Mąka owsiana", "Mąka gryczana"],
  "Mąka owsiana": ["Mąka ryżowa"],
  "Ziemniaki": ["Ryż basmati", "Kasza jaglana"],
  "Niedojrzały banan": ["Truskawki (150g)", "Kiwi (75g)"],
  "Banan niedojrzały": ["Truskawki (150g)", "Kiwi (75g)"],
  "Maliny": ["Truskawki", "Borówki"],
  "Maliny mrożone": ["Truskawki mrożone", "Borówki"],
  "Truskawki mrożone": ["Maliny mrożone", "Borówki"],
  "Truskawki": ["Maliny", "Borówki"],
  "Borówki": ["Maliny", "Truskawki"],
  "Borówki amerykańskie": ["Maliny", "Truskawki"],
  "Kiwi": ["Truskawki (150g)", "Ananas (80g)"],
  "Ananas": ["Kiwi", "Truskawki"],
  "Jogurt naturalny bez laktozy": ["Skyr bez laktozy", "Kokosowy jogurt naturalny"],
  "Skyr naturalny bez laktozy": ["Jogurt naturalny bez laktozy"],
  "Skyr bez laktozy": ["Jogurt naturalny bez laktozy"],
  "Twaróg półtłusty bez laktozy": ["Serek wiejski bez laktozy"],
  "Serek wiejski bez laktozy": ["Twaróg półtłusty bez laktozy"],
  "Serek naturalny bez laktozy Bieluch": ["Serek wiejski bez laktozy", "Twaróg bez laktozy"],
  "Mozzarella bez laktozy": ["Ser feta bez laktozy", "Parmezan"],
  "Ser Gouda": ["Parmezan", "Mozzarella bez laktozy"],
  "Parmezan": ["Ser Grana Padano", "Pecorino"],
  "Napój migdałowy": ["Napój ryżowy", "Napój kokosowy"],
  "Napój migdałowy z Ca": ["Napój ryżowy wzbogacony", "Napój kokosowy wzbogacony"],
  "Mleko migdałowe": ["Napój ryżowy", "Napój kokosowy"],
  "Kurczak pierś": ["Indyk filet", "Tofu naturalne"],
  "Indyk filet": ["Kurczak pierś", "Tofu naturalne"],
  "Mielone z kurczaka": ["Mielone z indyka"],
  "Łosoś wędzony": ["Łosoś atlantycki (upieczony)", "Tuńczyk w wodzie"],
  "Łosoś wędzony na gorąco": ["Łosoś atlantycki upieczony"],
  "Łosoś atlantycki": ["Pstrąg", "Dorsz"],
  "Krewetki": ["Łosoś atlantycki", "Pstrąg"],
  "Tofu naturalne": ["Kurczak pierś", "Tempeh"],
  "Masło orzechowe": ["Tahini", "Masło migdałowe"],
  "Masło orzechowe bez soli": ["Tahini", "Masło migdałowe"],
  "Tahini": ["Masło orzechowe", "Masło migdałowe"],
  "Migdały": ["Orzechy włoskie (10g)", "Pestki dyni"],
  "Migdały płatki": ["Pestki słonecznika", "Pestki dyni"],
  "Pestki dyni": ["Pestki słonecznika", "Sezam"],
  "Sezam": ["Pestki dyni", "Siemię lniane"],
  "Siemię lniane": ["Nasiona chia", "Sezam"],
  "Nasiona chia": ["Siemię lniane"],
  "Oliwa z oliwek": ["Olej rzepakowy", "Olej lniany"],
  "Oliwa": ["Olej rzepakowy", "Olej lniany"],
  "Olej lniany": ["Oliwa z oliwek", "Olej rzepakowy"],
  "Syrop klonowy": ["Cukier trzcinowy (5g)", "Stewia"],
  "Bazylia": ["Oregano", "Natka pietruszki"],
  "Natka pietruszki": ["Koper", "Bazylia"],
  "Natka": ["Koper", "Bazylia"],
  "Koper": ["Natka pietruszki", "Szczypiorek"],
  "Szczypiorek": ["Natka pietruszki", "Koper (części zielone)"],
  "Imbir": ["Kurkuma (szczypta)"],
  "Passata pomidorowa": ["Pomidory z puszki bez cebuli i czosnku", "Sos pomidorowy domowy"],
  "Passata": ["Pomidory z puszki bez cebuli i czosnku"],
  "Sos sojowy": ["Sos tamari", "Aminos kokosowy"],
};
