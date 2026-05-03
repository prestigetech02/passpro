import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { API_BASE_URL } from '../../utils/apiConfig'

interface Category {
  id: string
  name: string
  description?: string
  image_url?: string
  event_count?: number
}

function Footer() {
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        // Fetch categories
        const categoriesResponse = await fetch(`${API_BASE_URL}/categories`)
        
        if (!categoriesResponse.ok) {
          console.error('Categories API error:', categoriesResponse.status, categoriesResponse.statusText)
          setLoading(false)
          return
        }
        
        const categoriesData = await categoriesResponse.json()
        console.log('Categories API response:', categoriesData)
        
        if (categoriesData.success && categoriesData.data && Array.isArray(categoriesData.data)) {
          // Fetch events to count per category
          try {
            const eventsResponse = await fetch(`${API_BASE_URL}/events?limit=1000`)
            const eventsData = await eventsResponse.json()
            
            if (eventsData.success && eventsData.data && Array.isArray(eventsData.data)) {
              // Count events per category
              const categoryCounts: Record<string, number> = {}
              eventsData.data.forEach((event: any) => {
                if (event.category_id) {
                  categoryCounts[event.category_id] = (categoryCounts[event.category_id] || 0) + 1
                }
              })
              
              // Add event counts to categories and sort by count descending
              const categoriesWithCounts = categoriesData.data.map((cat: Category) => ({
                ...cat,
                event_count: categoryCounts[cat.id] || 0,
              }))
              
              // Sort by event count descending
              categoriesWithCounts.sort((a: Category, b: Category) => 
                (b.event_count || 0) - (a.event_count || 0)
              )
              
              setCategories(categoriesWithCounts)
            } else {
              // If events fetch fails, just use categories without counts
              setCategories(categoriesData.data)
            }
          } catch (eventsError) {
            console.error('Error fetching events for category counts:', eventsError)
            // Still set categories even if events fetch fails
            setCategories(categoriesData.data)
          }
        } else {
          console.warn('Categories data is not in expected format:', categoriesData)
          setCategories([])
        }
      } catch (error) {
        console.error('Error fetching categories:', error)
        setCategories([])
      } finally {
        setLoading(false)
      }
    }

    fetchCategories()
  }, [])

  const locations = [
    { name: 'Accra', path: '/explore?city=Accra' },
    { name: 'Lagos', path: '/explore?city=Lagos' },
    { name: 'Nairobi', path: '/explore?city=Nairobi' },
    { name: 'Cape Town', path: '/explore?city=Cape Town' },
    { name: 'Kumasi', path: '/explore?city=Kumasi' },
  ]

  return (
    <footer className="bg-surface border-t border-border py-12">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
          <div>
            <Link to="/" className="inline-block mb-4">
              <img
                src="/images/logo-light.png"
                alt="Passpro Logo"
                className="h-8 w-auto"
              />
            </Link>
            <p className="text-text-secondary">
              Powerful event management platform for organizers.
            </p>
          </div>
          <div>
            <h4 className="font-semibold text-text-primary mb-4">Locations</h4>
            <ul className="space-y-2 text-text-secondary">
              {locations.map((location) => (
                <li key={location.name}>
                  <Link to={location.path} className="hover:text-primary transition-colors">
                    {location.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-text-primary mb-4">Categories</h4>
            {loading ? (
              <p className="text-text-secondary text-sm">Loading...</p>
            ) : (
              <ul className="space-y-2 text-text-secondary">
                {categories.length > 0 ? (
                  categories.map((category) => (
                    <li key={category.id}>
                      <Link 
                        to={`/explore?category=${category.id}`} 
                        className="hover:text-primary transition-colors"
                      >
                        {category.name}
                      </Link>
                    </li>
                  ))
                ) : (
                  <li className="text-sm">No categories available</li>
                )}
              </ul>
            )}
          </div>
          <div>
            <h4 className="font-semibold text-text-primary mb-4">Company</h4>
            <ul className="space-y-2 text-text-secondary">
              <li>
                <Link to="/about" className="hover:text-primary transition-colors">
                  About
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-primary transition-colors">
                  Contact
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-text-primary mb-4">Legal</h4>
            <ul className="space-y-2 text-text-secondary">
              <li>
                <Link to="/privacy-policy" className="hover:text-primary transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms-of-service" className="hover:text-primary transition-colors">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>
        </div>
        
        {/* Bottom Section: Social Media, Copyright, App CTAs */}
        <div className="mt-12">
          <div className="bg-accent rounded-card p-6">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              {/* Social Media Icons */}
              <div className="flex items-center gap-4">
                <span className="text-white/90 text-sm font-medium mr-2">Follow us:</span>
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white hover:bg-primary hover:border-primary transition-colors"
                aria-label="Facebook"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                </svg>
              </a>
              <a
                href="https://twitter.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white hover:bg-primary hover:border-primary transition-colors"
                aria-label="Twitter"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z"/>
                </svg>
              </a>
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white hover:bg-primary hover:border-primary transition-colors"
                aria-label="Instagram"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                </svg>
              </a>
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white hover:bg-primary hover:border-primary transition-colors"
                aria-label="LinkedIn"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                </svg>
              </a>
            </div>

            {/* Copyright Info */}
            <div className="text-white/90 text-sm text-center md:text-left">
              <p>&copy; {new Date().getFullYear()} Passpro. All rights reserved.</p>
            </div>

            {/* Mobile App CTAs */}
            <div className="flex items-center gap-3">
              <a
                href="#"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center px-4 py-2 bg-white/10 border border-white/20 rounded-button hover:bg-primary hover:border-primary transition-colors"
              >
                <svg
                  className="w-5 h-5 mr-2 text-white"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
                </svg>
                <span className="text-sm font-medium text-white">App Store</span>
              </a>
              <a
                href="#"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center px-4 py-2 bg-white/10 border border-white/20 rounded-button hover:bg-primary hover:border-primary transition-colors"
              >
                <svg
                  className="w-5 h-5 mr-2 text-white"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M3,20.5V3.5C3,2.91 3.34,2.39 3.84,2.15L13.69,12L3.84,21.85C3.34,21.6 3,21.09 3,20.5M16.81,15.12L6.05,21.34L14.54,12.85L16.81,15.12M20.16,10.81C20.5,11.08 20.75,11.5 20.75,12C20.75,12.5 20.53,12.9 20.18,13.18L17.89,14.5L15.39,12L17.89,9.5L20.16,10.81M6.05,2.66L16.81,8.88L14.54,11.15L6.05,2.66Z"/>
                </svg>
                <span className="text-sm font-medium text-white">Google Play</span>
              </a>
            </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Footer

