import { TriangleAlert } from "lucide-react";
import type { Dashboard } from "@/lib/types";
export function initials(s: string) {
  return s
    .split(" ")
    .map((t) => t[0])
    .join("")
    .slice(0, 2);
}
export function ErrorBox({ message }: { message: string }) {
  return message ? (
    <div role="alert" className="error">
      <TriangleAlert size={18} />
      {message}
    </div>
  ) : null;
}
export function json(body: object) {
  return {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}
export type ScreenProps = {
  data: Dashboard;
  update: (d: Dashboard) => void;
  reload: () => Promise<void>;
};
