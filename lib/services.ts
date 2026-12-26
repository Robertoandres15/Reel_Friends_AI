/** Streaming services under the names people know, and where they live. TMDB, our settings page and the old app each spell them differently. */
const SERVICES: { name: string; test: RegExp; url: string }[] = [
  { name: "Netflix", test: /^netflix/, url: "https://www.netflix.com" },
  { name: "Prime Video", test: /^(amazon )?prime video/, url: "https://www.primevideo.com" },
  { name: "Disney+", test: /^disney/, url: "https://www.disneyplus.com" },
  { name: "Hulu", test: /^hulu/, url: "https://www.hulu.com" },
  { name: "HBO Max", test: /^(hbo )?max\b/, url: "https://www.hbomax.com" },
  { name: "Apple TV", test: /^apple tv/, url: "https://tv.apple.com" },
  { name: "Paramount+", test: /^paramount/, url: "https://www.paramountplus.com" },
  { name: "Peacock", test: /^peacock/, url: "https://www.peacocktv.com" },
  { name: "YouTube TV", test: /^youtube tv/, url: "https://tv.youtube.com" },
  { name: "Crunchyroll", test: /^crunchyroll/, url: "https://www.crunchyroll.com" },
  { name: "Tubi", test: /^tubi/, url: "https://tubitv.com" },
  { name: "Pluto TV", test: /^pluto/, url: "https://pluto.tv" },
  { name: "Starz", test: /^starz/, url: "https://www.starz.com" },
  { name: "MUBI", test: /^mubi/, url: "https://mubi.com" },
  { name: "Shudder", test: /^shudder/, url: "https://www.shudder.com" },
  { name: "Kanopy", test: /^kanopy/, url: "https://www.kanopy.com" },
]

const known = (name: string) => SERVICES.find((service) => service.test.test(name.trim().toLowerCase()))

export const serviceName = (name: string) => known(name)?.name ?? name.trim()

/** The service's own site. Null when we don't know it. */
export const serviceUrl = (name: string) => known(name)?.url ?? null
