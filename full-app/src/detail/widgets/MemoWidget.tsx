import { memoLines } from '../saves';
import type { WidgetProps } from '../types';

// 점 목록 메모(30:13 "Sydney food list"). 어두운 카드에 제목과 적어 둔 줄.
export function MemoWidget({ save }: WidgetProps) {
  return (
    <div className="sf-widget sf-memo">
      <p className="sf-memo-title">{save.title}</p>
      <ul>
        {memoLines(save).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  );
}
