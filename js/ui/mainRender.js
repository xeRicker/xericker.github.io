import { escapeHtml, renderMaterialIcon } from '../utils.js';
import { cardClass } from './components/Card.js';

const CATEGORY_SYMBOLS = {
    "🥩": "restaurant",
    "🥗": "eco",
    "🧀": "kitchen",
    "🍟": "lunch_dining",
    "🍞": "bakery_dining",
    "🧂": "science",
    "🥫": "inventory_2",
    "🪓": "construction",
    "🥤": "local_drink",
    "🛍️": "shopping_bag",
    "🧽": "cleaning_services",
    "📋": "receipt_long"
};

export const mainRender = {
    renderEmployees(container, list, colors, presets) {
        container.innerHTML = [
            ...list.map((employee, i) => this.renderEmployeeRow({
                id: employee.id,
                name: employee.shortName,
                color: employee.color || Object.values(colors)[i % Object.values(colors).length] || 'var(--primary-soft)',
                presets,
                delay: i * 0.05
            })),
            this.renderTemporaryEmployeeButton(list.length * 0.05)
        ].join('');
    },

    renderEmployeeRow({ id, name, color, presets, delay = 0, temporary = false }) {
        const opts = presets.map(p => `<option value="${p.value}">${p.label}</option>`).join('');
        const safeId = escapeHtml(id);
        const safeName = escapeHtml(name);

        return `
            <div class="${cardClass(`employee-row animate-stagger ${temporary ? 'employee-row--temporary active' : ''}`)}" data-employee-id="${safeId}" data-temporary-employee="${temporary ? 'true' : 'false'}" style="animation-delay:${delay}s">
                <div class="employee-info">
                    <div class="avatar" style="background-color:${escapeHtml(color)}">${escapeHtml((name || 'N')[0])}</div>
                    ${temporary
                        ? `<input class="emp-name emp-name-input" type="text" value="${safeName}" aria-label="Nazwa pracownika tymczasowego">`
                        : `<div class="emp-name">${safeName}</div>`
                    }
                    <div class="preset-btn-wrapper">
                        <button class="btn-preset" type="button" style="color:var(--primary-color)" aria-label="Szybkie godziny">
                        <span class="material-symbols-rounded" aria-hidden="true">schedule</span>
                        </button>
                        <select class="hidden-preset-select" data-id="${safeId}"><option></option>${opts}</select>
                    </div>
                </div>
                <div class="time-inputs">
                    <input type="time" id="${safeId}_od" aria-label="Godzina od — ${safeName}"><span style="color:var(--text-muted)">-</span><input type="time" id="${safeId}_do" aria-label="Godzina do — ${safeName}">
                </div>
            </div>`;
    },

    renderTemporaryEmployeeButton(delay = 0) {
        return `
            <button class="${cardClass('employee-row employee-row--add animate-stagger')}" type="button" data-add-temporary-employee="true" style="animation-delay:${delay}s">
                <div class="employee-info">
                    <div class="avatar avatar--new">${renderMaterialIcon('person_add')}</div>
                    <div class="emp-name">
                        <span>Nowy</span>
                        <small>Dodaj jednorazowego pracownika</small>
                    </div>
                </div>
            </button>`;
    },

    appendTemporaryEmployee(container, employee, presets) {
        const addButton = container.querySelector('[data-add-temporary-employee]');
        const rowHtml = this.renderEmployeeRow({
            id: employee.id,
            name: employee.name,
            color: employee.color,
            presets,
            temporary: true
        });
        addButton.insertAdjacentHTML('beforebegin', rowHtml);
        return container.querySelector(`[data-employee-id="${employee.id}"]`);
    },

    renderLocations(container, locations = []) {
        if (!container) return;
        if (!locations.length) {
            container.innerHTML = '<div class="location-empty">Brak punktów z włączoną widocznością. Dodaj punkt w panelu admina.</div>';
            return;
        }

        container.innerHTML = locations.map((location, index) => `
            <button class="sheet-btn location-button animate-stagger" type="button" data-location-path="${escapeHtml(location.path)}" style="animation-delay:${index * 0.04}s">
                ${renderMaterialIcon('near_me', 'loc-icon')} ${escapeHtml(location.name)}
            </button>`).join('');
    },

    renderProducts(container, catalog) {        let idx = 0;
        const categories = Array.isArray(catalog?.categories)
            ? catalog.categories.map((category = {}) => ({
                ...category,
                name: category.name || 'Kategoria',
                icon: category.icon || CATEGORY_SYMBOLS[category.name] || 'inventory_2',
                items: Array.isArray(category.items) ? category.items : []
            }))
            : Object.entries(catalog || {}).map(([name, category = {}]) => ({
                name,
                icon: CATEGORY_SYMBOLS[name] || 'inventory_2',
                items: Array.isArray(category.items) ? category.items : []
            }));

        container.innerHTML = categories.map((category, categoryIndex) => {
            const title = category.displayName || category.name || 'Kategoria';
            const items = Array.isArray(category.items) ? category.items : [];
            return `
            <div class="category-header animate-stagger" id="category-${categoryIndex}" data-category-index="${categoryIndex}" style="animation-delay:${idx++*0.02}s">
                ${renderMaterialIcon(category.icon || CATEGORY_SYMBOLS[category.name] || 'inventory_2', 'category-icon')}
                <span class="category-title">${escapeHtml(title)}</span>
                <span class="category-count">${items.length}</span>
            </div>
            <div class="products-grid" data-category-index="${categoryIndex}">
                ${items.map(p => {
            const delay = idx++ * 0.006;
            const name = escapeHtml(p.name);
            if(p.type === 's' || p.type === 'toggle') {
                return `
                        <div class="${cardClass('product-card animate-stagger type-toggle')}" data-name="${name}" style="animation-delay:${delay}s">
                            <div class="product-name">${name}</div>
                            <div class="controls">
                                <span class="toggle-indicator">
                                    ${renderMaterialIcon('check')}
                                </span>
                                <input type="checkbox" id="checkbox-${name}" class="custom-native-control" data-name="${name}" aria-label="${name}">
                            </div>
                        </div>`;
            } else {
                return `
                        <div class="${cardClass('product-card animate-stagger')}" data-name="${name}" style="animation-delay:${delay}s">
                            <div class="product-name">${name}</div>
                            <div class="controls">
                                <div class="counter-wrapper">
                                    <button class="btn-qty btn-minus" data-act="dec" data-name="${name}" aria-label="Zmniejsz: ${name}">${renderMaterialIcon('remove')}</button>
                                    <input type="text" inputmode="numeric" id="input-${name}" class="qty-display" value="0" data-name="${name}" aria-label="Ilość: ${name}">
                                    <button class="btn-qty btn-plus" data-act="inc" data-name="${name}" aria-label="Zwiększ: ${name}">${renderMaterialIcon('add')}</button>
                                </div>
                            </div>
                        </div>`;
            }
        }).join('')}
            </div>
        `;
        }).join('');
    },

    toggleHighlight(name, isActive) {
        const selectorName = window.CSS?.escape ? CSS.escape(name) : String(name).replaceAll('"', '\\"');
        const el = document.querySelector(`.product-card[data-name="${selectorName}"]`);
        if(el) el.classList.toggle('active', isActive);
    },

    updateResetBtn() {
        const hasData = localStorage.getItem("burbone_state");
        document.getElementById("resetContainer").style.display = hasData ? "block" : "none";
    }
};
