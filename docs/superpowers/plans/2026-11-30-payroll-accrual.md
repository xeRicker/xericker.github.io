# Wypłaty ekipy — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dodać per-osobową konfigurację wypłaty w Ekipie i pokazać naliczenie na najbliższą wypłatę w karcie Opłaty na stronie głównej admina.

**Architecture:** Konfiguracja trafia do `employees.json` jako `payroll`. Nowy `services/payroll.js` liczy okres, dzień wypłaty, godziny i kwotę z przekazanych raportów. Ekipa edytuje konfigurację przez dedykowany dialog, a strona główna renderuje blok wypłat wewnątrz istniejącej karty Opłaty.

**Tech Stack:** Vanilla JS ES modules, statyczny HTML/CSS, bez runnera testów. Weryfikacja przez `node --input-type=module -e` dla czystej logiki i przez `node dev-server.js` + przeglądarkę dla UI.

**Spec:** `docs/superpowers/specs/2026-11-30-payroll-accrual-design.md`

## Global Constraints

- Bez natywnych `alert/confirm/prompt` oraz `select/date/time`; dialog przez `dialogService` lub wzorzec `paymentEditDialog`, kontrolki przez `enhanceCustomControls()`.
- Bez surowych kolorów poza `css/theme/palette.css`; używać istniejących tokenów i `color-mix()`.
- Bez komentarzy w kodzie; istniejące komentarze w dotykanych liniach usunąć.
- Bez pustych ani log-only `catch`; każdy błąd pokazuje notice/dialog albo jest ponownie rzucony.
- Bez nowych zależności; nie zmieniać kalkulatora **Wynagrodzenia** ani domyślnej stawki 30 zł/h.
- Nazwy pól i funkcji po angielsku, komunikaty po polsku.
- Wszystkie moduły importowane z parametrem `?v=`; przy zmianie pliku podbić wersję we wszystkich importerach.
- Nie commitować istniejących, niepowiązanych zmian w `js/admin.js`, `js/ui/adminRender.js` i pozostałych plikach z brudnego working tree.

## Review Focus

- Okres 21–20 przechodzący przez granicę roku i krótkie miesiące; `31` w lutym musi przyciąć się do ostatniego dnia.
- Dzień wypłaty wcześniejszy niż koniec okresu (Kacper: 1–31, wypłata 10); przed 10. karta pokazuje poprzedni okres, po 10. nowy.
- Włączona wypłata bez stawki albo bez godzin; zamiast `0 zł`/`NaN` ma być ostrzeżenie.
- Raporty z punktów `stats: false` i archiwalnych nie mogą wchodzić do naliczenia; źródłem jest `statsData`.
- Klucze pracowników w starych raportach inne niż `employee.id`; mają być pominięte bez błędu, nie doliczone do innej osoby.

---

### Task 1: Usługa wypłat i normalizacja katalogu

**Files:**
- Create: `js/services/payroll.js`
- Modify: `js/services/employees.js`
- Test: throwaway `node --input-type=module -e` (bez pliku testowego)

**Interfaces:**
- Produces: `DEFAULT_PAYROLL`, `normalizePayroll(input)`, `getPayrollSchedule(payroll, reference)`, `summarizePayroll(employee, reports, reference)`, `buildPayrollSummaries(employeeCatalog, reports, reference)`.
- `normalizePayroll` returns `{ enabled, rate, periodStartDay, periodEndDay, paydayDay }`.
- `getPayrollSchedule` returns `{ periodStart: Date, periodEnd: Date, payday: Date, daysUntilPayday: number }`.
- `summarizePayroll` returns `{ employeeId, employeeName, rate, hours, amount, periodStart, periodEnd, payday, daysUntilPayday, isConfigured, warning }`.
- `warning` to `null` albo `{ tone: 'negative' | 'watch' | 'muted', label: string }`.
- `normalizeEmployeeCatalog` dopisuje `payroll` do każdego pracownika.

- [ ] **Step 1: Napisz asercje i sprawdź, że nie przechodzą**

Run:

```powershell
node --input-type=module -e "import assert from 'node:assert/strict'; import { normalizePayroll, getPayrollSchedule, summarizePayroll, buildPayrollSummaries } from './js/services/payroll.js'; const p = normalizePayroll({ enabled: true, rate: 30, periodStartDay: 21, periodEndDay: 20, paydayDay: 20 }); const s = getPayrollSchedule(p, new Date(2026, 10, 30)); assert.equal(s.periodStart.getMonth(), 10); assert.equal(s.periodStart.getDate(), 21); assert.equal(s.periodEnd.getMonth(), 11); assert.equal(s.periodEnd.getDate(), 20); assert.equal(s.payday.getMonth(), 11); assert.equal(s.payday.getDate(), 20); assert.equal(s.daysUntilPayday, 20); const k = normalizePayroll({ enabled: true, rate: 30, periodStartDay: 1, periodEndDay: 31, paydayDay: 10 }); const ks = getPayrollSchedule(k, new Date(2026, 11, 5)); assert.equal(ks.periodStart.getMonth(), 10); assert.equal(ks.periodEnd.getMonth(), 10); assert.equal(ks.payday.getMonth(), 11); assert.equal(ks.payday.getDate(), 10); assert.equal(ks.daysUntilPayday, 5); const feb = getPayrollSchedule(k, new Date(2027, 2, 1)); assert.equal(feb.periodEnd.getMonth(), 1); assert.equal(feb.periodEnd.getDate(), 28); const emp = { id: 'sebastian.mąsior', shortName: 'Sebastian M.', payroll: p }; const reports = [{ date: '21.11.2026', employees: { 'sebastian.mąsior': '10:00-18:00' } }, { date: '30.11.2026', employees: { 'sebastian.mąsior': '09:00-13:30' } }, { date: '21.12.2026', employees: { 'sebastian.mąsior': '10:00-18:00' } }]; const sum = summarizePayroll(emp, reports, new Date(2026, 10, 30)); assert.equal(sum.hours, 12.5); assert.equal(sum.amount, 375); assert.equal(sum.warning, null); const noRate = summarizePayroll({ ...emp, payroll: { ...p, rate: 0 } }, reports, new Date(2026, 10, 30)); assert.equal(noRate.warning.tone, 'watch'); assert.equal(noRate.warning.label, 'Uzupełnij ustawienia wypłaty'); const noHours = summarizePayroll(emp, [], new Date(2026, 10, 30)); assert.equal(noHours.warning.tone, 'muted'); const paydayToday = summarizePayroll(emp, reports, new Date(2026, 11, 20)); assert.equal(paydayToday.warning.tone, 'negative'); const legacy = summarizePayroll(emp, [{ date: '22.11.2026', employees: { Sebastian: '08:00-16:00' } }], new Date(2026, 10, 30)); assert.equal(legacy.hours, 0); const catalog = { employees: [emp, { id: 'pawel.komendera', shortName: 'Paweł K.', payroll: { ...p, enabled: false } }, { id: 'kacper.jarnot', shortName: 'Kacper J.', payroll: k }] }; assert.equal(buildPayrollSummaries(catalog, reports, new Date(2026, 10, 30)).length, 2);"
```

Expected: FAIL, `ERR_MODULE_NOT_FOUND` dla `js/services/payroll.js`.

- [ ] **Step 2: Zaimplementuj `js/services/payroll.js`**

Wymagane eksporty:

```js
export const DEFAULT_PAYROLL = { enabled: false, rate: 0, periodStartDay: 21, periodEndDay: 20, paydayDay: 20 };
export function normalizePayroll(input = {}) {}
export function getPayrollSchedule(payroll, reference = new Date()) {}
export function summarizePayroll(employee, reports, reference = new Date()) {}
export function buildPayrollSummaries(employeeCatalog, reports, reference = new Date()) {}
```

Algorytm okresu:

- `normalizePayroll` przycina dni do `1..31` i `rate` do `>= 0`.
- Dla miesiąca `(year, month)` początek to `periodStartDay`; koniec to `periodEndDay` w tym samym miesiącu, a gdy `periodStartDay > periodEndDay` — w następnym. Dzień przycinaj do długości miesiąca.
- Wypłata to pierwsze wystąpienie `paydayDay` w dniu końca okresu lub później (jeśli wypada przed końcem, przesuń na następny miesiąc).
- Szukaj okresów dla offsetów `-1, 0, +1` względem miesiąca `reference`, odrzuć wypłaty przed dzisiejszym dniem, wybierz najwcześniejszą. To wiąże pokazywany okres z najbliższą wypłatą.
- Godziny licz `calculateHours(report.employees[employee.id])` tylko dla `report.date` w `periodStart..periodEnd` (włącznie) i tylko po dokładnym `employee.id`.
- Ostrzeżenia: brak stawki → `{ tone: 'watch', label: 'Uzupełnij ustawienia wypłaty' }`; `hours <= 0` → `{ tone: 'muted', label: 'Brak godzin w okresie' }`; `daysUntilPayday === 0` → `{ tone: 'negative', label: 'Wypłata dziś' }`; `1..3` → `{ tone: 'watch', label: 'Wypłata za X dni' }` (odmiana: 1 = `dzień`, reszta = `dni`).

- [ ] **Step 3: Podłącz normalizację w `js/services/employees.js`**

Zaimportuj `normalizePayroll` z `./payroll.js?v=1`, dodaj `payroll: normalizePayroll(employee.payroll)` w obiekcie zwracanym przez `normalizeEmployeeCatalog`. Nie zmieniaj `DEFAULT_EMPLOYEES` ani logiki `enabled`.

- [ ] **Step 4: Uruchom asercje ponownie**

Run: ta sama komenda co w Step 1.
Expected: PASS, brak wyjątku.

- [ ] **Step 5: Commit**

```powershell
git add js/services/payroll.js js/services/employees.js
git commit -m "feat: add employee payroll calculation service"
```

---

### Task 2: Konfiguracja wypłaty w Ekipie

**Files:**
- Create: `js/ui/components/payrollEditDialog.js`
- Modify: `js/ui/adminEmployees.js`
- Modify: `js/admin.js` (import wersji + `onSaved`)
- Modify: `js/main.js` (import wersji `employees.js`)
- Modify: `css/admin/employees.css`
- Modify: `style.css` (wersja `employees.css`)

**Interfaces:**
- Consumes: `normalizePayroll` z Task 1.
- Produces: `openPayrollEditDialog(employee) -> Promise<payroll | null>`.
- Produces: `adminEmployees.onSaved(catalog)` wywoływane po udanym zapisie.
- Wiersz Ekipy ma akcję `data-action="payroll"` i podpis stanu wypłaty.

- [ ] **Step 1: Sprawdź stan wyjściowy**

Run:

```powershell
Select-String -Path js/ui/adminEmployees.js -Pattern 'data-action="payroll"'
```

Expected: brak wyników.

- [ ] **Step 2: Dodaj dialog `js/ui/components/payrollEditDialog.js`**

Wzoruj się na `paymentEditDialog.js`: własny layer `payrollDialogLayer`, klasa `custom-dialog payroll-dialog`, `enhanceCustomControls(dialog)`, zamykanie po `Anuluj`, `Escape` i kliknięciu w tło.

Pola formularza:
- przełącznik `state-switch state-switch--labelled` z tekstem `Naliczaj wypłatę`,
- `rate` (tekst, `inputmode="decimal"`, `PLN/h`),
- `periodStartDay`, `periodEndDay`, `paydayDay` (tekst, `inputmode="numeric"`, zakres 1–31).

Przy wyłączonej wypłacie pola są `disabled`. Po włączeniu — aktywne. Zapis waliduje: przy `enabled` wymagane `rate > 0`; dni muszą być liczbami 1–31. Błąd pokazuje `dialogService.warning`. Zwraca `normalizePayroll(...)` albo `null`.

- [ ] **Step 3: Rozszerz `js/ui/adminEmployees.js`**

- Import `openPayrollEditDialog` z `./components/payrollEditDialog.js?v=1` i `normalizePayroll` z `../services/payroll.js?v=1`.
- W konstruktorze dodaj `this.onSaved = null`.
- W `renderEmployee` pod nazwiskiem dodaj:

```html
<span class="admin-employee-payroll ${payroll.enabled ? 'is-on' : 'is-off'}">30,00 zł/h · 21–20 · wypłata 20</span>
```

Dla wyłączonej: `Wypłata wyłączona`. Sformatuj stawkę przez `formatMoney` (import z `utils.js`).
- Dodaj akcję w `admin-row-actions`:

```html
<button class="icon-action" type="button" data-action="payroll" title="Ustawienia wypłaty">${renderMaterialIcon('badge')}</button>
```

- W `handleClick`, dla `payroll`: otwórz dialog, przy wyniku różnym od `null` ustaw `employee.payroll`, `markDirty()` i `render()`.
- Po udanym zapisie w `save()` wywołaj `this.onSaved?.(this.catalog)`.

- [ ] **Step 4: Podłącz odświeżenie w `js/admin.js`**

Po `await adminEmployees.init(...)` dodaj:

```js
adminEmployees.onSaved = catalog => {
    employeeCatalog = catalog;
    updateView();
};
```

Podbij importy: `employees.js?v=169`, `adminEmployees.js?v=174`. W `js/main.js` podbij `employees.js?v=169`. W `js/ui/adminRender.js` zmień import `employees.js` na `employees.js?v=169`.

- [ ] **Step 5: Dodaj style w `css/admin/employees.css` i podbij `style.css`**

Style dla `.payroll-dialog`, `.payroll-dialog__body` (siatka 3 kolumn, 1 kolumna poniżej 600px), `.payroll-dialog__field`, `.payroll-dialog__toggle` oraz `.admin-employee-payroll` (drobny tekst pod nazwiskiem, `is-on`/`is-off`). Tylko tokeny z `palette.css`. W `style.css` podbij `employees.css?v=67`.

- [ ] **Step 6: Weryfikacja w przeglądarce**

Run: `node dev-server.js` (osobny terminal), otwórz `http://localhost:8080/admin.html`, wejdź w **Ekipa**.

Sprawdź:
- nowa ikona wypłaty otwiera dialog;
- Sebastian: 30, 21, 20, 20 — po zapisie wiersz pokazuje `30,00 zł/h · 21–20 · wypłata 20`;
- wyłączenie wypłaty zmienia podpis na `Wypłata wyłączona`;
- `Zapisz` zapisuje `database/employees.json` i odświeża panel bez błędu;
- na szerokości mobilnej akcje wiersza się zawijają, nic nie wychodzi poza kartę.

- [ ] **Step 7: Commit**

```powershell
git add js/ui/components/payrollEditDialog.js js/ui/adminEmployees.js js/main.js css/admin/employees.css style.css
git add -p js/admin.js
git commit -m "feat: configure employee payroll in team panel"
```

Jeśli `git add -p` nie pozwala rozdzielić istniejących zmian w `js/admin.js`, przerwij commit i zgłoś to zamiast stage'ować cudze zmiany.

---

### Task 3: Blok Wypłaty w karcie Opłaty

**Files:**
- Create: `js/ui/payrollReminder.js`
- Modify: `js/ui/adminRender.js`
- Modify: `js/admin.js`
- Modify: `css/admin/payments.css`
- Modify: `style.css` (wersja `payments.css`)

**Interfaces:**
- Consumes: `buildPayrollSummaries` z Task 1.
- Produces: `buildPayrollReminderHtml(summaries) -> string`.
- `adminRender.renderPaymentsReminder(container, { summary, upcoming, revenueTotal, itemCount, payrollSummaries })`.

- [ ] **Step 1: Sprawdź stan wyjściowy**

Run:

```powershell
Select-String -Path js/admin.js -Pattern 'buildPayrollSummaries|payrollSummaries'
```

Expected: brak wyników.

- [ ] **Step 2: Dodaj `js/ui/payrollReminder.js`**

Funkcja `buildPayrollReminderHtml(summaries)` zwraca `''` dla pustej listy. W przeciwnym razie:

```html
<div class="payroll-reminder">
    <div class="section-heading">
        <h3><span class="material-symbols-rounded" aria-hidden="true">badge</span> Wypłaty</h3>
        <p>Naliczenia na najbliższą wypłatę</p>
    </div>
    <div class="payroll-reminder__list">...</div>
</div>
```

Każdy wiersz: nazwa (`employeeName`), `X h · dd.mm–dd.mm`, kwota `formatMoney(amount)` (albo `—` gdy `!isConfigured`), termin wypłaty. Gdy jest `warning`, pokaż jego `label` jako główny tekst i `termin dd.mm` jako drugi; bez warninga pokaż `Wypłata dd.mm` i `za X dni`. Klasa tonu: `is-negative`, `is-watch`, `is-muted`.

Wszystkie wartości przez `escapeHtml`. Rok dopisuj w zakresie okresu tylko gdy początek i koniec są w różnych latach.

- [ ] **Step 3: Wbuduj blok w `js/ui/adminRender.js`**

Import `buildPayrollReminderHtml` z `./payrollReminder.js?v=1`. W `renderPaymentsReminder` dodaj `payrollSummaries = []` do destrukturyzacji i `const payrollHtml = buildPayrollReminderHtml(payrollSummaries);`. Wstaw `${payrollHtml}` po `section-heading` w każdym z trzech wariantów karty (brak opłat, wszystko zapłacone, otwarte zobowiązania). Gdy blok jest pusty, wygląd karty ma pozostać bez zmian.

- [ ] **Step 4: Podłącz dane w `js/admin.js`**

Zaimportuj `buildPayrollSummaries` z `./services/payroll.js?v=1`. W `renderPaymentsReminder` po `const reference = new Date();` dodaj:

```js
const payrollSummaries = buildPayrollSummaries(employeeCatalog, statsData, reference);
```

Przekaż `payrollSummaries` do `adminRender.renderPaymentsReminder`. Podbij import `adminRender.js?v=181`.

- [ ] **Step 5: Dodaj style i podbij wersję**

W `css/admin/payments.css` dodaj `.payroll-reminder`, `.payroll-reminder__list`, `.payroll-reminder__row`, `.payroll-reminder__person`, `.payroll-reminder__amount`, `.payroll-reminder__due` z wariantami `is-negative`/`is-watch`/`is-muted` oraz układ mobilny (jedna kolumna poniżej 760px). W `style.css` podbij `payments.css?v=10`.

- [ ] **Step 6: Weryfikacja w przeglądarce**

Uruchom `node dev-server.js`, otwórz `admin.html` na koncie z zapisanymi wypłatami.

Sprawdź:
- w karcie **Opłaty** jest blok **Wypłaty** z Sebastianem i Kacprem, bez Pawła;
- kwota = godziny z raportów × 30; godziny pokrywają się z kalkulatorem dla tego samego okresu;
- przed 10. grudnia Kacper pokazuje okres listopadowy i `Wypłata 10.12`; po 10. grudnia przechodzi na grudniowy;
- Sebastian 30 listopada pokazuje `21.11–20.12` i `Wypłata 20.12`;
- brak wypłat nie psuje istniejącej karty Opłaty; komunikaty o zobowiązaniach nadal działają;
- przy `stats: false` dla punktu jego godziny nie są doliczane (porównaj sumę z listą raportów);
- widok mobilny karty jest czytelny.

- [ ] **Step 7: Commit**

```powershell
git add js/ui/payrollReminder.js css/admin/payments.css style.css
git add -p js/ui/adminRender.js js/admin.js
git commit -m "feat: show payroll accrual on admin dashboard"
```

Jeśli nie da się rozdzielić istniejących zmian, przerwij commit i zgłoś.

---

### Task 4: Konfiguracja startowa i weryfikacja końcowa

**Files:**
- Modify: `database/employees.json`

**Interfaces:**
- Consumes: format `payroll` z Task 1, UI z Task 2 i 3.

- [ ] **Step 1: Dodaj konfigurację do `database/employees.json`**

- Sebastian Mąsior: `{ "enabled": true, "rate": 30, "periodStartDay": 21, "periodEndDay": 20, "paydayDay": 20 }`
- Kacper Jarnot: `{ "enabled": true, "rate": 30, "periodStartDay": 1, "periodEndDay": 31, "paydayDay": 10 }`
- Paweł Komendera: `{ "enabled": false, "rate": 0, "periodStartDay": 21, "periodEndDay": 20, "paydayDay": 20 }`

Nie zmieniaj pozostałych pól ani `updatedAt`.

- [ ] **Step 2: Sprawdź poprawność JSON i wartości**

Run:

```powershell
node -e "const c=require('./database/employees.json'); const byId=Object.fromEntries(c.employees.map(e=>[e.id,e])); if(byId['sebastian.mąsior'].payroll.periodStartDay!==21||byId['sebastian.mąsior'].payroll.paydayDay!==20) throw new Error('Sebastian'); if(byId['kacper.jarnot'].payroll.periodEndDay!==31||byId['kacper.jarnot'].payroll.paydayDay!==10) throw new Error('Kacper'); if(byId['pawel.komendera'].payroll.enabled!==false) throw new Error('Paweł');"
```

Expected: brak wyjątku.

- [ ] **Step 3: Weryfikacja końcowa w przeglądarce**

- `admin.html` → **Ekipa**: trzy osoby mają właściwe podpisy, pozostali `Wypłata wyłączona`.
- `admin.html` → strona główna: blok **Wypłaty** pokazuje tylko Sebastiana i Kacpra.
- `index.html` → **Wynagrodzenia**: kalkulator nadal startuje z 30 zł/h i nie czyta `payroll.rate`; konfiguracja wypłat nie zmienia widoku.
- Sprawdź widok mobilny Ekipy i karty Opłaty.

- [ ] **Step 4: Commit**

```powershell
git add database/employees.json
git commit -m "chore: seed payroll configuration for team"
```

---

## Self-Review

- Spec coverage: dane, okres, wypłata, UI Ekipy, blok Opłaty, ostrzeżenia, konfiguracja startowa i brak zmian w Wynagrodzeniach mają odpowiadające zadania.
- Step scan: każdy krok kończy się sprawdzalnym wynikiem; logika okresu jest opisana, bo nie wynika z sygnatur.
- Type consistency: `payroll`, `periodStart`, `periodEnd`, `payday`, `daysUntilPayday`, `warning.tone/label` są używane spójnie w Task 1–4.
- Review Focus: przypadki graniczne mają asercje w Task 1; źródło `statsData` jest sprawdzane w Task 3.
- Proportion: plan opisuje decyzje i interfejsy, nie przepisuje całych ciał funkcji.
