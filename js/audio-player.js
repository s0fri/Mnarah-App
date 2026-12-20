/**
 * User-initiated audio playback and explicitly permitted per-track downloads.
 * The native audio controls provide playback, progress and seeking.
 */
const MnarahAudioPlayer = (() => {
  const AUDIO_CACHE = 'mnarah-audio-v1';
  const MAX_DOWNLOAD_BYTES = 25 * 1024 * 1024;

  function isSecureAudioUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password;
    } catch {
      return false;
    }
  }

  function isPlayable(metadata) {
    return !!metadata && metadata.playbackAllowed === true &&
      typeof metadata.source === 'string' && !!metadata.source.trim() &&
      typeof metadata.license === 'string' && !!metadata.license.trim() &&
      isSecureAudioUrl(metadata.url);
  }

  function canDownload(metadata) {
    return isPlayable(metadata) && metadata.redistributionAllowed === true;
  }

  function create(options = {}) {
    let activeUrl = null;
    let activeMetadata = null;
    let objectUrl = null;
    let audioElement = options.audioElement || null;
    let errorListenerBound = false;

    const getAudio = () => {
      if (!audioElement && typeof document !== 'undefined') {
        audioElement = document.getElementById('adhkarAudio');
      }
      if (!audioElement) throw new Error('Audio playback controls are unavailable.');
      audioElement.playsInline = true;
      audioElement.preload = 'none';
      audioElement.controls = true;
      if (!errorListenerBound && typeof audioElement.addEventListener === 'function') {
        audioElement.addEventListener('error', () => {
          notifyError(audioElement.error || new Error('Audio playback failed.'));
        });
        errorListenerBound = true;
      }
      return audioElement;
    };

    const showControls = (metadata) => {
      if (typeof document === 'undefined') return;
      const controls = document.getElementById('adhkarAudioControls');
      const downloadButton = document.getElementById('audioDownloadBtn');
      if (controls) controls.hidden = false;
      if (downloadButton) downloadButton.hidden = !canDownload(metadata);
    };

    const hideControls = () => {
      if (typeof document === 'undefined') return;
      const controls = document.getElementById('adhkarAudioControls');
      const downloadButton = document.getElementById('audioDownloadBtn');
      if (controls) controls.hidden = true;
      if (downloadButton) downloadButton.hidden = true;
    };

    const notifyError = (error) => {
      if (options.onError) {
        options.onError(error);
        return;
      }
      if (typeof console !== 'undefined') console.error('Adhkar audio error:', error);
      if (typeof MnarahAnimations !== 'undefined' && typeof MnarahI18n !== 'undefined') {
        MnarahAnimations.showToast(MnarahI18n.t('audio.error'));
      }
    };

    async function getCachedAudio(url) {
      const cacheStorage = options.caches || globalThis.caches;
      if (!cacheStorage || typeof Request === 'undefined') return null;
      const cache = await cacheStorage.open(AUDIO_CACHE);
      const request = new Request(url, { method: 'GET' });
      return cache.match(request);
    }

    async function toggle(metadata) {
      if (!isPlayable(metadata)) throw new Error('Audio playback is not authorized or its URL is invalid.');
      const audio = getAudio();
      const nextUrl = metadata.url;
      if (activeUrl === nextUrl && !audio.paused) {
        audio.pause();
        return false;
      }

      if (activeUrl !== nextUrl) {
        await stop();
        let source = nextUrl;
        const cached = await getCachedAudio(nextUrl);
        const previousObjectUrl = objectUrl;
        objectUrl = null;
        if (cached) {
          if (typeof URL.createObjectURL !== 'function') {
            throw new Error('Offline audio playback is unsupported in this browser.');
          }
          objectUrl = URL.createObjectURL(await cached.blob());
          source = objectUrl;
        }
        audio.src = source;
        if (previousObjectUrl) URL.revokeObjectURL(previousObjectUrl);
        activeUrl = nextUrl;
        activeMetadata = metadata;
        showControls(metadata);
      }

      try {
        await audio.play();
        return true;
      } catch (error) {
        notifyError(error);
        throw error;
      }
    }

    async function stop() {
      if (!audioElement && !options.audioElement) {
        activeUrl = null;
        activeMetadata = null;
        return;
      }
      const audio = getAudio();
      audio.pause();
      audio.currentTime = 0;
      activeUrl = null;
      activeMetadata = null;
      hideControls();
    }

    async function download(metadata) {
      if (!canDownload(metadata)) {
        throw new Error('Offline audio download is not permitted for this recording.');
      }

      const storageManager = options.storage || globalThis.navigator?.storage;
      if (!storageManager || typeof storageManager.persist !== 'function') {
        throw new Error('Persistent local storage is unavailable.');
      }
      if (!(await storageManager.persist())) {
        throw new Error('Persistent local storage permission was not granted.');
      }

      const fetchAudio = options.fetch || globalThis.fetch;
      const cacheStorage = options.caches || globalThis.caches;
      if (typeof fetchAudio !== 'function' || !cacheStorage) {
        throw new Error('Offline audio downloads are unsupported in this browser.');
      }

      const response = await fetchAudio(metadata.url, {
        method: 'GET',
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store'
      });
      if (!response.ok || response.type === 'opaque') {
        throw new Error(`Audio download failed (${response.status || 'opaque response'}).`);
      }
      const contentType = response.headers.get('content-type') || '';
      if (!/^audio\/(?:mpeg|mp4|ogg|wav|webm|aac)(?:;|$)/i.test(contentType)) {
        throw new Error('The audio endpoint did not return a supported audio file.');
      }

      const declaredLength = Number(response.headers.get('content-length'));
      if (Number.isFinite(declaredLength) && declaredLength > MAX_DOWNLOAD_BYTES) {
        throw new Error('Audio file exceeds the 25 MB offline limit.');
      }
      const blob = await response.blob();
      if (!blob.size || blob.size > MAX_DOWNLOAD_BYTES) {
        throw new Error('Audio file is empty or exceeds the 25 MB offline limit.');
      }

      const cache = await cacheStorage.open(AUDIO_CACHE);
      const request = new Request(metadata.url, { method: 'GET' });
      await cache.put(request, new Response(blob, {
        headers: { 'Content-Type': contentType, 'Content-Length': String(blob.size) }
      }));
      return blob.size;
    }

    async function removeDownload(metadata) {
      if (!isSecureAudioUrl(metadata?.url)) return false;
      const cacheStorage = options.caches || globalThis.caches;
      if (!cacheStorage) return false;
      const cache = await cacheStorage.open(AUDIO_CACHE);
      return cache.delete(new Request(metadata.url, { method: 'GET' }));
    }

    async function enforceDownloadPermissions(entries) {
      const cacheStorage = options.caches || globalThis.caches;
      if (!cacheStorage) return 0;
      const cache = await cacheStorage.open(AUDIO_CACHE);
      const allowedUrls = new Set(
        entries.filter(canDownload).map((metadata) => metadata.url)
      );
      const requests = await cache.keys();
      let removed = 0;
      for (const request of requests) {
        if (!allowedUrls.has(request.url) && await cache.delete(request)) removed += 1;
      }
      return removed;
    }

    function currentMetadata() {
      return activeMetadata;
    }

    return {
      toggle,
      stop,
      download,
      removeDownload,
      enforceDownloadPermissions,
      isPlayable,
      canDownload,
      currentMetadata
    };
  }

  const player = create();
  return { ...player, create, isSecureAudioUrl, isPlayable, canDownload };
})();

if (typeof module !== 'undefined') module.exports = MnarahAudioPlayer;
