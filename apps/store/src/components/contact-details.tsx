import { SOCIAL, waNumber, type Content } from "@perfume/shared/site";

/** The owner's contact details. What is empty is not there. */
export function contactRows({ email, phone, whatsapp, address }: Content) {
  return [
    email && { label: "Email", value: <a href={`mailto:${email}`} className="link break-all">{email}</a> },
    phone && { label: "Phone", value: <a href={`tel:${phone.replace(/\(0\)/g, "").replace(/[^\d+]/g, "")}`} className="link">{phone}</a> },
    whatsapp && { label: "WhatsApp", value: <a href={`https://wa.me/${waNumber(whatsapp)}`} target="_blank" rel="noopener noreferrer" className="link">{whatsapp}</a> },
    address && { label: "Address", value: <address className="whitespace-pre-line not-italic">{address}</address> },
  ].filter((row) => !!row);
}

export const socialLinks = (business: Content) => SOCIAL.filter(({ key }) => business[key]).map(({ key, label }) => <a key={key} href={business[key]} target="_blank" rel="noopener noreferrer" className="link">{label}</a>);
