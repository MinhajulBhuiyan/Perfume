# Sporshiya

An online perfume shop. Products, prices, brands and categories come from the database.

## Structure
    apps/store/       the customer website
    apps/admin/       the operator panel
    packages/shared/  product data and types used by both apps

One repository, npm workspaces and one lock file at the root.

## Commands (run from the root)
    npm install      # first time only
    npm run dev      # store on http://localhost:3000, admin on http://localhost:3001
    npm run lint     # both apps
    npm run build    # both apps

To run one app only, add `-w @perfume/store` or `-w @perfume/admin`.

## Product data (Supabase)
Both apps read and write through `packages/shared`. Tables and access rules: `supabase/migrations/`.
Photos uploaded in the operator panel go to the `product-photos` bucket.
If the database stops a question, the store asks once more (`apps/store/src/lib/ask.ts`). If it still fails, an extra part of the page is left out, and for the product, the shop list or the brand list the store shows "Please try again" (`apps/store/src/lib/parts.ts`). Both are in the server log: search the Vercel logs for `[shop]`.
The store remembers answers for 40 seconds (`apps/store/src/lib/memory.ts`), so a change shows within a minute. Errors are never remembered. The bag and the operator panel always read the current data.

Set up once (the `.env.example` files list the values; `.env.local` files are ignored by Git):

1. Fill `apps/store/.env.local` and `apps/admin/.env.local`, including `ADMIN_PASSWORD`.
2. Fill `.env.local` in the root, then run `npm run db:setup`. It runs the migration files that have not run yet, and never overwrites products. `npm run backup` saves all data and pictures to `Desktop/Sporshiya-backups`.

On Vercel, add the same values to each project's environment variables.

## Store screens
- `/` home
- `/shop` search (name, brand, country, region, family, notes, description), filters, sorting. A filter without products is hidden
- `/brands` all brands, `/brands/<name>` one brand
- `/product/<name>` product page and cart, similar fragrances, recently viewed (kept in the visitor's browser only)

The site is light only.

## What to change
- Products: in the operator panel
- Stock: in the operator panel, under Inventory. Empty means in stock, not counted
- Fields of the product form: `packages/shared/src/product-fields.ts`. `internal: true` shows "Only in the admin"
- Brands, regions, countries, cities, families, notes, product types and collections: in the operator panel. A renamed or merged name is remembered, so the import does not bring it back
- Active / inactive: an inactive brand hides its page and its products at once, also online. An inactive region, country or city hides only its name and filter
- "For Him" and "For Her" in the database are shown as "Men" and "Women": `packages/shared/src/products.ts`
- Formatted texts (bold, lists, links, pictures): only safe parts are kept, see `packages/shared/src/rich.ts`. A plain copy is saved too
- Brand name, WhatsApp number (the button is hidden while it is empty): `apps/store/src/config/brand.ts`
- Colours, type scale and buttons: `apps/store/src/app/globals.css`; fonts: `apps/store/src/app/layout.tsx`. The ORVEL section keeps its own in `apps/store/src/components/orvel`
- Home page photo: `apps/store/public/images`, with its source in `apps/store/IMAGE_CREDITS.md`

Not included: payments, checkout, accounts, stock, About and Contact.
