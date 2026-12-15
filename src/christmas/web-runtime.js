const asset = path => new URL('./assets/' + path, document.baseURI).href;
export const getEnvironmentURL = () => asset('environment.hdr');

export async function getVisionAssets(simd) {
    const response = await fetch(asset('hand_landmarker.task'));
    if (!response.ok) throw new Error(`手势模型读取失败（${response.status}），请检查部署文件`);
    return {
        fileset: {
            wasmLoaderPath: asset(simd ? 'vision_wasm_internal.js' : 'vision_wasm_nosimd_internal.js'),
            wasmBinaryPath: asset(simd ? 'vision_wasm_internal.wasm' : 'vision_wasm_nosimd_internal.wasm')
        },
        model: new Uint8Array(await response.arrayBuffer()),
        release() {}
    };
}
