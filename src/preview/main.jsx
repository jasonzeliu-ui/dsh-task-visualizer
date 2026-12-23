import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '../client/App.jsx';
import { injectStyle } from '../client/theme.js';

injectStyle();
const container = document.getElementById('root');
createRoot(container).render(<App />);
