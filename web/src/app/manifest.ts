import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Family UPI Guard",
    short_name: "UPI Guard",
    description:
      "Real-time family UPI spend guard, remote limit control, and live transaction ledger.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: "#0F172A",
    background_color: "#F8FAFC",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
