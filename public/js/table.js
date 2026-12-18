
document.addEventListener("DOMContentLoaded", () => {
    // =========================================
    // CONFIGURATION
    // =========================================

    const STORAGE_KEY = "casos";

    const tableBody = document.getElementById("tableResults");
    const emptyState = document.getElementById("emptyState");
    const searchInput = document.getElementById("searchCases");
    const statusFilter = document.getElementById("filterStatus");
    const tableMessage = document.getElementById("tableMessage");

    let cases = [];
    let currentCaseId = null;

    const modals = {
        ret: new bootstrap.Modal(document.getElementById("retModal")),
        can: new bootstrap.Modal(document.getElementById("canModal")),
        sus: new bootstrap.Modal(document.getElementById("susModal")),
        pro: new bootstrap.Modal(document.getElementById("proModal")),
        cycle: new bootstrap.Modal(document.getElementById("cycleModal"))
    };

    // =========================================
    // PLAN CATALOG
    // =========================================

    let plans = {};

    const retPlan = document.getElementById("retPlan");

    async function loadMobilePlans() {
        try {
            const response = await fetch("/api/mobile-plans");

            if (!response.ok) {
                throw new Error(`Error HTTP: ${response.status}`);
            }

            const data = await response.json();

            // Acepta tanto un arreglo directo como un objeto que contenga plans.
            const mobilePlans = Array.isArray(data)
                ? data
                : data.plans || data.data || [];

            if (!Array.isArray(mobilePlans)) {
                throw new Error("El formato del catálogo no es válido.");
            }

            plans = {};
            retPlan.replaceChildren();

            const placeholder = document.createElement("option");
            placeholder.value = "";
            placeholder.textContent = "Selecciona un plan";
            retPlan.appendChild(placeholder);

            mobilePlans.forEach(plan => {
                const price = parseMoney(plan.precio);

                if (!price || !plan.guion) return;

                plans[String(price)] = {
                    ...plan,
                    precio: price
                };

                const option = document.createElement("option");
                option.value = String(price);
                option.textContent = formatMoney(price);

                retPlan.appendChild(option);
            });

            console.log("Catálogo móvil cargado:", mobilePlans.json, "planes.");

        } catch (error) {
            console.error("Mobile plans error:", error);
            showMessage("No fue posible cargar los planes móviles.", "error");
        }
    }

    // =========================================
    // STORAGE
    // =========================================

    function loadCases() {
        try {
            const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
            return Array.isArray(stored) ? stored : [];
        } catch (error) {
            console.error("Could not load cases:", error);
            return [];
        }
    }

    function saveCases() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(cases));
            return true;
        } catch (error) {
            console.error("Could not save cases:", error);
            showMessage("No fue posible guardar los cambios.", "error");
            return false;
        }
    }

    function getCurrentCase() {
        return cases.find(item => String(item.id) === String(currentCaseId));
    }

    function updateCurrentCase(fields) {
        const item = getCurrentCase();

        if (!item) return;

        Object.assign(item, fields);
        saveCases();
        updateStatistics();
    }

    // =========================================
    // HELPERS
    // =========================================

    function formatDate(isoDate) {
        if (!isoDate) return "";

        const [year, month, day] = isoDate.split("-");

        const months = [
            "Enero", "Febrero", "Marzo", "Abril",
            "Mayo", "Junio", "Julio", "Agosto",
            "Septiembre", "Octubre", "Noviembre", "Diciembre"
        ];

        return `${Number(day)} de ${months[Number(month) - 1]} del ${year}`;
    }

    function parseMoney(value) {
        if (value === null || value === undefined || value === "") {
            return 0;
        }

        if (typeof value === "number") {
            return Number.isFinite(value) ? value : 0;
        }

        // Permite valores como 59900, "59900", "$59.900" o "59.900"
        const normalized = String(value).replace(/[^\d-]/g, "");
        const amount = Number(normalized);

        return Number.isFinite(amount) ? amount : 0;
    }

    function formatMoney(value) {
        return parseMoney(value).toLocaleString("es-CO", {
            style: "currency",
            currency: "COP",
            maximumFractionDigits: 0
        });
    }
    function showMessage(message, type = "success") {
        tableMessage.textContent = message;
        tableMessage.className = `table-message ${type}`;

        window.clearTimeout(showMessage.timeout);

        showMessage.timeout = window.setTimeout(() => {
            tableMessage.textContent = "";
            tableMessage.className = "table-message";
        }, 4000);
    }

    function createCell(text, className = "") {
        const cell = document.createElement("td");
        cell.textContent = text || "";

        if (className) cell.className = className;

        return cell;
    }

    // =========================================
    // NOTES
    // =========================================

    function createRetNote(item, date, plan = "", benefit = "") {
        return `Quiero brindarte tranquilidad comprometiéndote los detalles asociados a tu acuerdo. 😊
Recuerda que todos los cambios están sujetos a incremento anual (IPC) y pérdida de beneficios por mora.
Te confirmo que tu servicio Claro continuará activo.
📞 Línea pospago: ${item.phone || ""}
💵 Valor del plan actual: ${item.currentRate || ""}
📞 Motivo de Cancelación: Economía
🤝 Valor del nuevo plan: ${plan}
📅 Fecha activación nuevo plan: ${date}
🤝 Tu nuevo beneficio: ${benefit}
Número de radicado: ${item.id}
Recuerda que si tienes un servicio adicional activo en tu línea, este se sumará al nuevo Cargo Fijo Mensual.`;
    }

    function createCanNote(item, date) {
        return `Todo listo ✅ Tu solicitud de cancelación ha sido registrada exitosamente.
Aquí tienes todos los detalles para tu tranquilidad:
📞 Línea cancelada: ${item.phone || ""}
💵 Valor del plan actual: ${item.currentRate || ""}
📞 Motivo de Cancelación: Economía
🎁 Saldos Pendientes: 0
📅 Fecha de desconexión: ${date}
Número de radicado: ${item.id}
📝 Guarda esta información para futuras referencias 📋`;
    }

    function createSusNote(item, date) {
        return `Aquí tienes todos los detalles para tu tranquilidad:
📞 Plan suspendido: ${item.phone || ""}
📞 Motivo de Suspensión: Viaje
📅 Fecha de desconexión: ${date}
Número de radicado: ${item.id}
📝 Guarda esta información para futuras referencias 📋`;
    }

    // =========================================
    // TABLE RENDERING
    // =========================================

    function renderTable() {
        const query = searchInput.value.trim().toLowerCase();
        const selectedStatus = statusFilter.value;

        tableBody.replaceChildren();

        const filteredCases = cases.filter(item => {
            const searchable = [
                item.id,
                item.cliente,
                item.phone,
                item.currentRate
            ].join(" ").toLowerCase();

            const matchesSearch = searchable.includes(query);

            const status = item.estado || "";
            const matchesStatus =
                !selectedStatus ||
                (selectedStatus === "pending" ? !status : status === selectedStatus);

            return matchesSearch && matchesStatus;
        });

        filteredCases.forEach(item => {
            const row = document.createElement("tr");

            row.appendChild(createCell(`#${item.id}`, "case-id"));
            row.appendChild(createCell(item.cliente || item.phone || "Sin información"));
            row.appendChild(createCell(formatMoney(item.currentRate), "case-plan"));

            const statusCell = document.createElement("td");
            const statusSelect = document.createElement("select");

            statusSelect.className = `status-select status-${item.estado || "empty"}`;
            statusSelect.dataset.caseId = item.id;

            const statusOptions = [
                ["", "Sin clasificar"],
                ["retenido", "Retenido"],
                ["cancelado", "Cancelado"],
                ["mal-transferido", "Mal transferido"]
            ];

            statusOptions.forEach(([value, label]) => {
                const option = document.createElement("option");
                option.value = value;
                option.textContent = label;
                statusSelect.appendChild(option);
            });

            statusSelect.value = item.estado || "";
            statusCell.appendChild(statusSelect);
            row.appendChild(statusCell);

            const actionsCell = document.createElement("td");
            actionsCell.className = "action-cell";

            const actions = [
                ["ret", "RET", "Retenido"],
                ["can", "CAN", "Cancelado"],
                ["sus", "SUS", "Suspendido"],
                ["pro", "PRO", "Prorrateo"],
                ["cycle", "CIC", "Cambio de ciclo"],
                ["delete", "", "Eliminar registro"]
            ];

            actions.forEach(([action, label, title]) => {
                const button = document.createElement("button");

                button.type = "button";
                button.className = `action-button action-${action}`;
                button.dataset.action = action;
                button.dataset.caseId = item.id;
                button.title = title;
                if (action === "delete") {
                    button.innerHTML = '<i class="bi bi-trash3"></i>';
                    button.setAttribute("aria-label", "Eliminar registro");
                } else {
                    button.textContent = label;
                }

                actionsCell.appendChild(button);
            });

            row.appendChild(actionsCell);
            tableBody.appendChild(row);
        });

        emptyState.hidden = filteredCases.length > 0;
        document.querySelector(".table-responsive").hidden = filteredCases.length === 0;

        document.getElementById("resultsCount").textContent =
            `${filteredCases.length} de ${cases.length} registros`;

        updateStatistics();
    }

    function updateStatistics() {
        document.getElementById("totalCases").textContent = cases.length;

        document.getElementById("retainedCases").textContent =
            cases.filter(item => item.estado === "retenido").length;

        document.getElementById("canceledCases").textContent =
            cases.filter(item => item.estado === "cancelado").length;

        document.getElementById("pendingCases").textContent =
            cases.filter(item => !item.estado).length;
    }

    // =========================================
    // OPEN MODALS
    // =========================================

    function openRetModal(item) {
        currentCaseId = item.id;

        document.getElementById("retCaseInfo").textContent =
            `Caso #${item.id} · ${item.cliente || item.phone}`;

        document.getElementById("retDate").value = item.fechaRet || "";
        retPlan.value = item.planSelected || "";

        const benefit = plans[retPlan.value]?.guion || "";
        const benefitBox = document.getElementById("retBenefit");

        benefitBox.textContent = benefit;
        benefitBox.hidden = !benefit;

        document.getElementById("retNote").value =
            item.notaRet || createRetNote(
                item,
                formatDate(item.fechaRet),
                item.planSelected || "",
                benefit
            );

        modals.ret.show();
    }

    function openCanModal(item) {
        currentCaseId = item.id;

        document.getElementById("canCaseInfo").textContent =
            `Caso #${item.id} · ${item.cliente || item.phone}`;

        document.getElementById("canDate").value = item.fechaCan || "";

        document.getElementById("canNote").value =
            item.notaCan || createCanNote(item, formatDate(item.fechaCan));

        modals.can.show();
    }

    function openSusModal(item) {
        currentCaseId = item.id;

        document.getElementById("susCaseInfo").textContent =
            `Caso #${item.id} · ${item.cliente || item.phone}`;

        document.getElementById("susDate").value = item.fechaSus || "";

        document.getElementById("susNote").value =
            item.notaSus || createSusNote(item, formatDate(item.fechaSus));

        modals.sus.show();
    }

    function openProModal(item) {
        currentCaseId = item.id;

        document.getElementById("proCaseInfo").textContent =
            `Caso #${item.id} · ${item.cliente || item.phone}`;

        // Always use the selected case's plan
        document.getElementById("proCurrentPlan").value =
            Number(item.currentRate) || "";

        document.getElementById("proNewPlan").value = 59900;
        document.getElementById("proCycleDate").value = "";

        document.getElementById("prorationResult").textContent =
            "Ingresa los datos para calcular el valor aproximado.";

        modals.pro.show();
    }

    function openCycleModal(item) {
        currentCaseId = item.id;

        document.getElementById("cycleCaseInfo").textContent =
            `Caso #${item.id} · ${item.cliente || item.phone}`;

        document.getElementById("cycleCurrent").value = "";
        document.getElementById("cyclePrice").value =
            parseMoney(item.currentRate) || "";

        document.getElementById("cyclePaymentDay").value = "";

        const result = document.getElementById("cycleResult");

        result.className = "proration-result";
        result.innerHTML =
            '<i class="bi bi-info-circle"></i> Ingresa los datos para calcular el cambio de ciclo.';

        modals.cycle.show();
    }

    // =========================================
    // ACTION BUTTONS
    // =========================================

    tableBody.addEventListener("click", event => {
        const button = event.target.closest("[data-action]");

        if (!button) return;

        const item = cases.find(
            entry => String(entry.id) === String(button.dataset.caseId)
        );

        if (!item) return;

        switch (button.dataset.action) {
            case "ret":
                openRetModal(item);
                break;

            case "can":
                openCanModal(item);
                break;

            case "sus":
                openSusModal(item);
                break;

            case "pro":
                openProModal(item);
                break;

            case "cycle":
                openCycleModal(item);
                break;

            case "delete": {
                const confirmed = confirm(
                    `¿Estás seguro de eliminar el caso #${item.id}?\n\nEsta acción no se puede deshacer.`
                );

                if (!confirmed) return;

                const previousCases = cases;

                cases = cases.filter(
                    entry => String(entry.id) !== String(item.id)
                );

                if (!saveCases()) {
                    cases = previousCases;
                    return;
                }

                renderTable();

                showMessage(
                    `El caso #${item.id} fue eliminado correctamente.`,
                    "success"
                );

                break;
            }
        }
    });

    // =========================================
    // RETAINED NOTE EVENTS
    // =========================================

    function refreshRetNote() {
        const item = getCurrentCase();

        if (!item) return;

        const selectedPlan = retPlan.value;
        const benefit = plans[selectedPlan]?.guion || "";
        const date = formatDate(document.getElementById("retDate").value);

        document.getElementById("retBenefit").textContent = benefit;
        document.getElementById("retBenefit").hidden = !benefit;

        document.getElementById("retNote").value =
            createRetNote(item, date, selectedPlan, benefit);

        updateCurrentCase({
            planSelected: selectedPlan,
            notaRet: document.getElementById("retNote").value,
            fechaRet: document.getElementById("retDate").value
        });
    }

    retPlan.addEventListener("change", refreshRetNote);

    document.getElementById("retDate").addEventListener("change", refreshRetNote);

    document.getElementById("retNote").addEventListener("input", event => {
        updateCurrentCase({ notaRet: event.target.value });
    });

    // =========================================
    // CANCELED NOTE EVENTS
    // =========================================

    document.getElementById("canDate").addEventListener("change", event => {
        const item = getCurrentCase();

        if (!item) return;

        const note = createCanNote(item, formatDate(event.target.value));

        document.getElementById("canNote").value = note;

        updateCurrentCase({
            fechaCan: event.target.value,
            notaCan: note
        });
    });

    document.getElementById("canNote").addEventListener("input", event => {
        updateCurrentCase({ notaCan: event.target.value });
    });

    // =========================================
    // SUSPENDED NOTE EVENTS
    // =========================================

    document.getElementById("susDate").addEventListener("change", event => {
        const item = getCurrentCase();

        if (!item) return;

        const note = createSusNote(item, formatDate(event.target.value));

        document.getElementById("susNote").value = note;

        updateCurrentCase({
            fechaSus: event.target.value,
            notaSus: note
        });
    });

    document.getElementById("susNote").addEventListener("input", event => {
        updateCurrentCase({ notaSus: event.target.value });
    });

    // =========================================
    // SAVE NOTES WHEN MODALS CLOSE
    // =========================================

    document.getElementById("retModal").addEventListener("hidden.bs.modal", () => {
        updateCurrentCase({
            notaRet: document.getElementById("retNote").value,
            fechaRet: document.getElementById("retDate").value,
            planSelected: retPlan.value
        });
    });

    document.getElementById("canModal").addEventListener("hidden.bs.modal", () => {
        updateCurrentCase({
            notaCan: document.getElementById("canNote").value,
            fechaCan: document.getElementById("canDate").value
        });
    });

    document.getElementById("susModal").addEventListener("hidden.bs.modal", () => {
        updateCurrentCase({
            notaSus: document.getElementById("susNote").value,
            fechaSus: document.getElementById("susDate").value
        });
    });

    // =========================================
    // COPY NOTES
    // =========================================

    async function copyNote(elementId) {
        const text = document.getElementById(elementId).value;

        try {
            await navigator.clipboard.writeText(text);
            showMessage("Nota copiada al portapapeles.", "success");
        } catch (error) {
            const textarea = document.getElementById(elementId);
            textarea.select();
            document.execCommand("copy");
            showMessage("Nota copiada al portapapeles.", "success");
        }
    }

    document.getElementById("copyRetNote").addEventListener("click", () => copyNote("retNote"));
    document.getElementById("copyCanNote").addEventListener("click", () => copyNote("canNote"));
    document.getElementById("copySusNote").addEventListener("click", () => copyNote("susNote"));

    // =========================================
    // PRORATION CALCULATOR
    // =========================================

    function calculateProration() {
        const currentPlan = parseMoney(
            document.getElementById("proCurrentPlan").value
        );

        const newPlan = parseMoney(
            document.getElementById("proNewPlan").value
        );

        const cutoffDay = Number(
            document.getElementById("proCycleDate").value
        );

        const result = document.getElementById("prorationResult");

        if (
            currentPlan <= 0 ||
            newPlan <= 0 ||
            !Number.isInteger(cutoffDay) ||
            cutoffDay < 1 ||
            cutoffDay > 27
        ) {
            result.textContent =
                "Ingresa planes válidos y un día de corte entre 1 y 27.";

            result.className = "proration-result error";
            return;
        }

        // Current date
        const today = new Date();

        const year = today.getFullYear();
        const month = today.getMonth();
        const day = today.getDate();

        // Determine the current billing cycle end
        const cutoffMonth = day <= cutoffDay
            ? month
            : month + 1;

        const cycleEnd = new Date(
            year,
            cutoffMonth,
            cutoffDay
        );

        // Billing cycle starts the day after
        // the previous cutoff
        const cycleStart = new Date(
            cycleEnd.getFullYear(),
            cycleEnd.getMonth() - 1,
            cutoffDay + 1
        );

        // Number of days in the starting month
        const daysInMonth = new Date(
            cycleStart.getFullYear(),
            cycleStart.getMonth() + 1,
            0
        ).getDate();

        // Remaining billing days, including today
        const millisecondsPerDay = 86400000;

        const remainingDays = Math.round(
            (cycleEnd - new Date(year, month, day)) /
            millisecondsPerDay
        ) + 1;

        // Calculate prorated amounts
        const currentCredit =
            (currentPlan / daysInMonth) * remainingDays * -1;

        const newCharge =
            (newPlan / daysInMonth) * remainingDays;

        const proration = currentCredit + newCharge;

        const nextInvoice = newPlan + proration;

        // Format dates
        const dateOptions = {
            day: "2-digit",
            month: "long",
            year: "numeric"
        };

        // Display results
        result.className = "proration-result success";
        result.replaceChildren();

        const details = [
            ["Fecha actual", today.toLocaleDateString("es-CO", dateOptions)],
            ["Día de corte", cutoffDay],
            ["Inicio del ciclo", cycleStart.toLocaleDateString("es-CO", dateOptions)],
            ["Fin del ciclo", cycleEnd.toLocaleDateString("es-CO", dateOptions)],
            ["Días del ciclo (base)", daysInMonth],
            ["Días restantes", remainingDays],
            ["Crédito del plan anterior", formatMoney(currentCredit)],
            ["Cargo proporcional del nuevo plan", formatMoney(newCharge)],
            ["Prorrateo", formatMoney(proration)],
            ["Siguiente factura aproximada", formatMoney(nextInvoice)]
        ];

        details.forEach(([label, value]) => {
            const line = document.createElement("div");
            line.className = "proration-line";

            const name = document.createElement("span");
            name.textContent = label;

            const amount = document.createElement("strong");
            amount.textContent = value;

            line.append(name, amount);
            result.appendChild(line);
        });
    }

    document.getElementById("calculateProration")
        .addEventListener("click", calculateProration);



    // =========================================
    // CYCLE CHANGE CALCULATOR
    // =========================================

    // Current cycle -> Billing zone
    const CYCLE_ZONES = {
        Oriente: [2, 4, 8, 11, 14, 17, 18, 20, 22, 24, 26],
        Occidente: [3, 5, 7, 10, 15, 19, 25, 28],
        Costa: [12, 16, 27]
    };

    // Payment day -> Recommended cycle
    const CYCLE_EQUIVALENCES = {
        Oriente: [
            18, 18, 20, 20, 22, 22, 24, 24,
            26, 26, 2, 2, 2, 2, 2, 2,
            4, 4, 8, 8, 8, 8, 11, 11,
            11, 14, 14, 14, 17, 17, 17
        ],

        Occidente: [
            19, 19, 19, 25, 25, 25, 25, 25,
            25, 28, 28, 28, 3, 3, 3, 3,
            3, 5, 5, 7, 7, 10, 10, 10,
            15, 15, 15, 15, 15, 15, 19
        ],

        Costa: [
            27, 27, 27, 27, 27, 27, 27, 27,
            27, 27, 27, 12, 12, 12, 12, 12,
            12, 12, 12, 12, 12, 12, 12, 12,
            12, 12, 16, 16, 16, 16, 27
        ]
    };

    function calculateCycleChange() {

        const currentCycle = Number(
            document.getElementById("cycleCurrent").value
        );

        const planPrice = parseMoney(
            document.getElementById("cyclePrice").value
        );

        const paymentDay = Number(
            document.getElementById("cyclePaymentDay").value
        );

        const result = document.getElementById("cycleResult");

        // Validate input
        if (
            !Number.isInteger(currentCycle) ||
            !Number.isInteger(paymentDay) ||
            currentCycle < 1 ||
            currentCycle > 31 ||
            paymentDay < 1 ||
            paymentDay > 31 ||
            planPrice <= 0
        ) {
            result.className = "proration-result error";
            result.textContent =
                "Completa todos los campos con valores válidos.";
            return;
        }

        // Determine billing zone using current cycle
        let billingZone = null;

        for (const [zone, cycles] of Object.entries(CYCLE_ZONES)) {
            if (cycles.includes(currentCycle)) {
                billingZone = zone;
                break;
            }
        }

        if (!billingZone) {
            result.className = "proration-result error";
            result.textContent =
                "El ciclo actual no tiene una zona de facturación asignada en el Excel.";
            return;
        }

        // Get recommended cycle based on payment day
        const recommendedCycle =
            CYCLE_EQUIVALENCES[billingZone][paymentDay - 1];

        if (!recommendedCycle) {
            result.className = "proration-result error";
            result.textContent =
                "No se encontró una equivalencia para los datos ingresados.";
            return;
        }

        // Difference between recommended and current cycle
        const difference = recommendedCycle - currentCycle;

        // Excel formula: Plan price / 30 * difference
        const proration = (planPrice / 30) * difference;

        // Excel formula: Plan price + proration
        const estimatedInvoice = planPrice + proration;

        // Payment window: recommended cycle + 13 to +15
        // The Excel uses a 30-day cycle for this calculation.
        const paymentStart = ((recommendedCycle + 13 - 1) % 30) + 1;
        const paymentEnd = ((recommendedCycle + 15 - 1) % 30) + 1;

        // Display results
        result.className = "proration-result success";
        result.replaceChildren();

        const details = [
            ["Zona de facturación", billingZone],
            ["Ciclo actual", currentCycle],
            ["Nuevo ciclo recomendado",
                recommendedCycle === currentCycle
                    ? `Conservar ciclo ${recommendedCycle}`
                    : recommendedCycle
            ],
            ["Nueva fecha límite de pago",
                `Del ${paymentStart} al ${paymentEnd} de cada mes`
            ],
            ["Diferencia de ciclos", `${difference} días`],
            ["Valor CFM", formatMoney(planPrice)],
            ["Prorrateo", formatMoney(proration)],
            ["Valor factura aproximado", formatMoney(estimatedInvoice)]
        ];

        details.forEach(([label, value]) => {
            const line = document.createElement("div");
            line.className = "proration-line";

            const name = document.createElement("span");
            name.textContent = label;

            const amount = document.createElement("strong");
            amount.textContent = value;

            line.append(name, amount);
            result.appendChild(line);
        });

        if (proration < 0) {
            const note = document.createElement("div");
            note.className = "proration-line";

            const label = document.createElement("span");
            label.textContent = "Resultado";

            const value = document.createElement("strong");
            value.textContent = "¡Saldo a favor!";

            note.append(label, value);
            result.appendChild(note);
        }
    }

    document.getElementById("calculateCycleChange")
        .addEventListener("click", calculateCycleChange);


    // =========================================
    // STATUS
    // =========================================

    tableBody.addEventListener("change", event => {
        if (!event.target.matches(".status-select")) return;

        const item = cases.find(
            entry => String(entry.id) === String(event.target.dataset.caseId)
        );

        if (!item) return;

        item.estado = event.target.value;

        saveCases();
        renderTable();
        showMessage("Estado actualizado correctamente.", "success");
    });

    // =========================================
    // SEARCH AND FILTERS
    // =========================================

    searchInput.addEventListener("input", renderTable);
    statusFilter.addEventListener("change", renderTable);

    // =========================================
    // DELETE ALL
    // =========================================

    document.getElementById("deleteAllCases").addEventListener("click", () => {
        if (!cases.length) {
            showMessage("No hay casos para eliminar.", "error");
            return;
        }

        const confirmed = confirm(
            "¿Seguro que quieres eliminar todos los casos guardados? Esta acción no se puede deshacer."
        );

        if (!confirmed) return;

        cases = [];

        if (!saveCases()) return;

        renderTable();
        showMessage("Todos los casos fueron eliminados.", "success");
    });

    // =========================================
    // EXPORT EXCEL
    // =========================================

    document.getElementById("downloadExcel").addEventListener("click", () => {
        if (!cases.length) {
            showMessage("No hay casos para exportar.", "error");
            return;
        }

        if (typeof XLSX === "undefined") {
            showMessage("No se pudo cargar la librería de Excel.", "error");
            return;
        }

        const exportData = cases.map(item => ({
            "ID Caso": item.id,
            "Cliente": item.cliente,
            "Cuenta móvil": item.phone,
            "Plan actual": item.currentRate,
            "Estado": item.estado || "Sin clasificar",
            "Nota retenido": item.notaRet || "",
            "Fecha retenido": item.fechaRet || "",
            "Plan seleccionado": item.planSelected || "",
            "Nota cancelado": item.notaCan || "",
            "Fecha cancelado": item.fechaCan || "",
            "Nota suspendido": item.notaSus || "",
            "Fecha suspendido": item.fechaSus || ""
        }));

        const worksheet = XLSX.utils.json_to_sheet(exportData);
        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(workbook, worksheet, "Casos");
        XLSX.writeFile(workbook, "SATURN-casos.xlsx");

        showMessage("Archivo Excel generado correctamente.", "success");
    });

    // =========================================
    // INITIALIZE
    // =========================================

    async function initializeTable() {
        cases = loadCases();

        await loadMobilePlans();

        renderTable();

        console.log("Casos cargados:", cases.length);
    }

    initializeTable();
});
