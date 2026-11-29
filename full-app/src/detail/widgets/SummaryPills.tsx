type Props = { rows: { label: string; count: number }[]; onScreenshots?: () => void };

export function SummaryPills({ rows, onScreenshots }: Props) {
  return (
    <ul className="sf-summary">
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
