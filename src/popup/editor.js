import { installViewport, panBridge } from '../shared/viewport.js';
import { defaults, renderGift, normalizeConfig } from './gift.js';
import { saveHTML } from '../shared/download.js';

const phoneViewport = installViewport();
const form = document.getElementById('popup-form');
const preview = document.getElementById('gift-preview');
const status = document.getElementById('form-status');
const fullPreview = document.getElementById('full-preview');
const fullFrame = document.getElementById('full-gift-preview');
const fullButton = document.getElementById('preview-fullscreen');
let previousOverflow = '';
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
    const count = value => value.split('\n').filter(line => line.trim()).length;
    document.getElementById('author-count').textContent = `（${count(form.elements.authors.value)} 个）`;
    document.getElementById('message-count').textContent = `（${count(form.elements.messages.value)} 条）`;
    try {
        const config = readForm();
        preview.srcdoc = renderGift(config).replace('</body>',()=>panBridge()+'</body>');
        document.title = config.title;
        status.textContent = '预览已更新，下载后会保留这些设置。';
    } catch (error) { status.textContent = error.message; }
}
let debounce;
form.addEventListener('input', () => { clearTimeout(debounce); debounce = setTimeout(update, 250); });
form.addEventListener('change', () => { clearTimeout(debounce); update(); });
form.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const authors = form.elements.authors;
    if (button.dataset.action === 'add-author') {
        authors.value = authors.value.replace(/\s+$/, '') + (authors.value.trim() ? '\n' : '');
        authors.focus(); authors.setSelectionRange(authors.value.length, authors.value.length);
    }
    if (button.dataset.action === 'restore-authors') authors.value = defaults.authors.join('\n');
    if (button.dataset.action === 'clear-authors') { authors.value = ''; authors.focus(); }
    if (button.dataset.action === 'restore-messages') form.elements.messages.value = defaults.messages.join('\n');
    clearTimeout(debounce); update();
});
form.addEventListener('submit', event => {
    event.preventDefault();
    clearTimeout(debounce);
    try {
        const config = readForm();
        saveHTML(renderGift(config), config.title + '.html');
        status.textContent = '下载已交给浏览器。保存 HTML 后可离线打开。';
    } catch (error) { status.textContent = error.message; }
});
fullButton.addEventListener('click', () => {
    try {
        fullFrame.srcdoc = renderGift(readForm()).replace('</body>',()=>panBridge()+'</body>');
        if (!fullPreview.open) {
            previousOverflow = document.body.style.overflow;
            fullPreview.showModal();
            phoneViewport.reset();
            document.body.style.overflow = 'hidden';
        }
    } catch (error) { status.textContent = error.message; }
});
document.getElementById('close-full-preview').addEventListener('click', () => fullPreview.close());
fullPreview.addEventListener('close', () => {
    phoneViewport.reset();
    fullFrame.srcdoc = '';
    document.body.style.overflow = previousOverflow;
    fullButton.focus({ preventScroll: true });
});
update();
