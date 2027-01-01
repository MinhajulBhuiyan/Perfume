// A product can be in two sections of one page, so each card's picture has its own name for the animation.
// The product page (and the grey shape shown while it loads) uses the name of the card that was clicked.
type Clicked = { section: string; slug: string; image: string };
let clicked: Clicked = { section: "", slug: "", image: "" };

export const rememberCard = (card: Clicked) => {
  clicked = card;
};
export const lastCard = () => clicked;
export const photoName = (slug: string, section = clicked.section) => `photo-${section}-${slug}`;
