const bar = "bg-soft";

export function ShopSkeleton() {
  return (
    <div className="shell pt-6 pb-10 md:pt-10 md:pb-14" role="status" aria-label="Loading perfumes">
      <div className={`${bar} mb-10 h-12 w-72 max-w-full`} />
      <div className="grid grid-cols-2 gap-3 md:gap-5 md:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i}>
            <div className={`${bar} aspect-[6/5]`} />
            <div className={`${bar} mt-4 h-5 w-2/3`} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProductSkeleton() {
  return (
    <div className="shell grid gap-6 py-6 md:grid-cols-2 md:gap-10 lg:gap-16" role="status" aria-label="Loading perfume">
      <div className={`${bar} aspect-square w-full`} />
      <div className="space-y-5 md:py-8">
        <div className={`${bar} h-12 w-3/4`} />
        <div className={`${bar} h-24 w-full`} />
        <div className={`${bar} h-11 w-full`} />
      </div>
    </div>
  );
}
