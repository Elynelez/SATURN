
/* =========================================
   SATURN - MOBILE PLANS
========================================= */

document.addEventListener("DOMContentLoaded", () => {

    // =========================================
    // CONFIGURATION
    // =========================================

    let MOBILE_PLANS = [];

    const FAVORITES_KEY = "saturn-mobile-favorites";

    let showFavoritesOnly = false;

    const mobileCards = document.getElementById("mobileCards");
    const mobileSearch = document.getElementById("mobileSearch");
    const mobileCounter = document.getElementById("mobileCounter");
    const mobileResultsText = document.getElementById("mobileResultsText");
    const mobileViewLabel = document.getElementById("mobileViewLabel");
    const mobileEmpty = document.getElementById("mobileEmpty");
    const mobileToast = document.getElementById("mobileToast");

    const clearSearchButton = document.getElementById("clearMobileSearch");
    const favoritesButton = document.getElementById("showMobileFavorites");

    if (!mobileCards || !mobileSearch) {
        console.error("SATURN: No se encontraron los elementos principales de Mobile.");
        return;
    }

    // =========================================
    // STORAGE
    // =========================================

    function readStorage(key, fallback) {
        try {
            return JSON.parse(localStorage.getItem(key)) ?? fallback;
        } catch {
            return fallback;
        }
    }

    let mobileFavorites = new Set(
        readStorage(FAVORITES_KEY, [])
    );

    function saveFavorites() {
        localStorage.setItem(
            FAVORITES_KEY,
            JSON.stringify([...mobileFavorites])
        );
    }

    // =========================================
    // HELPERS
    // =========================================

    function getPlanText(plan) {
        return plan.guion || "";
    }

    function normalizeText(value) {
        return String(value || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase();
    }

    function showMobileToast(message) {
        if (!mobileToast) return;

        mobileToast.textContent = message;
        mobileToast.classList.add("show");

        clearTimeout(showMobileToast.timeout);

        showMobileToast.timeout = setTimeout(() => {
            mobileToast.classList.remove("show");
        }, 2200);
    }

    // =========================================
    // COPY
    // =========================================

    async function copyText(text) {
        try {
            await navigator.clipboard.writeText(text);
            showMobileToast("¡Plan copiado correctamente!");
        } catch (error) {
            const temporaryArea = document.createElement("textarea");

            temporaryArea.value = text;
            temporaryArea.style.position = "fixed";
            temporaryArea.style.opacity = "0";

            document.body.appendChild(temporaryArea);

            temporaryArea.select();

            const copied = document.execCommand("copy");

            temporaryArea.remove();

            if (copied) {
                showMobileToast("¡Plan copiado correctamente!");
            } else {
                showMobileToast("No fue posible copiar el plan.");
            }
        }
    }

    // =========================================
    // RENDER PLANS
    // =========================================

    function renderMobilePlans() {
        const query = normalizeText(mobileSearch.value.trim());

        const filtered = MOBILE_PLANS.filter(plan => {

            const content = normalizeText(
                `${plan.titulo} ${plan.guion}`
            );

            const matchesSearch =
                !query || content.includes(query);

            const matchesFavorite =
                !showFavoritesOnly ||
                mobileFavorites.has(plan.id);

            return matchesSearch && matchesFavorite;
        });

        mobileCards.replaceChildren();

        filtered.forEach(plan => {

            const isFavorite = mobileFavorites.has(plan.id);

            // CARD
            const card = document.createElement("article");
            card.className = "mobile-plan-card";

            if (isFavorite) {
                card.classList.add("is-favorite");
            }

            // HEADER
            const header = document.createElement("div");
            header.className = "mobile-card-header";

            const titleArea = document.createElement("div");
            titleArea.className = "mobile-card-title";

            const category = document.createElement("span");
            category.className = "mobile-card-category";
            category.textContent = "PLAN MÓVIL";

            const title = document.createElement("h3");
            title.textContent = plan.titulo;

            titleArea.append(category, title);

            // FAVORITE BUTTON
            const favoriteButton = document.createElement("button");

            favoriteButton.type = "button";
            favoriteButton.className = "mobile-favorite-button";

            favoriteButton.title = isFavorite
                ? "Quitar de favoritos"
                : "Agregar a favoritos";

            favoriteButton.setAttribute(
                "aria-label",
                favoriteButton.title
            );

            favoriteButton.innerHTML = isFavorite
                ? '<i class="bi bi-star-fill"></i>'
                : '<i class="bi bi-star"></i>';

            favoriteButton.addEventListener("click", () => {
                toggleMobileFavorite(plan.id);
            });

            header.append(titleArea, favoriteButton);

            // DESCRIPTION
            const description = document.createElement("p");
            description.className = "mobile-plan-description";
            description.textContent = getPlanText(plan);

            // EDIT AREA
            const editArea = document.createElement("textarea");
            editArea.className = "mobile-edit-area";
            editArea.value = getPlanText(plan);
            editArea.hidden = true;

            editArea.setAttribute(
                "aria-label",
                `Editar ${plan.titulo}`
            );

            // FOOTER
            const footer = document.createElement("div");
            footer.className = "mobile-card-actions";

            // COPY BUTTON
            const copyButton = document.createElement("button");

            copyButton.type = "button";
            copyButton.className = "mobile-action-button copy";
            copyButton.innerHTML =
                '<i class="bi bi-clipboard"></i> Copiar';

            copyButton.addEventListener("click", () => {
                const text = editArea.hidden
                    ? getPlanText(plan)
                    : editArea.value;

                copyText(text);
            });

            // EDIT BUTTON
            const editButton = document.createElement("button");

            editButton.type = "button";
            editButton.className = "mobile-action-button edit";
            editButton.innerHTML =
                '<i class="bi bi-pencil"></i> Editar';

            let editing = false;

            function setEditing(value) {
                editing = value;

                description.hidden = value;
                editArea.hidden = !value;

                if (value) {
                    editButton.innerHTML =
                        '<i class="bi bi-check-lg"></i> Guardar';

                    editButton.classList.add("saving");
                    editArea.focus();

                } else {
                    editButton.innerHTML =
                        '<i class="bi bi-pencil"></i> Editar';

                    editButton.classList.remove("saving");
                }
            }

            editButton.addEventListener("click", async () => {

                // Enter editing mode
                if (!editing) {
                    setEditing(true);
                    return;
                }

                const updatedText = editArea.value.trim();

                if (!updatedText) {
                    showMobileToast(
                        "La descripción no puede quedar vacía."
                    );
                    return;
                }

                editButton.disabled = true;

                try {
                    const response = await fetch(
                        `/api/mobile-plans/${encodeURIComponent(plan.id)}`,
                        {
                            method: "PUT",
                            headers: {
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify({
                                guion: updatedText
                            })
                        }
                    );

                    const result = await response.json();

                    if (!response.ok) {
                        throw new Error(
                            result.error || "No se pudo guardar el plan."
                        );
                    }

                    // Update the local plan with the server response
                    plan.guion = result.guion || updatedText;

                    showMobileToast(
                        "Cambios guardados correctamente."
                    );

                    renderMobilePlans();

                } catch (error) {
                    console.error("Error updating mobile plan:", error);

                    showMobileToast(
                        error.message || "Error al guardar el plan."
                    );

                } finally {
                    editButton.disabled = false;
                }
            });

            footer.append(copyButton, editButton);

            card.append(
                header,
                description,
                editArea,
                footer
            );

            mobileCards.appendChild(card);
        });

        // COUNTERS
        if (mobileCounter) {
            mobileCounter.textContent =
                `${filtered.length} ${filtered.length === 1 ? "plan" : "planes"}`;
        }

        if (mobileResultsText) {
            mobileResultsText.textContent =
                `Mostrando ${filtered.length} de ${MOBILE_PLANS.length} planes`;
        }

        if (mobileViewLabel) {
            mobileViewLabel.textContent = showFavoritesOnly
                ? "Planes favoritos"
                : "Todos los planes";
        }

        if (mobileEmpty) {
            mobileEmpty.hidden = filtered.length > 0;
        }
    }

    // =========================================
    // FAVORITES
    // =========================================

    function toggleMobileFavorite(planId) {

        if (mobileFavorites.has(planId)) {
            mobileFavorites.delete(planId);
            showMobileToast("Eliminado de favoritos.");

        } else {
            mobileFavorites.add(planId);
            showMobileToast("Agregado a favoritos.");
        }

        saveFavorites();
        renderMobilePlans();
    }

    // =========================================
    // SEARCH
    // =========================================

    mobileSearch.addEventListener("input", renderMobilePlans);

    if (clearSearchButton) {
        clearSearchButton.addEventListener("click", () => {
            mobileSearch.value = "";
            renderMobilePlans();
            mobileSearch.focus();
        });
    }

    // =========================================
    // FAVORITES FILTER
    // =========================================

    if (favoritesButton) {
        favoritesButton.addEventListener("click", event => {

            showFavoritesOnly = !showFavoritesOnly;

            event.currentTarget.classList.toggle(
                "active",
                showFavoritesOnly
            );

            event.currentTarget.innerHTML = showFavoritesOnly
                ? '<i class="bi bi-grid"></i> Ver todos'
                : '<i class="bi bi-star"></i> Ver favoritas';

            renderMobilePlans();
        });
    }

    // =========================================
    // LOAD CATALOG FROM SERVER
    // =========================================

    async function loadMobilePlans() {
        try {
            const response = await fetch("/api/mobile-plans");

            if (!response.ok) {
                throw new Error(
                    `Error HTTP ${response.status}`
                );
            }

            const data = await response.json();

            MOBILE_PLANS = Array.isArray(data)
                ? data
                : data.plans || data.data || [];

            if (!Array.isArray(MOBILE_PLANS)) {
                throw new Error("El catálogo tiene un formato incorrecto.");
            }

            // Migrate old favorites stored by title
            const migratedFavorites = MOBILE_PLANS
                .filter(plan =>
                    mobileFavorites.has(plan.titulo) ||
                    mobileFavorites.has(plan.id)
                )
                .map(plan => plan.id);

            mobileFavorites = new Set(migratedFavorites);

            saveFavorites();

            renderMobilePlans();

            console.log(
                "SATURN Mobile: catálogo cargado.",
                MOBILE_PLANS.length,
                "planes."
            );

        } catch (error) {
            console.error("Mobile catalog error:", error);

            showMobileToast(
                "No fue posible cargar el catálogo de planes."
            );
        }
    }

    // =========================================
    // INITIALIZE
    // =========================================

    loadMobilePlans();

});
