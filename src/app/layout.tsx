import "./globals.css";
export const metadata = {
  title: "ClassRescue | Timetable coordinator",
  description:
    "Repair class schedules when a teacher or room becomes unavailable.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
