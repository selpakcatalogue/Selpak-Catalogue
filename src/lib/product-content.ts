/**
 * The product page's extra text is typed by the store owner as plain lines:
 * key points one per line, details as "Label: Value" one per line.
 */

/** The non-empty lines of a text, without a leading bullet mark the owner may have typed. */
export function lines(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-•*]\s+/, "").trim())
    .filter(Boolean);
}

/** "Material: 2 ply paper" becomes ["Material", "2 ply paper"]. Lines without a label are left out. */
export function specRows(text: string | null | undefined): [string, string][] {
  const rows: [string, string][] = [];
  for (const line of lines(text)) {
    const at = line.indexOf(":");
    if (at <= 0) continue;
    const label = line.slice(0, at).trim();
    const value = line.slice(at + 1).trim();
    if (label && value) rows.push([label, value]);
  }
  return rows;
}

/** The first line that is not written as "Label: Value", or null when every line is fine. */
export function badSpecLine(text: string | null | undefined): string | null {
  for (const line of lines(text)) {
    const at = line.indexOf(":");
    if (at <= 0 || !line.slice(at + 1).trim()) return line;
  }
  return null;
}

/** The store's own rows first, then the owner's; a label the store already shows is not repeated. */
export function mergeDetails(builtIn: [string, string][], specs: [string, string][], cap = 20): [string, string][] {
  const seen = new Set(builtIn.map(([label]) => label.toLowerCase()));
  const merged = [...builtIn];
  for (const [label, value] of specs) {
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push([label, value]);
  }
  return merged.slice(0, cap);
}
