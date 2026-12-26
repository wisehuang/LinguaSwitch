// Shared defaults. Loaded by background.js (importScripts), popup.html and options.html (<script>).
const LINGUASWITCH_DEFAULTS = Object.freeze({
  model: 'gpt-5.6-luna',
  speechModel: 'gpt-realtime-2.1-mini',
  speechVoice: 'marin',
  systemPrompt: "You are a helpful translation assistant. Translate the user's input text accurately to the requested target language."
});
