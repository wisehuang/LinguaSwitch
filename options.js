document.addEventListener('DOMContentLoaded', function() {
  const apiKeyInput = document.getElementById('apiKey');
  const modelInput = document.getElementById('model');
  const speechModelInput = document.getElementById('speechModel');
  const speechVoiceSelect = document.getElementById('speechVoice');
  const voiceSampleInput = document.getElementById('voiceSample');
  const systemPromptInput = document.getElementById('systemPrompt');
  const saveButton = document.getElementById('saveSettings');
  const statusMessage = document.getElementById('statusMessage');

  modelInput.placeholder = LINGUASWITCH_DEFAULTS.model;
  speechModelInput.placeholder = LINGUASWITCH_DEFAULTS.speechModel;
  speechVoiceSelect.append(...SPEECH_VOICES.map(voice => new Option(voice, voice)));
  speechVoiceSelect.value = LINGUASWITCH_DEFAULTS.speechVoice;
  
  // Load saved settings
  chrome.storage.local.get(['apiKey', 'model', 'speechModel', 'speechVoice', 'systemPrompt'], function(result) {
    if (result.apiKey) {
      apiKeyInput.value = result.apiKey;
    }

    modelInput.value = result.model || LINGUASWITCH_DEFAULTS.model;
    speechModelInput.value = result.speechModel || LINGUASWITCH_DEFAULTS.speechModel;
    speechVoiceSelect.value = resolveSpeechVoice(result.speechVoice);
    systemPromptInput.value = result.systemPrompt || LINGUASWITCH_DEFAULTS.systemPrompt;
  });
  
  // Save settings
  saveButton.addEventListener('click', function() {
    const apiKey = apiKeyInput.value.trim();
    const model = modelInput.value.trim() || LINGUASWITCH_DEFAULTS.model;
    const speechModel = speechModelInput.value.trim() || LINGUASWITCH_DEFAULTS.speechModel;
    const systemPrompt = systemPromptInput.value.trim();
    
    if (!apiKey) {
      showStatus('Please enter your OpenAI API key.', 'error');
      return;
    }
    
    chrome.storage.local.set({
      apiKey: apiKey,
      model: model,
      speechModel: speechModel,
      speechVoice: speechVoiceSelect.value,
      systemPrompt: systemPrompt
    }, function() {
      showStatus('Settings saved successfully!', 'success');
    });
  });
  
  // Try the voice with the values in the form, saved or not
  const stopVoiceTest = createSpeechToggle({
    button: document.getElementById('testVoiceBtn'),
    errorElement: document.getElementById('speechError'),
    getRequest: () => {
      const text = voiceSampleInput.value.trim();
      const apiKey = apiKeyInput.value.trim();
      if (!apiKey) {
        throw new Error('Please enter your OpenAI API key.');
      }
      if (!text) {
        throw new Error('Please enter some sample text.');
      }
      return {
        text,
        apiKey,
        model: speechModelInput.value.trim() || LINGUASWITCH_DEFAULTS.speechModel,
        voice: speechVoiceSelect.value
      };
    }
  });

  // A running test still uses the old voice
  speechVoiceSelect.addEventListener('change', stopVoiceTest);

  // Show status message
  function showStatus(message, type) {
    statusMessage.textContent = message;
    statusMessage.classList.remove('hidden', 'status-success', 'status-error');
    statusMessage.classList.add(`status-${type}`);
    
    setTimeout(function() {
      statusMessage.classList.add('hidden');
    }, 3000);
  }
});
