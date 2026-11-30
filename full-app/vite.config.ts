import basicSsl from '@vitejs/plugin-basic-ssl';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// 아이폰의 마이크·음성인식은 HTTPS에서만 열리므로 device 모드에서만 자체 서명 인증서를 쓴다.
export default defineConfig(({ mode }) => ({
  base: './',
  build: {
    rollupOptions: {
      input: {
        app: 'index.html',
        feedKeyboard: 'src/feedKeyboard.ts',
        feedGlow: 'src/feedGlow.ts',
        feedField: 'src/feedField.ts',
        feedInput: 'src/feedInput.ts',
        feedVibe: 'src/feedVibe.ts',
      },
      output: {
        // Feed가 불러 쓰는 스크립트는 이름을 고정한다.
        entryFileNames: (chunk) =>
          ({
            feedKeyboard: 'feed-keyboard.js',
            feedGlow: 'feed-glow.js',
            feedField: 'feed-field.js',
            feedInput: 'feed-input.js',
            feedVibe: 'feed-vibe.js',
          })[chunk.name] ?? 'assets/[name]-[hash].js',
      },
    },
  },
  plugins: [react(), ...(mode === 'device' ? [basicSsl()] : [])],
}));
