import { gunzipSync } from 'fflate';
import assets from './embedded-assets.js';

const decode = encoded => {
    const raw = atob(encoded);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return gunzipSync(bytes);
};

let environmentURL;
export function getEnvironmentURL() {
    return environmentURL ||= `data:application/hdr;base64,${assets.environment}`;
}

// Blob URLs work with both file:// and HTTPS: no CDN, fetch of local files,
// server, runtime JSX transformer, or network access is required.
export async function getVisionAssets(simd) {
    const name = simd ? 'simd' : 'nosimd';
    const urls = [];
    try {
        const wasmLoaderPath = URL.createObjectURL(new Blob([decode(assets[name + 'Loader'])], { type: 'text/javascript' }));
        urls.push(wasmLoaderPath);
        const wasmBinaryPath = URL.createObjectURL(new Blob([decode(assets[name + 'Wasm'])], { type: 'application/wasm' }));
        urls.push(wasmBinaryPath);
        return {
            fileset: { wasmLoaderPath, wasmBinaryPath },
            model: decode(assets.model),
            release: () => urls.forEach(url => URL.revokeObjectURL(url))
        };
    } catch (error) {
        urls.forEach(url => URL.revokeObjectURL(url));
        throw error;
    }
}
