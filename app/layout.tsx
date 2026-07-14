import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import { ServiceWorkerRegistration } from "@/components/service-worker-registration"
import "./globals.css"

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" })
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" })

export const metadata: Metadata = {
  applicationName: "Soroban Studio",
  title: "Soroban Studio — Interactive Japanese Abacus",
  description: "Learn place value and mental arithmetic on a tactile, interactive Japanese soroban.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Soroban Studio",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: {
      url: "/icon.svg",
      type: "image/svg+xml",
    },
    apple: "/apple-icon.png",
  },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e9ede8" },
    { media: "(prefers-color-scheme: dark)", color: "#11171c" },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable} bg-background`}>
      <body className="font-sans antialiased">
        {children}
        {process.env.NODE_ENV === "production" && (
          <>
            <ServiceWorkerRegistration />
            <Analytics />
          </>
        )}
      </body>
    </html>
  )
}
