import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isPage } from "@perfume/shared/site";
import { contactRows, socialLinks } from "@/components/contact-details";
import { RichText } from "@/components/rich-text";
import { getPage, getSite } from "@/lib/catalog";
import { main } from "@/lib/parts";
import { brief, pageMeta } from "@/lib/seo";

// The information pages: /about, /contact, /delivery, /returns, /privacy, /terms and /faq. Any other address is not found,
// and neither is a page that is still a draft.
async function find(slug: string) {
  const page = isPage(slug) ? await main(`information page ${slug}`, getPage(slug)) : undefined;
  if (!page) notFound();
  return page;
}

export async function generateMetadata({ params }: PageProps<"/[page]">): Promise<Metadata> {
  const { page: slug } = await params;
  const page = await find(slug);
  const { name } = await getSite();
  return pageMeta({ title: page.title, path: `/${slug}`, description: page.meta_description || (page.body && brief(page.body)) || `${page.title} at ${name}.` });
}

export default async function InfoPage({ params }: PageProps<"/[page]">) {
  const { page: slug } = await params;
  const page = await find(slug);
  const { business } = await getSite();
  const rows = slug === "contact" ? contactRows(business) : [];
  const social = slug === "contact" ? socialLinks(business) : [];
  return (
    <div className="shell pt-26 pb-16 md:pb-24">
      <h1 className="type-h1 break-words">{page.title}</h1>
      <div className="mt-8 max-w-2xl space-y-8">
        {(rows.length > 0 || social.length > 0) && (
          <dl className="space-y-5">
            {rows.map(({ label, value }) => (
              <div key={label}>
                <dt className="eyebrow mb-1">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
            {social.length > 0 && (
              <div>
                <dt className="eyebrow mb-1">Follow us</dt>
                <dd className="flex flex-wrap gap-x-5 gap-y-2">{social}</dd>
              </div>
            )}
          </dl>
        )}
        {(page.body || page.rich) && <RichText text={page.body} doc={page.rich} heading="h2" />}
      </div>
    </div>
  );
}
