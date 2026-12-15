export function AdminListSkeleton() {
  return (
    <div className="space-y-3 border border-stone-200 bg-white p-4" aria-busy="true" aria-hidden="true">
      <div className="h-5 w-3/4 bg-stone-200" />
      <div className="h-5 w-1/2 bg-stone-200" />
      <div className="h-5 w-2/3 bg-stone-200" />
      <div className="h-5 w-1/3 bg-stone-200" />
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
