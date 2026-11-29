import { noteCopy } from '../saves';
import type { WidgetProps } from '../types';
import { Chip } from './parts';

export function NoteWidget({ save }: WidgetProps) {
  const { chip, quote, from } = noteCopy(save);
  return (
    <div className="sf-widget sf-gradient sf-note">
      <Chip label={chip} />
      <div className="sf-note-body">
        {quote && <p className="sf-note-quote">{quote}</p>}
        <p className="sf-note-from">{from}</p>
      </div>
    </div>
  );
}
