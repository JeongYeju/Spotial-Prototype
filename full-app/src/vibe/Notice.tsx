import type { CSSProperties } from 'react';
import labelIcon from './assets/spot-label.svg';
import { riseStyle, RiseWords } from './Rise';
import { riseSentence, riseSettleMs } from './typeMotion';
import type { GuideQuery } from './types';

const PAUSE_MS = 150; // 첫 문장이 자리 잡은 뒤, 나머지가 올라오기까지
const MOVE_LEAD_MS = 150; // 마지막 글자가 다 자리 잡기 조금 전에 움직이기 시작한다
const PICK_BEATS_MS = [150, 520, 740]; // 글이 비키고 예시 질문이 "툭, 툭툭" 떠오른다
const PICK_RISE_MS = 1100;

// 첫 문장은 첫 줄에, 나머지는 둘째 줄에 놓고 한 박 뒤에 올린다.
export function noticeTiming(text: string) {
  const [first, ...others] = text.split(/(?<=[.?!])\s+/);
  const rest = others.join(' ');
  const restAt = rest ? riseSettleMs(first) + PAUSE_MS : 0;
  // 글이 다 올라오면 제자리로 올라가고, 비운 자리로 예시 질문이 떠오른다.
  const moveAt = restAt + riseSettleMs(rest || first) - MOVE_LEAD_MS;
  const suggestionAt = (index: number) => moveAt + (PICK_BEATS_MS[index] ?? index * 360);
  return { first, rest, restAt, moveAt, suggestionAt };
}

type Props = {
  text: string;
  suggestions: GuideQuery[];
  onPick: (candidate: GuideQuery) => void;
};

// 못 알아들었을 때의 안내(피그마 117:643 → 72:1034). "생각 중" 라벨이 있던 자리에서 Spot 옆에 말하고,
// 예시 질문이 있으면 글이 위의 제자리로 올라가며 말풍선을 내민다.
export function Notice({ text, suggestions, onPick }: Props) {
  const { first, rest, restAt, moveAt, suggestionAt } = noticeTiming(text);

  return (
    <div className="vt-notice" role="status">
      <div
        className="vt-notice-head"
        data-raised={suggestions.length > 0 || undefined}
        style={{ '--move-at': `${moveAt}ms` } as CSSProperties}
      >
        <img className="vt-notice-spot" src={labelIcon} alt="" />
        <p aria-hidden="true">
          <RiseWords words={riseSentence(first)} />
          {rest && (
            <>
              <br />
              <RiseWords words={riseSentence(rest, restAt)} />
            </>
          )}
        </p>
      </div>
      {/* 화면 낭독기에는 움직이는 조각 대신 전체 문장을 한 번에 준다. */}
      <span className="vt-sr-only">{text}</span>
      <div className="vt-notice-picks">
        {suggestions.map((candidate, index) => (
          <button
            key={candidate.id}
            type="button"
            className="vt-rise"
            style={riseStyle({ delay: suggestionAt(index), duration: PICK_RISE_MS })}
            onClick={() => onPick(candidate)}
          >
            <span>{candidate.en}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
