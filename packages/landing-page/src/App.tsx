import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { CurrencyProvider } from './contexts/CurrencyContext'
import Layout from './components/layout/Layout'
import DashboardLayout from './components/dashboard/DashboardLayout'
import ScrollToTop from './components/ScrollToTop'
import HomePage from './pages/HomePage'
import ExplorePage from './pages/ExplorePage'
import EventsListPage from './pages/EventsListPage'
import PricingPage from './pages/PricingPage'
import BlogPage from './pages/BlogPage'
import EventDetailsPage from './pages/EventDetailsPage'
import PaymentSuccessPage from './pages/PaymentSuccessPage'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import NotificationsPage from './pages/NotificationsPage'
import CreateEventPage from './pages/CreateEventPage'
import ManageEventsPage from './pages/ManageEventsPage'
import TicketPurchasesPage from './pages/TicketPurchasesPage'
import SupportTicketsPage from './pages/SupportTicketsPage'
import WithdrawalsPage from './pages/WithdrawalsPage'
import PrivacyPolicyPage from './pages/PrivacyPolicyPage'
import TermsOfServicePage from './pages/TermsOfServicePage'
import ContactUsPage from './pages/ContactUsPage'

function App() {
  return (
    <CurrencyProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<LoginPage />} />
          <Route path="/forgot-password" element={<LoginPage />} />
          <Route
            path="/dashboard/*"
            element={
              <DashboardLayout>
                <Routes>
                  <Route path="/" element={<DashboardPage />} />
                  <Route path="/events" element={<ManageEventsPage />} />
                  <Route path="/events/create" element={<CreateEventPage />} />
                  <Route path="/withdrawals" element={<WithdrawalsPage />} />
                  <Route path="/transactions" element={<TicketPurchasesPage />} />
                  <Route path="/support" element={<SupportTicketsPage />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                </Routes>
              </DashboardLayout>
            }
          />
          <Route
            path="/*"
            element={
              <Layout>
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/explore" element={<ExplorePage />} />
                  <Route path="/events/list" element={<EventsListPage />} />
                  <Route path="/pricing" element={<PricingPage />} />
                  <Route path="/blog" element={<BlogPage />} />
                  <Route path="/events/:slug" element={<EventDetailsPage />} />
                  <Route path="/payment/success" element={<PaymentSuccessPage />} />
                  <Route path="/contact" element={<ContactUsPage />} />
                  <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                  <Route path="/terms-of-service" element={<TermsOfServicePage />} />
                </Routes>
              </Layout>
            }
          />
        </Routes>
      </BrowserRouter>
    </CurrencyProvider>
  )
}

export default App

