import { useEffect, useRef, useState } from 'react';

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const ERRORS = {
  'not-allowed': 'Microphone is blocked. Allow it in the browser’s site settings.',
  'no-speech': 'Nothing was heard. Tap Speak and try again.',
  network: 'Speech recognition needs an internet connection.',
};

export default function VoiceInput({ onText }) {
  const [lang, setLang] = useState('en-IN');
  const [listening, setListening] = useState(false);
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');
  const ref = useRef(null);
  useEffect(() => () => ref.current?.abort(), []);

  const listen = () => {
    if (listening) return ref.current.stop();
    const rec = new Recognition();
    ref.current = rec;
    rec.lang = lang;
    rec.onresult = (e) => {
      const said = e.results[0][0].transcript;
      setText(said);
      onText(said);
    };
    rec.onerror = (e) => setMessage(ERRORS[e.error] || `Voice input failed (${e.error}).`);
    rec.onend = () => setListening(false);
    setMessage('');
    rec.start();
    setListening(true);
  };

  return (
    <section className="voice">
      {Recognition ? (
        <>
          <button type="button" onClick={listen}>{listening ? 'Stop' : '🎤 Speak'}</button>
          <select aria-label="Speech language" value={lang} onChange={(e) => setLang(e.target.value)}>
            <option value="en-IN">English (India)</option>
            <option value="hi-IN">Hindi</option>
          </select>
        </>
      ) : <p>This browser has no voice input. Type your sentence instead.</p>}
      <input aria-label="Sentence" placeholder="nashte pe 40 rupaye" value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && text.trim() && onText(text)} />
      <button type="button" disabled={!text.trim()} onClick={() => onText(text)}>Fill form</button>
      {message && <p role="alert">{message}</p>}
    </section>
  );
}
