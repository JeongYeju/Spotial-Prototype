// Feed·Summary에서 바이브토크를 열 때의 깊이 전환. Full과 같은 것(detail/vibeTransition.ts)을 Feed의 모듈에 쓴다.
// 머리글의 칩, 가장자리 빛, 카드 한 장 한 장, 핸들, 입력창과 버튼이 무작위로 흐려지고 어두워지며 물러난다.
import { emerge, recedeThese } from './detail/vibeTransition';

const PARTS = [
  'spotial-context .sp-group',
  '.edge-wrap',
  '.feed-glow',
  '.scf-card-wrap',
  '.scf-handle-layer',
  '.sf-input .sf-field',
  '.sf-input button',
].join(', ');

const phone = document.querySelector<HTMLElement>('.phone');

if (phone) {
  const parts = () => Array.from(phone.querySelectorAll(PARTS));
  Object.assign(window, {
    spotialVibeDepth: {
      recede: () => recedeThese(phone, parts()),
      emerge: (receding: Animation[]) => emerge(phone, receding, parts()),
    },
  });
}
