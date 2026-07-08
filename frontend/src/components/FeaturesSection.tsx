'use client'
import { motion } from 'framer-motion'
import { Briefcase, Lightbulb, Home } from 'lucide-react'

const features = [
  {
    icon: Briefcase,
    title: 'Jobs',
    description:
      'Find local work or post openings. From part-time gigs to full-time roles — all within your community.',
    tag: 'Hiring',
    color: 'blue',
  },
  {
    icon: Lightbulb,
    title: 'Skills',
    description:
      'Teach what you know, learn what you need. Exchange expertise without leaving your neighbourhood.',
    tag: 'Learning',
    color: 'violet',
  },
  {
    icon: Home,
    title: 'Rentals & Sales',
    description:
      'List a room, a tool, or your old sofa. Direct peer-to-peer transactions, no middlemen.',
    tag: 'Marketplace',
    color: 'emerald',
  },
]

const colors = {
  blue: {
    bg: 'bg-blue-50',
    icon: 'text-blue-600',
    tag: 'bg-blue-100 text-blue-600',
    border: 'hover:border-blue-200 hover:shadow-blue-50',
  },
  violet: {
    bg: 'bg-violet-50',
    icon: 'text-violet-600',
    tag: 'bg-violet-100 text-violet-600',
    border: 'hover:border-violet-200 hover:shadow-violet-50',
  },
  emerald: {
    bg: 'bg-emerald-50',
    icon: 'text-emerald-600',
    tag: 'bg-emerald-100 text-emerald-600',
    border: 'hover:border-emerald-200 hover:shadow-emerald-50',
  },
}

export default function FeaturesSection() {
  return (
    <section id="features" className="py-32 px-6 bg-gray-50/80">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <p className="text-xs font-semibold text-blue-600 uppercase tracking-widest mb-3">
            What we offer
          </p>
          <h2 className="text-4xl font-bold tracking-tight text-gray-900">
            Everything your community needs
          </h2>
          <p className="text-gray-400 mt-4 text-lg">
            One platform. Three ways to connect.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {features.map((f, i) => {
            const c = colors[f.color as keyof typeof colors]
            const Icon = f.icon
            return (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.1 }}
                className={`bg-white rounded-2xl p-8 border border-gray-100 ${c.border} transition-all hover:shadow-xl cursor-default`}
              >
                <div
                  className={`w-10 h-10 ${c.bg} rounded-xl flex items-center justify-center mb-5`}
                >
                  <Icon size={18} className={c.icon} />
                </div>
                <span
                  className={`text-xs font-medium px-2.5 py-1 rounded-full ${c.tag}`}
                >
                  {f.tag}
                </span>
                <h3 className="text-lg font-semibold text-gray-900 mt-4 mb-2">
                  {f.title}
                </h3>
                <p className="text-gray-400 text-sm leading-relaxed">
                  {f.description}
                </p>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
