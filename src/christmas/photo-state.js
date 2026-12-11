import { globalState } from './state.js';

export function applyMode(mode, index = -1, { enlarged = false } = {}) {
    globalState.mode = mode;
    globalState.zoomedIndex = mode === 'ZOOM' ? index : -1;
    globalState.photoEnlarged = mode === 'ZOOM' && enlarged;
    window.dispatchEvent(new CustomEvent('christmas:mode', { detail: mode }));
}
