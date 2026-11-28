import { useEffect, useState, type CSSProperties } from 'react';
import { SwapText } from '../vibe/Rise';
import markIcon from '../vibe/assets/spot-mark.svg';
import { themeVars } from './theme';

type Props = {
  placeholder: string;
  wide: boolean; // Full은 왼쪽 핸들 때문에 8 짧고(317), 상세 화면은 325
  morphMs: number; // 폭이 바뀌는 시간(화면 전환과 같게)
  theme: string;
  onSubmit: (text: string) => void;
  onOpenVibe: () => void;
};

// 모든 화면이 함께 쓰는 하단 입력 행(Figma 72:1068). 화면이 바뀌면 폭이 이어지고 안내 문구가 갈아 올라온다.
export function InputRow({ placeholder, wide, morphMs, theme, onSubmit, onOpenVibe }: Props) {
  const [draft, setDraft] = useState('');
  useEffect(() => setDraft(''), [placeholder]);

  return (
    <div className="sf-bar" style={{ ...themeVars(theme), '--morph': `${morphMs}ms` } as CSSProperties}>
      <form
        className="sf-input"
        data-wide={wide || undefined}
        onSubmit={(event) => {
          event.preventDefault();
          const text = draft.trim();
          if (!text) return;
          onSubmit(text);
          setDraft('');
        }}
      >
        <label className="sf-field">
          <input
            value={draft}
            aria-label={placeholder}
            enterKeyHint="send"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              // 한글 조합 중의 Enter는 글자 확정이므로 보내지 않는다.
              if (event.key === 'Enter' && event.nativeEvent.isComposing) event.preventDefault();
            }}
          />
          {/* 글자의 대문자 높이를 Figma 좌표에 맞추려고 입력창의 placeholder 대신 쓴다. */}
          {!draft && (
            <span className="sf-placeholder" aria-hidden="true">
              <SwapText text={placeholder} />
            </span>
          )}
        </label>
        <button type="button" aria-label="Rearrange by voice" onClick={onOpenVibe}>
          <img src={markIcon} alt="" />
        </button>
      </form>
    </div>
  );
}
