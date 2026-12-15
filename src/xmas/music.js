// Compiled into template 008 in place of its original music controller.
function initMusicPlayer() {
    const byId = id => document.getElementById(id);
    const audio = byId('background-music');
    if (!CONFIG.audio.enabled || !audio) {
        byId('music-controls')?.remove();
        return;
    }
    const play = byId('play-pause-btn'), mute = byId('mute-btn');
    const slider = byId('volume-slider'), status = byId('music-status');
    const key = 'christmas-music-';
    function read(name) {
        try { return localStorage.getItem(key + name); } catch { return null; }
    }
    function save(name,value) {
        try { localStorage.setItem(key + name,String(value)); } catch {}
    }
    const saved = Number(read('volume') ?? CONFIG.audio.defaultVolume);
    const level = saved >= 0 && saved <= 1 ? saved : 0.5;
    let message = '', waiting = false, request = 0;
    audio.muted = read('muted') === '1';
    audio.volume = level;
    slider.setAttribute('aria-label','音乐音量');
    status.setAttribute('role','status');

    function render() {
        const active = !audio.paused && !audio.ended && !audio.error;
        const silent = audio.muted;
        const percent = Math.round(audio.volume * 100);
        byId('play-icon').style.display = active ? 'none' : 'block';
        byId('pause-icon').style.display = active ? 'block' : 'none';
        byId('volume-icon').style.display = silent ? 'none' : 'block';
        byId('mute-icon').style.display = silent ? 'block' : 'none';
        play.title = active ? '暂停 (M)' : '播放 (M)';
        mute.title = silent ? '取消静音 (N)' : '静音 (N)';
        for (const button of [play,mute]) button.setAttribute('aria-label',button.title);
        slider.value = percent;
        slider.title = '音量 ' + percent + '%';
        slider.style.setProperty('--level',percent+'%');
        const phase = audio.error ? '加载失败' : active ?
            (waiting || audio.readyState < 3 ? '缓冲中' : '播放中') :
            message || (audio.ended ? '已结束' : '已暂停');
        status.textContent = phase + ' · ' + (silent ? '静音' : percent+'%');
    }
    async function start() {
        const id = ++request;
        message = '';
        if (audio.error) audio.load();
        try {
            await audio.play();
        } catch (error) {
            if (id !== request) return;
            message = error.name === 'NotAllowedError' ? '点击播放' : '播放失败';
        }
        render();
    }
    function volume(value) {
        audio.volume = value;
        save('volume',value);
        render();
    }
    STATE.music.toggle = () => {
        STATE.music.resume = false;
        if (audio.paused || audio.ended || audio.error) {
            save('paused',0);
            start();
        } else {
            ++request;
            message = '';
            audio.pause();
            save('paused',1);
            render();
        }
    };
    STATE.music.mute = () => {
        audio.muted = !audio.muted;
        save('muted',audio.muted ? 1 : 0);
        render();
    };
    // The tree treats a short window mousedown/mouseup pair as a scene click.
    // Keep slider drags available to the original rotation and pan handlers.
    for (const type of ['mousedown','mouseup']) {
        mute.addEventListener(type, event => event.stopPropagation());
    }
    for (const event of ['play','playing','pause','waiting','canplay','canplaythrough','ended','error','volumechange']) {
        audio.addEventListener(event,()=>{
            if (event === 'waiting') waiting = true;
            if (['playing','canplay','pause','ended'].includes(event)) waiting = false;
            if (!audio.paused) message = '';
            render();
        });
    }
    play.onclick = togglePlayPause;
    mute.onclick = toggleMute;
    slider.oninput = () => volume(Number(slider.value)/100);
    render();
    if (CONFIG.audio.autoplay && read('paused') !== '1') {
        if (document.hidden) STATE.music.resume = true;
        else start();
    }
}
function togglePlayPause(){STATE.music.toggle?.()}
function toggleMute(){STATE.music.mute?.()}
