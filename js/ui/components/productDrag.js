export function setupProductDrag(container, handlers) {
    let draggedProductId = null;
    let draggedCategoryId = null;
    let draggedElement = null;

    const clearDropTargets = () => {
        container.querySelectorAll('.is-drop-target, .is-drop-before, .is-drop-after').forEach(node => {
            node.classList.remove('is-drop-target', 'is-drop-before', 'is-drop-after');
        });
    };

    const clearDragState = () => {
        draggedElement?.classList.remove('is-dragging');
        draggedElement = null;
        draggedProductId = null;
        draggedCategoryId = null;
        clearDropTargets();
    };

    const markDropTarget = list => {
        if (list.classList.contains('is-drop-target')) return;
        clearDropTargets();
        list.classList.add('is-drop-target');
    };

    const markInsertRow = (list, clientY) => {
        const row = container.querySelector(`[data-product-id="${draggedProductId}"]`);
        const hovered = Array.from(list.querySelectorAll('.admin-product-row')).find(node => {
            const rect = node.getBoundingClientRect();
            return clientY >= rect.top && clientY <= rect.bottom;
        });
        if (!hovered || hovered === row) return;

        const placeBefore = clientY < hovered.getBoundingClientRect().top + hovered.offsetHeight / 2;
        if (placeBefore === hovered.classList.contains('is-drop-before')) return;
        list.querySelectorAll('.is-drop-before, .is-drop-after').forEach(node => node.classList.remove('is-drop-before', 'is-drop-after'));
        hovered.classList.add(placeBefore ? 'is-drop-before' : 'is-drop-after');
    };

    const handleDragStart = event => {
        const handle = event.target.closest('[data-category-drag]');
        const productRow = handle ? null : event.target.closest('.admin-product-row');
        const card = handle ? handle.closest('.admin-category-card') : productRow?.closest('.admin-category-card');
        if (!card) return;

        draggedElement = productRow || card;
        draggedCategoryId = handle ? card.dataset.categoryId : null;
        draggedProductId = productRow?.dataset.productId || null;
        draggedElement.classList.add('is-dragging');
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', draggedProductId || draggedCategoryId || '');
    };

    let touchDrag = null;

    const handlePointerDown = event => {
        if (event.pointerType === 'mouse' || event.button !== 0) return;
        const handle = event.target.closest('[data-category-drag], [data-product-drag]');
        if (!handle) return;

        const card = handle.closest('.admin-category-card');
        const row = handle.closest('.admin-product-row');
        if (!card || (!row && !handle.matches('[data-category-drag]'))) return;

        draggedElement = row || card;
        draggedCategoryId = handle.hasAttribute('data-category-drag') ? card.dataset.categoryId : null;
        draggedProductId = row?.dataset.productId || null;
        draggedElement.classList.add('is-dragging');
        touchDrag = { pointerId: event.pointerId, moved: false };
        window.addEventListener('pointermove', handlePointerMove, { passive: false });
        window.addEventListener('pointerup', handlePointerUp);
        window.addEventListener('pointercancel', handlePointerCancel);
        event.preventDefault();
    };

    const handlePointerMove = event => {
        if (!touchDrag || event.pointerId !== touchDrag.pointerId) return;
        event.preventDefault();
        const target = document.elementFromPoint(event.clientX, event.clientY);
        if (!target) return;

        if (draggedProductId) {
            const list = target.closest('.admin-product-list');
            if (!list) return;
            const row = container.querySelector(`[data-product-id="${draggedProductId}"]`);
            if (!row) return;
            const hovered = Array.from(list.querySelectorAll('.admin-product-row')).find(node => {
                const rect = node.getBoundingClientRect();
                return event.clientY >= rect.top && event.clientY <= rect.bottom;
            });
            if (hovered && hovered !== row) {
                const placeBefore = event.clientY < hovered.getBoundingClientRect().top + hovered.offsetHeight / 2;
                if (placeBefore) hovered.before(row);
                else hovered.after(row);
                touchDrag.moved = true;
            } else if (!hovered && row.parentElement !== list) {
                list.appendChild(row);
                touchDrag.moved = true;
            }
            markDropTarget(list);
            return;
        }

        if (draggedCategoryId) {
            const card = target.closest('.admin-category-card');
            if (!card || card === draggedElement) return;
            const placeBefore = event.clientX < card.getBoundingClientRect().left + card.offsetWidth / 2;
            if (placeBefore) card.before(draggedElement);
            else card.after(draggedElement);
            touchDrag.moved = true;
            clearDropTargets();
            card.classList.add('is-drop-target');
        }
    };

    const endTouchDrag = completed => {
        if (!touchDrag) return;
        const { moved } = touchDrag;
        const productId = draggedProductId;
        const categoryId = draggedCategoryId;
        touchDrag = null;
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
        window.removeEventListener('pointercancel', handlePointerCancel);
        clearDragState();
        if (!completed || !moved) return;

        if (productId) {
            const list = container.querySelector(`[data-product-id="${productId}"]`)?.closest('.admin-product-list');
            if (list) handlers.onProductsDropped(productId, list.dataset.categoryId);
        } else if (categoryId) {
            handlers.onCategoriesDropped(categoryId);
        }
    };

    const handlePointerUp = event => {
        if (!touchDrag || event.pointerId !== touchDrag.pointerId) return;
        endTouchDrag(true);
    };

    const handlePointerCancel = event => {
        if (!touchDrag || event.pointerId !== touchDrag.pointerId) return;
        endTouchDrag(false);
    };

    const trackProductDrop = event => {
        const list = event.target.closest('.admin-product-list');
        if (!list) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        markDropTarget(list);
        markInsertRow(list, event.clientY);
    };

    const dropProduct = event => {
        const list = event.target.closest('.admin-product-list');
        if (!list) return;
        event.preventDefault();

        const row = container.querySelector(`[data-product-id="${draggedProductId}"]`);
        if (!row) return;

        const referenceRow = event.target.closest('.admin-product-row');
        if (referenceRow && referenceRow !== row) {
            const rect = referenceRow.getBoundingClientRect();
            if (event.clientY < rect.top + rect.height / 2) referenceRow.before(row);
            else referenceRow.after(row);
        } else if (!referenceRow) {
            list.appendChild(row);
        }

        handlers.onProductsDropped(draggedProductId, list.dataset.categoryId);
        clearDragState();
    };

    const trackCategoryDrop = event => {
        const card = event.target.closest('.admin-category-card');
        if (!card || card === draggedElement) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';

        const placeBefore = event.clientX < card.getBoundingClientRect().left + card.offsetWidth / 2;
        card.classList.toggle('is-drop-before', placeBefore);
        if (!card.classList.contains('is-drop-target')) {
            clearDropTargets();
            card.classList.add('is-drop-target');
        }
    };

    const dropCategory = event => {
        const card = event.target.closest('.admin-category-card');
        if (!card) return;
        event.preventDefault();

        const categoryId = draggedCategoryId;
        if (card !== draggedElement) {
            const placeBefore = event.clientX < card.getBoundingClientRect().left + card.offsetWidth / 2;
            if (placeBefore) card.before(draggedElement);
            else card.after(draggedElement);
            handlers.onCategoriesDropped(categoryId);
        }
        clearDragState();
    };

    container.addEventListener('dragstart', handleDragStart);
    container.addEventListener('pointerdown', handlePointerDown);
    container.addEventListener('dragover', event => {
        if (draggedProductId) trackProductDrop(event);
        else if (draggedCategoryId) trackCategoryDrop(event);
    });
    container.addEventListener('drop', event => {
        if (draggedProductId) dropProduct(event);
        else if (draggedCategoryId) dropCategory(event);
    });
    container.addEventListener('dragend', clearDragState);
}
