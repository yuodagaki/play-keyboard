import { isMuted } from './sound.js';

// 吹き出しを 読み上げる。パソコンに 入っている 日本語の 声だけを 使う（ネットには 送らない）
export function speak(text) {
  const synth = window.speechSynthesis;
  if (!synth || isMuted()) return;
  const voice = synth.getVoices().find(v => v.lang.startsWith('ja') && v.localService);
  if (!voice) return;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = 0.9;
  synth.speak(utterance);
}
