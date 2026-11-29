import { Fragment, useEffect, useState, type CSSProperties } from 'react';
import { riseSentence, SWAP_LAG_MS, swapOutMs, swapSentence, type Part } from './typeMotion';

export const riseStyle = ({ delay, duration }: Omit<Part, 'text'>) =>
  ({ '--delay': `${delay}ms`, '--duration': `${duration}ms` }) as CSSProperties;

// 단어(조각 묶음)들. 한 단어는 줄 중간에서 끊기지 않는다.
export function RiseWords({ words, motion = 'vt-rise' }: { words: Part[][]; motion?: 'vt-rise' | 'vt-lift' }) {
  return words.map((word, i) => (
    <Fragment key={i}>
      {i > 0 && ' '}
      <span className="vt-nowrap">
        {word.map((part, at) => (
          <span key={at} className={motion} style={riseStyle(part)}>
            {part.text}
          </span>
        ))}
      </span>
    </Fragment>
  ));
}

// 한 문장짜리 글(라벨, 안내 문구). 문장이 바뀌면 key를 바꿔 처음부터 다시 올린다.
export function RiseText({ text }: { text: string }) {
  return (
    <span>
      <span aria-hidden="true">
        <RiseWords words={riseSentence(text)} />
      </span>
      {/* 화면 낭독기에는 움직이는 조각 대신 전체 문장을 한 번에 준다. */}
      <span className="vt-sr-only">{text}</span>
    </span>
  );
}

// 바뀌는 글. 처음에는 그대로 있고, 바뀔 때 기존 글자는 위로, 새 글자는 아래에서 올라온다.
export function SwapText({ text }: { text: string }) {
  const [shown, setShown] = useState({ text, previous: '', run: 0 });
  if (shown.text !== text) setShown({ text, previous: shown.text, run: shown.run + 1 });

  useEffect(() => {
    if (!shown.previous) return;
    const timer = window.setTimeout(() => setShown((now) => ({ ...now, previous: '' })), swapOutMs(shown.previous));
    return () => window.clearTimeout(timer);
  }, [shown.run]);

  return (
    <span className="vt-swap">
      {shown.previous && (
        <span key={`out-${shown.run}`} aria-hidden="true">
          <RiseWords words={swapSentence(shown.previous)} motion="vt-lift" />
        </span>
      )}
      <span key={`in-${shown.run}`}>
        {shown.run ? <RiseWords words={swapSentence(shown.text, SWAP_LAG_MS)} /> : shown.text}
      </span>
    </span>
  );
}
