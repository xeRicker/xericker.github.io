import { escapeHtml } from '../utils.js';
import { dialogService } from './components/dialogService.js?v=3';

const MAX_EDGE = 1280;
const JPEG_QUALITY = 0.75;
const CATEGORIES = {
    meat: 'mieso.jpg',
    buns: 'bulki.jpg'
};

export function createAttachmentFields() {
    const state = new Map();
    const touched = new Set();
    const controls = [];

    document.querySelectorAll('[data-attachment]').forEach(field => {
        const key = field.dataset.attachment;
        const fileName = CATEGORIES[key];
        if (!fileName) return;

        const input = field.querySelector('[data-attachment-input]');
        const capture = field.querySelector('[data-attachment-capture]');
        const remove = field.querySelector('[data-attachment-remove]');
        const preview = field.querySelector('[data-attachment-preview]');
        if (!input || !capture || !remove || !preview) return;

        const control = {
            key,
            fileName,
            label: field.querySelector('.attachment-field__label')?.textContent || key,
            input,
            capture,
            captureLabel: field.querySelector('[data-attachment-capture-label]'),
            remove,
            preview,
            size: field.querySelector('[data-attachment-size]')
        };
        controls.push(control);

        capture.addEventListener('click', () => input.click());
        input.addEventListener('change', () => handleSelection(control));
        remove.addEventListener('click', () => clearControl(control));
    });

    async function handleSelection(control) {
        const file = control.input.files?.[0];
        control.input.value = '';
        if (!file) return;

        let blob;
        try {
            blob = await compressImage(file);
        } catch {
            await dialogService.error('Nie udało się przygotować zdjęcia. Spróbuj zrobić je ponownie.', 'Błąd zdjęcia');
            return;
        }

        const previewUrl = URL.createObjectURL(blob);
        const decision = await dialogService.content(
            `<img class="attachment-dialog__image" src="${previewUrl}" alt="Podgląd zdjęcia: ${escapeHtml(control.label)}">
             <p class="attachment-dialog__meta">${formatSize(blob.size)}</p>`,
            'Czy zdjęcie jest dobre?',
            {
                actions: [
                    { label: 'Zrób ponownie', value: 'retry' },
                    { label: 'Użyj', value: 'accept', primary: true }
                ]
            }
        );
        URL.revokeObjectURL(previewUrl);

        if (decision === 'retry') {
            control.input.click();
            return;
        }
        if (decision !== 'accept') return;

        const previous = state.get(control.key);
        if (previous) URL.revokeObjectURL(previous.url);

        const url = URL.createObjectURL(blob);
        touched.add(control.key);
        state.set(control.key, { blob, url });
        control.preview.innerHTML = `<img src="${url}" alt="Zdjęcie: ${escapeHtml(control.label)}">`;
        control.preview.hidden = false;
        if (control.size) {
            control.size.textContent = formatSize(blob.size);
            control.size.hidden = false;
        }
        control.remove.hidden = false;
        if (control.captureLabel) control.captureLabel.textContent = 'Zmień';
    }

    function clearControl(control) {
        const previous = state.get(control.key);
        if (previous) URL.revokeObjectURL(previous.url);
        touched.add(control.key);
        state.delete(control.key);
        control.preview.hidden = true;
        control.preview.innerHTML = '';
        if (control.size) {
            control.size.textContent = '';
            control.size.hidden = true;
        }
        control.remove.hidden = true;
        if (control.captureLabel) control.captureLabel.textContent = 'Zrób zdjęcie';
    }

    return {
        getSelectedPhotos() {
            return Array.from(state, ([key, value]) => ({
                key,
                fileName: CATEGORIES[key],
                blob: value.blob
            }));
        },
        getTouchedKeys() {
            return Array.from(touched);
        },
        reset() {
            controls.forEach(clearControl);
            touched.clear();
        }
    };
}

async function compressImage(file) {
    if (!file.type.startsWith('image/')) throw new Error('Wybrany plik nie jest zdjęciem.');

    const url = URL.createObjectURL(file);
    try {
        const image = await loadImage(url);
        const scale = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

        const context = canvas.getContext('2d');
        if (!context) throw new Error('Przeglądarka nie obsługuje canvas.');
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        return await canvasToBlob(canvas);
    } finally {
        URL.revokeObjectURL(url);
    }
}

function loadImage(url) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Nie udało się odczytać zdjęcia.'));
        image.src = url;
    });
}

function canvasToBlob(canvas) {
    return new Promise((resolve, reject) => {
        canvas.toBlob(blob => {
            if (blob) resolve(blob);
            else reject(new Error('Nie udało się skompresować zdjęcia.'));
        }, 'image/jpeg', JPEG_QUALITY);
    });
}

function formatSize(bytes) {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
