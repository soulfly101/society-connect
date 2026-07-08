'use client'
import { useEffect, useRef } from 'react'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
}

interface Polygon {
  x: number
  y: number
  vx: number
  vy: number
  sides: number
  radius: number
  rotation: number
  rotationSpeed: number
  opacity: number
}

export default function GeometricCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animFrame: number
    const mouse = { x: -1000, y: -1000 }

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('mousemove', (e) => {
      mouse.x = e.clientX
      mouse.y = e.clientY
    })

    const particles: Particle[] = Array.from({ length: 70 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
      size: Math.random() * 1.5 + 0.5,
    }))

    const polygons: Polygon[] = Array.from({ length: 10 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.18,
      vy: (Math.random() - 0.5) * 0.18,
      sides: Math.floor(Math.random() * 3) + 3,
      radius: Math.random() * 90 + 40,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 0.003,
      opacity: Math.random() * 0.035 + 0.015,
    }))

    const drawPolygon = (poly: Polygon) => {
      ctx.save()
      ctx.translate(poly.x, poly.y)
      ctx.rotate(poly.rotation)
      ctx.beginPath()
      for (let i = 0; i < poly.sides; i++) {
        const angle = (i / poly.sides) * Math.PI * 2 - Math.PI / 2
        const px = Math.cos(angle) * poly.radius
        const py = Math.sin(angle) * poly.radius
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)
      }
      ctx.closePath()
      ctx.strokeStyle = `rgba(37, 99, 235, ${poly.opacity * 4})`
      ctx.lineWidth = 0.5
      ctx.stroke()
      ctx.fillStyle = `rgba(37, 99, 235, ${poly.opacity})`
      ctx.fill()
      ctx.restore()
    }

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      for (const poly of polygons) {
        poly.x += poly.vx
        poly.y += poly.vy
        poly.rotation += poly.rotationSpeed
        if (poly.x < -poly.radius) poly.x = canvas.width + poly.radius
        if (poly.x > canvas.width + poly.radius) poly.x = -poly.radius
        if (poly.y < -poly.radius) poly.y = canvas.height + poly.radius
        if (poly.y > canvas.height + poly.radius) poly.y = -poly.radius
        drawPolygon(poly)
      }

      for (const p of particles) {
        const dx = mouse.x - p.x
        const dy = mouse.y - p.y
        const dist = Math.sqrt(dx * dx + dy * dy)
        if (dist < 160 && dist > 0) {
          const force = ((160 - dist) / 160) * 0.012
          p.vx += (dx / dist) * force
          p.vy += (dy / dist) * force
        }
        const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy)
        if (speed > 1.8) {
          p.vx = (p.vx / speed) * 1.8
          p.vy = (p.vy / speed) * 1.8
        }
        p.vx *= 0.992
        p.vy *= 0.992
        p.x += p.vx
        p.y += p.vy
        if (p.x < 0) p.x = canvas.width
        if (p.x > canvas.width) p.x = 0
        if (p.y < 0) p.y = canvas.height
        if (p.y > canvas.height) p.y = 0
      }

      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x
          const dy = particles[i].y - particles[j].y
          const dist = Math.sqrt(dx * dx + dy * dy)
          if (dist < 130) {
            ctx.beginPath()
            ctx.moveTo(particles[i].x, particles[i].y)
            ctx.lineTo(particles[j].x, particles[j].y)
            ctx.strokeStyle = `rgba(37, 99, 235, ${(1 - dist / 130) * 0.12})`
            ctx.lineWidth = 0.6
            ctx.stroke()
          }
        }
      }

      for (const p of particles) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(37, 99, 235, 0.2)'
        ctx.fill()
      }

      animFrame = requestAnimationFrame(animate)
    }

    animate()

    return () => {
      cancelAnimationFrame(animFrame)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-0"
    />
  )
}
