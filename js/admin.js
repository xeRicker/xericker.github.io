import { apiService } from './services/api.js?v=176';
import { analytics } from './services/analytics.js?v=6';
import { listDateToIso } from './services/listDates.js';
import { adminRender } from './ui/adminRender.js?v=186';
import { adminProducts } from './ui/adminProducts.js?v=174';
import { createAdminListsPage } from './ui/adminLists.js?v=173';
import { setupPayrollCalculator } from './ui/payrollCalculator.js?v=171';
import { escapeHtml, isLocalhost, renderMaterialIcon } from './utils.js';
import { dialogService, enhanceCustomControls, refreshCustomControls } from './ui/components/customControls.js?v=177';
import { getActiveProductCatalog, loadProductCatalog } from './services/products.js?v=163';
import { getEmployeeDisplayName, isEmployeeVisible, loadEmployeeCatalog, resolveEmployee } from './services/employees.js?v=169';
import { adminEmployees } from './ui/adminEmployees.js?v=177';
import { adminLocations } from './ui/adminLocations.js?v=178';
import { adminPayments } from './ui/adminPayments.js?v=109';
import { adminMarketing } from './ui/adminMarketing.js?v=6';
import { uiShared } from './ui/shared.js?v=5';
import { createLocationResolver, loadLocationCatalog } from './services/locations.js?v=169';
import { getPaymentViews, summarizePayments } from './services/payments.js?v=103';
import { buildPayrollSummaries } from './services/payroll.js?v=2';
import { getGlovoCommissionRate } from './services/settings.js?v=2';
import { clearAdminAccess, hasValidAdminAccess, isAdminLogoutRequested, requestAdminAccess, saveAdminAccess } from './services/adminAccess.js?v=104';

const DEFAULT_DATA_MONTHS = 1;
const PRELOAD_DATA_MONTHS = 4;
const AVERAGE_WINDOW_DAYS = 31;
const REVENUE_PAGE_SIZE = 7;
const HEATMAP_MONTHS_PER_PAGE = 1;

let allData = [];
let sourceData = [];
let statsData = [];
let processedData = [];
let currentData = [];
let currentWeeks = [];
let chartType = 'bar';
let chartDisplayMode = 'combined';
let customRange = { from: '', to: '' };
let viewMode = 'total';
let currentViewData = [];
let revenuePage = 0;
let heatmapPage = 0;
let activeWeekKey = 'all';
let revenueSort = { key: 'date', direction: 'desc' };
let employeeSort = { key: 'name', direction: 'asc' };
let payrollCalculator = null;
let productCatalog = null;
let adminListsPage = null;
let isFullDataLoaded = false;
let isLoadingFullData = false;
let dataLoadGeneration = 0;
let loadedMonthCount = 0;
let availableMonthCount = 0;
let employeeCatalog = null;
let locationCatalog = null;
let locationResolver = null;
let paymentsCatalog = null;

document.addEventListener('DOMContentLoaded', async () => {
    setAdminScrollLocked(true);
    try {
        if ((!isLocalhost() || isAdminLogoutRequested()) && !(await hasValidAdminAccess())) {
            document.body.style.display = 'block';
            if (!(await requestAdminAccess())) return location.href = "index.html";
            saveAdminAccess();
        }
        document.body.style.display = 'block';

        const rawData = await apiService.fetchAllData({ recentMonths: DEFAULT_DATA_MONTHS, onMeta: updateDataLoadInfo });
        if (!rawData.length) {
            showAdminUnavailable(new Error('GitHub nie zwrócił list w wybranym zakresie.'));
            return;
        }

        setupAdminPages();
        apiService.takeReadFailures();
        productCatalog = getActiveProductCatalog(await loadProductCatalog());
        employeeCatalog = await loadEmployeeCatalog();
        locationCatalog = await loadLocationCatalog();
        locationResolver = createLocationResolver(locationCatalog);

        sourceData = rawData;
        allData = applyLocationCatalog(sourceData);
        statsData = applyStatisticsFilter(allData);
        if (!allData.length) {
            showAdminUnavailable(new Error('Wszystkie punkty z wybranego zakresu są w archiwum.'));
            return;
        }

        await adminProducts.init(document.getElementById('adminProductsPage'));
        await adminEmployees.init(document.getElementById('adminEmployeesPage'));
        adminEmployees.onSaved = catalog => {
            employeeCatalog = catalog;
            updateView();
        };
        adminLocations.onSaved = catalog => {
            locationCatalog = catalog;
            locationResolver = createLocationResolver(locationCatalog);
            applyLoadedData(sourceData);
        };
        await adminLocations.init(document.getElementById('adminLocationsPage'));
        adminPayments.onSaved = catalog => {
            paymentsCatalog = catalog;
            updateView();
        };
        adminPayments.onSettingsSaved = () => {
            processedData = processReports();
            handleMonthChange(processedData);
        };
        await adminPayments.init(document.getElementById('adminPaymentsPage'));
        paymentsCatalog = adminPayments.getCatalog();
        await adminMarketing.init(document.getElementById('adminMarketingPage'));
        uiShared.renderCatalogStatus(apiService.takeReadFailures());
        adminListsPage = createAdminListsPage({
            getAllData: () => allData,
            getProductCatalog: () => productCatalog,
            getEmployeeCatalog: () => employeeCatalog,
            getLocationCatalog: () => locationCatalog,
            buildSymbolIcon: (...args) => adminRender.buildSymbolIcon(...args)
        });

        processedData = processReports();
        adminListsPage.init();
        initUI(processedData);
        preloadOlderMonths();
    } catch (error) {
        console.error('Admin panel unavailable.', error);
        showAdminUnavailable(error);
    }
});

function applyLocationCatalog(reports) {
    if (!locationResolver) return reports;
    return reports
        .filter(report => !locationResolver.isArchived(report.location))
        .map(report => {
            const name = locationResolver.nameFor(report.location);
            return name === report.location ? report : { ...report, location: name };
        });
}

function applyStatisticsFilter(reports) {
    if (!locationResolver) return reports;
    return reports.filter(report => locationResolver.inStatistics(report.location));
}

function processReports() {
    return analytics.processReports(statsData, {
        glovoCommissionRate: getGlovoCommissionRate(adminPayments.getSettings())
    });
}

function showAdminUnavailable(error) {
    document.body.style.display = 'block';
    const loader = document.getElementById('globalLoader');
    if (!loader) return;

    const code = error?.status ? `HTTP ${error.status}` : 'Błąd połączenia';
    const details = error?.message || 'Nie udało się pobrać danych z GitHub.';
    loader.classList.remove('hidden');
    loader.innerHTML = `
        <div class="status-card status-card--danger" role="alert">
            ${renderMaterialIcon('cloud_off', 'status-card__icon')}
            <h1 class="status-card__title">Panel jest obecnie niedostępny</h1>
            <p class="status-card__text">Nie udało się załadować danych.</p>
            <p class="status-card__code">Kod błędu: ${escapeHtml(code)}</p>
            <p class="status-card__text">${escapeHtml(details)}</p>
        </div>
    `;
}

function setAdminScrollLocked(locked) {
    document.documentElement.classList.toggle('admin-scroll-locked', locked);
    document.body.classList.toggle('admin-scroll-locked', locked);
    document.documentElement.style.overflow = locked ? 'hidden' : '';
    document.body.style.overflow = locked ? 'hidden' : '';
}

function initUI(data) {
    uiShared.setupAmbientGlow();
    populateMonthFilter(data);
    enhanceCustomControls();
    setupListeners();

    const monthSelect = document.getElementById('monthFilter');
    if (monthSelect.options.length > 0) {
        monthSelect.selectedIndex = 0;
        handleMonthChange(data);
    }

    document.getElementById('loading').style.display = 'none';
    document.getElementById('revenueTable').style.display = 'table';
    hideGlobalLoader();

    initCalculator();
}

function setupAdminPages() {
    document.getElementById('loadAllDataBtn')?.addEventListener('click', loadFullDataInBackground);
    document.getElementById('loadDataRange')?.addEventListener('change', updateLoadButtonLabel);
    document.querySelectorAll('.admin-page-tab').forEach(tab => {
        tab.addEventListener('click', async () => {
            await switchAdminPage(tab.dataset.adminTab);
        });
    });
    switchAdminPage('revenue');
}

function stopDataPreload() {
    dataLoadGeneration += 1;
}

function setTopProgress(percent) {
    const topProgressBar = document.getElementById('adminTopProgressBar');
    if (!topProgressBar) return;
    topProgressBar.hidden = false;
    topProgressBar.style.width = `${Math.max(5, percent)}%`;
}

function hideTopProgress(delay = 600) {
    const topProgressBar = document.getElementById('adminTopProgressBar');
    if (!topProgressBar) return;
    setTimeout(() => {
        topProgressBar.hidden = true;
        topProgressBar.style.width = '0%';
    }, delay);
}

async function preloadOlderMonths() {
    const generation = ++dataLoadGeneration;
    const targetMonths = Math.min(PRELOAD_DATA_MONTHS, availableMonthCount || PRELOAD_DATA_MONTHS);

    for (let months = DEFAULT_DATA_MONTHS + 1; months <= targetMonths; months += 1) {
        if (generation !== dataLoadGeneration || isFullDataLoaded) return;

        try {
            const data = await apiService.fetchAllData({
                recentMonths: months,
                onMeta: updateDataLoadInfo,
                onProgress: progress => {
                    if (generation === dataLoadGeneration) setTopProgress(progress.percent);
                }
            });
            if (generation !== dataLoadGeneration) return;
            if (data.length) applyLoadedData(data);
        } catch (error) {
            if (generation !== dataLoadGeneration) return;
            setDataLoadStatus(formatDataLoadError(error), 'error');
            hideTopProgress(0);
            return;
        }
    }

    if (generation === dataLoadGeneration) hideTopProgress();
}

async function loadFullDataInBackground() {
    if (isLoadingFullData) return;

    const button = document.getElementById('loadAllDataBtn');
    const topProgressBar = document.getElementById('adminTopProgressBar');
    const selectedRange = Number(document.getElementById('loadDataRange')?.value || 0);
    if (!selectedRange && isFullDataLoaded) return;
    const requestedMonths = selectedRange ? Math.max(selectedRange, loadedMonthCount) : null;
    stopDataPreload();
    isLoadingFullData = true;
    setDataLoadStatus('', '');
    setLoadAllButtonState(button, 'Pobieranie danych…', true);
    if (topProgressBar) {
        topProgressBar.hidden = false;
        topProgressBar.style.width = '5%';
    }

    try {
        const fullData = await apiService.fetchAllData({
            recentMonths: requestedMonths,
            force: true,
            onMeta: updateDataLoadInfo,
            onProgress: progress => {
                setLoadAllButtonState(button, 'Pobieranie danych…', true);
                if (topProgressBar) {
                    topProgressBar.style.width = `${Math.max(5, progress.percent)}%`;
                }
            }
        });

        if (!fullData.length) {
            setLoadAllButtonState(button, 'Brak danych', false);
            setDataLoadStatus('GitHub odpowiedział, ale nie znaleziono danych dla wybranego zakresu.', 'empty');
            if (topProgressBar) topProgressBar.hidden = true;
            return;
        }

        if (topProgressBar) topProgressBar.style.width = '100%';
        isFullDataLoaded = !selectedRange || loadedMonthCount >= availableMonthCount;
        applyLoadedData(fullData);
        setLoadAllButtonState(button, isFullDataLoaded ? 'Pobrano wszystko' : 'Pobrano dane', false, isFullDataLoaded);
    } catch (error) {
        console.error(error);
        setLoadAllButtonState(button, 'Błąd pobierania', false);
        setDataLoadStatus(formatDataLoadError(error), 'error');
    } finally {
        isLoadingFullData = false;
        hideTopProgress();
    }
}

function setLoadAllButtonState(button, label, busy, done = false) {
    if (!button) return;
    button.disabled = busy || done;
    button.classList.toggle('is-saving', busy);
    button.classList.toggle('is-clean', done);
    button.classList.toggle('is-loaded', !busy && !done && label === 'Pobrano dane');
    button.innerHTML = `
        <span class="material-symbols-rounded admin-load-all-icon ${busy || done ? '' : 'is-attention'}" aria-hidden="true">${done || label === 'Pobrano dane' ? 'check' : 'database'}</span>
        ${escapeHtml(label)}
    `;
}

function formatDataLoadError(error) {
    const code = error?.status ? `HTTP ${error.status}` : 'Błąd połączenia';
    return `${code}: ${error?.message || 'Nie udało się połączyć z GitHubem.'}`;
}

function setDataLoadStatus(message, state) {
    const status = document.getElementById('dataLoadStatus');
    if (!status) return;
    status.hidden = !message;
    status.className = `admin-load-status ${state ? `admin-load-status--${state}` : ''}`;
    status.textContent = message;
}

function applyLoadedData(data) {
    const activeMonth = document.getElementById('monthFilter')?.value || '';

    sourceData = data;
    allData = applyLocationCatalog(sourceData);
    statsData = applyStatisticsFilter(allData);
    processedData = processReports();
    currentData = [];
    currentWeeks = [];
    activeWeekKey = 'all';

    populateMonthFilter(processedData);
    restoreMonthSelection(activeMonth);
    adminListsPage.refresh();
    refreshCustomControls();

    if (document.getElementById('monthFilter').options.length > 0) {
        handleMonthChange(processedData);
    }

    payrollCalculator?.refresh();
}

function restoreMonthSelection(value) {
    const select = document.getElementById('monthFilter');
    if (!select) return;
    if (value && Array.from(select.options).some(option => option.value === value)) {
        select.value = value;
        return;
    }
    select.selectedIndex = 0;
}

async function switchAdminPage(pageName) {
    const currentTab = activeAdminTab();
    if (currentTab === pageName) return;
    if (!(await confirmActiveDiscard())) return;

    document.querySelectorAll('.admin-page-tab').forEach(tab => {
        const active = tab.dataset.adminTab === pageName;
        tab.classList.toggle('is-active', active);
        if (active) tab.setAttribute('aria-current', 'page');
        else tab.removeAttribute('aria-current');
    });

    document.querySelector(`[data-admin-tab="${pageName}"]`)
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });

    document.querySelectorAll('[data-admin-page]').forEach(section => {
        section.hidden = section.dataset.adminPage !== pageName;
    });

    if (pageName === 'lists') adminListsPage?.refresh();
}

function hideGlobalLoader() {
    const loader = document.getElementById('globalLoader');
    if (loader) {
        loader.classList.add('hidden');
        setAdminScrollLocked(false);
        setTimeout(() => loader.style.display = 'none', 500);
    }
}

function populateMonthFilter(data) {
    const select = document.getElementById('monthFilter');
    const months = Array.from(new Set(data.map(day => getMonthKey(day.dateObj)))).sort().reverse();

    const monthOptions = months.map(value => {
        const [year, month] = value.split('-');
        const monthName = new Date(year, month - 1, 1).toLocaleString('pl-PL', { month: 'long' });
        const label = monthName.charAt(0).toUpperCase() + monthName.slice(1);
        return `<option value="${value}">${value} (${label})</option>`;
    });

    const allOption = months.length > 1 ? '<option value="all">Wszystkie</option>' : '';
    const rangeOption = '<option value="custom">Własny zakres dat</option>';
    select.innerHTML = [...monthOptions, allOption, rangeOption].join('');
}

function handleMonthChange(fullData) {
    const value = document.getElementById('monthFilter').value;
    const isAllMonths = value === 'all';
    const isCustomRange = value === 'custom';
    const [year, month] = value.split('-');

    if (isCustomRange) {
        currentData = filterByCustomRange(fullData);
    } else {
        currentData = isAllMonths ? fullData : analytics.filterByMonth(fullData, year, month);
    }

    revenuePage = 0;
    heatmapPage = 0;
    toggleDateRangeControls(isCustomRange);
    populateRangeBounds(fullData);
    const weekTabDefaults = isAllMonths
        ? { label: 'Cały okres', showWeeks: false }
        : isCustomRange ? { label: 'Cały zakres' } : {};
    buildWeekTabs(currentData, weekTabDefaults);
    activeWeekKey = 'all';
    updateView();
    syncPayrollDateRange(fullData, { year, month, isAllMonths, isCustomRange });
}

function syncPayrollDateRange(fullData, { year, month, isAllMonths, isCustomRange }) {
    if (isCustomRange) {
        payrollCalculator?.setDateRange(customRange.from, customRange.to);
        return;
    }

    if (isAllMonths) {
        const newest = fullData[0];
        const oldest = fullData[fullData.length - 1];
        if (newest && oldest) {
            payrollCalculator?.setDateRange(listDateToIso(oldest.dateStr), listDateToIso(newest.dateStr));
        }
        return;
    }

    const lastDay = new Date(year, month, 0).getDate();
    payrollCalculator?.setDateRange(
        `${year}-${month}-01`,
        `${year}-${month}-${String(lastDay).padStart(2, '0')}`
    );
}

function filterByCustomRange(data) {
    if (!isCustomRangeReady()) return data;
    return data.filter(day => {
        const iso = listDateToIso(day.dateStr);
        return iso >= customRange.from && iso <= customRange.to;
    });
}

function isCustomRangeReady() {
    return Boolean(customRange.from && customRange.to && customRange.from <= customRange.to);
}

function setCustomRangeBound(bound, value) {
    customRange[bound] = value;
    if (customRange.from && customRange.to && customRange.from > customRange.to) {
        customRange[bound === 'from' ? 'to' : 'from'] = value;
        const input = document.getElementById(bound === 'from' ? 'rangeTo' : 'rangeFrom');
        if (input) input.value = value;
    }
    refreshCustomControls();
    handleMonthChange(processedData);
}

function toggleDateRangeControls(visible) {
    const controls = document.getElementById('dateRangeControls');
    if (controls) controls.hidden = !visible;
    if (!visible) {
        customRange = { from: '', to: '' };
        const from = document.getElementById('rangeFrom');
        const to = document.getElementById('rangeTo');
        if (from) from.value = '';
        if (to) to.value = '';
    }
}

function populateRangeBounds(data) {
    const from = document.getElementById('rangeFrom');
    const to = document.getElementById('rangeTo');
    if (!from || !to || !data.length) return;
    const dates = data.map(day => listDateToIso(day.dateStr)).filter(Boolean).sort();
    from.max = dates[dates.length - 1];
    to.min = dates[0];
    from.min = dates[0];
    to.max = dates[dates.length - 1];
}

function buildWeekTabs(data, { label = 'Cały miesiąc', showWeeks = true } = {}) {
    const tabsContainer = document.getElementById('weekTabsContainer');
    tabsContainer.innerHTML = '';
    currentWeeks = [];

    tabsContainer.appendChild(createWeekTab('all', label, true));
    if (!showWeeks) return;

    const sorted = [...data].sort((a, b) => a.timestamp - b.timestamp);
    let bucket = [];

    sorted.forEach(day => {
        bucket.push(day);
        if (day.dayOfWeek === 'niedziela') {
            currentWeeks.push(bucket);
            bucket = [];
        }
    });

    if (bucket.length) currentWeeks.push(bucket);

    currentWeeks.forEach((weekData, index) => {
        const start = weekData[0].dateStr.slice(0, 5);
        const end = weekData[weekData.length - 1].dateStr.slice(0, 5);
        tabsContainer.appendChild(createWeekTab(String(index), `T${index + 1} (${start}–${end})`));
    });
}

function createWeekTab(key, label, isActive = false) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'week-tab';
    tab.classList.toggle('active', isActive);
    tab.dataset.week = key;
    tab.innerText = label;
    tab.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    tab.onclick = () => selectWeek(key);
    return tab;
}

function selectWeek(key) {
    activeWeekKey = key;
    document.querySelectorAll('.week-tab').forEach(node => {
        const active = node.dataset.week === key;
        node.classList.toggle('active', active);
        node.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    revenuePage = 0;
    heatmapPage = 0;
    updateView();
}

function updateRevenueSortState() {
    document.querySelectorAll('#revenueTable thead th[data-sort]').forEach(node => {
        if (node !== revenueSort.th) {
            node.setAttribute('aria-sort', 'none');
            return;
        }
        node.setAttribute('aria-sort', revenueSort.direction === 'asc' ? 'ascending' : 'descending');
    });
}

function activeAdminTab() {
    return document.querySelector('.admin-page-tab.is-active')?.dataset.adminTab;
}

function hasActiveUnsavedChanges() {
    const tab = activeAdminTab();
    if (tab === 'products') return adminProducts.hasUnsavedChanges();
    if (tab === 'employees') return adminEmployees.hasUnsavedChanges();
    if (tab === 'locations') return adminLocations.hasUnsavedChanges();
    if (tab === 'payments') return adminPayments.hasUnsavedChanges();
    return false;
}

async function confirmActiveDiscard() {
    const tab = activeAdminTab();
    if (tab === 'products') return adminProducts.confirmDiscardChanges();
    if (tab === 'employees') return adminEmployees.confirmDiscardChanges();
    if (tab === 'locations') return adminLocations.confirmDiscardChanges();
    if (tab === 'payments') return adminPayments.confirmDiscardChanges();
    return true;
}

function setupListeners() {
    document.getElementById('monthFilter')?.addEventListener('change', () => handleMonthChange(processedData));

    document.getElementById('chartTypeSelect')?.addEventListener('change', event => {
        chartType = event.target.value;
        updateChart();
    });

    document.getElementById('chartDisplaySelect')?.addEventListener('change', event => {
        chartDisplayMode = event.target.value;
        updateChart();
    });

    document.getElementById('rangeFrom')?.addEventListener('change', event => {
        setCustomRangeBound('from', event.target.value);
    });

    document.getElementById('rangeTo')?.addEventListener('change', event => {
        setCustomRangeBound('to', event.target.value);
    });

    document.getElementById('summarySection')?.addEventListener('click', event => {
        if (event.target.closest('[data-load-more-data]')) loadFullDataInBackground();
    });

    const viewModeButtons = document.querySelectorAll('.view-toggle .view-btn');
    viewModeButtons.forEach(button => {
        button.setAttribute('aria-pressed', button.classList.contains('active') ? 'true' : 'false');
        button.onclick = event => {
            viewModeButtons.forEach(node => {
                node.classList.remove('active');
                node.setAttribute('aria-pressed', 'false');
            });
            event.currentTarget.classList.add('active');
            event.currentTarget.setAttribute('aria-pressed', 'true');
            viewMode = event.currentTarget.dataset.view;
            updateView();
        };
    });

    document.querySelectorAll('#revenueTable thead th[data-sort]').forEach(th => {
        const sortRevenue = () => {
            const key = th.dataset.sort;
            revenueSort.direction = revenueSort.key === key && revenueSort.direction === 'asc' ? 'desc' : 'asc';
            revenueSort.key = key;
            revenueSort.th = th;
            revenuePage = 0;
            updateRevenueSortState();
            renderRevenueTable();
        };
        th.addEventListener('click', sortRevenue);
        th.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                sortRevenue();
            }
        });
    });

    document.querySelectorAll('#employeeTable thead th[data-employee-sort]').forEach(th => {
        const sortEmployees = () => {
            const key = th.dataset.employeeSort;
            employeeSort.direction = employeeSort.key === key && employeeSort.direction === 'asc' ? 'desc' : 'asc';
            employeeSort.key = key;
            document.querySelectorAll('#employeeTable thead th[data-employee-sort]').forEach(node => {
                node.setAttribute('aria-sort', node === th ? (employeeSort.direction === 'asc' ? 'ascending' : 'descending') : 'none');
            });
            updateView();
        };
        th.addEventListener('click', sortEmployees);
        th.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                sortEmployees();
            }
        });
    });

    const logoutBtn = document.getElementById('adminBackBtn') || document.querySelector('.btn-back[href="index.html"]');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async event => {
            event.preventDefault();
            if (!(await confirmActiveDiscard())) return;
            if (isLoadingFullData) {
                const confirmed = await dialogService.confirm(
                    'Dane są w trakcie pobierania z bazy. Czy na pewno chcesz się wylogować?',
                    'Trwa pobieranie danych'
                );
                if (confirmed) logoutAdmin();
            } else if (allData && allData.length > 0) {
                const confirmed = await dialogService.confirm(
                    'Czy na pewno chcesz się wylogować? Przy następnym wejściu trzeba będzie ponownie podać hasło.',
                    'Wylogowanie z panelu'
                );
                if (confirmed) logoutAdmin();
            } else {
                logoutAdmin();
            }
        });
    }

    window.addEventListener('beforeunload', event => {
        if (!hasActiveUnsavedChanges()) return;
        event.preventDefault();
        event.returnValue = '';
    });
}

function logoutAdmin() {
    clearAdminAccess();
    window.location.href = 'index.html';
}

function updateView() {
    const ctx = document.getElementById('revenueChart')?.getContext('2d');
    const monthValue = document.getElementById('monthFilter')?.value || '';
    const baseData = getActiveWeekData();

    currentViewData = baseData;
    const paymentsSnapshot = getPaymentsSnapshot();

    if (ctx) {
        adminRender.renderSummary(document.getElementById('summarySection'), currentViewData, {
            ...getRenderOptions(),
            revenueTarget: getRevenueTargetKpi(),
            paymentsSummary: paymentsSnapshot?.summary
        });
        updateChart();
        adminRender.renderLocationPerformance(
            document.getElementById('locationPerformanceSection'),
            currentViewData,
            getRenderOptions()
        );
        renderHeatmapSection(currentViewData, monthValue);
        const employeeStats = analytics.calculateEmployeeStats(currentViewData)
            .filter(employee => isEmployeeVisible(employee.name, employeeCatalog))
            .sort(compareEmployees);
        adminRender.renderEmployeeTable(document.querySelector('#employeeTable tbody'), employeeStats, employeeCatalog);
    }

    bindPaymentsTile(paymentsSnapshot);
    renderPayrollReminder();
    renderWeeklyOverview();
    renderRevenueTable();
}

function getRevenueTargetKpi() {
    const rolling = analytics.getRollingAverage(processedData, AVERAGE_WINDOW_DAYS);
    const target = adminPayments.getSettings().dailyRevenueTarget;

    return {
        rolling,
        target,
        comparison: rolling ? analytics.getTargetComparison(rolling.averageDay, target) : null,
        trend: analytics.getRecentTrend(processedData)
    };
}

function getPaymentsSnapshot() {
    if (!paymentsCatalog) return null;

    const reference = new Date();
    const allViews = getPaymentViews(paymentsCatalog, { includeArchived: true }, reference);
    const views = allViews.filter(view => !view.archived);
    const summary = summarizePayments(views, reference, allViews);
    const openViews = views.filter(view => view.isOpen);
    const revenueTotal = currentViewData.reduce((sum, day) => sum + day.total, 0);

    return { summary, openViews, revenueTotal };
}

function bindPaymentsTile(snapshot) {
    const tile = document.querySelector('[data-open-payments-tile]');
    if (!tile || !snapshot) return;
    tile.addEventListener('click', () => openPaymentsOverlay(snapshot));
}

async function openPaymentsOverlay(snapshot) {
    const action = await dialogService.content(
        adminRender.buildPaymentsOverlay(snapshot),
        'Opłaty',
        {
            actions: [
                { label: 'Zamknij', value: false },
                { label: 'Otwórz Opłaty', value: 'open-payments', primary: true }
            ]
        }
    );
    if (action === 'open-payments') switchAdminPage('payments');
}

function renderPayrollReminder() {
    const container = document.getElementById('payrollReminderSection');
    if (!container) return;
    adminRender.renderPayrollReminder(
        container,
        buildPayrollSummaries(employeeCatalog, statsData, new Date())
    );
}

function renderWeeklyOverview() {
    const container = document.getElementById('weeklyOverviewSection');
    if (!container) return;
    if (!currentWeeks.length) {
        container.innerHTML = '';
        return;
    }
    adminRender.renderWeeklyOverview(container, buildWeekSummaries(), activeWeekKey, viewMode);
    container.querySelectorAll('[data-week-key]').forEach(card => {
        card.addEventListener('click', () => selectWeek(card.dataset.weekKey));
    });
}

function getWeekMetric(day) {
    if (viewMode === 'cards') return day.cardTotal;
    if (viewMode === 'glovo') return day.glovoNetTotal;
    return day.total;
}

function buildWeekSummaries() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const weeks = currentWeeks.map((days, index) => {
        const revenueDays = days.filter(day => day.hasRevenueData !== false);
        const total = revenueDays.reduce((sum, day) => sum + getWeekMetric(day), 0);
        return {
            key: String(index),
            index,
            days: revenueDays.length,
            total,
            averageDay: revenueDays.length ? total / revenueDays.length : 0,
            start: days[0]?.dateStr.slice(0, 5) || '',
            end: days[days.length - 1]?.dateStr.slice(0, 5) || '',
            isCurrent: days.some(day => day.dateObj.getTime() === today.getTime()),
            hasRevenue: revenueDays.length > 0
        };
    });

    weeks.forEach((week, index) => {
        const previous = weeks[index - 1];
        week.deltaPercent = previous && previous.hasRevenue && previous.averageDay && week.hasRevenue
            ? ((week.averageDay - previous.averageDay) / previous.averageDay) * 100
            : null;
    });

    const revenueWeeks = weeks.filter(week => week.hasRevenue);
    const comparable = revenueWeeks.filter(week => week.days >= 5);
    const pool = comparable.length ? comparable : revenueWeeks;
    const best = pool.reduce((leader, week) => (!leader || week.averageDay > leader.averageDay ? week : leader), null);
    if (best && weeks.length > 1) best.isBest = true;

    const scored = pool.filter(week => !week.isCurrent);
    if (scored.length > 1) {
        const worst = scored.reduce((laggard, week) => (week.averageDay < laggard.averageDay ? week : laggard), scored[0]);
        if (worst !== best) worst.isWorst = true;
    }

    const topRevenue = revenueWeeks.reduce((leader, week) => (!leader || week.total > leader.total ? week : leader), null);
    if (topRevenue && topRevenue.total > 0 && weeks.length > 1) topRevenue.isTopRevenue = true;

    return weeks;
}

function updateChart() {
    const canvas = document.getElementById('revenueChart');
    const wrapper = canvas?.closest('.chart-wrapper');
    const ctx = canvas?.getContext('2d');
    if (!ctx || !wrapper) return;

    const chartData = getChartData();
    const isEmpty = !chartData.length
        || (chartDisplayMode === 'split' && !adminRender.getVisibleLocations(chartData).length);

    wrapper.querySelector('.chart-wrapper__empty')?.remove();
    if (isEmpty) {
        adminRender.destroyChart();
        wrapper.classList.add('is-empty');
        wrapper.insertAdjacentHTML('beforeend', `<div class="chart-wrapper__empty">${renderMaterialIcon('event_busy')}<span>Brak danych w wybranym zakresie dat.</span></div>`);
        return;
    }

    wrapper.classList.remove('is-empty');
    adminRender.renderChart(ctx, chartData, chartType, getRenderOptions());
}

function getChartData() {
    const data = !isCustomRangeReady()
        ? currentViewData
        : currentViewData.filter(day => {
            const iso = listDateToIso(day.dateStr);
            return iso >= customRange.from && iso <= customRange.to;
        });
    return data.filter(day => day.hasRevenueData !== false);
}

function renderHeatmapSection(data, monthValue) {
    const container = document.getElementById('heatmapContainer');
    const pager = document.getElementById('heatmapPager');
    if (!container) return;

    data = data.filter(day => day.hasRevenueData !== false);
    if (!data.length) {
        container.innerHTML = '<div class="heatmap-empty-note">Brak dni z utargiem w wybranym okresie.</div>';
        if (pager) {
            pager.hidden = true;
            pager.innerHTML = '';
        }
        return;
    }

    if (monthValue !== 'all' && monthValue !== 'custom') {
        heatmapPage = 0;
        if (pager) {
            pager.hidden = true;
            pager.innerHTML = '';
        }
        const [year, month] = monthValue.split('-');
        adminRender.renderHeatmap(container, data, year, month, getRenderOptions());
        return;
    }

    const monthKeys = Array.from(new Set(data.map(day => getMonthKey(day.dateObj)))).sort().reverse();
    const totalPages = Math.max(1, Math.ceil(monthKeys.length / HEATMAP_MONTHS_PER_PAGE));
    heatmapPage = Math.min(heatmapPage, totalPages - 1);
    const pageKeys = monthKeys.slice(heatmapPage * HEATMAP_MONTHS_PER_PAGE, (heatmapPage + 1) * HEATMAP_MONTHS_PER_PAGE);
    const pageKey = pageKeys[0];
    if (!pageKey) {
        container.innerHTML = '';
        if (pager) pager.hidden = true;
        return;
    }

    const [year, month] = pageKey.split('-');
    adminRender.renderHeatmap(container, data, year, month, getRenderOptions(), formatMonthLabel(year, month));
    renderPager(pager, {
        page: heatmapPage,
        totalPages,
        label: `${heatmapPage + 1} / ${totalPages}`,
        onPrev: () => {
            heatmapPage -= 1;
            renderHeatmapSection(data, monthValue);
        },
        onNext: () => {
            heatmapPage += 1;
            renderHeatmapSection(data, monthValue);
        }
    });
}

function renderPager(container, { page, totalPages, label, onPrev, onNext, alwaysShow = false }) {
    if (!container) return;
    if (totalPages <= 1 && !alwaysShow) {
        container.hidden = true;
        container.innerHTML = '';
        return;
    }

    container.hidden = false;
    container.innerHTML = `
        <button class="admin-pager__btn" type="button" data-pager="prev" ${page === 0 ? 'disabled' : ''} aria-label="Poprzednia strona">${renderMaterialIcon('chevron_left')}</button>
        <span class="admin-pager__label">${escapeHtml(label)}</span>
        <button class="admin-pager__btn" type="button" data-pager="next" ${page >= totalPages - 1 ? 'disabled' : ''} aria-label="Następna strona">${renderMaterialIcon('chevron_right')}</button>
    `;
    container.querySelector('[data-pager="prev"]')?.addEventListener('click', () => {
        if (page > 0) onPrev();
    });
    container.querySelector('[data-pager="next"]')?.addEventListener('click', () => {
        if (page < totalPages - 1) onNext();
    });
}

function getActiveWeekData() {
    if (activeWeekKey === 'all') return currentData;
    return currentWeeks[Number(activeWeekKey)] || currentData;
}

function renderRevenueTable() {
    const revenueData = currentViewData.filter(day => day.hasRevenueData !== false);
    const sorted = [...revenueData].sort((a, b) => compareRevenueRows(a, b, revenueSort));
    const pager = document.getElementById('revenueTablePager');
    const totalPages = Math.max(1, Math.ceil(sorted.length / REVENUE_PAGE_SIZE));
    revenuePage = Math.min(revenuePage, totalPages - 1);
    const pageRows = sorted.slice(revenuePage * REVENUE_PAGE_SIZE, (revenuePage + 1) * REVENUE_PAGE_SIZE);
    const slotRows = sorted.length
        ? Array.from({ length: REVENUE_PAGE_SIZE }, (_, index) => pageRows[index] || { placeholder: true, key: `slot-${index}` })
        : [];

    adminRender.renderTable(document.querySelector('#revenueTable tbody'), slotRows, getRenderOptions());
    renderPager(pager, {
        page: revenuePage,
        totalPages,
        label: `Strona ${revenuePage + 1} z ${totalPages}`,
        alwaysShow: true,
        onPrev: () => {
            revenuePage -= 1;
            renderRevenueTable();
        },
        onNext: () => {
            revenuePage += 1;
            renderRevenueTable();
        }
    });
}

function updateDataLoadInfo(meta) {
    loadedMonthCount = meta?.loadedMonths || 0;
    availableMonthCount = meta?.availableMonths || 0;
    const info = document.getElementById('dataLoadInfo');
    if (info) info.textContent = `Załadowane: ${loadedMonthCount} / dostępne: ${availableMonthCount} miesięcy`;
}

function updateLoadButtonLabel() {
    const select = document.getElementById('loadDataRange');
    const button = document.getElementById('loadAllDataBtn');
    if (!select || !button || isLoadingFullData) return;
    const label = select.value === '0' ? 'Wszystko' : `Ostatnie ${select.value} mies.`;
    button.title = `Załaduj: ${label}`;
    if (select.value === '0' && isFullDataLoaded) {
        setLoadAllButtonState(button, 'Pobrano wszystko', false, true);
        return;
    }
    button.disabled = false;
    button.classList.remove('is-loaded', 'is-clean');
    button.innerHTML = `
        <span class="material-symbols-rounded admin-load-all-icon is-attention" aria-hidden="true">database</span>
        Załaduj dane
    `;
}

function getMonthKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(year, month) {
    const date = new Date(year, month - 1, 1);
    const label = date.toLocaleString('pl-PL', { month: 'long', year: 'numeric' });
    return label.charAt(0).toUpperCase() + label.slice(1);
}

function compareRevenueRows(a, b, sort) {
    const multiplier = sort.direction === 'asc' ? 1 : -1;

    if (sort.key === 'date') return (a.timestamp - b.timestamp) * multiplier;
    if (sort.key === 'dayOfWeek') {
        return a.dayOfWeek.localeCompare(b.dayOfWeek, 'pl') * multiplier;
    }
    if (sort.key === 'glovoDisplay') {
        return (getGlovoDisplayValue(a) - getGlovoDisplayValue(b)) * multiplier;
    }
    return ((a[sort.key] || 0) - (b[sort.key] || 0)) * multiplier;
}

function getRenderOptions() {
    return {
        viewMode,
        chartMode: chartDisplayMode,
        employeeCatalog
    };
}

function getGlovoDisplayValue(entry) {
    return entry.glovoNetTotal;
}

function compareEmployees(a, b) {
    const multiplier = employeeSort.direction === 'asc' ? 1 : -1;
    if (employeeSort.key === 'name') return a.name.localeCompare(b.name, 'pl') * multiplier;
    if (employeeSort.key === 'hours') return (a.hours - b.hours) * multiplier;
    if (employeeSort.key === 'percent') return ((a.hours / 160) - (b.hours / 160)) * multiplier;
    const aLocations = Object.keys(a.locBreakdown || {}).length;
    const bLocations = Object.keys(b.locBreakdown || {}).length;
    return (aLocations - bLocations) * multiplier;
}

function initCalculator() {
    payrollCalculator = setupPayrollCalculator({
        getReports: () => statsData,
        employeeSelectId: 'calcEmployee',
        rateInputId: 'calcRate',
        dateFromId: 'calcDateFrom',
        dateToId: 'calcDateTo',
        resultBoxId: 'calcResult',
        resHoursId: 'resHours',
        resMoneyId: 'resMoney',
        detailsBoxId: 'calcDetails',
        defaultRate: 30,
        employeeLabel: name => getEmployeeDisplayName(name, employeeCatalog),
        isEmployeeAvailable: name => isEmployeeVisible(name, employeeCatalog),
        getEmployeePayroll: name => resolveEmployee(name, employeeCatalog)?.payroll,
        showLocationPills: false
    });

    payrollCalculator.refresh();
}
