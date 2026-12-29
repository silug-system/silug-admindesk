import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  ...(process.env.ADMINDESK_E2E === '1' ? {
    buildDir: '.local/playwright/nuxt',
  } : {}),
  nitro: {
    preset: 'static',
    ...(process.env.ADMINDESK_E2E === '1' ? { output: { dir: '.local/playwright/output' } } : {}),
  },
  compatibilityDate: '2026-12-28',
  ssr: false,
  devtools: { enabled: false },
  telemetry: false,
  css: ['~/assets/main.css'],
  vite: { plugins: [tailwindcss()] },
  runtimeConfig: { public: { apiBaseUrl: 'https://api.silugsystem.com' } },
  app: {
    head: {
      title: 'AdminDesk · Silug',
      htmlAttrs: { lang: 'en' },
      meta: [{ name: 'description', content: 'Silug board registration and inventory workspace.' }],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
  },
})
