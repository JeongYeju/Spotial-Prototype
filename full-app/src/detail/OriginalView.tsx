import { RiseText } from '../vibe/Rise';
import { Photo } from './Photo';
import { themeVars } from './theme';
import type { Save } from './types';
import './SpotlightFull.css';

type Props = { save: Save; theme: string; closing?: boolean };

// 원본 소스: 저장했던 앱 화면을 화면 가득 다시 본다. Source View의 카드가 화면 크기로 펼쳐진다.
export function OriginalView({ save, theme, closing = false }: Props) {
  // 앱 화면 캡처는 아직 데이터에 없다. 없으면 회색 자리표시이며, 콘텐츠 이미지로 채우지 않는다.
  const captures = save as Save & { appScreenAssetId?: string; savedScreenAssetId?: string };
  const capture = captures.appScreenAssetId ?? captures.savedScreenAssetId;

  return (
    <div
      className={closing ? 'sf sf-original sf-original-closing' : 'sf sf-original'}
      style={themeVars(theme)}
      role="dialog"
      aria-label={`${save.sourceApp} screen`}
    >
      <Photo path={capture} className="sf-original-shot" />
      {!capture && (
        <p className="sf-original-none">
          <RiseText text="App screen not available" />
        </p>
      )}
    </div>
  );
}
