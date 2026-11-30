import { render } from 'preact';
import App from './App';
import './styles.css';

const app = document.querySelector<HTMLDivElement>('#app')!;
render(<App />, app);