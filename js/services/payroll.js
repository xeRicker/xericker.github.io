import { calculateHours } from '../utils.js';
import { parseReportDate } from './reportDates.js';

const DAY_MS = 86400000;

export const DEFAULT_PAYROLL = {
    enabled: false,
    rate: 0,
    periodStartDay: 21,
    periodEndDay: 20,
    paydayDay: 20
};

function clampDayNumber(value, fallback) {
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(31, Math.max(1, Math.round(number)));
}

export function normalizePayroll(input = {}) {
    const source = input && typeof input === 'object' ? input : {};
    return {
        enabled: source.enabled === true,
        rate: Math.max(0, Number(source.rate) || 0),
        periodStartDay: clampDayNumber(source.periodStartDay, DEFAULT_PAYROLL.periodStartDay),
        periodEndDay: clampDayNumber(source.periodEndDay, DEFAULT_PAYROLL.periodEndDay),
        paydayDay: clampDayNumber(source.paydayDay, DEFAULT_PAYROLL.paydayDay)
    };
}

function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function daysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
}

function clampDay(year, month, day) {
    return Math.min(day, daysInMonth(year, month));
}

function shiftMonth(year, month, offset) {
    const date = new Date(year, month + offset, 1);
    return { year: date.getFullYear(), month: date.getMonth() };
}

function buildPeriod(year, month, payroll) {
    const start = new Date(year, month, clampDay(year, month, payroll.periodStartDay));
    let endYear = year;
    let endMonth = month;

    if (payroll.periodStartDay > payroll.periodEndDay) {
        const next = shiftMonth(year, month, 1);
        endYear = next.year;
        endMonth = next.month;
    }

    const end = new Date(endYear, endMonth, clampDay(endYear, endMonth, payroll.periodEndDay));
    return { start, end };
}

function buildPayday(period, payroll) {
    let year = period.end.getFullYear();
    let month = period.end.getMonth();
    let day = clampDay(year, month, payroll.paydayDay);
    let payday = new Date(year, month, day);

    if (payday < period.end) {
        const next = shiftMonth(year, month, 1);
        year = next.year;
        month = next.month;
        day = clampDay(year, month, payroll.paydayDay);
        payday = new Date(year, month, day);
    }

    return payday;
}

function buildSchedule(period, payday, today) {
    return {
        periodStart: period.start,
        periodEnd: period.end,
        payday,
        daysUntilPayday: Math.round((payday - today) / DAY_MS)
    };
}

export function getPayrollSchedule(payrollInput, reference = new Date()) {
    const payroll = normalizePayroll(payrollInput);
    const today = startOfDay(reference);
    const candidates = [-1, 0, 1]
        .map(offset => {
            const shifted = shiftMonth(today.getFullYear(), today.getMonth(), offset);
            const period = buildPeriod(shifted.year, shifted.month, payroll);
            return buildSchedule(period, buildPayday(period, payroll), today);
        })
        .filter(candidate => candidate.payday >= today)
        .sort((left, right) => left.payday - right.payday);

    if (candidates.length) return candidates[0];

    const shifted = shiftMonth(today.getFullYear(), today.getMonth(), 0);
    const period = buildPeriod(shifted.year, shifted.month, payroll);
    return buildSchedule(period, buildPayday(period, payroll), today);
}

function buildWarning(payroll, hours, daysUntilPayday) {
    if (payroll.rate <= 0) return { tone: 'watch', label: 'Uzupełnij ustawienia wypłaty' };
    if (hours <= 0) return { tone: 'muted', label: 'Brak godzin w okresie' };
    if (daysUntilPayday === 0) return { tone: 'negative', label: 'Wypłata dziś' };
    if (daysUntilPayday > 0 && daysUntilPayday <= 3) {
        return {
            tone: 'watch',
            label: `Wypłata za ${daysUntilPayday} ${daysUntilPayday === 1 ? 'dzień' : 'dni'}`
        };
    }
    return null;
}

export function summarizePayroll(employee, reports, reference = new Date()) {
    const payroll = normalizePayroll(employee?.payroll);
    const schedule = getPayrollSchedule(payroll, reference);
    const employeeName = employee?.shortName
        || [employee?.firstName, employee?.lastName].filter(Boolean).join(' ')
        || employee?.id
        || '';

    let hours = 0;
    (Array.isArray(reports) ? reports : []).forEach(report => {
        const date = parseReportDate(report?.date);
        if (!date || date < schedule.periodStart || date > schedule.periodEnd) return;
        const shift = report?.employees?.[employee?.id];
        if (!shift) return;
        hours += calculateHours(shift);
    });

    return {
        employeeId: employee?.id || '',
        employeeName,
        rate: payroll.rate,
        hours,
        amount: hours * payroll.rate,
        periodStart: schedule.periodStart,
        periodEnd: schedule.periodEnd,
        payday: schedule.payday,
        daysUntilPayday: schedule.daysUntilPayday,
        isConfigured: payroll.rate > 0,
        warning: buildWarning(payroll, hours, schedule.daysUntilPayday)
    };
}

export function buildPayrollSummaries(employeeCatalog, reports, reference = new Date()) {
    const employees = Array.isArray(employeeCatalog?.employees) ? employeeCatalog.employees : [];

    return employees
        .filter(employee => normalizePayroll(employee.payroll).enabled)
        .map(employee => summarizePayroll(employee, reports, reference))
        .sort((left, right) => {
            const paydayDelta = left.payday - right.payday;
            if (paydayDelta !== 0) return paydayDelta;
            return left.employeeName.localeCompare(right.employeeName, 'pl');
        });
}
