import { timeRows } from '../compose';
import type { WidgetProps } from '../types';
import { Chip, StackDots } from './parts';

// 여러 저장에 적힌 시간·거리 사실을 모은 목록(Figma 11:1482).
export function ShadowingWidget({ saves }: WidgetProps) {
  const rows = timeRows(saves);
  const shown = rows.slice(0, rows.some((row) => row.stacked) ? 2 : 3);
  return (
    <div className="sf-widget sf-shadowing">
      <dl>
        {shown.map((row, i) => (
          <div key={i} className={row.stacked ? 'sf-row sf-row-stacked' : 'sf-row'}>
            <dt>{row.label}</dt>
            {/* 장소 이름은 글자, 시각·거리는 숫자 글꼴 */}
            <dd className={row.stacked ? '' : 'sf-num'}>{row.value}</dd>
          </div>
        ))}
      </dl>
      {saves.some((save) => save.saveMethod === 'spot') && <Chip label="Spotial Saved" tone="outline" />}
      <StackDots count={saves.length} active={0} dark />
    </div>
  );
}
