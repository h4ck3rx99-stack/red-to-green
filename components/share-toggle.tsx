"use client";

import { useState } from "react";

export function ShareToggle({ slug, initial }: { slug: string; initial: boolean }) {
  const [isPublic, setPublic] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");

  async function change(next: boolean) {
    if (saving) return;
    setSaving(true);
    setNote("");
    setPublic(next);
    try {
      const response = await fetch(`/api/runs/${encodeURIComponent(slug)}/share`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isPublic: next }),
      });
      if (!response.ok) throw new Error(`Status ${response.status}`);
      const saved = ((await response.json()) as { isPublic: boolean }).isPublic;
      setPublic(saved);
      setNote(saved ? "It's on the wall." : "It's private again.");
    } catch {
      setPublic(!next);
      setNote("That didn't save. Try again.");
    }
    setSaving(false);
  }

  return (
    <section className="share">
      <label>
        <input type="checkbox" role="switch" checked={isPublic} aria-describedby="share-help" onChange={(e) => change(e.target.checked)} />
        <span>Show this gift on the wall</span>
      </label>
      <p id="share-help" className="muted">It&apos;s off unless you turn it on. When it&apos;s on, anyone can see this page, including the wish, the repo and the fix.</p>
      <p role="status">{note}</p>
    </section>
  );
}
