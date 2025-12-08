import nodemailer from 'nodemailer';
import { config } from '../config';

// Create reusable transporter
const transporter = nodemailer.createTransport({
  host: config.email.host,
  port: config.email.port,
  secure: config.email.secure,
  auth: {
    user: config.email.auth.user,
    pass: config.email.auth.pass,
  },
});

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  attachments?: Array<{
    filename: string;
    content: Buffer;
    contentType: string;
  }>;
}

/**
 * Send email
 */
export const sendEmail = async (options: SendEmailOptions): Promise<{ success: boolean; error?: string }> => {
  try {
    if (!config.email.auth.user || !config.email.auth.pass) {
      console.error('Email configuration missing');
      return { success: false, error: 'Email service not configured' };
    }

    const mailOptions = {
      from: `"${config.email.fromName}" <${config.email.fromEmail}>`,
      to: options.to,
      subject: options.subject,
      html: options.html,
      attachments: options.attachments || [],
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent:', info.messageId);
    return { success: true };
  } catch (error: any) {
    console.error('Error sending email:', error);
    return { success: false, error: error.message || 'Failed to send email' };
  }
};

/**
 * Send ticket PDF via email
 */
export const sendTicketPDF = async (
  recipientEmail: string,
  recipientName: string,
  eventTitle: string,
  pdfBuffer: Buffer
): Promise<{ success: boolean; error?: string }> => {
  const html = `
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
          <p>Hi ${recipientName},</p>
          <p>You've been sent a ticket for <strong>${eventTitle}</strong>!</p>
          <p>Please find your ticket PDF attached to this email.</p>
          <p>Make sure to bring this ticket (or show it on your phone) when you attend the event.</p>
          <p>We look forward to seeing you there!</p>
          <p>Best regards,<br>The PassPro Team</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to: recipientEmail,
    subject: `Your Ticket for ${eventTitle}`,
    html,
    attachments: [
      {
        filename: `ticket_${eventTitle.replace(/[^a-z0-9]/gi, '_')}.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf',
      },
    ],
  });
};

