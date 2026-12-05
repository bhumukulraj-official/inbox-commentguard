// CG-02 / ADR-004: trimmed, case-insensitive, literal substring matching. No regex, stemming,
// synonyms, translation, language detection or model.

export interface Match {
  entry: string;
  start: number;
  end: number;
}

export interface Segment {
  text: string;
  marked: boolean;
}

// GAP-03: lower-case each character only when that keeps its UTF-16 length (for example `İ` is
// kept), so offsets in the folded copy are offsets in the stored text.
export function foldForMatch(text: string): string {
  let folded = "";
  for (const character of text) {
    const lower = character.toLowerCase();
    folded += lower.length === character.length ? lower : character;
  }
  return folded;
}

function compareMatches(a: Match, b: Match): number {
  if (a.start !== b.start) return a.start - b.start;
  if (a.entry !== b.entry) return a.entry < b.entry ? -1 : 1;
  return a.end - b.end;
}

// GAP-03: zero-based UTF-16 offsets, end exclusive; every occurrence of every entry, overlaps included.
export function findMatches(text: string, entries: readonly string[]): Match[] {
  const haystack = foldForMatch(text);
  const needles = new Map<string, string>();
  for (const raw of entries) {
    const entry = raw.trim();
    const needle = foldForMatch(entry);
    if (needle.length > 0 && !needles.has(needle)) needles.set(needle, entry);
  }

  const matches: Match[] = [];
  for (const [needle, entry] of needles) {
    let start = haystack.indexOf(needle);
    while (start !== -1) {
      matches.push({ entry, start, end: start + needle.length });
      start = haystack.indexOf(needle, start + 1);
    }
  }
  return matches.sort(compareMatches);
}

// Builds display segments from offsets, so the UI never renders HTML from comment text.
export function highlightSegments(text: string, matches: readonly Match[]): Segment[] {
  const ranges = matches
    .map(({ start, end }) => ({
      start: Math.max(0, Math.min(start, text.length)),
      end: Math.max(0, Math.min(end, text.length)),
    }))
    .filter(({ start, end }) => end > start)
    .sort((a, b) => a.start - b.start);

  const merged: Array<{ start: number; end: number }> = [];
  for (const range of ranges) {
    const last = merged.at(-1);
    if (last && range.start <= last.end) last.end = Math.max(last.end, range.end);
    else merged.push({ ...range });
  }

  const segments: Segment[] = [];
  let cursor = 0;
  for (const { start, end } of merged) {
    if (start > cursor) segments.push({ text: text.slice(cursor, start), marked: false });
    segments.push({ text: text.slice(start, end), marked: true });
    cursor = end;
  }
  if (cursor < text.length || segments.length === 0) {
    segments.push({ text: text.slice(cursor), marked: false });
  }
  return segments;
}
