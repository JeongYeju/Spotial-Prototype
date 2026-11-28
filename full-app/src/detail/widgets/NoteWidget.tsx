import { dateParts } from '../compose';
import { Photo } from '../Photo';
import type { WidgetProps } from '../types';
import { Chip, StackDots } from './parts';

const LABELS: Record<string, string> = { message: 'Message', voice: 'Voice memo', todo: 'Checklist' };

export function NoteWidget({ save, saves }: WidgetProps) {
  const text = save.quote ? `“${save.quote}”` : save.body;
  const date = dateParts(save.savedAt);
  return (
    <div className="sf-widget sf-gradient sf-note">
      <Photo path={save.image} className="sf-texture" />
      <Chip label={LABELS[save.kind] ?? 'Your note'} />
      <StackDots count={saves.length} active={saves.indexOf(save)} dark />
      <div className="sf-note-body">
        {text && <p className="sf-note-quote">{text}</p>}
        {date && (
          <p className="sf-note-from">
            — saved from {save.sourceApp},{' '}
            <span className="sf-nowrap">
              {date.month} {date.day}
            </span>
          </p>
        )}
      </div>
    </div>
  );
}
