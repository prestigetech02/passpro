<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Ticket - {{ htmlspecialchars($event->title) }}</title>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Raleway:wght@400;600;700&display=swap');
        
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Raleway', sans-serif;
            background: #FFFFFF;
            color: #212121;
            padding: 40px;
            line-height: 1.6;
        }
        
        .ticket-container {
            max-width: 800px;
            margin: 0 auto;
            background: #FFFFFF;
            border: 2px solid #E0E0E0;
            border-radius: 16px;
            overflow: hidden;
        }
        
        .ticket-header {
            background: linear-gradient(135deg, #FF8200 0%, #FF8200 100%);
            color: #FFFFFF;
            padding: 40px;
            text-align: center;
        }
        
        .logo-container {
            margin-bottom: 20px;
        }
        
        .logo-container img {
            max-width: 120px;
            max-height: 60px;
            object-fit: contain;
        }
        
        .ticket-header h1 {
            font-size: 32px;
            font-weight: 700;
            margin-bottom: 8px;
        }
        
        .ticket-header .ticket-type {
            font-size: 18px;
            font-weight: 700;
            margin-bottom: 10px;
            opacity: 0.95;
        }
        
        .ticket-body {
            padding: 40px;
        }
        
        .event-section {
            margin-bottom: 30px;
        }
        
        .event-title {
            font-size: 28px;
            font-weight: 700;
            color: #212121;
            margin-bottom: 20px;
            border-bottom: 2px solid #FF8200;
            padding-bottom: 15px;
        }
        
        .info-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            margin-bottom: 30px;
        }
        
        .info-item {
            background: #F5F5F5;
            padding: 15px;
            border-radius: 8px;
        }
        
        .info-label {
            font-size: 12px;
            color: #757575;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 5px;
        }
        
        .info-value {
            font-size: 16px;
            font-weight: 600;
            color: #212121;
        }
        
        .combined-section {
            background: #164473;
            color: #FFFFFF;
            padding: 25px;
            border-radius: 12px;
            margin-bottom: 30px;
        }
        
        .combined-section-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
        }
        
        .combined-section h3 {
            font-size: 18px;
            font-weight: 600;
            margin-bottom: 15px;
            grid-column: 1 / -1;
        }
        
        .combined-details {
            font-size: 14px;
            line-height: 1.8;
        }
        
        .combined-amount {
            text-align: center;
            display: flex;
            flex-direction: column;
            justify-content: center;
        }
        
        .combined-amount-label {
            font-size: 12px;
            color: rgba(255, 255, 255, 0.8);
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 8px;
        }
        
        .combined-amount-value {
            font-size: 28px;
            font-weight: 700;
            color: #FF8200;
        }
        
        .qr-section {
            text-align: center;
            margin: 40px 0;
            padding: 30px;
            background: #F5F5F5;
            border-radius: 12px;
        }
        
        .qr-code {
            display: inline-block;
            padding: 20px;
            background: #FFFFFF;
            border-radius: 8px;
            margin-bottom: 15px;
        }
        
        .qr-code img {
            width: 200px;
            height: 200px;
        }
        
        .ticket-number {
            font-size: 14px;
            color: #757575;
            font-family: monospace;
            margin-top: 10px;
        }
        
        .footer {
            text-align: center;
            padding: 20px;
            border-top: 1px solid #E0E0E0;
            color: #757575;
            font-size: 12px;
        }
        
        .ticket-id {
            font-family: monospace;
            font-size: 12px;
            color: #757575;
            margin-top: 10px;
        }
    </style>
</head>
<body>
    <div class="ticket-container">
        <div class="ticket-header">
            @if($logoUrl ?? null)
            <div class="logo-container">
                <img src="{{ $logoUrl }}" alt="PassPro Logo" />
            </div>
            @endif
            <h1>PassPro</h1>
            <div class="ticket-type">{{ htmlspecialchars($ticket->type_name) }} Ticket</div>
        </div>
        
        <div class="ticket-body">
            <div class="event-section">
                <h2 class="event-title">{{ htmlspecialchars($event->title) }}</h2>
                
                <div class="info-grid">
                    <div class="info-item">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                            <div>
                                <div class="info-label">Event Date</div>
                                <div class="info-value">{{ $event->start_date->format('F j, Y') }}</div>
                            </div>
                            <div style="text-align: right;">
                                <div class="info-label">Time</div>
                                <div class="info-value">{{ $event->start_date->format('g:i A') }}</div>
                            </div>
                        </div>
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <div>
                                <div class="info-label">Purchase Date</div>
                                <div class="info-value">{{ $purchase->created_at->format('F j, Y') }}</div>
                            </div>
                            <div style="text-align: right;">
                                <div class="info-label">Time</div>
                                <div class="info-value">{{ $purchase->created_at->format('g:i A') }}</div>
                            </div>
                        </div>
                    </div>
                    <div class="info-item">
                        <div style="margin-bottom: 12px;">
                            <div class="info-label">Venue</div>
                            <div class="info-value">{{ htmlspecialchars($event->venue ?? 'TBA') }}</div>
                        </div>
                        <div>
                            <div class="info-label">Location</div>
                            <div class="info-value">
                                @if($event->location_city)
                                    {{ htmlspecialchars($event->location_city) }}, {{ htmlspecialchars($event->location_country ?? '') }}
                                @else
                                    TBA
                                @endif
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="combined-section">
                <h3>Ticket Holder & Amount</h3>
                <div class="combined-section-grid">
                    <div class="combined-details">
                        <div><strong>Name:</strong> {{ htmlspecialchars($ticketHolderName) }}</div>
                        <div><strong>Email:</strong> {{ htmlspecialchars($ticketHolderEmail) }}</div>
                        <div><strong>Ticket ID:</strong> <span style="font-family: monospace;">{{ $ticketNumber }}</span></div>
                    </div>
                    <div class="combined-amount">
                        <div class="combined-amount-label">Total Amount</div>
                        <div class="combined-amount-value">₦{{ number_format($purchase->total_amount, 2) }}</div>
                    </div>
                </div>
            </div>
            
            <div class="qr-section">
                <div class="qr-code">
                    <img src="{{ $qrCodeDataUrl }}" alt="QR Code" />
                </div>
                <div class="ticket-number">Ticket Number: {{ $ticketNumber }}</div>
            </div>
        </div>
        
        <div class="footer">
            <p>This is your official event ticket. Please present this ticket at the venue.</p>
            <div class="ticket-id">Booking ID: {{ $purchase->id }} • Ticket: {{ $ticketNumber }}</div>
        </div>
    </div>
</body>
</html>
