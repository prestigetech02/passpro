<?php

namespace App\Services;

use Dompdf\Dompdf;
use Dompdf\Options;
use Illuminate\Support\Facades\Log;

/**
 * PDF Service
 * 
 * PDF generation for tickets
 * 
 * @package App\Services
 */
class PDFService
{
    /**
     * Generate PDF from HTML
     * 
     * @param string $html
     * @param array $options ['format' => 'A4', 'margin' => array]
     * @return string PDF binary data
     */
    public function generatePDF(string $html, array $options = []): string
    {
        try {
            $pdfOptions = new Options();
            $pdfOptions->set('isHtml5ParserEnabled', true);
            $pdfOptions->set('isRemoteEnabled', true);
            $pdfOptions->set('isPhpEnabled', true);
            $pdfOptions->set('defaultFont', 'DejaVu Sans');

            $dompdf = new Dompdf($pdfOptions);
            $dompdf->loadHtml($html);
            
            $format = $options['format'] ?? 'A4';
            $dompdf->setPaper($format, 'portrait');
            
            $dompdf->render();
            
            return $dompdf->output();
        } catch (\Exception $e) {
            Log::error('Error generating PDF: ' . $e->getMessage());
            throw $e;
        }
    }

    /**
     * Generate ticket PDF
     * 
     * @param array $data Ticket data
     * @return string PDF binary data
     */
    public function generateTicketPDF(array $data): string
    {
        $html = view('tickets.ticket', $data)->render();
        return $this->generatePDF($html, ['format' => 'A4']);
    }
}
