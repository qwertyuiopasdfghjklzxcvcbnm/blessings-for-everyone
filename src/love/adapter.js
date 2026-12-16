import { safeJSON } from '../shared/download.js';

// Deliberately self-contained: the same function is embedded in every exported
// HTML file, without a dependency on our editor, server, or a CDN.
export function installCustomization(config) {
    // A native link/form may open a second page inside the preview iframe.
    // Inherit only its in-memory editor snapshot, never browser storage.
    try {
        const inherited = window.parent !== window && window.parent.__loveTemplatePreviews?.get(window.frameElement);
        if (inherited) config = inherited;
    } catch { /* An unrelated cross-origin embedding has no editor state. */ }
    const rules = (config.replacements || []).filter(r => typeof r.from === 'string' && r.from && typeof r.to === 'string' && r.from !== r.to);
    const lookup = new Map(rules.map(r => [r.from, r.to]));
    const keys = [...lookup.keys()].sort((a,b) => b.length-a.length);
    const pattern = keys.length ? new RegExp(keys.map(key => key.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g') : null;
    const replace = value => pattern ? String(value).replace(pattern, match => lookup.get(match)) : value;
    const written = new WeakMap();
    const visit = node => {
        if (node.nodeType === 3) {
            if (node.parentElement?.closest('script,style,noscript,title') || written.get(node) === node.data) return;
            // The dedicated 007 fields are literal even when broad replacements are active.
            if (config.letter && node.parentElement?.closest('#lTo,#lGreet,#lBody,#lSign')) return;
            const value = replace(node.data);
            if (value !== node.data) { written.set(node,value); node.data=value; }
        } else if (node.nodeType === 1) {
            if (node.matches('script,style,noscript')) return;
            for (const child of node.childNodes) visit(child);
        }
    };
    const setTitle = () => { if (config.title && document.title !== config.title) document.title = config.title; };
    // The tree heading is separate from the browser tab title. Keep a custom
    // heading literal, even if it contains another replacement's source text.
    if (config.template === 'tree') {
        const syncHeading = next => {
            config.title = next.title;
            config.heading = next.heading;
            setTitle();
            const heading = document.querySelector('#ui-panel h1');
            if (!heading) return;
            heading.style.textTransform = 'none';
            heading.style.overflowWrap = 'anywhere';
            heading.textContent = config.heading;
            if (heading.firstChild) written.set(heading.firstChild, config.heading);
        };
        window.syncTreeHeading = syncHeading;
        document.addEventListener('DOMContentLoaded',()=>syncHeading(config),{once:true});
    }
    const observe = () => {
        const observer = new MutationObserver(records => {
            for (const record of records) {
                if (record.type === 'characterData') visit(record.target);
                else for (const node of record.addedNodes) visit(node);
            }
            setTitle();
        });
        observer.observe(document.documentElement,{childList:true,subtree:true,characterData:true});
        visit(document.documentElement); setTitle();
    };
    if (pattern || config.title) observe();
    if (pattern && window.CanvasRenderingContext2D) {
        for (const name of ['fillText','strokeText']) {
            const original = CanvasRenderingContext2D.prototype[name];
            CanvasRenderingContext2D.prototype[name] = function(text,...args) {return original.call(this,replace(text),...args);};
        }
    }
    // Older templates call play() without handling modern autoplay rejection.
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function(...args) { const result=play.apply(this,args); return this.hasAttribute('data-handles-play') ? result : result?.catch(()=>{}); };
    window.__loveTemplateConfig = config;
    document.addEventListener('DOMContentLoaded',()=>{setTitle();document.documentElement.dataset.loveReady='true';},{once:true});
}

export function customizeHTML(html,config,baseURL='') {
    const script = `<script id="love-template-adapter">(${installCustomization.toString()})(${safeJSON(config)});<\/script>`;
    html = html.replace(/<script id="love-template-adapter">[\s\S]*?<\/script>/, '');
    // The base is only for a local live preview. ZIP exports keep relative URLs.
    const base = baseURL ? `<base href="${String(baseURL).replaceAll('&','&amp;').replaceAll('"','&quot;')}">` : '';
    // Keep an encoding declaration within the first 1024 bytes even when this
    // script is large; offline HTML has no HTTP charset header to rely on.
    return html.replace(/<head\b[^>]*>/i, match=>match+'<meta charset="utf-8">'+base+script);
}
