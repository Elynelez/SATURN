
document.addEventListener('DOMContentLoaded', () => {

    const API_URL = '/api/home-plans';
    const FAVORITES_KEY = 'saturn-home-favorites';

    const cardsContainer = document.getElementById('homePlansCards');
    const searchInput = document.getElementById('homePlansSearch');
    const clearSearchButton = document.getElementById('clearHomePlansSearch');
    const favoritesButton = document.getElementById('showHomePlansFavorites');
    const resultsText = document.getElementById('homePlansResultsText');
    const viewLabel = document.getElementById('homePlansViewLabel');
    const emptyState = document.getElementById('homePlansEmpty');
    const toast = document.getElementById('homePlansToast');

    let plans = [];
    let showFavorites = false;
    let editingId = null;

    let favorites = JSON.parse(
        localStorage.getItem(FAVORITES_KEY) || '[]'
    );

    // ========================================
    // HELPERS
    // ========================================

    function escapeHTML(value) {
        return String(value ?? '').replace(/[&<>"']/g, char => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        })[char]);
    }

    function saveFavorites() {
        localStorage.setItem(
            FAVORITES_KEY,
            JSON.stringify(favorites)
        );
    }

    function showToast(message) {
        toast.textContent = message;
        toast.classList.add('show');

        clearTimeout(showToast.timeout);

        showToast.timeout = setTimeout(() => {
            toast.classList.remove('show');
        }, 2500);
    }

    function isFavorite(id) {
        return favorites.includes(id);
    }

    function toggleFavorite(id) {
        if (isFavorite(id)) {
            favorites = favorites.filter(item => item !== id);
            showToast('Plan eliminado de favoritos.');
        } else {
            favorites.push(id);
            showToast('Plan agregado a favoritos.');
        }

        saveFavorites();
        renderPlans();
    }

    // ========================================
    // LOAD PLANS
    // ========================================

    async function loadPlans() {
        try {
            const response = await fetch(API_URL);

            if (!response.ok) {
                throw new Error('No fue posible cargar los planes.');
            }

            plans = await response.json();

            renderPlans();

        } catch (error) {
            console.error('Home plans error:', error);

            cardsContainer.innerHTML = '';
            resultsText.textContent = 'Error al cargar los planes.';
            showToast('No se pudieron cargar los planes hogar.');
        }
    }

    // ========================================
    // SEARCH AND FILTER
    // ========================================

    function getFilteredPlans() {
        const query = searchInput.value
            .trim()
            .toLowerCase();

        return plans.filter(plan => {

            const searchableText = [
                plan.codigo,
                plan.titulo,
                plan.guion,
                plan.linea,
                plan.grupo,
                plan.tipologia,
                plan.seccion
            ].join(' ').toLowerCase();

            const matchesSearch = searchableText.includes(query);
            const matchesFavorite = !showFavorites || isFavorite(plan.id);

            return matchesSearch && matchesFavorite;
        });
    }

    function renderPlans() {
        const filteredPlans = getFilteredPlans();

        cardsContainer.innerHTML = filteredPlans.map(plan => {

            const favorite = isFavorite(plan.id);
            const isEditing = editingId === plan.id;

            return `
                <article class="home-plan-card">

                    <div class="home-plan-card-header">

                        <div class="home-plan-category">
                            <span>${escapeHTML(plan.tipologia || 'PLAN')}</span>
                            <span>${escapeHTML(plan.codigo || '')}</span>
                        </div>

                        <button
                            class="home-plan-favorite ${favorite ? 'active' : ''}"
                            data-action="favorite"
                            data-id="${escapeHTML(plan.id)}"
                            title="${favorite ? 'Quitar de favoritos' : 'Agregar a favoritos'}"
                        >
                            <i class="bi ${favorite ? 'bi-star-fill' : 'bi-star'}"></i>
                        </button>

                    </div>

                    <div class="home-plan-card-body">

                        <h3>${escapeHTML(plan.titulo)}</h3>

                        <div class="home-plan-metadata">
                            <span><i class="bi bi-diagram-3"></i> ${escapeHTML(plan.linea)}</span>
                            <span><i class="bi bi-collection"></i> ${escapeHTML(plan.grupo)}</span>
                        </div>

                        ${
                            isEditing
                            ? `
                                <textarea
                                    class="home-plan-edit-input"
                                    data-edit-input="${escapeHTML(plan.id)}"
                                >${escapeHTML(plan.guion)}</textarea>
                            `
                            : `
                                <p class="home-plan-description">${escapeHTML(plan.guion)}</p>
                            `
                        }

                    </div>

                    <div class="home-plan-card-footer">

                        ${
                            isEditing
                            ? `
                                <button
                                    class="home-plan-action save"
                                    data-action="save"
                                    data-id="${escapeHTML(plan.id)}"
                                >
                                    <i class="bi bi-check-lg"></i>
                                    Guardar
                                </button>

                                <button
                                    class="home-plan-action cancel"
                                    data-action="cancel"
                                    data-id="${escapeHTML(plan.id)}"
                                >
                                    Cancelar
                                </button>
                            `
                            : `
                                <button
                                    class="home-plan-action copy"
                                    data-action="copy"
                                    data-id="${escapeHTML(plan.id)}"
                                >
                                    <i class="bi bi-copy"></i>
                                    Copiar
                                </button>

                                <button
                                    class="home-plan-action edit"
                                    data-action="edit"
                                    data-id="${escapeHTML(plan.id)}"
                                >
                                    <i class="bi bi-pencil"></i>
                                    Editar
                                </button>
                            `
                        }

                    </div>

                </article>
            `;

        }).join('');

        resultsText.textContent =
            `Mostrando ${filteredPlans.length} de ${plans.length} planes`;

        viewLabel.textContent = showFavorites
            ? 'Planes favoritos'
            : 'Todos los planes';

        emptyState.hidden = filteredPlans.length > 0;
    }

    // ========================================
    // CARD ACTIONS
    // ========================================

    cardsContainer.addEventListener('click', async event => {

        const button = event.target.closest('[data-action]');

        if (!button) return;

        const action = button.dataset.action;
        const id = button.dataset.id;

        const plan = plans.find(item => item.id === id);

        if (!plan) return;

        switch (action) {

            case 'favorite':
                toggleFavorite(id);
                break;

            case 'copy':
                try {
                    await navigator.clipboard.writeText(plan.guion);
                    showToast('Guion copiado correctamente.');
                } catch (error) {
                    console.error(error);
                    showToast('No fue posible copiar el guion.');
                }
                break;

            case 'edit':
                editingId = id;
                renderPlans();
                break;

            case 'cancel':
                editingId = null;
                renderPlans();
                break;

            case 'save':
                await savePlan(id);
                break;
        }

    });

    // ========================================
    // SAVE EDIT
    // ========================================

    async function savePlan(id) {

        const textarea = cardsContainer.querySelector(
            `[data-edit-input="${CSS.escape(id)}"]`
        );

        const updatedText = textarea?.value.trim();

        if (!updatedText) {
            showToast('La descripción no puede estar vacía.');
            return;
        }

        try {
            const response = await fetch(`${API_URL}/${encodeURIComponent(id)}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    guion: updatedText
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || 'No se pudo guardar.');
            }

            const index = plans.findIndex(item => item.id === id);

            if (index !== -1) {
                plans[index] = result;
            }

            editingId = null;

            renderPlans();
            showToast('Cambios guardados correctamente.');

        } catch (error) {
            console.error('Save home plan error:', error);
            showToast(error.message);
        }
    }

    // ========================================
    // CONTROLS
    // ========================================

    searchInput.addEventListener('input', renderPlans);

    clearSearchButton.addEventListener('click', () => {
        searchInput.value = '';
        renderPlans();
        searchInput.focus();
    });

    favoritesButton.addEventListener('click', () => {
        showFavorites = !showFavorites;

        favoritesButton.classList.toggle('active', showFavorites);

        favoritesButton.innerHTML = showFavorites
            ? '<i class="bi bi-star-fill"></i> Ver todos'
            : '<i class="bi bi-star"></i> Ver favoritas';

        renderPlans();
    });

    loadPlans();

});
