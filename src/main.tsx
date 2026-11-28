import { createRoot } from 'react-dom/client';
import App from './client/App.tsx';
import { Toaster } from './client/components/ui/sonner.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <>
    <App />
    <Toaster />
  </>
);
