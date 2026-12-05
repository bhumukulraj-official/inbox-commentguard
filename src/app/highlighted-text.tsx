import { type Match, highlightSegments } from "@/domain/matcher";

export function HighlightedText({ text, matches }: { text: string; matches: readonly Match[] }) {
  return (
    <>
      {highlightSegments(text, matches).map((segment, index) =>
        segment.marked ? <mark key={index}>{segment.text}</mark> : segment.text,
      )}
    </>
  );
}

export function MatchList({ matches }: { matches: readonly Match[] }) {
  return (
    <ul className="match-list">
      {matches.map((match) => (
        <li key={`${match.entry}-${match.start}`}>
          “{match.entry}” at characters {match.start}–{match.end}
        </li>
      ))}
    </ul>
  );
}
