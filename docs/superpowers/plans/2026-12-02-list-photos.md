# List Photos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the employee attach an optional compressed photo of meat and buns while saving a list, store the files under `database/attachments/`, and show them in admin **Listy**.

**Architecture:** The generator keeps accepted photos in memory, compresses them with canvas, and uploads them only when the list is saved. The report gets an optional `attachments` object with stable file paths; the admin reads those paths and renders thumbnails. No new runtime dependency.

**Tech Stack:** Vanilla ES modules, HTML file input with `capture`, canvas JPEG compression, GitHub Contents API, local `dev-server.js`.

**Spec:** `docs/superpowers/specs/2026-12-02-list-photos-design.md`

## Global Constraints

- No native `alert/confirm/prompt` or native `select/date/time`; use `dialogService` and `enhanceCustomControls()`.
- No code comments, including in new files.
- No empty or log-only `catch`; every catch shows a notice/dialog or rethrows.
- No raw hex/rgb outside `css/theme/palette.css`; use tokens and `color-mix()`.
- No new dependency, wrapper or abstraction when an existing service/component covers it.
- Use `renderMaterialIcon()` with real Material Symbols names.
- Bump the `?v=` query on every changed entry point and changed import (list below).
- Check mobile viewport after CSS changes, especially admin row actions.
- Never print or hardcode the GitHub token.

## Review Focus

- Unsupported or corrupt image (e.g. HEIC that the browser cannot decode) → `dialogService.error`, no silent skip, no list save with a broken attachment.
- Upload failure after the user already took a photo → list is not saved, photos stay in memory, retry works.
- Same-day re-save with a new photo → the file is replaced and admin shows the new image, not a cached one.
- Large or rotated phone photo → longest edge capped at 1280 px, JPEG near 0.75, orientation preserved.
- List without photos → save flow, copied text and admin preview behave exactly as before.
- Sticky search/category toolbar with no background → controls stay legible and product cards do not break the layout while scrolling.
- Header with only the logo → logo is not stretched, cropped or pushed off-centre on mobile and desktop.

---

### Task 1: Generator attachment fields and compression

**Files:**
- Create: `js/ui/generatorAttachments.js`
- Modify: `index.html:94-96`
- Modify: `js/main.js:15` and `js/main.js:35-52`
- Modify: `css/generator/generator.css`
- Modify: `style.css:5`
- Modify: `index.html:281`

**Interfaces:**
- Produces: `createAttachmentFields(): { getSelectedPhotos(): Array<{ key: 'meat' | 'buns', fileName: string, blob: Blob }>, reset(): void }`
- Module expects in DOM: one `[data-attachment]` per category (`meat`, `buns`), each containing `[data-attachment-input]`, `[data-attachment-preview]`, `[data-attachment-capture]`, `[data-attachment-remove]`.

- [ ] **Step 1: Add the generator card**

In `index.html`, insert between `#productsWrap` (closes at line 94) and `<div class="spacer-bottom"></div>`:

```html
<div class="card card--section section-card attachments-card animate-stagger">
  <h2><span class="title-icon material-symbols-rounded" aria-hidden="true">add_a_photo</span> Załączniki</h2>
  <p class="attachments-hint">Opcjonalnie — zdjęcie trafi do zapisanej listy.</p>
  <div class="attachments-grid">
    <div class="attachment-field" data-attachment="meat">
      <span class="attachment-field__label">Mięso</span>
      <div class="attachment-field__preview" data-attachment-preview hidden></div>
      <div class="attachment-field__actions">
        <button class="attachment-action" type="button" data-attachment-capture>
          <span class="material-symbols-rounded" aria-hidden="true">photo_camera</span>
          <span data-attachment-capture-label>Zrób zdjęcie</span>
        </button>
        <button class="attachment-action attachment-action--remove" type="button" data-attachment-remove hidden>
          <span class="material-symbols-rounded" aria-hidden="true">delete</span>
          Usuń
        </button>
      </div>
      <input class="attachment-input" type="file" accept="image/*" capture="environment" data-attachment-input hidden>
    </div>
    <div class="attachment-field" data-attachment="buns">
      <span class="attachment-field__label">Bułki</span>
      <div class="attachment-field__preview" data-attachment-preview hidden></div>
      <div class="attachment-field__actions">
        <button class="attachment-action" type="button" data-attachment-capture>
          <span class="material-symbols-rounded" aria-hidden="true">photo_camera</span>
          <span data-attachment-capture-label>Zrób zdjęcie</span>
        </button>
        <button class="attachment-action attachment-action--remove" type="button" data-attachment-remove hidden>
          <span class="material-symbols-rounded" aria-hidden="true">delete</span>
          Usuń
        </button>
      </div>
      <input class="attachment-input" type="file" accept="image/*" capture="environment" data-attachment-input hidden>
    </div>
  </div>
</div>
```

- [ ] **Step 2: Style the card**

Append to `css/generator/generator.css` using existing tokens:

```css
.attachments-hint {
    margin: 0 0 var(--space-4);
    color: var(--text-muted);
    font-size: 13px;
}

.attachments-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
}

.attachment-field {
    display: grid;
    gap: 10px;
    padding-top: 12px;
    border-top: 1px solid var(--border-color);
}

.attachment-field__label {
    color: var(--text-secondary);
    font-size: 12px;
    font-weight: 700;
}

.attachment-field__preview {
    width: 100%;
    max-width: 220px;
    aspect-ratio: 4 / 3;
    overflow: hidden;
    border: 1px solid var(--border-color);
    border-radius: var(--radius-sm);
    background: var(--surface-raised);
}

.attachment-field__preview img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
}

.attachment-field__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}

.attachment-action {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 40px;
    padding: 0 14px;
    border: 1px solid var(--border-color);
    border-radius: var(--radius-sm);
    background: var(--surface-raised);
    color: var(--text-primary);
    font: 600 13px var(--font-body);
    cursor: pointer;
}

.attachment-action:hover {
    border-color: color-mix(in srgb, var(--primary-color) 45%, var(--border-color));
}

.attachment-action--remove {
    color: var(--danger-color);
}

.attachment-action:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
}

@media (max-width: 700px) {
    .attachments-grid { grid-template-columns: 1fr; }
}
```

Use the actual danger token name from `css/theme/palette.css` if `--danger-color` is not defined.

- [ ] **Step 3: Create `js/ui/generatorAttachments.js`**

Exports and constants:

```js
import { dialogService } from './components/dialogService.js?v=3';

const MAX_EDGE = 1280;
const JPEG_QUALITY = 0.75;
const CATEGORIES = {
    meat: 'mieso.jpg',
    buns: 'bulki.jpg'
};

export function createAttachmentFields() {}
```

Implementation requirements:
- Read each `[data-attachment]`; store `{ blob, url }` in a `Map` keyed by `meat` / `buns`.
- `[data-attachment-capture]` calls `input.click()`.
- On `change`, ignore an empty file, compress with `compressImage(file)`, then show `dialogService.content` with an `<img>` preview and the compressed size, title `Czy zdjęcie jest dobre?`, actions `[{ label: 'Zrób ponownie', value: 'retry' }, { label: 'Użyj', value: 'accept', primary: true }]`.
- On `accept`, store the blob, render `<img>` plus size text into the preview, show remove, set capture label to `Zmień`.
- On `retry`, call `input.click()` again; on any other result, keep the previous photo.
- On `remove`, revoke the object URL, clear the preview, hide remove, restore label `Zrób zdjęcie`.
- Reset `input.value = ''` after every selection so the same file can be chosen again.
- `compressImage(file)` rejects non-images, draws into a canvas with the longest edge at most `MAX_EDGE`, keeps aspect ratio, and returns `canvas.toBlob(..., 'image/jpeg', JPEG_QUALITY)`; reject when `toBlob` returns null.
- On compression error call `dialogService.error('Nie udało się przygotować zdjęcia. Spróbuj zrobić je ponownie.', 'Błąd zdjęcia')`.
- `getSelectedPhotos()` returns `Array.from(state, ([key, value]) => ({ key, fileName: CATEGORIES[key], blob: value.blob }))`.
- `reset()` revokes all URLs and clears state.

- [ ] **Step 4: Wire the fields in `js/main.js`**

Add import near the other UI imports:

```js
import { createAttachmentFields } from './ui/generatorAttachments.js?v=1';
```

Add module state `let attachmentFields = null;` and in `DOMContentLoaded`, after `mainRender.renderProducts(...)`, set:

```js
attachmentFields = createAttachmentFields();
```

- [ ] **Step 5: Bump versions**

- `style.css`: `css/generator/generator.css?v=80`
- `index.html`: `style.css?v=225` and `js/main.js?v=198`

- [ ] **Step 6: Verify in the browser**

Run `node dev-server.js`, open `index.html`, and check:
- both fields render at the bottom, before the floating bar;
- choosing a large JPEG/PNG shows the confirmation dialog with a compressed preview and size;
- **Zrób ponownie** reopens the picker; **Użyj** shows the thumbnail and **Zmień** / **Usuń**;
- **Usuń** clears the field and the page console has no errors;
- a corrupt or non-image file shows the error dialog instead of silently failing;
- a rotated phone photo keeps its orientation;
- at 390 px width the fields stack in one column.

- [ ] **Step 7: Commit**

```bash
git add index.html js/main.js js/ui/generatorAttachments.js css/generator/generator.css style.css
git commit -m "feat: add optional photo fields to the list generator"
```

---

### Task 2: Persist photos with the report

**Files:**
- Modify: `js/services/api.js` (new methods after `saveReport`)
- Modify: `dev-server.js`
- Modify: `js/main.js:378-440`
- Modify: importers of `api.js` (12 files listed in Step 3)
- Modify: `index.html:281`
- Modify: `js/services/api.js` import version in `main.js:5`

**Interfaces:**
- Consumes: `getSelectedPhotos(): Array<{ key, fileName, blob }>` from Task 1.
- Produces: `apiService.saveAttachment(path: string, blob: Blob): Promise<void>` and `apiService.getAttachmentUrl(path: string): string`.
- Report shape: `attachments?: { meat?: string, buns?: string }`, values are paths like `database/attachments/osiek/01.10.2026/mieso.jpg`.

- [ ] **Step 1: Add `saveAttachment` and `getAttachmentUrl` to `api.js`**

Signatures:

```js
async saveAttachment(path, blob) {}
getAttachmentUrl(path) {}
```

Requirements:
- `saveAttachment` on localhost sends `PUT path` with `Content-Type` from `blob.type || 'image/jpeg'` and the blob as body; on failure throw an actionable error mentioning `node dev-server.js`.
- On GitHub, read the existing file's `sha` with `fetch`, accept `404` as "new file", throw other non-OK responses, then PUT `{ message: `Update attachment ${path}`, content: base64, sha }` through `fetchGithub` and throw `createGithubApiError` on failure.
- Base64 comes from a `FileReader.readAsDataURL(blob)` helper that strips the `data:*;base64,` prefix.
- `getAttachmentUrl(path)` returns `path` on localhost and `https://raw.githubusercontent.com/${GITHUB_CONFIG.REPO_OWNER}/${GITHUB_CONFIG.REPO_NAME}/main/${encodedPath}` otherwise, encoding each segment with `encodeURIComponent`.

- [ ] **Step 2: Accept image writes in `dev-server.js`**

- Add `.jpg` and `.jpeg` to `contentTypes` as `image/jpeg`.
- Add a binary body reader with a 8 MB limit.
- Treat `PUT`/`POST` under `database/attachments/` with `.jpg`/`.jpeg` as an image write: require `Content-Type` starting with `image/`, create directories, write the buffer, respond `{ ok: true }`.
- Keep the existing JSON write path unchanged.

- [ ] **Step 3: Bump `api.js` imports to `?v=175`**

Update every importer:
`js/main.js`, `js/admin.js`, `js/ui/adminProducts.js`, `js/ui/adminPayments.js`, `js/services/locations.js`, `js/ui/adminLocations.js`, `js/services/settings.js`, `js/services/employees.js`, `js/services/payments.js`, `js/ui/adminEmployees.js`, `js/services/products.js`.

Also bump `js/main.js?v=198` in `index.html`.

- [ ] **Step 4: Upload attachments before saving the report in `js/main.js`**

Inside `generateList`, after the overwrite confirmation and before `apiService.saveReport`:

```js
const photos = attachmentFields?.getSelectedPhotos() || [];
if (photos.length) {
    data.attachments = {};
    for (const photo of photos) {
        const path = `database/attachments/${selectedLocation.path}/${date}/${photo.fileName}`;
        await apiService.saveAttachment(path, photo.blob);
        data.attachments[photo.key] = path;
    }
}
```

Keep the existing catch: a failed upload must land in `uiShared.showSuccess(listText, { saveError: error })`, leaving the list unsaved and the in-memory photos intact.

- [ ] **Step 5: Verify with the local server**

Run `node dev-server.js` and check:
- Save with no photo → report JSON has no `attachments`, no new files;
- Save with both photos → JSON contains both paths and both files exist under `database/attachments/<punkt>/<data>/`;
- Re-save the same day with a new meat photo → `mieso.jpg` content changes and JSON still points to the same path;
- Remove a photo before saving → that key is absent from `attachments`;
- Upload failure: load the page, stop `dev-server.js`, click **Zapisz i skopiuj** → sheet says **Lista niezapisana**, photos are still in the form; restart the server and retry → list saves.

- [ ] **Step 6: Commit**

```bash
git add js/services/api.js js/main.js dev-server.js index.html js/admin.js js/ui/adminProducts.js js/ui/adminPayments.js js/services/locations.js js/ui/adminLocations.js js/services/settings.js js/services/employees.js js/services/payments.js js/ui/adminEmployees.js js/services/products.js
git commit -m "feat: save list photos as repository attachments"
```

---

### Task 3: Show photos in admin Listy

**Files:**
- Modify: `js/ui/adminLists.js`
- Modify: `js/admin.js:6`
- Modify: `css/admin/products-lists.css`
- Modify: `style.css:8`
- Modify: `admin.html:324`

**Interfaces:**
- Consumes: `apiService.getAttachmentUrl(path)` from Task 2 and `list.attachments` from the report.
- Produces: thumbnails and a full-size dialog in the **Listy** preview.

- [ ] **Step 1: Render attachments in `adminLists.js`**

- Import `apiService` and `dialogService`.
- In `renderListPreview`, after the `<pre>` add `${renderAttachments(list)}`.
- `renderAttachments(list)` builds two buttons from `list.attachments`, labels `Mięso` and `Bułki`; return an empty string when neither exists.
- Each button has `data-list-attachment="meat|buns"`, an `<img loading="lazy">` with `src="${escapeHtml(apiService.getAttachmentUrl(path))}?v=${Date.now()}"`, and the label.
- In the existing container click handler, handle `[data-list-attachment]` before the preview/copy branches: resolve the selected list, read the path, and open `dialogService.content` with a larger `<img>` and the label, action **Zamknij**.

- [ ] **Step 2: Style thumbnails and the dialog image**

Append to `css/admin/products-lists.css` using tokens:

```css
.admin-list-attachments {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    padding: 0 16px 16px;
}

.admin-list-attachment {
    display: grid;
    gap: 6px;
    padding: 8px;
    border: 1px solid var(--border-color);
    border-radius: var(--radius-sm);
    background: var(--surface-raised);
    color: var(--text-secondary);
    font: 600 12px var(--font-body);
    cursor: pointer;
}

.admin-list-attachment img {
    display: block;
    width: 180px;
    height: 120px;
    object-fit: cover;
    border-radius: var(--radius-sm);
}

.admin-list-attachment:focus-visible {
    outline: none;
    box-shadow: var(--focus-ring);
}

.admin-list-attachment__full {
    display: block;
    max-width: min(80vw, 720px);
    max-height: 70vh;
    object-fit: contain;
    border-radius: var(--radius-sm);
}

@media (max-width: 700px) {
    .admin-list-attachment img { width: 140px; height: 100px; }
}
```

- [ ] **Step 3: Bump versions**

- `js/ui/adminLists.js` import in `js/admin.js` → `?v=171`
- `js/admin.js?v=220` in `admin.html`
- `css/admin/products-lists.css?v=67` in `style.css`
- `style.css?v=225` in `admin.html`

- [ ] **Step 4: Verify in admin**

With a locally saved list containing photos:
- **Listy** shows both thumbnails under the text and no block for a list without photos;
- clicking a thumbnail opens the larger image and **Zamknij** closes it;
- re-saving the same day with a new photo shows the new image after refresh;
- list without `attachments` looks and copies exactly as before;
- at 390 px width thumbnails fit and the preview has no horizontal scroll.

- [ ] **Step 5: Commit**

```bash
git add js/ui/adminLists.js js/admin.js admin.html css/admin/products-lists.css style.css
git commit -m "feat: show list photos in admin Listy"
```

---

### Task 4: Transparent sticky toolbar and logo-only header

**Files:**
- Modify: `css/generator/generator.css:270-281`
- Modify: `index.html:21-27`
- Modify: `admin.html:32-38`
- Modify: `css/shared/layout.css:51-64`
- Modify: `css/admin/admin.css:30-33`
- Modify: `style.css:5,7`
- Modify: `index.html:13` and `admin.html:10`

**Interfaces:**
- No JavaScript interface; pure markup and CSS.

- [ ] **Step 1: Remove the sticky toolbar strip**

In `.product-toolbar` remove `background: var(--bg-color);` and `border-bottom: 1px solid var(--border-color);`. Keep `position: sticky`, `top: 0`, `z-index`, `padding` and `margin-bottom`. The search field and category chips keep their own backgrounds and borders.

- [ ] **Step 2: Remove the wordmark from both headers**

In `index.html` reduce the brand block to:

```html
<div class="brand-block">
  <img src="favicon.png" alt="Burbone" class="brand-logo">
</div>
```

In `admin.html` reduce it to:

```html
<div class="brand-block brand-block--admin">
    <img src="favicon.png" alt="Burbone" class="brand-logo">
</div>
```

- [ ] **Step 3: Enlarge and centre the logo**

In `css/shared/layout.css`:
- `.brand-logo` → `width: 48px; height: 48px;`
- `.brand-block--admin .brand-logo` → `width: 64px; height: 64px;`

In `css/admin/admin.css` change `.admin-page .header-copy` to include `display: flex; align-items: center; justify-content: center;`. Keep the existing `flex: 1 1 auto; min-width: 0;`.

- [ ] **Step 4: Bump versions**

- `css/generator/generator.css?v=81`
- `css/shared/layout.css?v=68`
- `css/admin/admin.css?v=97`
- `style.css?v=226` in both `index.html` and `admin.html`

- [ ] **Step 5: Verify**

Run `node dev-server.js`:
- scroll the product list — the sticky search/chips have no full-width background strip, the search field and chips remain readable;
- both headers show only the logo, no **BURBONE** text;
- admin logo is 64 px and centred in the header on desktop and at 390 px;
- index logo is 48 px and does not overlap the **Admin** button;
- no horizontal scroll on either page.

- [ ] **Step 6: Commit**

```bash
git add css/generator/generator.css index.html admin.html css/shared/layout.css css/admin/admin.css style.css
git commit -m "style: simplify header logo and sticky product toolbar"
```
