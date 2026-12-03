# Poprawki płac i prowizja Glovo — projekt

Data: 2026-12-03
Status: zatwierdzony

## Cel

Cztery poprawki w panelu: wyrównać wysokość dni w kalendarzu wypłat, pokazywać godziny zmiany jako `12:00 - 21:00`, skrócić etykietę pola pracownika do `Pracownik` oraz pozwolić ustawić prowizję Glovo, która jest używana we wszystkich utargach.

## Zakres

W zakresie:
- kalendarze dat w kalkulatorze **Wynagrodzenia** na `index.html` i `admin.html` — dni bez zmiany dostają przygaszoną kropkę-placeholder;
- tabela **Podsumowanie** w wynagrodzeniach — format `12:00 - 21:00` zamiast `12:00,21:00`;
- etykieta `Wybierz pracownika` → `Pracownik` w obu kalkulatorach;
- pole **Prowizja Glovo** w ustawieniach strony **Opłaty**, domyślnie 30%, zapis w `database/settings.json`;
- użycie tej stawki w `analytics.js`, `revenue.js` i walidacji gotówki w generatorze.

Poza zakresem:
- zmiana kształtu plików raportów;
- placeholdery w kalendarzach innych niż wynagrodzenia;
- formatowanie godzin w tooltipie zmian na stronie Utargi;
- nowy rodzaj zobowiązania w Opłatach;
- zmiana wzoru obliczeń — Utarg już jest netto.

## Decyzje

- Prowizja jest procentem `0–100` zapisanym jako `glovoCommissionPercent` w `settings.json`; UI pokazuje `%`, a obliczenia dzielą przez 100.
- `revenue.js` przyjmuje stawkę parametrem z domyślnym `0.3`; `analytics.processReports(reports, { glovoCommissionPercent })` przekazuje ją do wszystkich obliczeń dnia.
- Po zapisie ustawień admin przelicza `processedData` z `statsData` i odświeża widok, więc nowa prowizja działa od razu.
- Generator ładuje ustawienia i używa stawki w walidacji ujemnej gotówki; przy braku odczytu zostaje domyślne 30%, a istniejący mechanizm zgłasza błąd odczytu.
- Kalendarz dostaje flagę `placeholder` przez `setDateMarkers`, ustawianą tylko dla pól w kalkulatorze wynagrodzeń.
- Placeholder zajmuje ten sam slot wysokości co pill godzin, ale jest małą kropką z `color-mix()`, nie pill.
- Zmienia się tylko `<label>`; podpowiedź w pustym dropdownie zostaje `Wybierz pracownika`.

## Obliczenia

Dla każdego raportu:

```
glovoNet = glovoGross * (1 - stawka)
utargNetto = revenue - (glovoGross - glovoNet)
gotówka = utargNetto - karty - glovoNet
```

Przykład przy 30%: karty 100, Glovo 100, `revenue` 200 → Utarg 170, Glovo 70, Gotówka 0. Zmiana stawki zmienia tylko wynik, nie wzór.

## Pliki

- `js/services/revenue.js` — parametr stawki w funkcjach;
- `js/services/analytics.js` — przekazanie stawki do obliczeń dnia;
- `js/services/settings.js` — normalizacja `glovoCommissionPercent`;
- `js/ui/adminPayments.js` — pole w Opłatach, walidacja, zapis;
- `js/admin.js` — przekazanie stawki i przeliczenie po zapisie;
- `js/main.js` — odczyt ustawień i stawka w walidacji gotówki;
- `js/ui/payrollCalculator.js` — placeholder kalendarza i format godzin;
- `js/ui/components/customCalendar.js` — opcja placeholdera;
- `js/ui/components/customControls.js` — przekazanie flagi;
- `js/utils.js` — formatter zakresu godzin;
- `css/components/custom-controls.css` — kropka i wyrównanie;
- `css/admin/payments.css` — układ dwóch pól ustawień;
- `database/settings.json` — domyślne 30%;
- `index.html`, `admin.html` — etykiety i wersje skryptów.

## Weryfikacja

- Asercje `node --input-type=module -e` dla `revenue.js` i `analytics.js`: 30% daje 170 z 100 + 100, 25% daje 175.
- `node dev-server.js`, `admin.html` → **Utargi**: kafelki i tabela pokazują wartości netto; po zmianie prowizji i zapisie kwoty zmieniają się bez przeładowania.
- `admin.html` i `index.html` → **Wynagrodzenia**: dni bez godzin mają kropkę i tę samą wysokość co dni z godzinami; tabela pokazuje `12:00 - 21:00`; etykieta to `Pracownik`.
- Układ mobilny 390 px i 440 px oraz desktop dla Opłat i kalendarza.
