import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '*.e2e.ts',
  globalSetup: './tests/e2e/support/globalSetup.ts',
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    // ビルドのときに埋め込まれるため、package.jsonのbuild:e2eと合わせる
    baseURL: 'http://localhost:3100',
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
    trace: process.env.CI ? 'off' : 'retain-on-failure',
  },
});
