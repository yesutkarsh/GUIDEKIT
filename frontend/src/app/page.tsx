import type { Metadata } from 'next'
import { LandingExperience } from '@/components/landing/LandingExperience'

export const metadata: Metadata = {
  title: 'GuideKit — Talk to your website in one click',
  description:
    'Integrate an AI chatbot and IDE-to-DOM self-healing product tours into Next.js, React, Vue, or Svelte with one script tag or VS Code.',
}

export default function LandingPage() {
  return <LandingExperience />
}
