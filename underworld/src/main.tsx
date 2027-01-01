import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './styles.css';

const lab = import.meta.env.DEV ? new URLSearchParams(location.search).get('lab') : null;
if (lab) {
  // dev-only model lab (src/dev): one kitbashed model at a time
  Promise.all([import('./dev/Lab'), import('./dev/labs')]).then(([m]) =>
    ReactDOM.createRoot(document.getElementById('root')!).render(<m.Lab name={lab} />),
  );
} else {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

// Dev-only handle for automated smoke tests.
if (import.meta.env.DEV) {
  Promise.all([import('./game/world'), import('./game/store'), import('./game/city'), import('./game/raids')]).then(([w, s, c, r]) => {
    Object.assign(window, { __world: w.world, __game: s.useGame, __layout: c.LAYOUT, __street: c.STREET, __dealer: c.DEALER_SITE, __garageSite: c.GARAGE_SITE, __raid: r.raid });
  });
}
