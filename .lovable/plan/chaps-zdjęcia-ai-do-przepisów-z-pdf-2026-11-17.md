# CHAPS — zdjęcia AI do przepisów z PDF

## Zakres i stan obecny

Sprawdzono kod importu oraz katalog modeli dostępnych dla tego projektu. CHAPS korzysta z Lovable Cloud i ma import PDF przez AI Gateway, podgląd z edycją oraz zapis zatwierdzonych przepisów do prywatnej kolekcji w „Posiłkach”. Oryginalny PDF nie jest trwale przechowywany.

Obecna kolekcja importowanych przepisów pokazuje tekst, bez zdjęć. Nie potwierdzono jeszcze pełnego importu rzeczywistego dokumentu po zalogowaniu. Instrukcja dla AI wymaga wiernego odczytu, ale nie gwarantuje bezbłędnej transkrypcji — zwłaszcza skanów. Przed zatwierdzeniem trzeba porównać wynik z PDF.

Ten etap dodaje wyłącznie zdjęcia i ich prezentację; nie zmienia składników, ilości, instrukcji, wartości odżywczych ani planowania posiłków.

## Proponowany efekt

1. Po odczytaniu PDF każdy przepis otrzyma przycisk „Generuj zdjęcie”. Zdjęcia nie powstaną automatycznie przy przesłaniu dokumentu.
2. Zdjęcie będzie przedstawiało gotowe danie na podstawie nazwy, składników i przygotowania. Bez dodatkowych jadalnych dekoracji, których nie ma w przepisie. Opis zdjęcia zostanie złożony z przepisu bez osobnego płatnego wywołania modelu tekstowego.
3. Podgląd pozwoli zaakceptować zdjęcie albo świadomie zamówić nową wersję. Każda nowa generacja może być płatna. Dotychczasowe zdjęcie pozostanie dostępne do czasu poprawnego zapisu nowego.
4. Zatwierdzone zdjęcie pojawi się przy przepisie w „Posiłkach” i jego szczegółach. Zostanie oznaczone jako ilustracja AI, nie fotografia rzeczywiście ugotowanej potrawy.

## Usługi, konta i klucze

| Potrzeba | Rozwiązanie | Co musisz dostarczyć |
|---|---|---|
| Odczyt PDF, także skanów | Istniejący AI Gateway, GPT-6 Astra | Nic nowego |
| Zdjęcia potraw | AI Gateway, GPT Image 2.5 Sunburst | Nic nowego |
| Prywatny zapis zdjęć i przepisów | Istniejący Lovable Cloud | Nic nowego |
| Dostęp do własnych przepisów | Obecne logowanie linkiem e-mail | Zalogowanie w CHAPS, bez Google |

Oba modele są obecnie dostępne dla projektu. Nie potrzebujesz konta OpenAI, nowego parsera PDF, klucza USDA ani osobnego serwisu do zdjęć. Klucz Lovable pozostaje po stronie serwera. Nie będziemy uruchamiać LlamaParse w tym etapie.

## Koszty — sprawdzone stawki katalogowe

Stawki odczytano 17 listopada 2026 r. Są wyrażone w kredytach tego workspace, nie w złotówkach. Mogą się zmienić przed wdrożeniem.

| Operacja | Stawka |
|---|---:|
| Zdjęcia: tekst wejściowy | 0,02 kredytu / 1000 tokenów |
| Zdjęcia: obraz wynikowy | 0,12 kredytu / 1000 tokenów obrazu |
| PDF: wejście GPT-6 Astra, pierwszy próg | 0,04 kredytu / 1000 tokenów |
| PDF: wynik GPT-6 Astra, pierwszy próg | 0,20 kredytu / 1000 tokenów |

**Nie ma potwierdzonej stałej ceny za jedno zdjęcie.** Zależy ona od liczby tokenów obrazu, jakości i rozmiaru. Nie będziemy pokazywać szacunku jako gwarantowanego rachunku.

Przykład wyłącznie arytmetyczny: gdyby jedna generacja zużyła 500 tokenów tekstu i 1000 tokenów obrazu, kosztowałaby 0,13 kredytu; 28 takich generacji — 3,64 kredytu. To nie jest prognoza zużycia dla zdjęcia ani dla Twojego jadłospisu. Rzeczywistą cenę próbnego zdjęcia sprawdzimy w rozliczeniu po osobno zaakceptowanym teście.

Dla porównania: odczyt PDF zużywający 10 000 tokenów wejścia i 5000 tokenów wyjścia kosztowałby 1,40 kredytu w pierwszym progu. Liczba stron nie pozwala sama w sobie wyznaczyć kosztu, szczególnie dla skanów. Ponowne odczyty tego samego pliku korzystają z istniejącego wyniku, jeśli jest dostępny.

Lovable przewiduje miesięczne allowances: 4 kredyty na AI i 20 na Cloud. Są wspólne dla workspace, nie osobne dla CHAPS; ich pozostałego salda tutaj nie sprawdzono. Powyżej nich zużycie obciąża dostępne kredyty. Na miesięcznym Pro/Business koszt wbudowanych modeli odpowiada cenie katalogowej dostawcy; kredyty planu rocznego są korzystniejsze. Cloud nalicza również przechowywanie zdjęć i transfer — dokładna kwota zależy od faktycznego użycia. Prace nad funkcją też zużywają kredyty i nie mają potwierdzonej stałej wyceny.

## Ograniczanie kosztów

- Domyślnie jedno zdjęcie na żądanie, proponowana jakość medium i rozmiar 1024 × 1024, do sprawdzenia w pierwszym teście.
- Najpierw jeden przepis, potem decyzja o większej liczbie zdjęć na podstawie rzeczywistego kosztu i jakości.
- Brak zbiorczego generowania całego jadłospisu w pierwszym etapie.
- Blokada podwójnego kliknięcia oraz ponownego płatnego wywołania dla tej samej operacji.
- Brak automatycznego ponawiania, gdy nie wiadomo, czy poprzednia generacja została naliczona.
- Przed uruchomieniem płatnych testów uzgodnimy limit; limit AI workspace z blokowaniem stanowi dodatkową ochronę. Dokładny koszt przed wywołaniem będzie oznaczony jako nieznany, a potwierdzony koszt po wywołaniu pokażemy tylko, gdy będzie dostępny z rozliczenia.

## Kolejność wdrożenia

1. Potwierdzić obecny import i zapis na rzeczywistym PDF po zalogowaniu, za osobną zgodą na koszt odczytu.
2. Dodać prywatne przechowywanie zdjęć oraz informacje o wersji, powiązaniu z przepisem i stanie generowania.
3. Dodać bezpieczne generowanie pojedynczego zdjęcia z istniejącego przepisu.
4. Dodać przyciski, stany oczekiwania i błędów, podgląd, zatwierdzanie oraz świadome generowanie nowej wersji.
5. Pokazywać zdjęcia w prywatnej kolekcji i szczegółach, bez przebudowy pozostałych ekranów.
6. Sprawdzić ochronę danych, deduplikację operacji i zapis bez płatnych wywołań; następnie wykonać jeden osobno zaakceptowany test zdjęcia i odczytać rzeczywisty koszt.

## Szczegóły techniczne

- Uwierzytelnione funkcje TanStack wywołują SDK `@lovable.dev/ai-gateway`; model obrazu: `openai/gpt-image-2.5-sunburst`, powierzchnia `image-generation`.
- Zlecenia generowania zapisują właściciela, identyfikator importu/przepisu, skrót treści i wersję zdjęcia; statusy rozróżniają oczekiwanie, ukończenie, błąd i niepewny wynik.
- Prywatny bucket Lovable Cloud z regułami dostępu właściciela. W bazie przechowujemy ścieżkę pliku, nie wygasający link; dla podglądu powstają krótkotrwałe podpisane adresy.
- Powiązanie zdjęcia obejmuje również przepisy przed zatwierdzeniem importu; przy zatwierdzeniu przechodzi do kolekcji bez duplikowania przepisów. Zmieniony przepis oznacza zdjęcie jako potencjalnie nieaktualne, zamiast automatycznie generować kolejne.
- Treść PDF i przepisu jest danymi, nie instrukcjami dla systemu. Do modelu obrazu trafia tylko potrzebny opis dania, bez całego jadłospisu i danych osobowych z PDF.
- Katalog deklaruje zero-retention dla używanych powierzchni modeli; nie jest to zapewnienie o całej retencji logów lub danych w aplikacji.

## Decyzja

Akceptacja tego planu pozwoli rozpocząć wdrożenie opisanej funkcji. Nie oznacza zgody na płatny odczyt PDF ani test generowania zdjęć — te uruchomimy dopiero po uzgodnieniu budżetu i dokumentu/przepisu. Na tym etapie nie zmieniono aplikacji, nie skonfigurowano płatnych usług i nie wykonano żadnej generacji.