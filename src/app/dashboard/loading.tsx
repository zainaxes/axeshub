export default function DashboardLoading() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-48 rounded-lg bg-[#efeee8]" />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="rounded-xl border border-[#e4e2da] bg-[#f7f6f2] p-4">
            <div className="h-3.5 w-20 rounded bg-[#e8e6de] mb-3" />
            <div className="h-7 w-14 rounded bg-[#e8e6de]" />
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-[#e4e2da] divide-y divide-[#e4e2da] bg-[#fdfcf9]">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3.5">
            <div className="h-10 w-10 rounded-lg bg-[#efeee8] shrink-0" />
            <div className="flex-1">
              <div className="h-4 w-40 rounded bg-[#efeee8] mb-2" />
              <div className="h-3 w-24 rounded bg-[#efeee8]" />
            </div>
            <div className="h-6 w-16 rounded-md bg-[#efeee8]" />
          </div>
        ))}
      </div>
    </div>
  );
}
