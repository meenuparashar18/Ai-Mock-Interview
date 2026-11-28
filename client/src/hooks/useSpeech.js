import { useCallback, useEffect, useRef, useState } from 'react';

const SpeechRecognition =
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

/**
 * Wraps the Web Speech API for dictated answers.
 *
 * Chrome ends recognition after a pause even in continuous mode, so we restart it
 * from `onend` while the user still wants to be recording — otherwise the mic dies
 * silently mid-answer.
 */
export function useSpeechRecognition({ lang = 'en-US' } = {}) {
  const [supported] = useState(Boolean(SpeechRecognition));
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState(null);

  const recognitionRef = useRef(null);
  const wantsToListenRef = useRef(false);
  const onFinalRef = useRef(() => {});

  const setOnFinal = useCallback((handler) => {
    onFinalRef.current = handler;
  }, []);

  useEffect(() => {
    if (!supported) return undefined;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = lang;

    recognition.onresult = (event) => {
      let finalChunk = '';
      let interimChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) finalChunk += result[0].transcript;
        else interimChunk += result[0].transcript;
      }

      if (finalChunk.trim()) onFinalRef.current(finalChunk.trim());
      setInterim(interimChunk);
    };

    recognition.onerror = (event) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      setError(
        event.error === 'not-allowed'
          ? 'Microphone access was blocked. Allow it in your browser settings to answer by voice.'
          : `Speech recognition error: ${event.error}`
      );
      wantsToListenRef.current = false;
      setListening(false);
    };

    recognition.onend = () => {
      if (wantsToListenRef.current) {
        try {
          recognition.start();
          return;
        } catch {
          /* start() throws if it is already running — safe to ignore */
        }
      }
      setListening(false);
      setInterim('');
    };

    recognitionRef.current = recognition;

    return () => {
      wantsToListenRef.current = false;
      recognition.onend = null;
      recognition.onresult = null;
      recognition.onerror = null;
      try {
        recognition.stop();
      } catch {
        /* not running */
      }
    };
  }, [supported, lang]);

  const start = useCallback(() => {
    if (!recognitionRef.current || wantsToListenRef.current) return;
    setError(null);
    wantsToListenRef.current = true;
    try {
      recognitionRef.current.start();
      setListening(true);
    } catch {
      wantsToListenRef.current = false;
    }
  }, []);

  const stop = useCallback(() => {
    wantsToListenRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch {
      /* not running */
    }
    setListening(false);
    setInterim('');
  }, []);

  const toggle = useCallback(() => {
    if (wantsToListenRef.current) stop();
    else start();
  }, [start, stop]);

  return { supported, listening, interim, error, start, stop, toggle, setOnFinal };
}

/** Reads the interviewer's question out loud — makes the mock feel like a real call. */
export function useSpeechSynthesis() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [speaking, setSpeaking] = useState(false);

  const cancel = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported]);

  const speak = useCallback(
    (text) => {
      if (!supported || !text) return;
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.98;
      utterance.pitch = 1;

      const preferred = window.speechSynthesis
        .getVoices()
        .find((voice) => /Google US English|Samantha|Microsoft Aria|Zira/i.test(voice.name));
      if (preferred) utterance.voice = preferred;

      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);

      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
    },
    [supported]
  );

  useEffect(() => () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  }, []);

  return { supported, speaking, speak, cancel };
}
