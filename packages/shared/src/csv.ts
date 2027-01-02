// Reads and writes CSV files for Excel and Google Sheets.

/** A cell that starts like a formula gets a ' in front, so that a spreadsheet shows it and never runs it. readCsv takes it away again. */
const cell = (v: string) => {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",;\t\r\n]/.test(safe) || safe !== safe.trim() ? `"${safe.replaceAll('"', '""')}"` : safe;
};
/** Starts with a mark that tells Excel the letters are UTF-8. */
export const writeCsv = (rows: string[][]) => `\ufeff${rows.map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;

/** The text of a file. guessed: it is not UTF-8, so letters with accents may be wrong. Undefined: this is not a text file. */
export function decodeCsv(bytes: Uint8Array): { text: string; guessed: boolean } | undefined {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return { text: new TextDecoder("utf-16le").decode(bytes), guessed: false };
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return { text: new TextDecoder("utf-16be").decode(bytes), guessed: false };
  if (bytes.includes(0)) return undefined; // a real Excel file, a picture, ...
  try {
    return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes), guessed: false };
  } catch {
    return { text: new TextDecoder("windows-1252").decode(bytes), guessed: true }; // the plain "CSV" of Excel for Windows
  }
}

/** Each row with its number in the spreadsheet. The separator is a comma, a semicolon or a tab. Undefined: a quote is never closed. */
export function readCsv(text: string): { row: number; cells: string[] }[] | undefined {
  const t = text.replace(/^\ufeff/, "");
  const first = t.slice(0, t.search(/[\r\n]|$/));
  const count = (s: string) => first.split(s).length;
  const separator = [",", ";", "\t"].sort((a, b) => count(b) - count(a))[0];

  const rows: { row: number; cells: string[] }[] = [];
  let cells: string[] = [];
  let value = "";
  let quoted = false;
  const endCell = () => {
    cells.push(value.replace(/^'(?=[=+\-@\t\r])/, ""));
    value = "";
  };
  const endRow = () => {
    endCell();
    rows.push({ row: rows.length + 1, cells });
    cells = [];
  };
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) {
      if (c !== '"') value += c;
      else if (t[i + 1] === '"') value += t[i++];
      else quoted = false;
    } else if (c === '"' && value === "") quoted = true;
    else if (c === separator) endCell();
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      endRow();
    } else value += c;
  }
  if (quoted) return undefined;
  if (value || cells.length) endRow();
  return rows;
}
