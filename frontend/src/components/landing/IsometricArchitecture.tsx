'use client'

import { useState } from 'react'
import { useLandingTheme } from './LandingTheme'
import styles from './Landing.module.css'

type IsoFocus = 'chat' | 'tour' | 'embed'

export function IsometricArchitecture() {
  const [focus, setFocus] = useState<IsoFocus>('chat')
  const { resolvedTheme } = useLandingTheme()
  const isLight = resolvedTheme === 'light'

  return (
    <div className="relative mx-auto w-full max-w-[640px] select-none">
      {/* Ambient cobalt luminescence beneath the isometric website & chat planes */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-6 bottom-4 top-10 rounded-full blur-2xl ${
          isLight
            ? 'bg-[radial-gradient(ellipse_at_center,rgba(59,130,246,0.2)_0%,rgba(147,197,253,0.16)_48%,transparent_72%)]'
            : 'bg-[radial-gradient(ellipse_at_center,rgba(147,197,253,0.48)_0%,rgba(59,130,246,0.34)_44%,transparent_72%)]'
        }`}
      />

      <svg
        viewBox="0 0 640 520"
        width={640}
        height={520}
        className="relative z-10 aspect-[640/520] h-auto w-full overflow-visible"
        role="img"
        aria-label="Isometric diagram showing a visitor chatting with GuideBot AI above a live website, highlighting target elements for one-click product tours"
      >
        <defs>
          <linearGradient id="gk-web-top" x1="15%" y1="10%" x2="85%" y2="90%">
            <stop offset="0%" stopColor={isLight ? '#93c5fd' : '#93c5fd'} stopOpacity={isLight ? '0.85' : '0.6'} />
            <stop offset="50%" stopColor={isLight ? '#3b82f6' : '#4f8fff'} stopOpacity={isLight ? '0.92' : '0.8'} />
            <stop offset="100%" stopColor={isLight ? '#1d4ed8' : '#2563eb'} stopOpacity={isLight ? '0.98' : '0.92'} />
          </linearGradient>
          <linearGradient id="gk-web-left" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#60a5fa" stopOpacity={isLight ? '0.9' : '0.72'} />
            <stop offset="100%" stopColor="#1d4ed8" stopOpacity={isLight ? '0.98' : '0.94'} />
          </linearGradient>
          <linearGradient id="gk-web-right" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity={isLight ? '0.88' : '0.68'} />
            <stop offset="100%" stopColor="#1e40af" stopOpacity="0.96" />
          </linearGradient>
          <linearGradient id="gk-beam" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={isLight ? '#1d4ed8' : '#ffffff'} stopOpacity="0.95" />
            <stop offset="55%" stopColor={isLight ? '#3b82f6' : '#93c5fd'} stopOpacity="0.65" />
            <stop offset="100%" stopColor="#60a5fa" stopOpacity="0.15" />
          </linearGradient>
          <linearGradient id="gk-chat-card" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isLight ? 'rgba(255,255,255,0.96)' : 'rgba(255,255,255,0.28)'} />
            <stop offset="100%" stopColor={isLight ? 'rgba(239,246,255,0.94)' : 'rgba(147,197,253,0.14)'} />
          </linearGradient>
          <filter id="gk-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="14" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Radiating isometric blueprint rails */}
        <g
          stroke={
            isLight
              ? focus === 'embed'
                ? 'rgba(37,99,235,0.42)'
                : 'rgba(15,23,42,0.12)'
              : focus === 'embed'
                ? 'rgba(255,255,255,0.28)'
                : 'rgba(255,255,255,0.15)'
          }
          strokeWidth="1"
          fill="none"
        >
          <line x1="66" y1="456" x2="572" y2="124" />
          <line x1="112" y1="502" x2="616" y2="172" />
          <line x1="34" y1="400" x2="500" y2="92" />
          <line x1="120" y1="158" x2="588" y2="466" />
          <line x1="194" y1="106" x2="624" y2="394" />
          <line x1="52" y1="214" x2="502" y2="506" />
        </g>

        {/* Outer ground framing diamond */}
        <polygon
          points="324,202 534,340 324,478 114,340"
          fill={isLight ? 'rgba(37,99,235,0.06)' : 'rgba(37,99,235,0.12)'}
          stroke={
            isLight
              ? focus === 'embed'
                ? 'rgba(37,99,235,0.55)'
                : 'rgba(37,99,235,0.24)'
              : focus === 'embed'
                ? 'rgba(255,255,255,0.45)'
                : 'rgba(255,255,255,0.22)'
          }
          strokeWidth="1"
        />

        {/* Soft glowing under-slab bloom */}
        <polygon
          points="324,228 492,338 324,448 156,338"
          fill={isLight ? 'rgba(59,130,246,0.22)' : 'rgba(96,165,250,0.48)'}
          filter="url(#gk-glow)"
        />

        {/* BASE LAYER: 3D Extruded Glowing Website DOM Slab */}
        <g>
          {/* Left extruded 3D wall */}
          <polygon
            points="154,306 324,418 324,450 154,338"
            fill="url(#gk-web-left)"
            stroke="rgba(191,219,254,0.55)"
            strokeWidth="1"
          />
          {/* Right extruded 3D wall */}
          <polygon
            points="324,418 494,306 494,338 324,450"
            fill="url(#gk-web-right)"
            stroke="rgba(147,197,253,0.48)"
            strokeWidth="1"
          />
          {/* Glowing Website Surface */}
          <polygon
            points="324,194 494,306 324,418 154,306"
            fill="url(#gk-web-top)"
            stroke={isLight ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.7)'}
            strokeWidth="1.25"
          />

          {/* Isometric Webpage Wireframe etched onto the slab */}
          <g transform="translate(324, 306) rotate(-33.6) skewX(23) scale(1, 0.84)">
            <rect
              x="-106"
              y="-72"
              width="212"
              height="144"
              rx="6"
              fill="rgba(4,12,38,0.24)"
              stroke="rgba(255,255,255,0.48)"
              strokeWidth="1.2"
            />
            <line
              x1="-106"
              y1="-50"
              x2="106"
              y2="-50"
              stroke="rgba(255,255,255,0.32)"
              strokeWidth="1"
            />
            <circle cx="-93" cy="-61" r="2.3" fill="rgba(255,255,255,0.78)" />
            <circle cx="-84" cy="-61" r="2.3" fill="rgba(255,255,255,0.5)" />
            <circle cx="-75" cy="-61" r="2.3" fill="rgba(255,255,255,0.5)" />
            <rect
              x="-58"
              y="-66"
              width="116"
              height="10"
              rx="3"
              fill="rgba(255,255,255,0.14)"
            />

            {/* Left sidebar / nav skeleton */}
            <rect
              x="-94"
              y="-38"
              width="44"
              height="96"
              rx="4"
              fill="rgba(255,255,255,0.1)"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="0.9"
            />
            <line x1="-86" y1="-24" x2="-60" y2="-24" stroke="rgba(255,255,255,0.48)" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="-86" y1="-12" x2="-64" y2="-12" stroke="rgba(255,255,255,0.28)" strokeWidth="2" strokeLinecap="round" />
            <line x1="-86" y1="0" x2="-58" y2="0" stroke="rgba(255,255,255,0.28)" strokeWidth="2" strokeLinecap="round" />

            {/* Main content card on the website */}
            <rect
              x="-40"
              y="-38"
              width="132"
              height="42"
              rx="4"
              fill="rgba(255,255,255,0.11)"
              stroke="rgba(255,255,255,0.24)"
              strokeWidth="0.9"
            />
            <line x1="-28" y1="-24" x2="36" y2="-24" stroke="rgba(255,255,255,0.52)" strokeWidth="2.8" strokeLinecap="round" />
            <line x1="-28" y1="-12" x2="64" y2="-12" stroke="rgba(255,255,255,0.26)" strokeWidth="2" strokeLinecap="round" />

            {/* Highlighted Target Element (AI Tour Spotlight Target) */}
            <rect
              x="-40"
              y="14"
              width="74"
              height="44"
              rx="5"
              fill={focus === 'tour' ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.22)'}
              stroke="#ffffff"
              strokeWidth={focus === 'tour' ? '1.8' : '1.3'}
            />
            <line x1="-28" y1="30" x2="18" y2="30" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
            <rect
              x="-28"
              y="40"
              width="42"
              height="10"
              rx="3"
              fill="#60a5fa"
              stroke="#ffffff"
              strokeWidth="0.8"
            />

            {/* Secondary card */}
            <rect
              x="44"
              y="14"
              width="48"
              height="44"
              rx="4"
              fill="rgba(255,255,255,0.1)"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="0.9"
            />

            {/* Floating GuideBot launcher dot */}
            <circle
              cx="84"
              cy="50"
              r="7.5"
              fill="#ffffff"
              stroke="rgba(59,130,246,0.9)"
              strokeWidth="2"
            />
          </g>

          <circle cx="324" cy="204" r="2" fill="rgba(255,255,255,0.85)" />
          <circle cx="480" cy="306" r="2" fill="rgba(255,255,255,0.85)" />
          <circle cx="324" cy="408" r="2" fill="rgba(255,255,255,0.85)" />
          <circle cx="168" cy="306" r="2" fill="rgba(255,255,255,0.85)" />
        </g>

        {/* MIDDLE LAYER: Vertical Projection Rails & AI Spotlight Beam */}
        <g
          stroke={isLight ? 'rgba(30,64,175,0.32)' : 'rgba(255,255,255,0.34)'}
          strokeWidth="1"
          strokeDasharray="3 4"
          fill="none"
        >
          <line x1="184" y1="146" x2="184" y2="294" />
          <line x1="324" y1="54" x2="324" y2="202" />
          <line x1="464" y1="146" x2="464" y2="294" />
          <line x1="324" y1="238" x2="324" y2="394" />
        </g>

        {/* Active luminous AI-to-DOM spotlight beam */}
        <g opacity={focus === 'tour' ? 1 : 0.78}>
          <polygon
            points="318,162 346,162 324,332 294,332"
            fill="url(#gk-beam)"
            opacity="0.22"
          />
          <line
            x1="332"
            y1="162"
            x2="310"
            y2="332"
            stroke={isLight ? '#1d4ed8' : '#ffffff'}
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <ellipse
            cx="310"
            cy="332"
            rx="16"
            ry="9.5"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.4"
            className={styles.isoPulse}
          />
          <circle cx="310" cy="332" r="3" fill="#ffffff" />
        </g>

        {/* TOP LAYER: Floating Isometric AI Conversation Plane */}
        <g className={styles.isoFloat}>
          <polygon
            points="324,54 464,146 324,238 184,146"
            fill={isLight ? 'rgba(255,255,255,0.88)' : 'rgba(8,18,48,0.32)'}
            stroke={isLight ? 'rgba(37,99,235,0.72)' : 'rgba(255,255,255,0.9)'}
            strokeWidth="1.35"
          />
          <polygon
            points="324,68 444,146 324,224 204,146"
            fill="none"
            stroke={isLight ? 'rgba(37,99,235,0.18)' : 'rgba(255,255,255,0.16)'}
            strokeWidth="0.9"
          />

          {/* Isometric AI Chat Conversation Bubbles inside the upper plane */}
          <g transform="translate(324, 146) rotate(-33.6) skewX(23) scale(1, 0.84)">
            <rect
              x="-84"
              y="-50"
              width="136"
              height="34"
              rx="6"
              fill={isLight ? '#eff6ff' : 'rgba(255,255,255,0.14)'}
              stroke={isLight ? 'rgba(37,99,235,0.35)' : 'rgba(255,255,255,0.62)'}
              strokeWidth="1.1"
            />
            <circle cx="-69" cy="-33" r="4" fill={isLight ? '#2563eb' : '#93c5fd'} />
            <text
              x="-58"
              y="-30"
              fill={isLight ? '#0f172a' : '#ffffff'}
              fontSize="9.5"
              fontFamily="Inter, system-ui, sans-serif"
              fontWeight="500"
            >
              “How do I book a ride?”
            </text>

            <rect
              x="-42"
              y="-4"
              width="148"
              height="56"
              rx="6"
              fill="url(#gk-chat-card)"
              stroke={
                isLight
                  ? focus === 'chat'
                    ? '#1d4ed8'
                    : 'rgba(37,99,235,0.45)'
                  : focus === 'chat'
                    ? '#ffffff'
                    : 'rgba(255,255,255,0.75)'
              }
              strokeWidth={focus === 'chat' ? '1.6' : '1.2'}
            />
            <circle cx="-27" cy="11" r="3" fill={isLight ? '#16a34a' : '#4ade80'} />
            <text
              x="-19"
              y="14"
              fill={isLight ? '#1e3a8a' : '#dbeafe'}
              fontSize="7.8"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              letterSpacing="0.08em"
              fontWeight="600"
            >
              GUIDEBOT AI
            </text>
            <line
              x1="-30"
              y1="25"
              x2="88"
              y2="25"
              stroke={isLight ? 'rgba(15,23,42,0.28)' : 'rgba(255,255,255,0.75)'}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <rect
              x="-30"
              y="33"
              width="94"
              height="12"
              rx="3"
              fill={isLight ? '#2563eb' : '#3b82f6'}
              stroke={isLight ? '#1d4ed8' : 'rgba(255,255,255,0.7)'}
              strokeWidth="0.8"
            />
            <text
              x="17"
              y="41.5"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="7.2"
              fontFamily="Inter, system-ui, sans-serif"
              fontWeight="600"
            >
              ▶ Start 3-step tour
            </text>
          </g>

          <text
            x="338"
            y="80"
            transform="rotate(33.5 338 80)"
            fill={isLight ? '#1e3a8a' : '#ffffff'}
            fontSize="9.2"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            letterSpacing="0.14em"
            fontWeight="600"
          >
            TALK TO WEBSITE
          </text>
        </g>

        {/* Radiating Axis Junction Nodes */}
        <g>
          <circle cx="236" cy="402" r="3.5" fill={isLight ? '#2563eb' : '#ffffff'} className={styles.isoPulse} />
          <circle cx="486" cy="242" r="3.5" fill={isLight ? '#2563eb' : '#ffffff'} className={styles.isoPulse} />
          <circle cx="420" cy="364" r="3" fill={isLight ? '#60a5fa' : '#e0f2fe'} />
          <circle cx="144" cy="306" r="2.5" fill={isLight ? 'rgba(37,99,235,0.6)' : 'rgba(255,255,255,0.75)'} />
        </g>

        {/* Interactive Axis Pill Callouts */}
        <g
          role="button"
          tabIndex={0}
          aria-label="Highlight guided tour beam on live website DOM"
          onClick={() => setFocus('tour')}
          onMouseEnter={() => setFocus('tour')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              setFocus('tour')
            }
          }}
          className="cursor-pointer focus:outline-none"
        >
          <g transform="translate(226, 352) rotate(33.5)">
            <rect
              x="0"
              y="0"
              width="124"
              height="22"
              rx="4"
              fill={
                isLight
                  ? focus === 'tour'
                    ? '#1d4ed8'
                    : 'rgba(255,255,255,0.92)'
                  : focus === 'tour'
                    ? 'rgba(255,255,255,0.26)'
                    : 'rgba(191,219,254,0.2)'
              }
              stroke={
                isLight
                  ? focus === 'tour'
                    ? '#1d4ed8'
                    : 'rgba(37,99,235,0.45)'
                  : focus === 'tour'
                    ? '#ffffff'
                    : 'rgba(255,255,255,0.48)'
              }
              strokeWidth="1"
            />
            <text
              x="62"
              y="14.5"
              textAnchor="middle"
              fill={isLight ? (focus === 'tour' ? '#ffffff' : '#1e3a8a') : '#ffffff'}
              fontSize="8.5"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              letterSpacing="0.1em"
              fontWeight="600"
            >
              LIVE WEBSITE DOM
            </text>
          </g>
        </g>

        <g
          role="button"
          tabIndex={0}
          aria-label="Highlight AI chatbot conversation layer"
          onClick={() => setFocus('chat')}
          onMouseEnter={() => setFocus('chat')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              setFocus('chat')
            }
          }}
          className="cursor-pointer focus:outline-none"
        >
          <g transform="translate(494, 174) rotate(33.5)">
            <rect
              x="0"
              y="0"
              width="112"
              height="22"
              rx="4"
              fill={
                isLight
                  ? focus === 'chat'
                    ? '#1d4ed8'
                    : 'rgba(255,255,255,0.92)'
                  : focus === 'chat'
                    ? 'rgba(255,255,255,0.26)'
                    : 'rgba(147,197,253,0.18)'
              }
              stroke={
                isLight
                  ? focus === 'chat'
                    ? '#1d4ed8'
                    : 'rgba(37,99,235,0.45)'
                  : focus === 'chat'
                    ? '#ffffff'
                    : 'rgba(255,255,255,0.42)'
              }
              strokeWidth="1"
            />
            <text
              x="56"
              y="14.5"
              textAnchor="middle"
              fill={isLight ? (focus === 'chat' ? '#ffffff' : '#1e3a8a') : '#ffffff'}
              fontSize="8.5"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              letterSpacing="0.1em"
              fontWeight="600"
            >
              AI CHATBOT
            </text>
          </g>
        </g>

        <g
          role="button"
          tabIndex={0}
          aria-label="Highlight 1-click script integration rails"
          onClick={() => setFocus('embed')}
          onMouseEnter={() => setFocus('embed')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              setFocus('embed')
            }
          }}
          className="cursor-pointer focus:outline-none"
        >
          <g transform="translate(184, 412) rotate(33.5)">
            <rect
              x="0"
              y="0"
              width="102"
              height="22"
              rx="4"
              fill={
                isLight
                  ? focus === 'embed'
                    ? '#1d4ed8'
                    : 'rgba(255,255,255,0.92)'
                  : focus === 'embed'
                    ? 'rgba(255,255,255,0.26)'
                    : 'rgba(147,197,253,0.18)'
              }
              stroke={
                isLight
                  ? focus === 'embed'
                    ? '#1d4ed8'
                    : 'rgba(37,99,235,0.45)'
                  : focus === 'embed'
                    ? '#ffffff'
                    : 'rgba(255,255,255,0.42)'
              }
              strokeWidth="1"
            />
            <text
              x="51"
              y="14.5"
              textAnchor="middle"
              fill={isLight ? (focus === 'embed' ? '#ffffff' : '#1e3a8a') : '#ffffff'}
              fontSize="8.5"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              letterSpacing="0.1em"
              fontWeight="600"
            >
              1-CLICK SCRIPT
            </text>
          </g>
        </g>
      </svg>
    </div>
  )
}
