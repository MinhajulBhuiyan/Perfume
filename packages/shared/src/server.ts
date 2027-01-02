// Server only. Importing this from browser code fails the build.
import "server-only";
import type { Catalog } from "./catalog.ts";
import { supabaseCatalog } from "./supabase.ts";

// For the store, with the public key.
export * from "./shop-store.ts";
export * from "./account-store.ts";

// For the operator panel, with the secret key.
export type { Catalog, Found, Lists, Query } from "./catalog.ts";
export { findStock, getProductForm, getProductOptions, lowSizes, saveProductForm, setStock } from "./product-store.ts";
export { findItems, getChoices, getItem, ListError, mergeNotes, notesToMerge, removeItem, saveItem } from "./list-store.ts";
export { findCustomers, findOrders, getCheckoutState, getDashboard, getOrder, removeMethod, saveCheckout, saveMethod, saveOrderNotes, setOrderStatus } from "./order-store.ts";
export { findPicks, getBanner, getBanners, getBusiness, getHome, getPage, getPages, getPopup, getTop, NotReady, removeBanner, saveBanner, saveBusiness, saveHome, savePage, savePopup, saveTop, storePicture, switchBanner, type HomeForm, type Picked } from "./site-store.ts";
export { claimEmail, clearAttention, emailDone, exampleInvoice, expireOrder, getBusinessForm, getInvoice, getPaymentProblems, payOrder, refundOrder, saveBusinessForm, type PaymentProblem } from "./payment-store.ts";
export { checkBulk, findBulk, getChange, getChanges, getLists, getMissing, getStockHistory, saveBulk, sheetFile, undoChange, type Asked, type BulkFilters, type Preview } from "./bulk-store.ts";
export const adminCatalog: Catalog = supabaseCatalog();
