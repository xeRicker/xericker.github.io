const LIST_DATE_PATTERN = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/;

export function parseListDate(dateString) {
    const match = String(dateString || '').match(LIST_DATE_PATTERN);
    if (!match) return null;

    const [, day, month, year] = match.map(Number);
    if (!day || !month || !year) return null;

    return new Date(year, month - 1, day);
}

export function listDateToIso(dateString) {
    const date = parseListDate(dateString);
    if (!date) return '';

    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0')
    ].join('-');
}

export function getMonthKeyFromListDate(dateString) {
    const date = parseListDate(dateString);
    if (!date) return '';

    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function getMonthKeyFromListFileName(fileName) {
    return getMonthKeyFromListDate(String(fileName || '').replace(/\.json$/i, ''));
}

export function getListTimestamp(list) {
    return parseListDate(list?.date)?.getTime() || 0;
}

export function getListKey(list) {
    return `${list?.location || ''}|${list?.date || ''}`;
}
