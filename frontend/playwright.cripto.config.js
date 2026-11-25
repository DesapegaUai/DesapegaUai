// Testes da criptografia do chat em navegadores de verdade (npm run test:cripto:navegadores).
// Não sobe a API nem o site: cada teste serve só os arquivos de src/services/cripto, com o mesmo CSP
// restrito do site (sem eval e sem WebAssembly). Chrome, Edge, Firefox, Safari (WebKit), Android e iPhone.
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e-cripto',
  timeout: 120_000,
  workers: 1,
  reporter: 'list',
  projects: [
    { name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'edge', use: { ...devices['Desktop Edge'], channel: 'msedge' } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'safari', use: { ...devices['Desktop Safari'] } },
    { name: 'android', use: { ...devices['Pixel 7'], channel: 'chrome' } },
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
  ],
})
