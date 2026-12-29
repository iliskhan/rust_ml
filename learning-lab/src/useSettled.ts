import { useEffect, useRef, useState } from 'react';

/** Text for a hidden status line: empty until the first change, then the new text once it has stayed the same for `ms`. A drag is spoken once, and an opened page says nothing. */
export function useSettled(text: string, ms = 700): string {
  const [settled, setSettled] = useState('');
  const spoken = useRef(text);
  useEffect(() => {
    if (spoken.current === text) return;
    const timer = setTimeout(() => { spoken.current = text; setSettled(text); }, ms);
    return () => clearTimeout(timer);
  }, [text, ms]);
  return settled;
}
