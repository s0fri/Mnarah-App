const test = require('node:test');
const assert = require('node:assert/strict');
const MnarahAudioPlayer = require('../js/audio-player.js');

function fakeAudio() {
  return {
    paused: true,
    currentTime: 0,
    events: {},
    addEventListener(name, callback) { this.events[name] = callback; },
    pause() { this.paused = true; },
    async play() {
      if (this.playError) throw this.playError;
      this.paused = false;
    }
  };
}

function metadata(overrides = {}) {
  return {
    url: 'https://audio.example.test/adhkar.mp3',
    source: 'Test source',
    reciter: 'Test reciter',
    license: 'CC BY 4.0',
    duration: 30,
    playbackAllowed: true,
    redistributionAllowed: true,
    ...overrides
  };
}

function fakeCaches() {
  const files = new Map();
  const cache = {
    async match(request) { return files.get(request.url); },
    async put(request, response) { files.set(request.url, response.clone()); },
    async delete(request) { return files.delete(request.url); },
    async keys() { return [...files.keys()].map((url) => new Request(url)); }
  };
  return {
    files,
    async open(name) {
      assert.equal(name, 'mnarah-audio-v1');
      return cache;
    }
  };
}

test('audio metadata rejects insecure or unauthorized playback URLs', () => {
  assert.equal(MnarahAudioPlayer.isPlayable(metadata()), true);
  assert.equal(MnarahAudioPlayer.isPlayable(metadata({ url: 'http://audio.example.test/a.mp3' })), false);
  assert.equal(MnarahAudioPlayer.isPlayable(metadata({ url: 'https://user:pass@audio.example.test/a.mp3' })), false);
  assert.equal(MnarahAudioPlayer.isPlayable(metadata({ playbackAllowed: false })), false);
  assert.equal(MnarahAudioPlayer.canDownload(metadata({ redistributionAllowed: false })), false);
});

test('native playback toggles, seeks through controls, and switches tracks', async () => {
  const audio = fakeAudio();
  const player = MnarahAudioPlayer.create({ audioElement: audio, caches: fakeCaches() });
  const first = metadata();
  const second = metadata({ url: 'https://audio.example.test/next.mp3' });

  assert.equal(await player.toggle(first), true);
  assert.equal(audio.src, first.url);
  assert.equal(audio.controls, true);
  assert.equal(audio.playsInline, true);
  assert.equal(await player.toggle(first), false);
  assert.equal(audio.paused, true);

  audio.currentTime = 12;
  assert.equal(await player.toggle(second), true);
  assert.equal(audio.src, second.url);
  assert.equal(audio.currentTime, 0);
  assert.equal(player.currentMetadata().url, second.url);
});

test('download requires both rights and persistent storage, then stores only the requested track', async () => {
  const caches = fakeCaches();
  let fetchCalls = 0;
  const player = MnarahAudioPlayer.create({
    caches,
    storage: { persist: async () => true },
    fetch: async () => {
      fetchCalls += 1;
      return new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: { 'content-type': 'audio/mpeg' }
      });
    }
  });
  const track = metadata();

  await assert.rejects(
    player.download(metadata({ redistributionAllowed: false })),
    /not permitted/
  );
  assert.equal(fetchCalls, 0);
  assert.equal(await player.download(track), 3);
  assert.equal(fetchCalls, 1);
  assert.equal(caches.files.size, 1);
  assert.equal(await player.enforceDownloadPermissions([
    metadata({ redistributionAllowed: false })
  ]), 1);
  assert.equal(caches.files.size, 0);

  await player.download(track);
  const audio = fakeAudio();
  const cachedPlayer = MnarahAudioPlayer.create({ audioElement: audio, caches });
  await cachedPlayer.toggle(track);
  assert.match(audio.src, /^blob:/);
});

test('failed playback and unsupported download responses surface errors', async () => {
  const playError = new Error('device playback failure');
  const audio = fakeAudio();
  audio.playError = playError;
  let reported;
  const player = MnarahAudioPlayer.create({
    audioElement: audio,
    caches: fakeCaches(),
    onError: (error) => { reported = error; }
  });

  await assert.rejects(player.toggle(metadata()), /device playback failure/);
  assert.equal(reported, playError);

  const invalidDownload = MnarahAudioPlayer.create({
    caches: fakeCaches(),
    storage: { persist: async () => true },
    fetch: async () => new Response('not audio', {
      status: 200,
      headers: { 'content-type': 'text/html' }
    })
  });
  await assert.rejects(invalidDownload.download(metadata()), /supported audio file/);
});
