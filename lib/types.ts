export type User = { id: string; name: string; role: "patient" | "reception" };
export type Doctor = {
  id: string;
  name: string;
  speciality: string;
  days: number[];
  opens: string;
  closes: string;
};
export type Visit = {
  id: string;
  doctor: string;
  start: string;
  status: "BOOKED" | "CANCELLED";
  patient?: string;
  reason?: string;
};
export type Action = "book" | "move" | "cancel";
export type Proposal = {
  id: string;
  action: Action;
  doctor: string;
  old: string | null;
  next: string | null;
};
export type Change = Omit<Proposal, "id"> & {
  id: string;
  actor: string;
  patient: string;
  at: string;
};
export type Slot = { doctor: string; start: string };
export type Message = {
  role: "user" | "assistant";
  text: string;
  source?: "OpenRouter" | "Gemini" | "fallback";
  slots?: Slot[];
  proposal?: Proposal;
  choices?: Visit[];
  tone?: "success" | "urgent";
};
export type Dashboard = {
  user: User;
  today: string;
  time: string;
  doctors: Doctor[];
  visits: Visit[];
  messages: Message[];
  pending: string | null;
  changes: Change[];
};
export type Command =
  | { kind: "text"; text: string; pending?: string | null }
  | { kind: "confirm" | "reject"; id: string }
  | { kind: "slot"; doctor: string; start: string }
  | { kind: "schedule"; doctor: string; date: string }
  | { kind: "move" | "cancel" | "choose"; id: string; date?: string };
