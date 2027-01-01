# Maison Noor: design prototype

A clickable design prototype. The brand, products, prices and images are placeholders.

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

## Product data (temporary: a Google Sheet)
Both apps read and write through `packages/shared`. The Sheet has two tabs, `Products` and `Sizes`.
The store shows a change within 30 seconds. If the Sheet cannot be reached it shows the built-in products.

Set up once:

    npm run setup-env -- <service-account-key.json> <sheet-id>   # writes both .env.local files
    npm run seed                                                 # creates and fills the tabs; never overwrites

Then set `ADMIN_PASSWORD` in `apps/admin/.env.local` and restart. Never commit the key or `.env.local`.

## Store screens
- `/` home
- `/shop` search, filters, sorting
- `/product/amber-vigil` product page and cart

The site is light only.

## What to change
- Products: in the operator panel (or the Sheet). Built-in stand-ins: `packages/shared/src/products.ts`
- Brand name, WhatsApp number: `apps/store/src/config/brand.ts`
- Colours, type scale and buttons: `apps/store/src/app/globals.css`; fonts: `apps/store/src/app/layout.tsx`. The ORVEL section keeps its own in `apps/store/src/components/orvel`
- Photos: `apps/store/public/images`, with sources and replacement steps in `apps/store/IMAGE_CREDITS.md`

Not included: payments, checkout, accounts, stock, wholesale forms, About and Contact.
