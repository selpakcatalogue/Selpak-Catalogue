/** Shown while an admin page loads its data. Gives every admin navigation its own Suspense boundary. */
export default function AdminLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-48 animate-pulse rounded bg-background" />
      <div className="h-72 animate-pulse rounded-lg bg-background" />
    </div>
  );
}
