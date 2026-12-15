'use client'

import React from 'react'

interface HealDiffViewerProps {
  oldSelector: string | null
  newSelector: string | null
}

export function HealDiffViewer({ oldSelector, newSelector }: HealDiffViewerProps) {
  return (
    <div
      style={{
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        fontSize: '12px',
        borderRadius: '6px',
        overflow: 'hidden',
        border: '1px solid var(--line, rgba(255, 255, 255, 0.11))',
        backgroundColor: 'var(--surface, #131820)',
      }}
    >
      {oldSelector && (
        <div
          style={{
            padding: '8px 12px',
            backgroundColor: 'rgba(179, 38, 30, 0.12)',
            color: 'var(--danger, #fda4af)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            borderBottom: newSelector ? '1px solid var(--line, rgba(251, 113, 133, 0.24))' : 'none',
          }}
        >
          <span style={{ fontWeight: 700, userSelect: 'none' }}>−</span>
          <span style={{ textDecoration: 'line-through', opacity: 0.9 }}>{oldSelector}</span>
        </div>
      )}
      {newSelector && (
        <div
          style={{
            padding: '8px 12px',
            backgroundColor: 'var(--gk-accent-soft, rgba(82, 169, 255, 0.12))',
            color: 'var(--accent, #75bbef)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span style={{ fontWeight: 700, userSelect: 'none' }}>+</span>
          <span style={{ fontWeight: 600 }}>{newSelector}</span>
        </div>
      )}
      {!oldSelector && !newSelector && (
        <div style={{ padding: '8px 12px', color: 'var(--subtle, #8d97a8)' }}>
          No selector data available
        </div>
      )}
    </div>
  )
}
