function HowItWorksSection() {
  const steps = [
    {
      number: '1',
      title: 'Sign Up',
      description: 'Create your organizer account in minutes. No credit card required.',
    },
    {
      number: '2',
      title: 'Create Your Event',
      description: 'Add event details, set ticket prices, and customize your event page.',
    },
    {
      number: '3',
      title: 'Share & Sell',
      description: 'Share your event link and start selling tickets. Accept payments securely.',
    },
    {
      number: '4',
      title: 'Track & Grow',
      description: 'Monitor sales, track revenue, and grow your events with analytics.',
    },
  ]

  return (
    <section className="py-20 bg-background">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-text-primary mb-4">
            How It <span className="text-primary">Works</span>
          </h2>
          <p className="text-lg text-text-secondary max-w-2xl mx-auto">
            Get started in four simple steps
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {steps.map((step, index) => (
            <div key={index} className="text-center">
              <div className="w-16 h-16 bg-primary text-white rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-4">
                {step.number}
              </div>
              <h3 className="text-xl font-semibold text-text-primary mb-2">
                {step.title}
              </h3>
              <p className="text-text-secondary">{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default HowItWorksSection

