import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import type { InitialStorefrontData } from './types/store';

function readInitialSsrData(): InitialStorefrontData | undefined {
  if (typeof document === 'undefined') return undefined;
  const el = document.getElementById('h1-ssr-data');
  if (!el || !el.textContent) return undefined;
  try {
    return JSON.parse(el.textContent) as InitialStorefrontData;
  } catch {
    return undefined;
  }
}

const rootEl = document.getElementById('root')!;
const initialData = readInitialSsrData();
const initialPath = `${window.location.pathname}${window.location.hash}`;

if (rootEl.firstElementChild !== null && initialData) {
  hydrateRoot(
    rootEl,
    <App initialPath={initialPath} initialData={initialData} />
  );
} else {
  createRoot(rootEl).render(
    <App initialPath={initialPath} initialData={initialData} />
  );
}
