import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { wakeServer } from './lib/api';
import '@fontsource-variable/mona-sans/wdth.css';
import './index.css';
import './styles/base.css';

wakeServer();
createRoot(document.getElementById('root')!).render(<App />);
