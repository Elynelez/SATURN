
document.addEventListener('DOMContentLoaded', () => {

    const themeToggle = document.getElementById('themeToggle');
    const themeIcon = document.getElementById('themeIcon');

    if (!themeToggle || !themeIcon) return;

    // Retrieve saved theme
    const savedTheme = localStorage.getItem('saturn-theme');

    // Default theme
    let currentTheme = savedTheme || 'dark';

    // Apply theme
    function applyTheme(theme) {

        document.documentElement.setAttribute('data-theme', theme);

        if (theme === 'light') {

            themeIcon.className = 'bi bi-moon-fill';

            themeToggle.setAttribute(
                'aria-label',
                'Activar modo oscuro'
            );

            themeToggle.title = 'Activar modo oscuro';

        } else {

            themeIcon.className = 'bi bi-sun-fill';

            themeToggle.setAttribute(
                'aria-label',
                'Activar modo claro'
            );

            themeToggle.title = 'Activar modo claro';
        }

        // Save preference
        localStorage.setItem('saturn-theme', theme);

        currentTheme = theme;
    }

    // Initialize saved theme
    applyTheme(currentTheme);

    // Toggle theme
    themeToggle.addEventListener('click', () => {

        const newTheme =
            currentTheme === 'dark' ? 'light' : 'dark';

        applyTheme(newTheme);

    });

});
