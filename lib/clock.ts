export const today = process.env.CLINIC_TODAY || "2026-12-15";
export const time = process.env.CLINIC_TIME || "09:00";
export const now = today + "T" + time;
export const zone = "Asia/Karachi";
const wallClock = new Intl.DateTimeFormat("sv-SE", {
  timeZone: zone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
if (!validDate(today) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
  throw Error("Invalid CLINIC_TODAY or CLINIC_TIME.");
export const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
export const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
export const dayOf = (date: string) =>
  new Date(date.slice(0, 10) + "T00:00:00Z").getUTCDay();
export function validDate(d: string) {
  return (
    /^20\d\d-\d\d-\d\d$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().slice(0, 10) === d
  );
}
export function add(date: string, n: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function full(value: string) {
  const [year, month, date] = value.slice(0, 10).split("-");
  return (
    weekdays[dayOf(value)] +
    " " +
    Number(date) +
    " " +
    months[Number(month) - 1] +
    " " +
    year +
    (value.length > 10 ? " at " + value.slice(11, 16) : "")
  );
}
export const pad = (n: number) => String(n).padStart(2, "0");
export const minutes = (v: string) =>
  Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5));
export const hhmm = (n: number) => pad(Math.floor(n / 60)) + ":" + pad(n % 60);
export const stamp = (local: string | null) =>
  local ? local + ":00+05:00" : null;
export function local(d: Date): string;
export function local(d: null): null;
export function local(d: Date | null) {
  return d ? wallClock.format(d).replace(" ", "T") : null;
}
