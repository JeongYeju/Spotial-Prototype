import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import '@fontsource/familjen-grotesk/400.css';
import '@fontsource/familjen-grotesk/500.css';
import '@fontsource/familjen-grotesk/600.css';
import '@fontsource/familjen-grotesk/700.css';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './global.css';
import { watchKeyboard } from './keyboard';

// iOS의 홈 화면 앱. display-mode 미디어 쿼리는 iOS에서 믿기 어려워 이 값을 본다.
if ((navigator as Navigator & { standalone?: boolean }).standalone) {
  document.documentElement.classList.add('standalone');
}

watchKeyboard();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
