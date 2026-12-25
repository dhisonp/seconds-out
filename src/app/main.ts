import { App } from './app.ts';
import { renderCues } from '../view/sound.ts';
import css from '../ui/style.css';

const style = document.createElement('style');
style.textContent = css;
document.head.append(style);
const app = new App(document.getElementById('app')!);
app.start();
// A handle for the test and video tools. The game itself never uses it.
(window as unknown as { SO: unknown }).SO = { app, renderCues };
