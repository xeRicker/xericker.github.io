# Wypłaty ekipy — naliczanie bieżącego okresu

Data: 2026-11-30
Status: do akceptacji

## Cel

Pokazać na stronie głównej admina, ile każdy pracownik uzbierał na najbliższą wypłatę, za jaki okres i kiedy jest wypłata. Konfiguracja per osoba w zakładce **Ekipa**. Zakładka **Wynagrodzenia** pozostaje bez zmian.

## Zakres

W zakresie:
- stawka godzinowa, początek i koniec okresu rozliczeniowego, dzień wypłaty;
- włącznik wypłaty per osoba (szef może mieć wyłączone);
- naliczanie z raportów obecnych w statystykach (`statsData`);
- podgląd narastającej kwoty w karcie **Opłaty** na stronie głównej.

Poza zakresem:
- oznaczanie wypłaty jako zapłaconej i historia wypłat;
- zmiany w kalkulatorze **Wynagrodzenia** (stawka nadal 30 zł/h, pole edytowalne);
- automatyczne tworzenie zobowiązań w zakładce **Opłaty**.

## Dane

`database/employees.json`, nowe pole przy pracowniku:

```json
"payroll": {
  "enabled": true,
  "rate": 30,
  "periodStartDay": 21,
  "periodEndDay": 20,
  "paydayDay": 20
}
```

Domyślnie dla nowych osób: `enabled: false`, `rate: 0`, `periodStartDay: 21`, `periodEndDay: 20`, `paydayDay: 20`.
Dni spoza długości miesiąca są przycinane do ostatniego dnia miesiąca (`31` w lutym = `28/29`).

Konfiguracja startowa:
- Sebastian Mąsior — 30 zł/h, okres 21–20, wypłata 20;
- Kacper Jarnot — 30 zł/h, okres 1–koniec miesiąca (`periodEndDay: 31`), wypłata 10;
- Paweł Komendera — wypłata wyłączona.

## Obliczenia

Dla każdej osoby z `payroll.enabled`:

1. Wyznacz okres rozliczeniowy, którego najbliższa wypłata przypada jako pierwsza od dziś (dziś włącznie).
2. Wypłata za okres to pierwsze wystąpienie `paydayDay` w dniu zakończenia okresu lub później.
3. Godziny z raportów w zakresie dat okresu (włącznie), dopasowane po `employee.id`.
4. Kwota = godziny × `rate`.

Dzięki temu w dniach przed wypłatą karta pokazuje kwotę za okres, który właśnie się rozlicza, a nie puste naliczenie nowego okresu. Po dniu wypłaty przechodzi na kolejny okres.

## Interfejs

### Ekipa

- Wiersz osoby pokazuje pod nazwiskiem stan wypłaty: `30,00 zł/h · 21–20 · wypłata 20` albo `Wypłata wyłączona`.
- Nowa akcja w wierszu otwiera dialog: włącznik, stawka, początek okresu, koniec okresu, dzień wypłaty.
- Zapis trafia do `employees.json` razem z resztą listy ekipy.

### Opłaty na stronie głównej

W istniejącej karcie **Opłaty** pojawia się blok **Wypłaty** nad przypomnieniami o płatnościach. Każdy wiersz:

```
Sebastian M.        1 240,00 zł
41,3 h · 21.11–20.12 · wypłata 20.12 (za 20 dni)
```

Blok jest ukryty, gdy nikt nie ma włączonej wypłaty. Pozostała treść karty Opłaty działa bez zmian.

### Ostrzeżenia

- wypłata dziś — `Wypłata dziś`;
- wypłata w ciągu 3 dni — `Wypłata za X dni`;
- brak stawki lub niepoprawne dni — `Uzupełnij ustawienia wypłaty`;
- brak godzin w okresie — `Brak godzin w okresie`.
- brak stanu „zapłacone”, więc nie ma ostrzeżenia o zaległości.

## Pliki

- `js/services/employees.js` — normalizacja `payroll`;
- `js/services/payroll.js` — okresy, wypłata, naliczenia, ostrzeżenia;
- `js/ui/components/payrollEditDialog.js` — dialog konfiguracji;
- `js/ui/adminEmployees.js` — akcja w wierszu, zapis, `onSaved`;
- `js/admin.js` — przekazanie podsumowań do karty Opłaty;
- `js/ui/adminRender.js` — blok **Wypłaty**;
- `css/admin/employees.css` — dialog i stan w wierszu;
- `css/admin/payments.css` — blok wypłat w karcie Opłaty;
- `database/employees.json` — konfiguracja startowa.

## Weryfikacja

- `node dev-server.js`, wejście na `admin.html`;
- Ekipa: ustawienie i zapis wypłaty, przełączenie włącznika, odświeżenie po zapisie;
- strona główna: kwoty i godziny zgodne z raportami, poprawny okres i dzień wypłaty;
- `index.html` → **Wynagrodzenia**: nadal domyślne 30 zł/h i brak podpięcia do konfiguracji;
- widok mobilny Ekipy i karty Opłaty.
