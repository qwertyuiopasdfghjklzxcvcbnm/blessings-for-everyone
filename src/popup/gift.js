import css from './original.css';
import runtime from './runtime.js?text';
import { configTag } from '../shared/download.js';
import license from '../../LICENSE?text';

export const defaults = {
    title: '给你的小惊喜', recipient: '你', authors: ['我'],
    messages: ['愿你平安喜乐', '今天也要好好吃饭', '愿你被这个世界温柔以待', '遇见你，是一件很开心的事', '愿你心中有光，眼里有笑', '愿每一天，都有值得期待的小事', '想把所有美好，都送给你', '愿你做自己，也有人爱你本来的样子'],
    interval: 600, maxPopups: 32
};

export function normalizeConfig(data = {}) {
    const lines = (values, max, length) => (Array.isArray(values) ? values : []).map(value => String(value).trim().slice(0, length)).filter(Boolean).slice(0, max);
    const authors = lines(data.authors, 20, 40);
    const messages = lines(data.messages, 200, 200);
    if (!String(data.title || '').trim()) throw new Error('请填写网页标题');
    if (!String(data.recipient || '').trim()) throw new Error('请填写收件人');
    if (!authors.length) throw new Error('请至少填写一位署名');
    if (!messages.length) throw new Error('请至少填写一句祝福语');
    return {
        version: 1, title: String(data.title).trim().slice(0, 100), recipient: String(data.recipient).trim().slice(0, 60), authors, messages,
        interval: Math.max(200, Math.min(3000, Number(data.interval) || 600)),
        maxPopups: Math.max(8, Math.min(60, Number(data.maxPopups) || 32))
    };
}

export function renderGift(input) {
    const config = normalizeConfig(input);
    const title = config.title.replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
    return `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="referrer" content="no-referrer"><title>${title}</title><style>${css}
html, body { height: 100%; min-height: 100%; } .code-background { z-index: 0; overflow: hidden; opacity: .25; } .recipient-line { position: fixed; top: max(20px, env(safe-area-inset-top)); left: 20px; right: 20px; color: #dcdcaa; font: 20px/1.5 Consolas, monospace; z-index: 2; overflow-wrap: anywhere; pointer-events: none; } .gift-tools { position: fixed; z-index: 100000; bottom: max(16px, env(safe-area-inset-bottom)); left: 50%; transform: translateX(-50%); display: flex; gap: 8px; padding: 8px; border: 1px solid #62564d; border-radius: 12px; background: #252526; } .gift-tools button { min-height: 44px; padding: 8px 14px; white-space: nowrap; border: 1px solid #665f50; border-radius: 6px; background: #34342e; color: #eee4cd; cursor: pointer; } .gift-tools button:hover { background: #4a493c; } button:focus-visible { outline: 2px solid #dcdcaa; outline-offset: 3px; } .system-popup { touch-action: none; transition: opacity .3s ease, transform .3s ease; overflow-wrap: anywhere; } .close-btn { width: 44px; height: 44px; top: 0; right: 0; background: transparent; } .popup-content { padding-right: 22px; } .message-author { color: #c5bdb3; } .message-time { color: #aaa39a; } @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }
</style></head><body><!-- ${license} --><div class="code-background" id="codeBackground" aria-hidden="true"></div><header class="recipient-line" id="recipient"></header><nav class="gift-tools" aria-label="祝福播放控制"><button id="toggle" type="button">暂停祝福</button><button id="clear" type="button">清空弹窗</button></nav>${configTag(config)}<script>${runtime.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
}
