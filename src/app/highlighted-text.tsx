import { type Match, highlightSegments } from "@/domain/matcher";

// <bdi> keeps direction overrides inside comment text from reordering the surrounding page.
export function HighlightedText({ text, matches }: { text: string; matches: readonly Match[] }) {
  return (
    <bdi>
      {highlightSegments(text, matches).map((segment, index) =>
        segment.marked ? <mark key={index}>{segment.text}</mark> : segment.text,
      )}
    </bdi>
  );
}

export function MatchList({ matches }: { matches: readonly Match[] }) {
  return (
    <ul className="match-list">
      {matches.map((match) => (
        <li key={`${match.entry}-${match.start}`}>
          “<bdi>{match.entry}</bdi>” at characters {match.start}–{match.end}
        </li>
      ))}
    </ul>
  );
}
