import { createMiddleware } from 'hono/factory'

export type AuthVariables = { userId: string }

export const authMiddleware = createMiddleware<{
  Variables: AuthVariables
}>(async (c, next) => {
  const userId =
    c.req.header('x-reddit-user-id') ||
    c.req.header('x-devvit-user-id') ||
    'anonymous'
  c.set('userId', userId)
  await next()
})
