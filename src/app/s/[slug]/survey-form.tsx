"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { formatNumber, parseNumber } from "@/lib/number";
import { browserSupabase } from "@/lib/supabase/client";
import type { AnswerValue, Question } from "@/lib/types";

/** Unanswered questions are left out; the database decides what is valid. */
function readAnswers(data: FormData, questions: Question[]) {
  const answers: Record<string, AnswerValue> = {};
  for (const { id, type } of questions) {
    const values = data.getAll(id).map(String).filter((v) => v.trim() !== "");
    if (values.length === 0) continue;
    if (type === "checkbox") answers[id] = values;
    else if (type === "scale") answers[id] = Number(values[0]);
    // An unreadable number is sent as typed, so the database rejects it.
    else if (type === "number") answers[id] = parseNumber(values[0]) ?? values[0];
    else answers[id] = values[0];
  }
  return answers;
}

const scrollBehavior = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

const noSubscribe = () => () => {};

// Safari private mode throws on storage access; treat that as "not answered".
function storage(run: (s: Storage) => void) {
  try {
    run(localStorage);
  } catch {}
}

export function SurveyForm({ slug, questions, preview = false }: { slug: string; questions: Question[]; preview?: boolean }) {
  const [state, setState] = useState<"editing" | "sending" | "sent">("editing");
  const key = `buwara:answered:${slug}`;
  const answeredBefore = useSyncExternalStore(
    noSubscribe,
    () => {
      let found = false;
      if (preview) return found;
      storage((s) => (found = s.getItem(key) !== null));
      return found;
    },
    () => false,
  );
  const [error, setError] = useState("");
  const [answered, setAnswered] = useState(0);
  const thanks = useRef<HTMLDivElement>(null);
  const errorLine = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (state !== "sent") return;
    thanks.current?.scrollIntoView({ block: "center", behavior: scrollBehavior() });
    thanks.current?.focus({ preventScroll: true });
  }, [state]);
  useEffect(() => {
    if (error) errorLine.current?.scrollIntoView({ block: "center", behavior: scrollBehavior() });
  }, [error]);

  // onSubmit rather than a form action, so a rejected answer never clears the form.
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError("");
    if (preview) return setState("sent");
    setState("sending");
    const { error } = await browserSupabase().rpc("submit_response", {
      p_slug: slug,
      p_name: String(data.get("name") ?? ""),
      p_answers: readAnswers(data, questions),
    });
    if (error) setError(error.message);
    else storage((s) => s.setItem(key, new Date().toISOString()));
    setState(error ? "editing" : "sent");
  }

  if (state === "sent" || answeredBefore) {
    const message = preview
      ? "Preview: these answers were not saved."
      : state === "sent"
        ? "Thank you. Your answers have been saved."
        : "You have already answered this survey. Thank you.";
    return (
      <div ref={thanks} tabIndex={-1} className="notice thanks" role="status">
        <Image src="/compass.png" alt="" width={56} height={56} />
        <p>{message}</p>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      onChange={(event) => setAnswered(Object.keys(readAnswers(new FormData(event.currentTarget), questions)).length)}
      className="stack survey"
    >
      <div className="progress">
        <p aria-live="polite">
          {answered} of {questions.length} answered
        </p>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${(answered / questions.length) * 100}%` }} />
        </div>
      </div>
      <p className="hint">Questions marked optional can be skipped.</p>
      {questions.map((question) => (
        <fieldset key={question.id}>
          <legend>
            {question.prompt}
            {!question.required && <span className="hint"> (optional)</span>}
          </legend>
          <Answer question={question} />
        </fieldset>
      ))}
      <fieldset className="about">
        <legend>Your name</legend>
        <input name="name" maxLength={100} autoComplete="name" aria-label="Your name (optional)" />
        <p className="hint">Optional. Leave it blank to stay anonymous.</p>
      </fieldset>
      {error && (
        <p ref={errorLine} className="error" role="alert">
          {error}
        </p>
      )}
      <button disabled={state === "sending"} aria-busy={state === "sending"}>{state === "sending" ? "Sending…" : "Send answers"}</button>
    </form>
  );
}

function Answer({ question: { id, type, options, required, prompt } }: { question: Question }) {
  switch (type) {
    case "choice":
    case "checkbox":
      return options.map((option) => (
        <label key={option} className="option">
          {/* A required checkbox group cannot be expressed in HTML; the database checks it. */}
          <input
            type={type === "choice" ? "radio" : "checkbox"}
            name={id}
            value={option}
            required={required && type === "choice"}
          />
          {option}
        </label>
      ));
    case "scale":
      return (
        <div className="scale-wrap">
          <div className="scale">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n}>
                <input type="radio" name={id} value={n} required={required} />
                {n}
              </label>
            ))}
          </div>
          <div className="scale-ends hint">
            <span>Lowest</span>
            <span>Highest</span>
          </div>
        </div>
      );
    case "number":
      return <NumberAnswer name={id} required={required} label={prompt} />;
    case "text":
      return <textarea name={id} rows={3} maxLength={2000} required={required} aria-label={prompt} />;
  }
}

// Not type="number": browsers read "25.000" there as 25.
function NumberAnswer({ name, required, label }: { name: string; required: boolean; label: string }) {
  const [text, setText] = useState("");
  const value = parseNumber(text);
  return (
    <>
      <input
        name={name}
        inputMode="decimal"
        autoComplete="off"
        required={required}
        aria-label={label}
        value={text}
        onChange={(event) => {
          const next = event.target.value;
          const unreadable = next.trim() !== "" && parseNumber(next) === null;
          event.target.setCustomValidity(unreadable ? "Write a number like 25000, 25.000 or 25,5." : "");
          setText(next);
        }}
      />
      <span className="hint" aria-live="polite">
        {value !== null
          ? `Read as ${formatNumber(value)}`
          : text.trim() && "Use a dot for thousands and a comma for decimals, for example 25.000 or 25,5."}
      </span>
    </>
  );
}
