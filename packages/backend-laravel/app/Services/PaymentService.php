<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Config;

/**
 * Payment Service
 * 
 * Payment processing service supporting Flutterwave and Paystack
 * 
 * @package App\Services
 */
class PaymentService
{
    private const PAYSTACK_BASE_URL = 'https://api.paystack.co';
    private const FLUTTERWAVE_BASE_URL = 'https://api.flutterwave.com/v3';

    /**
     * Initialize payment with provider
     * 
     * @param string $provider 'paystack' or 'flutterwave'
     * @param array $paymentData {
     *   @var float $amount
     *   @var string $email
     *   @var string|null $currency
     *   @var string|null $reference
     *   @var array|null $metadata
     *   @var string|null $callbackUrl
     * }
     * @return array {
     *   @var bool $success
     *   @var string $provider
     *   @var string|null $authorizationUrl
     *   @var string|null $accessCode
     *   @var string $reference
     *   @var string|null $message
     *   @var string|null $error
     * }
     */
    public function initializePayment(string $provider, array $paymentData): array
    {
        try {
            switch (strtolower($provider)) {
                case 'paystack':
                    return $this->initializePaystack($paymentData);
                case 'flutterwave':
                    return $this->initializeFlutterwave($paymentData);
                default:
                    return [
                        'success' => false,
                        'provider' => $provider,
                        'reference' => $paymentData['reference'] ?? '',
                        'message' => 'Invalid payment provider',
                    ];
            }
        } catch (\Exception $e) {
            Log::error('Payment initialization error: ' . $e->getMessage());
            return [
                'success' => false,
                'provider' => $provider,
                'reference' => $paymentData['reference'] ?? '',
                'message' => 'Payment initialization failed: ' . $e->getMessage(),
            ];
        }
    }

    /**
     * Initialize Paystack payment
     */
    private function initializePaystack(array $data): array
    {
        $secretKey = config('services.paystack.secret_key');
        if (!$secretKey) {
            return [
                'success' => false,
                'provider' => 'paystack',
                'reference' => $data['reference'] ?? '',
                'message' => 'Paystack not configured',
            ];
        }

        $reference = $data['reference'] ?? 'PSK-' . time() . '-' . bin2hex(random_bytes(4));
        $currency = $data['currency'] ?? 'NGN';
        $amountInKobo = (int) round($data['amount'] * 100); // Convert to kobo

        try {
            $response = Http::withHeaders([
                'Authorization' => 'Bearer ' . $secretKey,
                'Content-Type' => 'application/json',
            ])->post(self::PAYSTACK_BASE_URL . '/transaction/initialize', [
                'email' => $data['email'],
                'amount' => $amountInKobo,
                'currency' => $currency,
                'reference' => $reference,
                'callback_url' => $data['callbackUrl'] ?? config('app.frontend_url') . '/payment/callback',
                'metadata' => $data['metadata'] ?? [],
            ]);

            $responseData = $response->json();

            if ($response->successful() && isset($responseData['status']) && $responseData['status']) {
                return [
                    'success' => true,
                    'provider' => 'paystack',
                    'authorizationUrl' => $responseData['data']['authorization_url'] ?? null,
                    'accessCode' => $responseData['data']['access_code'] ?? null,
                    'reference' => $reference,
                ];
            }

            return [
                'success' => false,
                'provider' => 'paystack',
                'reference' => $reference,
                'message' => $responseData['message'] ?? 'Payment initialization failed',
            ];
        } catch (\Exception $e) {
            Log::error('Paystack initialization error: ' . $e->getMessage());
            return [
                'success' => false,
                'provider' => 'paystack',
                'reference' => $reference,
                'message' => $e->getMessage(),
            ];
        }
    }

    /**
     * Initialize Flutterwave payment
     */
    private function initializeFlutterwave(array $data): array
    {
        $secretKey = config('services.flutterwave.secret_key');
        if (!$secretKey || trim($secretKey) === '') {
            return [
                'success' => false,
                'provider' => 'flutterwave',
                'reference' => $data['reference'] ?? '',
                'message' => 'Flutterwave is not configured. Please use Paystack for now.',
                'error' => 'FLUTTERWAVE_NOT_CONFIGURED',
            ];
        }

        $reference = $data['reference'] ?? 'FLW-' . time() . '-' . bin2hex(random_bytes(4));
        $currency = $data['currency'] ?? 'NGN';

        try {
            $response = Http::withHeaders([
                'Authorization' => 'Bearer ' . $secretKey,
                'Content-Type' => 'application/json',
            ])->post(self::FLUTTERWAVE_BASE_URL . '/payments', [
                'tx_ref' => $reference,
                'amount' => $data['amount'],
                'currency' => $currency,
                'redirect_url' => $data['callbackUrl'] ?? config('app.frontend_url') . '/payment/callback',
                'payment_options' => 'card, banktransfer, ussd',
                'customer' => [
                    'email' => $data['email'],
                ],
                'customizations' => [
                    'title' => 'Passpro Ticket Purchase',
                    'description' => 'Event ticket payment',
                ],
                'meta' => $data['metadata'] ?? [],
            ]);

            $responseData = $response->json();

            if ($response->successful() && isset($responseData['status']) && $responseData['status'] === 'success') {
                return [
                    'success' => true,
                    'provider' => 'flutterwave',
                    'authorizationUrl' => $responseData['data']['link'] ?? null,
                    'reference' => $reference,
                ];
            }

            return [
                'success' => false,
                'provider' => 'flutterwave',
                'reference' => $reference,
                'message' => $responseData['message'] ?? 'Payment initialization failed',
            ];
        } catch (\Exception $e) {
            Log::error('Flutterwave initialization error: ' . $e->getMessage());
            return [
                'success' => false,
                'provider' => 'flutterwave',
                'reference' => $reference,
                'message' => $e->getMessage(),
            ];
        }
    }

    /**
     * Verify payment transaction
     * 
     * @param string $provider 'paystack' or 'flutterwave'
     * @param string $transactionReference Transaction reference or ID
     * @return array {
     *   @var bool $success
     *   @var string $provider
     *   @var string $status 'success'|'failed'|'pending'
     *   @var float $amount
     *   @var string $currency
     *   @var string $reference
     *   @var string|null $transactionId
     *   @var array|null $customer
     *   @var array|null $metadata
     *   @var string|null $message
     * }
     */
    public function verifyPayment(string $provider, string $transactionReference): array
    {
        try {
            switch (strtolower($provider)) {
                case 'paystack':
                    return $this->verifyPaystack($transactionReference);
                case 'flutterwave':
                    return $this->verifyFlutterwave($transactionReference);
                default:
                    return [
                        'success' => false,
                        'provider' => $provider,
                        'status' => 'failed',
                        'amount' => 0,
                        'currency' => 'NGN',
                        'reference' => $transactionReference,
                        'message' => 'Invalid payment provider',
                    ];
            }
        } catch (\Exception $e) {
            Log::error('Payment verification error: ' . $e->getMessage());
            return [
                'success' => false,
                'provider' => $provider,
                'status' => 'failed',
                'amount' => 0,
                'currency' => 'NGN',
                'reference' => $transactionReference,
                'message' => 'Payment verification failed: ' . $e->getMessage(),
            ];
        }
    }

    /**
     * Verify Paystack payment
     */
    private function verifyPaystack(string $reference): array
    {
        $secretKey = config('services.paystack.secret_key');
        if (!$secretKey) {
            return [
                'success' => false,
                'provider' => 'paystack',
                'status' => 'failed',
                'amount' => 0,
                'currency' => 'NGN',
                'reference' => $reference,
                'message' => 'Paystack not configured',
            ];
        }

        try {
            $response = Http::withHeaders([
                'Authorization' => 'Bearer ' . $secretKey,
            ])->get(self::PAYSTACK_BASE_URL . '/transaction/verify/' . $reference);

            $responseData = $response->json();

            if ($response->successful() && isset($responseData['status']) && $responseData['status']) {
                $transaction = $responseData['data'];
                return [
                    'success' => true,
                    'provider' => 'paystack',
                    'status' => $transaction['status'] === 'success' ? 'success' : 'failed',
                    'amount' => $transaction['amount'] / 100, // Convert from kobo
                    'currency' => $transaction['currency'] ?? 'NGN',
                    'reference' => $transaction['reference'],
                    'transactionId' => (string) $transaction['id'],
                    'customer' => [
                        'email' => $transaction['customer']['email'] ?? null,
                        'name' => trim(($transaction['customer']['first_name'] ?? '') . ' ' . ($transaction['customer']['last_name'] ?? '')),
                    ],
                    'metadata' => $transaction['metadata'] ?? [],
                ];
            }

            return [
                'success' => false,
                'provider' => 'paystack',
                'status' => 'failed',
                'amount' => 0,
                'currency' => 'NGN',
                'reference' => $reference,
                'message' => $responseData['message'] ?? 'Payment verification failed',
            ];
        } catch (\Exception $e) {
            Log::error('Paystack verification error: ' . $e->getMessage());
            return [
                'success' => false,
                'provider' => 'paystack',
                'status' => 'failed',
                'amount' => 0,
                'currency' => 'NGN',
                'reference' => $reference,
                'message' => $e->getMessage(),
            ];
        }
    }

    /**
     * Verify Flutterwave payment
     */
    private function verifyFlutterwave(string $transactionId): array
    {
        $secretKey = config('services.flutterwave.secret_key');
        if (!$secretKey) {
            return [
                'success' => false,
                'provider' => 'flutterwave',
                'status' => 'failed',
                'amount' => 0,
                'currency' => 'NGN',
                'reference' => $transactionId,
                'message' => 'Flutterwave not configured',
            ];
        }

        try {
            $response = Http::withHeaders([
                'Authorization' => 'Bearer ' . $secretKey,
            ])->get(self::FLUTTERWAVE_BASE_URL . '/transactions/' . $transactionId . '/verify');

            $responseData = $response->json();

            if ($response->successful() && isset($responseData['status']) && $responseData['status'] === 'success') {
                $transaction = $responseData['data'];
                return [
                    'success' => true,
                    'provider' => 'flutterwave',
                    'status' => $transaction['status'] === 'successful' ? 'success' : 'failed',
                    'amount' => (float) $transaction['amount'],
                    'currency' => $transaction['currency'] ?? 'NGN',
                    'reference' => $transaction['tx_ref'],
                    'transactionId' => (string) $transaction['id'],
                    'customer' => [
                        'email' => $transaction['customer']['email'] ?? null,
                        'name' => $transaction['customer']['name'] ?? null,
                    ],
                    'metadata' => $transaction['meta'] ?? [],
                ];
            }

            return [
                'success' => false,
                'provider' => 'flutterwave',
                'status' => 'failed',
                'amount' => 0,
                'currency' => 'NGN',
                'reference' => $transactionId,
                'message' => $responseData['message'] ?? 'Payment verification failed',
            ];
        } catch (\Exception $e) {
            Log::error('Flutterwave verification error: ' . $e->getMessage());
            return [
                'success' => false,
                'provider' => 'flutterwave',
                'status' => 'failed',
                'amount' => 0,
                'currency' => 'NGN',
                'reference' => $transactionId,
                'message' => $e->getMessage(),
            ];
        }
    }

    /**
     * Handle payment webhook
     * 
     * @param string $provider 'paystack' or 'flutterwave'
     * @param array $webhookData Webhook payload
     * @return bool
     */
    public function handleWebhook(string $provider, array $webhookData): bool
    {
        try {
            // Verify webhook signature
            if (!$this->verifyWebhookSignature($provider, $webhookData)) {
                Log::warning('Invalid webhook signature for provider: ' . $provider);
                return false;
            }

            // Process webhook based on provider
            switch (strtolower($provider)) {
                case 'paystack':
                    return $this->handlePaystackWebhook($webhookData);
                case 'flutterwave':
                    return $this->handleFlutterwaveWebhook($webhookData);
                default:
                    Log::warning('Unknown payment provider for webhook: ' . $provider);
                    return false;
            }
        } catch (\Exception $e) {
            Log::error('Webhook handling error: ' . $e->getMessage());
            return false;
        }
    }

    /**
     * Verify webhook signature
     */
    private function verifyWebhookSignature(string $provider, array $webhookData): bool
    {
        // TODO: Implement signature verification for security
        // For Paystack: verify X-Paystack-Signature header
        // For Flutterwave: verify SECRET_HASH
        return true; // Placeholder - implement proper verification
    }

    /**
     * Handle Paystack webhook
     */
    private function handlePaystackWebhook(array $data): bool
    {
        // Process Paystack webhook
        // This should update transaction status in database
        return true;
    }

    /**
     * Handle Flutterwave webhook
     */
    private function handleFlutterwaveWebhook(array $data): bool
    {
        // Process Flutterwave webhook
        // This should update transaction status in database
        return true;
    }
}
