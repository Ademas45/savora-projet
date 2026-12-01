import React from 'react';
import { createRoot } from 'react-dom/client';
import AdminApp from './AdminApp';
import '../src/styles.css';

createRoot(document.getElementById('admin-root')!).render(
  <React.StrictMode><AdminApp /></React.StrictMode>,
);
