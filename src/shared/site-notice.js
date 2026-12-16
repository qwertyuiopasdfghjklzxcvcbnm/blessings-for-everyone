// This notice belongs to the website, not the embedded or exported gifts.
(() => {
    if (window.self !== window.top || !/^https?:$/.test(location.protocol)) return;
    const key = 'blessings:welcome:2026-12-v1';
    const github = 'https://github.com/qwertyuiopasdfghjklzxcvcbnm/blessings-for-everyone';
    // This is the public feedback group displayed in the homepage footer.
    const group = '1081660907';
    const css = `
#site-welcome{position:fixed;inset:0;margin:auto;box-sizing:border-box;width:min(430px,calc(100% - 28px));max-height:calc(100dvh - 28px);overflow:auto;padding:25px;border:1px solid #d5e7f6;border-radius:22px;background:#fbfdff;color:#1a3959;box-shadow:0 24px 80px #14314b49;font:15px/1.7 system-ui,sans-serif;text-align:left;letter-spacing:normal;isolation:isolate}
#site-welcome:not([open]){display:none}
#site-welcome::backdrop{background:#102f50a0}
#site-welcome [hidden]{display:none!important}
#site-welcome h2{margin:0 38px 12px 0;font:650 23px/1.3 system-ui,sans-serif;color:#143c59}
#site-welcome p{margin:0 0 16px;color:#325470;font:inherit}
#site-welcome a,#site-welcome button{font:inherit}
#site-welcome a{color:#17527e;font-weight:650;text-decoration:none}
#site-welcome button{cursor:pointer}
#site-welcome .site-welcome-qq{padding:0;background:transparent;border:0;color:#17527e;text-decoration:underline;text-underline-offset:.14em}
#site-welcome .site-welcome-actions{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;margin-top:16px}
#site-welcome .site-welcome-actions button{padding:5px 14px;min-height:38px;background:#ebf5ff;color:#17446c;border:1px solid #cadff1;border-radius:18px}
#site-welcome .site-welcome-copy-value{display:inline-block;user-select:all;font-weight:650;letter-spacing:.08em}
#site-welcome .site-welcome-close{position:absolute;right:14px;top:14px;width:38px;height:38px;padding:0;border:1px solid #d9e6ef;border-radius:50%;background:#fff;color:#143c59;font-size:24px;line-height:1}
#site-welcome :focus-visible{outline:2px solid #246d9e;outline-offset:3px}
#site-welcome .site-welcome-status{font-size:13px;min-height:1em}
@media(max-width:360px){#site-welcome{padding:20px} #site-welcome h2{font-size:20px}}
`;
    let shown;
    function storage() {
        let first = null;
        for (const name of ['localStorage','sessionStorage']) {
            try {
                const store = window[name];
                const current = store.getItem(key);
                if (current) return [store,true];
                // No separate probe key; only mark an actually displayed notice.
                first ??= store;
            } catch {}
        }
        return [first,false];
    }
    function show(manual = false) {
        if (shown?.open) return;
        const [store,seen] = storage();
        if ((!manual && seen) || !document.body || !window.HTMLDialogElement?.prototype?.showModal) return;
        const style = Object.assign(document.createElement('style'),{textContent:css});
        const dialog = document.createElement('dialog');
        dialog.id = 'site-welcome';
        shown = dialog;
        dialog.setAttribute('aria-labelledby','site-welcome-title');
        dialog.innerHTML = `<button class="site-welcome-close" type="button" aria-label="关闭公告">×</button>
<section data-pane="notice"><h2 id="site-welcome-title" tabindex="-1">小公告</h2>
<p>目前推荐「圣诞祝福」里的「上传照片」分类。其余还在优化中。</p>
<p>大家有意见，或是有其他模板想分享，可以去<button class="site-welcome-qq" type="button">QQ群</button>找我，我会去做。</p>
<p>也欢迎愿意提供照片的帅哥美女联系我。照片经你同意后可以放在模板里，我也可以在模板旁帮你展示你的抖音账号。</p>
<p>如果觉得好用的话，可以给个 <a href="${github}" target="_blank" rel="noopener noreferrer">star</a> 吗？</p>
<div class="site-welcome-actions"><button type="button" data-action="dismiss">我知道了</button></div>
</section>
<section data-pane="qq" hidden><h2 id="site-welcome-qq-title" tabindex="-1">QQ群</h2>
<p>「一份心意」交流 / 意见群：<span class="site-welcome-copy-value">${group}</span></p>
<div class="site-welcome-status" role="status"></div>
<div class="site-welcome-actions"><button type="button" data-action="return">返回公告</button><button type="button" data-action="copy">复制群号</button></div>
</section>`;
        const get = sel => dialog.querySelector(sel);
        const before = document.activeElement;
        function page(name,focusLink = false) {
            const qq = name === 'qq';
            get('[data-pane="notice"]').hidden = qq;
            get('[data-pane="qq"]').hidden = !qq;
            dialog.setAttribute('aria-labelledby',qq?'site-welcome-qq-title':'site-welcome-title');
            get(qq?'#site-welcome-qq-title':focusLink?'.site-welcome-qq':'#site-welcome-title').focus({preventScroll:true});
        }
        get('.site-welcome-close').addEventListener('click',()=>dialog.close());
        get('[data-action="dismiss"]').addEventListener('click',()=>dialog.close());
        get('.site-welcome-qq').addEventListener('click',()=>page('qq'));
        get('[data-action="return"]').addEventListener('click',()=>page('notice',true));
        get('[data-action="copy"]').addEventListener('click',async()=>{
            const label = get('.site-welcome-status');
            try {
                await navigator.clipboard.writeText(group);
                label.textContent = '群号已复制';
            } catch {
                const value = get('.site-welcome-copy-value');
                const range = document.createRange();
                range.selectNodeContents(value);
                const selection = window.getSelection();
                selection?.removeAllRanges();
                selection?.addRange(range);
                label.textContent = '可手动复制上方群号';
            }
        });
        dialog.addEventListener('cancel',event=>{
            if (!get('[data-pane="qq"]').hidden) {
                event.preventDefault();
                page('notice',true);
            }
        });
        dialog.addEventListener('close',()=>{
            dialog.remove(); style.remove(); shown = null;
            if (before instanceof HTMLElement && before !== document.body && before.isConnected)
                before.focus({preventScroll:true});
        },{once:true});
        document.head.append(style);
        document.body.append(dialog);
        try {
            dialog.showModal();
            page('notice');
        } catch {
            style.remove(); dialog.remove();
            return;
        }
        try {
            store?.setItem(key,'shown');
        } catch {
            // Private profiles/disabled persistent storage can still remember
            // the announcement while this tab remains open.
            try {window.sessionStorage.setItem(key,'shown')} catch {}
        }
    }
    document.querySelector('[data-site-notice]')?.addEventListener('click',()=>show(true));
    // Avoid two newly opened tabs displaying the first-visit notice together.
    if (navigator.locks?.request) {
        navigator.locks.request(key,()=>show()).catch(()=>show());
    } else {
        show();
    }
})();
