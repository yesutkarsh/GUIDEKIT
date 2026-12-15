'use client'

import Link from 'next/link'
import { ArrowUpRight, Globe } from 'lucide-react'
import type { Project } from '@/lib/types'
import { ProjectBackground } from './ProjectBackground'

const frameworkLabels: Record<string, string> = {
  nextjs: 'Next.js',
  react: 'React',
  sveltekit: 'SvelteKit',
  svelte: 'Svelte',
  vue: 'Vue',
  vanilla: 'Vanilla JS',
}

export function ProjectCard({ project }: { project: Project }) {
  const frameworkName = frameworkLabels[project.framework] || project.framework
  const isProduction = project.environment === 'production'

  return (
    <Link
      href={`/dashboard/projects/${project.id}`}
      className="group flex flex-col overflow-hidden rounded-[6px] border border-[var(--dash-card-border,#56657a)] bg-[var(--dash-card-bg,#171c25)] outline-none transition-colors duration-150 hover:border-[var(--dash-card-hover-border,#637188)] hover:bg-[var(--dash-card-hover-bg,#1b222d)] focus-visible:ring-2 focus-visible:ring-[var(--gk-accent,#52a9ff)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--gk-canvas,#0b0e13)]"
    >
      {/* Visual Header (Thumbnail untouched) */}
      <div className="relative h-28 w-full overflow-hidden bg-[#e4e9e5]">
        <ProjectBackground backgroundId={project.background_id} />

        {/* Top Badges Overlay */}
        <div className="absolute inset-0 p-3 flex items-start justify-between z-10">
          <span className="inline-flex items-center rounded-md border border-white/20 bg-black/70 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-md">
            {frameworkName}
          </span>
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-[#181c24]/90 text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
            <ArrowUpRight size={14} strokeWidth={2} />
          </div>
        </div>

        {/* Environment Badge */}
        <div className="absolute bottom-2.5 right-3 z-10">
          <span
            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-semibold backdrop-blur-md ${isProduction
              ? 'bg-[#52a9ff]/90 text-[#0b0e13] border-[#b9d9ff]/30'
              : 'border-white/20 bg-black/70 text-white'
              }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${isProduction ? 'bg-[#0b0e13]' : 'bg-amber-400'
                }`}
            />
            <span className="capitalize">{project.environment}</span>
          </span>
        </div>
      </div>

      {/* Content Body (v2 typography, radius, and spacing) */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div>
          <h2 className="truncate text-[16px] font-semibold leading-[1.3] text-[var(--gk-ink,#f1f4f9)] transition-colors group-hover:text-[var(--dash-card-title-hover,#ffffff)]">
            {project.name}
          </h2>
          <code className="mt-1 block truncate font-mono text-[13px] leading-[1.4] text-[var(--gk-subtle,#8d97a8)]">
            {project.slug}
          </code>
        </div>

        {/* Card Footer Meta */}
        <div className="flex items-center justify-between border-t border-[var(--dash-divider,#2b3442)] pt-3 text-[13px] text-[var(--gk-subtle,#8d97a8)]">
          <div
            className="flex flex-wrap items-center gap-2"
            aria-label={`Locales: ${project.supported_locales.join(', ')}; ${project.default_locale} default`}
          >
            <Globe size={14} strokeWidth={1.75} className="shrink-0 text-[var(--gk-subtle,#8d97a8)]" aria-hidden="true" />
            <span className="rounded-[4px] bg-[var(--dash-pill-bg,rgba(255,255,255,0.07))] px-2 py-0.5 text-[12px] font-medium uppercase leading-none text-[var(--gk-muted,#b8c0ce)]">
              {project.default_locale}
            </span>
            {project.supported_locales.length > 1 && (
              <span className="text-[12px] tabular-nums text-[var(--gk-subtle,#8d97a8)]">
                +{project.supported_locales.length - 1}
              </span>
            )}
          </div>
          <span className="text-[13px] font-medium text-[var(--gk-muted,#b8c0ce)] transition-colors group-hover:text-[var(--dash-card-title-hover,#ffffff)]">
            Open
          </span>
        </div>
      </div>
    </Link>
  )
}
