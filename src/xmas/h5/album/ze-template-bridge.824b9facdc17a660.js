(function (global) {
  'use strict';

  var TEMPLATE_PATH = 'template/ze/christmas-gesture-album';
  var SHAPES = ['tree', 'nebula', 'heart', 'ring', 'spiral'];
  var started = false;
  var disposed = false;
  var options = {};
  var listeners = [];
  var waiters = [];
  var requestTimers = [];
  var parentOrigin = '';
  var expectedNid = '';
  var activeNid = '';
  var current = null;
  var lastFingerprint = '';

  function object(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  function parseObject(value) {
    if (object(value)) return value;
    if (typeof value !== 'string') return {};
    try { var parsed = JSON.parse(value); return object(parsed) ? parsed : {}; }
    catch (_) { return {}; }
  }

  function has(value, key) {
    return Object.prototype.hasOwnProperty.call(value, key);
  }

  function text(value, fallback, max) {
    if (typeof value !== 'string' && typeof value !== 'number') return fallback;
    return String(value).replace(/\u0000/g, '').trim().slice(0, max || 3000);
  }

  function nid(value) {
    var result = text(value, '', 65);
    return /^[A-Za-z0-9]{1,64}$/.test(result) ? result : '';
  }

  function httpUrl(value, relative) {
    if (typeof value !== 'string' || !value.trim()) return '';
    if (!relative && !/^https?:\/\//i.test(value.trim())) return '';
    try {
      var parsed = new URL(value.trim(), global.location.href);
      return /^https?:$/.test(parsed.protocol) && !parsed.username && !parsed.password ? parsed.href : '';
    } catch (_) { return ''; }
  }

  function origin(value) {
    var url = httpUrl(value, false);
    return url ? new URL(url).origin : '';
  }

  function embedded() {
    return global.parent !== global;
  }

  function fields(raw) {
    raw = parseObject(raw);
    var nested = object(raw.data) ? raw.data : {};
    var fixed = Object.assign(Object.create(null), raw, nested);
    return { fixed: fixed, custom: parseObject(fixed.customData) };
  }

  function templatePath(data) {
    var info = object(data.templateInfo) ? data.templateInfo : {};
    return text(info.path || data.templatePath, '', 500)
      .replace(/^\/+|\/+$/g, '').replace(/\/index\.html?$/i, '');
  }

  function firstPresent(data, keys, fallback) {
    for (var i = 0; i < keys.length; i++) if (has(data, keys[i])) return data[keys[i]];
    return fallback;
  }

  function bool(value, fallback) {
    if (value === undefined || value === null || value === '') return fallback;
    return value === true || value === 1 || value === '1' || value === 'true';
  }

  function resolveMusic(fixed, custom, defaults) {
    var keys = ['music_url', 'music', 'backgroundMusic', 'bgMusic'];
    var present = false;
    var chosen = '';
    [fixed, custom].some(function (row) {
      return keys.some(function (key) {
        if (!has(row, key)) return false;
        present = true;
        if (typeof row[key] !== 'string' || !row[key].trim()) return false;
        chosen = row[key].trim();
        return true;
      });
    });
    // Empty derived aliases must not hide the real selected music. If all
    // persisted aliases are explicitly empty, however, do not restore a preset.
    if (!present) chosen = defaults.music || '';
    var explicitlyDisabled = bool(firstPresent(fixed, ['musicDisabled'], custom.musicDisabled), false);
    var silentMarker = /^(?:none|silent|no[-_ ]?music|不使用音乐|无音乐|0)$/i.test(chosen);
    return explicitlyDisabled || silentMarker ? '' : httpUrl(chosen, false);
  }

  function photoList(value) {
    if (typeof value === 'string') {
      try { value = JSON.parse(value); } catch (_) { value = []; }
    }
    if (!Array.isArray(value)) return [];
    var result = [];
    value.slice(0, 30).forEach(function (item, index) {
      if (typeof item === 'string') item = { image: item };
      if (!object(item)) return;
      var original = httpUrl(item.image || item.original || item.url, false);
      if (!original) return;
      result.push({
        id: 'work-photo-' + (index + 1),
        original: original,
        thumbnail: httpUrl(item.thumbnail || item.thumb, false) || original,
        alt: text(item.caption || item.alt, '相册照片 ' + (index + 1), 100),
        width: Math.max(1, Math.min(4096, Number(item.width) || 384)),
        height: Math.max(1, Math.min(4096, Number(item.height) || 480))
      });
    });
    return result;
  }

  function mapData(raw, hasWorkData) {
    var data = fields(raw);
    var fixed = data.fixed;
    var custom = data.custom;
    var defaults = parseObject(options.defaults);
    var photoValue = has(custom, 'photos') ? custom.photos : fixed.photos;
    var photosProvided = has(custom, 'photos') || has(fixed, 'photos');
    if (!photosProvided && has(defaults, 'photos')) { photoValue = defaults.photos; photosProvided = true; }
    var shape = text(firstPresent(custom, ['initialShape'], fixed.initialShape || defaults.initialShape || 'tree'), 'tree', 20);
    var musicUrl = resolveMusic(fixed, custom, defaults);
    return {
      nid: nid(fixed.nid),
      title: text(firstPresent(fixed, ['title'], defaults.title || '树上的圣诞相册'), '', 150),
      ctitle: text(firstPresent(fixed, ['ctitle'], defaults.ctitle || ''), '', 150),
      content: text(firstPresent(fixed, ['content'], defaults.content || ''), '', 3000),
      photos: photoList(photoValue),
      photosProvided: photosProvided,
      musicUrl: musicUrl,
      musicDisabled: hasWorkData ? !musicUrl : false,
      initialShape: SHAPES.indexOf(shape) >= 0 ? shape : 'tree',
      enableGesture: bool(firstPresent(custom, ['enableGesture'], fixed.enableGesture), true),
      embedded: embedded(),
      hasWorkData: hasWorkData === true,
      readOnly: true
    };
  }

  function setText(id, value) {
    var element = global.document.getElementById(id);
    if (element) { element.textContent = value; element.hidden = !value; }
  }

  function announce(snapshot) {
    current = snapshot;
    global.__ZE_CHRISTMAS_ALBUM_DATA__ = snapshot;
    global.document.title = snapshot.title;
    setText('album-heading', snapshot.ctitle || snapshot.title);
    setText('album-blessing', snapshot.content);
    // Saved works always use server fields; browser-local import/edit controls
    // are not a persistence mechanism and must never overwrite a shared work.
    var studio = global.document.getElementById('studio-button');
    if (studio) studio.hidden = true;
    if (embedded()) pauseMusic();
    listeners.slice().forEach(function (callback) { try { callback(snapshot); } catch (_) {} });
    if (snapshot.hasWorkData) {
      waiters.splice(0).forEach(function (entry) { global.clearTimeout(entry.timer); entry.resolve(snapshot); });
    }
    try { global.dispatchEvent(new CustomEvent('ze-album-data', { detail: snapshot })); } catch (_) {}
  }

  function apply(raw) {
    if (disposed) return false;
    var fixed = fields(raw).fixed;
    var actualNid = nid(fixed.nid);
    var path = templatePath(fixed);
    if (path !== TEMPLATE_PATH || !actualNid) return false;
    if ((expectedNid && actualNid !== expectedNid) || (activeNid && actualNid !== activeNid)) return false;
    activeNid = actualNid;
    var next = mapData(raw, true);
    var fingerprint = JSON.stringify(next);
    if (fingerprint === lastFingerprint) return true;
    lastFingerprint = fingerprint;
    announce(next);
    return true;
  }

  function resolveContext() {
    var params = new URLSearchParams(global.location.search || '');
    expectedNid = nid(params.get('nid'));
    if (!embedded()) return;
    try {
      if (global.parent.location.origin === global.location.origin) {
        parentOrigin = global.location.origin;
        if (!expectedNid) {
          var path = String(global.parent.location.pathname || '').split('/').filter(Boolean);
          expectedNid = nid(path[path.length - 1]);
        }
        return;
      }
    } catch (_) {}
    parentOrigin = origin(params.get('parent_origin') || '');
    if (!parentOrigin) parentOrigin = origin(global.document.referrer || '');
    if (!parentOrigin) {
      try { parentOrigin = origin(global.location.ancestorOrigins[0]); } catch (_) {}
    }
  }

  function trustedMessage(event) {
    return embedded() && event.source === global.parent && !!parentOrigin && event.origin === parentOrigin;
  }

  function suspend() {
    pauseMusic();
    try { global.dispatchEvent(new CustomEvent('ze-album-suspend')); } catch (_) {}
  }

  function onMessage(event) {
    if (!trustedMessage(event)) return;
    var message = event.data;
    var type = typeof message === 'string' ? message : message && message.type;
    if (type === 'pageHidden' || type === 'pauseMusic' || type === 'innerPauseMusic') { suspend(); return; }
    if ((type === 'templateData' || type === 'outerReady') && object(message.data)) apply(message.data);
  }

  function notifyParent(type, musicUrl) {
    if (!embedded() || !parentOrigin || disposed) return false;
    try {
      var message = { type: type };
      if (musicUrl) { message.music = musicUrl; message.musicUrl = musicUrl; }
      global.parent.postMessage(message, parentOrigin);
      return true;
    } catch (_) { return false; }
  }

  function requestData() {
    notifyParent('requestTemplateData');
    notifyParent('templateReady');
  }

  function pauseMusic(audio) {
    var players = audio ? [audio] : global.document.querySelectorAll('audio');
    Array.prototype.forEach.call(players, function (player) { try { player.pause(); } catch (_) {} });
  }

  function playMusic(audio) {
    if (!current) start();
    if (disposed || (current && current.musicDisabled)) { pauseMusic(audio); return Promise.resolve(false); }
    if (embedded()) {
      pauseMusic(audio);
      return Promise.resolve(notifyParent('innerUserOpenPlayMusic', current && current.musicUrl));
    }
    if (!audio) return Promise.resolve(false);
    if (current && current.musicUrl && audio.src !== current.musicUrl) audio.src = current.musicUrl;
    try { return Promise.resolve(audio.play()).then(function () { return true; }); }
    catch (error) { return Promise.reject(error); }
  }

  function renderPhotos(grid, snapshot) {
    snapshot = snapshot || current;
    if (!grid || !snapshot || !snapshot.photosProvided) return false;
    var items = snapshot.photos.map(function (photo) {
      var link = global.document.createElement('a');
      link.className = 'print'; link.dataset.photoId = photo.id; link.href = photo.original;
      link.setAttribute('aria-label', '查看' + photo.alt);
      var image = global.document.createElement('img');
      image.src = photo.thumbnail; image.alt = photo.alt; image.width = photo.width; image.height = photo.height;
      image.loading = 'lazy'; image.decoding = 'async'; link.append(image);
      return link;
    });
    grid.replaceChildren.apply(grid, items);
    return true;
  }

  function readInitial() {
    var candidates = [];
    try {
      if (embedded() && global.parent.location.origin === global.location.origin) {
        candidates.push(global.parent.templateData, global.parent.__TEMPLATE_DATA__, global.parent.__TEMPLATE_DATA);
      }
    } catch (_) {}
    candidates.push(global.templateData, global.__TEMPLATE_DATA__, global.__TEMPLATE_DATA);
    for (var i = 0; i < candidates.length; i++) if (apply(candidates[i])) return true;
    return false;
  }

  function start(config) {
    if (started) return current;
    started = true; options = config || {};
    resolveContext();
    global.addEventListener('message', onMessage);
    global.document.addEventListener('visibilitychange', function () { if (global.document.hidden) suspend(); });
    global.document.addEventListener('play', function (event) {
      if (embedded() && event.target && String(event.target.tagName).toUpperCase() === 'AUDIO') pauseMusic(event.target);
    }, true);
    global.addEventListener('pagehide', suspend);
    global.addEventListener('beforeunload', destroy);
    if (!readInitial()) announce(mapData({}, false));
    requestData();
    if (embedded()) [250, 1200].forEach(function (delay) {
      requestTimers.push(global.setTimeout(function () { if (!disposed && !(current && current.hasWorkData)) requestData(); }, delay));
    });
    return current;
  }

  function ready(config) {
    start();
    if (!embedded() || (current && current.hasWorkData) || disposed) return Promise.resolve(current);
    var requestedMs = Number(config && config.timeoutMs);
    var timeoutMs = Number.isFinite(requestedMs) ? Math.max(0, Math.min(5000, requestedMs)) : 2000;
    return new Promise(function (resolve) {
      var entry = { resolve: resolve, timer: null };
      entry.timer = global.setTimeout(function () {
        var index = waiters.indexOf(entry); if (index >= 0) waiters.splice(index, 1);
        resolve(current);
      }, timeoutMs);
      waiters.push(entry);
    });
  }

  function subscribe(callback) {
    if (typeof callback !== 'function') return function () {};
    start(); listeners.push(callback);
    return function () { var index = listeners.indexOf(callback); if (index >= 0) listeners.splice(index, 1); };
  }

  function destroy() {
    if (disposed) return;
    suspend(); disposed = true;
    requestTimers.forEach(function (timer) { global.clearTimeout(timer); }); requestTimers = [];
    waiters.splice(0).forEach(function (entry) { global.clearTimeout(entry.timer); entry.resolve(current); });
    listeners = [];
    global.removeEventListener('message', onMessage);
  }

  global.ZEChristmasAlbumBridge = {
    start: start, ready: ready, getConfig: function () { return started ? current : start(); },
    subscribe: subscribe, renderPhotos: renderPhotos, isEmbedded: embedded,
    playMusic: playMusic, pauseMusic: pauseMusic, requestData: requestData, destroy: destroy
  };
})(window);
