# AI Recipe Importer — plan do zatwierdzenia

## 1. Wynik analizy obecnej aplikacji

- **Projekt nie ma podłączonego Lovable Cloud ani zewnętrznej bazy danych.** Stan połączeń projektu i przegląd kodu potwierdzają brak integracji z bazą.
- Aplikacja działa w React / TanStack Start. Istnieje obsługa serwerowa strony, ale nie ma własnej obsługi importu, kont użytkowników ani zapisu przepisów na serwerze.
- **28 obecnych przepisów jest zapisanych bezpośrednio w kodzie**, w `src/lib/diet-data.ts`. Zdjęcia są plikami projektu przypisanymi do identyfikatorów przepisów.
- Plan dnia, wybory posiłków, ulubione, nawodnienie i notatki zapisują się w pamięci przeglądarki (`src/lib/app-store.ts`), nie w bazie. Nie są automatycznie dostępne na innym urządzeniu.
- Widoki Dziś, Posiłki i Tydzień oraz okna wymiany posiłku korzystają ze wspólnego katalogu przepisów. Import musi rozszerzyć ten katalog na wszystkich tych ścieżkach, a nie tylko pokazać osobną listę.
- **Dostępny jest zarządzany sekret `LOVABLE_API_KEY`.** Katalog AI dla tego obszaru roboczego potwierdza dostępność modeli do ekstrakcji tekstu oraz generowania obrazów. Sam klucz nie oznacza, że importer jest już podłączony.
- Nie ma podłączonej usługi odczytywania dokumentów. Dostępne połączenia Google Search Console i Stripe nie służą temu zadaniu.

Nie rozpoczęto wdrażania importera, nie utworzono ekranów, nie aktywowano Cloud ani płatnych połączeń i nie wykonano płatnego odczytu PDF lub generowania zdjęć. Usunięcie ćwiczeń oddechowych z wcześniejszej wiadomości również czeka na zgodę, zgodnie z najnowszym poleceniem. Jedyny wyjątek to wymagana przez platformę aktualizacja bezpieczeństwa istniejących pakietów i minimalne dostosowanie typu obsługi błędów, bez zmiany zachowania aplikacji; kontrola aplikacji po tej zmianie zakończyła się poprawnie.

## 2. Rekomendowane usługi i ich role

| Potrzeba | Rozwiązanie | Uzasadnienie |
|---|---|---|
| Konta, baza przepisów, prywatne pliki | Lovable Cloud | Jedno środowisko do zapisu danych, logowania i plików; bez zakładania osobnego konta hostingowego |
| Odczyt PDF, tabel i skanów | LlamaParse Platform, połączenie „Managed by Lovable” | Dostępne połączenie do przetwarzania dokumentów w działającej aplikacji; bez własnego konta i klucza dostawcy |
| Ekstrakcja do JSON | Lovable AI, model `openai/gpt-6-astra`, Responses | Strukturyzacja tekstu z zachowaniem danych źródłowych; model dostępny w tym obszarze roboczym |
| Fotorealistyczne ilustracje potraw | Lovable AI, model `openai/gpt-image-2.5-sunburst` | Generowanie na podstawie zatwierdzonych składników i sposobu przygotowania, bez dodatkowego konta AI |

LlamaParse jest dodatkowym dostawcą przetwarzającym treść PDF, nawet jeśli połączenie i rozliczenie obsługuje Lovable. Dokumentacja opisuje zarządzane przetwarzanie w Europie; region i obowiązujące warunki sprawdzimy przed połączeniem. Odczyt skanów, tabel i stron wielokolumnowych trzeba potwierdzić na rzeczywistym dokumencie przed uruchomieniem pełnego importu.

Narzędzie odczytujące załączniki w czacie Lovable **nie jest usługą importowania dostępną użytkownikom opublikowanej aplikacji**. Nie zastąpię integracji takim narzędziem ani nie zastosuję przykładowych przepisów.

## 3. Przepływ importowania i zgodność 1:1

1. Zalogowana użytkowniczka przesyła PDF do prywatnego miejsca na pliki. Kontrola formatu, rozmiaru i liczby stron odbywa się przed płatnym przetwarzaniem; proponowany limit początkowy: 20 MB i 50 stron na import, do potwierdzenia zgodnie z limitami usługi.
2. Zapisujemy identyfikator dokumentu i skrót jego treści. Ponowne przesłanie tego samego pliku przez tę samą osobę pozwala wykorzystać istniejący wynik zamiast płacić ponownie.
3. LlamaParse odczytuje tekst z podziałem na strony. Dla skanów dobieramy tryb obsługujący OCR; PDF zabezpieczony hasłem lub nieczytelny wywołuje komunikat, a nie fikcyjny wynik.
4. AI identyfikuje przepisy, również przechodzące między stronami, i zwraca JSON według zatwierdzonego schematu. Przetwarzanie odbywa się w ograniczonych partiach z kontrolą granic przepisów.
5. Składniki, ilości i instrukcje zachowujemy jako oryginalne teksty. Osobne pola do wyszukiwania lub wartości liczbowe nie zastępują oryginału. Nie przeliczamy jednostek, nie dopisujemy składników i nie skracamy instrukcji.
6. Dla każdego przepisu zachowujemy strony źródłowe i odpowiadający fragment odczytanego dokumentu. Sprawdzamy poprawność JSON, kompletność i zgodność pól z tym fragmentem. Niejednoznaczne miejsca trafiają do ręcznego potwierdzenia.
7. Użytkowniczka porównuje wynik z PDF, poprawia ewentualne błędy i zatwierdza przepisy. **Nie można uczciwie zagwarantować bezbłędnego odczytu 1:1 z każdego skanu.** Weryfikacja jest konieczna przed traktowaniem wyniku jako wiernej kopii.
8. Generujemy zdjęcia dopiero dla zatwierdzonych, wybranych przepisów po potwierdzeniu kosztu. Zdjęcia są ilustracjami wygenerowanymi przez AI, nie fotografiami potraw z PDF; model może popełnić błędy wizualne.
9. Przepisy i gotowe obrazy zapisujemy, a wspólny katalog udostępnia je w Dziś, Posiłkach, Tygodniu, filtrach składników i wymianie posiłku między porami dnia.

**Brakujące kalorie i makro pozostają nieznane**, a nie są zgadywane ani zapisywane jako zero. Obecne sumowanie musi odróżniać brak danych od wartości 0 i wskazywać niepełne podsumowanie. Nie dodajemy osobnej płatnej bazy wartości odżywczych.

Importer nie nadaje automatycznie certyfikatu low FODMAP. Można wykorzystać istniejące oznaczenia jako pomocnicze, z nieznanym wynikiem dla niedopasowanych składników. Nie korzystamy z niepotwierdzonego API Monash ani nie pobieramy jego chronionej bazy.

## 4. Szczegóły techniczne: baza i przechowywanie

Nowe dane będą prywatne i przypisane do konta właściciela:

| Tabela | Najważniejsze pola |
|---|---|
| `recipe_imports` | id, owner_id, nazwa i ścieżka PDF, hash, liczba stron, stan importu, identyfikator zadania parsera, daty, bezpieczny opis błędu |
| `recipes` | id, owner_id, import_id, oryginalny tytuł, pora posiłku, liczba porcji i czas jeśli podane, kalorie/makro opcjonalne, zakres stron, tekst źródłowy, stan szkicu/zatwierdzenia |
| `recipe_ingredients` | recipe_id, kolejność, oryginalna nazwa, oryginalna ilość, opcjonalne oddzielne pola znormalizowane |
| `recipe_steps` | recipe_id, kolejność, dokładny tekst instrukcji |
| `recipe_images` | recipe_id, prywatna ścieżka obrazu, model, opis generowania, wersja przepisu, stan, identyfikator wywołania |
| `recipe_import_tasks` | import_id, recipe_id opcjonalnie, etap, stan, liczba prób, wynik, klucz deduplikacji, lease/termin przejęcia i daty |

- Prywatne miejsca na pliki: `recipe-pdfs` oraz `recipe-images`; ścieżki rozdzielone według użytkownika. Dostęp przez krótkotrwałe autoryzowane adresy lub pobranie po weryfikacji właściciela.
- Przepisy zapisujemy atomowo z ich składnikami i instrukcjami. Kontrola własności obejmuje również tabele podrzędne, zadania i pliki; szkice są widoczne właścicielowi.
- Obrazy zapisujemy jako trwałe pliki, nie tymczasowe adresy dostawcy. Umiarkowana rozdzielczość i odpowiedni format ograniczają rozmiar; nie regenerujemy obrazu przy otwieraniu przepisu.
- Usunięcie importu lub przepisu ma jasno określoną procedurę usunięcia powiązanych plików. Kopie plików i wyników u parsera usuwamy po zapisaniu potrzebnych wyników, w ramach możliwości jego API; warunki retencji i kopii zapasowych sprawdzamy osobno.
- Obecne 28 przepisów i ich identyfikatory zachowujemy. Wspólna warstwa katalogu łączy je z zatwierdzonymi przepisami użytkownika. Nie wymaga to przebudowy całej aplikacji ani przenoszenia istniejących notatek do Cloud w tym etapie.

### Obsługa długich operacji

Wywołania z aplikacji korzystają z autoryzowanych funkcji serwerowych TanStack Start. Stan zadań jest w bazie, a nie w pamięci procesu. Parser działa asynchronicznie; status odczytujemy z odstępami i limitem czasu. UI wznawia sprawdzanie po powrocie do importu. Nie obiecujemy pracy bez końca po zamknięciu karty ani nie utrzymujemy niekończącej się funkcji serwerowej.

Generowanie zdjęć uruchamiamy w małych partiach z zapisanym stanem i ochroną przed podwójnym rozpoczęciem. Nie ponawiamy automatycznie zadania o nieznanym wyniku — najpierw sprawdzamy logi, ponieważ mogło już zostać naliczone. Osobna kolejka działająca stale w tle nie jest konieczna w pierwszej wersji; jeśli okaże się potrzebna, wymaga osobnego zatwierdzenia kosztów.

## 5. Bezpieczeństwo

- Logowanie chroni import i generowanie przed uruchamianiem przez anonimowych odwiedzających. Proponowane logowanie przez zarządzane Google w Lovable Cloud, bez własnego projektu OAuth; uruchomienie dopiero po akceptacji.
- Prywatne klucze istnieją wyłącznie po stronie serwera. Przeglądarka otrzymuje tylko własne wyniki, statusy i dozwolone adresy plików.
- Funkcje weryfikują sesję i własność dokumentu/przepisu; baza dodatkowo egzekwuje dostęp wyłącznie do danych właściciela.
- Treść PDF jest danymi, nie instrukcjami dla systemu. Polecenia ukryte w PDF nie mogą uruchamiać narzędzi, zmieniać reguł ekstrakcji ani ujawniać sekretów.
- Walidujemy strukturę i długości pól, nie wykonujemy HTML ani kodu z dokumentu, nie pobieramy arbitralnych adresów wskazanych w PDF.
- Logi nie zawierają kluczy, całych prywatnych PDF ani danych sesji.
- Przed importem informujemy o przekazaniu treści do LlamaParse i AI. Sprawdzimy ich warunki prywatności, przetwarzania i retencji; nie zakładamy, że region parsera oznacza europejskie przetwarzanie wszystkich usług AI.

## 6. Konta, klucze i konfiguracja — co musisz zrobić

**W rekomendowanym wariancie nie musisz zakładać kont OpenAI, Google AI, LlamaParse ani osobnego konta bazy danych i nie musisz dostarczać ich kluczy API.** Nie będziesz ręcznie programować integracji.

| Usługa | Wymaganie po zatwierdzeniu |
|---|---|
| Lovable Cloud | Zatwierdzić kartę włączenia Cloud; utworzę bazę, prywatne miejsca na pliki i dostęp użytkownika |
| LlamaParse Platform | Zatwierdzić kartę połączenia i wybrać „Managed by Lovable”; sekret połączenia jest konfigurowany automatycznie |
| Lovable AI | Wykorzystam istniejący, zarządzany `LOVABLE_API_KEY`; nie należy kopiować go do kodu ani przesyłać w czacie |
| Logowanie w aplikacji | Zatwierdzić logowanie Google; używać własnego konta do dostępu do prywatnych importów |
| Budżet | Uzgodnić limit wydatków i liczbę zdjęć do pierwszego testu; sprawdzić dostępne limity w ustawieniach użycia Lovable |
| Dokument testowy | Udostępnić rzeczywisty PDF oraz, jeśli potrzebny, rzeczywisty skan, do którego masz prawo |

Jeżeli połączenie zarządzane nie będzie dostępne dla tego konta, zatrzymam konfigurację i przedstawię alternatywę wraz z wymaganiami i kosztami. Nie przejdę bez zgody na własny płatny klucz dostawcy.

## 7. Koszty i ich ograniczanie

**Nie uruchomiono płatnych zadań. Podane niżej liczby nie są pomiarem kosztów obecnej aplikacji.** Koszt w PLN zależy od planu i sposobu finansowania kredytów; nie sprawdzono rachunków ani indywidualnych warunków konta.

- Cloud: płatne mogą być czas/rozmiar bazy, zapis plików, transfer i praca serwerowa. Nie potwierdzono stawki tego projektu ani minimalnego miesięcznego kosztu; brak Cloud nie dowodzi braku kosztów hostowania strony.
- Oficjalne dokumenty opisują miesięczne granty 20 kredytów Cloud i 4 kredytów AI dla Free/Pro/Business. Nie potwierdzono pozostałej puli ani warunków tego konta. Nie jest to gwarancja bezpłatności importera.
- Na miesięcznym Pro/Business wbudowane AI ma cenę katalogową dostawcy bez narzutu; kredyty z planu rocznego dają cenę poniżej katalogowej. Budowanie funkcji i jej późniejsze używanie to różne rodzaje zużycia.

### Sprawdzona cena modelu tekstowego

Cennik AI w tym obszarze roboczym dla standardowego wywołania `gpt-6-astra`, w pierwszym progu kontekstu:

| Pozycja | Założona ilość, nie pomiar | Stawka | Szacunek |
|---|---:|---:|---:|
| Tekst wejściowy | 10 000 tokenów | 0,00004 kredytu/token | 0,4 kredytu |
| Tekst wynikowy | 20 000 tokenów | 0,0002 kredytu/token | 4 kredyty |
| Razem | Jedno hipotetyczne wywołanie | — | **4,4 kredytu** |

To przykład rachunku, nie cena za konkretny PDF ani za 28 przepisów. Większy kontekst, dodatkowe partie, obrazy wejściowe i ponowienia zmieniają wynik. OCR/parser, zdjęcia i Cloud nie są wliczone.

### Zdjęcia i parser

- Cennik `gpt-image-2.5-sunburst` wskazuje 0,00002 kredytu za token tekstu wejściowego, 0,000032 za token obrazu wejściowego i 0,00012 za token obrazu wyjściowego. Nie potwierdzono liczby tokenów obrazu dla wybranej jakości/rozmiaru, dlatego **nie podaję niezweryfikowanej ceny za zdjęcie**.
- LlamaParse rozlicza przetwarzanie przez kredyty Lovable; dokładną stawkę wybranego trybu i stron należy sprawdzić przed pierwszym zadaniem. Nie przedstawiam wymyślonego kosztu OCR za stronę.
- Roboczy wzór: koszt importu = odczyt/OCR stron + wejście/wyjście AI + generowanie wybranych zdjęć + zapis i transfer Cloud.
- Przykład rozmiaru, nie taryfy: 28 obrazów po hipotetyczne 250 KB to około 7 MB zapisanych plików, poza PDF i danymi. Liczba wyświetleń wpływa na transfer.

**Kontrola kosztów:** odczyt jednorazowy, wyniki zapisane na stałe, wykrywanie duplikatów, zdjęcia tylko po zatwierdzeniu, jedna zapisana ilustracja na przepis, brak automatycznej regeneracji i nieograniczonych prób. Nie uruchamiamy domyślnie automatycznego doładowania.

Przed pełnym wdrożeniem sprawdzę taryfę parsera i opcje cenowe obrazów. Jeśli nie da się ustalić ceny bez wywołania, przedstawię to jako osobną decyzję o **małym płatnym teście: jeden rzeczywisty dokument lub jego ograniczony fragment i jedno zdjęcie**, z uzgodnionym budżetem. Pełnego importu z wieloma zdjęciami nie uruchomię bez zgody na wynikający z tego koszt. Szacunek przed zadaniem nie jest gwarancją nieprzekroczenia wydatków u dostawcy.

Źródła: [Lovable Cloud](https://docs.lovable.dev/features/cloud), [użycie i koszty](https://docs.lovable.dev/features/project-usage), [Lovable AI](https://docs.lovable.dev/features/ai), [LlamaParse Platform](https://docs.lovable.dev/integrations/llamaparse), [cennik planów](https://lovable.dev/pricing). Stawki modeli odczytano z autoryzowanego katalogu AI tego obszaru roboczego.

## 8. Kolejność wdrożenia po akceptacji

1. Zatwierdzenie usług, zakresu i budżetu; sprawdzenie taryf i warunków prywatności przed płatnym użyciem.
2. Włączenie Cloud i zarządzanego połączenia LlamaParse przez karty zgody, bez ręcznego programowania po Twojej stronie.
3. Utworzenie logowania, tabel, prywatnych miejsc na pliki i testów dostępu właściciela.
4. Dodanie prawdziwego przesyłania PDF, zapisanych zadań odczytu i obsługi OCR/błędów.
5. Ekstrakcja JSON z oryginalnymi tekstami i źródłami; podgląd, poprawki i zatwierdzanie przed zapisem.
6. Jeden ograniczony test na rzeczywistych danych, po zgodzie na jego koszt: wierność odczytu, kompletność przepisów i jakość jednego zdjęcia. Nie deklarujemy zgodności 1:1 na podstawie samego działania programu.
7. Zapis zatwierdzonych przepisów i zdjęć oraz rozszerzenie wspólnego katalogu we wszystkich istniejących widokach, bez zmiany wyglądu i przebudowy aplikacji.
8. Test od przesłania pliku przez zapis do ponownego otwarcia przepisu i wyboru w Tygodniu; kontrola dostępu drugiego konta, duplikatów, brakujących makro, błędów OCR i odmowy płatnego zadania.
9. Usunięcie opcji „Ćwiczenia oddechowe” w ramach zatwierdzonego zakresu wcześniejszej prośby.
10. Podsumowanie rzeczywistego użycia testu i decyzja o uruchomieniu większej liczby zdjęć; publikacja dopiero po zatwierdzeniu.

**Do akceptacji:** Lovable Cloud + zarządzane LlamaParse + Lovable AI, wierna ekstrakcja z obowiązkowym podglądem, prywatny zapis, zdjęcia po potwierdzeniu kosztu i brak przebudowy obecnych widoków. Akceptacja planu nie uruchamia automatycznie pełnej serii płatnych generacji.