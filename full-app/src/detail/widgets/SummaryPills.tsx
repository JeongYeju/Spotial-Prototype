type Props = {
  rows: { label: string; count: number }[];
  action?: { label: string; saveId: string } | null;
  onAction?: (saveId: string) => void;
  onScreenshots?: () => void;
};

// 구성 설명(28:416): 노란 행동 알약 아래에 종류별 개수
export function SummaryPills({ rows, action, onAction, onScreenshots }: Props) {
  return (
    <ul className="sf-summary">
      {action && (
        <li className="sf-action">
          <span className="sf-cap">{action.label}</span>
          {onAction && (
            <button type="button" className="sf-hit" aria-label={action.label} onClick={() => onAction(action.saveId)} />
          )}
        </li>
      )}
      {rows.map((row) => (
        <li key={row.label}>
          <span className="sf-cap">{row.label}</span>
          <span className="sf-cap sf-num">{row.count}</span>
          {row.label === 'Screenshots' && onScreenshots && (
            <button type="button" className="sf-hit" aria-label="Open screenshots" onClick={onScreenshots} />
          )}
        </li>
      ))}
    </ul>
  );
}
