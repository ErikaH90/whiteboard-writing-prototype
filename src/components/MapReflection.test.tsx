import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lessons } from "../data/lessons";
import type { MapPart } from "../lib/coachApi";
import MapReflection, { mapReflectionQuestion, mapReflectionTitle, partToPractise } from "./MapReflection";

const step = lessons[0].exitTicket!.find((item) => item.afterMap)!;

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ kind: "on_track", feedback: "Du läser av kartan själv.", next: "same" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("reflection under the writing map", () => {
  it("asks the student to read the map and tells Edda what the map shows", async () => {
    const user = userEvent.setup();
    const parts = [{ skill: "structure", level: 2 }, { skill: "reasoning", level: 1 }] as MapPart[];
    const onPractice = vi.fn();
    render(<MapReflection onPractice={onPractice} parts={parts} priorEvidence={[]} step={step} />);

    expect(screen.getByRole("heading", { name: mapReflectionTitle })).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "Din reflektion" }), "Strukturen sitter. Jag vill utveckla mina skäl.");
    expect(fetch).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Svara" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Du läser av kartan själv.");
    const request = JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body)) as { question: string; focus: string };
    expect(request.question).toBe(mapReflectionQuestion);
    expect(request.focus).toContain("Struktur utvecklad, Resonemang grundläggande");

    // The student's own choice leads straight to practising that part.
    await user.click(screen.getByRole("button", { name: "Träna på resonemang nu" }));
    expect(onPractice).toHaveBeenCalledWith("reasoning");
  });

  it("offers the part the student names, or else the least developed one that is not green", () => {
    const parts = [{ skill: "structure", level: 1 }, { skill: "reasoning", level: 2 }, { skill: "cohesion", level: 0 }] as MapPart[];
    expect(partToPractise("Jag vill arbeta med mina argument.", parts)).toBe("reasoning");
    expect(partToPractise("Jag vet inte.", parts)).toBe("cohesion");
    expect(partToPractise("Jag vet inte.", [{ skill: "structure", level: 2 }] as MapPart[])).toBeNull();
  });

  it("asks the chapter's own question when Edda has not read the text", () => {
    render(<MapReflection parts={null} priorEvidence={[]} step={step} />);
    expect(screen.getByRole("heading", { name: step.title })).toBeInTheDocument();
    expect(screen.getByText(step.question)).toBeInTheDocument();
  });
});
