import { escapeHtml, parseAmountInput, renderMaterialIcon } from '../../utils.js';
import { normalizePayroll } from '../../services/payroll.js?v=1';
import { dialogService, enhanceCustomControls } from './customControls.js?v=174';

function ensureDialogLayer() {
    let layer = document.getElementById('payrollDialogLayer');
    if (layer) return layer;

    layer = document.createElement('div');
    layer.id = 'payrollDialogLayer';
    layer.className = 'custom-dialog-layer';
    layer.innerHTML = '<div class="custom-dialog custom-dialog--wide payroll-dialog" role="dialog" aria-modal="true"></div>';
    document.body.appendChild(layer);
    return layer;
}

function buildDayField(name, label, value) {
    return `
        <label class="payroll-dialog__field">
            <span>${label}</span>
            <input name="${name}" class="calc-input" inputmode="numeric" value="${value}">
        </label>
    `;
}

export function openPayrollEditDialog(employee) {
    const layer = ensureDialogLayer();
    const dialog = layer.querySelector('.payroll-dialog');
    const initial = normalizePayroll(employee.payroll);
    const title = `${employee.firstName} ${employee.lastName}`;

    dialog.innerHTML = `
        <h3>Wypłata — ${escapeHtml(title)}</h3>
        <form class="payroll-dialog__body">
            <div class="payroll-dialog__toggle">
                <button class="state-switch state-switch--labelled" type="button" data-payroll-toggle></button>
            </div>
            <label class="payroll-dialog__field payroll-dialog__field--wide">
                <span>Stawka godzinowa</span>
                <div class="rate-input-wrapper">
                    <input name="rate" class="calc-input" inputmode="decimal" value="${escapeHtml(initial.rate)}">
                    <span>PLN/h</span>
                </div>
            </label>
            ${buildDayField('periodStartDay', 'Okres od dnia', initial.periodStartDay)}
            ${buildDayField('periodEndDay', 'Okres do dnia', initial.periodEndDay)}
            ${buildDayField('paydayDay', 'Dzień wypłaty', initial.paydayDay)}
        </form>
        <div class="custom-dialog__actions">
            <button class="custom-dialog__button" type="button" data-dialog-cancel>Anuluj</button>
            <button class="custom-dialog__button custom-dialog__button--primary" type="button" data-dialog-save>Zapisz zmiany</button>
        </div>
    `;

    const form = dialog.querySelector('.payroll-dialog__body');
    const toggle = dialog.querySelector('[data-payroll-toggle]');
    const fields = Array.from(form.querySelectorAll('input'));
    let enabled = initial.enabled;

    const setEnabled = value => {
        enabled = value;
        toggle.classList.toggle('is-on', value);
        toggle.classList.toggle('is-off', !value);
        toggle.setAttribute('aria-pressed', value ? 'true' : 'false');
        toggle.innerHTML = `${renderMaterialIcon(value ? 'payments' : 'money_off')}<span class="state-switch__label">Naliczaj wypłatę</span>`;
        fields.forEach(field => {
            field.disabled = !value;
        });
    };

    setEnabled(enabled);
    enhanceCustomControls(dialog);
    layer.classList.add('is-visible');

    return new Promise(resolve => {
        const close = value => {
            layer.classList.remove('is-visible');
            layer.removeEventListener('click', onBackdrop);
            document.removeEventListener('keydown', onKeydown, true);
            toggle.removeEventListener('click', onToggle);
            dialog.querySelector('[data-dialog-cancel]').removeEventListener('click', onCancel);
            dialog.querySelector('[data-dialog-save]').removeEventListener('click', onSave);
            resolve(value);
        };
        const onBackdrop = event => {
            if (event.target === layer) close(null);
        };
        const onKeydown = event => {
            if (event.key !== 'Escape') return;
            if (document.getElementById('customDialogLayer')?.classList.contains('is-visible')) return;
            event.preventDefault();
            close(null);
        };
        const onToggle = () => setEnabled(!enabled);
        const onCancel = () => close(null);
        const onSave = () => {
            const rate = parseAmountInput(form.elements.rate.value);
            const periodStartDay = Number(form.elements.periodStartDay.value);
            const periodEndDay = Number(form.elements.periodEndDay.value);
            const paydayDay = Number(form.elements.paydayDay.value);
            const days = [periodStartDay, periodEndDay, paydayDay];

            if (enabled && rate <= 0) {
                dialogService.warning('Podaj stawkę godzinową większą od zera.', 'Uzupełnij wypłatę');
                return;
            }
            if (days.some(day => !Number.isInteger(day) || day < 1 || day > 31)) {
                dialogService.warning('Dni okresu i wypłaty muszą być liczbami od 1 do 31.', 'Uzupełnij wypłatę');
                return;
            }

            close(normalizePayroll({ enabled, rate, periodStartDay, periodEndDay, paydayDay }));
        };

        layer.addEventListener('click', onBackdrop);
        document.addEventListener('keydown', onKeydown, true);
        toggle.addEventListener('click', onToggle);
        dialog.querySelector('[data-dialog-cancel]').addEventListener('click', onCancel);
        dialog.querySelector('[data-dialog-save]').addEventListener('click', onSave);
    });
}
