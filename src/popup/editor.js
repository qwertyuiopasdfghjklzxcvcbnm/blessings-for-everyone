import { defaults, renderGift, normalizeConfig } from './gift.js';
import { saveHTML } from '../shared/download.js';

const form = document.getElementById('popup-form');
const preview = document.getElementById('gift-preview');
const status = document.getElementById('form-status');
for (const name of ['title', 'recipient', 'authors', 'messages', 'interval']) {
    form.elements[name].value = Array.isArray(defaults[name]) ? defaults[name].join('\n') : defaults[name];
}
function readForm() {
    return normalizeConfig({
        title: form.elements.title.value, recipient: form.elements.recipient.value,
        authors: form.elements.authors.value.split('\n'), messages: form.elements.messages.value.split('\n'),
        interval: form.elements.interval.value
    });
}
function update() {
    try {
        const config = readForm();
        preview.srcdoc = renderGift(config);
        document.title = config.title;
        status.textContent = '预览已更新，下载后会保留这些设置。';
    } catch (error) { status.textContent = error.message; }
}
let debounce;
form.addEventListener('input', () => { clearTimeout(debounce); debounce = setTimeout(update, 250); });
form.addEventListener('submit', event => {
    event.preventDefault();
    clearTimeout(debounce);
    try {
        const config = readForm();
        saveHTML(renderGift(config), config.title + '.html');
        status.textContent = '下载已交给浏览器。保存 HTML 后可离线打开。';
    } catch (error) { status.textContent = error.message; }
});
document.getElementById('preview-fullscreen').addEventListener('click', () => {
    try {
        const html = renderGift(readForm());
        const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
        const opened = window.open(url, '_blank');
        if (opened) opened.opener = null;
        else status.textContent = '预览窗口被浏览器拦截，请允许弹窗后重试。';
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) { status.textContent = error.message; }
});
update();
