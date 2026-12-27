// docs-polish.js — progressive enhancement for rendered documentation.
// docs.js keeps its loading mechanics; this module only decorates the result:
// a copy button on code blocks and an on-page table of contents.
(function () {
    'use strict';

    function t(key, fallback) {
        var i18n = window.elyI18n || window.elyTranslations;
        if (!i18n || typeof i18n.get !== 'function') return fallback;
        var value = i18n.get(key);
        return value === key || value === null || value === undefined ? fallback : value;
    }

    function slugify(text) {
        return String(text)
            .toLowerCase()
            .trim()
            .replace(/[^\wа-яё]+/gi, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 48);
    }

    function copyText(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(text);
        }
        return new Promise(function (resolve, reject) {
            try {
                var ta = document.createElement('textarea');
                ta.value = text;
                ta.setAttribute('readonly', '');
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy') ? resolve() : reject(new Error('copy failed'));
                document.body.removeChild(ta);
            } catch (err) { reject(err); }
        });
    }

    function decorateCode(root) {
        root.querySelectorAll('pre').forEach(function (pre) {
            if (pre.dataset.polished === '1') return;
            pre.dataset.polished = '1';
            pre.classList.add('ely-code');
            pre.setAttribute('tabindex', '0');

            var codeEl = pre.querySelector('code');
            var langMatch = codeEl ? (codeEl.className.match(/language-([\w+-]+)/) || []) : [];
            var lang = (langMatch[1] || '').toLowerCase();

            var wrap = document.createElement('div');
            wrap.className = 'code-block-wrap';
            pre.parentNode.insertBefore(wrap, pre);
            wrap.appendChild(pre);

            if (lang && lang !== 'text') {
                var tag = document.createElement('span');
                tag.className = 'code-block-lang';
                tag.textContent = lang === 'go' ? 'ely' : lang;
                wrap.appendChild(tag);
            }

            var copy = document.createElement('button');
            copy.type = 'button';
            copy.className = 'code-copy';
            copy.textContent = t('docs.copy', 'Copy');
            copy.addEventListener('click', function () {
                copyText(pre.innerText).then(function () {
                    copy.textContent = t('docs.copied', 'Copied');
                    copy.classList.add('is-copied');
                    window.setTimeout(function () {
                        copy.textContent = t('docs.copy', 'Copy');
                        copy.classList.remove('is-copied');
                    }, 1500);
                }, function () {
                    copy.textContent = 'Failed';
                });
            });
            wrap.appendChild(copy);
        });
    }

    function buildToc(root, tocRoot) {
        if (!tocRoot) return;
        var headings = Array.from(root.querySelectorAll('h2, h3'));
        tocRoot.innerHTML = '';

        var title = document.createElement('h3');
        title.textContent = t('docs.tocTitle', 'On this page');
        tocRoot.appendChild(title);

        if (!headings.length) {
            var empty = document.createElement('p');
            empty.className = 'docs-toc-empty';
            empty.textContent = t('docs.tocEmpty', 'No sections');
            tocRoot.appendChild(empty);
            return;
        }

        var list = document.createElement('ul');
        headings.forEach(function (heading, index) {
            if (!heading.id) heading.id = 'sec-' + index + '-' + slugify(heading.textContent);
            var li = document.createElement('li');
            li.className = heading.tagName.toLowerCase() === 'h3' ? 'level-3' : 'level-2';
            var a = document.createElement('a');
            a.href = '#' + heading.id;
            a.textContent = heading.textContent;
            a.addEventListener('click', function (e) {
                e.preventDefault();
                heading.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
            li.appendChild(a);
            list.appendChild(li);
        });
        tocRoot.appendChild(list);

        if ('IntersectionObserver' in window) {
            var links = {};
            list.querySelectorAll('a').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
            var spy = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    if (!entry.isIntersecting) return;
                    Object.keys(links).forEach(function (id) { links[id].classList.remove('is-active'); });
                    var current = links[entry.target.id];
                    if (current) current.classList.add('is-active');
                });
            }, { rootMargin: '-15% 0px -70% 0px', threshold: 0 });
            headings.forEach(function (h) { spy.observe(h); });
        }
    }

    function currentLang() {
        var i18n = window.elyI18n || window.elyTranslations;
        return i18n && i18n.getCurrentLanguage ? i18n.getCurrentLanguage() : 'ru';
    }

    function applyLangNote() {
        var note = document.getElementById('docsEnNotice');
        if (!note) return;
        var show = currentLang() === 'en';
        note.hidden = !show;
    }

    function init() {
        var content = document.getElementById('markdownContent');
        var toc = document.getElementById('docsToc');
        if (!content) return;

        var timer = null;
        function refresh() {
            decorateCode(content);
            buildToc(content, toc);
            applyLangNote();
        }
        function schedule() {
            window.clearTimeout(timer);
            timer = window.setTimeout(refresh, 80);
        }

        new MutationObserver(schedule).observe(content, { childList: true });
        window.addEventListener('languageChanged', schedule);
        window.addEventListener('ely:docs-rendered', schedule);
        schedule();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    window.elyDocsPolish = { refresh: function () {
        var content = document.getElementById('markdownContent');
        if (content) { decorateCode(content); buildToc(content, document.getElementById('docsToc')); }
    } };
})();
