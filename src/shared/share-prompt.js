// Only the website's HTML export flow calls this. No prompt or tracking in the gift itself.
export function offerSharingGuide() {
    const dialog = document.createElement('dialog');
    if (typeof dialog.showModal !== 'function') return;
    dialog.id = 'share-prompt';
    dialog.setAttribute('aria-labelledby', 'share-title');
    dialog.innerHTML = `
      <style>
        #share-prompt{box-sizing:border-box;position:fixed;inset:0;margin:auto;padding:30px 26px 20px;width:min(410px,calc(100vw - 32px));max-width:none;max-height:90vh;overflow:auto;background:white;color:#193454;border:0;border-radius:22px;box-shadow:0 24px 80px #102d5640;font:14px/1.6 "PingFang SC","Microsoft YaHei",sans-serif;text-align:center;letter-spacing:normal}
        #share-prompt::backdrop{background:#10264180;backdrop-filter:blur(4px)}
        #share-prompt h2{color:inherit;font-family:inherit;font-size:22px;font-weight:600;line-height:1.5;margin:0 0 6px}
        #share-prompt p{font:inherit;margin:0 0 20px;color:#516982}
        #share-prompt a,#share-prompt button{display:flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:44px;width:100%;margin:0;border:0;font:inherit;cursor:pointer;text-decoration:none;letter-spacing:normal;border-radius:12px;padding:8px 10px}
        #share-prompt .tutorial{background:#235c9c;color:white;font-weight:600;flex-wrap:wrap}
        #share-prompt .tutorial:hover{background:#16477f}
        #share-prompt button{color:#4b6580;background:transparent;margin-top:3px}
        #share-prompt .star{border-top:1px solid #dfe9f3;border-radius:0;color:#265587;gap:6px;margin-top:10px;padding:17px 0 0;font-size:13px}
        #share-prompt .star span{color:#d18a15;font-size:18px}
        #share-prompt button:hover,#share-prompt .star:hover{text-decoration:underline;text-underline-offset:4px}
        @media(max-width:440px){#share-prompt{padding-inline:18px}#share-prompt .tutorial{flex-direction:column}#share-prompt .tutorial span{font-size:12px;font-weight:400}}
      </style>
      <h2 id="share-title">想把祝福发到微信吗？</h2>
      <p>已发起下载。保存 HTML 文件后，可以直接发文件，也可以把它转成链接。</p>
      <a class="tutorial" href="../guide/" target="_blank" rel="noopener noreferrer">查看html转公网网址教程<span>（微信可以直接点开）</span></a>
      <button type="button" autofocus>暂不查看</button>
      <a class="star" href="https://github.com/qwertyuiopasdfghjklzxcvcbnm/blessings-for-everyone" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">★</span>拜托拜托，去 GitHub 点个 Star 吧 ↗</a>`;
    dialog.addEventListener('close', () => dialog.remove(), {once:true});
    dialog.querySelector('button').onclick = () => dialog.close();
    dialog.addEventListener('click', event => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
    document.body.append(dialog);
    dialog.showModal();
}