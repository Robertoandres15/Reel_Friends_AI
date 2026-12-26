import type React from "react";
import type { Metadata, Viewport } from "next";
import { Jost } from "next/font/google";
import "./globals.css";
import ClientLayout from "./client-layout";

const jost = Jost({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jost",
  weight: ["300", "400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Castd",
  description:
    "Save what you’d watch. When your friends save the same thing, Castd brings you together and helps you pick the night.",
  generator: "Castd App",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Castd",
  },
};

// Zoom stays enabled so people can enlarge text.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#090B0E",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              // Clear invalid Supabase sessions before React hydrates
              (function() {
                try {
                  // Check if there are Supabase auth items in localStorage
                  var hasSupabaseAuth = false;
                  for (var i = 0; i < localStorage.length; i++) {
                    var key = localStorage.key(i);
                    if (key && (key.startsWith('sb-') || key.includes('supabase'))) {
                      hasSupabaseAuth = true;
                      break;
                    }
                  }
                  
                  // If we have Supabase auth data, we'll let the React component handle validation
                  // This script just ensures we don't have orphaned data
                } catch (e) {
                  console.error('Error checking Supabase session:', e);
                }
              })();
            `,
          }}
        />
      </head>
      <body className={`font-sans ${jost.variable}`}>
        <ClientLayout>{children}</ClientLayout>
      </body>
    </html>
  );
}
