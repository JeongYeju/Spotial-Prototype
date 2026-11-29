import type { CSSProperties } from 'react';
import { Photo } from '../Photo';
import type { WidgetProps } from '../types';
import { Chip } from './parts';

// 원 묶음(28:401): 상품 그림을 겹친 원으로 놓고, 지금 쪽의 것을 맨 앞에 둔다. 넘기면 앞의 원이 바뀐다.
export function CircleWidget({ save, saves }: WidgetProps) {
  const others = saves.filter((it) => it.id !== save.id).slice(0, 2);
  const stack = [...others, save];
  return (
    <div className="sf-widget sf-gradient sf-circle">
      {stack.map((it, i) => (
        <span key={it.id} className="sf-orb" style={{ '--n': i + 3 - stack.length } as CSSProperties}>
          <Photo path={it.image} />
        </span>
      ))}
      <Chip label={save.sourceApp} />
    </div>
  );
}
