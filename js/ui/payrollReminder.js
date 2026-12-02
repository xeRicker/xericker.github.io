import { escapeHtml, formatDecimal, formatMoney, renderMaterialIcon } from '../utils.js';
import { EMPLOYEE_COLORS } from '../config/data.js';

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

function buildAvatarLetter(name) {
    return String(name).trim().charAt(0).toUpperCase() || '?';
}

function buildAvatarColor(name) {
    const firstName = String(name).trim().split(/\s+/)[0] || '';
    return EMPLOYEE_COLORS[firstName] || 'var(--primary-color)';
}

function buildDue(summary) {
    if (summary.warning) {
        return `
            <span class="cell-primary">${escapeHtml(summary.warning.label)}</span>
            <span class="cell-secondary">termin ${escapeHtml(formatShortDate(summary.payday))}</span>
        `;
    }
    return `
        <span class="cell-primary">${escapeHtml(formatShortDate(summary.payday))}</span>
        <span class="cell-secondary">${escapeHtml(formatDays(summary.daysUntilPayday))}</span>
    `;
}

export function buildPayrollReminderHtml(summaries) {
    if (!Array.isArray(summaries) || !summaries.length) return '';

    const rows = summaries.map(summary => `
        <div class="reminder-row">
            <div class="reminder-row__main reminder-row__main--person">
                <span class="reminder-row__avatar" style="--avatar-color: ${buildAvatarColor(summary.employeeName)}" aria-hidden="true">${escapeHtml(buildAvatarLetter(summary.employeeName))}</span>
                <span class="reminder-row__person">
                    <span class="cell-primary">${escapeHtml(summary.employeeName)}</span>
                    <span class="cell-secondary">${escapeHtml(`${formatDecimal(summary.hours)} h · ${formatPeriod(summary.periodStart, summary.periodEnd)}`)}</span>
                </span>
            </div>
            <strong class="reminder-row__amount">${summary.isConfigured ? escapeHtml(formatMoney(summary.amount)) : '—'}</strong>
            <div class="reminder-row__due ${summary.warning ? `is-${summary.warning.tone}` : ''}">
                ${buildDue(summary)}
            </div>
        </div>
    `).join('');

    return `
        <div class="reminder-section">
            <div class="section-heading">
                <h3>${renderMaterialIcon('badge')} Wypłaty</h3>
            </div>
            <div class="reminder-list">${rows}</div>
        </div>
    `;
}
