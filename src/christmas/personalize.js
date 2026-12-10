import { configTag, saveHTML } from '../shared/download.js';

// Capture the original inline document before React creates its scene. A saved
// gift can be opened and exported again without a server or Internet access.
const inlineSource = document.querySelector('script[data-offline-app]')
    ? '<!DOCTYPE html>\n' + document.documentElement.outerHTML
    : null;

export function readConfig() {
    const data = JSON.parse(document.getElementById('blessing-data')?.textContent || '{"photos":[]}');
    if (!Array.isArray(data.photos) || data.photos.length > 100 || data.photos.some(url => typeof url !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(url))) {
        throw new Error('圣诞树照片数据无效，请重新生成下载文件');
    }
    return data;
}

export async function downloadTree(photos) {
    let source = inlineSource;
    if (!source) {
        const response = await fetch(new URL('./standalone.html', location.href));
        if (!response.ok) throw new Error(`下载模板读取失败（${response.status}），请稍后重试`);
        source = await response.text();
    }
    const pattern = /<script id="blessing-data" type="application\/json">[\s\S]*?<\/script>/;
    if (!pattern.test(source) || !source.includes('data-offline-app')) throw new Error('下载模板不完整，请检查站点部署文件');
    const data = { version: 1, photos: photos.map(texture => texture.userData.dataURL) };
    const html = source.replace(pattern, () => configTag(data));
    saveHTML(html, '我的专属圣诞树.html');
}
