import { useEffect } from 'react';
import data from './data/olivia.json';
import { DetailRoute } from './detail/DetailRoute';
import { VibeTalk } from './vibe/VibeTalk';

function EmbeddedVibe() {
  useEffect(() => {
    const prevHtmlBg = document.documentElement.style.background;
    const prevBodyBg = document.body.style.background;
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    return () => {
      document.documentElement.style.background = prevHtmlBg;
      document.body.style.background = prevBodyBg;
    };
  }, []);

  const notifyClose = () => {
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'spotial-vibe-close' }, '*');
    }
  };

  return (
    <main
      style={{ background: 'transparent' }}
      onClickCapture={(event) => {
        if (!(event.target as Element).closest('.vt-close')) return;
        event.stopPropagation();
        notifyClose();
      }}
    >
      <VibeTalk
        context={data.entryContexts.maps.context}
        candidates={data.guideQueries}
        onMatch={(result) => {
          if (window.parent !== window) {
            window.parent.postMessage({ type: 'spotial-vibe-match', cardId: result.cardId }, '*');
          }
        }}
        onCancel={notifyClose}
      />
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
