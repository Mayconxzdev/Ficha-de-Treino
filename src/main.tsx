import {createRoot} from 'react-dom/client';
import AuthGate from './auth/AuthGate.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<AuthGate />);

// Installable on mobile; cache only the static shell, never personal or Supabase data.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
