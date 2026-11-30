import { useState } from 'react';
import type { Save } from './types';

// 저장 이미지. 파일이 없으면 Figma의 자리표시를 둔다(다른 이미지로 대신하지 않는다).
export function Photo({ path, className = '', label }: { path: Save['image'] | undefined; className?: string; label?: string }) {
  const [failed, setFailed] = useState(false);
  if (!path || failed) {
    return <span className={`sf-photo sf-photo-empty ${className}`}>{label && <em>{label}</em>}</span>;
  }
  return (
    <img className={`sf-photo ${className}`} src={`${import.meta.env.BASE_URL}${path}`} alt="" draggable={false} onError={() => setFailed(true)} />
  );
}
