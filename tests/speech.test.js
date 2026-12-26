// Run with: node --test tests/*.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SOURCE = ['defaults.js', 'speech.js']
  .map(file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8'))
  .join('\n');
const AUDIO_DELTA = JSON.stringify({
  type: 'response.output_audio.delta',
  delta: Buffer.alloc(480).toString('base64')
});
const DONE = JSON.stringify({ type: 'response.done', response: { status: 'completed' } });

// Loads the scripts as a page would, with the browser APIs mocked. The socket
// answers response.create with the given frames.
function loadSpeech(frames = []) {
  const state = { socketClosed: false, audioClosed: false, secretRequest: null };

  class FakeWebSocket extends EventTarget {
    constructor() {
      super();
      setImmediate(() => this.dispatchEvent(new Event('open')));
    }
    send() {
      for (const data of frames) {
        setImmediate(() => this.dispatchEvent(new MessageEvent('message', { data })));
      }
    }
    close() {
      state.socketClosed = true;
    }
  }

  class FakeAudioContext {
    currentTime = 0;
    createBuffer(channels, length, rate) {
      return { duration: length / rate, copyToChannel() {} };
    }
    createBufferSource() {
      return { connect() {}, start() { setImmediate(() => this.onended()); } };
    }
    async close() {
      state.audioClosed = true;
    }
  }

  const context = vm.createContext({
    atob,
    WebSocket: FakeWebSocket,
    AudioContext: FakeAudioContext,
    fetch: async (url, options) => {
      state.secretRequest = JSON.parse(options.body);
      return { ok: true, status: 200, json: async () => ({ value: 'ek_test' }) };
    }
  });
  const api = vm.runInContext(
    `${SOURCE}\n({ speak, resolveSpeechVoice, SPEECH_VOICES, LINGUASWITCH_DEFAULTS });`,
    context
  );
  const speak = () => api.speak({
    text: 'Hello',
    apiKey: 'sk-test',
    model: 'test-model',
    voice: 'cedar',
    signal: new AbortController().signal
  });
  return { ...api, speak, state };
}

test('speak resolves after the audio has played', { timeout: 2000 }, async () => {
  const { speak, state } = loadSpeech([AUDIO_DELTA, AUDIO_DELTA, DONE]);
  await speak();
  assert.equal(state.secretRequest.session.model, 'test-model');
  assert.equal(state.secretRequest.session.audio.output.voice, 'cedar');
  assert.ok(state.socketClosed);
  assert.ok(state.audioClosed);
});

const MALFORMED_FRAMES = {
  'a non-JSON frame': 'not json',
  'a JSON null frame': 'null',
  'an audio delta without data': JSON.stringify({ type: 'response.output_audio.delta' }),
  'an audio delta that is not base64': JSON.stringify({ type: 'response.output_audio.delta', delta: '***' }),
  'response.done without a response': JSON.stringify({ type: 'response.done' })
};
for (const [name, frame] of Object.entries(MALFORMED_FRAMES)) {
  test(`speak rejects and cleans up on ${name}`, { timeout: 2000 }, async () => {
    const { speak, state } = loadSpeech([frame]);
    await assert.rejects(speak(), { message: 'OpenAI sent an unreadable speech response.' });
    assert.ok(state.socketClosed);
    assert.ok(state.audioClosed);
  });
}

test('resolveSpeechVoice keeps offered voices and replaces the rest', () => {
  const { resolveSpeechVoice, SPEECH_VOICES, LINGUASWITCH_DEFAULTS } = loadSpeech();
  for (const voice of SPEECH_VOICES) {
    assert.equal(resolveSpeechVoice(voice), voice);
  }
  for (const voice of [undefined, '', 'retired-voice']) {
    assert.equal(resolveSpeechVoice(voice), LINGUASWITCH_DEFAULTS.speechVoice);
  }
  assert.ok(SPEECH_VOICES.includes(LINGUASWITCH_DEFAULTS.speechVoice));
});
