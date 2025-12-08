import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/support_ticket_service.dart';
import 'package:mobile_app/core/services/socket_service.dart';
import 'package:mobile_app/core/providers/auth_provider.dart';
import 'package:mobile_app/shared/widgets/minimal_toast.dart';

class SupportTicketDetailsScreen extends ConsumerStatefulWidget {
  final String ticketId;

  const SupportTicketDetailsScreen({
    super.key,
    required this.ticketId,
  });

  @override
  ConsumerState<SupportTicketDetailsScreen> createState() => _SupportTicketDetailsScreenState();
}

class _SupportTicketDetailsScreenState extends ConsumerState<SupportTicketDetailsScreen> {
  final SupportTicketService _ticketService = SupportTicketService();
  final SocketService _socketService = SocketService();
  final TextEditingController _replyController = TextEditingController();
  
  Map<String, dynamic>? _ticket;
  bool _isLoading = true;
  bool _isSubmittingReply = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadTicket();
    _setupSocketListener();
  }

  void _setupSocketListener() {
    final authState = ref.read(authProvider);
    if (authState.isAuthenticated && authState.accessToken != null) {
      // Connect socket if not already connected
      if (!_socketService.isConnected) {
        _socketService.connect(authState.accessToken);
      }

      // Listen for support ticket reply notifications
      _socketService.subscribe('support_ticket:reply', (data) {
        if (mounted && data['ticketId'] == widget.ticketId) {
          // Reload ticket to get the new reply
          _loadTicket();
          
          // Show notification
          MinimalToast.showSuccess(
            context,
            message: 'New reply from admin!',
          );
        }
      });
    }
  }

  @override
  void dispose() {
    _socketService.unsubscribe('support_ticket:reply');
    _replyController.dispose();
    super.dispose();
  }

  Future<void> _loadTicket() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final ticket = await _ticketService.getTicketById(widget.ticketId);
      setState(() {
        _ticket = ticket;
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _error = e.toString();
        _isLoading = false;
      });
    }
  }

  Future<void> _submitReply() async {
    if (_replyController.text.trim().isEmpty) {
      MinimalToast.showError(
        context,
        message: 'Please enter a message',
      );
      return;
    }

    setState(() {
      _isSubmittingReply = true;
    });

    try {
      await _ticketService.addReply(
        ticketId: widget.ticketId,
        message: _replyController.text.trim(),
      );

      _replyController.clear();
      await _loadTicket();

      if (mounted) {
        MinimalToast.showSuccess(
          context,
          message: 'Reply sent successfully!',
        );
      }
    } catch (e) {
      if (mounted) {
        MinimalToast.showError(
          context,
          message: 'Failed to send reply. Please try again.',
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isSubmittingReply = false;
        });
      }
    }
  }

  Color _getStatusColor(String status) {
    switch (status) {
      case 'open':
        return Colors.orange;
      case 'in_progress':
        return Colors.blue;
      case 'resolved':
        return Colors.green;
      case 'closed':
        return Colors.grey;
      default:
        return Colors.grey;
    }
  }

  Color _getPriorityColor(String priority) {
    switch (priority) {
      case 'urgent':
        return Colors.red;
      case 'high':
        return Colors.orange;
      case 'medium':
        return Colors.blue;
      case 'low':
        return Colors.grey;
      default:
        return Colors.grey;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5F5F5),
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
                  onPressed: () => Navigator.of(context).pop(true),
                ),
                Text(
                  'Ticket Details',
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
            child: _isLoading
                ? const Center(child: CircularProgressIndicator())
                : _error != null
              ? Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        Icons.error_outline,
                        size: 64,
                        color: AppTheme.textSecondary,
                      ),
                      const SizedBox(height: 16),
                      Text(
                        'Failed to load ticket',
                        style: AppTheme.bodyMedium.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 8),
                      TextButton(
                        onPressed: _loadTicket,
                        child: const Text('Retry'),
                      ),
                    ],
                  ),
                )
              : _ticket == null
                  ? const Center(child: Text('Ticket not found'))
                  : Column(
                      children: [
                        Expanded(
                          child: SingleChildScrollView(
                            padding: const EdgeInsets.all(24),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                // Ticket Header
                                Card(
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Padding(
                                    padding: const EdgeInsets.all(16),
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Row(
                                          children: [
                                            Expanded(
                                              child: Text(
                                                _ticket!['subject'] as String,
                                                style: AppTheme.heading3.copyWith(
                                                  fontWeight: FontWeight.bold,
                                                ),
                                              ),
                                            ),
                                            Container(
                                              padding: const EdgeInsets.symmetric(
                                                horizontal: 8,
                                                vertical: 4,
                                              ),
                                              decoration: BoxDecoration(
                                                color: _getStatusColor(
                                                  _ticket!['status'] as String,
                                                ).withOpacity(0.1),
                                                borderRadius: BorderRadius.circular(8),
                                              ),
                                              child: Text(
                                                (_ticket!['status'] as String)
                                                    .toUpperCase()
                                                    .replaceAll('_', ' '),
                                                style: AppTheme.bodySmall.copyWith(
                                                  color: _getStatusColor(
                                                    _ticket!['status'] as String,
                                                  ),
                                                  fontWeight: FontWeight.w600,
                                                  fontSize: 10,
                                                ),
                                              ),
                                            ),
                                          ],
                                        ),
                                        const SizedBox(height: 12),
                                        Row(
                                          children: [
                                            Container(
                                              padding: const EdgeInsets.symmetric(
                                                horizontal: 8,
                                                vertical: 4,
                                              ),
                                              decoration: BoxDecoration(
                                                color: _getPriorityColor(
                                                  _ticket!['priority'] as String,
                                                ).withOpacity(0.1),
                                                borderRadius: BorderRadius.circular(8),
                                              ),
                                              child: Text(
                                                (_ticket!['priority'] as String).toUpperCase(),
                                                style: AppTheme.bodySmall.copyWith(
                                                  color: _getPriorityColor(
                                                    _ticket!['priority'] as String,
                                                  ),
                                                  fontWeight: FontWeight.w600,
                                                  fontSize: 10,
                                                ),
                                              ),
                                            ),
                                            const SizedBox(width: 12),
                                            Text(
                                              'Created: ${DateFormat('MMM dd, yyyy • hh:mm a').format(DateTime.parse(_ticket!['created_at'] as String))}',
                                              style: AppTheme.bodySmall.copyWith(
                                                color: AppTheme.textSecondary,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 24),
                                // Original Message
                                Text(
                                  'Original Message',
                                  style: AppTheme.heading3.copyWith(
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                const SizedBox(height: 12),
                                Card(
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Padding(
                                    padding: const EdgeInsets.all(16),
                                    child: Text(
                                      _ticket!['message'] as String,
                                      style: AppTheme.bodyMedium.copyWith(
                                        height: 1.5,
                                      ),
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 24),
                                // Replies
                                Text(
                                  'Replies (${(_ticket!['replies'] as List).length})',
                                  style: AppTheme.heading3.copyWith(
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                const SizedBox(height: 12),
                                if ((_ticket!['replies'] as List).isEmpty)
                                  Card(
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(12),
                                    ),
                                    child: Padding(
                                      padding: const EdgeInsets.all(24),
                                      child: Center(
                                        child: Text(
                                          'No replies yet',
                                          style: AppTheme.bodyMedium.copyWith(
                                            color: AppTheme.textSecondary,
                                          ),
                                        ),
                                      ),
                                    ),
                                  )
                                else
                                  ...(_ticket!['replies'] as List).map((reply) {
                                    // Handle both int (0/1) and bool from database
                                    final isAdminReplyValue = reply['is_admin_reply'];
                                    final isAdmin = isAdminReplyValue is bool
                                        ? isAdminReplyValue
                                        : (isAdminReplyValue is int
                                            ? isAdminReplyValue == 1
                                            : false);
                                    final createdAt = DateTime.parse(reply['created_at'] as String);
                                    return Card(
                                      margin: const EdgeInsets.only(bottom: 12),
                                      shape: RoundedRectangleBorder(
                                        borderRadius: BorderRadius.circular(12),
                                      ),
                                      color: isAdmin
                                          ? AppTheme.primaryColor.withOpacity(0.05)
                                          : Colors.white,
                                      child: Padding(
                                        padding: const EdgeInsets.all(16),
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Row(
                                              children: [
                                                if (isAdmin)
                                                  Container(
                                                    padding: const EdgeInsets.symmetric(
                                                      horizontal: 8,
                                                      vertical: 4,
                                                    ),
                                                    decoration: BoxDecoration(
                                                      color: AppTheme.primaryColor,
                                                      borderRadius: BorderRadius.circular(8),
                                                    ),
                                                    child: Text(
                                                      'ADMIN',
                                                      style: AppTheme.bodySmall.copyWith(
                                                        color: Colors.white,
                                                        fontWeight: FontWeight.w600,
                                                        fontSize: 10,
                                                      ),
                                                    ),
                                                  ),
                                                if (isAdmin) const SizedBox(width: 8),
                                                Expanded(
                                                  child: Text(
                                                    reply['user_name'] as String? ?? 'User',
                                                    style: AppTheme.bodyMedium.copyWith(
                                                      fontWeight: FontWeight.w600,
                                                    ),
                                                  ),
                                                ),
                                                Text(
                                                  DateFormat('MMM dd, hh:mm a').format(createdAt),
                                                  style: AppTheme.bodySmall.copyWith(
                                                    color: AppTheme.textSecondary,
                                                  ),
                                                ),
                                              ],
                                            ),
                                            const SizedBox(height: 8),
                                            Text(
                                              reply['message'] as String,
                                              style: AppTheme.bodyMedium.copyWith(
                                                height: 1.5,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    );
                                  }).toList(),
                              ],
                            ),
                          ),
                        ),
                        // Reply Input
                        if (_ticket!['status'] != 'closed')
                          Container(
                            padding: const EdgeInsets.all(16),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              boxShadow: [
                                BoxShadow(
                                  color: Colors.black.withOpacity(0.05),
                                  blurRadius: 10,
                                  offset: const Offset(0, -2),
                                ),
                              ],
                            ),
                            child: SafeArea(
                              child: Row(
                                children: [
                                  Expanded(
                                    child: ClipRRect(
                                      borderRadius: BorderRadius.circular(24),
                                      child: TextField(
                                        controller: _replyController,
                                        decoration: InputDecoration(
                                          hintText: 'Type your reply...',
                                          border: InputBorder.none,
                                          contentPadding: const EdgeInsets.symmetric(
                                            horizontal: 16,
                                            vertical: 12,
                                          ),
                                          filled: true,
                                          fillColor: const Color(0xFFF5F5F5),
                                        ),
                                        maxLines: null,
                                        textInputAction: TextInputAction.send,
                                        onSubmitted: (_) => _submitReply(),
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  IconButton(
                                    onPressed: _isSubmittingReply ? null : _submitReply,
                                    icon: _isSubmittingReply
                                        ? const SizedBox(
                                            width: 20,
                                            height: 20,
                                            child: CircularProgressIndicator(strokeWidth: 2),
                                          )
                                        : Icon(
                                            Icons.send,
                                            color: AppTheme.primaryColor,
                                          ),
                                  ),
                                ],
                              ),
                          ),
                        ),
                      ],
                    ),
          ),
        ],
      ),
    );
  }
}

