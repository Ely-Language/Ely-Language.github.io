/* ==========================================================================
   Ely — package registration page (module.json manifest, ELP specification).
   Builds a module.json manifest client-side (no server), validates it the
   way `elp verify` does (schema, paths, semver constraints) and offers
   copy / download / GitHub issue request.
   ========================================================================== */
(function () {
    'use strict';

    var i18n = window.elyI18n || window.elyTranslations;
    var ISSUE_BASE = 'https://github.com/Ely-Language/ELP/issues/new';

    var RESERVED = ['name', 'version', 'description', 'license', 'licenseFile',
        'authors', 'repository', 'homepage', 'entry', 'include', 'headers',
        'libraries', 'requirements', 'sources', 'files', '*'];
    var NAME_RE = /^[A-Za-z_][A-Za-z0-9_-]*$/;
    var SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
    var CONSTRAINT_RE = /^(?:\*|(?:>=|<=|>|<|=|\^|~)?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\s+(?:>=|<=|>|<|=|\^|~)?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)*|\d+(?:\.\d+)?\.x)$/;

    function t(key, fallback) {
        var value = i18n && typeof i18n.get === 'function' ? i18n.get(key) : key;
        return value === key || value === null || value === undefined ? fallback : value;
    }

    function splitList(value) {
        return String(value || '')
            .split(/[,\n]+/)
            .map(function (item) { return item.trim(); })
            .filter(Boolean);
    }

    function splitRequirements(value) {
        var out = {};
        splitList(value).forEach(function (entry) {
            var at = entry.lastIndexOf('@');
            if (at <= 0) return;
            var name = entry.slice(0, at).trim();
            var constraint = entry.slice(at + 1).trim();
            if (name) out[name] = constraint || '*';
        });
        return out;
    }

    function unsafePath(value) {
        if (!value) return false;
        if (value.startsWith('/') || /^[A-Za-z]:/.test(value)) return true;
        return value.split(/[\\/]/).some(function (part) { return part === '..'; });
    }

    // Elp `entry`: strings or arrays of strings; `*` + named sub-modules.
    function parseEntry(mainValue, namedValue) {
        var entry = {};
        var main = splitList(mainValue);
        if (main.length) entry['*'] = main;
        splitList(namedValue).forEach(function (part) {
            var sep = part.indexOf(':');
            if (sep <= 0) return;
            var name = part.slice(0, sep).trim();
            var file = part.slice(sep + 1).trim();
            if (name && file) entry[name] = file;
        });
        return entry;
    }

    function buildManifest(data) {
        var manifest = { name: data.name, version: data.version };
        if (data.description) manifest.description = data.description;
        if (data.license) manifest.license = data.license;
        if (data.licenseFile) manifest.licenseFile = data.licenseFile;
        var authors = splitList(data.authors);
        if (authors.length) manifest.authors = authors;
        if (data.repository) manifest.repository = data.repository;
        if (data.homepage) manifest.homepage = data.homepage;
        var entry = parseEntry(data.entryMain, data.entryNamed);
        if (Object.keys(entry).length) manifest.entry = entry;
        var include = splitList(data.include);
        if (include.length) manifest.include = include;
        var headers = splitList(data.headers);
        if (headers.length) manifest.headers = headers;
        var libraries = splitList(data.libraries);
        if (libraries.length) manifest.libraries = libraries;
        var reqs = splitRequirements(data.requirements);
        if (Object.keys(reqs).length) manifest.requirements = reqs;
        return manifest;
    }

    function validate(data, manifest) {
        var errors = {};
        if (!NAME_RE.test(data.name)) errors.name = t('packages.err.name', 'Invalid package name.');
        if (!SEMVER_RE.test(data.version)) errors.version = t('packages.err.version', 'Invalid semver.');
        if (data.description.length < 10) errors.description = t('packages.err.description', 'Description is too short.');
        if (data.license && !/^[A-Za-z0-9.+-]+$/.test(data.license)) {
            errors.license = t('packages.err.license', 'Invalid SPDX identifier.');
        }
        if (unsafePath(data.licenseFile)) errors.licenseFile = t('packages.err.path', 'Path must stay inside the package.');
        if (data.repository && !/^https:\/\//i.test(data.repository)) {
            errors.repository = t('packages.err.repo', 'Link must start with https://');
        }
        if (data.homepage && !/^https:\/\//i.test(data.homepage)) {
            errors.homepage = t('packages.err.repo', 'Link must start with https://');
        }
        if (!manifest.entry || !Object.keys(manifest.entry).length) {
            errors.entryMain = t('packages.err.entry', 'Set at least one entry file, for example src/lib.elyc.');
        }
        (manifest.entry ? Object.keys(manifest.entry) : []).forEach(function (key) {
            if (key !== '*' && RESERVED.indexOf(key) !== -1) {
                errors.entryNamed = t('packages.err.reserved', 'Sub-module name "' + key + '" is reserved.');
            }
            var list = [].concat(manifest.entry[key]);
            list.forEach(function (file) {
                if (unsafePath(file)) errors.entryMain = t('packages.err.path', 'Path must stay inside the package.');
            });
        });
        ['include', 'headers', 'libraries'].forEach(function (field) {
            (manifest[field] || []).forEach(function (file) {
                if (unsafePath(file)) errors[field] = t('packages.err.path', 'Path must stay inside the package.');
            });
        });
        (data.requirements ? splitList(data.requirements) : []).forEach(function (entry) {
            var at = entry.lastIndexOf('@');
            if (at <= 0) {
                errors.requirements = t('packages.err.requirements', 'Use name@constraint, for example json@^1.0.0.');
                return;
            }
            var name = entry.slice(0, at).trim();
            var constraint = entry.slice(at + 1).trim() || '*';
            if (!NAME_RE.test(name) || !CONSTRAINT_RE.test(constraint)) {
                errors.requirements = t('packages.err.requirements', 'Use name@constraint, for example json@^1.0.0.');
            }
        });
        // Elp forbids a package requiring itself.
        if (manifest.requirements && manifest.requirements[data.name]) {
            errors.requirements = t('packages.err.selfDep', 'A package cannot require itself.');
        }
        return errors;
    }

    function collect(form) {
        var get = function (name) {
            var field = form.elements[name];
            return field ? field.value.trim() : '';
        };
        return {
            name: get('name'),
            version: get('version'),
            description: get('description'),
            license: get('license'),
            licenseFile: get('licenseFile'),
            authors: get('authors'),
            repository: get('repository'),
            homepage: get('homepage'),
            entryMain: get('entryMain'),
            entryNamed: get('entryNamed'),
            include: get('include'),
            headers: get('headers'),
            libraries: get('libraries'),
            requirements: get('requirements')
        };
    }

    var ERROR_FIELDS = ['name', 'version', 'description', 'license', 'licenseFile',
        'repository', 'homepage', 'entryMain', 'entryNamed', 'include', 'headers',
        'libraries', 'requirements'];

    function init() {
        var form = document.getElementById('packageForm');
        if (!form) return;

        var preview = document.getElementById('manifestPreview');
        var status = document.getElementById('formStatus');
        var copyBtn = document.getElementById('copyManifestBtn');
        var downloadBtn = document.getElementById('downloadManifestBtn');
        var issueBtn = document.getElementById('openIssueBtn');

        function current() {
            var data = collect(form);
            var manifest = buildManifest(data);
            return { data: data, manifest: manifest, errors: validate(data, manifest) };
        }

        function render() {
            var state = current();
            preview.textContent = JSON.stringify(state.manifest, null, 4);

            ERROR_FIELDS.forEach(function (key) {
                var slot = form.querySelector('[data-error-for="' + key + '"]');
                if (slot) slot.textContent = state.errors[key] || '';
                var field = form.elements[key];
                if (field) {
                    if (state.errors[key]) field.setAttribute('aria-invalid', 'true');
                    else field.removeAttribute('aria-invalid');
                }
            });
            return state;
        }

        form.addEventListener('input', render);
        form.addEventListener('change', render);

        form.addEventListener('submit', function (e) {
            e.preventDefault();
            var state = render();
            var hasErrors = Object.keys(state.errors).length > 0;
            if (status) {
                status.textContent = hasErrors
                    ? t('packages.invalid', 'Fix the marked fields.')
                    : t('packages.valid', 'Manifest is ready.');
                status.style.color = hasErrors ? 'var(--danger)' : 'var(--ok)';
            }
        });

        form.addEventListener('reset', function () {
            window.setTimeout(function () {
                render();
                if (status) { status.textContent = ''; status.style.color = ''; }
            }, 0);
        });

        if (copyBtn) {
            copyBtn.addEventListener('click', function () {
                var text = preview.textContent;
                var label = copyBtn.querySelector('[data-copy-label]');
                var original = t('packages.copy', 'Copy module.json');
                function setLabel(ok) {
                    if (!label) return;
                    label.textContent = ok ? t('common.copied', 'Copied') : original;
                    copyBtn.classList.toggle('is-copied', ok);
                    window.setTimeout(function () {
                        label.textContent = original;
                        copyBtn.classList.remove('is-copied');
                    }, 1600);
                }
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(text).then(function () { setLabel(true); }, function () { setLabel(false); });
                } else {
                    setLabel(false);
                }
            });
        }

        if (downloadBtn) {
            downloadBtn.addEventListener('click', function () {
                var state = render();
                var blob = new Blob([JSON.stringify(state.manifest, null, 4) + '\n'], { type: 'application/json' });
                var url = URL.createObjectURL(blob);
                var a = document.createElement('a');
                a.href = url;
                a.download = 'module.json';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            });
        }

        if (issueBtn) {
            issueBtn.addEventListener('click', function () {
                var state = render();
                var data = state.data;
                var title = '[Package] ' + (data.name || 'new-package') + ' ' + (data.version || '');
                var body = [
                    '## Package registration request',
                    '',
                    '- **Name:** ' + data.name,
                    '- **Version:** ' + data.version,
                    data.repository ? '- **Repository:** ' + data.repository : '- **Repository:** —',
                    '- **License:** ' + (data.license || '—'),
                    '',
                    '### Description',
                    '',
                    data.description,
                    '',
                    '### module.json',
                    '',
                    '```json',
                    JSON.stringify(state.manifest, null, 4),
                    '```'
                ].join('\n');
                var url = ISSUE_BASE + '?title=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(body);
                window.open(url, '_blank', 'noopener');
            });
        }

        render();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
