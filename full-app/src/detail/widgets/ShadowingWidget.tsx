import type { WidgetProps } from '../types';
import { Chip } from './parts';

// 초록 카드(Figma 11:1482, "Data with Widget Modules" 30:13): 옮겨 적은 문장이나 값의 목록.
export function ShadowingWidget({ page }: WidgetProps) {
  return (
    <div className="sf-widget sf-shadowing">
      {page?.kind === 'quote' && (
        <div className="sf-quote">
          <p className="sf-quote-text">{page.text}</p>
          <p className="sf-quote-by">{page.by}</p>
        </div>
      )}
      {page?.kind === 'rows' && (
        <dl>
          {page.rows.map((row, i) => (
            <div key={i} className="sf-row">
              <dt>{row.label}</dt>
              {/* 시각·가격·상태는 숫자 글꼴 */}
              <dd className="sf-num">{row.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <Chip label="Spotial Saved" tone="outline" />
    </div>
  );
}
