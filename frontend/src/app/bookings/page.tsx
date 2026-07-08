'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { CalendarDays, MessageSquare } from 'lucide-react'
import DashboardNav from '@/components/DashboardNav'
import { api, isLoggedIn } from '@/lib/api'
import clsx from 'clsx'

interface BookingItem {
  id: number
  listing_id: number
  listing_title: string
  requester_id: number
  requester_name: string
  owner_id: number
  start_date: string
  end_date: string
  message: string | null
  status: 'pending' | 'confirmed' | 'rejected' | 'cancelled'
  created_at: string
}

const statusStyle: Record<string, string> = {
  pending:   'bg-yellow-100 text-yellow-700',
  confirmed: 'bg-green-100 text-green-700',
  rejected:  'bg-red-100 text-red-600',
  cancelled: 'bg-gray-100 text-gray-500',
}

export default function BookingsPage() {
  const router = useRouter()
  const [tab, setTab] = useState<'requests' | 'mine'>('mine')
  const [myRequests, setMyRequests] = useState<BookingItem[]>([])
  const [forMe, setForMe] = useState<BookingItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!isLoggedIn()) { router.push('/login'); return }
    Promise.all([
      api.get('/bookings/my-requests').then((r) => r.json()),
      api.get('/bookings/my-listings').then((r) => r.json()),
    ]).then(([mine, forme]) => {
      setMyRequests(Array.isArray(mine) ? mine : [])
      setForMe(Array.isArray(forme) ? forme : [])
    }).catch(() => {}).finally(() => setLoading(false))
  }, [router])

  const updateStatus = async (id: number, action: 'confirm' | 'reject' | 'cancel') => {
    const res = await api.put(`/bookings/${id}/${action}`, {})
    if (!res.ok) return
    const updated = await res.json()
    if (action === 'cancel') {
      setMyRequests((prev) => prev.map((b) => b.id === id ? { ...b, status: updated.status } : b))
    } else {
      setForMe((prev) => prev.map((b) => b.id === id ? { ...b, status: updated.status } : b))
    }
  }

  const fmt = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardNav />
      <div className="max-w-5xl mx-auto px-6 py-10">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Bookings</h1>
          <p className="text-sm text-gray-400 mt-1">Manage your booking requests</p>
        </div>

        <div className="flex gap-1 mb-6 bg-white border border-gray-100 rounded-xl p-1 w-fit">
          {[
            { id: 'mine' as const, label: `My requests (${myRequests.length})` },
            { id: 'requests' as const, label: `Requests for me (${forMe.length})` },
          ].map(({ id, label }) => (
            <button key={id} onClick={() => setTab(id)}
              className={clsx('px-4 py-2 rounded-lg text-sm font-medium transition-colors',
                tab === id ? 'bg-blue-600 text-white' : 'text-gray-500 hover:text-gray-900')}>
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-20 bg-white rounded-2xl border border-gray-100 animate-pulse" />)}
          </div>
        ) : tab === 'mine' ? (
          myRequests.length === 0 ? (
            <EmptyState msg="No booking requests yet" sub="Browse listings and request a booking" href="/browse" />
          ) : (
            <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50 text-xs text-gray-500">
                    <th className="text-left px-5 py-3 font-medium">Listing</th>
                    <th className="text-left px-5 py-3 font-medium">Dates</th>
                    <th className="text-left px-5 py-3 font-medium">Status</th>
                    <th className="text-right px-5 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {myRequests.map((b) => (
                    <tr key={b.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-4">
                        <Link href={`/listings/${b.listing_id}`} className="font-medium text-gray-900 hover:text-blue-600 transition-colors">
                          {b.listing_title}
                        </Link>
                        {b.message && <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{b.message}</p>}
                      </td>
                      <td className="px-5 py-4 text-gray-500 text-xs whitespace-nowrap">
                        <span className="flex items-center gap-1.5"><CalendarDays size={12} />{fmt(b.start_date)} → {fmt(b.end_date)}</span>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full capitalize ${statusStyle[b.status]}`}>{b.status}</span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link href={`/messages?to=${b.owner_id}&listing=${b.listing_id}&listingTitle=${encodeURIComponent(b.listing_title)}`}
                            className="text-xs text-blue-600 hover:text-blue-800 transition-colors px-3 py-1.5 rounded-lg border border-blue-200 hover:bg-blue-50 flex items-center gap-1">
                            <MessageSquare size={11} /> Message
                          </Link>
                          {b.status === 'pending' && (
                            <button onClick={() => updateStatus(b.id, 'cancel')}
                              className="text-xs text-red-500 hover:text-red-700 transition-colors px-3 py-1.5 rounded-lg border border-red-200 hover:bg-red-50">
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          forMe.length === 0 ? (
            <EmptyState msg="No booking requests on your listings" sub="Once someone requests a booking, it will appear here" href="/dashboard" />
          ) : (
            <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50 text-xs text-gray-500">
                    <th className="text-left px-5 py-3 font-medium">Requester</th>
                    <th className="text-left px-5 py-3 font-medium">Listing</th>
                    <th className="text-left px-5 py-3 font-medium">Dates</th>
                    <th className="text-left px-5 py-3 font-medium">Status</th>
                    <th className="text-right px-5 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {forMe.map((b) => (
                    <tr key={b.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-4">
                        <p className="font-medium text-gray-900">{b.requester_name}</p>
                        {b.message && <p className="text-xs text-gray-400 mt-0.5 line-clamp-1 max-w-[180px]">{b.message}</p>}
                      </td>
                      <td className="px-5 py-4">
                        <Link href={`/listings/${b.listing_id}`} className="text-gray-700 hover:text-blue-600 transition-colors">
                          {b.listing_title}
                        </Link>
                      </td>
                      <td className="px-5 py-4 text-gray-500 text-xs whitespace-nowrap">
                        <span className="flex items-center gap-1.5"><CalendarDays size={12} />{fmt(b.start_date)} → {fmt(b.end_date)}</span>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full capitalize ${statusStyle[b.status]}`}>{b.status}</span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link href={`/messages?to=${b.requester_id}&listing=${b.listing_id}&listingTitle=${encodeURIComponent(b.listing_title)}`}
                            className="text-xs text-blue-600 hover:text-blue-800 transition-colors px-3 py-1.5 rounded-lg border border-blue-200 hover:bg-blue-50 flex items-center gap-1">
                            <MessageSquare size={11} /> Message
                          </Link>
                          {b.status === 'pending' && (
                            <>
                              <button onClick={() => updateStatus(b.id, 'confirm')}
                                className="text-xs text-green-700 hover:text-green-800 transition-colors px-3 py-1.5 rounded-lg border border-green-200 hover:bg-green-50">
                                Confirm
                              </button>
                              <button onClick={() => updateStatus(b.id, 'reject')}
                                className="text-xs text-red-500 hover:text-red-700 transition-colors px-3 py-1.5 rounded-lg border border-red-200 hover:bg-red-50">
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>
    </div>
  )
}

function EmptyState({ msg, sub, href }: { msg: string; sub: string; href: string }) {
  return (
    <div className="text-center py-20">
      <CalendarDays size={40} className="text-gray-200 mx-auto mb-4" />
      <p className="text-gray-600 text-sm font-medium mb-1">{msg}</p>
      <p className="text-gray-400 text-xs mb-4">{sub}</p>
      <Link href={href} className="text-blue-600 text-sm font-medium hover:text-blue-700">Go →</Link>
    </div>
  )
}
