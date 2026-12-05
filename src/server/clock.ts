let source: () => Date = () => new Date();

export function now(): Date {
  return source();
}

export function setClock(next: () => Date): () => void {
  const previous = source;
  source = next;
  return () => {
    source = previous;
  };
}
