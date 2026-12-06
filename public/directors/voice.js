import { api } from "./client.js";
import { toast } from "./ui.js";

// Voice for Director conversations. Input is Chrome/Safari's built-in speech
// recognition (the same free engine the voice orb uses); output is the hub's
// Fish Audio voice through /api/tts. Both degrade quietly: no recognition API
// means the mic button is hidden, no TTS key means replies stay text.

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
export const voiceInputSupported = !!Recognition;

export function createDictation({ onInterim, onFinal, onState }) {
  let rec = null;
  let listening = false;

  function start() {
    if (!Recognition || listening) return;
    rec = new Recognition();
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = "";
    rec.onstart = () => {
      listening = true;
      onState?.(true);
    };
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      onInterim?.((finalText + interim).trim());
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") toast("Microphone access is blocked. Allow it in your browser settings.", "warn");
      else if (e.error === "network") toast("Speech recognition needs an internet connection.", "warn");
    };
    rec.onend = () => {
      listening = false;
      onState?.(false);
      const t = finalText.trim();
      if (t) onFinal?.(t);
    };
    try {
      rec.start();
    } catch {
      listening = false;
      onState?.(false);
    }
  }

  function stop() {
    try {
      rec?.stop();
    } catch {
      /* already stopped */
    }
  }

  return { start, stop, get listening() { return listening; } };
}

// Speaks a Director's reply. One clip at a time; a new one cuts the old one off.
let current = null;
let speakFailed = false;

export function stopSpeaking() {
  if (current) {
    current.pause();
    current = null;
  }
}

export async function speak(text) {
  if (speakFailed) return;
  stopSpeaking();
  try {
    const { format, data } = await api.tts(text);
    const audio = new Audio(`data:audio/${format === "mp3" ? "mpeg" : format};base64,${data}`);
    current = audio;
    audio.addEventListener("ended", () => current === audio && (current = null));
    await audio.play();
  } catch (e) {
    if (e.status === 501 || e.status === 500 || e.status === 502) {
      speakFailed = true; // do not hammer a TTS service that is not working
      toast("Voice replies are unavailable right now. Showing text only.", "warn");
    }
  }
}

export const voiceRepliesOn = () => localStorage.getItem("directors.voiceReplies") === "1";
export const setVoiceReplies = (on) => localStorage.setItem("directors.voiceReplies", on ? "1" : "0");
