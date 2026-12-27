/* ==========================================================================
   Ely — versions + history pages, rendered from data/releases.json
   ========================================================================== */
(function () {
    'use strict';

    var i18n = window.elyI18n || window.elyTranslations;

    function get(key, fallback) {
        var value = i18n && typeof i18n.get === 'function' ? i18n.get(key) : key;
        return value === key || value === null || value === undefined ? fallback : value;
    }

    function el(tag, className, text) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined && text !== null) node.textContent = text;
        return node;
    }

    function externalLink(url, label, className) {
        var a = el('a', className, label);
        a.href = url;
        if (/^https?:/i.test(url)) {
            a.target = '_blank';
            a.rel = 'noopener';
        }
        return a;
    }

    function statusClass(status) {
        if (status === 'alpha') return 'alpha';
        if (status === 'stable') return 'stable';
        if (status === 'milestone') return 'milestone-tag';
        return 'previous';
    }

    function channelLabel(status) {
        return get('versions.channel.' + status, get('history.status.' + status, status));
    }

    function loadReleases() {
        return fetch('data/releases.json', { cache: 'no-cache' }).then(function (res) {
            if (!res.ok) throw new Error('releases HTTP ' + res.status);
            return res.json();
        });
    }

    /* ---------- Versions page ------------------------------------------- */
    function renderVersions(data) {
        var host = document.getElementById('standardsHost');
        if (!host) return;
        var standards = data.standards || [];
        if (!standards.length) throw new Error('releases: no standards');

        host.innerHTML = '';
        standards.forEach(function (std) {
            var section = el('section', 'standard');
            section.id = 'v-' + std.id;

            var head = el('div', 'standard-head');
            head.appendChild(el('h2', null, get('versions.standardTitle') + ' ' + std.id));
            var meta = el('div', 'standard-meta');
            var period = get('versions.period.' + std.id);
            if (period) meta.appendChild(el('span', null, get('versions.periodLabel') + ': ' + period));
            meta.appendChild(el('span', 'channel ' + statusClass(std.status), channelLabel(std.status)));
            head.appendChild(meta);
            section.appendChild(head);

            var grid = el('div', 'standard-grid');
            var left = el('div', 'standard-info');
            var title = get('versions.std.' + std.id + '.title');
            if (title) left.appendChild(el('h3', null, title));
            left.appendChild(el('p', null, get('versions.std.' + std.id + '.summary', '')));

            var highlights = get('versions.std.' + std.id + '.highlights', []);
            if (Array.isArray(highlights) && highlights.length) {
                var changesTitle = el('h3', 'plain', get('versions.changes'));
                changesTitle.style.marginTop = '1.4rem';
                left.appendChild(changesTitle);
                var list = el('ul', 'changelog');
                highlights.forEach(function (line) { list.appendChild(el('li', null, line)); });
                left.appendChild(list);
            }
            grid.appendChild(left);

            var right = el('div', 'standard-builds');
            right.appendChild(el('h3', 'plain', get('versions.buildsTitle')));
            if (std.builds && std.builds.length) {
                var builds = el('ul', 'builds');
                std.builds.forEach(function (build) {
                    var li = el('li');
                    var info = el('span');
                    info.appendChild(el('span', 'b-name', build.label));
                    info.appendChild(el('span', 'b-date', build.date));
                    li.appendChild(info);
                    li.appendChild(externalLink(build.url, get('versions.download'), 'build-link'));
                    builds.appendChild(li);
                });
                right.appendChild(builds);
            } else {
                var note = el('p', 'note', get('versions.noPublicBuilds', ''));
                right.appendChild(note);
            }
            grid.appendChild(right);
            section.appendChild(grid);
            host.appendChild(section);
        });

        var dlHost = document.getElementById('downloadsHost');
        if (dlHost) {
            dlHost.innerHTML = '';
            (data.downloads || []).forEach(function (item) {
                var a = externalLink(item.url, '', 'download-card');
                var text = el('div');
                text.appendChild(el('strong', null, get('versions.downloads.' + item.id + '.title', item.id)));
                text.appendChild(el('span', null, get('versions.downloads.' + item.id + '.note', '')));
                a.appendChild(text);
                a.appendChild(el('span', 'arrow', '→'));
                dlHost.appendChild(a);
            });
        }
    }

    /* ---------- History page -------------------------------------------- */
    function renderHistory(data) {
        var track = document.getElementById('historyTrack');
        if (!track) return;
        var entries = data.history || [];
        if (!entries.length) throw new Error('releases: no history');

        track.innerHTML = '';
        entries.forEach(function (entry, index) {
            var li = el('li', 'milestone' + (index === 0 ? ' is-current' : ''));
            li.id = 'm-' + entry.id;

            var meta = el('div', 'milestone-meta');
            if (entry.standard) meta.appendChild(el('span', 'std', '//' + entry.standard));
            meta.appendChild(el('span', null, get('history.m.' + entry.id + '.era', '')));
            meta.appendChild(el('span', null, get('history.m.' + entry.id + '.date', '')));
            meta.appendChild(el('span', 'status-' + entry.status, channelLabel(entry.status)));
            li.appendChild(meta);

            li.appendChild(el('h2', null, get('history.m.' + entry.id + '.title', entry.standard || entry.id)));
            li.appendChild(el('p', null, get('history.m.' + entry.id + '.text', '')));

            var items = get('history.m.' + entry.id + '.items', []);
            if (Array.isArray(items) && items.length) {
                var ul = el('ul', 'changelog milestone-list');
                items.forEach(function (line) { ul.appendChild(el('li', null, line)); });
                li.appendChild(ul);
            }

            if (entry.links && entry.links.length) {
                var links = el('div', 'milestone-links');
                entry.links.forEach(function (link) {
                    var key = 'history.link.' + link.labelKey.replace(/^links\./, '');
                    links.appendChild(externalLink(link.url, get(key, get('versions.links.' + link.labelKey.replace(/^links\./, ''), link.labelKey))));
                });
                li.appendChild(links);
            }
            track.appendChild(li);
        });
        var note = document.getElementById('historyNote');
        if (note) note.textContent = get('history.note', '');
    }

    function fallback(hostId, key) {
        var host = document.getElementById(hostId);
        if (!host) return;
        host.innerHTML = '';
        var p = el('p', 'note', get(key));
        p.style.padding = '2rem 0';
        host.appendChild(p);
    }

    function init() {
        var versionsHost = document.getElementById('standardsHost');
        var historyHost = document.getElementById('historyTrack');
        if (!versionsHost && !historyHost) return;

        var ready = window.elyI18nReady || Promise.resolve();
        ready.then(loadReleases).then(function (data) {
            if (versionsHost) {
                try { renderVersions(data); } catch (err) { console.error(err); fallback('standardsHost', 'versions.unavailable'); }
            }
            if (historyHost) {
                try { renderHistory(data); } catch (err) { console.error(err); fallback('historyTrack', 'history.unavailable'); }
            }
        }).catch(function (err) {
            console.error('[ely] releases unavailable:', err);
            if (versionsHost) fallback('standardsHost', 'versions.unavailable');
            if (historyHost) fallback('historyTrack', 'history.unavailable');
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    window.addEventListener('languageChanged', function () {
        loadReleases().then(function (data) {
            if (document.getElementById('standardsHost')) {
                try { renderVersions(data); } catch (err) { console.error(err); }
            }
            if (document.getElementById('historyTrack')) {
                try { renderHistory(data); } catch (err) { console.error(err); }
            }
        }).catch(function () { /* keep previous */ });
    });
})();
