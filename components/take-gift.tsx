"use client";

import { useEffect, useRef, useState } from "react";
import { shortSha } from "./text";

/** Only ever rendered after a click, so the browser's address is always there to read. */
export function TakeGift({ slug, sha, hasPatch }: { slug: string; sha: string | null; hasPatch: boolean }) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (!hasPatch) return null;
  const path = `/api/runs/${encodeURIComponent(slug)}/patch`;
  const command = `curl -fsSL "${window.location.origin}${path}" | git apply`;

  async function copy() {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(command);
      setCopied("yes");
      timer.current = setTimeout(() => setCopied(null), 2500);
    } catch {
      setCopied("no");
    }
  }

  return (
    <section className="take" aria-labelledby="take">
      <h2 id="take">Take the gift</h2>
      <p>Run this in your repo&apos;s folder. It adds the fix and the new test, and doesn&apos;t commit anything.</p>
      <pre className="code" tabIndex={0} role="region" aria-label="Command to apply the fix">{command}</pre>
      <div className="actions">
        <button type="button" className="button" onClick={copy}>{copied === "yes" ? "Copied" : "Copy the command"}</button>
        <a className="button button-quiet" href={path} download>Download .patch</a>
      </div>
      <p role="status" className={copied === "no" ? "" : "sr-only"}>
        {copied === "yes" && "Command copied."}
        {copied === "no" && "Your browser blocked copying. Select the command above and copy it yourself."}
      </p>
      <p className="muted">
        {sha && `The patch was made at commit ${shortSha(sha)}. `}
        If those files have changed since, git will refuse it and leave them alone. In PowerShell, download the file and run git apply on it.
      </p>
    </section>
  );
}
