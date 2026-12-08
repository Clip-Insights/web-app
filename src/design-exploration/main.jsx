import { createRoot } from 'react-dom/client';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '../index.css';
import Shell from './Shell';
import Frame from './Frame';

// Dev-only entry (served at /design-exploration/). Not part of the production
// build: vite build only bundles the app's own index.html.
const params = new URLSearchParams(window.location.search);
createRoot(document.getElementById('root')).render(params.has('frame') ? <Frame params={params} /> : <Shell />);
