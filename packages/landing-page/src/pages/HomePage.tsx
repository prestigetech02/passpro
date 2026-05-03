import HeroSection from '../components/landing/HeroSection'
import FeaturesSection from '../components/landing/FeaturesSection'
import DownloadSection from '../components/landing/DownloadSection'
import EventsSection from '../components/landing/EventsSection'

function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      <HeroSection backgroundImage="/images/hero-bg.jpg" />
      <FeaturesSection />
      <DownloadSection />
      <EventsSection />
    </div>
  )
}

export default HomePage

