// 타이포 모션 규칙(CLAUDE.md): 자동으로 나타나는 글자는 아래에서 올라오며 흐림이 걷힌다.
// 박자: 단어는 하나씩, 문장의 마지막 단어는 글자 하나씩 후두둑(ease-out). 모양은 CSS의 .vt-rise.
export const WORD_RISE_MS = 950; // 한 단어가 올라오며 선명해지는 시간
export const CHAR_RISE_MS = 750; // 한 글자가 올라오는 시간
export const WORD_STEP_MS = 150; // 단어 박자
const TAIL_PAUSE_MS = 40;
const CHAR_SPREAD_MS = 420; // 마지막 단어의 첫 글자부터 끝 글자가 출발하기까지
const CHAR_EASE = 1.5; // 클수록 처음에 몰아치고 끝에서 느려진다

export type Part = { text: string; delay: number; duration: number };

export const wordBeat = (words: string[], startAt = 0, step = WORD_STEP_MS): Part[] =>
  words.map((text, i) => ({ text, delay: startAt + i * step, duration: WORD_RISE_MS }));

function charCascade(word: string, startAt: number): Part[] {
  const chars = Array.from(word);
  return chars.map((text, i) => {
    const x = i / Math.max(1, chars.length - 1);
    const delay = Math.round(startAt + CHAR_SPREAD_MS * (1 - (1 - x) ** (1 / CHAR_EASE)));
    return { text, delay, duration: CHAR_RISE_MS };
  });
}

// 한 문장. 단어별 조각 묶음을 돌려준다(마지막 단어만 글자 수만큼의 조각).
export function riseSentence(text: string, startAt = 0, step = WORD_STEP_MS): Part[][] {
  const words = text.split(/\s+/).filter(Boolean);
  const last = words.pop();
  if (!last) return [];
  const head = wordBeat(words, startAt, step);
  const tailAt = startAt + head.length * step + (head.length ? TAIL_PAUSE_MS : 0);
  return [...head.map((part) => [part]), charCascade(last, tailAt)];
}

// 문장이 거의 자리 잡기까지 걸리는 시간. 올라오는 끝부분은 눈에 잘 띄지 않아 조금 뺀다.
export const riseSettleMs = (text: string, step = WORD_STEP_MS) =>
  Math.max(0, ...riseSentence(text, 0, step).flat().map((part) => part.delay + part.duration - 150));

// 약한 올라오기: 이미 읽은 글이 제자리를 되찾을 때(Source View에서 타일로 돌아올 때).
// 모양과 곡선은 .vt-rise와 같고, 덜 올라오고 덜 흐리며 덩어리(칩, 제목, 설명)마다 한 박씩 따라온다.
export const SOFT_RISE = { startAt: 240, step: 75, duration: 560, lift: 0.45, blur: 5, most: 6 };
export const softBeat = (index: number) => ({
  delay: SOFT_RISE.startAt + Math.min(index, SOFT_RISE.most - 1) * SOFT_RISE.step,
  duration: SOFT_RISE.duration,
});

// 영어 질의처럼 긴 글은 같은 모양으로, 단어 박자만 빠르게 한다.
const LONG_WORDS = 12;
const LONG_STEP_MS = 85;
export const queryStep = (text: string) => (text.split(/\s+/).length > LONG_WORDS ? LONG_STEP_MS : WORD_STEP_MS);

// 글자가 바뀔 때(안내 문구 등): 같은 박자를 빠르게 줄여 "투두둑" 갈아 끼운다.
// 기존 글자는 위로 사라지고(.vt-lift), 새 글자는 아래에서 올라온다(.vt-rise).
const SWAP_PACE = 0.4;
export const SWAP_LAG_MS = 140; // 새 글자는 기존 글자가 뜨기 시작한 뒤에 따라온다

export const swapSentence = (text: string, startAt = 0): Part[][] =>
  riseSentence(text).map((word) =>
    word.map((part) => ({
      ...part,
      delay: Math.round(startAt + part.delay * SWAP_PACE),
      duration: Math.round(part.duration * 0.6),
    })),
  );

// 기존 글자가 모두 사라지기까지
export const swapOutMs = (text: string) => Math.max(0, ...swapSentence(text).flat().map((p) => p.delay + p.duration));
