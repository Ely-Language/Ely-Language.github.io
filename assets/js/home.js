/* ==========================================================================
   Ely — home page: static / dynamic / classes stage + benchmarks from data
   Data lives in data/benchmarks.json; wording lives in assets/i18n/*.json.
   ========================================================================== */
(function () {
    'use strict';

    var i18n = window.elyI18n || window.elyTranslations;

    function get(key) {
        if (!i18n) return key;
        if (typeof i18n.get === 'function') return i18n.get(key);
        return key;
    }

    /* --- Voices stage ---------------------------------------------------- */
    function initStage() {
        var tabs = document.querySelectorAll('[data-voice-tab]');
        if (!tabs.length) return;
        var panels = document.querySelectorAll('[data-voice-panel]');
        var codePanels = document.querySelectorAll('[data-code-panel]');

        function select(id) {
            tabs.forEach(function (tab) {
                var on = tab.getAttribute('data-voice-tab') === id;
                tab.setAttribute('aria-selected', on ? 'true' : 'false');
                tab.tabIndex = on ? 0 : -1;
            });
            panels.forEach(function (panel) {
                var on = panel.getAttribute('data-voice-panel') === id;
                panel.classList.toggle('is-active', on);
                panel.hidden = !on;
            });
            codePanels.forEach(function (panel) {
                var on = panel.getAttribute('data-code-panel') === id;
                panel.hidden = !on;
            });
        }

        tabs.forEach(function (tab, index) {
            tab.addEventListener('click', function () {
                select(tab.getAttribute('data-voice-tab'));
            });
            tab.addEventListener('keydown', function (e) {
                if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
                e.preventDefault();
                var dir = e.key === 'ArrowRight' ? 1 : -1;
                var next = tabs[(index + dir + tabs.length) % tabs.length];
                next.focus();
                select(next.getAttribute('data-voice-tab'));
            });
        });
    }

    /* --- Benchmarks ------------------------------------------------------ */
    function formatMs(ms) {
        if (ms >= 1000) {
            var s = ms / 1000;
            var txt = s >= 10 ? s.toFixed(0) : s.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
            return txt + ' s';
        }
        return ms + ' ms';
    }

    function taskLabel(id, field, fallback) {
        var key = 'home.bench.task.' + id + '.' + field;
        var value = get(key);
        return value === key || value === null || value === undefined ? fallback : value;
    }

    function renderBench(data) {
        var tbody = document.getElementById('benchRows');
        if (!tbody) return;
        var results = (data && data.results) || [];
        if (!results.length) throw new Error('benchmarks: empty results');

        tbody.innerHTML = '';
        results.forEach(function (item) {
            var tr = document.createElement('tr');

            var tdTask = document.createElement('td');
            var strong = document.createElement('span');
            strong.className = 'bench-name';
            strong.textContent = taskLabel(item.id, 'name', item.id);
            tdTask.appendChild(strong);
            var input = document.createElement('span');
            input.className = 'bench-input';
            input.textContent = ' · ' + item.input;
            tdTask.appendChild(input);

            var tdResult = document.createElement('td');
            tdResult.className = 'mono';
            tdResult.textContent = taskLabel(item.id, 'output', '—');

            var tdTime = document.createElement('td');
            var time = document.createElement('span');
            time.className = 'bench-time';
            time.textContent = formatMs(item.timeMs);
            tdTime.appendChild(time);
            if (item.estimated) {
                var est = document.createElement('span');
                est.className = 'bench-input';
                est.style.display = 'block';
                est.textContent = get('home.bench.estimated');
                tdTime.appendChild(est);
            }

            var tdWhat = document.createElement('td');
            tdWhat.className = 'bench-what';
            tdWhat.textContent = taskLabel(item.id, 'what', '');

            tr.appendChild(tdTask);
            tr.appendChild(tdResult);
            tr.appendChild(tdTime);
            tr.appendChild(tdWhat);
            tbody.appendChild(tr);
        });

        var machine = document.getElementById('benchMachine');
        if (machine) machine.textContent = get('home.bench.machine') || data.machine || '';

        var notes = document.getElementById('benchNotes');
        if (notes) {
            var list = get('home.bench.notes');
            if (Array.isArray(list)) {
                notes.innerHTML = '';
                list.forEach(function (line) {
                    var p = document.createElement('p');
                    p.className = 'note';
                    p.textContent = line;
                    notes.appendChild(p);
                });
            }
        }
    }

    function loadBench() {
        var tbody = document.getElementById('benchRows');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="4" class="note">' + get('home.bench.loading') + '</td></tr>';

        fetch('data/benchmarks.json', { cache: 'no-cache' })
            .then(function (res) {
                if (!res.ok) throw new Error('benchmarks HTTP ' + res.status);
                return res.json();
            })
            .then(function (data) {
                renderBench(data);
            })
            .catch(function (err) {
                console.warn('[ely] benchmarks unavailable:', err);
                var row = document.getElementById('benchRows');
                if (row) {
                    row.innerHTML = '<tr><td colspan="4" class="note">' + get('home.bench.unavailable') + '</td></tr>';
                }
            });
    }

    function init() {
        initStage();
        loadBench();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    window.addEventListener('languageChanged', function () {
        fetch('data/benchmarks.json', { cache: 'no-cache' })
            .then(function (res) { return res.json(); })
            .then(renderBench)
            .catch(function () { /* keep previous render */ });
    });
})();
