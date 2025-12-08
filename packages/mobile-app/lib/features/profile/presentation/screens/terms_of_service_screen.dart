import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';

class TermsOfServiceScreen extends StatelessWidget {
  const TermsOfServiceScreen({super.key});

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
                  'Terms of Service',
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
                    title: '1. Acceptance of Terms',
                    content:
                        'By accessing and using PassPro, you accept and agree to be bound by the terms and provision of this agreement. If you do not agree to abide by the above, please do not use this service.',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '2. Use License',
                    content:
                        'Permission is granted to temporarily download one copy of PassPro for personal, non-commercial transitory viewing only. This is the grant of a license, not a transfer of title, and under this license you may not:\n\n• Modify or copy the materials\n• Use the materials for any commercial purpose or for any public display\n• Attempt to reverse engineer any software contained in PassPro\n• Remove any copyright or other proprietary notations from the materials',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '3. User Accounts',
                    content:
                        'To access certain features of PassPro, you must register for an account. You agree to:\n\n• Provide accurate, current, and complete information during registration\n• Maintain and promptly update your account information\n• Maintain the security of your password and identification\n• Accept responsibility for all activities that occur under your account\n• Notify us immediately of any unauthorized use of your account',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '4. Ticket Purchases',
                    content:
                        'When purchasing tickets through PassPro:\n\n• All ticket sales are final unless otherwise stated\n• Prices are subject to change without notice\n• We reserve the right to refuse or cancel any order\n• Event organizers are responsible for event execution and any cancellations\n• Refunds are subject to the event organizer\'s refund policy',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '5. Prohibited Uses',
                    content:
                        'You may not use PassPro:\n\n• In any way that violates any applicable law or regulation\n• To transmit any malicious code or viruses\n• To impersonate or attempt to impersonate another user or entity\n• To engage in any automated use of the system\n• To interfere with or disrupt the service or servers',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '6. Intellectual Property',
                    content:
                        'The service and its original content, features, and functionality are and will remain the exclusive property of PassPro and its licensors. The service is protected by copyright, trademark, and other laws.',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '7. Disclaimer',
                    content:
                        'The materials on PassPro are provided on an \'as is\' basis. PassPro makes no warranties, expressed or implied, and hereby disclaims and negates all other warranties including, without limitation, implied warranties or conditions of merchantability, fitness for a particular purpose, or non-infringement of intellectual property or other violation of rights.',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '8. Limitations',
                    content:
                        'In no event shall PassPro or its suppliers be liable for any damages (including, without limitation, damages for loss of data or profit, or due to business interruption) arising out of the use or inability to use PassPro, even if PassPro or a PassPro authorized representative has been notified orally or in writing of the possibility of such damage.',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '9. Modifications',
                    content:
                        'PassPro may revise these terms of service at any time without notice. By using this service, you are agreeing to be bound by the then current version of these terms of service.',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '10. Governing Law',
                    content:
                        'These terms and conditions are governed by and construed in accordance with the laws and you irrevocably submit to the exclusive jurisdiction of the courts in that location.',
                  ),
                  const SizedBox(height: 24),
                  _buildSection(
                    title: '11. Contact Information',
                    content:
                        'If you have any questions about these Terms of Service, please contact us at:\n\nEmail: legal@passpro.africa\nPhone: +234 (912) 886-8892\nWebsite: www.passpro.africa',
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

