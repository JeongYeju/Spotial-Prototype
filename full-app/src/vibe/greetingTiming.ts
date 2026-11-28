import { CHAR_RISE_MS, riseSentence, WORD_RISE_MS, WORD_STEP_MS, wordBeat, type Part } from './typeMotion';

export const LOGO_APPEAR_MS = 1100; // 로고가 천천히 떠오르는 시간
export const UNFOLD_MS = 900; // 로고에서 입력창이 펼쳐지는 시간(choreography.ts의 UNFOLD)

const HELLO_START_MS = 250; // "Hey"가 올라오기 시작
const HELLO_STEP_MS = 180;
const REST_START_MS = 1900; // 로고가 떠오르는 동안 나머지 문장이 이어진다
const CHAR_STEP_MS = 70; // "what are"의 글자 간격
const WORD_GAP_MS = 60; // 글자 단위로 갈 때 단어 사이에 더 쉬는 시간
const LINE_PAUSE_MS = 90; // 둘째 줄로 넘어가며 한 박 쉰다

const SECOND_LINE = 'you looking for today?';

// 인트로 순서: "Hey Olivia," → 로고 → "what are"(글자) → 단어 박자 → 마지막 단어(글자) → 로고에서 입력창.
export function introTiming(name: string) {
  const hello = wordBeat(`Hey ${name},`.split(' '), HELLO_START_MS, HELLO_STEP_MS);

  // "what are"는 글자 하나마다 차례로 떠오른다.
  let next = REST_START_MS;
  const middle: Part[][] = ['what', 'are'].map((word) => {
    const parts = Array.from(word, (text, i) => ({ text, delay: next + i * CHAR_STEP_MS, duration: CHAR_RISE_MS }));
    next += word.length * CHAR_STEP_MS + WORD_GAP_MS;
    return parts;
  });

  const second = riseSentence(SECOND_LINE, next + LINE_PAUSE_MS);
  const lines: Part[][][] = [[...hello.map((part) => [part]), ...middle], second];
  const lastChar = Math.max(...second.flat().map((part) => part.delay));
  const logoAt = hello[hello.length - 1].delay + WORD_RISE_MS - 200; // 인사가 거의 자리 잡았을 때
  const inputAt = logoAt + LOGO_APPEAR_MS + 450; // 로고가 다 뜨고 잠시 뒤
  const end = Math.max(lastChar + CHAR_RISE_MS, inputAt + UNFOLD_MS) + 100;
  return { lines, logoAt, inputAt, end };
}

// 일시정지 등으로 인사말에 돌아올 때. 규칙의 기본 박자를 쓴다.
export function returnLines(name: string): Part[][][] {
  const first = wordBeat(`Hey ${name}, what are`.split(' '));
  return [first.map((part) => [part]), riseSentence(SECOND_LINE, first.length * WORD_STEP_MS)];
}
