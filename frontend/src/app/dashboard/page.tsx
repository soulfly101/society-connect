'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Plus, Briefcase, Lightbulb, Home, ShoppingBag, Pencil, Trash2, MapPin, DollarSign } from 'lucide-react'
import DashboardNav from '@/components/DashboardNav'
import { api, isLoggedIn, getUser } from '@/lib/api'

interface Listing {
  id: number
  title: string
  description: string
  type: 'job' | 'skill' | 'rental' | 'sale'
  price: number | null
  price_type: string | null
  location: string | null
  status: 'active' | 'paused' | 'closed'
  created_at: string
}

const typeConfig = {
  job:     { label: 'Job',     icon: Briefcase,  bg: 'bg-blue-50',    text: 'text-blue-600',    badge: 'bg-blue-100 text-blue-600' },
  skill:   { label: 'Skill',   icon: Lightbulb,  bg: 'bg-violet-50',  text: 'text-violet-600',  badge: 'bg-violet-100 text-violet-600' },
  rental:  { label: 'Rental',  icon: Home,        bg: 'bg-emerald-50', text: 'text-emerald-600', badge: 'bg-emerald-100 text-emerald-600' },
  sale:    { label: 'Sale',    icon: ShoppingBag, bg: 'bg-orange-50',  text: 'text-orange-600',  badge: 'bg-orange-100 text-orange-600' },
}

const statusConfig = {
  active: 'bg-green-100 text-green-700',
  paused: 'bg-yellow-100 text-yellow-700',
  closed: 'bg-gray-100 text-gray-500',
}

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

export default function DashboardPage() {
  const router = useRouter()
  const [listings, setListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [deleting, setDeleting] = useState<number | null>(null)

  useEffect(() => {
    if (!isLoggedIn()) {
      router.push('/login')
      return
    }
    setName(getUser()?.name.split(' ')[0] || 'there')
    fetchListings()
  }, [router])

  const fetchListings = async () => {
    try {
      const res = await api.get('/listings/my-listings')
      if (res.ok) {
        const data = await res.json()
        setListings(data)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this listing?')) return
    setDeleting(id)
    try {
      const res = await api.delete(`/listings/${id}`)
      if (res.ok) setListings((prev) => prev.filter((l) => l.id !== id))
    } finally {
      setDeleting(null)
    }
  }

  const active = listings.filter((l) => l.status === 'active').length
  const paused = listings.filter((l) => l.status === 'paused').length

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardNav />

      <div className="max-w-6xl mx-auto px-6 py-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
              {greeting()}, {name} 👋
            </h1>
            <p className="text-sm text-gray-400 mt-1">Here are all your listings</p>
          </div>
          <Link
            href="/listings/new"
            className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl text-sm font-medium hover:bg-blue-700 transition-colors shadow-sm"
          >
            <Plus size={15} />
            New listing
          </Link>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-10">
          {[
            { label: 'Total listings', value: listings.length },
            { label: 'Active', value: active },
            { label: 'Paused', value: paused },
          ].map((s) => (
            <div key={s.label} className="bg-white rounded-2xl border border-gray-100 p-5">
              <div className="text-2xl font-bold text-gray-900">{s.value}</div>
              <div className="text-xs text-gray-400 mt-1">{s.label}</div>
            </div>
          ))}
        </div>

        {/* Listings */}
        {loading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-gray-100 p-6 animate-pulse">
                <div className="h-4 bg-gray-100 rounded w-1/3 mb-3" />
                <div className="h-5 bg-gray-100 rounded w-2/3 mb-2" />
                <div className="h-3 bg-gray-100 rounded w-full" />
              </div>
            ))}
          </div>
        ) : listings.length === 0 ? (
          <div className="text-center py-24">
            <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Plus size={24} className="text-blue-600" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">No listings yet</h2>
            <p className="text-gray-400 text-sm mb-6">
              Post a job, share a skill, or list something for rent or sale.
            </p>
            <Link
              href="/listings/new"
              className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-xl text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              <Plus size={14} />
              Post your first listing
            </Link>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {listings.map((listing) => {
              const cfg = typeConfig[listing.type] ?? typeConfig.job
              const Icon = cfg.icon
              return (
                <div
                  key={listing.id}
                  className="bg-white rounded-2xl border border-gray-100 p-6 hover:shadow-lg hover:shadow-gray-100 transition-all flex flex-col"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className={`w-9 h-9 ${cfg.bg} rounded-xl flex items-center justify-center`}>
                      <Icon size={16} className={cfg.text} />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${statusConfig[listing.status]}`}>
                        {listing.status}
                      </span>
                    </div>
                  </div>

                  <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${cfg.badge} self-start mb-3`}>
                    {cfg.label}
                  </span>

                  <h3 className="font-semibold text-gray-900 mb-1 leading-snug">{listing.title}</h3>
                  <p className="text-xs text-gray-400 leading-relaxed mb-4 flex-1 line-clamp-2">
                    {listing.description}
                  </p>

                  <div className="flex items-center gap-3 text-xs text-gray-400 mb-4">
                    {listing.price != null && (
                      <span className="flex items-center gap-1">
                        <DollarSign size={11} />
                        {listing.price} {listing.price_type && `/ ${listing.price_type}`}
                      </span>
                    )}
                    {listing.location && (
                      <span className="flex items-center gap-1">
                        <MapPin size={11} />
                        {listing.location}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-4 border-t border-gray-50">
                    <Link
                      href={`/listings/${listing.id}/edit`}
                      className="flex-1 flex items-center justify-center gap-1.5 text-xs text-gray-500 hover:text-blue-600 border border-gray-200 hover:border-blue-200 py-2 rounded-lg transition-colors"
                    >
                      <Pencil size={12} />
                      Edit
                    </Link>
                    <button
                      onClick={() => handleDelete(listing.id)}
                      disabled={deleting === listing.id}
                      className="flex-1 flex items-center justify-center gap-1.5 text-xs text-gray-500 hover:text-red-600 border border-gray-200 hover:border-red-200 py-2 rounded-lg transition-colors disabled:opacity-50"
                    >
                      <Trash2 size={12} />
                      {deleting === listing.id ? '...' : 'Delete'}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
