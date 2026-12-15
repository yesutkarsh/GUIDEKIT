'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ApiError, api } from '@/lib/api'
import { loginUrl } from '@/lib/auth'

type State = 'accepting' | 'accepted' | 'error'
const pendingInvitationKey = 'guidekit_pending_invitation'

export default function AcceptInvitationPage() {
  const router = useRouter()
  const [state, setState] = useState<State>('accepting')
  const [message, setMessage] = useState('Verifying your invitation…')

  useEffect(() => {
    const token = window.location.hash.slice(1) || sessionStorage.getItem(pendingInvitationKey) || ''
    window.history.replaceState({}, '', window.location.pathname)
    if (!token) {
      setState('error')
      setMessage('This invitation link is missing its one-time token.')
      return
    }
    sessionStorage.setItem(pendingInvitationKey, token)
    api.invitations.accept(token)
      .then(() => {
        sessionStorage.removeItem(pendingInvitationKey)
        setState('accepted')
        setMessage('Your workspace and project access are ready.')
      })
      .catch((caught) => {
        if (caught instanceof ApiError && caught.status === 401) {
          router.replace(loginUrl('/invite/accept'))
          return
        }
        setState('error')
        setMessage(caught instanceof Error ? caught.message : 'This invitation could not be accepted.')
      })
  }, [router])

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-950 px-6 text-neutral-300 antialiased">
      <section className="w-full max-w-md rounded-2xl border border-neutral-800 bg-neutral-900/60 p-6 text-left">
        <p className="font-mono text-xs text-neutral-600">Workspace invitation</p>
        <h1 className="mt-4 text-2xl font-medium tracking-tight text-white">
          {state === 'accepted' ? 'Access granted' : state === 'error' ? 'Invitation unavailable' : 'Checking access'}
        </h1>
        <p className={`mt-3 text-sm leading-relaxed ${state === 'error' ? 'text-red-300' : 'text-neutral-500'}`} role={state === 'error' ? 'alert' : 'status'}>{message}</p>
        {state !== 'accepting' && (
          <Link href="/dashboard" className="mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-white px-4 text-sm font-medium text-neutral-950 transition-colors hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500">
            Open dashboard
          </Link>
        )}
      </section>
    </main>
  )
}
