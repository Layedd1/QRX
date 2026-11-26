import {defineConfig} from '@playwright/test'
export default defineConfig({
  testDir:'browser',
  use:{
    browserName:'chromium',
    launchOptions:{executablePath:process.env.QRX_CHROMIUM},
  },
})
