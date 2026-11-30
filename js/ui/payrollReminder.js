import { escapeHtml, formatMoney, renderMaterialIcon } from '../utils.js';

function formatShortDate(date) {
    return `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function formatFullDate(date) {
    return `${formatShortDate(date)}.${date.getFullYear()}`;
}

function formatPeriod(start, end) {
    if (start.getFullYear() !== end.getFullYear()) {
        return `${formatFullDate(start)}–${formatFullDate(end)}`;
    }
    return `${formatShortDate(start)}–${formatShortDate(end)}`;
}

function formatDays(count) {
    if (!Number.isFinite(count) || count < 0) return '';
    if (count === 1) return 'za 1 dzień';
    return `za ${count} dni`;
}

function buildDue(summary) {
    if (summary.warning) {
        return `
            <span class="cell-primary">${escapeHtml(summary.warning.label)}</span>
            <span class="cell-secondary">termin ${escapeHtml(formatShortDate(summary.payday))}</span>
        `;
    }
    return `
        <span class="cell-primary">Wypłata ${escapeHtml(formatShortDate(summary.payday))}</span>
        <span class="cell-secondary">${escapeHtml(formatDays(summary.daysUntilPayday))}</span>
    `;
}

export function buildPayrollReminderHtml(summaries) {
    if (!Array.isArray(summaries) || !summaries.length) return '';

    const rows = summaries.map(summary => `
        <div class="payroll-reminder__row">
            <div class="payroll-reminder__person">
                <span class="cell-primary">${escapeHtml(summary.employeeName)}</span>
                <span class="cell-secondary">${escapeHtml(`${summary.hours.toFixed(1)} h · ${formatPeriod(summary.periodStart, summary.periodEnd)}`)}</span>
            </div>
            <strong class="payroll-reminder__amount">${summary.isConfigured ? escapeHtml(formatMoney(summary.amount)) : '—'}</strong>
            <div class="payroll-reminder__due ${summary.warning ? `is-${summary.warning.tone}` : ''}">
                ${buildDue(summary)}
            </div>
        </div>
    `).join('');

    return `
        <div class="payroll-reminder">
            <div class="section-heading">
                <h3>${renderMaterialIcon('badge')} Wypłaty</h3>
                <p>Naliczenia na najbliższą wypłatę</p>
            </div>
            <div class="payroll-reminder__list">${rows}</div>
        </div>
    `;
}
