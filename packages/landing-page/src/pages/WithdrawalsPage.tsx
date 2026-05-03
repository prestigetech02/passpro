import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { isAuthenticated } from '../services/authApi'
import { API_BASE_URL } from '../utils/apiConfig'

interface WithdrawalRequest {
  id: string
  amount: number
  fee: number
  net_amount: number
  bank_name: string
  account_number: string
  account_name: string
  bank_code?: string
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled'
  admin_notes?: string
  payment_reference?: string
  processed_at?: string
  created_at: string
  updated_at: string
}

interface WalletBalance {
  balance: number
  currency: string
  walletId: string
}

interface WithdrawalSettings {
  minWithdrawalAmount: number
  withdrawalFeePercentage: number
}

function WithdrawalsPage() {
  const navigate = useNavigate()
  const [balance, setBalance] = useState<WalletBalance | null>(null)
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([])
  const [settings, setSettings] = useState<WithdrawalSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [showWithdrawForm, setShowWithdrawForm] = useState(false)
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled'>('all')
  
  // Withdrawal form state
  const [withdrawForm, setWithdrawForm] = useState({
    amount: '',
    bank_name: '',
    account_number: '',
    account_name: '',
    bank_code: '',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [showSuccessModal, setShowSuccessModal] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')

  useEffect(() => {
    if (!isAuthenticated()) {
      navigate('/login')
      return
    }

    fetchData()
  }, [navigate, statusFilter])

  const fetchData = async () => {
    setLoading(true)
    try {
      const token = localStorage.getItem('accessToken')
      
      // Fetch balance, withdrawals, and settings in parallel
      const [balanceRes, withdrawalsRes, settingsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/wallet/balance`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/wallet/withdrawals${statusFilter !== 'all' ? `?status=${statusFilter}` : ''}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/wallet/settings`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ])

      if (balanceRes.ok) {
        const balanceData = await balanceRes.json()
        if (balanceData.success && balanceData.data) {
          setBalance(balanceData.data)
        }
      }

      if (withdrawalsRes.ok) {
        const withdrawalsData = await withdrawalsRes.json()
        if (withdrawalsData.success && withdrawalsData.data) {
          setWithdrawals(withdrawalsData.data)
        }
      }

      if (settingsRes.ok) {
        const settingsData = await settingsRes.json()
        if (settingsData.success && settingsData.data) {
          setSettings(settingsData.data)
        }
      }
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
    }
  }

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {}

    const netAmount = parseFloat(withdrawForm.amount) // This is now the net amount (what user wants to receive)
    if (!withdrawForm.amount || isNaN(netAmount) || netAmount <= 0) {
      errors.amount = 'Please enter a valid amount'
    } else if (settings && netAmount < settings.minWithdrawalAmount) {
      errors.amount = `Minimum withdrawal amount (net) is ₦${settings.minWithdrawalAmount.toLocaleString()}`
    } else if (settings && balance) {
      // Calculate gross amount from net amount
      const grossAmount = netAmount / (1 - settings.withdrawalFeePercentage / 100)
      if (grossAmount > balance.balance) {
        errors.amount = 'Insufficient balance'
      }
    }

    if (!withdrawForm.bank_name.trim()) {
      errors.bank_name = 'Bank name is required'
    }

    if (!withdrawForm.account_number.trim()) {
      errors.account_number = 'Account number is required'
    } else if (!/^\d{10,11}$/.test(withdrawForm.account_number.replace(/\s/g, ''))) {
      errors.account_number = 'Please enter a valid account number (10-11 digits)'
    }

    if (!withdrawForm.account_name.trim()) {
      errors.account_name = 'Account name is required'
    }

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) {
      return
    }

    setIsSubmitting(true)

    try {
      const token = localStorage.getItem('accessToken')
      const response = await fetch(`${API_BASE_URL}/wallet/withdrawals`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          net_amount: parseFloat(withdrawForm.amount), // Send net amount (what user wants to receive)
          bank_name: withdrawForm.bank_name.trim(),
          account_number: withdrawForm.account_number.trim(),
          account_name: withdrawForm.account_name.trim(),
          bank_code: withdrawForm.bank_code.trim() || undefined,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        if (data.success) {
          // Reset form
          setWithdrawForm({
            amount: '',
            bank_name: '',
            account_number: '',
            account_name: '',
            bank_code: '',
          })
          setShowWithdrawForm(false)
          setFormErrors({})
          // Refresh data
          fetchData()
          // Show success modal
          setSuccessMessage('Withdrawal request submitted successfully! It will be processed within 24-48 hours.')
          setShowSuccessModal(true)
        }
      } else {
        const errorData = await response.json()
        alert(errorData.message || 'Failed to submit withdrawal request')
      }
    } catch (error) {
      console.error('Error submitting withdrawal:', error)
      alert('Failed to submit withdrawal request. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCancel = async (withdrawalId: string) => {
    if (!confirm('Are you sure you want to cancel this withdrawal request? The funds will be refunded to your wallet.')) {
      return
    }

    try {
      const token = localStorage.getItem('accessToken')
      const response = await fetch(`${API_BASE_URL}/wallet/withdrawals/${withdrawalId}/cancel`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        if (data.success) {
          alert('Withdrawal request cancelled successfully. Funds have been refunded to your wallet.')
          fetchData()
        }
      } else {
        const errorData = await response.json()
        alert(errorData.message || 'Failed to cancel withdrawal request')
      }
    } catch (error) {
      console.error('Error cancelling withdrawal:', error)
      alert('Failed to cancel withdrawal request. Please try again.')
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800'
      case 'processing':
        return 'bg-blue-100 text-blue-800'
      case 'completed':
        return 'bg-green-100 text-green-800'
      case 'failed':
        return 'bg-red-100 text-red-800'
      case 'cancelled':
        return 'bg-gray-100 text-gray-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const formatCurrency = (amount: number) => {
    return `₦${amount.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }

  // Calculate gross amount from net amount (what user enters)
  const calculateGrossAmount = (netAmount: number): number => {
    if (!settings) return netAmount
    return netAmount / (1 - settings.withdrawalFeePercentage / 100)
  }

  // Calculate fee from net amount
  const calculateFee = (netAmount: number): number => {
    if (!settings) return 0
    const grossAmount = calculateGrossAmount(netAmount)
    return grossAmount - netAmount
  }

  const filteredWithdrawals = withdrawals

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-text-primary mb-2">Withdrawals</h1>
        <p className="text-text-secondary">Request withdrawal of your earnings</p>
      </div>

      {/* Balance Card */}
      {balance && (
        <div className="bg-gradient-to-r from-primary to-accent rounded-lg p-6 mb-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white/80 mb-1">Available Balance</p>
              <p className="text-xl sm:text-3xl font-bold">{formatCurrency(balance.balance)}</p>
            </div>
            <div className="w-12 h-12 sm:w-16 sm:h-16 bg-white/20 rounded-full flex items-center justify-center">
              <svg className="w-6 h-6 sm:w-8 sm:h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </div>
      )}

      {/* Withdraw Button */}
      <div className="mb-6">
        <button
          onClick={() => setShowWithdrawForm(!showWithdrawForm)}
          disabled={!balance || balance.balance <= 0}
          className="px-6 py-3 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span>Request Withdrawal</span>
        </button>
        {balance && balance.balance <= 0 && (
          <p className="mt-2 text-sm text-text-secondary">You need funds in your wallet to make a withdrawal</p>
        )}
      </div>

      {/* Withdrawal Form */}
      {showWithdrawForm && balance && settings && (
        <div className="bg-background rounded-lg border border-border p-6 mb-6">
          <h2 className="text-xl font-bold text-text-primary mb-4">Request Withdrawal</h2>
          <form onSubmit={handleWithdraw}>
            <div className="mb-4">
              <label className="block text-sm font-medium text-text-primary mb-2">
                Amount to Receive (Net) (₦) *
              </label>
              <input
                type="number"
                step="0.01"
                min={settings.minWithdrawalAmount}
                value={withdrawForm.amount}
                onChange={(e) => setWithdrawForm({ ...withdrawForm, amount: e.target.value })}
                placeholder={`Minimum net amount: ₦${settings.minWithdrawalAmount.toLocaleString()}`}
                required
                className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary ${
                  formErrors.amount ? 'border-red-500' : 'border-border'
                }`}
              />
              {formErrors.amount && (
                <p className="mt-1 text-sm text-red-500">{formErrors.amount}</p>
              )}
              {withdrawForm.amount && !formErrors.amount && (
                <div className="mt-2 text-sm text-text-secondary space-y-1">
                  <p>Withdrawal Fee ({settings.withdrawalFeePercentage}%): {formatCurrency(calculateFee(parseFloat(withdrawForm.amount) || 0))}</p>
                  <p className="font-semibold text-text-primary">Total to Deduct: {formatCurrency(calculateGrossAmount(parseFloat(withdrawForm.amount) || 0))}</p>
                  <p className="text-xs text-text-secondary">You will receive: {formatCurrency(parseFloat(withdrawForm.amount) || 0)}</p>
                </div>
              )}
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-text-primary mb-2">
                Bank Name *
              </label>
              <input
                type="text"
                value={withdrawForm.bank_name}
                onChange={(e) => setWithdrawForm({ ...withdrawForm, bank_name: e.target.value })}
                placeholder="e.g., Access Bank, GTBank"
                required
                className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary ${
                  formErrors.bank_name ? 'border-red-500' : 'border-border'
                }`}
              />
              {formErrors.bank_name && (
                <p className="mt-1 text-sm text-red-500">{formErrors.bank_name}</p>
              )}
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-text-primary mb-2">
                Account Number *
              </label>
              <input
                type="text"
                value={withdrawForm.account_number}
                onChange={(e) => setWithdrawForm({ ...withdrawForm, account_number: e.target.value.replace(/\D/g, '') })}
                placeholder="10-11 digits"
                maxLength={11}
                required
                className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary ${
                  formErrors.account_number ? 'border-red-500' : 'border-border'
                }`}
              />
              {formErrors.account_number && (
                <p className="mt-1 text-sm text-red-500">{formErrors.account_number}</p>
              )}
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-text-primary mb-2">
                Account Name *
              </label>
              <input
                type="text"
                value={withdrawForm.account_name}
                onChange={(e) => setWithdrawForm({ ...withdrawForm, account_name: e.target.value })}
                placeholder="Account holder's name"
                required
                className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary ${
                  formErrors.account_name ? 'border-red-500' : 'border-border'
                }`}
              />
              {formErrors.account_name && (
                <p className="mt-1 text-sm text-red-500">{formErrors.account_name}</p>
              )}
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-text-primary mb-2">
                Bank Code (Optional)
              </label>
              <input
                type="text"
                value={withdrawForm.bank_code}
                onChange={(e) => setWithdrawForm({ ...withdrawForm, bank_code: e.target.value })}
                placeholder="e.g., 044 for Access Bank"
                className="w-full px-4 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
              />
            </div>

            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => {
                  setShowWithdrawForm(false)
                  setWithdrawForm({ amount: '', bank_name: '', account_number: '', account_name: '', bank_code: '' })
                  setFormErrors({})
                }}
                className="px-6 py-2 border border-border rounded-lg text-text-primary hover:bg-surface transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filters */}
      <div className="bg-background rounded-lg border border-border p-4 mb-6">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="w-full sm:w-48 px-4 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
        >
          <option value="all">All Status</option>
          <option value="pending">Pending</option>
          <option value="processing">Processing</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {/* Withdrawals List */}
      {loading ? (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="mt-4 text-text-secondary">Loading withdrawals...</p>
        </div>
      ) : filteredWithdrawals.length === 0 ? (
        <div className="bg-background rounded-lg border border-border p-12 text-center">
          <svg className="w-16 h-16 text-text-secondary mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
          <h3 className="text-lg font-semibold text-text-primary mb-2">No withdrawal requests</h3>
          <p className="text-text-secondary mb-6">
            {statusFilter !== 'all'
              ? 'No withdrawals found with this status'
              : 'You haven\'t made any withdrawal requests yet'}
          </p>
          {statusFilter === 'all' && balance && balance.balance > 0 && (
            <button
              onClick={() => setShowWithdrawForm(true)}
              className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors"
            >
              Request Withdrawal
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredWithdrawals.map((withdrawal) => (
            <div
              key={withdrawal.id}
              className="bg-background rounded-lg border border-border p-6"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <h3 className="text-lg font-semibold text-text-primary">
                      {formatCurrency(withdrawal.amount)}
                    </h3>
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(withdrawal.status)}`}>
                      {withdrawal.status.toUpperCase()}
                    </span>
                  </div>
                  <div className="space-y-1 text-sm text-text-secondary">
                    <p>Bank: {withdrawal.bank_name}</p>
                    <p>Account: {withdrawal.account_number} - {withdrawal.account_name}</p>
                    <p>Fee: {formatCurrency(withdrawal.fee)}</p>
                    <p className="font-semibold text-text-primary">Net Amount: {formatCurrency(withdrawal.net_amount)}</p>
                    <p>Requested: {formatDate(withdrawal.created_at)}</p>
                    {withdrawal.processed_at && (
                      <p>Processed: {formatDate(withdrawal.processed_at)}</p>
                    )}
                    {withdrawal.payment_reference && (
                      <p>Reference: {withdrawal.payment_reference}</p>
                    )}
                    {withdrawal.admin_notes && (
                      <p className="mt-2 p-2 bg-surface rounded text-text-primary">
                        <strong>Admin Note:</strong> {withdrawal.admin_notes}
                      </p>
                    )}
                  </div>
                </div>
                {withdrawal.status === 'pending' && (
                  <button
                    onClick={() => handleCancel(withdrawal.id)}
                    className="px-4 py-2 border border-red-500 text-red-500 rounded-lg hover:bg-red-50 transition-colors text-sm"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Success Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background rounded-lg border border-border max-w-md w-full p-6 shadow-xl">
            <div className="text-center">
              {/* Success Icon */}
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 mb-4">
                <svg className="h-8 w-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              
              {/* Title */}
              <h3 className="text-xl font-bold text-text-primary mb-2">Success!</h3>
              
              {/* Message */}
              <p className="text-text-secondary mb-6">{successMessage}</p>
              
              {/* Close Button */}
              <button
                onClick={() => setShowSuccessModal(false)}
                className="w-full px-6 py-3 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default WithdrawalsPage

