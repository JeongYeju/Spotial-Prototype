import type { WidgetProps } from '../types';
import { Chip } from './parts';

// 저장에 적힌 문장과 숫자(Figma 11:1482, "Data with Widget Modules" 30:13). 쪽의 내용에 따라 모양이 달라진다.
export function ShadowingWidget({ save, page }: WidgetProps) {
  // 자동으로 담긴 것과 직접 담은 것은 Spotial Saved, 가져온 것은 원래 앱을 적는다.
  const saved = save.saveMethod === 'import' ? save.sourceApp : 'Spotial Saved';
  return (
    <div className="sf-widget sf-shadowing" data-page={page?.kind}>
      {page?.kind === 'quote' && (
        <div className="sf-quote">
          <p className="sf-quote-text">{page.text}</p>
          <p className="sf-quote-by">{page.by}</p>
        </div>
      )}
      {page?.kind === 'rows' && (
        <dl>
          {page.rows.map((row, i) => (
            <div key={i} className={row.stacked ? 'sf-row sf-row-stacked' : 'sf-row'} data-done={row.done}>
              <dt>{row.label}</dt>
              {row.done === undefined ? (
                // 장소 이름은 글자, 시각·가격은 숫자 글꼴
                <dd className={row.stacked ? '' : 'sf-num'}>{row.value}</dd>
              ) : (
                <dd className="sf-check" aria-label={row.value} />
              )}
            </div>
          ))}
        </dl>
      )}
      {page?.kind === 'fact' && (
        <div className="sf-fact">
          <p className="sf-fact-label">
            {page.label} {page.lead && <span>{page.lead.toLowerCase()}</span>}
          </p>
          <p className="sf-fact-value sf-num">{page.value}</p>
          <p className="sf-fact-place">{page.place}</p>
        </div>
      )}
      <Chip label={saved} tone="outline" />
    </div>
  );
}
