import "./globals.css";
export const metadata = { title: "CRM" };
export default function RootLayout({ children }) {
  return <html lang="en"><body className="font-sans antialiased">{children}</body></html>;
}
