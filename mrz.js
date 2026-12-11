// Machine-readable zone (the two lines of <<< at the bottom of the data page),
// following the ICAO 9303 layout for passports: two lines of 44 characters.

function toMrzText(value) {
  return (value || "")
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip accents
    .trim()
    .replace(/[^A-Z0-9]/g, "<");
}

function padMrz(text, length) {
  return (text + "<".repeat(length)).slice(0, length);
}

function mrzCheckDigit(text) {
  const weights = [7, 3, 1];
  let total = 0;

  [...text].forEach((char, i) => {
    let value = 0;
    if (/\d/.test(char)) value = Number(char);
    else if (char !== "<") value = char.charCodeAt(0) - 55; // A = 10
    total += value * weights[i % 3];
  });

  return String(total % 10);
}

// "1992-04-18" → "920418"
function mrzDate(isoDate) {
  if (!isoDate) return "<<<<<<";
  return isoDate.slice(2, 4) + isoDate.slice(5, 7) + isoDate.slice(8, 10);
}

function buildMrz(holder) {
  const code = padMrz(CONFIG.code, 3);
  const number = padMrz(toMrzText(holder.number), 9);
  const birth = mrzDate(holder.dob);
  const expiry = mrzDate(holder.expiry);
  const optional = padMrz("", 14);
  const sex = holder.sex === "M" || holder.sex === "F" ? holder.sex : "<";

  const line1 = padMrz(
    "P<" + code + toMrzText(holder.surname) + "<<" + toMrzText(holder.given),
    44
  );

  const composite =
    number + mrzCheckDigit(number) +
    birth + mrzCheckDigit(birth) +
    expiry + mrzCheckDigit(expiry) +
    optional + mrzCheckDigit(optional);

  const line2 =
    number + mrzCheckDigit(number) +
    code +
    birth + mrzCheckDigit(birth) +
    sex +
    expiry + mrzCheckDigit(expiry) +
    optional + mrzCheckDigit(optional) +
    mrzCheckDigit(composite);

  return [line1, line2];
}
