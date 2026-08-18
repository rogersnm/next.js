import { nextTestSetup } from 'e2e-utils'
import { retry } from 'next-test-utils'
import WebSocket from 'ws'

describe('atomic-dev-route-announcement', () => {
  const { next } = nextTestSetup({
    files: __dirname,
    env: {
      NEXT_TEST_DEV_ROUTE_SCAN_DELAY_MS: '3000',
    },
  })

  it('announces route changes only after they can be observed', async () => {
    let socket: WebSocket | undefined
    let responseAtAnnouncement:
      | Promise<{ status: number; body: string }>
      | undefined
    let removalObservedPublishedRouteScan: boolean | undefined
    let announcementError: unknown

    try {
      socket = new WebSocket(`ws://localhost:${next.appPort}/_next/hmr`, {
        origin: next.url,
      })
      await new Promise<void>((resolve, reject) => {
        socket!.once('open', resolve)
        socket!.once('error', reject)
      })
      socket.on('message', (data) => {
        try {
          const message = JSON.parse(data.toString())
          if (
            responseAtAnnouncement === undefined &&
            message.type === 'addedPage' &&
            message.data?.[0] === '/added/[slug]'
          ) {
            responseAtAnnouncement = next
              .fetch('/added/value')
              .then(async (response) => ({
                status: response.status,
                body: await response.text(),
              }))
          }
          if (
            removalObservedPublishedRouteScan === undefined &&
            message.type === 'removedPage' &&
            message.data?.[0] === '/added/[slug]'
          ) {
            removalObservedPublishedRouteScan = next.cliOutput.includes(
              '[next-test] dev route scan 2 published'
            )
          }
        } catch (error) {
          announcementError = error
        }
      })

      await next.patchFile(
        'app/added/[slug]/route.ts',
        `export function GET() { return new Response('added') }`
      )

      await retry(async () => {
        if (announcementError) throw announcementError
        expect(responseAtAnnouncement).toBeDefined()
      }, 15_000)
      expect(await responseAtAnnouncement).toEqual({
        status: 200,
        body: 'added',
      })

      await next.deleteFile('app/added/[slug]/route.ts')
      await retry(async () => {
        if (announcementError) throw announcementError
        expect(removalObservedPublishedRouteScan).toBeDefined()
      }, 15_000)
      expect(removalObservedPublishedRouteScan).toBe(true)
    } finally {
      if (socket && socket.readyState !== WebSocket.CLOSED) {
        const socketClosed = new Promise<void>((resolve) => {
          socket!.once('close', () => resolve())
        })
        socket.terminate()
        await socketClosed
      }
    }
  })
})
