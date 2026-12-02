import { copyText } from '../utils.js';
import { noticeService } from './components/notice.js?v=103';

const getDesignToken = (name, fallback) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

let lastFocusedElement = null;
let scrollState = null;

const FOCUSABLE = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

function visibleSheet() {
    return document.querySelector('.bottom-sheet.visible');
}

function sheetFocusables(sheet) {
    return Array.from(sheet.querySelectorAll(FOCUSABLE)).filter(node => node.offsetParent !== null);
}

function lockPageScroll(locked) {
    if (locked) {
        scrollState = {
            html: document.documentElement.style.overflow,
            body: document.body.style.overflow
        };
        document.documentElement.style.overflow = 'hidden';
        document.body.style.overflow = 'hidden';
        return;
    }
    if (!scrollState) return;
    document.documentElement.style.overflow = scrollState.html;
    document.body.style.overflow = scrollState.body;
    scrollState = null;
}

function openSheet(sheet) {
    if (!sheet) return;
    lastFocusedElement = document.activeElement;
    document.getElementById('locationOverlay')?.classList.add('visible');
    sheet.classList.add('visible');
    lockPageScroll(true);
    const preferred = sheet.querySelector('[data-sheet-initial]') || sheetFocusables(sheet)[0];
    preferred?.focus({ preventScroll: true });
}

document.addEventListener('keydown', event => {
    const sheet = visibleSheet();
    if (!sheet) return;
    if (event.key === 'Escape') {
        event.preventDefault();
        uiShared.closeModals();
        return;
    }
    if (event.key !== 'Tab') return;
    const focusable = sheetFocusables(sheet);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!sheet.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
        return;
    }
    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
    }
});

export const uiShared = {
    showModal(id) {
        openSheet(document.getElementById(id));
    },

    closeModals() {
        document.querySelectorAll('.bottom-sheet, .overlay').forEach(el => el.classList.remove('visible'));
        uiShared.stopFireworks();
        lockPageScroll(false);
        const target = lastFocusedElement;
        lastFocusedElement = null;
        if (target?.isConnected) target.focus({ preventScroll: true });
    },

    renderCatalogStatus(failures = []) {
        noticeService.render(document.getElementById('catalogStatus'), failures.length
            ? {
                variant: 'warning',
                title: 'Dane katalogów niedostępne',
                text: `Nie udało się wczytać: ${failures.join(', ')}. Pracujesz na liście domyślnej — może brakować ostatnich zmian. Sprawdź połączenie z GitHub i odśwież stronę.`
            }
            : {});
    },

    showSuccess(text, { saveError = null } = {}) {
        this.closeModals();
        const sheet = document.getElementById('successSheet');
        const icon = document.getElementById('successIcon');
        const btn = document.getElementById('finalCopyBtn');
        const title = document.getElementById('successTitle');
        const message = document.getElementById('successMessage');
        const saveFailed = Boolean(saveError);

        sheet.classList.remove('is-copied');
        icon.style.color = getDesignToken('--brand-primary', '#D4521A');
        icon.innerHTML = '<span class="material-symbols-rounded" aria-hidden="true">content_copy</span>';
        title.innerText = saveFailed ? 'Lista niezapisana' : 'Lista zapisana';
        message.innerText = saveFailed
            ? `GitHub nie zapisał listy. Możesz ją mimo to skopiować i wysłać ręcznie. ${saveError.message || ''}`
            : 'Lista jest gotowa — skopiuj ją i wklej na Messengerze.';
        btn.innerText = "Skopiuj";
        btn.style.background = "";

        btn.onclick = async () => {
            const copied = await copyText(text);
            if (!copied) {
                noticeService.toast({ variant: 'danger', text: 'Nie udało się skopiować listy. Zaznacz tekst i skopiuj ręcznie.' });
                return;
            }
            btn.innerText = "Skopiowano!";
            title.innerText = 'Lista skopiowana';
            message.innerText = saveFailed
                ? 'Lista skopiowana, ale nie udało się jej zapisać. Spróbuj zapisać ją ponownie później.'
                : 'Lista zapisana. Możesz zamknąć to okno.';
            btn.style.background = getDesignToken('--success-color', '#7DCE82');
            icon.style.color = getDesignToken('--success-color', '#7DCE82');
            icon.innerHTML = '<span class="material-symbols-rounded" aria-hidden="true">check_circle</span>';
            sheet.classList.add('is-copied');
            this.triggerConfetti();
            this.startFireworks();
            if (!saveFailed) setTimeout(() => this.closeModals(), 4000);
        };

        openSheet(sheet);
    },

    triggerConfetti() {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const c = document.getElementById('confetti-container');
        const colors = [
            getDesignToken('--app-chart-1', '#D4521A'),
            getDesignToken('--app-chart-4', '#F6C85F'),
            getDesignToken('--success-color', '#7DCE82'),
            getDesignToken('--app-chart-3', '#7AB8FF')
        ];
        for (let i = 0; i < 52; i++) {
            const el = document.createElement('div');
            el.className = 'confetti-piece';
            el.style.setProperty('--tx', `${(Math.random() - 0.5) * 720}px`);
            el.style.setProperty('--ty', `${-(Math.random() * 520 + 280)}px`);
            el.style.setProperty('--rot', `${(Math.random() - 0.5) * 1080}deg`);
            el.style.setProperty('--dur', `${1 + Math.random() * 0.6}s`);
            el.style.setProperty('--size', `${8 + Math.random() * 9}px`);
            el.style.borderRadius = Math.random() > 0.65 ? '50%' : '3px';
            el.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
            c.appendChild(el);
            setTimeout(() => el.remove(), 1800);
        }
    },

    fireworksInterval: null,
    startFireworks() {
        if (this.fireworksInterval) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        this.fireworksInterval = setInterval(() => {
            if (!visibleSheet()) return this.stopFireworks();
            const c = document.getElementById('confetti-container');
            const x = Math.random() * 100;
            const y = Math.random() * 50 + 10;
            const colors = [
                getDesignToken('--app-chart-1', '#D4521A'),
                getDesignToken('--app-chart-4', '#F6C85F'),
                getDesignToken('--app-chart-3', '#7AB8FF'),
                getDesignToken('--success-color', '#7DCE82')
            ];
            const col = colors[Math.floor(Math.random() * colors.length)];

            const flash = document.createElement('div');
            flash.className = 'firework-flash';
            flash.style.left = `${x}%`;
            flash.style.top = `${y}%`;
            flash.style.color = col;
            c.appendChild(flash);
            setTimeout(() => flash.remove(), 800);

            for (let i = 0; i < 30; i++) {
                const p = document.createElement('div');
                p.className = 'firework-particle';
                p.style.backgroundColor = col;
                p.style.color = col;
                p.style.left = `${x}%`;
                p.style.top = `${y}%`;
                p.style.setProperty('--size', `${4 + Math.random() * 5}px`);
                p.style.setProperty('--dur', `${0.9 + Math.random() * 0.45}s`);
                const a = (Math.PI * 2 * i) / 30 + Math.random() * 0.12;
                const v = 120 + Math.random() * 110;
                p.style.setProperty('--tx', `${Math.cos(a) * v}px`);
                p.style.setProperty('--ty', `${Math.sin(a) * v}px`);
                c.appendChild(p);
                setTimeout(() => p.remove(), 1600);
            }
        }, 850);
    },

    stopFireworks() {
        if(this.fireworksInterval) clearInterval(this.fireworksInterval);
        this.fireworksInterval = null;
        document.getElementById('confetti-container').innerHTML = '';
    },

    setupAmbientGlow() {
        if (this.ambientGlowReady) return;
        this.ambientGlowReady = true;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        let frame = 0;
        const update = () => {
            frame = 0;
            const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            const progress = Math.min(1, Math.max(0, window.scrollY / max));
            document.documentElement.style.setProperty('--ambient-y', `${Math.round(window.scrollY * 0.08)}px`);
            document.documentElement.style.setProperty('--ambient-x', `${Math.round(Math.sin(progress * Math.PI * 2) * 36)}px`);
        };
        const schedule = () => {
            if (!frame) frame = requestAnimationFrame(update);
        };

        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
        update();
    }
};
