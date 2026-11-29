import basicSsl from '@vitejs/plugin-basic-ssl';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// 아이폰의 마이크·음성인식은 HTTPS에서만 열리므로 device 모드에서만 자체 서명 인증서를 쓴다.
export default defineConfig(({ mode }) => ({
  base: './',
  build: {
    rollupOptions: {
      input: { app: 'index.html', feedKeyboard: 'src/feedKeyboard.ts' },
      output: {
        entryFileNames: (chunk) => chunk.name === 'feedKeyboard' ? 'feed-keyboard.js' : 'assets/[name]-[hash].js',
      },
    },
  },
  plugins: [react(), ...(mode === 'device' ? [basicSsl()] : [])],
}));
