import type { WidgetProps } from '../types';
import { Chip } from './parts';

export function ArticleWidget({ save }: WidgetProps) {
  const excerpt = save.quote ?? save.body;
  return (
    <div className="sf-widget sf-gradient sf-article">
      <span className="sf-article-sheen" />
      <Chip label={save.kind === 'post' ? 'Post' : 'Article'} tone="glass" />
      <div className="sf-copy sf-article-copy">
        <p className="sf-title">{save.title}</p>
        {excerpt && <p className="sf-meta">{excerpt}</p>}
      </div>
    </div>
  );
}
