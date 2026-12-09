/** User preference; autoplay is on by default for the training demonstration. */
const key='ficha_media_autoplay_v1';
export function demoAutoplayEnabled(){try{if(typeof window==='undefined')return true;const stored=window.localStorage.getItem(key);return stored===null?!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches:stored!=='0'}catch{return true}}
export function setDemoAutoplay(enabled:boolean){try{window.localStorage.setItem(key,enabled?'1':'0')}catch{}}
