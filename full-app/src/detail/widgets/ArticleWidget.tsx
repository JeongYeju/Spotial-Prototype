import { Photo } from '../Photo';
import type { WidgetProps } from '../types';
import { Chip, StackDots } from './parts';

export function ArticleWidget({ save, saves }: WidgetProps) {
  const excerpt = save.quote ?? save.body;
  return (
    <div className="sf-widget sf-gradient sf-article">
      <Photo path={save.image} className="sf-texture" />
      <span className="sf-article-sheen" />
      <Chip label={save.kind === 'post' ? 'Post' : 'Article'} tone="glass" />
      <StackDots count={saves.length} active={saves.indexOf(save)} />
      <div className="sf-copy sf-article-copy">
        <p className="sf-title">{save.title}</p>
        {excerpt && <p className="sf-meta">{excerpt}</p>}
      </div>
    </div>
  );
}
