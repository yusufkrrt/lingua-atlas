'use client';

export function speakText(text: string, locale: string, slow = false): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  const clean = text.replace(/___/g, ' ').trim();
  if (!clean) return false;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = locale || 'en-US';
    utterance.rate = slow ? 0.68 : 0.96;

    const voices = window.speechSynthesis.getVoices();
    const prefix = (locale || 'en').split('-')[0].toLowerCase();
    const matched =
      voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (matched) {
      utterance.voice = matched;
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
