// Simple Web Speech API helper
const Speech = (() => {
  const synth = window.speechSynthesis;
  let voices = [];
  let selectedVoice = null;
  let rate = 1, pitch = 1;
  let lastUtteranceEnd = Promise.resolve();

  function loadVoices() {
    voices = synth.getVoices();
    if (!voices.length) {
      // Some browsers populate asynchronously
      window.speechSynthesis.onvoiceschanged = () => {
        voices = synth.getVoices();
        populateVoiceSelect();
      };
    } else {
      populateVoiceSelect();
    }
  }

  function populateVoiceSelect() {
    const sel = document.getElementById('voiceSelect');
    if (!sel) return;
    sel.innerHTML = "";
    voices.forEach((v, i) => {
      const opt = document.createElement('option');
      opt.value = i;
      opt.textContent = `${v.name} (${v.lang})`;
      sel.appendChild(opt);
    });
    sel.onchange = () => { selectedVoice = voices[+sel.value]; };
    selectedVoice = voices.find(v => v.lang.startsWith('en')) || voices[0] || null;
    if (selectedVoice) sel.value = voices.indexOf(selectedVoice);
  }

  function setRate(val) { rate = val; }
  function setPitch(val) { pitch = val; }

  function speakOnce(text) {
    if (!text || !synth) return;
    const utter = new SpeechSynthesisUtterance(text);
    if (selectedVoice) utter.voice = selectedVoice;
    utter.rate = rate;
    utter.pitch = pitch;
    // Queue after previous ends to avoid clipping
    lastUtteranceEnd = new Promise(resolve => { utter.onend = resolve; });
    synth.cancel(); // speak latest result
    synth.speak(utter);
  }

  function test() { speakOnce("Voice assistance is ready."); }

  return { loadVoices, setRate, setPitch, speakOnce, test };
})();

window.addEventListener('DOMContentLoaded', () => {
  Speech.loadVoices();
  const rate = document.getElementById('rate');
  const pitch = document.getElementById('pitch');
  const test = document.getElementById('testVoice');
  rate.oninput = () => Speech.setRate(+rate.value);
  pitch.oninput = () => Speech.setPitch(+pitch.value);
  test.onclick = () => Speech.test();
});
