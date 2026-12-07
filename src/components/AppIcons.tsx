import { useState } from 'react';
import type { SimAppKind } from '../simulation/windowManager';

interface IconProps {
  className?: string;
}

export const TRAYHIDE_EYE_PNG_URL = '/src/assets/images/trayhide-eye.png';

export function TrayHideMark({ className = 'w-5 h-5' }: IconProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" fill="#0067C0" />
        <path
          d="M5.5 12C7.5 8.5 10.2 7.2 12 7.2C13.8 7.2 16.5 8.5 18.5 12C16.5 15.5 13.8 16.8 12 16.8C10.2 16.8 7.5 15.5 5.5 12Z"
          stroke="white"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="2.7" fill="white" />
      </svg>
    );
  }

  return (
    <img
      src={TRAYHIDE_EYE_PNG_URL}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-contain rounded-[4px]`}
    />
  );
}

export function AppGlyph({ kind, className = 'w-4 h-4' }: { kind: SimAppKind; className?: string }) {
  switch (kind) {
    case 'spotify':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="10" fill="#16A34A" />
          <path
            d="M7.5 9.8C10.8 8.9 14.3 9.2 16.8 10.6M8.2 12.8C10.9 12.1 13.8 12.4 15.9 13.5M8.9 15.6C11 15.1 13.3 15.3 15 16.2"
            stroke="white"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'notepad':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="3" width="16" height="18" rx="3" fill="#0284C7" />
          <path d="M8 8.5H16M8 12H16M8 15.5H13" stroke="white" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case 'calculator':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="3" width="16" height="18" rx="3" fill="#334155" />
          <rect x="7" y="6" width="10" height="3.5" rx="1" fill="#93C5FD" />
          <circle cx="8.5" cy="13" r="1.1" fill="white" />
          <circle cx="12" cy="13" r="1.1" fill="white" />
          <circle cx="15.5" cy="13" r="1.1" fill="white" />
          <circle cx="8.5" cy="16.5" r="1.1" fill="white" />
          <circle cx="12" cy="16.5" r="1.1" fill="white" />
          <circle cx="15.5" cy="16.5" r="1.1" fill="#38BDF8" />
        </svg>
      );
    case 'explorer':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M3.5 7.5C3.5 6.4 4.4 5.5 5.5 5.5H9.6L11.4 7.5H18.5C19.6 7.5 20.5 8.4 20.5 9.5V17.5C20.5 18.6 19.6 19.5 18.5 19.5H5.5C4.4 19.5 3.5 18.6 3.5 17.5V7.5Z"
            fill="#EAB308"
          />
          <rect x="3.5" y="10" width="17" height="9.5" rx="2" fill="#FACC15" />
        </svg>
      );
  }
}
