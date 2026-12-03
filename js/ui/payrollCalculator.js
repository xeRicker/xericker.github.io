import { calculateHours, formatDecimal, formatMoney, formatShiftRange, parseAmountInput, parseLocalDateInput } from '../utils.js?v=2';
import { getPayrollSchedule } from '../services/payroll.js?v=2';
import { toIsoDate } from '../services/payments.js?v=103';
import { listDateToIso } from '../services/listDates.js';
import { enhanceCustomControls, refreshCustomControls, setDateMarkers } from './components/customControls.js?v=177';

export const DEFAULT_MONTH_HOURS = 160;

export function setupPayrollCalculator(config) {
    const {
        getReports,
        employeeSelectId,
        rateInputId,
        dateFromId,
        dateToId,
        resultBoxId,
        resHoursId,
        resMoneyId,
        detailsBoxId,
        defaultRate = 30,
        employeeLabel = name => name,
        isEmployeeAvailable = () => true,
        getEmployeePayroll = () => null,
        showLocationPills = true,
        onRecalc = () => {}
    } = config;

    const select = document.getElementById(employeeSelectId);
    const rateInput = document.getElementById(rateInputId);
    const dateFromInput = document.getElementById(dateFromId);
    const dateToInput = document.getElementById(dateToId);
    const resultBox = document.getElementById(resultBoxId);
    const detailsBox = document.getElementById(detailsBoxId);

    let initialized = false;
    let lastSummary = null;

    const scope = () => select.closest('.calc-card, .worker-card, .section-card') || document;

    const syncEmployeeFields = () => {
        const enabled = Boolean(select.value);
        [rateInput, dateFromInput, dateToInput].forEach(field => {
            field.disabled = !enabled;
            field.closest('.calc-input-group')?.classList.toggle('is-disabled', !enabled);
        });
        refreshCustomControls(scope());
    };

    const applyPayrollPeriod = () => {
        const name = select.value;
        if (!name) return;
        const payroll = getEmployeePayroll(name);
        let periodStart;
        let periodEnd;
        if (payroll) {
            const schedule = getPayrollSchedule(payroll);
            periodStart = schedule.periodStart;
            periodEnd = schedule.periodEnd;
        } else {
            const now = new Date();
            periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
            periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        }
        dateFromInput.value = toIsoDate(periodStart);
        dateToInput.value = toIsoDate(periodEnd);
    };

    const recalc = () => {
        const reports = getReports() || [];
        const name = select.value;
        syncEmployeeFields();
        syncCalendarMarkers(reports, name);
        lastSummary = null;

        if (!name) {
            hideResults(resultBox, detailsBox);
            onRecalc(lastSummary);
            return;
        }

        const rate = parseAmountInput(rateInput.value);
        const dateFrom = parseLocalDateInput(dateFromInput.value);
        const dateTo = parseLocalDateInput(dateToInput.value);

        if (!dateFrom || !dateTo) {
            hideResults(resultBox, detailsBox);
            onRecalc(lastSummary);
            return;
        }

        dateTo.setHours(23, 59, 59, 999);

        let totalHours = 0;
        const locationHours = {};
        const breakdown = [];

        reports.forEach(report => {
            const [day, month, year] = report.date.split('.');
            const reportDate = new Date(year, month - 1, day);
            const shift = report.employees?.[name];
            if (!shift || reportDate < dateFrom || reportDate > dateTo) return;

            const hours = calculateHours(shift);
            totalHours += hours;
            locationHours[report.location] = (locationHours[report.location] || 0) + hours;
            breakdown.push({
                date: report.date,
                dateObj: reportDate,
                location: report.location,
                shift,
                hours,
                amount: hours * rate
            });
        });

        breakdown.sort((left, right) => left.dateObj - right.dateObj);

        resultBox.style.display = 'flex';
        document.getElementById(resHoursId).innerText = `${formatDecimal(totalHours)} h`;
        document.getElementById(resMoneyId).innerText = formatMoney(totalHours * rate);

        detailsBox.classList.remove('u-hidden');
        detailsBox.style.display = 'block';
        detailsBox.innerHTML = buildDetailsHtml(breakdown, locationHours, totalHours, rate, showLocationPills);

        lastSummary = {
            name,
            rate,
            dateFrom,
            dateTo,
            totalHours,
            locationHours,
            breakdown,
            shiftCount: breakdown.length,
            totalAmount: totalHours * rate
        };
        onRecalc(lastSummary);
    };

    const populateEmployees = () => {
        const reports = getReports() || [];
        const employees = new Set();
        reports.forEach(report => {
            if (!report.employees) return;
            Object.keys(report.employees).forEach(name => {
                if (isEmployeeAvailable(name)) employees.add(name);
            });
        });

        const previousValue = select.value;
        select.innerHTML = [
            '<option value="" disabled selected>Wybierz pracownika</option>',
            ...Array.from(employees)
                .sort((left, right) => left.localeCompare(right, 'pl'))
                .map(name => `<option value="${name}">${employeeLabel(name)}</option>`)
        ].join('');

        if (previousValue && employees.has(previousValue)) {
            select.value = previousValue;
        }
        enhanceCustomControls(scope());
        refreshCustomControls(scope());
        syncEmployeeFields();
    };

    const setRate = value => {
        rateInput.value = String(Number(value));
    };

    const setDateRange = (from, to) => {
        dateFromInput.value = from;
        dateToInput.value = to;
        refreshCustomControls(scope());
        recalc();
    };

    const refresh = () => {
        populateEmployees();
        recalc();
    };

    if (!initialized) {
        select.addEventListener('change', () => {
            applyPayrollPeriod();
            recalc();
        });
        ['change', 'input'].forEach(eventName => {
            rateInput.addEventListener(eventName, recalc);
            dateFromInput.addEventListener(eventName, recalc);
            dateToInput.addEventListener(eventName, recalc);
        });

        setRate(defaultRate);
        initialized = true;
    }

    return {
        refresh,
        recalc,
        setDateRange,
        setRate,
        getSummary: () => lastSummary
    };

    function syncCalendarMarkers(reports, name) {
        const markers = name ? buildEmployeeDayMarkers(reports, name) : {};
        setDateMarkers(dateFromInput, markers, { placeholder: true });
        setDateMarkers(dateToInput, markers, { placeholder: true });
    }
}

function hideResults(resultBox, detailsBox) {
    resultBox.style.display = 'none';
    detailsBox.classList.add('u-hidden');
    detailsBox.style.display = 'none';
}

function buildDetailsHtml(breakdown, locationHours, totalHours, rate, showLocationPills) {
    const locationEntries = Object.entries(locationHours).sort((left, right) => right[1] - left[1]);
    const maxHours = locationEntries.length ? locationEntries[0][1] : 0;
    const shiftCount = breakdown.length;
    const employmentPercent = (totalHours / DEFAULT_MONTH_HOURS) * 100;
    const summaryHtml = locationEntries.map(([location, hours]) => `
        <div class="calc-breakdown-pill ${hours === maxHours && hours > 0 ? 'is-main' : ''}">
            <span>${location}</span>
            <strong>${formatDecimal(hours)} h</strong>
        </div>
    `).join('');

    const rowsHtml = breakdown.length ? breakdown.map(day => `
        <tr>
            <td>
                <div class="cell-primary">${formatCalcDate(day.date)}</div>
                <div class="cell-secondary">${day.date}</div>
            </td>
            <td>${day.location}</td>
            <td><span class="point-pill">${formatShiftRange(day.shift)}</span></td>
            <td class="val-cell">${formatDecimal(day.hours)} h</td>
            <td class="val-cell">${formatMoney(day.amount)}</td>
        </tr>
    `).join('') : `
        <tr>
            <td colspan="5">
                <div class="cell-primary">Brak zmian w wybranym okresie</div>
                <div class="cell-secondary">Zmień zakres dat albo wybierz innego pracownika.</div>
            </td>
        </tr>
    `;

    return `
        <div class="calc-breakdown-summary">
            <div class="calc-breakdown-card">
                <span class="calc-breakdown-label">Liczba zmian</span>
                <strong>${shiftCount}</strong>
            </div>
            <div class="calc-breakdown-card">
                <span class="calc-breakdown-label">% etatu</span>
                <strong>${formatDecimal(employmentPercent)}%</strong>
            </div>
            <div class="calc-breakdown-card">
                <span class="calc-breakdown-label">Stawka</span>
                <strong>${formatDecimal(rate, 2)} PLN</strong>
            </div>
        </div>

        ${showLocationPills ? `<div class="calc-breakdown-pills">${summaryHtml}</div>` : ''}

        <section class="calc-breakdown-report">
            <div class="table-head calc-breakdown-head">
                <div class="section-heading">
                    <h3><span class="material-symbols-rounded" aria-hidden="true">payments</span> Podsumowanie</h3>
                    <p>${shiftCount} dni / ${formatDecimal(totalHours)} h / ${formatMoney(totalHours * rate)}</p>
                </div>
            </div>
            <div class="table-responsive" role="region" aria-label="Podsumowanie godzin — przewijalna tabela" tabindex="0">
                <table class="calc-breakdown-table">
                    <thead>
                        <tr>
                            <th>Data</th>
                            <th>Lokal</th>
                            <th>Zmiana</th>
                            <th>Godziny</th>
                            <th>Kwota</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        </section>
    `;
}

function formatCalcDate(date) {
    const [day, month] = date.split('.');
    return `${day}.${month}`;
}

function buildEmployeeDayMarkers(reports, name) {
    return reports.reduce((markers, report) => {
        const shift = report.employees?.[name];
        if (!shift) return markers;

        const iso = listDateToIso(report.date);
        if (!iso) return markers;

        markers[iso] = (markers[iso] || 0) + calculateHours(shift);
        return markers;
    }, {});
}
