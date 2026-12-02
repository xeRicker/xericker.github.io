# Zdjęcia przy liście — mięso i bułki

Data: 2026-12-02
Status: do akceptacji

## Cel

Pozwolić pracownikowi dołączyć opcjonalne zdjęcie mięsa i bułek przy generowaniu listy, żeby szef mógł sprawdzić, ile zostało, kiedy o to poprosi. Zdjęcia są widoczne w panelu admina w **Listach**.

## Zakres

W zakresie:
- dwa opcjonalne pola **Mięso** i **Bułki** na dole generatora;
- zdjęcie z aparatu telefonu, potwierdzenie „czy dobre?” i możliwość zmiany;
- kompresja przed zapisem;
- zapis plików przy zapisie listy i podgląd w **Listach**.

Poza zakresem:
- wysyłanie zdjęć do Messengera lub innej aplikacji;
- wiele zdjęć w jednej kategorii;
- podpisy, opisy i kadrowanie;
- usuwanie plików z repozytorium;
- zdjęcia w treści kopiowanej listy;
- zmiany w statystykach i analizach.

## Podejścia

**A — zapis razem z listą (wybrane).** Zdjęcia trzymane w pamięci i wysyłane dopiero przy „Zapisz i skopiuj”. Najprostsze, korzysta z istniejącego przepływu zapisu. Minus: odświeżenie strony przed zapisem gubi zdjęcia, a zdjęcia nie da się dodać w środku dnia.

**B — zapis od razu po potwierdzeniu.** Zdjęcie trafia do folderu niezależnie od listy. Działa o dowolnej porze, ale wprowadza drugi model zapisu, osobne odczyty w adminie i więcej kodu.

**C — hybryda A i B.** Odrzucona: podwójny zapis bez realnego zysku.

Wybrano A, bo szef prosi o zdjęcie przy generowaniu listy, a nie w dowolnym momencie dnia.

## Dane

Raport dostaje opcjonalne pole `attachments`:

```json
"attachments": {
  "meat": "database/attachments/osiek/01.10.2026/mieso.jpg",
  "buns": "database/attachments/osiek/01.10.2026/bulki.jpg"
}
```

Brak klucza oznacza brak zdjęcia. Nazwy plików są stałe, więc nadpisanie listy zastępuje zdjęcia bez pozostawiania nowych plików. Pliki zapisywane jako JPEG, dłuższy bok 1280 px, jakość 0,75 — zwykle 100–200 KB. Canvas usuwa EXIF, w tym lokalizację GPS. Usunięcie zdjęcia przed zapisem nie kasuje starego pliku; plik zostaje w repozytorium, ale nie jest pokazywany. To maksymalnie dwa pliki na dzień i punkt.

`analytics.js` i `listFormatter.js` czytają tylko znane pola, więc nowy klucz ich nie zmienia.

## Interfejs

### Generator

Pod sekcją produktów, przed dolnym odstępem, pojawia się karta **Załączniki** z krótkim opisem: „Opcjonalnie — zdjęcie trafi do zapisanej listy”. W środku dwa wiersze: **Mięso** i **Bułki**.

Każdy wiersz ma przycisk **Zrób zdjęcie** (pole plikowe z `accept="image/*"` i `capture="environment"`). Po wybraniu zdjęcia:
1. zdjęcie jest kompresowane w przeglądarce;
2. otwiera się dialog z podglądem i pytaniem „Czy zdjęcie jest dobre?” oraz akcjami **Użyj** i **Zrób ponownie**;
3. po akceptacji wiersz pokazuje miniaturę, przyciski **Zmień** i **Usuń** oraz rozmiar pliku.

Błąd kompresji lub nieobsługiwany format pokazuje `dialogService.error` z możliwością ponowienia. Żadnych natywnych okien.

### Zapis

Przy „Zapisz i skopiuj” zdjęcia są wysyłane przed raportem. Jeśli wysyłka się nie uda, lista nie zostaje zapisana, pojawia się komunikat, a zdjęcia zostają w pamięci do ponowienia. Jeśli raport nie zapisze się po wysłaniu zdjęć, działa dotychczasowy ekran błędu zapisu; przy ponowieniu stałe ścieżki zostaną użyte ponownie.

### Admin — Listy

W podglądzie listy, pod tekstem, pojawia się blok **Załączniki** z miniaturami **Mięso** i **Bułki**, tylko gdy raport ma zdjęcia. Kliknięcie otwiera większy podgląd w `dialogService.content`.

Adresy: na localhost ścieżka względna, na produkcji `raw.githubusercontent.com` z `?v=<czas>`, żeby po zapisie nie trafić na stary plik z cache. Ścieżki są escapowane.

## Pliki

- `index.html` — karta **Załączniki**;
- `js/ui/generatorAttachments.js` — wybór zdjęcia, kompresja, podgląd, dialog, lista plików do zapisu;
- `js/main.js` — dołączenie `attachments` do raportu i wysyłka przed zapisem;
- `js/services/api.js` — `saveAttachment(path, blob)` i `getAttachmentUrl(path)`;
- `dev-server.js` — zapis obrazów pod `database/attachments/` i typy `jpg`;
- `js/ui/adminLists.js` — miniatury i podgląd w **Listach**;
- `css/generator/generator.css` — pola załączników;
- `css/admin/products-lists.css` — miniatury w podglądzie listy.

## Weryfikacja

- `node dev-server.js`, zapis listy bez zdjęć, z jednym i z dwoma — raport i pliki zgodne;
- podgląd w **Listach** pokazuje miniatury i powiększenie;
- nadpisanie listy nowym zdjęciem zastępuje plik, a usunięcie zdjęcia ukrywa je w podglądzie;
- duże zdjęcie z telefonu po kompresji ma akceptowalny rozmiar i poprawną orientację;
- widok mobilny generatora i **List**;
- lista bez `attachments` działa jak dotąd.
