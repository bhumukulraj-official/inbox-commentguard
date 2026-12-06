export default function Loading() {
  return (
    <main id="main" tabIndex={-1}>
      <p role="status" className="loading">
        Loading comments…
      </p>
    </main>
  );
}
