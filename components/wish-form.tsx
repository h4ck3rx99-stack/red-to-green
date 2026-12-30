"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { StartResponse } from "@/lib/view";

const MAX_WISH = 500;

const DEMOS = [
  {
    name: "Bill splitter",
    url: "https://github.com/h4ck3rx99-stack/demo-bill-splitter",
    wish: "When I split a bill, everyone's shares should always add up to exactly the total.",
  },
  {
    name: "Reminder parser",
    url: "https://github.com/h4ck3rx99-stack/demo-reminder-parser",
    wish: 'A reminder like "call mum tomorrow at 9am" should work on the last day of the month instead of crashing.',
  },
  {
    name: "Recipe box, with a vague wish",
    url: "https://github.com/h4ck3rx99-stack/demo-recipe-box",
    wish: "It feels slow sometimes.",
  },
];

type Problem = Extract<StartResponse, { ok: false }>;

export function WishForm() {
  const router = useRouter();
  const [url, setUrl] = useState(DEMOS[0].url);
  const [wish, setWish] = useState(DEMOS[0].wish);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const own = useRef({ url: "", wish: "" });
  const busy = useRef(false);

  // The choice follows the fields, so editing a demo quietly makes it your own.
  const demo = DEMOS.findIndex((d) => d.url === url && d.wish === wish);

  const choose = (next: { url: string; wish: string }) => {
    if (demo === -1) own.current = { url, wish };
    setUrl(next.url);
    setWish(next.wish);
    setProblem(null);
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    if (!url.trim() || !wish.trim()) {
      setProblem({ ok: false, message: "Add a GitHub link and a wish first.", recorded: [] });
      return;
    }
    busy.current = true;
    setSending(true);
    setProblem(null);
    try {
      const response = await fetch("/api/runs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: url.trim(), wish: wish.trim() }),
      });
      const answer = (await response.json()) as StartResponse;
      if (answer.ok) {
        // Stay busy until the new page takes over, so nobody sends the same wish twice.
        router.push(`/g/${encodeURIComponent(answer.slug)}`);
        return;
      }
      setProblem({ ok: false, message: answer.message, recorded: answer.recorded ?? [] });
    } catch {
      setProblem({ ok: false, message: "Your wish didn't get through. Check your connection and try again.", recorded: [] });
    }
    busy.current = false;
    setSending(false);
  }

  return (
    <form className="wish-form" onSubmit={submit} noValidate>
      <fieldset>
        <legend>Use a demo repo</legend>
        <div className="choices">
          {DEMOS.map((d, i) => (
            <label key={d.url} className="choice">
              <input type="radio" name="demo" checked={demo === i} onChange={() => choose(d)} />
              <span>{d.name}</span>
            </label>
          ))}
          <label className="choice">
            <input type="radio" name="demo" checked={demo === -1} onChange={() => choose(own.current)} />
            <span>My own repo</span>
          </label>
        </div>
      </fieldset>

      <div className="field">
        <label htmlFor="url">GitHub link</label>
        <input
          id="url"
          type="url"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          placeholder="https://github.com/owner/repo"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="wish-text">Your wish</label>
        <textarea
          id="wish-text"
          rows={4}
          maxLength={MAX_WISH}
          placeholder="What goes wrong, and what should happen instead?"
          aria-describedby="wish-count"
          value={wish}
          onChange={(e) => setWish(e.target.value)}
        />
        <p id="wish-count" className="count">{wish.length} of {MAX_WISH} characters</p>
      </div>

      <button type="submit" className="button" aria-disabled={sending}>
        {sending ? "Sending your wish" : "Make this wish"}
      </button>

      <div role="alert">
        {problem && (
          <div className="problem">
            <p>{problem.message}</p>
            {problem.recorded.length > 0 && (
              <>
                <p>You can open one of these recorded runs instead:</p>
                <ul>
                  {problem.recorded.map((run) => (
                    <li key={run.slug}>
                      <Link href={`/g/${encodeURIComponent(run.slug)}`}>{run.wish}</Link>
                      <span>{run.repo}{run.status === "coal" ? ", ended in coal" : ""}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </div>
    </form>
  );
}
