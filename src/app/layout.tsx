import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Splunk Enterprise · Security Operations",
  description:
    "A local Splunk-inspired operations console powered by clearly labeled synthetic demo data.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="en"><body>{children}</body></html>;
}
