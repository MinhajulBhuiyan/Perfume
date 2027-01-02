import { DEFAULTS } from "@perfume/shared/site";

// What the shop says while Website settings in the operator panel are empty. Read the name and slogan with getSite().
export const brand = {
  name: DEFAULTS.name,
  // The one address that search engines and shared links use, without / at the end.
  address: "https://www.sporshiya.com",
  tagline: DEFAULTS.tagline,
  description:
    "Oud, floral, woody and fresh perfumes for customers in the United Kingdom.",
  // The shop's WhatsApp number, such as "447123456789". While this is empty, the WhatsApp button is hidden.
  whatsapp: "",
};
