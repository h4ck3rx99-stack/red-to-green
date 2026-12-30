"use client";

import { useEffect, useRef, useState } from "react";
import { shortSha } from "./text";

/** One command with its own copy button. */
function Command({ name, command }: { name: string; command: string }) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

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
    <div>
      <h3>{name}</h3>
      <pre className="code" tabIndex={0} role="region" aria-label={`Command for ${name}`}>{command}</pre>
      <button type="button" className="button" onClick={copy}>
        {copied === "yes" ? "Copied" : "Copy"} <span className="sr-only">the command for {name}</span>
      </button>
      <p role="status" className={copied === "no" ? "" : "sr-only"}>
        {copied === "yes" && "Command copied."}
        {copied === "no" && "Your browser blocked copying. Select the command above and copy it yourself."}
      </p>
    </div>
  );
}

/** Only ever rendered after a click, so the browser's address is always there to read. */
export function TakeGift({ slug, sha, hasPatch }: { slug: string; sha: string | null; hasPatch: boolean }) {
  if (!hasPatch) return null;
  const path = `/api/runs/${encodeURIComponent(slug)}/patch`;
  const url = `${window.location.origin}${path}`;

  return (
    <section className="take" aria-labelledby="take">
      <h2 id="take">Take the gift</h2>
      <p>Run one of these in your repo&apos;s folder. It adds the fix and the new test, and doesn&apos;t commit anything.</p>
      <div className="commands">
        <Command name="Mac, Linux or Git Bash" command={`curl -fsSL "${url}" | git apply`} />
        <Command
          name="Windows PowerShell"
          command={`irm "${url}" -OutFile "$env:TEMP\\gift.patch"; if ($?) { git apply "$env:TEMP\\gift.patch" }`}
        />
      </div>
      <p className="muted">
        Or <a href={path} download>download the .patch file</a>.{" "}
        {sha && `It was made at commit ${shortSha(sha)}. `}
        If those files have changed since, git will refuse it and leave them alone.
      </p>
    </section>
  );
}
