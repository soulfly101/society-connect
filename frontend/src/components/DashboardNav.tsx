'use client'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Plus, LogOut, LayoutDashboard, Search, UserCircle, ShieldCheck, Bookmark, CalendarDays, MessageSquare } from 'lucide-react'
import { signOut, isLoggedIn, getUser, api } from '@/lib/api'
import clsx from 'clsx'

export default function DashboardNav() {
  const router = useRouter()
  const pathname = usePathname()
  const [isAdmin, setIsAdmin] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    const user = getUser()
    setIsAdmin(user?.is_admin ?? false)
    if (isLoggedIn()) {
      api.get('/messages/unread-count').then((r) => r.json()).then((d) => {
        setUnreadCount(d.count ?? 0)
      }).catch(() => {})
    }
  }, [pathname])

  const handleSignOut = async () => {
    await signOut()
    router.push('/')
  }

  const navLinks = [
    { href: '/browse', label: 'Browse', icon: Search },
    { href: '/dashboard', label: 'My Listings', icon: LayoutDashboard },
    { href: '/bookings', label: 'Bookings', icon: CalendarDays },
    { href: '/messages', label: 'Messages', icon: MessageSquare, badge: unreadCount },
    { href: '/saved', label: 'Saved', icon: Bookmark },
    { href: '/profile', label: 'Profile', icon: UserCircle },
    ...(isAdmin ? [{ href: '/admin', label: 'Admin', icon: ShieldCheck }] : []),
  ]

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-gray-100">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center shadow-sm">
            <span className="text-white font-bold text-xs">SC</span>
          </div>
          <span className="font-semibold text-gray-900 text-sm tracking-tight">
            Society Connect
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-6">
          {navLinks.map(({ href, label, badge }) => (
            <Link
              key={href}
              href={href}
              className={clsx(
                'text-sm transition-colors relative',
                pathname === href
                  ? 'text-blue-600 font-medium'
                  : 'text-gray-500 hover:text-gray-900'
              )}
            >
              {label}
              {badge != null && badge > 0 && (
                <span className="absolute -top-2 -right-3 bg-blue-600 text-white text-[10px] font-bold rounded-full min-w-[16px] h-4 flex items-center justify-center px-1">
                  {badge > 9 ? '9+' : badge}
                </span>
              )}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <Link
            href="/listings/new"
            className="flex items-center gap-1.5 bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus size={14} />
            Add listing
          </Link>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-700 transition-colors px-2 py-2"
            title="Sign out"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </header>
  )
}
