const bar = "bg-soft";

export function ShopSkeleton() {
  return (
    <div className="shell page-pad" role="status" aria-label="Loading perfumes">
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
    <div className="shell grid gap-10 py-6 md:grid-cols-[1.15fr_1fr] lg:gap-20" role="status" aria-label="Loading perfume">
      <div className={`${bar} aspect-square w-full md:max-h-[calc(100svh-14rem)] md:min-h-96`} />
      <div className="space-y-5 md:py-8">
        <div className={`${bar} h-12 w-3/4`} />
        <div className={`${bar} h-24 w-full`} />
        <div className={`${bar} h-11 w-full`} />
      </div>
    </div>
  );
}
