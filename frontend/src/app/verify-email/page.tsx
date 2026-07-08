'use client'
import { useEffect, useState, Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { CheckCircle, XCircle } from 'lucide-react'
import GeometricCanvas from '@/components/GeometricCanvas'

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'

function VerifyEmailInner() {
  const searchParams = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!token) { setStatus('error'); setMessage('No verification token provided.'); return }
    fetch(`${BASE}/auth/verify-email?token=${encodeURIComponent(token)}`, { credentials: 'include' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (res.ok) {
          setStatus('success')
          setMessage(data.message ?? 'Email verified successfully.')
        } else {
          setStatus('error')
          setMessage(data.detail ?? 'Verification failed. The link may have expired.')
        }
      })
      .catch(() => { setStatus('error'); setMessage('Network error. Please try again.') })
  }, [token])

  return (
    <div className="min-h-screen flex items-center justify-center px-6 relative">
      <GeometricCanvas />

      <div className="relative z-10 bg-white rounded-2xl shadow-xl shadow-gray-100 border border-gray-100 p-10 w-full max-w-md text-center">
        <div className="flex items-center gap-2.5 mb-8 justify-center">
          <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center shadow-sm">
            <span className="text-white font-bold text-xs">SC</span>
          </div>
          <span className="font-semibold text-gray-900 text-sm tracking-tight">Society Connect</span>
        </div>

        {status === 'loading' && (
          <div>
            <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto mb-5 animate-pulse">
              <div className="w-6 h-6 bg-blue-200 rounded-full" />
            </div>
            <p className="text-sm text-gray-400">Verifying your email…</p>
          </div>
        )}

        {status === 'success' && (
          <div>
            <div className="w-14 h-14 bg-green-50 rounded-2xl flex items-center justify-center mx-auto mb-5">
              <CheckCircle size={24} className="text-green-600" />
            </div>
            <h1 className="text-xl font-bold text-gray-900 mb-2">Email verified</h1>
            <p className="text-sm text-gray-400 mb-6">{message}</p>
            <Link
              href="/browse"
              className="inline-block bg-blue-600 text-white px-6 py-3 rounded-xl text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              Continue to browse
            </Link>
          </div>
        )}

        {status === 'error' && (
          <div>
            <div className="w-14 h-14 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-5">
              <XCircle size={24} className="text-red-500" />
            </div>
            <h1 className="text-xl font-bold text-gray-900 mb-2">Verification failed</h1>
            <p className="text-sm text-gray-400 mb-6">{message}</p>
            <Link
              href="/login"
              className="inline-block bg-blue-600 text-white px-6 py-3 rounded-xl text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              Back to sign in
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-50" />}>
      <VerifyEmailInner />
    </Suspense>
  )
}
