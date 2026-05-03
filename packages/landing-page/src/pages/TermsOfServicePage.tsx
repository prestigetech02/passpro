import { Link } from 'react-router-dom'

function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-4xl font-bold text-text-primary mb-4">Terms of Service</h1>
            <p className="text-text-secondary">
              Last updated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
            <p className="text-text-secondary mt-2">
              These Terms of Service apply to users in Nigeria, Ghana, Kenya, and South Africa.
            </p>
          </div>

          {/* Content */}
          <div className="prose prose-lg max-w-none space-y-6 text-text-primary">
            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">1. Acceptance of Terms</h2>
              <p className="text-text-secondary leading-relaxed">
                By accessing and using Passpro ("the Platform", "we", "us", or "our"), you accept and agree to be bound by these Terms of Service ("Terms"). If you do not agree to these Terms, please do not use our services. These Terms apply to all users, including event organizers, attendees, and visitors to our platform.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">2. Description of Service</h2>
              <p className="text-text-secondary leading-relaxed mb-4">
                Passpro is an event management platform that enables:
              </p>
              <ul className="list-disc pl-6 space-y-2 text-text-secondary">
                <li>Event organizers to create, manage, and promote events</li>
                <li>Users to discover, purchase tickets for, and attend events</li>
                <li>Secure payment processing for ticket purchases</li>
                <li>Event promotion and marketing services</li>
                <li>Community features and event communication</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">3. User Accounts and Registration</h2>
              <p className="text-text-secondary leading-relaxed mb-4">
                To use certain features of the Platform, you must register for an account. You agree to:
              </p>
              <ul className="list-disc pl-6 space-y-2 text-text-secondary">
                <li>Provide accurate, current, and complete information during registration</li>
                <li>Maintain and promptly update your account information</li>
                <li>Maintain the security of your password and account</li>
                <li>Accept responsibility for all activities under your account</li>
                <li>Notify us immediately of any unauthorized use of your account</li>
                <li>Be at least 18 years old or have parental consent if under 18</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">4. Event Organizer Responsibilities</h2>
              <p className="text-text-secondary leading-relaxed mb-4">
                If you create events on the Platform, you agree to:
              </p>
              <ul className="list-disc pl-6 space-y-2 text-text-secondary">
                <li>Provide accurate and truthful information about your events</li>
                <li>Comply with all applicable laws and regulations in your jurisdiction (Nigeria, Ghana, Kenya, or South Africa)</li>
                <li>Honor all ticket sales and provide the services described in your event listing</li>
                <li>Process refunds in accordance with our refund policy and applicable laws</li>
                <li>Obtain necessary permits, licenses, and insurance for your events</li>
                <li>Respect attendee privacy and data protection requirements</li>
                <li>Pay all applicable fees and commissions as agreed</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">5. Ticket Purchases and Payments</h2>
              <p className="text-text-secondary leading-relaxed mb-4">
                When purchasing tickets through the Platform:
              </p>
              <ul className="list-disc pl-6 space-y-2 text-text-secondary">
                <li>All ticket prices are displayed in the local currency (NGN, GHS, KES, or ZAR) based on your selected country</li>
                <li>Payments are processed through secure third-party payment processors (Paystack, Flutterwave)</li>
                <li>You authorize us to charge your payment method for the total amount, including applicable fees</li>
                <li>All sales are final unless otherwise stated or required by law</li>
                <li>Refunds are subject to the event organizer's refund policy and applicable consumer protection laws</li>
                <li>We reserve the right to cancel or refuse any transaction</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">6. Fees and Commissions</h2>
              <p className="text-text-secondary leading-relaxed mb-4">
                The Platform charges fees for various services:
              </p>
              <ul className="list-disc pl-6 space-y-2 text-text-secondary">
                <li><strong>Transaction Fees:</strong> A percentage-based fee applies to ticket sales (varies by country: Nigeria - 6% + ₦4, Ghana - 6% + ₵4, Kenya - 5% + KSh 5, South Africa - 4.5% + R5)</li>
                <li><strong>Promotion Fees:</strong> Optional fees for event promotion services</li>
                <li><strong>Payment Processing:</strong> Additional fees may apply from payment processors</li>
                <li>All fees are clearly displayed before you complete a transaction</li>
                <li>Fees are non-refundable except as required by law</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">7. Prohibited Activities</h2>
              <p className="text-text-secondary leading-relaxed mb-4">
                You agree not to:
              </p>
              <ul className="list-disc pl-6 space-y-2 text-text-secondary">
                <li>Use the Platform for any illegal purpose or in violation of any laws</li>
                <li>Create fake or fraudulent events</li>
                <li>Resell tickets in violation of event organizer policies</li>
                <li>Interfere with or disrupt the Platform or servers</li>
                <li>Attempt to gain unauthorized access to any part of the Platform</li>
                <li>Use automated systems to access the Platform without permission</li>
                <li>Impersonate any person or entity</li>
                <li>Harass, abuse, or harm other users</li>
                <li>Upload malicious code, viruses, or harmful content</li>
                <li>Violate intellectual property rights of others</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">8. Intellectual Property</h2>
              <p className="text-text-secondary leading-relaxed mb-4">
                All content on the Platform, including but not limited to:
              </p>
              <ul className="list-disc pl-6 space-y-2 text-text-secondary">
                <li>Text, graphics, logos, icons, images, and software</li>
                <li>The Platform's design and layout</li>
                <li>Trademarks, service marks, and trade names</li>
              </ul>
              <p className="text-text-secondary leading-relaxed mt-4">
                Are the property of Passpro or its licensors and are protected by copyright, trademark, and other intellectual property laws. You may not reproduce, distribute, or create derivative works without our written permission.
              </p>
              <p className="text-text-secondary leading-relaxed mt-4">
                You retain ownership of content you upload (event descriptions, images, etc.) but grant us a license to use, display, and distribute such content on the Platform.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">9. Refund and Cancellation Policy</h2>
              <p className="text-text-secondary leading-relaxed mb-4">
                Refund policies vary by event and are set by event organizers. However:
              </p>
              <ul className="list-disc pl-6 space-y-2 text-text-secondary">
                <li>If an event is cancelled by the organizer, you are entitled to a full refund</li>
                <li>If an event is postponed, tickets remain valid for the rescheduled date</li>
                <li>Refund requests must be made in accordance with the organizer's policy</li>
                <li>Processing fees may not be refundable</li>
                <li>We comply with consumer protection laws in Nigeria, Ghana, Kenya, and South Africa</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">10. Limitation of Liability</h2>
              <p className="text-text-secondary leading-relaxed mb-4">
                To the maximum extent permitted by law:
              </p>
              <ul className="list-disc pl-6 space-y-2 text-text-secondary">
                <li>Passpro acts as a platform connecting event organizers and attendees</li>
                <li>We are not responsible for the quality, safety, or legality of events listed on the Platform</li>
                <li>We are not liable for any loss or damage arising from your use of the Platform</li>
                <li>Our total liability shall not exceed the amount you paid us in the 12 months preceding the claim</li>
                <li>We are not responsible for disputes between event organizers and attendees</li>
              </ul>
              <p className="text-text-secondary leading-relaxed mt-4">
                This limitation does not apply to death or personal injury caused by our negligence, fraud, or any other liability that cannot be excluded by law.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">11. Indemnification</h2>
              <p className="text-text-secondary leading-relaxed">
                You agree to indemnify, defend, and hold harmless Passpro, its affiliates, officers, directors, employees, and agents from any claims, damages, losses, liabilities, and expenses (including legal fees) arising from your use of the Platform, violation of these Terms, or infringement of any rights of another party.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">12. Dispute Resolution</h2>
              <p className="text-text-secondary leading-relaxed mb-4">
                For users in Nigeria, Ghana, Kenya, and South Africa:
              </p>
              <ul className="list-disc pl-6 space-y-2 text-text-secondary">
                <li><strong>Nigeria:</strong> Disputes shall be resolved through arbitration in accordance with the Arbitration and Conciliation Act of Nigeria, or through the courts of Nigeria</li>
                <li><strong>Ghana:</strong> Disputes shall be resolved in accordance with Ghanaian law, through the courts of Ghana or alternative dispute resolution mechanisms</li>
                <li><strong>Kenya:</strong> Disputes shall be resolved in accordance with Kenyan law, through the courts of Kenya or alternative dispute resolution as provided by Kenyan law</li>
                <li><strong>South Africa:</strong> Disputes shall be resolved in accordance with South African law, through the courts of South Africa or alternative dispute resolution mechanisms</li>
              </ul>
              <p className="text-text-secondary leading-relaxed mt-4">
                We encourage users to first contact us to resolve any disputes amicably before pursuing legal action.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">13. Privacy and Data Protection</h2>
              <p className="text-text-secondary leading-relaxed">
                Your use of the Platform is also governed by our Privacy Policy. We comply with applicable data protection laws, including:
              </p>
              <ul className="list-disc pl-6 space-y-2 text-text-secondary mt-4">
                <li>Nigeria: Nigeria Data Protection Regulation (NDPR)</li>
                <li>Ghana: Data Protection Act, 2012 (Act 843)</li>
                <li>Kenya: Data Protection Act, 2019</li>
                <li>South Africa: Protection of Personal Information Act (POPIA)</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">14. Modifications to Terms</h2>
              <p className="text-text-secondary leading-relaxed">
                We reserve the right to modify these Terms at any time. We will notify users of material changes by posting the updated Terms on the Platform and updating the "Last updated" date. Your continued use of the Platform after such modifications constitutes acceptance of the updated Terms.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">15. Termination</h2>
              <p className="text-text-secondary leading-relaxed mb-4">
                We may terminate or suspend your account and access to the Platform immediately, without prior notice, for:
              </p>
              <ul className="list-disc pl-6 space-y-2 text-text-secondary">
                <li>Violation of these Terms</li>
                <li>Fraudulent or illegal activity</li>
                <li>Non-payment of fees</li>
                <li>Any other reason we deem necessary to protect the Platform and its users</li>
              </ul>
              <p className="text-text-secondary leading-relaxed mt-4">
                You may terminate your account at any time by contacting us or using account deletion features in your settings.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">16. Governing Law</h2>
              <p className="text-text-secondary leading-relaxed">
                These Terms are governed by the laws of the country from which you access the Platform:
              </p>
              <ul className="list-disc pl-6 space-y-2 text-text-secondary mt-4">
                <li>Nigeria: Laws of the Federal Republic of Nigeria</li>
                <li>Ghana: Laws of the Republic of Ghana</li>
                <li>Kenya: Laws of the Republic of Kenya</li>
                <li>South Africa: Laws of the Republic of South Africa</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">17. Contact Information</h2>
              <p className="text-text-secondary leading-relaxed">
                If you have any questions about these Terms of Service, please contact us at:
              </p>
              <div className="mt-4 p-4 bg-surface border border-border rounded-button">
                <p className="text-text-primary font-medium mb-2">Passpro Support</p>
                <p className="text-text-secondary">Email: legal@passpro.com</p>
                <p className="text-text-secondary">Phone: +234 (0) 800 000 0000</p>
                <p className="text-text-secondary mt-2">Support Hours: Monday - Friday, 9:00 AM - 5:00 PM (WAT/GMT)</p>
              </div>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">18. Severability</h2>
              <p className="text-text-secondary leading-relaxed">
                If any provision of these Terms is found to be unenforceable or invalid, that provision shall be limited or eliminated to the minimum extent necessary, and the remaining provisions shall remain in full force and effect.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-text-primary mb-4">19. Entire Agreement</h2>
              <p className="text-text-secondary leading-relaxed">
                These Terms, together with our Privacy Policy and any other legal notices published on the Platform, constitute the entire agreement between you and Passpro regarding your use of the Platform.
              </p>
            </section>
          </div>

          {/* Back to Home */}
          <div className="mt-12 pt-8 border-t border-border">
            <Link
              to="/"
              className="inline-flex items-center text-primary hover:text-primary/80 transition-colors"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

export default TermsOfServicePage


