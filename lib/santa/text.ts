// Terminal output from strangers' code: strip it, shorten it, treat it as plain text.

export function clean(raw: string, max = 6000): string {
  const text = raw
    .replace(/\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g, "")
    .replace(/\u001b[[(][0-9;?]*[A-Za-z]/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .toWellFormed()
    .trim();
  if (text.length <= max) return text;
  const head = Math.floor(max / 3);
  return `${text.slice(0, head)}\n\n[... shortened ...]\n\n${text.slice(text.length - (max - head))}`.toWellFormed();
}
