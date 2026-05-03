import { Link } from 'react-router-dom'
import { useState } from 'react'

interface HeroSectionProps {
  backgroundImage?: string
  backgroundVideo?: string
  heading?: string
  subheading?: string
  showButtons?: boolean
}

function HeroSection({ 
  backgroundImage, 
  backgroundVideo,
  heading = "Never Miss the Best Events Near You",
  subheading = "Find concerts, festivals, workshops, and more — get your tickets instantly and never miss out on what’s happening around you",
  showButtons = true
}: HeroSectionProps) {
  const [videoLoaded, setVideoLoaded] = useState(false)

  // Helper function to highlight specific words
  const renderHeading = () => {
    const words = heading.split(' ')
    return words.map((word, index) => {
      const shouldHighlight = 
        word.toLowerCase().includes('ease') || 
        word.toLowerCase().includes('free') ||
        word.toLowerCase().includes('less') ||
        word.toLowerCase().includes('more') ||
        word.toLowerCase().includes('plans')
      
      return (
        <span key={index}>
          {shouldHighlight ? (
            <span className="text-primary">{word}</span>
          ) : (
            word
          )}
          {index < words.length - 1 && ' '}
        </span>
      )
    })
  }

  return (
    <section className="relative min-h-[650px] flex flex-col overflow-hidden -mt-16 md:-mt-20 pt-16 md:pt-20">
      {/* Background Image/Video */}
      {backgroundVideo ? (
        <>
          <video
            autoPlay
            loop
            muted
            playsInline
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
              videoLoaded ? 'opacity-100' : 'opacity-0'
            }`}
            onLoadedData={() => setVideoLoaded(true)}
          >
            <source src={backgroundVideo} type="video/mp4" />
            Your browser does not support the video tag.
          </video>
          {!videoLoaded && backgroundImage && (
            <div
              className="absolute inset-0 w-full h-full bg-cover bg-center"
              style={{ backgroundImage: `url(${backgroundImage})` }}
            />
          )}
        </>
      ) : backgroundImage ? (
        <div
          className="absolute inset-0 w-full h-full bg-cover bg-center"
          style={{ backgroundImage: `url(${backgroundImage})` }}
        />
      ) : (
        <div className="absolute inset-0 w-full h-full bg-gradient-to-br from-primary/5 via-background to-accent/5" />
      )}

      {/* Black Overlay */}
      <div className="absolute inset-0 bg-black/50" />

      {/* Main Content */}
      <div className="relative z-10 flex-1 flex items-start justify-center pt-8 md:pt-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
          <div className="max-w-4xl mx-auto text-center">
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold text-white mb-6 drop-shadow-lg">
              {renderHeading()}
            </h1>
            <p className="text-lg sm:text-xl md:text-2xl text-white/90 mb-8 max-w-2xl mx-auto drop-shadow-md">
              {subheading}
            </p>
            {showButtons && (
              <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-8 md:mb-4">
                <Link
                  to="/explore"
                  className="px-8 py-4 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors text-lg shadow-lg"
                >
                  Find events
                </Link>
                <Link
                  to="/login"
                  className="px-8 py-4 bg-white/10 backdrop-blur-sm text-white font-semibold rounded-button hover:bg-white/20 transition-colors text-lg border border-white/20 shadow-lg"
                >
                  Create event
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export default HeroSection

