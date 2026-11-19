import "./globals.css";
import Providers from "@/components/Providers";
import DisclosureFooter from "@/components/DisclosureFooter";

export const metadata = {
  title: "Many Happy Returns",
  description: "Gift stocks to people you care about.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Nunito:wght@400;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Providers>
          {children}
          <DisclosureFooter />
        </Providers>
      </body>
    </html>
  );
}
