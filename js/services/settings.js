import { apiService } from './api.js?v=176';

export const DEFAULT_SETTINGS = {
    version: 1,
    updatedAt: null,
    dailyRevenueTarget: 0,
    glovoCommissionPercent: 30
};

function normalizePercent(value, fallback) {
    if (value === null || value === undefined || value === '') return fallback;
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(100, Math.max(0, number));
}

export function normalizeSettings(input) {
    const source = input && typeof input === 'object' ? input : {};
    return {
        version: Number(source.version) || DEFAULT_SETTINGS.version,
        updatedAt: source.updatedAt || null,
        dailyRevenueTarget: Math.max(0, Number(source.dailyRevenueTarget) || 0),
        glovoCommissionPercent: normalizePercent(source.glovoCommissionPercent, DEFAULT_SETTINGS.glovoCommissionPercent)
    };
}

export function getGlovoCommissionRate(settings) {
    return normalizeSettings(settings).glovoCommissionPercent / 100;
}

export async function loadSettings() {
    return normalizeSettings(await apiService.fetchSettings());
}

export async function saveSettings(settings) {
    const payload = normalizeSettings({ ...settings, updatedAt: new Date().toISOString() });
    await apiService.saveSettings(payload);
    return payload;
}
