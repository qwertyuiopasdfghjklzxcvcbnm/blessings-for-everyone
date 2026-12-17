// Fetch the pinned local originals only. Never change an existing working tree.
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const entries=JSON.parse(readFileSync(resolve(root,'src/xmas/templates.json'),'utf8'));
for(const {repo,commit,h5} of entries){
    if(repo==='Iris-change/shiguang-christmas-tree')continue; // Vendored under src/xmas/shiguang.
    if(h5) continue; // H5 sources are local JSON, not separate Git repositories.
    if(!/^[\w.-]+\/[\w.-]+$/.test(repo)||repo.startsWith('.')||!/^([a-f0-9]{40})$/.test(commit))throw Error('Invalid pinned source: '+repo);
    const folder=resolve(root,'vendor/xmas',repo.split('/')[0]);
    const git=(...args)=>execFileSync('git',['-C',folder,...args],{encoding:'utf8'}).trim();
    if(!existsSync(folder)){
        mkdirSync(folder,{recursive:true});
        git('init','-q');
        git('fetch','--depth=1','https://github.com/'+repo+'.git',commit);
        git('checkout','-q','--detach',commit);
    }
    if(!existsSync(resolve(folder,'.git'))||git('rev-parse','HEAD')!==commit||git('status','--porcelain'))throw Error('Check local checkout: '+folder);
    console.log(repo,commit);
}
