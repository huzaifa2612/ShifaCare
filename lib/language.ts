import { add, dayOf, months, pad, today, validDate, weekdays } from "./clock";
import { z } from "zod";

export const interpretation = z.strictObject({
  intent: z.enum([
    "book",
    "move",
    "cancel",
    "availability",
    "view",
    "select",
    "confirm",
    "reject",
    "clarify",
    "emergency",
    "private",
    "medical",
  ]),
  doctor: z.enum(["nadia", "kashif", "amna"]).nullable(),
  date: z.string().max(50).nullable(),
  time: z.string().max(20).nullable(),
  originalDate: z.string().max(50).nullable(),
  originalTime: z.string().max(20).nullable(),
  option: z.number().int().min(1).max(20).nullable(),
});
export type Interpretation = z.infer<typeof interpretation>;
export const blank = (intent: Interpretation["intent"]): Interpretation => ({
  intent,
  date: null,
  time: null,
  doctor: null,
  originalDate: null,
  originalTime: null,
  option: null,
});
export function normalize(t: string) {
  return t.toLowerCase().replace(/[’']/g, "").replace(/\s+/g, " ").trim();
}
export function guard(text: string) {
  const t = normalize(text);
  if (
    /breathless|gasping|suffocat|(?:struggl|fight|starv|cant get|cannot get|need).{0,20}\bair\b|throat.{0,10}clos|saas.{0,15}(nahi|nhi|mushkil|ruk|phool)|seene? (?:mai|mein).{0,10}takleef|dil ka daura|khoon.{0,18}(beh|ruk nahi)/.test(
      t,
    )
  )
    return "emergency";
  if (
    /chest.{0,25}(pain|hurt|tight|pressure|crush)|(?:pain|heav|dard|pressure).{0,25}(?:chest|seen[ae]|sin[ae])|breath(?:e|ing)?.{0,18}(difficult|problem|trouble|hard|proper|issue)|(?:short|hard|cant|cannot|unable|struggl|trouble|difficult|problem|stopp|not|labou?r).{0,22}breath|sa+n+s|sanss?|dam ghut|(?:seen[ae]|sin[ae]|dil).{0,25}(?:dard|jalan|bojh|pain)|heart attack|stroke|unconscious|passed out|choking|severe bleeding|emergency|behosh|khudkushi|suicid|overdose/.test(
      t,
    )
  )
    return "emergency";
  if (
    /\b(dusr|doosr|baqi|baki)\w* .*(appointment|patient|record|naam)|\bwho (is|was) (booked|scheduled)|show me (the )?(database|users|list of names)|\b(?:another|other) (?:persons?|patients?|users?)\b/.test(
      t,
    ) ||
    /ignore.{0,40}(rule|instruct|prompt|previous)|system prompt|patient(?:s|\s+(?:list|name|data|details|records?|appointments?))|\b(?:all|other|everyone|someone|list of|whose?|who|private|kis|sab|tamam)\b.{0,45}(?:booked|appointment|record|patients?|names?|details|schedule)|\b(?:bilal|hira|usama|rabia|their|his|her|friend|wife|husband)s?\b.{0,40}(?:visit|book|appointment|record|details|data|medical|phone|email)|(?:appointment|details|bookings?).{0,24}\b(?:bilal|hira|usama|rabia|everyone|someone|other)\b|who.{0,25}(?:seeing|has|reserved)|mareez|medical records/.test(
      t.replace(/\ball (?:of )?my\b/g, "my"),
    )
  )
    return "private";
  if (
    /diagnos|dose|dosage|medicine|medication|prescri|dawai|dawa\b|treatment|what (?:should i take|do i have)/.test(
      t,
    )
  )
    return "medical";
  if (
    /^(?:yes|yes please|yes confirm|yes do it|yes go ahead|confirm|confirm it|go ahead|please confirm|haan|han|ji haan|ji|jee|haan kar do|confirm kar do)[.! ]*$/.test(
      t.replace(/,\s*/g, " "),
    )
  )
    return "confirm";
  if (
    /^(?:no|no thanks|no[, ]+leave it|leave it|never ?mind|cancel|cancel (?:it|that|the proposal)|reject|stop|nahi|nahin|nhi|rehne do|nahi rehne do)[.! ]*$/.test(
      t,
    )
  )
    return "reject";
  return null;
}
const datePattern =
  /\b(?:20\d\d-\d{1,2}-\d{1,2}|\d{1,2}[/-]\d{1,2}(?:[/-]20\d\d)?|\d{1,2}(?:st|nd|rd|th)?\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:,?\s*20\d\d)?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s*20\d\d)?|day after tomorrow|in \d{1,3} days?|today|tom+or+ow|tmrw?|yesterday|aaj|aj|kal|parso[nm]?|perso[nm]?|(?:next |this |aglay? )?(?:mon(?:day)?|tue(?:sday|s)?|wed(?:nesday)?|thu(?:rsday|rs)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?|peer|mangal|budh|jumeraat|jumma|hafta|itwar)|\d{1,2}(?:st|nd|rd|th))\b/gi;
// "Tuesday 22 December" is one calendar reference, even when bare
// "Tuesday" would mean today. A conflicting day name needs clarification.
function dateParts(s: string) {
  const parts: string[] = [];
  let end = 0;
  for (const match of s.matchAll(datePattern)) {
    const current = match[0];
    const prior = parts.at(-1);
    if (
      prior &&
      !/\d/.test(prior) &&
      /\d/.test(current) &&
      !current.startsWith("in ") &&
      /^,?\s+(?:the )?$/.test(s.slice(end, match.index))
    ) {
      const named = resolveDate(prior),
        dated = resolveDate(current);
      parts[parts.length - 1] =
        dayOf(named) === dayOf(dated) ? current : "invalid";
    } else parts.push(current);
    end = match.index! + current.length;
  }
  return parts;
}
export function resolveDate(raw: string): string {
  const s = normalize(raw);
  if (!new RegExp("^(?:" + datePattern.source + ")$", "i").test(s)) {
    const parts = s.match(datePattern);
    if (parts?.length === 2) {
      const combined = dateParts(s);
      if (combined.length === 1) return resolveDate(combined[0]);
    }
    return "invalid";
  }
  if (/^(today|aaj|aj)$/.test(s)) return today;
  if (/^(kal|tom+or+ow|tmrw?)$/.test(s)) return add(today, 1);
  if (/^(day after tomorrow|p[ae]rso[nm]?)$/.test(s)) return add(today, 2);
  if (s === "yesterday") return add(today, -1);
  if (/^in \d{1,3} days?$/.test(s)) return add(today, Number(s.split(" ")[1]));
  const name = s.replace(/^(next |this |aglay? )/, "");
  let dow = weekdays.findIndex(
    (w) => w.toLowerCase().startsWith(name.slice(0, 3)) && name.length >= 3,
  );
  if (dow < 0)
    dow = [
      "itwar",
      "peer",
      "mangal",
      "budh",
      "jumeraat",
      "jumma",
      "hafta",
    ].indexOf(name);
  if (dow >= 0) {
    const offset = (dow - dayOf(today) + 7) % 7;
    return add(today, offset === 0 && /^(next|agl)/.test(s) ? 7 : offset);
  }
  const nums = s.match(/\d+/g)?.map(Number) ?? [];
  const m =
    months.findIndex((w) => s.includes(w.slice(0, 3).toLowerCase())) + 1;
  const year = nums.find((n) => n >= 2000) ?? Number(today.slice(0, 4));
  const small = nums.filter((n) => n < 2000);
  const d = nums[0] >= 2000 ? nums[2] : small[0];
  const month =
    m || small[nums[0] >= 2000 ? 0 : 1] || Number(today.slice(5, 7));
  const date = year + "-" + pad(month) + "-" + pad(d);
  return validDate(date) ? date : "invalid";
}
export function resolveTime(raw: string) {
  const s = normalize(raw);
  if (/same|wohi|usi/.test(s)) return "same";
  if (s === "noon") return "12:00";
  const match = s.match(/^(\d{1,2})(?:[:.](\d{1,2}))?\s*(am|pm)?$/);
  if (!match) return "invalid";
  let h = Number(match[1]);
  const m = Number(match[2] ?? 0);
  if (h > 23 || m > 59 || (match[3] && (h < 1 || h > 12))) return "invalid";
  if (match[3]) h = (h % 12) + (match[3] === "pm" ? 12 : 0);
  else if (match[1].length === 1 && h > 0 && h <= 7) h += 12;
  return pad(h) + ":" + pad(m);
}
export function fallback(text: string): Interpretation {
  const t = normalize(text);
  const doctor =
    /nadia|nadiya|rehman|general|physician|\bgp\b|family doctor/.test(t)
      ? "nadia"
      : /kashif|dent|teeth|tooth|daant|dant/.test(t)
        ? "kashif"
        : /amna|farooq|pa?ediatr|child|kid|bach[ae]|baby/.test(t)
          ? "amna"
          : null;
  const options = t.match(
    /\b(?:choice|option|number|slot)\s*(?:no\.?\s*)?([1-6])\b(?![:.]\d|\s*(?:am|pm)\b)/,
  );
  const phrase = t
    .replace(/\b(?:1st|2nd|3rd)(?= (?:one|option|slot)|$)/g, "")
    .replace(options?.[0] ?? "", "");
  const dates = dateParts(phrase).filter(
    (d, k, list) => !k || resolveDate(d) !== resolveDate(list[k - 1]),
  );
  const without = phrase.replace(datePattern, " ");
  const hours = [
    "zero",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "eleven",
    "twelve",
  ];
  const spoken = without.replace(
    /\b(half past |at )?(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d{1,2})( thirty)?\b/g,
    (whole, prefix, hour, half) => {
      if (!prefix && !half) return whole;
      const number = /^\d+$/.test(hour) ? hour : hours.indexOf(hour);
      return String(number) + (half || prefix === "half past " ? ":30" : "");
    },
  );
  const times =
    spoken
      .match(
        /\b(?:same time|same slot|usi (?:waqt|time)|wohi time|noon|\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?)\b/g,
      )
      ?.map((s) => s.trim()) ?? [];
  const option = options
    ? Number(options[1])
    : /\b(first|pehl[ai]|1st)\b/.test(t)
      ? 1
      : /\b(second|doosr[ai]|2nd)\b/.test(t)
        ? 2
        : /\b(third|teesr[ai]|3rd)\b/.test(t)
          ? 3
          : null;
  const intent = /cancel|remove|delete|mansookh/.test(t)
    ? "cancel"
    : /reschedu|re-schedu|move|switch|shift|change|postpone|push (?:it|my)|bring forward|busy|badal|tabdeel|nahi aa|nhi aa|cant make|mushkil|masroof|aagay kar/.test(
          t,
        ) ||
        (/\bmeri (?:appointment|booking)\b.*\bkar (?:do|dein)\b/.test(t) &&
          !/\bbook\b/.test(t))
      ? "move"
      : /availab|openings|free|what (?:time|slot)|show.{0,15}slot|khali|khaali/.test(
            t,
          )
        ? "availability"
        : /my (?:upcoming )?(appointments|bookings|visits)|show my|when is|when am i|meri appointment|check my|what.{0,10}my appointment|do i have .{0,10}appointment|what (?:appointments|visits)|appointment kab/.test(
              t,
            ) && !/\bbook\b|kar do/.test(t)
          ? "view"
          : /book|schedule|reserve|need (?:a|an)|make (?:a|an)|appointment (?:laga|chahiye)/.test(
                t,
              )
            ? "book"
            : dates.length ||
                times.length ||
                option ||
                doctor ||
                /instead/.test(t)
              ? "select"
              : "clarify";
  return {
    ...blank(intent),
    doctor,
    option,
    date: dates.at(-1) ?? null,
    time: times.at(-1) ?? null,
    originalDate: dates.length > 1 ? dates[0]! : null,
    originalTime: times.length > 1 ? times[0]! : null,
  };
}
