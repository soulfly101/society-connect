'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Users, LayoutList, BarChart3, CheckCircle, Trash2, ShieldCheck, ShieldOff, Search } from 'lucide-react'
import DashboardNav from '@/components/DashboardNav'
import { api } from '@/lib/api'
import clsx from 'clsx'

interface Stats {
  total_users: number
  new_users_30d: number
  total_listings: number
  active_listings: number
  total_reviews: number
  listings_by_type: Record<string, number>
}

interface AdminUser {
  id: number
  name: string
  email: string
  verified: boolean
  is_admin: boolean
  listing_count: number
  created_at: string
}

interface AdminListing {
  id: number
  title: string
  type: string
  status: string
  location: string | null
  price: number | null
  user_id: number
  owner_name: string
  created_at: string
}

const typeBadge: Record<string, string> = {
  job:    'bg-blue-100 text-blue-600',
  skill:  'bg-violet-100 text-violet-600',
  rental: 'bg-emerald-100 text-emerald-600',
  sale:   'bg-orange-100 text-orange-600',
}

const statusBadge: Record<string, string> = {
  active: 'bg-green-100 text-green-700',
  paused: 'bg-yellow-100 text-yellow-700',
  closed: 'bg-gray-100 text-gray-500',
}

type Tab = 'overview' | 'users' | 'listings'

export default function AdminPage() {
  const router = useRouter()
  const [tab, setTab] = useState<Tab>('overview')
  const [stats, setStats] = useState<Stats | null>(null)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [listings, setListings] = useState<AdminListing[]>([])
  const [loading, setLoading] = useState(true)
  const [userSearch, setUserSearch] = useState('')
  const [listingFilter, setListingFilter] = useState('all')

  useEffect(() => {
    api.get('/users/me')
      .then((r) => r.json())
      .then((profile) => {
        if (!profile.is_admin) { router.push('/dashboard'); return }
        return Promise.all([
          api.get('/admin/stats').then((r) => r.json()),
          api.get('/admin/users').then((r) => r.json()),
          api.get('/admin/listings').then((r) => r.json()),
        ])
      })
      .then((results) => {
        if (!results) return
        const [s, u, l] = results
        setStats(s)
        setUsers(u)
        setListings(l)
      })
      .catch(() => router.push('/login'))
      .finally(() => setLoading(false))
  }, [router])

  const handleVerify = async (userId: number) => {
    const res = await api.put(`/admin/users/${userId}/verify`, {})
    if (res.ok) {
      const data = await res.json()
      setUsers((prev) => prev.map((u) => u.id === userId ? { ...u, verified: data.verified } : u))
    }
  }

  const handleDeleteUser = async (userId: number, name: string) => {
    if (!confirm(`Delete user "${name}"? This will also delete all their listings.`)) return
    const res = await api.delete(`/admin/users/${userId}`)
    if (res.ok) setUsers((prev) => prev.filter((u) => u.id !== userId))
  }

  const handleToggleAdmin = async (userId: number) => {
    const res = await api.put(`/admin/users/${userId}/make-admin`, {})
    if (res.ok) {
      const data = await res.json()
      setUsers((prev) => prev.map((u) => u.id === userId ? { ...u, is_admin: data.is_admin } : u))
    }
  }

  const handleDeleteListing = async (listingId: number, title: string) => {
    if (!confirm(`Delete listing "${title}"?`)) return
    const res = await api.delete(`/admin/listings/${listingId}`)
    if (res.ok) setListings((prev) => prev.filter((l) => l.id !== listingId))
  }

  const handleListingStatus = async (listingId: number, status: string) => {
    const res = await api.put(`/admin/listings/${listingId}/status`, { status })
    if (res.ok) {
      setListings((prev) => prev.map((l) => l.id === listingId ? { ...l, status } : l))
    }
  }

  const filteredUsers = users.filter((u) =>
    u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.email.toLowerCase().includes(userSearch.toLowerCase())
  )

  const filteredListings = listingFilter === 'all'
    ? listings
    : listings.filter((l) => l.status === listingFilter)

  const tabs: { id: Tab; label: string; icon: typeof BarChart3 }[] = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'users', label: `Users (${users.length})`, icon: Users },
    { id: 'listings', label: `Listings (${listings.length})`, icon: LayoutList },
  ]

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <DashboardNav />
        <div className="max-w-6xl mx-auto px-6 py-10 animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4" />
          <div className="grid grid-cols-4 gap-4">
            {[1,2,3,4].map((i) => <div key={i} className="h-24 bg-gray-100 rounded-2xl" />)}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardNav />

      <div className="max-w-6xl mx-auto px-6 py-10">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Admin panel</h1>
          <p className="text-sm text-gray-400 mt-1">Manage users, listings, and platform stats</p>
        </div>

        {/* Tab bar */}
        <div className="flex gap-1 mb-8 bg-white border border-gray-100 rounded-xl p-1 w-fit">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={clsx(
                'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
                tab === id ? 'bg-blue-600 text-white' : 'text-gray-500 hover:text-gray-900'
              )}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>

        {/* Overview */}
        {tab === 'overview' && stats && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Total users', value: stats.total_users, sub: `+${stats.new_users_30d} this month` },
                { label: 'Total listings', value: stats.total_listings, sub: `${stats.active_listings} active` },
                { label: 'Total reviews', value: stats.total_reviews, sub: 'all time' },
                { label: 'Active listings', value: stats.active_listings, sub: `of ${stats.total_listings} total` },
              ].map(({ label, value, sub }) => (
                <div key={label} className="bg-white rounded-2xl border border-gray-100 p-6">
                  <p className="text-xs text-gray-400 mb-1">{label}</p>
                  <p className="text-3xl font-bold text-gray-900">{value}</p>
                  <p className="text-xs text-gray-400 mt-1">{sub}</p>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 p-6">
              <h2 className="text-sm font-semibold text-gray-900 mb-4">Listings by type</h2>
              <div className="space-y-3">
                {Object.entries(stats.listings_by_type).map(([type, count]) => {
                  const pct = stats.total_listings > 0 ? Math.round((count / stats.total_listings) * 100) : 0
                  return (
                    <div key={type}>
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full capitalize ${typeBadge[type] ?? 'bg-gray-100 text-gray-600'}`}>{type}</span>
                        <span className="text-xs text-gray-500">{count} ({pct}%)</span>
                      </div>
                      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* Users */}
        {tab === 'users' && (
          <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
            <div className="p-5 border-b border-gray-100 flex items-center gap-3">
              <div className="relative flex-1 max-w-xs">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search by name or email..."
                  className="w-full pl-8 pr-4 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50 text-xs text-gray-500">
                    <th className="text-left px-5 py-3 font-medium">Name</th>
                    <th className="text-left px-5 py-3 font-medium">Email</th>
                    <th className="text-center px-5 py-3 font-medium">Verified</th>
                    <th className="text-center px-5 py-3 font-medium">Admin</th>
                    <th className="text-center px-5 py-3 font-medium">Listings</th>
                    <th className="text-left px-5 py-3 font-medium">Joined</th>
                    <th className="text-right px-5 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-3.5 font-medium text-gray-900">{u.name}</td>
                      <td className="px-5 py-3.5 text-gray-500">{u.email}</td>
                      <td className="px-5 py-3.5 text-center">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${u.verified ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                          {u.verified ? 'Yes' : 'No'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        {u.is_admin && <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">Admin</span>}
                      </td>
                      <td className="px-5 py-3.5 text-center text-gray-500">{u.listing_count}</td>
                      <td className="px-5 py-3.5 text-gray-400 text-xs">{new Date(u.created_at).toLocaleDateString()}</td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleVerify(u.id)}
                            title={u.verified ? 'Unverify' : 'Verify'}
                            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-green-600 transition-colors"
                          >
                            <CheckCircle size={15} />
                          </button>
                          <button
                            onClick={() => handleToggleAdmin(u.id)}
                            title={u.is_admin ? 'Remove admin' : 'Make admin'}
                            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-blue-600 transition-colors"
                          >
                            {u.is_admin ? <ShieldOff size={15} /> : <ShieldCheck size={15} />}
                          </button>
                          <button
                            onClick={() => handleDeleteUser(u.id, u.name)}
                            title="Delete user"
                            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-red-500 transition-colors"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center text-gray-400 text-sm">No users found</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Listings */}
        {tab === 'listings' && (
          <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
            <div className="p-5 border-b border-gray-100 flex gap-2">
              {['all', 'active', 'paused', 'closed'].map((f) => (
                <button
                  key={f}
                  onClick={() => setListingFilter(f)}
                  className={clsx(
                    'px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors',
                    listingFilter === f ? 'bg-blue-600 text-white' : 'text-gray-500 border border-gray-200 hover:border-gray-300'
                  )}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50 text-xs text-gray-500">
                    <th className="text-left px-5 py-3 font-medium">Title</th>
                    <th className="text-left px-5 py-3 font-medium">Type</th>
                    <th className="text-left px-5 py-3 font-medium">Status</th>
                    <th className="text-left px-5 py-3 font-medium">Owner</th>
                    <th className="text-left px-5 py-3 font-medium">Created</th>
                    <th className="text-right px-5 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredListings.map((l) => (
                    <tr key={l.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-3.5 font-medium text-gray-900 max-w-[200px] truncate">{l.title}</td>
                      <td className="px-5 py-3.5">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full capitalize ${typeBadge[l.type] ?? 'bg-gray-100 text-gray-600'}`}>{l.type}</span>
                      </td>
                      <td className="px-5 py-3.5">
                        <select
                          value={l.status}
                          onChange={(e) => handleListingStatus(l.id, e.target.value)}
                          className={`text-xs font-medium px-2 py-0.5 rounded-full border-0 outline-none cursor-pointer ${statusBadge[l.status] ?? 'bg-gray-100 text-gray-500'}`}
                        >
                          <option value="active">active</option>
                          <option value="paused">paused</option>
                          <option value="closed">closed</option>
                        </select>
                      </td>
                      <td className="px-5 py-3.5 text-gray-500">{l.owner_name}</td>
                      <td className="px-5 py-3.5 text-gray-400 text-xs">{new Date(l.created_at).toLocaleDateString()}</td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => handleDeleteListing(l.id, l.title)}
                          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-red-500 transition-colors"
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredListings.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-5 py-10 text-center text-gray-400 text-sm">No listings found</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
