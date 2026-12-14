
document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("textoForm");
    const textInput = document.getElementById("texto");
    const planInput = document.getElementById("planInput");
    const transformButton = document.getElementById("transformButton");
    const clearButton = document.getElementById("clearForm");
    const formMessage = document.getElementById("formMessage");

    const STORAGE_KEY = "casos";

    // =========================================
    // STORAGE
    // =========================================

    function getStoredCases() {
        try {
            const storedCases = localStorage.getItem(STORAGE_KEY);

            if (!storedCases) {
                return [];
            }

            const parsedCases = JSON.parse(storedCases);

            return Array.isArray(parsedCases) ? parsedCases : [];
        } catch (error) {
            console.error("Error reading stored cases:", error);
            return null;
        }
    }

    function saveCases(cases) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(cases));
            return true;
        } catch (error) {
            console.error("Error saving cases:", error);
            return false;
        }
    }

    // =========================================
    // FORM MESSAGES
    // =========================================

    function showMessage(message, type = "success") {
        formMessage.textContent = message;
        formMessage.className = `form-message ${type}`;
    }

    function clearMessage() {
        formMessage.textContent = "";
        formMessage.className = "form-message";
    }

    // =========================================
    // CASE PARSER
    // =========================================

    function parseCase(text) {
        const caseBlock = text.slice(text.indexOf("Caso #"));

        const id = caseBlock.match(/Caso #(\d+)/)?.[1] || "";

        const phone = caseBlock.match(
            /Cuenta Movil:\s*(\d+)/
        )?.[1] || "";

        const customerName = caseBlock.match(
            /Nombre del Cliente:\s*([^\r\n]*)/
        )?.[1]?.trim() || "";

        if (!id) {
            throw new Error("No se pudo identificar el número del caso.");
        }

        if (!phone) {
            throw new Error("No se pudo identificar la cuenta móvil.");
        }

        if (!customerName) {
            throw new Error("No se pudo identificar el nombre del cliente.");
        }

        return {
            id,
            phone,
            customerName,
            cliente: `${phone} / ${customerName}`
        };
    }

    // =========================================
    // CREATE CASE
    // =========================================

    form.addEventListener("submit", (event) => {
        event.preventDefault();

        if (transformButton.disabled) {
            return;
        }

        clearMessage();

        const text = textInput.value.trim();
        const currentRate = planInput.value.trim();

        if (!text) {
            showMessage("Pega el contenido del caso antes de continuar.", "error");
            textInput.focus();
            return;
        }

        if (!currentRate || !Number.isFinite(Number(currentRate)) || Number(currentRate) < 0) {
            showMessage("Ingresa un valor válido para el plan actual.", "error");
            planInput.focus();
            return;
        }

        if (!text.includes("Caso #")) {
            showMessage("No se encontró el identificador 'Caso #' en el texto.", "error");
            return;
        }

        let parsedCase;

        try {
            parsedCase = parseCase(text);
        } catch (error) {
            showMessage(error.message, "error");
            return;
        }

        const cases = getStoredCases();

        if (cases === null) {
            showMessage("No fue posible leer los casos guardados. Revisa el almacenamiento del navegador.", "error");
            return;
        }

        // Prevent duplicate case IDs
        const duplicate = cases.some(
            (savedCase) => String(savedCase.id).trim() === parsedCase.id
        );

        if (duplicate) {
            showMessage(`El caso #${parsedCase.id} ya se encuentra registrado.`, "error");
            return;
        }

        // Preserve the original data structure
        const newCase = {
            id: parsedCase.id,
            cliente: parsedCase.cliente,
            estado: "",
            phone: parsedCase.phone,
            currentRate,

            notaRet: "",
            notaCan: "",
            notaSus: "",

            fechaRet: "",
            fechaCan: "",
            fechaSus: ""
        };

        transformButton.disabled = true;
        transformButton.classList.add("is-loading");

        const saved = saveCases([...cases, newCase]);

        transformButton.disabled = false;
        transformButton.classList.remove("is-loading");

        if (!saved) {
            showMessage("No se pudo guardar el caso. Comprueba el almacenamiento disponible.", "error");
            return;
        }

        showMessage(`¡Caso #${parsedCase.id} registrado correctamente!`, "success");

        form.reset();
        textInput.focus();
    });

    // =========================================
    // CLEAR FORM
    // =========================================

    clearButton.addEventListener("click", () => {
        form.reset();
        clearMessage();
        textInput.focus();
    });

    // Clear message when the user starts editing
    textInput.addEventListener("input", clearMessage);
    planInput.addEventListener("input", clearMessage);
});
