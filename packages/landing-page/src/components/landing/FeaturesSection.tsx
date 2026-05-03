function FeaturesSection() {
  const features = [
    {
      icon: '🎫',
      title: 'Event Creation & Management',
      description: 'Create and manage your events with ease. Set dates, locations, and ticket categories in minutes.',
    },
    {
      icon: '📊',
      title: 'Real-time Analytics',
      description: 'Track your event performance with real-time analytics. Monitor views, sales, and revenue.',
    },
    {
      icon: '💰',
      title: 'Revenue Tracking',
      description: 'View your earnings and revenue breakdown. See gross and net revenue from ticket sales.',
    },
    {
      icon: '🎟️',
      title: 'Ticket Management',
      description: 'Create multiple ticket categories, set prices, and manage availability effortlessly.',
    },
    {
      icon: '📱',
      title: 'Mobile App Integration',
      description: 'Seamlessly sync with our mobile app. Manage events on the go from any device.',
    },
    {
      icon: '🔒',
      title: 'Secure Payments',
      description: 'Secure payment processing with Paystack. Get paid instantly and securely.',
    },
  ]

  return (
    <section id="features" className="py-20 bg-surface">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-text-primary mb-4">
            Everything You Need to{' '}
            <span className="text-primary">Succeed</span>
          </h2>
          <p className="text-lg text-text-secondary max-w-2xl mx-auto">
            All the tools you need to create, manage, and grow your events
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <div
              key={index}
              className="bg-background p-6 rounded-card border border-border hover:shadow-lg transition-shadow"
            >
              <div className="text-4xl mb-4">{feature.icon}</div>
              <h3 className="text-xl font-semibold text-text-primary mb-2">
                {feature.title}
              </h3>
              <p className="text-text-secondary">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default FeaturesSection

