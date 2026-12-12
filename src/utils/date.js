import { intlLocale } from "../constants/languages.js";

export function formatLocalDate(value) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

export function formatVisitDate(value, language) {
  return new Intl.DateTimeFormat(intlLocale(language), {
    calendar: "gregory",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(value);
}

// Each locale has only three formats. Reuse their ICU objects across the
// reader, the index cards and the search drawer.
const postFormats = new Map();
function postDateFormats(language) {
  const locale = intlLocale(language);
  if (!postFormats.has(locale)) {
    /** @type {Intl.DateTimeFormatOptions} */
    const date = { year: "numeric", month: "2-digit", day: "2-digit" };
    postFormats.set(locale, {
      local: new Intl.DateTimeFormat(locale, date),
      calendar: new Intl.DateTimeFormat(locale, { ...date, timeZone: "UTC" }),
      time: new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hour12: false }),
    });
  }
  return postFormats.get(locale);
}

export function formatPostDate(value, language) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const formats = postDateFormats(language);
  const dateText = (isCalendarDate(value) ? formats.calendar : formats.local).format(date);
  if (!String(value).includes("T")) return dateText;
  const timeText = formats.time.format(date);
  return `${dateText} ${timeText}`;
}

export function isCalendarDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}
