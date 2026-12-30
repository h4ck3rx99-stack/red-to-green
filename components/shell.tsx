import Link from "next/link";
import { githubUrl, shortSha } from "./text";

export function Shell({ children, sample = false }: { children: React.ReactNode; sample?: boolean }) {
  return (
    <>
      {sample && <aside className="sample" aria-label="About this page">Sample data. This page only exists in development.</aside>}
      <header className="top">
        <Link href="/" className="brand">Red to Green</Link>
        <Link href="/#wish" className="top-link">Make a wish</Link>
      </header>
      <main>{children}</main>
    </>
  );
}

/** Where a run came from: recorded or not, which repo, which commit. */
export function Source({ repo, sha, recorded }: { repo: string; sha: string | null; recorded: boolean }) {
  const url = githubUrl(repo, sha);
  const text = sha ? `${repo} at ${shortSha(sha)}` : repo;
  return (
    <p className="source">
      {recorded && <strong className="recorded">Recorded run</strong>}
      {url ? <a href={url} target="_blank" rel="noopener noreferrer">{text}</a> : <span>{text}</span>}
    </p>
  );
}
