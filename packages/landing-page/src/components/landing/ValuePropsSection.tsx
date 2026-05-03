function ValuePropsSection() {
  const valueProps = [
    {
      title: 'Event Power',
      description: "Creators across Africa trust us to bring events to life.",
    },
    {
      title: 'Creator First',
      description: "We're the partner behind thousands of successful events.",
    },
    {
      title: 'Easy Payouts',
      description: 'Fast, secure, stress-free earnings — every time.',
    },
    {
      title: 'Time-Tested',
      description: 'Over a decade of building tools that make events better.',
    },
  ]

  return (
    <section className="relative bg-black/80 py-12 md:py-16">
      {/* Subtle background gradient effect */}
      <div className="absolute inset-0 bg-gradient-to-b from-primary/10 via-transparent to-accent/10 opacity-30" />
      
      <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 md:gap-6">
          {valueProps.map((prop, index) => (
            <div key={index} className="text-center sm:text-left">
              <h3 className="text-2xl md:text-3xl font-bold text-primary mb-3">
                {prop.title}
              </h3>
              <p className="text-base md:text-lg text-gray-400 leading-relaxed">
                {prop.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default ValuePropsSection

