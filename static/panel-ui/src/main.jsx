import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@brand/brand.css';
import '@common/ds.css';
import './panel.css';
import { initTheme, isMock } from './bridge.js';
import App from './App.jsx';

initTheme()
  .catch(() => {})
  .finally(() => {
    createRoot(document.getElementById('root')).render(
      <StrictMode>
        <App mock={isMock} />
      </StrictMode>,
    );
  });
