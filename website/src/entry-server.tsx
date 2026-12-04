import { renderToString } from 'react-dom/server';
import App from './App';

// Used only at build time (scripts/prerender.mjs) to put the home page HTML into dist/index.html
export const render = (): string => renderToString(<App />);
