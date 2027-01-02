import { SiteLink } from "@/components/site-link";
import type { Banner as Shown } from "@perfume/shared/site";

/** The banner of today: a picture with its words under it, so they can always be read. */
export function Banner({ banner: b }: { banner: Shown }) {
  return (
    <section aria-labelledby="banner" className="shell pt-12 md:pt-16">
      <div className="overflow-hidden rounded-2xl bg-blush">
        {b.image_wide && (
          <picture>
            <source media="(min-width: 768px)" srcSet={b.image_wide} />
            <img src={b.image_tall || b.image_wide} alt={b.image_alt} loading="lazy" className="aspect-[4/3] w-full object-cover md:aspect-[21/9]" />
          </picture>
        )}
        <div className="flex flex-col items-start gap-5 p-6 md:flex-row md:items-center md:justify-between md:gap-10 md:p-10">
          <div className="min-w-0 break-words">
            <h2 id="banner" className="type-h2">{b.title}</h2>
            {b.text && <p className="mt-3 max-w-2xl whitespace-pre-line">{b.text}</p>}
          </div>
          {b.link && <SiteLink href={b.link} className="btn btn-solid shrink-0">{b.button}</SiteLink>}
        </div>
      </div>
    </section>
  );
}
