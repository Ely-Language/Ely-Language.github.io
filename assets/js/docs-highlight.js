// docs-highlight.js — syntax highlighting for the documentation.
// Self-contained: no Shiki, no CDN, no network. A small built-in tokenizer
// colors Ely / C-like samples and keeps the generated HTML in the site palette.
const LANG_MAP = {
    ely: 'ely', elylang: 'ely',
    go: 'ely',          // docs fences use ```go for Ely samples
    cs: 'ely',          // docs fences also use ```cs for Ely samples
    c: 'cly', cc: 'cly', cpp: 'cly', cxx: 'cly', hpp: 'cly', 'c++': 'cly',
    json: 'json', js: 'javascript', javascript: 'javascript',
    bash: 'bash', shell: 'bash', sh: 'bash',
    py: 'python', python: 'python',
    console: 'console'
};

const KEYWORDS = {
    ely: /\b(public|private|protected|static|override|async|abstract|sealed|wait|unwait|temp|const|func|class|struct|interface|impl|extends|enum|if|else|elif|for|while|return|break|continue|switch|case|default|foreach|await|new|using|asafe|except|raise|throw|int|uint|more|umore|flt|double|str|bool|arr|dict|any|true|false|NULL|this|super|fieldop|spawn)\b/g,
    cly: /\b(auto|bool|break|case|catch|char|class|const|continue|default|delete|do|double|else|enum|explicit|extern|false|float|for|friend|goto|if|inline|int|long|namespace|new|nullptr|operator|private|protected|public|register|return|short|signed|sizeof|static|struct|switch|template|this|throw|true|try|typedef|typename|union|unsigned|using|virtual|void|volatile|while)\b/g,
    json: /\b(true|false|null)\b/g,
    javascript: /\b(async|await|break|case|catch|class|const|continue|default|delete|do|else|export|extends|false|for|from|function|if|import|in|let|new|null|of|return|super|switch|this|throw|true|try|typeof|var|void|while|yield)\b/g,
    bash: /\b(cd|echo|else|elif|exit|export|fi|for|function|if|in|then|while)\b/g,
    python: /\b(and|as|assert|async|await|break|class|continue|def|del|elif|else|except|False|finally|for|from|global|if|import|in|is|lambda|None|not|or|pass|raise|return|True|try|while|with|yield)\b/g,
    console: /^$/g, // output: no keywords
    text: /^$/g
};

function escapeHtml(str) {
    return String(str).replace(/[&<>]/g, (m) => (m === '&' ? '&amp;' : m === '<' ? '&lt;' : '>'));
}

function tokenize(code, lang) {
    const syntaxLangs = ['ely', 'cly', 'json', 'javascript', 'bash', 'python'];
    if (syntaxLangs.indexOf(lang) === -1) return escapeHtml(code);

    const kw = KEYWORDS[lang];
    // comments, block comments, strings, numbers — in this order.
    const pattern = /(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)/g;
    let out = '';
    let last = 0;
    let m;
    while ((m = pattern.exec(code)) !== null) {
        out += colorKeywords(escapeHtml(code.slice(last, m.index)), kw);
        const raw = m[0];
        if (m[1]) out += '<span class="tok-com">' + escapeHtml(raw) + '</span>';
        else if (m[2]) out += '<span class="tok-str">' + escapeHtml(raw) + '</span>';
        else out += '<span class="tok-num">' + escapeHtml(raw) + '</span>';
        last = m.index + raw.length;
    }
    out += colorKeywords(escapeHtml(code.slice(last)), kw);
    return out;
}

function colorKeywords(text, kw) {
    kw.lastIndex = 0;
    return text.replace(kw, (word) => '<span class="tok-kw">' + word + '</span>');
}

function highlight(code, lang) {
    const body = tokenize(code, lang);
    return '<pre class="shiki" data-lang="' + lang + '" tabindex="0" style="background-color:#101014"><code class="language-' + lang + '">' + body + '</code></pre>';
}

export async function initShiki() {
    return 'builtin';
}

export async function highlightCodeBlocks(container) {
    const blocks = container.querySelectorAll('pre code');
    for (const block of blocks) {
        const className = block.className || '';
        const match = className.match(/language-([\w+-]+)/);
        const raw = match ? match[1].toLowerCase() : 'text';
        const lang = LANG_MAP[raw] || 'text';
        const code = block.textContent.replace(/\n$/, '');
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = highlight(code, lang);
        const newPre = tempDiv.firstElementChild;
        if (newPre) {
            newPre.setAttribute('data-lang', raw);
            block.parentNode.parentNode.replaceChild(newPre, block.parentNode);
        }
    }
    return true;
}
