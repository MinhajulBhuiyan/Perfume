# Maison Noor: design prototype

A clickable design prototype. The brand, products, prices and images are placeholders.

## Preview
    npm install      # first time only
    npm run dev      # then open http://localhost:3000

## Screens
- `/` home
- `/shop` search, filters, sorting
- `/product/amber-vigil` product page and cart

Switch between the Nocturne and Gallery moods in the header (or in the menu on phones).

## What to change
- Brand name, WhatsApp number: `src/config/brand.ts` ("NOOR" on the bottle art is in `src/components/product/bottle.tsx`)
- Products: `src/data/products.ts`
- Colours and fonts: top of `src/app/globals.css`

Not included: payments, checkout, accounts, stock, wholesale forms, About and Contact.
