import { describe, it, expect } from "vitest";
import { noteDraft } from "../index";
import { MAX_NOTE_LENGTH } from "~/lib/notes";

describe("noteDraft", () => {
  it("cannot save an empty box when there is no note yet", () => {
    expect(noteDraft("", null)).toEqual({
      length: 0,
      maxLength: MAX_NOTE_LENGTH,
      tooLong: false,
      empty: true,
      unsaved: false,
      canSave: false,
    });
  });

  it("treats whitespace alone as empty", () => {
    const draft = noteDraft("   \n ", null);
    expect(draft.empty).toBe(true);
    expect(draft.length).toBe(0);
    expect(draft.canSave).toBe(false);
  });

  it("can save new text on a lesson with no note", () => {
    const draft = noteDraft("Generics are like function arguments", null);
    expect(draft.unsaved).toBe(true);
    expect(draft.canSave).toBe(true);
    expect(draft.length).toBe(36);
  });

  it("has nothing to save when the box matches the saved note", () => {
    const draft = noteDraft("Remember strict mode", "Remember strict mode");
    expect(draft.unsaved).toBe(false);
    expect(draft.canSave).toBe(false);
  });

  it("ignores surrounding whitespace when comparing with the saved note", () => {
    expect(
      noteDraft("  Remember strict mode\n", "Remember strict mode")
    ).toMatchObject({ unsaved: false, canSave: false, length: 20 });
  });

  it("can save an edit to the saved note", () => {
    expect(
      noteDraft("Remember strict mode!", "Remember strict mode")
    ).toMatchObject({ unsaved: true, canSave: true });
  });

  it("flags clearing a saved note as unsaved, but cannot save it", () => {
    expect(noteDraft("", "Remember strict mode")).toMatchObject({
      empty: true,
      unsaved: true,
      canSave: false,
    });
  });

  it("accepts a note at exactly the limit", () => {
    expect(noteDraft("a".repeat(MAX_NOTE_LENGTH), null)).toMatchObject({
      tooLong: false,
      canSave: true,
    });
  });

  it("refuses a note one character over the limit", () => {
    expect(noteDraft("a".repeat(MAX_NOTE_LENGTH + 1), null)).toMatchObject({
      length: MAX_NOTE_LENGTH + 1,
      tooLong: true,
      canSave: false,
    });
  });
});
