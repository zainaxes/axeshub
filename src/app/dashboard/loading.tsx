export default function DashboardLoading() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-6 md:py-8">
      {/* Title skeleton */}
      <div className="h-8 w-48 rounded-md bg-muted animate-pulse mb-6" />

      {/* Stats skeleton */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 mb-8">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="rounded-lg border border-border p-4">
            <div className="h-4 w-20 rounded bg-muted animate-pulse mb-2" />
            <div className="h-7 w-12 rounded bg-muted animate-pulse" />
          </div>
        ))}
      </div>

      {/* List skeleton */}
      <div className="rounded-lg border border-border divide-y divide-border">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3">
            <div className="h-12 w-12 rounded-md bg-muted animate-pulse flex-shrink-0" />
            <div className="flex-1">
              <div className="h-4 w-40 rounded bg-muted animate-pulse mb-2" />
              <div className="h-3 w-24 rounded bg-muted animate-pulse" />
            </div>
            <div className="h-6 w-16 rounded-full bg-muted animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}
