// docs-highlight.js — Shiki setup for the Ely documentation.
// Mechanics are preserved from the original docs-highlight.js; this version
// loads the full ely.tmLanguage.json grammar (instead of the inline subset)
// and tolerates unknown fence languages by falling back to plain text.
import { getHighlighter } from 'shiki';

let highlighterPromise = null;

async function loadElyGrammar() {
    try {
        const res = await fetch('ely.tmLanguage.json', { cache: 'no-cache' });
        if (!res.ok) return null;
        return await res.json();
    } catch (err) {
        console.warn('[docs] could not load ely.tmLanguage.json', err);
        return null;
    }
}

export async function initShiki() {
    if (!highlighterPromise) {
        highlighterPromise = (async () => {
            const elyGrammar = await loadElyGrammar();
            const langs = [
                'c', 'go', 'cpp', 'json', 'javascript', 'bash', 'markdown', 'python', 'console'
            ];
            if (elyGrammar) {
                langs.push({
                    id: 'ely',
                    scopeName: elyGrammar.scopeName || 'source.ely',
                    grammar: elyGrammar,
                    name: 'Ely',
                    aliases: ['elylang']
                });
            }
            return getHighlighter({ themes: ['dark-plus'], langs });
        })();
    }
    return highlighterPromise;
}

const LANG_MAP = {
    ely: 'ely', elylang: 'ely',
    go: 'ely',          // docs fences use ```cs for Ely samples
    c: 'c',
    cc: 'cpp', cpp: 'cpp', cxx: 'cpp', hpp: 'cpp', 'c++': 'cpp',
    json: 'json',
    js: 'javascript', javascript: 'javascript',
    bash: 'bash', shell: 'bash', sh: 'bash',
    py: 'python', python: 'python',
    console: 'console'
};

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function (m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}

export async function highlightCodeBlocks(container) {
    let highlighter;
    try {
        highlighter = await initShiki();
    } catch (error) {
        console.warn('[docs] highlighter unavailable, leaving code blocks plain:', error);
        return;
    }
    const blocks = container.querySelectorAll('pre code');

    for (const block of blocks) {
        const className = block.className || '';
        const match = className.match(/language-([\w+-]+)/);
        const raw = match ? match[1].toLowerCase() : 'text';
        const lang = LANG_MAP[raw] || 'plaintext';

        const code = block.textContent.replace(/\n$/, '');
        let highlightedHtml;
        try {
            highlightedHtml = highlighter.codeToHtml(code, { lang, theme: 'dark-plus' });
        } catch (err) {
            console.warn(`Failed to highlight ${lang}, using plain text`, err);
            highlightedHtml = `<pre class="shiki" style="background-color:#101014"><code>${escapeHtml(code)}</code></pre>`;
        }

        const oldPre = block.parentNode;
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = highlightedHtml;
        const newPre = tempDiv.firstElementChild;
        if (newPre) {
            newPre.setAttribute('data-lang', raw);
            oldPre.parentNode.replaceChild(newPre, oldPre);
        }
    }
}
