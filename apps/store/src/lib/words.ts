const small = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const tens = ["Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

/** A count as it would start a sentence: 8 -> "Eight". Numbers from 100 stay as digits. */
export const inWords = (n: number) =>
  n < 20 ? small[n] : n < 100 ? tens[Math.floor(n / 10) - 2] + (n % 10 ? `-${small[n % 10].toLowerCase()}` : "") : String(n);
