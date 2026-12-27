/* ==========================================================================
   Ely — site core: language state, i18n, header, footer, copy, reveal
   Exposes window.elyI18n and window.elyI18nReady (Promise) so docs.js and
   page-specific modules can reuse the same dictionaries.
   ========================================================================== */
(function () {
    'use strict';

    var STORAGE_KEY = 'ely_language';
    var SUPPORTED = ['ru', 'en'];
    var currentLang = 'ru';
    var dictionaries = { ru: null, en: null };
    var readyResolve;
    var readyPromise = new Promise(function (resolve) { readyResolve = resolve; });
    var boundElements = new WeakSet();

    function normalizeLang(value) {
        return SUPPORTED.indexOf(value) !== -1 ? value : 'ru';
    }

    function storedLang() {
        var saved = null;
        try { saved = localStorage.getItem(STORAGE_KEY); } catch (err) { /* storage blocked */ }
        if (saved) return normalizeLang(saved);
        var htmlLang = (document.documentElement.getAttribute('lang') || 'ru').split('-')[0];
        return normalizeLang(htmlLang);
    }

    function getDict(lang) {
        return dictionaries[normalizeLang(lang)] || {};
    }

    function lookup(key, lang) {
        var primary = getDict(lang);
        if (Object.prototype.hasOwnProperty.call(primary, key)) return primary[key];
        var fallback = getDict(lang === 'ru' ? 'en' : 'ru');
        if (Object.prototype.hasOwnProperty.call(fallback, key)) return fallback[key];
        return null;
    }

    function t(key, lang) {
        var value = lookup(key, lang || currentLang);
        return value === null || value === undefined ? key : value;
    }

    /* Translate text *and* attributes. Elements may carry:
       data-i18n="key" (textContent)
       data-i18n-html="key" (innerHTML — translations are authored locally)
       data-i18n-attr="aria-label:key;title:key2" */
    function applyTo(root) {
        var scope = root || document;
        var nodes = scope.querySelectorAll('[data-i18n], [data-i18n-html], [data-i18n-attr]');
        nodes.forEach(function (el) {
            var key = el.getAttribute('data-i18n');
            if (key) {
                var text = t(key);
                if (text !== null) el.textContent = text;
            }
            var htmlKey = el.getAttribute('data-i18n-html');
            if (htmlKey) {
                var html = t(htmlKey);
                if (html !== null) el.innerHTML = html;
            }
            var attrSpec = el.getAttribute('data-i18n-attr');
            if (attrSpec) {
                attrSpec.split(';').forEach(function (pair) {
                    var sep = pair.indexOf(':');
                    if (sep === -1) return;
                    var attr = pair.slice(0, sep).trim();
                    var attrKey = pair.slice(sep + 1).trim();
                    var val = t(attrKey);
                    if (attr && attrKey && val !== null) el.setAttribute(attr, val);
                });
            }
        });

        // <title data-i18n-title="meta.*"> or a meta key on <html>
        var titleEl = document.querySelector('[data-i18n-title]');
        if (titleEl) {
            var title = t(titleEl.getAttribute('data-i18n-title'));
            if (title) document.title = title;
        }
    }

    function updateLangControls() {
        document.querySelectorAll('.lang-switch').forEach(function (btn) {
            btn.setAttribute('aria-label', t('nav.switchLang'));
            btn.setAttribute('title', t('nav.switchLang'));
            btn.querySelectorAll('.lang-option').forEach(function (opt) {
                var optLang = opt.getAttribute('data-lang') || opt.textContent.trim().toLowerCase();
                opt.classList.toggle('active', optLang === currentLang);
                opt.setAttribute('aria-pressed', optLang === currentLang ? 'true' : 'false');
            });
        });
    }

    function applyLanguage(lang) {
        currentLang = normalizeLang(lang);
        document.documentElement.setAttribute('lang', currentLang);
        document.documentElement.setAttribute('data-lang', currentLang);
        applyTo(document);
        updateLangControls();
    }

    function setLanguage(lang) {
        var next = normalizeLang(lang);
        try { localStorage.setItem(STORAGE_KEY, next); } catch (err) { /* storage blocked */ }
        loadDict(next).then(function () {
            applyLanguage(next);
            window.dispatchEvent(new CustomEvent('languageChanged', { detail: { lang: next } }));
        });
    }

    function toggleLanguage() {
        setLanguage(currentLang === 'ru' ? 'en' : 'ru');
    }

    function bindLangSwitches() {
        document.querySelectorAll('.lang-switch').forEach(function (btn) {
            if (boundElements.has(btn)) return;
            boundElements.add(btn);
            btn.addEventListener('click', function (e) {
                e.preventDefault();
                toggleLanguage();
            });
        });
    }

    function header() {
        var masthead = document.querySelector('.masthead');
        if (!masthead) return;
        var solid = false;
        function onScroll() {
            var now = window.scrollY > 8;
            if (now !== solid) {
                solid = now;
                masthead.classList.toggle('is-solid', solid);
            }
        }
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
    }

    function mobileNav() {
        var sheet = document.getElementById('mobileNav');
        if (!sheet) return;
        var openBtn = document.querySelector('[data-nav-open]');
        var closeBtn = sheet.querySelector('[data-nav-close]');
        var lastFocus = null;

        function open() {
            lastFocus = document.activeElement;
            sheet.classList.add('is-open');
            sheet.hidden = false;
            document.body.style.overflow = 'hidden';
            if (openBtn) openBtn.setAttribute('aria-expanded', 'true');
            var first = sheet.querySelector('a, button');
            if (first) first.focus();
        }
        function close() {
            sheet.classList.remove('is-open');
            sheet.hidden = true;
            document.body.style.overflow = '';
            if (openBtn) openBtn.setAttribute('aria-expanded', 'false');
            if (lastFocus && lastFocus.focus) lastFocus.focus();
        }

        if (openBtn) openBtn.addEventListener('click', open);
        if (closeBtn) closeBtn.addEventListener('click', close);
        sheet.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', close); });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && sheet.classList.contains('is-open')) close();
        });
    }

    function currentYear() {
        document.querySelectorAll('[data-year]').forEach(function (el) {
            el.textContent = String(new Date().getFullYear());
        });
    }

    function reveal() {
        var items = document.querySelectorAll('.reveal');
        if (!items.length) return;
        if (!('IntersectionObserver' in window) ||
            window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            items.forEach(function (el) { el.classList.add('is-visible'); });
            return;
        }
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    io.unobserve(entry.target);
                }
            });
        }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
        items.forEach(function (el) { io.observe(el); });
    }

    /* Copy buttons: any .copy-btn with data-copy-target selector, or nearest
       .code-surface -> pre text. */
    function copyText(text, btn) {
        function done(ok) {
            var label = btn.querySelector('[data-copy-label]');
            if (!label) return;
            var original = label.getAttribute('data-copy-original') || label.textContent;
            label.setAttribute('data-copy-original', original);
            label.textContent = ok ? t('common.copied') : original;
            btn.classList.toggle('is-copied', ok);
            window.setTimeout(function () {
                label.textContent = original;
                btn.classList.remove('is-copied');
            }, 1600);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () { done(true); }, function () { fallback(); });
        } else {
            fallback();
        }
        function fallback() {
            try {
                var ta = document.createElement('textarea');
                ta.value = text;
                ta.setAttribute('readonly', '');
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                var ok = document.execCommand('copy');
                document.body.removeChild(ta);
                done(ok);
            } catch (err) {
                done(false);
            }
        }
    }

    function bindCopyButtons(root) {
        (root || document).querySelectorAll('.copy-btn').forEach(function (btn) {
            if (boundElements.has(btn)) return;
            boundElements.add(btn);
            btn.addEventListener('click', function () {
                var sel = btn.getAttribute('data-copy-target');
                var target = sel ? document.querySelector(sel) : btn.closest('.code-surface');
                if (!target) return;
                var text = target.classList && target.classList.contains('code-surface')
                    ? (target.querySelector('pre') || target).textContent
                    : target.textContent;
                copyText(text, btn);
            });
        });
    }

    function bindAll() {
        bindLangSwitches();
        bindCopyButtons();
    }

    function loadDict(lang) {
        if (dictionaries[lang]) return Promise.resolve(dictionaries[lang]);
        return fetch('assets/i18n/' + lang + '.json', { cache: 'no-cache' })
            .then(function (res) {
                if (!res.ok) throw new Error('i18n ' + lang + ' HTTP ' + res.status);
                return res.json();
            })
            .then(function (data) { dictionaries[lang] = data; return data; })
            .catch(function (err) {
                console.warn('[ely] dictionary not loaded:', lang, err);
                dictionaries[lang] = {};
                return dictionaries[lang];
            });
    }

    function init() {
        currentLang = storedLang();
        document.documentElement.setAttribute('lang', currentLang);
        document.documentElement.setAttribute('data-lang', currentLang);

        Promise.all([loadDict('ru'), currentLang === 'ru' ? loadDict('ru') : loadDict('en')]).then(function () {
            applyLanguage(currentLang);
            header();
            mobileNav();
            currentYear();
            reveal();
            bindAll();
            readyResolve();
            document.documentElement.classList.add('i18n-ready');
        });
    }

    /**
     * Translate a page fragment that was rendered by JS after the initial
     * i18n pass (releases, history, benchmark rows...).
     */
    function refresh() {
        applyLanguage(currentLang);
    }

    window.elyI18n = {
        get: function (key, lang) { return t(key, lang || currentLang); },
        getCurrentLanguage: function () { return currentLang; },
        setLanguage: setLanguage,
        toggleLanguage: toggleLanguage,
        applyTo: applyTo,
        bindCopyButtons: bindCopyButtons,
        bindAll: bindAll,
        refresh: refresh,
        languages: SUPPORTED,
        ready: readyPromise
    };
    window.elyI18nReady = readyPromise;

    // Backwards-compatible surface used by docs.js.
    window.elyTranslations = {
        get: function (key, lang) { return t(key, lang || currentLang); },
        getCurrentLanguage: function () { return currentLang; }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
