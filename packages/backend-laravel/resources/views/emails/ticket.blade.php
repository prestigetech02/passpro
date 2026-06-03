<!DOCTYPE html>
<html>
<head>
    <style>
        body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
        }
        .container {
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
        }
        .header {
            background: linear-gradient(135deg, #FF8200 0%, #FF8200 100%);
            color: white;
            padding: 30px;
            text-align: center;
            border-radius: 8px 8px 0 0;
        }
        .content {
            background: #f9f9f9;
            padding: 30px;
            border-radius: 0 0 8px 8px;
        }
        .button {
            display: inline-block;
            padding: 12px 30px;
            background: #164473;
            color: white;
            text-decoration: none;
            border-radius: 5px;
            margin-top: 20px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>PassPro</h1>
        </div>
        <div class="content">
            <h2>Your Event Ticket</h2>
            <p>Hi {{ $recipientName }},</p>
            <p>You've been sent a ticket for <strong>{{ $eventTitle }}</strong>!</p>
            <p>Please find your ticket PDF attached to this email.</p>
            <p>Make sure to bring this ticket (or show it on your phone) when you attend the event.</p>
            <p>We look forward to seeing you there!</p>
            <p>Best regards,<br>The PassPro Team</p>
        </div>
    </div>
</body>
</html>
