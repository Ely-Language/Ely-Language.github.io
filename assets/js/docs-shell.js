// docs-shell.js — shell glue for docs.html.
// docs.js keeps its loading mechanics; this module only wires the mobile
// drawer backdrop and language-aware shell labels.
(function () {
    'use strict';

    function t(key, fallback) {
        var i18n = window.elyI18n || window.elyTranslations;
        if (!i18n || typeof i18n.get !== 'function') return fallback;
        var value = i18n.get(key);
        return value === key || value === null || value === undefined ? fallback : value;
    }

    function applyLabels() {
        var burger = document.getElementById('burgerBtn');
        if (burger) {
            burger.setAttribute('aria-label', t('docs.burger', 'Contents'));
            burger.setAttribute('title', t('docs.burger', 'Contents'));
        }
        var closeBtn = document.getElementById('closeSidebarBtn');
        if (closeBtn) {
            closeBtn.setAttribute('aria-label', t('docs.close', 'Close'));
            closeBtn.setAttribute('title', t('docs.close', 'Close'));
        }
    }

    function setupDrawer() {
        var sidebar = document.getElementById('docsSidebar');
        if (!sidebar) return;
        var backdrop = document.querySelector('.docs-backdrop');
        var burger = document.getElementById('burgerBtn');
        var closeBtn = document.getElementById('closeSidebarBtn');

        function open() {
            sidebar.classList.add('open');
            if (backdrop) backdrop.classList.add('is-open');
            if (burger) burger.setAttribute('aria-expanded', 'true');
        }
        function close() {
            sidebar.classList.remove('open');
            if (backdrop) backdrop.classList.remove('is-open');
            if (burger) burger.setAttribute('aria-expanded', 'false');
        }

        if (burger) burger.addEventListener('click', open);
        if (closeBtn) closeBtn.addEventListener('click', close);
        if (backdrop) backdrop.addEventListener('click', close);
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') close();
        });
        sidebar.addEventListener('click', function (e) {
            if (e.target.closest('.category-pages a')) close();
        });
    }

    function init() {
        applyLabels();
        setupDrawer();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    window.addEventListener('languageChanged', function () {
        applyLabels();
        if (window.elyDocsPolish) window.elyDocsPolish.refresh();
    });
})();
