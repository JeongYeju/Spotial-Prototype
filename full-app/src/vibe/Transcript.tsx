import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Span } from './chips';
import { riseStyle } from './Rise';
import { queryStep, riseSentence, WORD_RISE_MS, WORD_STEP_MS, type Part } from './typeMotion';

// 받아쓴 말이 한꺼번에 많이 들어와도 이 시간 안에는 다 출발한다.
const STAGGER_LIMIT_MS = 600;

// 길어지면 방금 들어온 줄이 보이도록 아래를 따라간다.
type ScrollerProps = { label: string; className: string; children: ReactNode; extra?: ReactNode };

function Scroller({ label, className, children, extra }: ScrollerProps) {
  const box = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    element.scrollTop = element.scrollHeight;
    element.toggleAttribute('data-scrolled', element.scrollTop > 0);
  });

  return (
    <div ref={box} className={className}>
      <p aria-hidden="true">{children}</p>
      {/* 화면 낭독기에는 움직이는 조각 대신 전체 문장을 한 번에 준다. */}
      <p className="vt-sr-only" aria-live="polite">
        {label}
      </p>
      {extra}
    </div>
  );
}

// 받아쓰기와 입력한 문장. 새로 들어온 단어만 아래에서 올라온다.
// 말하는 중에는 마지막 단어를 알 수 없으므로 단어 박자만 쓴다.
export function SpokenText({ text, leaving }: { text: string; leaving: boolean }) {
  const words = text.split(/\s+/).filter(Boolean);
  // 한 번 정한 지연은 바꾸지 않는다. 바꾸면 이미 나온 단어가 다시 움직인다.
  const delays = useRef<number[]>([]);
  const added = words.length - delays.current.length;
  if (added > 0) {
    const step = Math.min(WORD_STEP_MS, STAGGER_LIMIT_MS / added);
    for (let i = 0; i < added; i += 1) delays.current.push(i * step);
  }

  return (
    <Scroller label={text} className={leaving ? 'vt-text vt-text-leaving' : 'vt-text'}>
      {words.map((word, index) => (
        // 중간 전사는 단어 내용이 고쳐지므로 자리(index)를 key로 쓴다.
        <span key={index}>
          <span className="vt-rise vt-word" style={riseStyle({ delay: delays.current[index], duration: WORD_RISE_MS })}>
            {word}
          </span>{' '}
        </span>
      ))}
    </Scroller>
  );
}

// 글자 위치마다 어느 조각과 함께 올라오는지. 마지막 단어만 글자마다 조각이 다르다.
function partsByPosition(text: string) {
  const sentence = riseSentence(text, 0, queryStep(text));
  const at: Part[] = [];
  Array.from(text.matchAll(/\S+/g)).forEach((match, word) => {
    const parts = sentence[word];
    for (let i = 0; i < match[0].length; i += 1) at[match.index + i] = parts[parts.length > 1 ? i : 0];
  });
  return at;
}

type Piece = { start: number; end: number; chip: number | null };

// 띄어쓰기에서만 나눈 덩어리. 칩 안의 띄어쓰기는 나누지 않고, 칩에 붙은 문장부호는 같은 덩어리다.
function clusters(text: string, spans: Span[]) {
  const result: Piece[][] = [[]];
  const plain = (from: number, to: number) => {
    let at = from;
    text
      .slice(from, to)
      .split(/(\s+)/)
      .forEach((part) => {
        if (/^\s+$/.test(part)) result.push([]);
        else if (part) result.at(-1)!.push({ start: at, end: at + part.length, chip: null });
        at += part.length;
      });
  };
  let at = 0;
  spans.forEach((span, order) => {
    plain(at, span.start);
    result.at(-1)!.push({ ...span, chip: order });
    at = span.end;
  });
  plain(at, text.length);
  return result.filter((cluster) => cluster.length > 0);
}

// 영어 질의. 타이포 모션 규칙대로 올라오고, 지정한 구간은 차례로 칩이 된다.
// 칩이 생기며 자리가 벌어져도 단어가 다른 줄로 튀지 않도록, 칩이 모두 생긴 모습에서 줄바꿈 위치를 미리 잰다.
// 칩이 다 생기면(settled) 나머지 글은 옅어지고 칩만 남는다(피그마 46:941).
type QueryProps = { text: string; spans: Span[]; chips: number; settled: boolean };

const DIM_TOP = 0.14; // 남는 글의 진하기. 위에서 아래로 조금 짙어진다.
const DIM_BOTTOM = 0.5;

export function QueryText({ text, spans, chips, settled }: QueryProps) {
  const timing = partsByPosition(text);
  const groups = clusters(text, spans);
  const measure = useRef<HTMLParagraphElement>(null);
  const [breaks, setBreaks] = useState('');

  useLayoutEffect(() => {
    const update = () => {
      const tops = Array.from(measure.current?.children ?? [], (child) => (child as HTMLElement).offsetTop);
      // 줄이 바뀌는 덩어리의 번호. 문자열이라 값이 같으면 다시 그리지 않는다.
      setBreaks(tops.flatMap((top, i) => (i > 0 && top > tops[i - 1] + 4 ? [i] : [])).join(','));
    };
    update();
    // 글꼴이 늦게 도착하면 폭이 달라지므로 다시 잰다.
    document.fonts.ready.then(update);
  }, [text]);

  const shown = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (!settled) return;
    const plain = Array.from(shown.current?.parentElement?.querySelectorAll<HTMLElement>('.vt-plain') ?? []);
    const height = Math.max(1, ...plain.map((element) => element.offsetTop));
    plain.forEach((element) => {
      element.style.setProperty('--dim', String(DIM_TOP + (DIM_BOTTOM - DIM_TOP) * (element.offsetTop / height)));
    });
  }, [settled]);

  // 같이 올라오는 글자는 한 span으로 묶는다.
  const typed = (piece: Piece) => {
    const runs: { from: number; to: number }[] = [];
    for (let at = piece.start; at < piece.end; at += 1) {
      const last = runs.at(-1);
      if (last && timing[at] === timing[last.from]) last.to = at + 1;
      else runs.push({ from: at, to: at + 1 });
    }
    return runs.map(({ from, to }) =>
      // 띄어쓰기를 inline-block으로 감싸면 폭이 사라지므로 그대로 둔다.
      timing[from] ? (
        <span key={from} className="vt-rise" style={riseStyle(timing[from])}>
          {text.slice(from, to)}
        </span>
      ) : (
        text.slice(from, to)
      ),
    );
  };

  const render = (isOn: (order: number) => boolean) => (cluster: Piece[]) => (
    <span className="vt-nowrap">
      {cluster.map((piece) =>
        piece.chip === null ? (
          <span key={piece.start} className="vt-plain">
            {typed(piece)}
          </span>
        ) : (
          <mark
            key={piece.start}
            className={`vt-chip vt-chip-${Math.min(piece.chip, 3) + 1}${isOn(piece.chip) ? ' vt-chip-on' : ''}`}
          >
            {typed(piece)}
          </mark>
        ),
      )}
    </span>
  );

  const breakAt = new Set(breaks.split(',').map(Number));
  const visible = render((order) => order < chips);
  const final = render(() => true);

  return (
    <Scroller
      label={text}
      className={settled ? 'vt-text vt-text-settled' : 'vt-text'}
      extra={
        <p ref={measure} className="vt-measure" aria-hidden="true">
          {groups.map((cluster, i) => (
            <Fragment key={i}>
              {final(cluster)}{' '}
            </Fragment>
          ))}
        </p>
      }
    >
      <span ref={shown} />
      {groups.map((cluster, i) => (
        <Fragment key={i}>
          {i > 0 && (breakAt.has(i) ? <br /> : ' ')}
          {visible(cluster)}
        </Fragment>
      ))}
    </Scroller>
  );
}
