import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Photo } from "@/components/product/photo";

export function Hero() {
  return (
    <section className="pt-18">
      <Photo
        src="/images/hero.jpg"
        alt="A clear perfume bottle with a blank label resting among pale stones and driftwood"
        sizes="100vw"
        preload
        className="h-[52svh] min-h-80 w-full md:h-[64svh]"
        imageClassName="object-[62%_55%] md:object-[50%_58%]"
      />
      <div className="shell grid gap-6 py-10 md:grid-cols-[1.5fr_1fr] md:items-end md:py-14">
        <h1 className="headline text-5xl sm:text-6xl lg:text-7xl">Oud, rose, cedar and sea salt.</h1>
        <div>
          <p className="max-w-sm text-muted-foreground">
            Eight perfumes in four scent families, in 30, 50 and 100 ml bottles.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/shop" className="btn btn-solid">
              Shop perfumes <ArrowRight className="size-4" />
            </Link>
            <a href="#notes" className="btn btn-line">Explore the notes</a>
          </div>
        </div>
      </div>
    </section>
  );
}
