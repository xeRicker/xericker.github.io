# Poprawki płac i prowizja Glovo — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dodać konfigurowalną prowizję Glovo używaną we wszystkich utargach oraz wyrównać kalendarz wypłat, format godzin i etykietę pracownika.

**Architecture:** Stawka prowizji trafia do `database/settings.json` jako procent. `settings.js` normalizuje ją i udostępnia jako ułamek; `revenue.js` i `analytics.js` przyjmują ułamek parametrem, a `admin.js` przelicza dane po zapisie ustawień. Poprawki kalendarza i formatowania są lokalne w komponencie kalendarza i kalkulatorze wynagrodzeń.

**Tech Stack:** Vanilla JS ES modules, statyczny HTML/CSS, bez runnera testów. Weryfikacja przez `node --input-type=module -e` dla czystej logiki i `node dev-server.js` + przeglądarkę dla UI.

**Spec:** `docs/superpowers/specs/2026-12-03-payroll-glovo-polish-design.md`

## Global Constraints

- Bez natywnych `alert/confirm/prompt` oraz `select/date/time`; dialog przez `dialogService`, kontrolki przez `enhanceCustomControls()`.
- Bez surowych kolorów poza `css/theme/palette.css`; używać istniejących tokenów i `color-mix()`.
- Bez komentarzy w kodzie; istniejące komentarze w dotykanych liniach usunąć.
- Bez pustych ani log-only `catch`; każdy błąd pokazuje notice/dialog albo jest ponownie rzucony.
- Bez nowych zależności i bez zmiany kształtu plików raportów.
- Nazwy pól i funkcji po angielsku, komunikaty po polsku.
- Wszystkie moduły importowane z parametrem `?v=`; przy zmianie pliku podbić wersję we wszystkich importerach.
- Nie commitować istniejących, niepowiązanych zmian z brudnego working tree.

## Review Focus

- Prowizja `0%` i `100%`; brak wyjątku, brak `NaN`, gotówka nie schodzi poniżej zera.
- Raporty bez `glovoRevenue` i stare `settings.json` bez pola prowizji; domyślnie 30%, bez `NaN`.
- Zmiana prowizji i zapis na stronie Utargi; kafelki i tabela przeliczają się od razu, bez przeładowania.
- Kalendarz w miesiącu bez żadnej zmiany i w dniu dzisiejszym; wszystkie dni mają równą wysokość, kropki są przygaszone.
- Układ 390 px i 440 px; dwa pola ustawień w Opłatach i kalendarz nie wychodzą poza kartę.

---

### Task 1: Konfigurowalna prowizja Glovo

**Files:**
- Modify: `js/services/settings.js`
- Modify: `js/services/revenue.js`
- Modify: `js/services/analytics.js`
- Modify: `js/ui/adminPayments.js`
- Modify: `js/admin.js`
- Modify: `js/main.js`
- Modify: `css/admin/payments.css`
- Modify: `database/settings.json`
- Modify: `style.css`
- Modify: `index.html`
- Modify: `admin.html`

**Interfaces:**
- Consumes: `apiService.fetchSettings()` i `apiService.saveSettings(data)`.
- Produces: `DEFAULT_SETTINGS.glovoCommissionPercent = 30`; `normalizeSettings(input)` zwraca `glovoCommissionPercent` w `0..100`; `getGlovoCommissionRate(settings)` zwraca ułamek `0..1`.
- Produces: `calculateGlovoNet(glovoGross, commissionRate = 0.3)`, `calculateEffectiveRevenue(totalRevenue, glovoGross, commissionRate = 0.3)`, `calculateCashDesk(totalRevenue, cardRevenue, glovoGross, commissionRate = 0.3)`.
- Produces: `analytics.processReports(reports, { glovoCommissionRate } = {})`.

- [ ] **Step 1: Napisz asercje i sprawdź, że nie przechodzą**

Run:

```powershell
node --input-type=module -e "import assert from 'node:assert/strict'; import { calculateGlovoNet, calculateEffectiveRevenue, calculateCashDesk } from './js/services/revenue.js'; import { analytics } from './js/services/analytics.js'; assert.equal(calculateGlovoNet(100, 0.25), 75); assert.equal(calculateEffectiveRevenue(200, 100, 0.25), 175); assert.equal(calculateCashDesk(200, 100, 100, 0.25), 0); const days = analytics.processReports([{ date: '01.12.2026', location: 'Oświęcim', revenue: 200, cardRevenue: 100, glovoRevenue: 100 }], { glovoCommissionRate: 0.25 }); assert.equal(days[0].total, 175); assert.equal(days[0].glovoNetTotal, 75); assert.equal(days[0].cashDeskTotal, 0);"
```

Expected: FAIL, bo funkcje ignorują czwarty argument i `processReports` zwraca 170 / 70.

- [ ] **Step 2: Rozszerz `js/services/settings.js`**

Dodaj do `DEFAULT_SETTINGS` pole `glovoCommissionPercent: 30`. W `normalizeSettings` normalizuj je do `0..100`, a brak lub `null`/`''` zamień na 30. Dodaj eksport:

```js
export function getGlovoCommissionRate(settings) {
    return normalizeSettings(settings).glovoCommissionPercent / 100;
}
```

- [ ] **Step 3: Rozszerz `js/services/revenue.js`**

Dodaj parametr `commissionRate = 0.3` do `calculateGlovoNet`, `calculateEffectiveRevenue` i `calculateCashDesk`; każda funkcja przekazuje go dalej zamiast korzystać z usuniętej stałej.

- [ ] **Step 4: Rozszerz `js/services/analytics.js`**

Zmień sygnaturę na `processReports(reports, { glovoCommissionRate } = {})` i przekaż `glovoCommissionRate` do `calculateGlovoNet`, `calculateEffectiveRevenue` i `calculateCashDesk`. Gdy parametr jest `undefined`, funkcje z `revenue.js` same użyją 0.3.

- [ ] **Step 5: Uruchom asercje ponownie**

Run: ta sama komenda co w Step 1.

Expected: PASS, brak wyjątku.

- [ ] **Step 6: Dodaj pole w `js/ui/adminPayments.js`**

W `buildTargetSettings()` zwróć dwa pola w jednym `.payments-target`: istniejący próg oraz nowe `#glovoCommissionInput` z etykietą `Prowizja Glovo`, ikoną `percent`, `inputmode="decimal"`, sufiksem `%` i wartością z `this.settings.glovoCommissionPercent`. Pod polem dodaj hint `Pomniejsza utarg Glovo i utarg całkowity.`

W `handleInput` obsłuż `#glovoCommissionInput` przez nową funkcję `parsePercent(value)`, która używa `parseAmount` i przycina wynik do `0..100`, potem `this.settings.glovoCommissionPercent = ...; this.markDirty();`.

W `buildSaveMessage` zamień komunikaty o progu na `Zapisano opłaty i ustawienia.` oraz `Zapisano ustawienia.`

- [ ] **Step 7: Podłącz przeliczanie w `js/admin.js`**

Zaimportuj `getGlovoCommissionRate` z `./services/settings.js?v=2`. W obu miejscach `analytics.processReports(statsData)` (start i `applyLoadedData`) przekaż:

```js
{ glovoCommissionRate: getGlovoCommissionRate(adminPayments.getSettings()) }
```

W `adminPayments.onSettingsSaved` przed `updateView()` przelicz ponownie `processedData` z `statsData` i tą samą stawką. Podbij importy: `analytics.js?v=5`, `adminPayments.js?v=108`.

- [ ] **Step 8: Podłącz generator w `js/main.js`**

Zaimportuj `getGlovoCommissionRate` i `loadSettings` z `./services/settings.js?v=2`. Dodaj modułową zmienną `glovoCommissionRate = 0.3`, ustaw ją po wczytaniu katalogów i przed `uiShared.renderCatalogStatus(...)` przez `getGlovoCommissionRate(await loadSettings())`. W `generateList` przekaż stawkę jako czwarty argument `calculateCashDesk`.

- [ ] **Step 9: Dodaj style i dane**

W `css/admin/payments.css` ustaw `.payments-target` na grid `repeat(auto-fit, minmax(220px, 1fr))` z `gap: 16px`, a `.payments-target .payments-field` na `max-width: none`. W `database/settings.json` dodaj `"glovoCommissionPercent": 30`. W `style.css` podbij `payments.css?v=17`.

- [ ] **Step 10: Podbij wersje stron**

W `index.html` podbij `js/main.js?v=201`; w `admin.html` podbij `js/admin.js?v=223`.

- [ ] **Step 11: Weryfikacja w przeglądarce**

Run: `node dev-server.js` w osobnym terminalu, otwórz `http://localhost:8080/admin.html`.

Sprawdź:
- **Opłaty** pokazuje dwa pola: `Próg średniego utargu` i `Prowizja Glovo` z wartością `30`;
- zmiana prowizji na `25` i zapis odświeża Utargi bez przeładowania;
- dla dnia z `revenue` 200, kartami 100 i Glovo 100 kafelek Utarg pokazuje 175, Glovo 75, Gotówka 0;
- `0` i `100` nie psują widoku ani nie dają `NaN`;
- przy szerokości 390 px i 440 px pola układają się w jedną kolumnę.

- [ ] **Step 12: Commit**

```powershell
git add js/services/settings.js js/services/revenue.js js/services/analytics.js js/ui/adminPayments.js js/admin.js js/main.js css/admin/payments.css database/settings.json style.css index.html admin.html
git commit -m "feat: make glovo commission configurable"
```

Jeśli `git add` obejmuje istniejące, niepowiązane zmiany, przerwij commit i zgłoś to zamiast stage'ować cudze zmiany.

---

### Task 2: Kalendarz wypłat, format godzin i etykieta

**Files:**
- Modify: `js/utils.js`
- Modify: `js/ui/payrollCalculator.js`
- Modify: `js/ui/components/customCalendar.js`
- Modify: `js/ui/components/customControls.js`
- Modify: `css/components/custom-controls.css`
- Modify: `index.html`
- Modify: `admin.html`
- Modify: `js/main.js`
- Modify: `js/admin.js`
- Modify: `style.css`

**Interfaces:**
- Consumes: `setDateMarkers(input, markers)` i `renderCalendar(...)`.
- Produces: `formatShiftRange(value)` zwraca `12:00 - 21:00` dla `12:00,21:00`, `12:00-21:00` i `12:00 – 21:00`.
- Produces: `setDateMarkers(input, markers, { placeholder } = {})`; `renderCalendar(..., options = {})` z opcją `placeholder`.

- [ ] **Step 1: Napisz asercję i sprawdź, że nie przechodzi**

Run:

```powershell
node --input-type=module -e "import assert from 'node:assert/strict'; import { formatShiftRange } from './js/utils.js'; assert.equal(formatShiftRange('12:00,21:00'), '12:00 - 21:00'); assert.equal(formatShiftRange('12:00-21:00'), '12:00 - 21:00'); assert.equal(formatShiftRange('12:00 – 21:00'), '12:00 - 21:00');"
```

Expected: FAIL, `formatShiftRange` nie istnieje.

- [ ] **Step 2: Dodaj formatter w `js/utils.js`**

Dodaj eksport `formatShiftRange(value)`, który zamienia pierwszy separator `,`, `-` lub `–` (z otaczającymi spacjami) na ` - ` i przycina wynik.

- [ ] **Step 3: Uruchom asercję ponownie**

Run: ta sama komenda co w Step 1.

Expected: PASS.

- [ ] **Step 4: Użyj formattera w `js/ui/payrollCalculator.js`**

Zaimportuj `formatShiftRange` i użyj go w komórce `point-pill` zamiast surowego `day.shift`. Podbij import `customControls.js?v=177`.

- [ ] **Step 5: Dodaj placeholder w `js/ui/components/customCalendar.js`**

Dodaj siódmy parametr `options = {}` i odczytaj `placeholder`. Dla dnia bez markera, gdy `placeholder` jest prawdziwe, dodaj klasę `has-placeholder` i wstaw `<span class="custom-calendar__marker custom-calendar__marker--empty" aria-hidden="true"></span>`. Dni z markerem zachowują obecny pill.

- [ ] **Step 6: Przekaż flagę w `js/ui/components/customControls.js`**

Rozszerz `setDateMarkers(input, markers = {}, { placeholder = false } = {})` o zapis `input._customDatePlaceholders = placeholder`. W `renderCalendar` przekaż siódmy argument `{ placeholder: Boolean(input._customDatePlaceholders) }`. Podbij import `customCalendar.js?v=2`.

- [ ] **Step 7: Włącz placeholder w `js/ui/payrollCalculator.js`**

W `syncCalendarMarkers` wywołaj `setDateMarkers(dateFromInput, markers, { placeholder: true })` i to samo dla `dateToInput`.

- [ ] **Step 8: Dodaj style w `css/components/custom-controls.css`**

Do selektora `.custom-calendar__day.has-marker` dopisz `.custom-calendar__day.has-placeholder` z tymi samymi regułami wysokości. Dodaj `.custom-calendar__marker--empty` z przezroczystym tłem i bez obramowania oraz `::after` jako kropkę `6px`, `border-radius: 50%`, tło `color-mix(in srgb, var(--text-muted) 45%, transparent)`. W `style.css` podbij `custom-controls.css?v=13`.

- [ ] **Step 9: Zmień etykiety**

W `index.html` zmień `<label for="workerCalcEmployee">Wybierz pracownika</label>` na `Pracownik`; w `admin.html` zmień `<label for="calcEmployee">Wybierz pracownika</label>` na `Pracownik`. Nie zmieniaj opcji-placeholdera w `populateEmployees`.

- [ ] **Step 10: Podbij wersje importów i stron**

W `js/main.js` podbij `payrollCalculator.js?v=170` i `js/main.js?v=201` w `index.html`; w `js/admin.js` podbij `payrollCalculator.js?v=170` i `js/admin.js?v=223` w `admin.html`.

- [ ] **Step 11: Weryfikacja w przeglądarce**

Run: `node dev-server.js`, otwórz `http://localhost:8080/admin.html` → **Wynagrodzenia** i `http://localhost:8080/index.html` → **Wynagrodzenia**.

Sprawdź:
- po wybraniu pracownika kalendarz ma kropki w dniach bez godzin i wszystkie dni mają tę samą wysokość;
- dni z godzinami nadal pokazują pill z liczbą;
- tabela **Podsumowanie** pokazuje `12:00 - 21:00`, nie `12:00,21:00`;
- etykieta to `Pracownik`, a pusty dropdown nadal zaprasza do wyboru;
- kalendarz i tabela są czytelne przy 390 px i 440 px.

- [ ] **Step 12: Commit**

```powershell
git add js/utils.js js/ui/payrollCalculator.js js/ui/components/customCalendar.js js/ui/components/customControls.js css/components/custom-controls.css index.html admin.html js/main.js js/admin.js style.css
git commit -m "fix: polish payroll calendar and shift labels"
```

Jeśli `git add` obejmuje istniejące, niepowiązane zmiany, przerwij commit i zgłoś to zamiast stage'ować cudze zmiany.

---

### Task 3: Weryfikacja końcowa

**Files:**
- Brak nowych plików.

**Interfaces:**
- Consumes: Task 1 i Task 2.

- [ ] **Step 1: Sprawdź logikę jeszcze raz**

Run:

```powershell
node --input-type=module -e "import assert from 'node:assert/strict'; import { calculateGlovoNet, calculateEffectiveRevenue, calculateCashDesk } from './js/services/revenue.js'; import { analytics } from './js/services/analytics.js'; import { normalizeSettings, getGlovoCommissionRate } from './js/services/settings.js'; import { formatShiftRange } from './js/utils.js'; assert.equal(calculateGlovoNet(100), 70); assert.equal(calculateEffectiveRevenue(200, 100), 170); assert.equal(calculateCashDesk(200, 100, 100), 0); assert.equal(calculateGlovoNet(100, 0.25), 75); assert.equal(calculateEffectiveRevenue(200, 100, 0.25), 175); assert.equal(normalizeSettings({}).glovoCommissionPercent, 30); assert.equal(normalizeSettings({ glovoCommissionPercent: 150 }).glovoCommissionPercent, 100); assert.equal(normalizeSettings({ glovoCommissionPercent: -5 }).glovoCommissionPercent, 0); assert.equal(getGlovoCommissionRate({ glovoCommissionPercent: 25 }), 0.25); assert.equal(formatShiftRange('12:00,21:00'), '12:00 - 21:00'); const days = analytics.processReports([{ date: '01.12.2026', location: 'Oświęcim', revenue: 200, cardRevenue: 100, glovoRevenue: 100 }], { glovoCommissionRate: 0.25 }); assert.equal(days[0].total, 175); assert.equal(days[0].glovoNetTotal, 75); assert.equal(days[0].cashDeskTotal, 0);"
```

Expected: PASS, brak wyjątku.

- [ ] **Step 2: Sprawdź brak regresji w danych bez Glovo**

Run:

```powershell
node --input-type=module -e "import assert from 'node:assert/strict'; import { analytics } from './js/services/analytics.js'; const days = analytics.processReports([{ date: '01.12.2026', location: 'Oświęcim', revenue: 150, cardRevenue: 50 }]); assert.equal(days[0].glovoNetTotal, 0); assert.equal(days[0].total, 150); assert.equal(days[0].cashDeskTotal, 100);"
```

Expected: PASS.

- [ ] **Step 3: Sprawdź oba widoki na telefonie i desktopie**

Otwórz `admin.html` i `index.html` na szerokości 390 px, 440 px i desktop. Potwierdź, że Opłaty, kalendarz, tabela Podsumowanie i etykieta nie wychodzą poza kartę, a kropki są widoczne, ale nie dominują.

- [ ] **Step 4: Commit poprawek z weryfikacji**

Jeśli weryfikacja wymagała poprawek, commit jak w zadaniu, którego dotyczyły. Jeśli nie, nie twórz pustego commita.

---

## Self-Review

- Spec coverage: prowizja w Opłatach, użycie we wszystkich utargach, walidacja generatora, kalendarz, format godzin i etykieta mają odpowiadające zadania.
- Step scan: każdy krok ma sprawdzalny wynik; asercje pokrywają wartości domyślne, granice i przykład 100 + 100.
- Type consistency: `glovoCommissionPercent` (procent w settings) i `glovoCommissionRate` (ułamek w obliczeniach) są używane spójnie.
- Review Focus: granice 0/100, brak Glovo, stare settings i odświeżenie po zapisie mają asercje lub kroki weryfikacji.
- Proportion: plan opisuje decyzje i sygnatury, nie przepisuje całych ciał funkcji.
