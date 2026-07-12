'use client'
import { useEffect, useState, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft, MapPin, DollarSign, Star, User, Briefcase, Lightbulb,
  Home, ShoppingBag, Phone, Mail, Bookmark, BookmarkCheck,
  ChevronLeft, ChevronRight, CalendarDays, MessageSquare,
} from 'lucide-react'
import DashboardNav from '@/components/DashboardNav'
import { api, isLoggedIn, getUser } from '@/lib/api'

interface Listing {
  id: number; title: string; description: string
  type: 'job' | 'skill' | 'rental' | 'sale'
  price: number | null; price_type: string | null
  location: string | null; image_urls: string[]; video_urls: string[]
  status: string; user_id: number; created_at: string
}
interface Owner { id: number; name: string; email: string; phone: string | null; bio: string | null; avatar_url: string | null }
interface Review { id: number; rating: number; comment: string | null; reviewer_id: number; reviewee_id: number; listing_id: number; created_at: string }

const typeConfig = {
  job:    { label: 'Job',    icon: Briefcase,  badge: 'bg-blue-100 text-blue-600',       bg: 'bg-blue-50',    text: 'text-blue-600' },
  skill:  { label: 'Skill',  icon: Lightbulb,  badge: 'bg-violet-100 text-violet-600',   bg: 'bg-violet-50',  text: 'text-violet-600' },
  rental: { label: 'Rental', icon: Home,        badge: 'bg-emerald-100 text-emerald-600', bg: 'bg-emerald-50', text: 'text-emerald-600' },
  sale:   { label: 'Sale',   icon: ShoppingBag, badge: 'bg-orange-100 text-orange-600',   bg: 'bg-orange-50',  text: 'text-orange-600' },
}

function StarRating({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((s) => (
        <button key={s} type="button" onClick={() => onChange(s)}
          className={`text-xl transition-colors ${s <= value ? 'text-yellow-400' : 'text-gray-200 hover:text-yellow-200'}`}>★</button>
      ))}
    </div>
  )
}

function AvailabilityCalendar({
  listingId, isOwner, isAuthed,
}: { listingId: number; isOwner: boolean; isAuthed: boolean }) {
  const today = new Date()
  const [year, setYear] = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth())
  const [blocked, setBlocked] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get(`/bookings/availability/${listingId}`)
      .then((r) => r.json())
      .then((dates: string[]) => setBlocked(new Set(dates)))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [listingId])

  const toggleDate = useCallback(async (dateStr: string) => {
    if (!isOwner) return
    const next = new Set(blocked)
    if (next.has(dateStr)) {
      next.delete(dateStr)
      setBlocked(next)
      await api.delete(`/bookings/availability/${listingId}/${dateStr}`)
    } else {
      next.add(dateStr)
      setBlocked(next)
      await api.post(`/bookings/availability/${listingId}`, { dates: [dateStr] })
    }
  }, [blocked, isOwner, listingId])

  const prevMonth = () => { if (month === 0) { setMonth(11); setYear(y => y - 1) } else setMonth(m => m - 1) }
  const nextMonth = () => { if (month === 11) { setMonth(0); setYear(y => y + 1) } else setMonth(m => m + 1) }

  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const monthName = new Date(year, month).toLocaleString('default', { month: 'long', year: 'numeric' })
  const days = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

  const pad = (n: number) => String(n).padStart(2, '0')

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-6 mb-6">
      <div className="flex items-center gap-2 mb-4">
        <CalendarDays size={16} className="text-gray-400" />
        <h2 className="text-sm font-semibold text-gray-900">
          {isOwner ? 'Manage availability' : 'Check availability'}
        </h2>
        {isOwner && <span className="text-xs text-gray-400 ml-1">— click a date to block / unblock</span>}
      </div>

      {loading ? (
        <div className="h-48 bg-gray-50 animate-pulse rounded-xl" />
      ) : (
        <>
          <div className="flex items-center justify-between mb-3">
            <button onClick={prevMonth} className="p-1 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors"><ChevronLeft size={16} /></button>
            <span className="text-sm font-medium text-gray-700">{monthName}</span>
            <button onClick={nextMonth} className="p-1 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors"><ChevronRight size={16} /></button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {days.map((d) => <div key={d} className="text-xs text-gray-400 py-1 font-medium">{d}</div>)}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {Array.from({ length: firstDay }).map((_, i) => <div key={`e-${i}`} />)}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1
              const dateStr = `${year}-${pad(month + 1)}-${pad(day)}`
              const isPast = new Date(year, month, day) < new Date(today.getFullYear(), today.getMonth(), today.getDate())
              const isBlocked = blocked.has(dateStr)
              return (
                <button
                  key={day}
                  onClick={() => !isPast && toggleDate(dateStr)}
                  disabled={isPast || (!isOwner)}
                  className={`text-xs py-1.5 rounded-lg transition-colors font-medium
                    ${isPast ? 'text-gray-200 cursor-default' :
                    isBlocked ? 'bg-red-100 text-red-600 ' + (isOwner ? 'hover:bg-red-200 cursor-pointer' : 'cursor-default') :
                    isOwner ? 'hover:bg-green-100 text-gray-700 cursor-pointer' : 'text-gray-700'}`}
                >
                  {day}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-4 mt-3 text-xs text-gray-400">
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-red-100 inline-block" /> Unavailable</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-white border border-gray-200 inline-block" /> Available</span>
          </div>
        </>
      )}
    </div>
  )
}

export default function ListingDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string
  const [listing, setListing] = useState<Listing | null>(null)
  const [owner, setOwner] = useState<Owner | null>(null)
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const [isAuthed, setIsAuthed] = useState(false)
  const [currentUserId, setCurrentUserId] = useState<number | null>(null)
  const [isSaved, setIsSaved] = useState(false)
  const [saveLoading, setSaveLoading] = useState(false)
  const [emailCopied, setEmailCopied] = useState(false)

  // Booking form
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [bookingMsg, setBookingMsg] = useState('')
  const [booking, setBooking] = useState(false)
  const [bookingSuccess, setBookingSuccess] = useState(false)
  const [bookingError, setBookingError] = useState('')

  // Review form
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [reviewError, setReviewError] = useState('')
  const [reviewSuccess, setReviewSuccess] = useState(false)

  useEffect(() => {
    const authed = isLoggedIn()
    setIsAuthed(authed)
    const user = getUser()
    if (user) setCurrentUserId(user.id)
    Promise.all([
      api.get(`/listings/${id}`).then((r) => r.json()),
      api.get(`/reviews/listing/${id}`).then((r) => r.json()),
    ]).then(async ([l, r]) => {
      setListing(l)
      setReviews(Array.isArray(r) ? r : [])
      try {
        const ownerRes = await api.get(`/users/${l.user_id}`)
        if (ownerRes.ok) setOwner(await ownerRes.json())
      } catch { /* non-critical */ }
      if (authed) {
        try {
          const savedRes = await api.get('/saved/ids')
          if (savedRes.ok) { const ids: number[] = await savedRes.json(); setIsSaved(ids.includes(l.id)) }
        } catch { /* non-critical */ }
      }
    }).finally(() => setLoading(false))
  }, [id])

  const toggleSave = async () => {
    if (!isAuthed) { router.push('/login'); return }
    setSaveLoading(true)
    const next = !isSaved; setIsSaved(next)
    try {
      if (next) await api.post(`/saved/${listing!.id}`, {})
      else await api.delete(`/saved/${listing!.id}`)
    } catch { setIsSaved(!next) }
    finally { setSaveLoading(false) }
  }

  const copyEmail = async () => {
    if (!owner) return
    await navigator.clipboard.writeText(owner.email)
    setEmailCopied(true)
    setTimeout(() => setEmailCopied(false), 2000)
  }

  const handleBooking = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!startDate || !endDate) { setBookingError('Please select both dates'); return }
    setBooking(true); setBookingError('')
    try {
      const res = await api.post('/bookings/', {
        listing_id: listing!.id,
        start_date: startDate,
        end_date: endDate,
        message: bookingMsg || null,
      })
      if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.detail || 'Booking failed') }
      setBookingSuccess(true)
      setStartDate(''); setEndDate(''); setBookingMsg('')
    } catch (err) { setBookingError(err instanceof Error ? err.message : 'Something went wrong') }
    finally { setBooking(false) }
  }

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (rating === 0) { setReviewError('Please select a rating'); return }
    setSubmitting(true); setReviewError('')
    try {
      const res = await api.post('/reviews/', { rating, comment: comment || null, reviewee_id: listing!.user_id, listing_id: listing!.id })
      if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.detail || 'Failed to submit') }
      const newReview = await res.json()
      setReviews((prev) => [newReview, ...prev])
      setRating(0); setComment('')
      setReviewSuccess(true); setTimeout(() => setReviewSuccess(false), 3000)
    } catch (err) { setReviewError(err instanceof Error ? err.message : 'Something went wrong') }
    finally { setSubmitting(false) }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <DashboardNav />
        <div className="max-w-3xl mx-auto px-6 py-10 animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-2/3" />
          <div className="h-48 bg-gray-100 rounded-2xl" />
        </div>
      </div>
    )
  }

  if (!listing) return null

  const cfg = typeConfig[listing.type] ?? typeConfig.job
  const Icon = cfg.icon
  const avgRating = reviews.length > 0 ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : null
  const isOwner = currentUserId === listing.user_id
  const waMessage = encodeURIComponent(`Hi, I saw your listing "${listing.title}" on Society Connect`)
  const gmailUrl = owner
    ? `https://mail.google.com/mail/?view=cm&to=${encodeURIComponent(owner.email)}&su=${encodeURIComponent(`Re: ${listing.title}`)}&body=${waMessage}`
    : '#'
  const today = new Date().toISOString().split('T')[0]

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardNav />
      <div className="max-w-3xl mx-auto px-6 py-10">
        <Link href="/browse" className="inline-flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-700 transition-colors mb-6">
          <ArrowLeft size={14} /> Back to browse
        </Link>

        {/* Listing card */}
        <div className="bg-white rounded-2xl border border-gray-100 p-8 mb-6">
          {listing.image_urls.length > 0 && (
            <div className="flex gap-3 mb-6 overflow-x-auto pb-2">
              {listing.image_urls.map((url, i) => (
                <img key={i} src={url} alt={listing.title} className="w-48 h-32 object-cover rounded-xl flex-shrink-0" />
              ))}
            </div>
          )}
          {listing.video_urls && listing.video_urls.length > 0 && (
            <div className="flex gap-3 mb-6 overflow-x-auto pb-2">
              {listing.video_urls.map((url, i) => (
                <video key={i} src={url} controls className="w-48 h-32 object-cover rounded-xl flex-shrink-0" />
              ))}
            </div>
          )}
          <div className="flex items-start justify-between mb-4">
            <div className={`w-10 h-10 ${cfg.bg} rounded-xl flex items-center justify-center`}>
              <Icon size={18} className={cfg.text} />
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${cfg.badge}`}>{cfg.label}</span>
              <button onClick={toggleSave} disabled={saveLoading}
                className={`p-2 rounded-xl transition-colors ${isSaved ? 'text-blue-600 bg-blue-50 hover:bg-blue-100' : 'text-gray-400 bg-gray-50 hover:bg-gray-100'}`}
                title={isSaved ? 'Remove from saved' : 'Save listing'}>
                {isSaved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
              </button>
            </div>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight mb-3">{listing.title}</h1>
          <p className="text-gray-500 leading-relaxed mb-6">{listing.description}</p>
          <div className="flex flex-wrap gap-4 text-sm text-gray-400">
            {listing.price != null && (
              <span className="flex items-center gap-1.5"><DollarSign size={14} />{listing.price} {listing.price_type && `/ ${listing.price_type}`}</span>
            )}
            {listing.location && <span className="flex items-center gap-1.5"><MapPin size={14} />{listing.location}</span>}
            {avgRating && (
              <span className="flex items-center gap-1.5 text-yellow-500">
                <Star size={14} fill="currentColor" />{avgRating} ({reviews.length} review{reviews.length !== 1 ? 's' : ''})
              </span>
            )}
          </div>
        </div>

        {/* Contact card */}
        {owner && !isOwner && (
          <div className="bg-white rounded-2xl border border-gray-100 p-6 mb-6">
            <h2 className="text-sm font-semibold text-gray-900 mb-4">Contact the poster</h2>
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
                {owner.avatar_url
                  ? <img src={owner.avatar_url} alt={owner.name} className="w-10 h-10 rounded-full object-cover" />
                  : <User size={16} className="text-gray-400" />}
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">{owner.name}</p>
                {owner.bio && <p className="text-xs text-gray-400 line-clamp-1">{owner.bio}</p>}
              </div>
            </div>
            <div className="flex gap-3 flex-wrap items-center">
              {isAuthed && (
                <Link
                  href={`/messages?to=${owner.id}&listing=${listing.id}&name=${encodeURIComponent(owner.name)}&listingTitle=${encodeURIComponent(listing.title)}`}
                  className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 transition-colors">
                  <MessageSquare size={14} /> Message
                </Link>
              )}
              {owner.phone && (
                <a href={`https://wa.me/${owner.phone.replace(/\D/g, '')}?text=${waMessage}`}
                  target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 px-4 py-2.5 bg-green-50 text-green-700 rounded-xl text-sm font-medium hover:bg-green-100 transition-colors border border-green-200">
                  <Phone size={14} /> WhatsApp
                </a>
              )}
              <a href={gmailUrl} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2.5 bg-gray-50 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-100 transition-colors border border-gray-200">
                <Mail size={14} /> Email via Gmail
              </a>
              <button onClick={copyEmail}
                className="flex items-center gap-2 px-4 py-2.5 bg-gray-50 text-gray-600 rounded-xl text-sm font-medium hover:bg-gray-100 transition-colors border border-gray-200">
                {emailCopied ? '✓ Copied!' : 'Copy email'}
              </button>
            </div>
            <p className="text-xs text-gray-400 mt-3">{owner.email}</p>
          </div>
        )}

        {/* Availability calendar */}
        <AvailabilityCalendar listingId={listing.id} isOwner={isOwner} isAuthed={isAuthed} />

        {/* Booking request form — non-owners only */}
        {isAuthed && !isOwner && (
          <div className="bg-white rounded-2xl border border-gray-100 p-6 mb-6">
            <h2 className="text-sm font-semibold text-gray-900 mb-4">Request a booking</h2>
            {bookingSuccess ? (
              <div className="bg-green-50 border border-green-200 rounded-xl px-5 py-4 text-sm text-green-700">
                Booking request sent! The lister will confirm your dates.
                <button onClick={() => setBookingSuccess(false)} className="ml-3 text-xs underline">Book again</button>
              </div>
            ) : (
              <form onSubmit={handleBooking} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1.5">Start date</label>
                    <input type="date" required min={today} value={startDate} onChange={(e) => setStartDate(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1.5">End date</label>
                    <input type="date" required min={startDate || today} value={endDate} onChange={(e) => setEndDate(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1.5">Message (optional)</label>
                  <textarea rows={3} value={bookingMsg} onChange={(e) => setBookingMsg(e.target.value)}
                    placeholder="Introduce yourself or ask a question..."
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none" />
                </div>
                {bookingError && <p className="text-red-500 text-xs bg-red-50 border border-red-100 rounded-lg px-3 py-2">{bookingError}</p>}
                <button type="submit" disabled={booking}
                  className="w-full bg-blue-600 text-white py-3 rounded-xl text-sm font-medium hover:bg-blue-700 disabled:opacity-60 transition-colors">
                  {booking ? 'Sending…' : 'Request booking'}
                </button>
              </form>
            )}
          </div>
        )}

        {!isAuthed && (
          <div className="bg-white rounded-2xl border border-gray-100 p-6 mb-6 text-center">
            <p className="text-sm text-gray-500 mb-3">Sign in to request a booking</p>
            <Link href="/login" className="inline-block bg-blue-600 text-white text-sm font-medium px-5 py-2.5 rounded-xl hover:bg-blue-700 transition-colors">
              Sign in
            </Link>
          </div>
        )}

        {/* Reviews */}
        <div className="bg-white rounded-2xl border border-gray-100 p-8">
          <h2 className="text-base font-semibold text-gray-900 mb-6">
            Reviews {reviews.length > 0 && <span className="text-gray-400 font-normal">({reviews.length})</span>}
          </h2>
          {isAuthed && !isOwner && (
            <form onSubmit={handleReviewSubmit} className="mb-8 pb-8 border-b border-gray-100">
              <p className="text-sm font-medium text-gray-700 mb-3">Leave a review</p>
              <StarRating value={rating} onChange={setRating} />
              <textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)}
                placeholder="Share your experience (optional)..."
                className="w-full mt-3 px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none" />
              {reviewError && <p className="text-red-500 text-xs mt-2">{reviewError}</p>}
              {reviewSuccess && <p className="text-green-600 text-xs mt-2">Review submitted!</p>}
              <button type="submit" disabled={submitting}
                className="mt-3 px-5 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 disabled:opacity-60 transition-colors">
                {submitting ? 'Submitting…' : 'Submit review'}
              </button>
            </form>
          )}
          {reviews.length === 0 ? (
            <p className="text-gray-400 text-sm">No reviews yet. Be the first!</p>
          ) : (
            <div className="space-y-5">
              {reviews.map((r) => (
                <div key={r.id} className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
                    <User size={14} className="text-gray-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-yellow-400 text-sm">{'★'.repeat(Math.round(r.rating))}{'☆'.repeat(5 - Math.round(r.rating))}</span>
                      <span className="text-xs text-gray-400">{new Date(r.created_at).toLocaleDateString()}</span>
                    </div>
                    {r.comment && <p className="text-sm text-gray-600">{r.comment}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
