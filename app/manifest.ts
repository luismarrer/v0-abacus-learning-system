import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Soroban Studio",
    short_name: "Soroban",
    description: "A tactile Japanese abacus for learning place value and mental arithmetic.",
    id: "/",
    scope: "/",
    start_url: "/",
    display: "standalone",
    lang: "en",
    categories: ["education"],
    background_color: "#e9ede8",
    theme_color: "#243c50",
    orientation: "any",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  }
}
