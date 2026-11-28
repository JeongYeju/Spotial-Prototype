import { CHAR_RISE_MS, riseSentence, WORD_RISE_MS, WORD_STEP_MS, wordBeat, type Part } from './typeMotion';

// 인트로 전체 길이: 시작부터 "today?"가 자리 잡기까지. 아래의 값들은 서로의 비율을 정하며,
// 실제 시간은 이 길이에 맞춰 모두 같은 비율로 줄거나 는다.
export const INTRO_MS = 3000;

const LOGO_APPEAR_MS = 1100; // 로고가 천천히 떠오르는 시간
const UNFOLD_MS = 900; // 로고에서 입력창이 펼쳐지는 시간(choreography.ts의 UNFOLD)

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
  const textEnd = lastChar + CHAR_RISE_MS; // "today?"까지 다 올라온 때
  const pace = INTRO_MS / Math.max(textEnd, inputAt + UNFOLD_MS);
  const paced = (ms: number) => Math.round(ms * pace);

  return {
    pace, // 비율로 정한 시간에 곱하는 값
    lines: lines.map((line) =>
      line.map((word) => word.map((part) => ({ ...part, delay: paced(part.delay), duration: paced(part.duration) }))),
    ),
    logoAt: paced(logoAt),
    logoMs: paced(LOGO_APPEAR_MS),
    inputAt: paced(inputAt),
    textEnd: paced(textEnd),
    end: INTRO_MS + 100,
  };
}

// 일시정지 등으로 인사말에 돌아올 때. 규칙의 기본 박자를 쓴다.
export function returnLines(name: string): Part[][][] {
  const first = wordBeat(`Hey ${name}, what are`.split(' '));
  return [first.map((part) => [part]), riseSentence(SECOND_LINE, first.length * WORD_STEP_MS)];
}
