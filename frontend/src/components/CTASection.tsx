'use client'
import { motion } from 'framer-motion'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

export default function CTASection() {
  return (
    <section className="py-32 px-6">
      <div className="max-w-3xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-3xl p-16 text-center relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-72 h-72 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3 pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-56 h-56 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/4 pointer-events-none" />

          <div className="relative z-10">
            <h2 className="text-4xl font-bold text-white tracking-tight mb-4">
              Ready to join your community?
            </h2>
            <p className="text-blue-100 mb-10 text-lg leading-relaxed">
              Create your free account in seconds. No credit card required.
            </p>
            <Link
              href="/register"
              className="group inline-flex items-center gap-2 bg-white text-blue-600 px-7 py-3.5 rounded-xl text-sm font-semibold hover:bg-blue-50 transition-colors shadow-xl shadow-blue-900/20"
            >
              Create free account
              <ArrowRight
                size={14}
                className="group-hover:translate-x-0.5 transition-transform"
              />
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
