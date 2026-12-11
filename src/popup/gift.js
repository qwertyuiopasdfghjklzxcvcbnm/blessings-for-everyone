import css from './original.css';
import giftCSS from './gift.css';
import runtime from './runtime.js?text';
import { configTag } from '../shared/download.js';
import license from '../../LICENSE?text';
import library from './library.json';

export const defaults = {
    title: '给你的小惊喜', recipient: '你', authors: library.authors,
    messages: library.messages, popupTypes: library.popupTypes,
    interval: 200, maxPopups: 32
};

export function normalizeConfig(data = {}) {
    const lines = (values, max, length, label) => {
        const result = (Array.isArray(values) ? values : []).map(value => String(value).trim()).filter(Boolean);
        if (result.length > max) throw new Error(`${label}最多 ${max} 项，请减少后重试`);
        if (result.some(value => value.length > length)) throw new Error(`每条${label}最多 ${length} 个字符，请缩短后重试`);
        return result;
    };
    const authors = lines(data.authors, 200, 40, '署名');
    const messages = lines(data.messages, 2000, 200, '祝福语');
    if (!String(data.title || '').trim()) throw new Error('请填写网页标题');
    if (!String(data.recipient || '').trim()) throw new Error('请填写收件人');
    if (!authors.length) throw new Error('请至少填写一位署名');
    if (!messages.length) throw new Error('请至少填写一句祝福语');
    return {
        version: 1, title: String(data.title).trim().slice(0, 100), recipient: String(data.recipient).trim().slice(0, 60), authors, messages, popupTypes: library.popupTypes,
        interval: Math.max(200, Math.min(3000, Number(data.interval) || 200)),
        maxPopups: Math.max(8, Math.min(60, Number(data.maxPopups) || 32))
    };
}

export function renderGift(input) {
    const config = normalizeConfig(input);
    const title = config.title.replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
    return `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="referrer" content="no-referrer"><title>${title}</title><style>${css}
${giftCSS}
</style></head><body><!-- ${license} --><div class="code-background" id="codeBackground" aria-hidden="true"></div><nav class="gift-tools" aria-label="祝福播放控制"><button id="toggle" type="button">暂停祝福</button><button id="clear" type="button">清空弹窗</button></nav>${configTag(config)}<script>${runtime.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
}
