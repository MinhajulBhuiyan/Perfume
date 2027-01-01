# Maison Noor: design prototype

A clickable design prototype. The brand, products, prices and images are placeholders.

## Preview
    npm install      # first time only
    npm run dev      # then open http://localhost:3000

## Screens
- `/` home
- `/shop` search, filters, sorting
- `/product/amber-vigil` product page and cart

Switch between light and dark in the header (or in the menu on phones).

## What to change
- Brand name, WhatsApp number: `src/config/brand.ts`
- Products: `src/data/products.ts`
- Colours and shapes: top of `src/app/globals.css`; fonts: `src/app/layout.tsx`
- Photos: `public/images`, with sources and replacement steps in `IMAGE_CREDITS.md`

Not included: payments, checkout, accounts, stock, wholesale forms, About and Contact.
