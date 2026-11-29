import { articleCopy } from '../saves';
import type { WidgetProps } from '../types';
import { Chip } from './parts';

export function ArticleWidget({ save }: WidgetProps) {
  const { chip, excerpt } = articleCopy(save);
  return (
    <div className="sf-widget sf-gradient sf-article">
      <span className="sf-article-sheen" />
      <Chip label={chip} tone="glass" />
      <div className="sf-copy sf-article-copy">
        <p className="sf-title">{save.title}</p>
        {excerpt && <p className="sf-meta">{excerpt}</p>}
      </div>
    </div>
  );
}
