export function AdminListSkeleton() {
  return (
    <div className="divide-y divide-stone-200 border border-stone-200 bg-white" aria-busy="true" aria-hidden="true">
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex items-end gap-2 px-4 py-3">
          <div className="h-16 w-full max-w-72 bg-stone-200" />
          <div className="h-10 w-16 shrink-0 bg-stone-200" />
        </div>
      ))}
    </div>
  );
}

export function AdminSkeleton() {
  return (
    <div aria-busy="true">
      <div className="mb-6 h-8 w-48 bg-stone-200" aria-hidden="true" />
      <AdminListSkeleton />
    </div>
  );
}
