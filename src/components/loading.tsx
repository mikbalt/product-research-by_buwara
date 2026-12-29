/** Shown the moment a link is clicked, while the next page loads. */
export default function Loading() {
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden />
      Loading…
    </div>
  );
}
