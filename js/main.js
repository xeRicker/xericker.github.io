import { EMPLOYEE_COLORS, TIME_PRESETS } from './config/data.js';
import { mainRender } from './ui/mainRender.js?v=165';
import { uiShared } from './ui/shared.js?v=5';
import { storageService } from './services/storage.js';
import { apiService } from './services/api.js?v=176';
import { calculateCashDesk } from './services/revenue.js?v=2';
import { getGlovoCommissionRate, loadSettings } from './services/settings.js?v=2';
import { escapeHtml, getFormattedDate, normalizeText, parseAmountInput } from './utils.js';
import { setupPayrollCalculator } from './ui/payrollCalculator.js?v=171';
import { dialogService, enhanceCustomControls, refreshCustomControls } from './ui/components/customControls.js?v=176';
import { getActiveProductCatalog, loadProductCatalog } from './services/products.js?v=162';
import { getActiveEmployees, getEmployeeDisplayName, isEmployeeVisible, loadEmployeeCatalog, resolveEmployee } from './services/employees.js?v=169';
import { getSelectableLocations, loadLocationCatalog } from './services/locations.js?v=168';
import { buildListText } from './services/listFormatter.js';
import { setupBurgerConfigurator } from './ui/burgerConfigurator.js?v=165';
import { createAttachmentFields } from './ui/generatorAttachments.js?v=2';
import { needsAdminAccess, requestAdminAccess, saveAdminAccess } from './services/adminAccess.js?v=103';
import { noticeService } from './ui/components/notice.js?v=103';

let selectedLocation = null;
let workerReports = [];
let workerCalculatorReady = false;
let workerCalculator = null;
let productCatalog = null;
let temporaryEmployeeCounter = 0;
let burgerConfiguratorReady = false;
let attachmentFields = null;
let employeeCatalog = null;
let locationCatalog = null;
let glovoCommissionRate = 0.3;
let isListBusy = false;

const WORKER_STATUS_VARIANTS = {
    loading: 'loading',
    ready: 'success',
    error: 'danger'
};

document.addEventListener('DOMContentLoaded', async () => {
    setupAdminEntry();
    apiService.takeReadFailures();
    productCatalog = getActiveProductCatalog(await loadProductCatalog());
    employeeCatalog = await loadEmployeeCatalog();
    locationCatalog = await loadLocationCatalog();
    glovoCommissionRate = getGlovoCommissionRate(await loadSettings());
    uiShared.renderCatalogStatus(apiService.takeReadFailures());
    mainRender.renderEmployees(document.getElementById('employees'), getActiveEmployees(employeeCatalog), EMPLOYEE_COLORS, TIME_PRESETS);
    mainRender.renderProducts(document.getElementById('products'), productCatalog);
    attachmentFields = createAttachmentFields();
    mainRender.renderLocations(document.getElementById('locationOptions'), getSelectableLocations(locationCatalog));
    renderCategoryNav();
    setupProductSearch();
    enhanceCustomControls();
    restoreState();
    setupEvents();
    setupTabs();
    uiShared.setupAmbientGlow();
});

function setupEvents() {
    document.getElementById('products').addEventListener('click', handleProductClick);
    document.getElementById('products').addEventListener('change', handleProductChange);
    document.getElementById('employees').addEventListener('click', handleEmployeesClick);
    document.getElementById('employees').addEventListener('change', handleEmployeePreset);
    document.getElementById('employees').addEventListener('input', saveState);
    document.getElementById('revenueInput').addEventListener('input', saveState);
    document.getElementById('cardRevenueInput').addEventListener('input', saveState);
    document.getElementById('glovoRevenueInput').addEventListener('input', saveState);

    document.querySelector('.reset-button').addEventListener('click', resetAll);
    document.getElementById('copyButton').addEventListener('click', openLocationSheet);
    document.getElementById('locationOptions').addEventListener('click', handleLocationChoice);
    document.getElementById('locationOverlay').addEventListener('click', uiShared.closeModals);
    document.querySelector('[data-close-location-overlay]')?.addEventListener('click', uiShared.closeModals);
    document.querySelector('[data-close-success]')?.addEventListener('click', uiShared.closeModals);
}

function renderCategoryNav() {
    const chips = document.getElementById('categoryChips');
    if (!chips) return;
    chips.innerHTML = productCatalog.categories.map((category, index) => {
        const label = category.displayName || category.name || `Kategoria ${index + 1}`;
        return `<button class="category-chip" type="button" data-category-index="${index}">${escapeHtml(label)}</button>`;
    }).join('');
    chips.hidden = productCatalog.categories.length === 0;
    chips.addEventListener('click', event => {
        const chip = event.target.closest('[data-category-index]');
        if (!chip) return;
        document.getElementById(`category-${chip.dataset.categoryIndex}`)
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    chips.addEventListener('wheel', event => {
        if (Math.abs(event.deltaX) >= Math.abs(event.deltaY) || chips.scrollWidth <= chips.clientWidth) return;
        const atStart = chips.scrollLeft <= 0;
        const atEnd = chips.scrollLeft + chips.clientWidth >= chips.scrollWidth - 1;
        if ((event.deltaY < 0 && atStart) || (event.deltaY > 0 && atEnd)) return;
        event.preventDefault();
        chips.scrollLeft += event.deltaY;
    }, { passive: false });
}

function setupProductSearch() {
    const input = document.getElementById('productSearch');
    if (!input) return;
    input.addEventListener('input', applyProductFilter);
}

function applyProductFilter() {
    const query = normalizeText(document.getElementById('productSearch')?.value.trim());
    let total = 0;

    productCatalog.categories.forEach((category, index) => {
        const grid = document.querySelector(`.products-grid[data-category-index="${index}"]`);
        if (!grid) return;
        let visible = 0;
        grid.querySelectorAll('.product-card').forEach(card => {
            const matches = !query || normalizeText(card.dataset.name).includes(query);
            card.classList.toggle('is-filtered-out', !matches);
            if (matches) visible += 1;
        });
        total += visible;
        grid.classList.toggle('is-filtered-out', visible === 0);
        document.querySelector(`.category-header[data-category-index="${index}"]`)
            ?.classList.toggle('is-filtered-out', visible === 0);
    });

    const empty = document.getElementById('productSearchEmpty');
    if (empty) empty.hidden = total > 0;
}

async function openLocationSheet() {
    const locations = getSelectableLocations(locationCatalog);
    if (!locations.length) {
        await dialogService.warning('Brak punktów z włączoną widocznością. Dodaj punkt w panelu admina (zakładka Punkty).', 'Nie ma punktu do wyboru');
        return;
    }
    uiShared.showModal('locationSheet');
}

function handleLocationChoice(event) {
    const button = event.target.closest('.location-button');
    if (!button || isListBusy) return;
    const location = getSelectableLocations(locationCatalog).find(item => item.path === button.dataset.locationPath);
    if (!location) return;
    selectedLocation = location;
    uiShared.closeModals();
    generateList();
}

function setupAdminEntry() {
    const adminLink = document.querySelector('.btn-admin');
    if (!adminLink) return;

    adminLink.addEventListener('click', async event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (!needsAdminAccess()) return;

        event.preventDefault();
        if (!(await requestAdminAccess())) return;
        saveAdminAccess();
        window.location.href = adminLink.href;
    });
}

function setupTabs() {
    const tabs = Array.from(document.querySelectorAll('.generator-tab'));
    tabs.forEach(tab => {
        tab.addEventListener('click', async () => {
            const nextTab = tab.dataset.tab;
            await switchTab(nextTab);
        });
        tab.addEventListener('keydown', async event => {
            const index = tabs.indexOf(event.currentTarget);
            const keys = {
                ArrowRight: (index + 1) % tabs.length,
                ArrowLeft: (index - 1 + tabs.length) % tabs.length,
                Home: 0,
                End: tabs.length - 1
            };
            const nextIndex = keys[event.key];
            if (nextIndex === undefined) return;
            event.preventDefault();
            const next = tabs[nextIndex];
            next.focus();
            await switchTab(next.dataset.tab);
        });
    });
}

async function switchTab(tabName) {
    const isGenerator = tabName === 'generator';
    const isBurgers = tabName === 'burgers';
    const generatorPanel = document.getElementById('generatorPanel');
    const burgersPanel = document.getElementById('burgersPanel');
    const workersPanel = document.getElementById('workersPanel');
    const floatingBar = document.getElementById('generatorFloatingBar');

    document.querySelectorAll('.generator-tab').forEach(tab => {
        const active = tab.dataset.tab === tabName;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
        tab.tabIndex = active ? 0 : -1;
    });

    generatorPanel.classList.toggle('is-active', isGenerator);
    burgersPanel.classList.toggle('is-active', isBurgers);
    workersPanel.classList.toggle('is-active', tabName === 'workers');
    floatingBar.classList.toggle('is-hidden', !isGenerator);

    if (isBurgers) {
        await initBurgerConfigurator();
    }

    if (tabName === 'workers') {
        await initWorkerCalculator();
    }
}

async function initBurgerConfigurator() {
    if (burgerConfiguratorReady) return;
    try {
        await setupBurgerConfigurator(document.getElementById('burgersPanel'));
        burgerConfiguratorReady = true;
    } catch (error) {
        console.error(error);
        await dialogService.error('Nie udało się wczytać danych burgerów z database/burgers.json.', 'Błąd konfiguracji');
    }
}

function handleProductClick(e) {
    const btn = e.target.closest('button');
    if (btn && btn.classList.contains('btn-qty')) {
        const name = btn.dataset.name;
        const input = document.getElementById(`input-${name}`);
        let val = parseInt(input.value) || 0;
        val = Math.max(0, val + (btn.dataset.act === 'inc' ? 1 : -1));
        input.value = val;
        mainRender.toggleHighlight(name, val > 0);
        saveState();
        return;
    }

    if (e.target.type === 'checkbox') return;

    const card = e.target.closest('.product-card.type-toggle');
    if (card) {
        const name = card.dataset.name;
        const checkbox = document.getElementById(`checkbox-${name}`);
        if (checkbox) {
            checkbox.checked = !checkbox.checked;
            checkbox.dispatchEvent(new Event('change', { bubbles: true }));
        }
    }
}

function handleProductChange(e) {
    if(e.target.type === 'checkbox') {
        const name = e.target.dataset.name;
        mainRender.toggleHighlight(name, e.target.checked);
        const card = e.target.closest('.product-card');
        if(card) card.classList.toggle('active', e.target.checked);
    }
    saveState();
}

function handleEmployeePreset(e) {
    if(!e.target.classList.contains('hidden-preset-select')) return;
    const id = e.target.dataset.id;
    const [start, end] = e.target.value.split('-');
    document.getElementById(`${id}_od`).value = start;
    document.getElementById(`${id}_do`).value = end;
    e.target.closest('.employee-row').classList.add('active');
    e.target.value = '';
    refreshCustomControls(e.target.closest('.employee-row'));
    saveState();
}

function handleEmployeesClick(e) {
    if (!e.target.closest('[data-add-temporary-employee]')) return;
    addTemporaryEmployee();
}

function addTemporaryEmployee() {
    temporaryEmployeeCounter += 1;
    const employee = {
        id: `temp_employee_${temporaryEmployeeCounter}`,
        name: 'Nowy',
        color: 'var(--primary-soft)'
    };
    const row = mainRender.appendTemporaryEmployee(document.getElementById('employees'), employee, TIME_PRESETS);
    enhanceCustomControls(row);
    row.querySelector('.emp-name-input')?.select();
}

function saveState() {
    const state = {
        products: {},
        employees: {},
        revenue: document.getElementById('revenueInput').value,
        cardRevenue: document.getElementById('cardRevenueInput').value,
        glovoRevenue: document.getElementById('glovoRevenueInput').value
    };

    document.querySelectorAll('.product-card').forEach(card => {
        const name = card.dataset.name;
        const cb = document.getElementById(`checkbox-${name}`);
        const inp = document.getElementById(`input-${name}`);
        if(cb && cb.checked) state.products[name] = 1;
        if(inp && inp.value > 0) state.products[name] = inp.value;
    });

    getActiveEmployees(employeeCatalog).forEach(employee => {
        const id = employee.id;
        const f = document.getElementById(`${id}_od`).value;
        const t = document.getElementById(`${id}_do`).value;
        if(f || t) state.employees[id] = { f, t };
    });

    if (hasPersistedState(state)) {
        storageService.save(state);
    } else {
        storageService.clear();
    }
    mainRender.updateResetBtn();
}

function hasPersistedState(state) {
    return Boolean(
        Object.keys(state.products).length ||
        Object.keys(state.employees).length ||
        state.revenue ||
        state.cardRevenue ||
        state.glovoRevenue
    );
}

function restoreState() {
    const state = storageService.load();
    if(!state) return;

    if(state.revenue) document.getElementById('revenueInput').value = state.revenue;
    if(state.cardRevenue) document.getElementById('cardRevenueInput').value = state.cardRevenue;
    if(state.glovoRevenue) document.getElementById('glovoRevenueInput').value = state.glovoRevenue;

    Object.entries(state.products || {}).forEach(([name, val]) => {
        const cb = document.getElementById(`checkbox-${name}`);
        const inp = document.getElementById(`input-${name}`);
        if(cb) { cb.checked = true; mainRender.toggleHighlight(name, true); }
        if(inp) { inp.value = val; mainRender.toggleHighlight(name, true); }
    });

    Object.entries(state.employees || {}).forEach(([id, times]) => {
        const r = document.getElementById(`${id}_od`).closest('.employee-row');
        document.getElementById(`${id}_od`).value = times.f;
        document.getElementById(`${id}_do`).value = times.t;
        if(times.f && times.t) r.classList.add('active');
    });
    mainRender.updateResetBtn();
    refreshCustomControls();
}

async function resetAll() {
    const confirmed = await dialogService.confirm(
        'Wyczyścić formularz? Zapisane produkty, godziny i kwoty zostaną usunięte.',
        'Wyczyść formularz',
        { destructive: true, confirmLabel: 'Wyczyść' }
    );
    if (!confirmed) return;
    storageService.clear();
    location.reload();
}

function setListBusy(busy) {
    isListBusy = busy;
    const button = document.getElementById('copyButton');
    if (!button) return;
    button.disabled = busy;
    button.setAttribute('aria-busy', busy ? 'true' : 'false');
    button.querySelector('span').textContent = busy ? 'Zapisuję…' : 'Zapisz i skopiuj';
    const status = document.getElementById('generatorStatus');
    if (status) status.textContent = busy ? 'Zapisywanie listy…' : '';
}

async function generateList() {
    if (isListBusy) return;
    const rev = parseAmountInput(document.getElementById('revenueInput').value);
    const card = parseAmountInput(document.getElementById('cardRevenueInput').value);
    const glovo = parseAmountInput(document.getElementById('glovoRevenueInput').value);
    const cash = calculateCashDesk(rev, card, glovo, glovoCommissionRate);
    const date = getFormattedDate();

    if(rev === 0 && !(await dialogService.confirm("Utarg wynosi 0. Kontynuować?", "Pusty utarg"))) return;
    if (cash < 0) {
        await dialogService.warning("Karty i Glovo nie mogą być większe niż utarg lokalu.", "Błąd danych");
        return;
    }

    const data = {
        location: selectedLocation.name,
        date,
        revenue: rev,
        cardRevenue: card,
        glovoRevenue: glovo,
        employees: {},
        products: {}
    };

    collectListEmployees().forEach(({ name, start, end }) => {
        data.employees[name] = `${start},${end}`;
    });

    productCatalog.categories.forEach(category => {
        category.items.forEach(p => {
            const cb = document.getElementById(`checkbox-${p.name}`);
            const inp = document.getElementById(`input-${p.name}`);
            const qty = cb ? (cb.checked ? 1 : 0) : (parseInt(inp.value) || 0);

            if(p.name.includes("Bułki") && qty === 0) {
                data.products[p.name] = 0;
            } else if(qty > 0) {
                data.products[p.name] = qty;
            }
        });
    });

    const listText = buildListText(data, productCatalog, employeeCatalog);
    setListBusy(true);
    try {
        const existingReport = await apiService.fetchReport(selectedLocation.name, date, selectedLocation.path);
        if (existingReport) {
            const overwrite = await dialogService.confirm(
                `Lista dla ${selectedLocation.name} z ${date} już istnieje. Nadpisać?`,
                'Nadpisać listę?',
                { destructive: true, confirmLabel: 'Nadpisz' }
            );
            if (!overwrite) return;
        }

        const photos = attachmentFields?.getSelectedPhotos() || [];
        const attachments = { ...(existingReport?.attachments || {}) };
        (attachmentFields?.getTouchedKeys() || []).forEach(key => delete attachments[key]);
        for (const photo of photos) {
            const path = `database/attachments/${selectedLocation.path}/${date}/${photo.fileName}`;
            await apiService.saveAttachment(path, photo.blob);
            attachments[photo.key] = path;
        }
        if (Object.keys(attachments).length) data.attachments = attachments;

        await apiService.saveReport(data, selectedLocation.path);
        uiShared.showSuccess(listText);
    } catch (error) {
        console.error('List was not saved to GitHub.', error);
        uiShared.showSuccess(listText, { saveError: error });
    } finally {
        setListBusy(false);
    }
}

function collectListEmployees() {
    return Array.from(document.querySelectorAll('.employee-row[data-employee-id]'))
        .map(row => {
            const id = row.dataset.employeeId;
            const start = document.getElementById(`${id}_od`)?.value;
            const end = document.getElementById(`${id}_do`)?.value;
            const name = row.dataset.temporaryEmployee === 'true'
                ? row.querySelector('.emp-name-input')?.value.trim()
                : row.dataset.employeeId;

            return { name, start, end };
        })
        .filter(employee => employee.name && employee.start && employee.end);
}

async function initWorkerCalculator() {
    if (workerCalculatorReady) return;

    setWorkerCalculatorEnabled(false);
    setWorkerDataStatus('Ładowanie danych z bieżącego i poprzedniego miesiąca...', 'loading');
    try {
        workerReports = await apiService.fetchAllData({ recentMonths: 2 });
        workerCalculator = setupPayrollCalculator({
            getReports: () => workerReports,
            employeeSelectId: 'workerCalcEmployee',
            rateInputId: 'workerCalcRate',
            dateFromId: 'workerCalcDateFrom',
            dateToId: 'workerCalcDateTo',
            resultBoxId: 'workerCalcResult',
            resHoursId: 'workerResHours',
            resMoneyId: 'workerResMoney',
            detailsBoxId: 'workerCalcDetails',
            defaultRate: 30,
            employeeLabel: name => getEmployeeDisplayName(name, employeeCatalog),
            isEmployeeAvailable: name => isEmployeeVisible(name, employeeCatalog),
            getEmployeePayroll: name => resolveEmployee(name, employeeCatalog)?.payroll
        });

        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const lastDay = new Date(year, Number(month), 0).getDate();
        workerCalculator.refresh();
        workerCalculator.setDateRange(
            `${year}-${month}-01`,
            `${year}-${month}-${String(lastDay).padStart(2, '0')}`
        );

        workerCalculatorReady = true;
        setWorkerCalculatorEnabled(true);
        setWorkerDataStatus('', 'ready');
    } catch (error) {
        console.error('Worker calculator data unavailable.', error);
        const code = error?.status ? ` (HTTP ${error.status})` : '';
        setWorkerDataStatus(`Nie udało się pobrać danych wynagrodzeń${code}. Sprawdź połączenie z GitHub i spróbuj ponownie.`, 'error');
    }
}

function setWorkerCalculatorEnabled(enabled) {
    const controls = document.getElementById('workerCalculatorControls');
    if (controls) controls.disabled = !enabled;
}

function setWorkerDataStatus(message, state) {
    const status = document.getElementById('workerDataStatus');
    if (!status) return;
    noticeService.render(status, {
        variant: WORKER_STATUS_VARIANTS[state] || 'info',
        text: message,
        showBar: state === 'loading'
    });
}
