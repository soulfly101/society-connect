'use client'
import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Briefcase, Lightbulb, Home, ShoppingBag, MapPin, DollarSign, Plus, Search, Bookmark, BookmarkCheck } from 'lucide-react'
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

const filters = ['All', 'Job', 'Skill', 'Rental', 'Sale']

export default function BrowsePage() {
  const router = useRouter()
  const [listings, setListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [isAuthed, setIsAuthed] = useState(false)
  const [savedIds, setSavedIds] = useState<Set<number>>(new Set())

  useEffect(() => {
    setIsAuthed(isLoggedIn())
    if (isLoggedIn()) {
      api.get('/saved/ids').then((r) => r.json()).then((ids: number[]) => {
        setSavedIds(new Set(ids))
      }).catch(() => {})
    }
  }, [])

  useEffect(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (filter !== 'All') params.set('type', filter.toLowerCase())
    if (search) params.set('search', search)
    const qs = params.toString() ? `?${params.toString()}` : ''
    api.get(`/listings/${qs}`)
      .then((r) => r.json())
      .then(setListings)
      .catch(() => setListings([]))
      .finally(() => setLoading(false))
  }, [filter, search])

  const toggleSave = useCallback(async (e: React.MouseEvent, listingId: number) => {
    e.preventDefault()
    e.stopPropagation()
    if (!isAuthed) { router.push('/login'); return }
    const isSaved = savedIds.has(listingId)
    setSavedIds((prev) => {
      const next = new Set(prev)
      isSaved ? next.delete(listingId) : next.add(listingId)
      return next
    })
    try {
      if (isSaved) {
        await api.delete(`/saved/${listingId}`)
      } else {
        await api.post(`/saved/${listingId}`, {})
      }
    } catch {
      // revert on error
      setSavedIds((prev) => {
        const next = new Set(prev)
        isSaved ? next.add(listingId) : next.delete(listingId)
        return next
      })
    }
  }, [isAuthed, savedIds, router])

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardNav />

      <div className="max-w-6xl mx-auto px-6 py-10">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Browse listings</h1>
            <p className="text-sm text-gray-400 mt-1">Discover jobs, skills, rentals, and more</p>
          </div>
          <Link
            href={isAuthed ? '/listings/new' : '/login'}
            className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            <Plus size={14} />
            Post a listing
          </Link>
        </div>

        {/* Search */}
        <form
          onSubmit={(e) => { e.preventDefault(); setSearch(searchInput) }}
          className="flex gap-2 mb-5"
        >
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search listings..."
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-white"
            />
          </div>
          <button type="submit" className="px-4 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 transition-colors">
            Search
          </button>
          {search && (
            <button type="button" onClick={() => { setSearch(''); setSearchInput('') }} className="px-4 py-2.5 border border-gray-200 text-gray-500 rounded-xl text-sm hover:bg-gray-50 transition-colors">
              Clear
            </button>
          )}
        </form>

        {/* Filter tabs */}
        <div className="flex gap-2 mb-8 flex-wrap">
          {filters.map((f) => (
            <button
              key={f}
              onClick={() => { setLoading(true); setFilter(f) }}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                filter === f
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-500 border border-gray-200 hover:border-gray-300'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-gray-100 animate-pulse overflow-hidden">
                <div className="h-40 bg-gray-100" />
                <div className="p-6 space-y-3">
                  <div className="h-4 bg-gray-100 rounded w-1/3" />
                  <div className="h-5 bg-gray-100 rounded w-2/3" />
                  <div className="h-3 bg-gray-100 rounded w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : listings.length === 0 ? (
          <div className="text-center py-24">
            <p className="text-gray-400 text-sm">No listings found. Be the first to post!</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {listings.map((listing) => {
              const cfg = typeConfig[listing.type] ?? typeConfig.job
              const Icon = cfg.icon
              const isSaved = savedIds.has(listing.id)
              const firstImage = listing.image_urls?.[0]
              return (
                <Link
                  key={listing.id}
                  href={`/listings/${listing.id}`}
                  className="bg-white rounded-2xl border border-gray-100 hover:shadow-lg hover:shadow-gray-100 transition-all flex flex-col overflow-hidden"
                >
                  {/* Thumbnail */}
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
                        onClick={(e) => toggleSave(e, listing.id)}
                        className={`p-1.5 rounded-lg transition-colors ${isSaved ? 'text-blue-600 hover:bg-blue-50' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'}`}
                        title={isSaved ? 'Remove from saved' : 'Save listing'}
                      >
                        {isSaved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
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
