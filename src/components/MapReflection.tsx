import { useId, useState, type FormEvent } from "react";
import EddaFeedback from "./EddaFeedback";
import { levelNames, mapSkills, readyLevel } from "./ProgressMap";
import type { ExitTicketStep } from "../data/lessons";
import { submitCheckIn, type CheckInFeedback, type LearningContext, type MapPart, type MapSkill } from "../lib/coachApi";
import { PasteNotice, useOwnWriting } from "../lib/ownWriting";

export const mapReflectionTitle = "Läs av din skrivkarta";
export const mapReflectionQuestion =
  "Titta på din skrivkarta. Vad visar den att du har fått till i din text, och vilken del vill du arbeta med härnäst? Förklara varför.";

/** Words that show which part of the text the student is talking about. */
const skillWords: Record<MapSkill, RegExp> = {
  structure: /struktur|inledning|rubrik|\btes|avslutning/u,
  reasoning: /resonemang|argument|skäl/u,
  cohesion: /textbindning|samband/u,
  sentence: /mening/u,
  language: /språk|stavning|skiljetecken|komma|ordval/u,
};

/**
 * The part to offer practice on: of the parts the student names, the least developed one; if the
 * student names none, the least developed part that is not yet green.
 */
export function partToPractise(answer: string, parts: MapPart[] | null): MapSkill | null {
  const words = answer.toLocaleLowerCase("sv");
  const byLevel = [...(parts ?? [])].sort((a, b) => a.level - b.level);
  const named = byLevel.find((part) => part.level < 3 && skillWords[part.skill].test(words));
  return (named ?? byLevel.find((part) => part.level < readyLevel))?.skill ?? null;
}

type Props = {
  /** The chapter's own self-assessment question, asked when there is no map to read yet. */
  step: ExitTicketStep;
  /** Edda's reading of the student's text, or null when she has not read it. */
  parts: MapPart[] | null;
  priorEvidence: LearningContext["priorEvidence"];
  /** The student goes straight from their own choice to practising that part. */
  onPractice?: (skill: MapSkill) => void;
};

/**
 * The chapter's last question, under the writing map: the student reads their own result and says
 * what to work on next. Edda answers the student's analysis; she does not make it for them.
 */
export default function MapReflection({ step, parts, priorEvidence, onPractice }: Props) {
  const ownWriting = useOwnWriting();
  const answerId = useId();
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<CheckInFeedback | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const hasMap = parts !== null && parts.length > 0;
  const chosen = hasMap ? partToPractise(answer, parts) : null;
  const title = hasMap ? mapReflectionTitle : step.title;
  const question = hasMap ? mapReflectionQuestion : step.question;
  const focus = hasMap
    ? `elevens egen analys av sin skrivkarta och val av utvecklingsområde. Kartan visar: ${parts.map((part) => `${mapSkills.find(({ skill }) => skill === part.skill)?.label ?? part.skill} ${levelNames[part.level] ?? ""}`).join(", ")}`.slice(0, 300)
    : step.focus;

  async function submitAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRequestError(null);
    setFeedback(null);
    setIsSubmitting(true);
    try {
      const result = await submitCheckIn({
        mode: "text",
        question,
        answer: answer.trim(),
        focus,
        learningContext: { attempt: attempt + 1, supportLevel: attempt > 0 ? 1 : 0, priorEvidence },
      });
      setAttempt(attempt + 1);
      setFeedback(result);
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : "AI-återkopplingen misslyckades. Försök igen.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="check-in map-reflection" onSubmit={submitAnswer}>
      <h3 className="exit-ticket-title">{title}</h3>
      <p className="check-in-question">{question}</p>
      <label className="check-in-answer-label" htmlFor={answerId}>Din reflektion</label>
      <textarea
        className="check-in-answer"
        id={answerId}
        {...ownWriting.guard}
        maxLength={2_000}
        onChange={(event) => {
          setAnswer(event.target.value);
          setFeedback(null);
          setRequestError(null);
        }}
        placeholder={hasMap ? "Jag har fått till ... Härnäst vill jag arbeta med ... eftersom ..." : step.placeholder}
        rows={3}
        value={answer}
      />
      <PasteNotice text={ownWriting.notice} />
      {requestError && <p className="check-in-error" role="alert">{requestError}</p>}
      {feedback && <EddaFeedback feedback={feedback} />}
      {feedback && onPractice && chosen && (
        <div className="check-in-actions">
          <button className="primary-button" onClick={() => onPractice(chosen)} type="button">
            {`Träna på ${mapSkills.find(({ skill }) => skill === chosen)?.label.toLocaleLowerCase("sv")} nu`}
          </button>
        </div>
      )}
      {!feedback && (
        <div className="check-in-actions">
          <button className="primary-button check-in-submit" disabled={isSubmitting || answer.trim().length < 2} type="submit">
            {isSubmitting ? "Edda läser …" : "Svara"}
          </button>
        </div>
      )}
    </form>
  );
}
