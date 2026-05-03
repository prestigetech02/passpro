import { createContext, useContext, useState, ReactNode } from 'react'

export type Country = 'Nigeria' | 'Ghana' | 'Kenya' | 'South Africa'

export interface CurrencyInfo {
  code: string
  symbol: string
  name: string
}

const currencyMap: Record<Country, CurrencyInfo> = {
  Nigeria: { code: 'NGN', symbol: '₦', name: 'Naira' },
  Ghana: { code: 'GHS', symbol: '₵', name: 'Cedi' },
  Kenya: { code: 'KES', symbol: 'KSh', name: 'Shilling' },
  'South Africa': { code: 'ZAR', symbol: 'R', name: 'Rand' },
}

interface CurrencyContextType {
  country: Country
  currency: CurrencyInfo
  setCountry: (country: Country) => void
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined)

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [country, setCountry] = useState<Country>('Nigeria')

  return (
    <CurrencyContext.Provider
      value={{
        country,
        currency: currencyMap[country],
        setCountry,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  )
}

export function useCurrency() {
  const context = useContext(CurrencyContext)
  if (context === undefined) {
    throw new Error('useCurrency must be used within a CurrencyProvider')
  }
  return context
}

