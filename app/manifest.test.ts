import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import manifest from "./manifest"

function pngDimensions(fileName: string) {
  const bytes = readFileSync(new URL(`../public/${fileName}`, import.meta.url))
  return {
    bytes,
    height: bytes.readUInt32BE(20),
    width: bytes.readUInt32BE(16),
  }
}

describe("web app manifest", () => {
  it("describes a root-scoped standalone education app with maskable artwork", () => {
    const value = manifest()

    expect(value).toMatchObject({
      id: "/",
      scope: "/",
      start_url: "/",
      display: "standalone",
      lang: "en",
      categories: ["education"],
    })
    expect(value.icons).toEqual(expect.arrayContaining([
      expect.objectContaining({ src: "/icon-192.png", sizes: "192x192", purpose: "any" }),
      expect.objectContaining({ src: "/icon-512.png", sizes: "512x512", purpose: "any" }),
      expect.objectContaining({
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        purpose: "maskable",
      }),
    ]))
  })

  it("ships correctly sized, purpose-specific raster artwork", () => {
    const icon192 = pngDimensions("icon-192.png")
    const icon512 = pngDimensions("icon-512.png")
    const maskable = pngDimensions("icon-maskable-512.png")

    expect([icon192.width, icon192.height]).toEqual([192, 192])
    expect([icon512.width, icon512.height]).toEqual([512, 512])
    expect([maskable.width, maskable.height]).toEqual([512, 512])
    expect(maskable.bytes.equals(icon512.bytes)).toBe(false)
  })
})
