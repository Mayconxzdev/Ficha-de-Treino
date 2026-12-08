import {createRoot} from 'react-dom/client';
import AuthGate from './auth/AuthGate.tsx';
import './index.css';
import {initializeInstallEvents} from './pwa/install';
import {initializePwaUpdates} from './pwa/register';

initializeInstallEvents();
initializePwaUpdates();

createRoot(document.getElementById('root')!).render(<AuthGate />);
