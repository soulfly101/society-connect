'use client'
import { useEffect, useState } from 'react'
import { useRouter, useParams, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ImagePlus, X } from 'lucide-react'
import DashboardNav from '@/components/DashboardNav'
import { api, isLoggedIn } from '@/lib/api'

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'

export default function EditListingPage() {
  const router = useRouter()
  const params = useParams()
  const searchParams = useSearchParams()
  const isNew = searchParams.get('new') === '1'
  const id = params.id as string

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [priceType, setPriceType] = useState('fixed')
  const [location, setLocation] = useState('')
  const [status, setStatus] = useState('active')
  const [imageUrls, setImageUrls] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const [videoUrls, setVideoUrls] = useState<string[]>([])
  const [videoUploading, setVideoUploading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isLoggedIn()) { router.push('/login'); return }
    api.get(`/listings/${id}`)
      .then((r) => r.json())
      .then((data) => {
        setTitle(data.title ?? '')
        setDescription(data.description ?? '')
        setPrice(data.price != null ? String(data.price) : '')
        setPriceType(data.price_type ?? 'fixed')
        setLocation(data.location ?? '')
        setStatus(data.status ?? 'active')
        setImageUrls(data.image_urls ?? [])
        setVideoUrls(data.video_urls ?? [])
      })
      .finally(() => setLoading(false))
  }, [id, router])

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await fetch(`${BASE}/listings/${id}/upload-image`, {
        method: 'POST',
        credentials: 'include',
        body: form,
      })
      if (!res.ok) throw new Error('Upload failed')
      const data = await res.json()
      setImageUrls(data.image_urls ?? [])
    } catch {
      setError('Image upload failed')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const MAX_VIDEO_SIZE = 25 * 1024 * 1024
  const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm']

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (videoUrls.length >= 3) {
      setError('You can only upload up to 3 videos')
      e.target.value = ''
      return
    }
    if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
      setError('Video must be mp4, mov, or webm')
      e.target.value = ''
      return
    }
    if (file.size > MAX_VIDEO_SIZE) {
      setError('Video must be 25MB or smaller')
      e.target.value = ''
      return
    }
    setVideoUploading(true)
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await fetch(`${BASE}/listings/${id}/upload-video`, {
        method: 'POST',
        credentials: 'include',
        body: form,
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.detail || 'Video upload failed')
      }
      const data = await res.json()
      setVideoUrls(data.video_urls ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video upload failed')
    } finally {
      setVideoUploading(false)
      e.target.value = ''
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const body: Record<string, unknown> = { title, description, status }
      if (price) { body.price = parseFloat(price); body.price_type = priceType }
      if (location) body.location = location

      const res = await api.put(`/listings/${id}`, body)
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.detail || 'Failed to update listing')
      }
      router.push('/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <DashboardNav />
        <div className="max-w-2xl mx-auto px-6 py-10 animate-pulse space-y-4">
          <div className="h-6 bg-gray-200 rounded w-1/3" />
          <div className="bg-white rounded-2xl border border-gray-100 p-8 space-y-4">
            {[1, 2, 3].map((i) => <div key={i} className="h-12 bg-gray-100 rounded-xl" />)}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardNav />

      <div className="max-w-2xl mx-auto px-6 py-10">
        <div className="flex items-center gap-3 mb-8">
          <Link href="/dashboard" className="text-gray-400 hover:text-gray-700 transition-colors">
            <ArrowLeft size={18} />
          </Link>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">
            {isNew ? 'Add photos to your listing' : 'Edit listing'}
          </h1>
        </div>

        {isNew && (
          <div className="mb-6 bg-blue-50 border border-blue-200 rounded-xl px-5 py-4 text-sm text-blue-700">
            Your listing was created. Upload photos below to make it stand out, then save.
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-100 p-8 space-y-5">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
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

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-white"
            >
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="closed">Closed</option>
            </select>
          </div>

          {/* Image upload */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">Photos</label>
            {imageUrls.length > 0 && (
              <div className="flex gap-2 flex-wrap mb-3">
                {imageUrls.map((url, i) => (
                  <img key={i} src={url} alt="listing" className="w-20 h-20 object-cover rounded-xl border border-gray-100" />
                ))}
              </div>
            )}
            <label className={`flex items-center gap-2 cursor-pointer border border-dashed border-gray-300 rounded-xl px-4 py-3 text-sm text-gray-400 hover:border-blue-400 hover:text-blue-500 transition-colors ${uploading ? 'opacity-50 pointer-events-none' : ''}`}>
              <ImagePlus size={16} />
              {uploading ? 'Uploading…' : 'Upload a photo'}
              <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
            </label>
          </div>

          {/* Video upload */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">Videos</label>
            {videoUrls.length > 0 && (
              <div className="flex gap-2 flex-wrap mb-3">
                {videoUrls.map((url, i) => (
                  <video key={i} src={url} controls className="w-32 h-20 object-cover rounded-xl border border-gray-100" />
                ))}
              </div>
            )}
            {videoUrls.length < 3 && (
              <label className={`flex items-center gap-2 cursor-pointer border border-dashed border-gray-300 rounded-xl px-4 py-3 text-sm text-gray-400 hover:border-blue-400 hover:text-blue-500 transition-colors ${videoUploading ? 'opacity-50 pointer-events-none' : ''}`}>
                <ImagePlus size={16} />
                {videoUploading ? 'Uploading…' : 'Upload a video'}
                <input type="file" accept="video/mp4,video/quicktime,video/webm" className="hidden" onChange={handleVideoUpload} />
              </label>
            )}
          </div>

          {error && (
            <p className="text-red-500 text-xs bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</p>
          )}

          <div className="flex gap-3 pt-2">
            <Link
              href="/dashboard"
              className="flex-1 flex items-center justify-center py-3 rounded-xl border border-gray-200 text-sm text-gray-500 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 bg-blue-600 text-white py-3 rounded-xl text-sm font-medium hover:bg-blue-700 disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
