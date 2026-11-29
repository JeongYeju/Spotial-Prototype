import { dateParts } from '../compose';
import type { WidgetProps } from '../types';
import { Chip } from './parts';

const LABELS: Record<string, string> = { message: 'Message', voice: 'Voice memo', todo: 'Checklist' };

export function NoteWidget({ save }: WidgetProps) {
  const text = save.quote ? `“${save.quote}”` : save.body;
  const date = dateParts(save.savedAt);
  return (
    <div className="sf-widget sf-gradient sf-note">
      <Chip label={LABELS[save.kind] ?? 'Your note'} />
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
