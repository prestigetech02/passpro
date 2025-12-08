import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';

class PrivacyPolicyScreen extends StatelessWidget {
  const PrivacyPolicyScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFFDFDFE),
      body: Column(
        children: [
          // Header
          Container(
            padding: EdgeInsets.only(
              top: MediaQuery.of(context).padding.top + 16,
              left: 24,
              right: 24,
              bottom: 20,
            ),
            decoration: const BoxDecoration(
              color: Color(0xFFFFE5D9), // Light peach/orange background
              borderRadius: BorderRadius.only(
                bottomLeft: Radius.circular(24),
                bottomRight: Radius.circular(24),
              ),
            ),
            child: Row(
              children: [
                IconButton(
                  icon: const Icon(Icons.arrow_back),
                  color: AppTheme.textPrimary,
                  onPressed: () => Navigator.of(context).pop(),
                ),
                Text(
                  'Privacy Policy',
                  style: AppTheme.heading3.copyWith(
                    color: AppTheme.textPrimary,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
          ),
          // Content
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Last Updated: January 2025',
                    style: AppTheme.bodySmall.copyWith(
                      color: AppTheme.textSecondary,
                    ),
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '1. Introduction',
                    content:
                        'Welcome to PassPro. We are committed to protecting your privacy and ensuring the security of your personal information. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our mobile application and services.',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '2. Information We Collect',
                    content:
                        'We collect information that you provide directly to us, including:\n\n• Personal Information: Name, email address, phone number, and payment information\n• Account Information: Username, password, and profile preferences\n• Event Information: Tickets purchased, events attended, and event preferences\n• Location Data: When you enable location services, we may collect your location to show nearby events\n• Device Information: Device type, operating system, and unique device identifiers',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '3. How We Use Your Information',
                    content:
                        'We use the information we collect to:\n\n• Process and manage your ticket purchases\n• Provide, maintain, and improve our services\n• Send you event recommendations and updates\n• Communicate with you about your account and transactions\n• Detect and prevent fraud and abuse\n• Comply with legal obligations',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '4. Information Sharing',
                    content:
                        'We do not sell your personal information. We may share your information only in the following circumstances:\n\n• With event organizers to facilitate ticket delivery and event management\n• With service providers who assist us in operating our platform\n• When required by law or to protect our rights\n• In connection with a business transfer or merger',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '5. Data Security',
                    content:
                        'We implement appropriate technical and organizational measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction. However, no method of transmission over the internet or electronic storage is 100% secure.',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '6. Your Rights',
                    content:
                        'You have the right to:\n\n• Access and receive a copy of your personal data\n• Rectify inaccurate or incomplete data\n• Request deletion of your personal data\n• Object to processing of your personal data\n• Request restriction of processing\n• Data portability',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '7. Cookies and Tracking',
                    content:
                        'We use cookies and similar tracking technologies to track activity on our app and hold certain information. You can instruct your browser to refuse all cookies or to indicate when a cookie is being sent.',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '8. Children\'s Privacy',
                    content:
                        'Our services are not intended for children under the age of 13. We do not knowingly collect personal information from children under 13. If you are a parent or guardian and believe your child has provided us with personal information, please contact us.',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '9. Changes to This Policy',
                    content:
                        'We may update our Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the "Last Updated" date.',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '10. Contact Us',
                    content:
                        'If you have any questions about this Privacy Policy, please contact us at:\n\nEmail: privacy@passpro.africa\nPhone: +234 (912) 886-8892\nWebsite: www.passpro.africa',
                  ),
                  const SizedBox(height: 32),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSection({
    required String title,
    required String content,
  }) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: AppTheme.heading3.copyWith(
              color: AppTheme.textPrimary,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 12),
          Text(
            content,
            style: AppTheme.bodyMedium.copyWith(
              color: AppTheme.textSecondary,
              height: 1.6,
            ),
          ),
        ],
      ),
    );
  }
}

