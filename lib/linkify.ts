export type TextPart = { text: string; href?: string };

const candidate = /\b(?:https?:\/\/|www\.)[^\s<>"]+/gi;
const trailing = /[.,;:!?'"*\]}>]+$/;

// Splits plain text into text and link parts. Only http(s) links are produced,
// so user-supplied text can never create javascript: or other scheme links.
export function linkify(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(candidate)) {
    let url = match[0];
    for (let previous = ''; previous !== url;) {
      previous = url;
      url = url.replace(trailing, '');
      // Keep a closing parenthesis only when the URL opened one, e.g. Wikipedia.
      if (
        url.endsWith(')') &&
        (url.match(/\(/g)?.length ?? 0) < (url.match(/\)/g)?.length ?? 0)
      )
        url = url.slice(0, -1);
    }
    const href = url.toLowerCase().startsWith('www.') ? `https://${url}` : url;
    if (!URL.canParse(href) || url.length < 5) continue;
    const start = match.index;
    if (start > last) parts.push({ text: text.slice(last, start) });
    parts.push({ text: url, href });
    last = start + url.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
