import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Élément root non trouvé dans le DOM');
}

ReactDOM.createRoot(rootElement).render(
  <App />
);

window.addEventListener('error', (event) => {
  console.error('❌ Erreur globale:', event.error?.message || event.message);
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('❌ Promesse non gérée:', event.reason?.message || event.reason);
});