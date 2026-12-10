import { createRoot } from 'react-dom/client';
import { startApp } from './app';
import './phone/styles/app.css';
import App from './phone/shell/App';

// Started once, outside React, so the glasses never get a second page.
const start = startApp();

createRoot(document.getElementById('root')!).render(<App start={start} />);
