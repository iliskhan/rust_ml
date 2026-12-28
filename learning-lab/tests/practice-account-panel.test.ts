import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import type { PracticeAccountPanelProps } from '../src/practice/account/PracticeAccountPanel'

test('deployment without email renders the GitHub and Google logins, retains guest practice and default email UI', async () => {
  const server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, watch: null, hmr: false },
    define: {
      'import.meta.env.VITE_PRACTICE_AUTH_PROVIDER': JSON.stringify('github'),
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('https://practice.supabase.co'),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('sb_publishable_test'),
    },
  })
  try {
    const { PracticeCloudProvider, PracticeAccount } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx')
    const { PracticeAccountPanel } = await server.ssrLoadModule('/src/practice/account/PracticeAccountPanel.tsx')
    const github = renderToStaticMarkup(createElement(PracticeCloudProvider, null, createElement(PracticeAccount)))
    assert.match(github, /class="primary"[^>]*>Войти через GitHub/)
    assert.match(github, /class="primary"[^>]*>Войти через Google/)
    assert.match(github, /При первом входе аккаунт создаётся автоматически/)
    assert.match(github, /Задания доступны без входа\./)
    assert.doesNotMatch(github, /type="email"|type="password"|Создать аккаунт|Подтвердите email/)

    const props: PracticeAccountPanelProps = {
      cloudAvailable: true, user: null, busy: false, status: '', error: '', confirmationEmail: null,
      signIn: async () => {}, signOut: async () => {}, signInWithPassword: async () => {},
      signUpWithPassword: async () => {}, resendConfirmation: async () => {},
    }
    const email = renderToStaticMarkup(createElement(PracticeAccountPanel, props))
    assert.match(email, /type="email"/)
    assert.match(email, /type="password"/)
    assert.match(email, /Создать аккаунт/)
    assert.match(email, /Войти через GitHub/)
    assert.match(email, /Войти через Google/)

    const pending = renderToStaticMarkup(createElement(PracticeAccountPanel, { ...props, emailAuthAvailable: false, busy: true, confirmationEmail: 'a@example.com' }))
    assert.doesNotMatch(pending, /Подтвердите email|type="email"|Запросить письмо/)
    for (const name of ['GitHub', 'Google']) assert.match(pending, new RegExp(`class="primary"[^>]*disabled=""[^>]*>Войти через ${name}`))
    const signedIn = renderToStaticMarkup(createElement(PracticeAccountPanel, { ...props, emailAuthAvailable: false, user: { id: 'github-user' } }))
    assert.match(signedIn, /Вы вошли: аккаунт GitHub/)
    assert.match(signedIn, /Выйти из аккаунта/)
    assert.doesNotMatch(signedIn, /Войти через (GitHub|Google)|type="email"/)
    assert.match(signedIn, /После выхода черновики и история этого аккаунта остаются на этом устройстве/)
    // The provider is busy both while a stored session is restored and while signing out, so no button may name an action.
    const restoring = renderToStaticMarkup(createElement(PracticeAccountPanel, { ...props, busy: true, user: { id: 'github-user' } }))
    const signingOut = renderToStaticMarkup(createElement(PracticeAccountPanel, { ...props, busy: true }))
    assert.match(restoring, />Выйти из аккаунта<\/button>/)
    assert.match(signingOut, />Войти по email<\/button>/)
    assert.doesNotMatch(restoring + signingOut, /Выходим|Входим|Создаём/)
  } finally { await server.close() }
})
