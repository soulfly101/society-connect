'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Briefcase, Lightbulb, Home, ShoppingBag, ArrowLeft, ArrowRight } from 'lucide-react'
import DashboardNav from '@/components/DashboardNav'
import { api, isLoggedIn } from '@/lib/api'

const types = [
  { value: 'job',    label: 'Job',    icon: Briefcase,  desc: 'Post a job opening or gig in your area', color: 'blue' },
  { value: 'skill',  label: 'Skill',  icon: Lightbulb,  desc: 'Offer a skill or service you can provide', color: 'violet' },
  { value: 'rental', label: 'Rental', icon: Home,        desc: 'List a space, tool, or item to rent out', color: 'emerald' },
  { value: 'sale',   label: 'Sale',   icon: ShoppingBag, desc: 'Sell something you no longer need', color: 'orange' },
]

const colorMap: Record<string, { border: string; bg: string; icon: string; ring: string }> = {
  blue:    { border: 'border-blue-500',    bg: 'bg-blue-50',    icon: 'text-blue-600',    ring: 'ring-blue-200' },
  violet:  { border: 'border-violet-500',  bg: 'bg-violet-50',  icon: 'text-violet-600',  ring: 'ring-violet-200' },
  emerald: { border: 'border-emerald-500', bg: 'bg-emerald-50', icon: 'text-emerald-600', ring: 'ring-emerald-200' },
  orange:  { border: 'border-orange-500',  bg: 'bg-orange-50',  icon: 'text-orange-600',  ring: 'ring-orange-200' },
}

export default function NewListingPage() {
  const router = useRouter()
  const [step, setStep] = useState<1 | 2>(1)
  const [type, setType] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [priceType, setPriceType] = useState('fixed')
  const [location, setLocation] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isLoggedIn()) router.push('/login')
  }, [router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const body: Record<string, unknown> = { title, description, type }
      if (price) { body.price = parseFloat(price); body.price_type = priceType }
      if (location) body.location = location

      const res = await api.post('/listings/', body)
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.detail || 'Failed to create listing')
      }
      const created = await res.json()
      router.push(`/listings/${created.id}/edit?new=1`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardNav />

      <div className="max-w-2xl mx-auto px-6 py-10">
        <div className="flex items-center gap-3 mb-8">
          <Link href="/dashboard" className="text-gray-400 hover:text-gray-700 transition-colors">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-gray-900 tracking-tight">New listing</h1>
            <p className="text-xs text-gray-400 mt-0.5">Step {step} of 2</p>
          </div>
        </div>

        {/* Step indicator */}
        <div className="flex gap-2 mb-8">
          {[1, 2].map((s) => (
            <div
              key={s}
              className={`h-1 flex-1 rounded-full transition-colors ${s <= step ? 'bg-blue-600' : 'bg-gray-200'}`}
            />
          ))}
        </div>

        {step === 1 && (
          <div>
            <h2 className="text-base font-semibold text-gray-900 mb-1">What are you posting?</h2>
            <p className="text-sm text-gray-400 mb-6">Choose the type that best describes your listing.</p>

            <div className="grid grid-cols-2 gap-4">
              {types.map((t) => {
                const Icon = t.icon
                const c = colorMap[t.color]
                const selected = type === t.value
                return (
                  <button
                    key={t.value}
                    onClick={() => setType(t.value)}
                    className={`text-left p-5 rounded-2xl border-2 transition-all ${
                      selected
                        ? `${c.border} ${c.bg} ring-4 ${c.ring}`
                        : 'border-gray-200 bg-white hover:border-gray-300'
                    }`}
                  >
                    <div className={`w-9 h-9 ${selected ? 'bg-white' : c.bg} rounded-xl flex items-center justify-center mb-3`}>
                      <Icon size={16} className={c.icon} />
                    </div>
                    <div className="font-semibold text-gray-900 text-sm mb-1">{t.label}</div>
                    <div className="text-xs text-gray-400 leading-relaxed">{t.desc}</div>
                  </button>
                )
              })}
            </div>

            <button
              onClick={() => type && setStep(2)}
              disabled={!type}
              className="mt-8 w-full flex items-center justify-center gap-2 bg-blue-600 text-white py-3 rounded-xl text-sm font-medium hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Continue
              <ArrowRight size={14} />
            </button>
          </div>
        )}

        {step === 2 && (
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-100 p-8 space-y-5">
            <h2 className="text-base font-semibold text-gray-900 mb-2">Tell us about your listing</h2>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={type === 'job' ? 'e.g. Part-time cashier needed' : type === 'skill' ? 'e.g. Piano lessons for beginners' : type === 'rental' ? 'e.g. Studio apartment in East Legon' : 'e.g. Barely used iPhone 13'}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">Description *</label>
              <textarea
                required
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your listing in detail..."
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Price (optional)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Price type</label>
                <select
                  value={priceType}
                  onChange={(e) => setPriceType(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-white"
                >
                  <option value="fixed">Fixed</option>
                  <option value="hourly">Hourly</option>
                  <option value="daily">Daily</option>
                  <option value="negotiable">Negotiable</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">Location (optional)</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Accra, East Legon"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>

            {error && (
              <p className="text-red-500 text-xs bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</p>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex-1 py-3 rounded-xl border border-gray-200 text-sm text-gray-500 hover:bg-gray-50 transition-colors"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 bg-blue-600 text-white py-3 rounded-xl text-sm font-medium hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {loading ? 'Posting…' : 'Post listing'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
