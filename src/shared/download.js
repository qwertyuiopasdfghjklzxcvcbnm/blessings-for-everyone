export const safeJSON = value => JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, char => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`);

export function configTag(config) {
    return `<script id="blessing-data" type="application/json">${safeJSON(config)}</script>`;
}

export function saveHTML(html, filename) {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 100);
    document.body.append(link);
    link.click();
    link.remove();
    // Safari needs the URL alive until the browser has consumed the download.
    setTimeout(() => URL.revokeObjectURL(url), 60000);
}
