'use client';
import { useEffect, useState } from 'react';

const OPTIONS = [['auto', 'Auto'], ['light', 'Terang'], ['dark', 'Gelap']];

export default function ThemeToggle() {
  const [theme, setTheme] = useState('auto');

  useEffect(() => {
    try { setTheme(localStorage.getItem('theme') || 'auto'); } catch {}
  }, []);

  function choose(t) {
    setTheme(t);
    try {
      if (t === 'auto') localStorage.removeItem('theme');
      else localStorage.setItem('theme', t);
    } catch {}
    if (t === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.dataset.theme = t;
  }

  return (
    <div className="theme" role="group" aria-label="Tema">
      {OPTIONS.map(([value, label]) => (
        <button key={value} className={theme === value ? 'on' : ''} aria-pressed={theme === value} onClick={() => choose(value)}>
          {label}
        </button>
      ))}
    </div>
  );
}
