# Maison Noor: design prototype

A clickable design prototype. The brand, products, prices and images are placeholders.

## Preview
    npm install      # first time only
    npm run dev      # then open http://localhost:3000

## Screens
- `/` home
- `/shop` search, filters, sorting
- `/product/amber-vigil` product page and cart

The site is light only.

## What to change
- Brand name, WhatsApp number: `src/config/brand.ts`
- Products: `src/data/products.ts`
- Colours, type scale and buttons: `src/app/globals.css`; fonts: `src/app/layout.tsx`. The ORVEL section keeps its own in `src/components/orvel`
- Photos: `public/images`, with sources and replacement steps in `IMAGE_CREDITS.md`

Not included: payments, checkout, accounts, stock, wholesale forms, About and Contact.
