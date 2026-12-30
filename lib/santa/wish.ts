// Step 1. Check the wish. Raw input never goes further than this file.

export const MAX_WISH = 500;

export type Wish = { owner: string; repo: string; url: string; wish: string };

const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const REPO = /^[A-Za-z0-9._-]{1,100}$/;

export function checkWish(rawUrl: unknown, rawWish: unknown): Wish | { error: string } {
  if (typeof rawUrl !== "string" || typeof rawWish !== "string") {
    return { error: "I need a GitHub link and a wish." };
  }
  const match = /^https:\/\/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/.exec(rawUrl.trim());
  const [, owner, repo] = match ?? [];
  if (!owner || !repo || !OWNER.test(owner) || !REPO.test(repo) || /^\.+$/.test(repo)) {
    return { error: "That link doesn't look right. Use https://github.com/owner/repo." };
  }
  // Control characters have no place in a wish, and Postgres rejects NUL.
  const wish = rawWish.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").trim();
  if (wish.length < 5) return { error: "Tell me which bug you wish was gone." };
  if (wish.length > MAX_WISH) return { error: `Keep the wish under ${MAX_WISH} characters.` };
  return { owner, repo, url: `https://github.com/${owner}/${repo}`, wish };
}
