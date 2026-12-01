import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { forgetOwnText, mayInsert, maxOutsidePaste, PasteNotice, pasteNoticeText, rememberOwnText, useOwnWriting } from "./ownWriting";

const outside = "Det finns flera skäl till att skoldagen borde börja senare, och det viktigaste är sömnen.";

function Field({ value }: { value: string }) {
  const { guard, notice } = useOwnWriting();
  return (
    <>
      <textarea aria-label="Text" defaultValue={value} {...guard} />
      <PasteNotice text={notice} />
    </>
  );
}

/** True when the paste was let through to the field. */
function paste(text: string): boolean {
  return fireEvent.paste(screen.getByRole("textbox"), { clipboardData: { getData: () => text } });
}

describe("own writing", () => {
  beforeEach(() => forgetOwnText());
  afterEach(cleanup);

  it("lets a single word through but not a longer text from outside", () => {
    expect(mayInsert("fritidsgården", "")).toBe(true);
    expect(mayInsert("x".repeat(maxOutsidePaste + 1), "")).toBe(false);
    expect(mayInsert(outside, "Jag tycker att skolan ska börja senare.")).toBe(false);
  });

  it("lets the student move what is already in the text, or was cut from it", () => {
    expect(mayInsert("skolan ska börja senare än den gör i dag", "Jag tycker att skolan ska börja\nsenare än den gör i dag.")).toBe(true);
    rememberOwnText("Ett stycke som eleven klippte ut ur sin egen text.");
    expect(mayInsert("Ett stycke som eleven klippte ut ur sin egen text.", "")).toBe(true);
  });

  it("stops a pasted text from outside and tells the student why", () => {
    render(<Field value="" />);
    expect(paste(outside)).toBe(false);
    expect(screen.getByRole("status").textContent).toBe(pasteNoticeText);
  });

  it("lets a paste of the student's own cut text through without a notice", () => {
    render(<Field value="Min egen mening som jag vill flytta till ett annat stycke." />);
    const field = screen.getByRole("textbox") as HTMLTextAreaElement;
    field.setSelectionRange(0, field.value.length);
    fireEvent.cut(field);
    fireEvent.change(field, { target: { value: "" } });
    expect(paste("Min egen mening som jag vill flytta till ett annat stycke.")).toBe(true);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("stops a dropped text from outside", () => {
    render(<Field value="" />);
    const let_through = fireEvent.drop(screen.getByRole("textbox"), { dataTransfer: { getData: () => outside } });
    expect(let_through).toBe(false);
    expect(screen.getByRole("status")).toBeTruthy();
  });
});
