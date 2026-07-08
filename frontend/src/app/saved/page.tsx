'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Briefcase, Lightbulb, Home, ShoppingBag, MapPin, DollarSign, BookmarkCheck, Bookmark } from 'lucide-react'
import DashboardNav from '@/components/DashboardNav'
import { api, isLoggedIn } from '@/lib/api'

interface Listing {
  id: number
  title: string
  description: string
  type: 'job' | 'skill' | 'rental' | 'sale'
  price: number | null
  price_type: string | null
  location: string | null
  image_urls: string[]
  status: string
  user_id: number
  created_at: string
}

const typeConfig = {
  job:    { label: 'Job',    icon: Briefcase,  badge: 'bg-blue-100 text-blue-600',       bg: 'bg-blue-50',    text: 'text-blue-600' },
  skill:  { label: 'Skill',  icon: Lightbulb,  badge: 'bg-violet-100 text-violet-600',   bg: 'bg-violet-50',  text: 'text-violet-600' },
  rental: { label: 'Rental', icon: Home,        badge: 'bg-emerald-100 text-emerald-600', bg: 'bg-emerald-50', text: 'text-emerald-600' },
  sale:   { label: 'Sale',   icon: ShoppingBag, badge: 'bg-orange-100 text-orange-600',   bg: 'bg-orange-50',  text: 'text-orange-600' },
}

export default function SavedPage() {
  const router = useRouter()
  const [listings, setListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!isLoggedIn()) { router.push('/login'); return }
    api.get('/saved/')
      .then((r) => r.json())
      .then((data) => setListings(Array.isArray(data) ? data : []))
      .catch(() => setListings([]))
      .finally(() => setLoading(false))
  }, [router])

  const unsave = async (e: React.MouseEvent, listingId: number) => {
    e.preventDefault()
    e.stopPropagation()
    await api.delete(`/saved/${listingId}`)
    setListings((prev) => prev.filter((l) => l.id !== listingId))
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardNav />

      <div className="max-w-6xl mx-auto px-6 py-10">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Saved listings</h1>
          <p className="text-sm text-gray-400 mt-1">Listings you've bookmarked for later</p>
        </div>

        {loading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-gray-100 animate-pulse overflow-hidden">
                <div className="h-40 bg-gray-100" />
                <div className="p-6 space-y-3">
                  <div className="h-4 bg-gray-100 rounded w-1/3" />
                  <div className="h-5 bg-gray-100 rounded w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : listings.length === 0 ? (
          <div className="text-center py-24">
            <BookmarkCheck size={40} className="text-gray-200 mx-auto mb-4" />
            <p className="text-gray-400 text-sm mb-4">No saved listings yet</p>
            <Link href="/browse" className="text-blue-600 text-sm font-medium hover:text-blue-700">
              Browse listings →
            </Link>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {listings.map((listing) => {
              const cfg = typeConfig[listing.type] ?? typeConfig.job
              const Icon = cfg.icon
              const firstImage = listing.image_urls?.[0]
              return (
                <Link
                  key={listing.id}
                  href={`/listings/${listing.id}`}
                  className="bg-white rounded-2xl border border-gray-100 hover:shadow-lg hover:shadow-gray-100 transition-all flex flex-col overflow-hidden"
                >
                  {firstImage ? (
                    <img src={firstImage} alt={listing.title} className="w-full h-40 object-cover" />
                  ) : (
                    <div className={`w-full h-40 ${cfg.bg} flex items-center justify-center`}>
                      <Icon size={32} className={`${cfg.text} opacity-30`} />
                    </div>
                  )}

                  <div className="p-5 flex flex-col flex-1">
                    <div className="flex items-center justify-between mb-3">
                      <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${cfg.badge}`}>
                        {cfg.label}
                      </span>
                      <button
                        onClick={(e) => unsave(e, listing.id)}
                        className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors"
                        title="Remove from saved"
                      >
                        <BookmarkCheck size={16} />
                      </button>
                    </div>

                    <h3 className="font-semibold text-gray-900 mb-1 leading-snug">{listing.title}</h3>
                    <p className="text-xs text-gray-400 leading-relaxed mb-4 flex-1 line-clamp-3">
                      {listing.description}
                    </p>

                    <div className="flex items-center gap-3 text-xs text-gray-400">
                      {listing.price != null && (
                        <span className="flex items-center gap-1">
                          <DollarSign size={11} />
                          {listing.price}
                          {listing.price_type && ` / ${listing.price_type}`}
                        </span>
                      )}
                      {listing.location && (
                        <span className="flex items-center gap-1">
                          <MapPin size={11} />
                          {listing.location}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
