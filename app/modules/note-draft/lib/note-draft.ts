import { MAX_NOTE_LENGTH } from "~/lib/notes";

export type NoteDraft = {
  length: number;
  maxLength: number;
  tooLong: boolean;
  empty: boolean;
  /** The draft says something the saved Note does not. */
  unsaved: boolean;
  canSave: boolean;
};

export function readNoteDraft(draft: string, saved: string | null): NoteDraft {
  // The server trims before it stores, so surrounding whitespace in the box is
  // not a change.
  const trimmed = draft.trim();
  const length = trimmed.length;
  const tooLong = length > MAX_NOTE_LENGTH;
  const empty = length === 0;
  const unsaved = trimmed !== (saved ?? "");

  return {
    length,
    maxLength: MAX_NOTE_LENGTH,
    tooLong,
    empty,
    unsaved,
    canSave: unsaved && !empty && !tooLong,
  };
}
