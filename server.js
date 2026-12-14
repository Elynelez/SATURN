
const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;



// ========================================
// MOBILE PLANS DATA
// ========================================

const MOBILE_PLANS_FILE = path.join(
    __dirname,
    'data',
    'mobile-plans.json'
);

function readMobilePlans() {
    return JSON.parse(
        fs.readFileSync(MOBILE_PLANS_FILE, 'utf8')
    );
}

function writeMobilePlans(plans) {
    const temporaryFile = `${MOBILE_PLANS_FILE}.tmp`;

    fs.writeFileSync(
        temporaryFile,
        JSON.stringify(plans, null, 4),
        'utf8'
    );

    fs.renameSync(temporaryFile, MOBILE_PLANS_FILE);
}

// ========================================
// HOME PLANS DATA
// ========================================

const HOME_PLANS_FILE = path.join(
    __dirname,
    'data',
    'home-plans.json'
);

function readHomePlans() {
    return JSON.parse(
        fs.readFileSync(HOME_PLANS_FILE, 'utf8')
    );
}

function writeHomePlans(plans) {
    const temporaryFile = `${HOME_PLANS_FILE}.tmp`;

    fs.writeFileSync(
        temporaryFile,
        JSON.stringify(plans, null, 4),
        'utf8'
    );

    fs.renameSync(temporaryFile, HOME_PLANS_FILE);
}


// ========================================
// MIDDLEWARE
// ========================================

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// ========================================
// VIEW ENGINE
// ========================================

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ========================================
// ROUTES
// ========================================


app.get('/', (req, res) => {
    res.render('index', {
        title: 'SATURN | Inicio',
        page: 'pages/home'
    });
});

app.get('/table', (req, res) => {
    res.render('index', {
        title: 'SATURN | Tabla',
        page: 'pages/table'
    });
});

app.get('/mobile', (req, res) => {
    res.render('index', {
        title: 'SATURN | Planes móvil',
        page: 'pages/mobile'
    });
});


app.get('/home', (req, res) => {
    res.render('index', {
        title: 'SATURN | Planes hogar',
        page: 'pages/home-plans'
    });
});

// ========================================
// MOBILE PLANS API
// ========================================

// Get all active plans
app.get('/api/mobile-plans', (req, res) => {
    try {
        const plans = readMobilePlans();
        res.json(plans.filter(plan => plan.active !== false));
    } catch (error) {
        console.error('Error reading mobile plans:', error);
        res.status(500).json({ error: 'No se pudieron cargar los planes.' });
    }
});

// Add a plan
app.post('/api/mobile-plans', (req, res) => {
    try {
        const { titulo, precio, guion } = req.body;

        if (!titulo?.trim() || !guion?.trim() ||
            !Number.isFinite(Number(precio)) || Number(precio) <= 0) {
            return res.status(400).json({
                error: 'Completa el título, precio y descripción.'
            });
        }

        const plans = readMobilePlans();
        const newPlan = {
            id: `mobile-${Date.now()}`,
            precio: Number(precio),
            titulo: titulo.trim(),
            guion: guion.trim(),
            active: true
        };

        plans.push(newPlan);
        writeMobilePlans(plans);

        res.status(201).json(newPlan);
    } catch (error) {
        console.error('Error creating mobile plan:', error);
        res.status(500).json({ error: 'No se pudo crear el plan.' });
    }
});

// Update a plan
app.put('/api/mobile-plans/:id', (req, res) => {
    try {
        const plans = readMobilePlans();
        const plan = plans.find(item => item.id === req.params.id);

        if (!plan) {
            return res.status(404).json({ error: 'Plan no encontrado.' });
        }

        const { titulo, precio, guion, active } = req.body;

        if (titulo !== undefined) {
            if (typeof titulo !== 'string' || !titulo.trim()) {
                return res.status(400).json({ error: 'Título inválido.' });
            }
            plan.titulo = titulo.trim();
        }

        if (precio !== undefined) {
            if (!Number.isFinite(Number(precio)) || Number(precio) <= 0) {
                return res.status(400).json({ error: 'Precio inválido.' });
            }
            plan.precio = Number(precio);
        }

        if (guion !== undefined) {
            if (typeof guion !== 'string' || !guion.trim()) {
                return res.status(400).json({ error: 'Descripción inválida.' });
            }
            plan.guion = guion.trim();
        }

        if (active !== undefined) {
            plan.active = Boolean(active);
        }

        writeMobilePlans(plans);
        res.json(plan);
    } catch (error) {
        console.error('Error updating mobile plan:', error);
        res.status(500).json({ error: 'No se pudo actualizar el plan.' });
    }
});

// Delete a plan (soft delete)
app.delete('/api/mobile-plans/:id', (req, res) => {
    try {
        const plans = readMobilePlans();
        const plan = plans.find(item => item.id === req.params.id);

        if (!plan) {
            return res.status(404).json({ error: 'Plan no encontrado.' });
        }

        plan.active = false;
        writeMobilePlans(plans);

        res.json({ message: 'Plan desactivado correctamente.' });
    } catch (error) {
        console.error('Error deleting mobile plan:', error);
        res.status(500).json({ error: 'No se pudo eliminar el plan.' });
    }
});


 // ========================================
 // HOME PLANS API
 // ========================================

// Get all home plans
app.get('/api/home-plans', (req, res) => {
    try {
        const plans = readHomePlans();
        res.json(plans);
    } catch (error) {
        console.error('Error reading home plans:', error);
        res.status(500).json({
            error: 'No se pudieron cargar los planes hogar.'
        });
    }
});

// Update a home plan
app.put('/api/home-plans/:id', (req, res) => {
    try {
        const plans = readHomePlans();

        const plan = plans.find(
            item => item.id === req.params.id
        );

        if (!plan) {
            return res.status(404).json({
                error: 'Plan no encontrado.'
            });
        }

        const { guion } = req.body;

        if (typeof guion !== 'string' || !guion.trim()) {
            return res.status(400).json({
                error: 'La descripción no puede estar vacía.'
            });
        }

        plan.guion = guion.trim();

        writeHomePlans(plans);

        res.json(plan);

    } catch (error) {
        console.error('Error updating home plan:', error);

        res.status(500).json({
            error: 'No se pudo actualizar el plan hogar.'
        });
    }
});


// ========================================
// SERVER
// ========================================

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
