function BlogPage() {
  return (
    <div className="min-h-screen bg-background py-20">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold text-text-primary mb-6">
            Our <span className="text-primary">Blog</span>
          </h1>
          <p className="text-lg sm:text-xl text-text-secondary mb-8">
            Latest news, tips, and insights about event management
          </p>
          <div className="bg-surface rounded-card p-8 border border-border">
            <p className="text-text-secondary">
              Blog posts coming soon...
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default BlogPage

