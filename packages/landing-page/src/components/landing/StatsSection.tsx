import { useCurrency } from '../../contexts/CurrencyContext'

function StatsSection() {
  const { currency } = useCurrency()
  
  const stats = [
    { label: 'Events Created', value: '10,000+' },
    { label: 'Tickets Sold', value: '500,000+' },
    { label: 'Active Organizers', value: '5,000+' },
    { label: 'Total Revenue', value: `${currency.symbol}2B+` },
  ]

  return (
    <section className="py-20 bg-primary text-white">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          {stats.map((stat, index) => (
            <div key={index}>
              <div className="text-3xl sm:text-4xl md:text-5xl font-bold mb-2">
                {stat.value}
              </div>
              <div className="text-lg opacity-90">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default StatsSection

