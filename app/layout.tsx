import "@fontsource-variable/dm-sans";
import "@fontsource-variable/manrope";
import "./globals.css";
export const metadata = {
  title: "ShifaCare · Family Clinic",
  description:
    "Appointments and clinic schedule for ShifaCare Family Clinic, Islamabad.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
