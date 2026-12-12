import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export const DEMO_NOTES_ID = 'demo-notes';

/**
 * Demo-only explanation or control. Rendered inside the demo navigator, not on the screen itself,
 * so the screens show only what the real product would show.
 */
export function DemoNote({ children, title }: { children: ReactNode; title?: ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => { setEl(document.getElementById(DEMO_NOTES_ID)); }, []);
  if (!el) return null;
  return createPortal(<div className="demo-note">{title && <b className="dn-title">{title}</b>}{children}</div>, el);
}
