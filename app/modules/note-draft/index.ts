import { readNoteDraft, type NoteDraft } from "./lib/note-draft";

export type { NoteDraft };

/**
 * What the Lesson page's note editor shows for the text in the box: the
 * character count against the limit, whether there is anything unsaved, and
 * whether Save is worth pressing. `saved` is the stored Note body, or null when
 * the Student has not written one.
 */
export function noteDraft(draft: string, saved: string | null): NoteDraft {
  return readNoteDraft(draft, saved);
}
