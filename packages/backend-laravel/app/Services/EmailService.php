<?php

namespace App\Services;

use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Log;

/**
 * Email Service
 * 
 * Email sending via SMTP
 * 
 * @package App\Services
 */
class EmailService
{
    /**
     * Send email
     * 
     * @param string $to
     * @param string $subject
     * @param string $html
     * @param array $options ['attachments' => array]
     * @return array ['success' => bool, 'error' => string|null]
     */
    public function sendEmail(string $to, string $subject, string $html, array $options = []): array
    {
        try {
            if (!config('mail.mailers.smtp.username') || !config('mail.mailers.smtp.password')) {
                Log::error('Email configuration missing');
                return ['success' => false, 'error' => 'Email service not configured'];
            }

            Mail::send([], [], function ($message) use ($to, $subject, $html, $options) {
                $message->to($to)
                    ->subject($subject)
                    ->html($html);

                // Add attachments if provided
                if (isset($options['attachments']) && is_array($options['attachments'])) {
                    foreach ($options['attachments'] as $attachment) {
                        if (isset($attachment['content']) && isset($attachment['filename'])) {
                            $message->attachData(
                                $attachment['content'],
                                $attachment['filename'],
                                ['mime' => $attachment['contentType'] ?? 'application/pdf']
                            );
                        }
                    }
                }
            });

            return ['success' => true];
        } catch (\Exception $e) {
            Log::error('Error sending email: ' . $e->getMessage());
            return ['success' => false, 'error' => $e->getMessage()];
        }
    }

    /**
     * Send ticket PDF via email
     * 
     * @param string $recipientEmail
     * @param string $recipientName
     * @param string $eventTitle
     * @param string $pdfBuffer (base64 encoded or binary)
     * @return array ['success' => bool, 'error' => string|null]
     */
    public function sendTicketPDF(string $recipientEmail, string $recipientName, string $eventTitle, $pdfBuffer): array
    {
        $html = view('emails.ticket', [
            'recipientName' => $recipientName,
            'eventTitle' => $eventTitle,
        ])->render();

        // Ensure PDF buffer is binary
        if (is_string($pdfBuffer) && base64_decode($pdfBuffer, true) !== false) {
            $pdfBuffer = base64_decode($pdfBuffer);
        }

        $filename = 'ticket_' . preg_replace('/[^a-z0-9]/i', '_', $eventTitle) . '.pdf';

        return $this->sendEmail($recipientEmail, "Your Ticket for {$eventTitle}", $html, [
            'attachments' => [
                [
                    'filename' => $filename,
                    'content' => $pdfBuffer,
                    'contentType' => 'application/pdf',
                ],
            ],
        ]);
    }
}
