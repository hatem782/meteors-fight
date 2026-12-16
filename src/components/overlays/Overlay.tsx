import type { ReactNode } from 'react';
import './Overlay.css';

interface OverlayProps {
  children: ReactNode;
  /** lighter backdrop so the game stays visible (upgrade cards) */
  translucent?: boolean;
  /** wrap children in a centred card panel */
  card?: boolean;
  className?: string;
}

/** Full-screen modal layer used by every menu screen. */
export function Overlay({ children, translucent, card = true, className = '' }: OverlayProps) {
  return (
    <div className={`overlay ${translucent ? 'overlay--translucent' : ''}`}>
      {card ? <div className={`overlay__card panel ${className}`}>{children}</div> : children}
    </div>
  );
}
