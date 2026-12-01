import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent } from "react";

/**
 * The student writes the text word for word. Text from outside cannot be pasted or dropped into
 * the fields the student writes in. What the student has written here can still be moved around,
 * since revising means cutting and moving one's own sentences.
 */

/** A single word or name may be pasted. Anything longer has to be typed. */
export const maxOutsidePaste = 25;

export const pasteNoticeText =
  "Här skriver du texten själv, ord för ord. Det går inte att klistra in text utifrån, men du kan flytta det du själv har skrivit.";

/** What the student last copied or cut from the writing fields, so that it can be pasted back. */
const ownClips: string[] = [];

function tidy(text: string): string {
  return text.replace(/\s+/gu, " ").trim();
}

export function rememberOwnText(text: string) {
  const clip = tidy(text);
  if (!clip) return;
  ownClips.unshift(clip);
  ownClips.length = Math.min(ownClips.length, 10);
}

/** True when the text may be inserted: it is short, or the student wrote it here. */
export function mayInsert(text: string, fieldValue: string): boolean {
  const clip = tidy(text);
  if (clip.length <= maxOutsidePaste) return true;
  if (tidy(fieldValue).includes(clip)) return true;
  return ownClips.some((own) => own.includes(clip));
}

/** Test helper. */
export function forgetOwnText() {
  ownClips.length = 0;
}

type Field = HTMLTextAreaElement | HTMLInputElement;

function selectedText(field: Field): string {
  return field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0);
}

/**
 * Handlers for a field the student writes in, and the notice to show when a paste was stopped.
 * Spread `guard` on the field and render `notice` near it.
 */
export function useOwnWriting() {
  const [notice, setNotice] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  function stop(event: { preventDefault: () => void }) {
    event.preventDefault();
    setNotice(pasteNoticeText);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNotice(null), 9_000);
  }

  const guard = {
    onCopy: (event: ClipboardEvent<Field>) => rememberOwnText(selectedText(event.currentTarget)),
    onCut: (event: ClipboardEvent<Field>) => rememberOwnText(selectedText(event.currentTarget)),
    onPaste: (event: ClipboardEvent<Field>) => {
      if (!mayInsert(event.clipboardData.getData("text"), event.currentTarget.value)) stop(event);
    },
    onDrop: (event: DragEvent<Field>) => {
      const text = event.dataTransfer.getData("text");
      // A dropped file or picture is not text the student wrote; it is quietly left out.
      if (!text) event.preventDefault();
      else if (!mayInsert(text, event.currentTarget.value)) stop(event);
    },
  };

  return { guard, notice };
}

export function PasteNotice({ text }: { text: string | null }) {
  if (!text) return null;
  return <p className="paste-notice" role="status">{text}</p>;
}
