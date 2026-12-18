import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';

const repo='https://github.com/Iris-change/shiguang-christmas-tree';
const MARKER='data-shiguang-credit-assets';
export async function stageShiguangCredits(root,out,html){
    if(html.includes(MARKER))throw new Error('027 authorization controls already present');
    const anchor=/<a id="upstream-template"[^>]*>[\s\S]*?<\/a>/g;
    const creditMarkup='<button id="shiguang-credit-button" class="source-link" type="button" aria-haspopup="dialog" aria-controls="shiguang-credit-dialog" hidden>原作者同意非商用转载 <span aria-hidden="true">↗</span></button>';
    if([...html.matchAll(anchor)].length!==1)throw new Error('027 credit target not recognized');
    const names={};
    for(const [part,filename,ext] of [['script','credits.js','js'],['style','credits.css','css'],['proof','permission-proof.png','png']]){
        const bytes=await readFile(resolve(root,'src/xmas/shiguang',filename));
        const name='027-'+part+'-'+createHash('sha256').update(bytes).digest('hex').slice(0,12)+'.'+ext;
        await writeFile(resolve(out,name),bytes);names[part]=name;
    }
    const assets='<link rel="stylesheet" href="./'+names.style+'" '+MARKER+'><script defer src="./'+names.script+'"></script>\n';
    const dialog='<dialog id="shiguang-credit-dialog" aria-labelledby="shiguang-credit-title">'+
        '<div class="shiguang-credit-sheet"><button type="button" class="shiguang-credit-close" aria-label="关闭授权说明">×</button>'+
        '<h2 id="shiguang-credit-title">原作者与授权说明</h2><p>原作者同意非商用转载。本说明不代表商业使用授权。</p>'+
        '<div class="shiguang-credit-actions"><a href="'+repo+'" target="_blank" rel="noopener noreferrer">查看 GitHub 链接 <span aria-hidden="true">↗</span></a>'+
        '<button id="shiguang-proof-button" type="button" aria-controls="shiguang-proof" aria-expanded="false">查看授权证明</button></div>'+
        '<figure id="shiguang-proof" hidden><img width="361" height="73" data-src="./'+names.proof+'" alt="聊天截图：可以搬，只要不商用就好。">'+
        '<figcaption>原聊天中的授权语句（已裁去个人资料及无关内容）。</figcaption></figure></div></dialog>\n';
    return html.replace(anchor,match=>match+creditMarkup).replace('</head>',assets+'</head>').replace('</body>',dialog+'</body>');
}
