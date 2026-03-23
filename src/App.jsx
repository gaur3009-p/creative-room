import { useState } from 'react'
import Sidebar         from '@/components/Sidebar'
import Dashboard       from '@/pages/Dashboard'
import Studio          from '@/pages/Studio'
import CampaignBuilder from '@/pages/CampaignBuilder'
import Campaigns       from '@/pages/Campaigns'
import Library         from '@/pages/Library'
import Analytics       from '@/pages/Analytics'
import BrandSetup      from '@/pages/BrandSetup'
import RAGManager      from '@/pages/RAGManager'
import PosterStudio    from '@/pages/PosterStudio'
import { colors } from '@/lib/design'

export const PAGES = {
  dashboard: Dashboard,
  studio:    Studio,
  builder:   CampaignBuilder,
  campaigns: Campaigns,
  library:   Library,
  analytics: Analytics,
  brand:     BrandSetup,
  rag:       RAGManager,
  posters:   PosterStudio,
}

export default function App() {
  const [page, setPage] = useState('dashboard')
  const Page = PAGES[page] || Dashboard

  return (
    <div style={{ display:'flex', minHeight:'100vh', background:colors.bg }}>
      <Sidebar page={page} setPage={setPage}/>
      <main style={{ marginLeft:220, flex:1, padding:'32px 36px', minHeight:'100vh', overflowY:'auto' }}>
        <Page setPage={setPage}/>
      </main>
    </div>
  )
}
