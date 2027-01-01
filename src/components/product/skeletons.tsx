const bar = "animate-pulse rounded-2xl bg-blush";

export function ShopSkeleton() {
  return (
    <div className="shell pt-32" role="status" aria-label="Loading perfumes">
      <div className={`${bar} mb-10 h-16 w-72 max-w-full`} />
      <div className="grid grid-cols-2 gap-x-3 gap-y-10 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i}>
            <div className={`${bar} aspect-[4/5]`} />
            <div className={`${bar} mt-4 h-5 w-2/3`} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProductSkeleton() {
  return (
    <div className="shell grid gap-10 pt-24 pb-20 md:grid-cols-[1.15fr_1fr]" role="status" aria-label="Loading perfume">
      <div className={`${bar} h-[62svh]`} />
      <div className="space-y-5 md:py-8">
        <div className={`${bar} h-16 w-3/4`} />
        <div className={`${bar} h-24 w-full`} />
        <div className={`${bar} h-14 w-full`} />
      </div>
    </div>
  );
}
