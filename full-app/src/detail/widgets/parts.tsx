// 위젯들이 함께 쓰는 조각.
export function Chip({ label, tone = 'dark' }: { label: string; tone?: 'dark' | 'glass' | 'outline' }) {
  return (
    <span className={`sf-chip sf-chip-${tone}`}>
      <span className="sf-cap">{label}</span>
    </span>
  );
}

// 같은 묶음의 저장 개수(최대 5개). 지금 보이는 저장의 자리가 진하다.
export function StackDots({ count, active, dark = false }: { count: number; active: number; dark?: boolean }) {
  if (count < 2) return null;
  const shown = Math.min(count, 5);
  return (
    <span className={dark ? 'sf-dots sf-dots-dark' : 'sf-dots'} aria-label={`${count} saves`}>
      {Array.from({ length: shown }, (_, i) => (
        <i key={i} data-on={i === Math.min(Math.max(active, 0), shown - 1) || undefined} />
      ))}
    </span>
  );
}
