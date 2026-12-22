import { render } from 'preact';
import '@fontsource/lexend/latin-400.css';
import '@fontsource/lexend/latin-700.css';
import './ui/styles.css';
import { App } from './ui/App';

render(<App />, document.getElementById('app')!);
