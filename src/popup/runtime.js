// This runtime is embedded as text in every downloaded gift. No network calls.
(() => {
    'use strict';
    const config = JSON.parse(document.getElementById('blessing-data').textContent);
    document.title = config.title;
    document.getElementById('recipient').textContent = `To: ${config.recipient}`;
    const background = document.getElementById('codeBackground');
    background.textContent = Array.from({ length: 60 }, (_, i) => `${String(i + 1).padStart(2, '0')}  const wish = "${config.recipient}, 愿你平安喜乐";`).join('\n');
    const types = [
        ['encourage', '#9cdcfe'], ['sleep', '#ce9178'], ['sad', '#e3a8a8'],
        ['music', '#b5cea8'], ['inspire', '#dcdcaa'], ['success', '#4ec9b0'],
        ['warning', '#d7ba7d'], ['info', '#9cdcfe'], ['health', '#b5cea8'], ['love', '#eca7a7']
    ];
    const active = [];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let timer = null, paused = reduced, index = 0;
    const max = () => Math.min(config.maxPopups, innerWidth < 600 ? 18 : 60);
    function remove(popup) {
        const i = active.indexOf(popup);
        if (i !== -1) active.splice(i, 1);
        popup.remove();
    }
    function bounds(popup, left, top) {
        popup.style.left = `${Math.max(8, Math.min(left, innerWidth - popup.offsetWidth - 8))}px`;
        popup.style.top = `${Math.max(62, Math.min(top, innerHeight - popup.offsetHeight - 92))}px`;
    }
    function create() {
        const popup = document.createElement('article');
        const [type, color] = types[Math.floor(Math.random() * types.length)];
        popup.className = `system-popup popup-type-${type}`;
        popup.style.color = color;
        popup.style.width = `${Math.min(innerWidth - 32, innerWidth < 600 ? 230 : 290)}px`;
        popup.style.zIndex = String(10 + index % 5000);
        const content = document.createElement('div'); content.className = 'popup-content';
        const message = document.createElement('p'); message.className = 'message-text';
        message.textContent = config.messages[Math.floor(Math.random() * config.messages.length)];
        const author = document.createElement('p'); author.className = 'message-author';
        author.textContent = `—— ${config.authors[index % config.authors.length]}`;
        const time = document.createElement('p'); time.className = 'message-time'; time.textContent = new Date().toLocaleTimeString('zh-CN', { hour12: false });
        const close = document.createElement('button'); close.type = 'button'; close.className = 'close-btn'; close.textContent = '×'; close.setAttribute('aria-label', '关闭这条祝福');
        close.onclick = () => remove(popup);
        content.append(message, author, time); popup.append(content, close); document.body.append(popup);
        bounds(popup, 12 + Math.random() * Math.max(0, innerWidth - popup.offsetWidth - 24), 66 + Math.random() * Math.max(0, innerHeight - popup.offsetHeight - 170));
        let drag = null;
        popup.onpointerdown = event => {
            if (event.target.closest('button')) return;
            const box = popup.getBoundingClientRect();
            drag = { id: event.pointerId, x: event.clientX - box.left, y: event.clientY - box.top };
            popup.setPointerCapture(event.pointerId);
        };
        popup.onpointermove = event => { if (drag && drag.id === event.pointerId) bounds(popup, event.clientX - drag.x, event.clientY - drag.y); };
        popup.onpointerup = popup.onpointercancel = () => { drag = null; };
        active.push(popup); index++;
        while (active.length > max()) remove(active[0]);
    }
    function run() {
        clearInterval(timer);
        if (!paused && !document.hidden) timer = setInterval(create, config.interval);
        document.getElementById('toggle').textContent = paused ? '继续祝福' : '暂停祝福';
        document.getElementById('toggle').setAttribute('aria-pressed', String(paused));
    }
    document.getElementById('toggle').onclick = () => { paused = !paused; run(); };
    document.getElementById('clear').onclick = () => [...active].forEach(remove);
    document.addEventListener('visibilitychange', run);
    window.addEventListener('resize', () => active.forEach(popup => { const r = popup.getBoundingClientRect(); bounds(popup, r.left, r.top); }));
    window.addEventListener('pagehide', () => clearInterval(timer));
    create(); run();
})();
