import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import data from './data/olivia.json';
import { DetailRoute } from './detail/DetailRoute';
import { VIBE_EXIT_MS, VIBE_GLOW_MS } from './detail/vibeTransition';
import { VibeTalk } from './vibe/VibeTalk';

function EmbeddedVibe() {
  const [leaving, setLeaving] = useState(false);
  const left = useRef(false);

  // 첫 프레임부터 투명해야 뒤의 Feed가 물러나는 것이 보인다.
  useLayoutEffect(() => {
    const prevHtmlBg = document.documentElement.style.background;
    const prevBodyBg = document.body.style.background;
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    return () => {
      document.documentElement.style.background = prevHtmlBg;
      document.body.style.background = prevBodyBg;
    };
  }, []);

  // 걷히는 모션을 먼저 보여 주고, 다 걷힌 뒤에 Feed가 창을 닫는다. Feed의 모듈은 걷히기 시작할 때 돌아온다.
  const leave = (message: object) => {
    if (left.current || window.parent === window) return;
    left.current = true;
    setLeaving(true);
    window.parent.postMessage({ type: 'spotial-vibe-closing' }, '*');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(() => window.parent.postMessage(message, '*'), still ? 0 : VIBE_EXIT_MS);
  };
  const close = () => leave({ type: 'spotial-vibe-close' });

  return (
    <main style={{ background: 'transparent' }}>
      {/* Full과 같은 감싸개(.sf-vibe): 바탕이 서서히 어두워지고 테두리 빛이 들어온다. */}
      <div
        className="sf-vibe"
        data-leaving={leaving || undefined}
        style={{ '--vibe-enter': `${VIBE_GLOW_MS}ms`, '--vibe-exit': `${VIBE_EXIT_MS}ms` } as CSSProperties}
        // 닫기를 누르면 바이브토크가 처음 화면으로 되돌아가기 전에, 보이는 모습 그대로 걷어 낸다.
        onClickCapture={(event) => {
          if (!(event.target as Element).closest('.vt-close')) return;
          event.stopPropagation();
          close();
        }}
      >
        <VibeTalk
          context={data.entryContexts.maps.context}
          candidates={data.guideQueries}
          onMatch={(result) => leave({ type: 'spotial-vibe-match', cardId: result.cardId })}
          onCancel={close}
        />
      </div>
    </main>
  );
}

// 화면은 하나다. 바이브토크는 Spotlight 위에 열리고, 주소는 처음 모습만 정한다(detail/entry.ts).
// 단, feed.html에서 #/vibe 오버레이 iframe으로 연 경우에는 뒤의 Feed를 유지하기 위해 바이브토크만 띄운다.
export function App() {
  const hashPath = window.location.hash.replace(/^#/, '').split('?')[0].replace(/\/+$/, '');
  if (window.parent !== window && hashPath === '/vibe') {
    return <EmbeddedVibe />;
  }
  return <DetailRoute />;
}
