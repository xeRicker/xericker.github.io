import { buildListText } from '../services/listFormatter.js';
import { getListKey, getListTimestamp } from '../services/listDates.js';
import { getPanelLocations } from '../services/locations.js?v=168';
import { apiService } from '../services/api.js?v=176';
import { copyText, escapeHtml } from '../utils.js';
import { cardClass } from './components/Card.js';
import { dialogService } from './components/dialogService.js?v=3';
import { noticeService } from './components/notice.js?v=103';

const ATTACHMENTS = [
    { key: 'meat', label: 'Mięso' },
    { key: 'buns', label: 'Bułki' }
];

export function createAdminListsPage(config) {
    let selectedListKey = null;

    const getAllData = () => config.getAllData() || [];
    const getCatalog = () => config.getProductCatalog();
    const getEmployeeCatalog = () => config.getEmployeeCatalog?.();
    const container = () => document.getElementById('adminListsContent');
    const locationSelect = () => document.getElementById('listLocationFilter');
    const searchInput = () => document.getElementById('listSearchInput');
    const monthSelect = () => document.getElementById('listMonthFilter');

    function formatMonthLabel(value) {
        const [month, year] = String(value).split('.');
        if (!month || !year) return String(value);
        const date = new Date(Number(year), Number(month) - 1, 1);
        const label = date.toLocaleString('pl-PL', { month: 'long', year: 'numeric' });
        return label.charAt(0).toUpperCase() + label.slice(1);
    }

    function init() {
        populateLocationFilter();
        populateMonthFilter();
        setupListeners();
        render();
    }

    function refresh() {
        populateLocationFilter();
        populateMonthFilter();
        render();
    }

    function populateMonthFilter() {
        const select = monthSelect();
        if (!select) return;
        const months = Array.from(new Set(getAllData().map(list => list.date?.slice(3)).filter(Boolean))).sort().reverse();
        const current = select.value;
        const allOption = months.length > 1 ? '<option value="all">Wszystkie</option>' : '';
        select.innerHTML = [...months.map(month => `<option value="${month}">${formatMonthLabel(month)}</option>`), allOption].join('');
        if (months.includes(current)) select.value = current;
    }

    function populateLocationFilter() {
        const select = locationSelect();
        if (!select) return;
        const current = select.value;
        const fromCatalog = getPanelLocations(config.getLocationCatalog?.()).map(location => location.name);
        const fromData = getAllData().map(list => list.location).filter(Boolean);
        const locations = Array.from(new Set([...fromCatalog, ...fromData]))
            .sort((a, b) => {
                const indexA = fromCatalog.indexOf(a);
                const indexB = fromCatalog.indexOf(b);
                if (indexA !== -1 && indexB !== -1) return indexA - indexB;
                if (indexA !== -1) return -1;
                if (indexB !== -1) return 1;
                return a.localeCompare(b, 'pl');
            });

        select.innerHTML = [
            '<option value="all">Wszystkie punkty</option>',
            ...locations.map(location => `<option value="${escapeHtml(location)}">${escapeHtml(location)}</option>`)
        ].join('');
        if (locations.includes(current)) select.value = current;
    }

    function setupListeners() {
        locationSelect().addEventListener('change', () => {
            selectedListKey = null;
            render();
        });
        monthSelect()?.addEventListener('change', () => { selectedListKey = null; render(); });

        searchInput().addEventListener('input', () => {
            selectedListKey = null;
            render();
        });

        container().addEventListener('click', async event => {
            const previewButton = event.target.closest('[data-list-preview]');
            const copyButton = event.target.closest('[data-list-copy]');
            const attachmentButton = event.target.closest('[data-list-attachment]');
            if (previewButton) {
                selectedListKey = previewButton.dataset.listPreview;
                render();
                return;
            }

            if (attachmentButton) {
                await showAttachment(findListByKey(selectedListKey), attachmentButton.dataset.listAttachment);
                return;
            }

            if (copyButton) {
                const list = findListByKey(copyButton.dataset.listCopy);
                if (list) await copyListText(list, copyButton);
            }
        });
    }

    function render() {
        const lists = getFilteredLists();
        const selectedList = lists.find(list => getListKey(list) === selectedListKey) || lists[0] || null;
        selectedListKey = selectedList ? getListKey(selectedList) : null;

        if (!lists.length) {
            container().innerHTML = `
                <div class="${cardClass('admin-list-empty')} ">
                    <span class="material-symbols-rounded" aria-hidden="true">content_paste_search</span>
                    <strong>Brak list</strong>
                    <p>Nie znaleziono zapisanych list dla wybranych filtrów.</p>
                </div>
            `;
            return;
        }

        container().innerHTML = `
            <section class="${cardClass('admin-category-card admin-list-panel')} ">
                <div class="admin-product-list admin-list-items" tabindex="0" aria-label="Listy">
                    ${lists.map(list => renderListItem(list, selectedListKey)).join('')}
                </div>
            </section>
            <section class="${cardClass('admin-category-card admin-list-preview')} ">
                ${renderListPreview(selectedList)}
            </section>
        `;
    }

    function getFilteredLists() {
        const location = locationSelect().value;
        const month = monthSelect()?.value || 'all';
        const query = searchInput().value.trim().toLowerCase();

        return [...getAllData()]
            .filter(list => list?.date && list?.location)
            .filter(list => location === 'all' || list.location === location)
            .filter(list => month === 'all' || list.date?.slice(3) === month)
            .filter(list => !query || `${list.location} ${list.date}`.toLowerCase().includes(query))
            .sort((left, right) => getListTimestamp(right) - getListTimestamp(left));
    }

    function renderListItem(list, activeKey) {
        const key = getListKey(list);
        const productsCount = Object.values(list.products || {}).filter(value => Number(value) > 0 || value === true).length;
        const employeesCount = Object.keys(list.employees || {}).length;

        return `
            <button class="admin-product-row admin-list-item ${key === activeKey ? 'is-active' : ''}" type="button" data-list-preview="${escapeHtml(key)}">
                <span class="material-symbols-rounded admin-list-item__icon" aria-hidden="true">content_paste</span>
                <span class="admin-list-item__main">
                    <strong>${escapeHtml(list.date)}</strong>
                    <span>${escapeHtml(list.location)} / ${employeesCount} prac. / ${productsCount} prod.</span>
                </span>
            </button>
        `;
    }

    function renderListPreview(list) {
        if (!list) return '';

        const text = buildListText(list, getCatalog(), getEmployeeCatalog());

        return `
            <div class="admin-list-preview__head">
                <div>
                    <h3>${escapeHtml(list.location)} / ${escapeHtml(list.date)}</h3>
                </div>
                <button class="btn-back admin-save-btn has-unsaved-changes" type="button" data-list-copy="${escapeHtml(getListKey(list))}">
                    <span class="material-symbols-rounded" aria-hidden="true">content_copy</span>
                    Kopiuj
                </button>
            </div>
            <pre class="admin-list-copy-preview" tabindex="0" aria-label="Podgląd listy">${escapeHtml(text)}</pre>
            ${renderAttachments(list)}
        `;
    }

    function renderAttachments(list) {
        const attachments = list.attachments || {};
        const items = ATTACHMENTS.filter(item => attachments[item.key]);
        if (!items.length) return '';

        return `
            <div class="admin-list-attachments">
                <span class="admin-list-attachments__title">Załączniki</span>
                <div class="admin-list-attachments__grid">
                    ${items.map(item => `
                        <button class="admin-list-attachment" type="button" data-list-attachment="${item.key}">
                            <img src="${escapeHtml(apiService.getAttachmentUrl(attachments[item.key]))}?v=${Date.now()}" alt="${item.label}" loading="lazy">
                            <span>${item.label}</span>
                        </button>
                    `).join('')}
                </div>
            </div>
        `;
    }

    async function showAttachment(list, key) {
        const path = list?.attachments?.[key];
        const item = ATTACHMENTS.find(entry => entry.key === key);
        if (!path || !item) return;

        const url = `${apiService.getAttachmentUrl(path)}?v=${Date.now()}`;
        await dialogService.content(
            `<div class="admin-list-attachment__stage"><img class="admin-list-attachment__full" src="${escapeHtml(url)}" alt="${item.label}"></div>`,
            item.label,
            { actions: [{ label: 'Zamknij', value: true, primary: true }] }
        );
    }

    async function copyListText(list, button) {
        const text = buildListText(list, getCatalog(), getEmployeeCatalog());
        const copied = await copyText(text);

        if (!copied) {
            noticeService.toast({ variant: 'danger', text: 'Nie udało się skopiować listy. Spróbuj ponownie.' });
            return;
        }

        button.innerHTML = '<span class="material-symbols-rounded" aria-hidden="true">check</span> Skopiowano';
        button.classList.add('is-copied');
        setTimeout(() => {
            button.innerHTML = '<span class="material-symbols-rounded" aria-hidden="true">content_copy</span> Kopiuj';
            button.classList.remove('is-copied');
        }, 1800);
    }

    function findListByKey(key) {
        return key ? getAllData().find(list => getListKey(list) === key) || null : null;
    }

    return { init, refresh, render };
}
