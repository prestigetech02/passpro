import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/providers/create_event_provider.dart';
import 'package:mobile_app/features/events/presentation/screens/create_event/widgets/add_ticket_bottom_sheet.dart';
import 'package:intl/intl.dart';

class Step2TicketListScreen extends ConsumerStatefulWidget {
  const Step2TicketListScreen({super.key});

  @override
  ConsumerState<Step2TicketListScreen> createState() => _Step2TicketListScreenState();
}

class _Step2TicketListScreenState extends ConsumerState<Step2TicketListScreen> {
  void _showAddTicketBottomSheet({TicketData? ticketToEdit, int? editIndex}) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      isDismissible: true,
      enableDrag: true,
      builder: (context) => AddTicketBottomSheet(
        ticketToEdit: ticketToEdit,
        editIndex: editIndex,
      ),
    );
  }

  String _formatCurrency(double amount) {
    final formatter = NumberFormat.currency(
      symbol: '₦',
      decimalDigits: 0,
    );
    return formatter.format(amount);
  }

  String _formatQuantity(int quantity, String stockType) {
    if (stockType == 'unlimited') {
      return 'Unlimited';
    }
    return '$quantity';
  }

  @override
  Widget build(BuildContext context) {
    final createEventState = ref.watch(createEventProvider);
    final tickets = createEventState.tickets;

    return Scaffold(
      backgroundColor: const Color(0xFFF9F9FC),
      body: Column(
        children: [
          // Header Section
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 20),
            color: Colors.white,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Tickets',
                  style: AppTheme.heading2.copyWith(
                    fontWeight: FontWeight.bold,
                  ),
                ),
                ElevatedButton.icon(
                  onPressed: () => _showAddTicketBottomSheet(),
                  icon: const Icon(Icons.add, size: 20, color: Colors.white),
                  label: Text(
                    'Add New Ticket',
                    style: AppTheme.bodyMedium.copyWith(
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                      color: Colors.white,
                    ),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.primaryColor,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                  ),
                ),
              ],
            ),
          ),

          // Tickets List
          Expanded(
            child: tickets.isEmpty
                ? _buildEmptyState()
                : _buildTicketsList(tickets),
          ),
        ],
      ),
    );
  }

  Widget _buildEmptyState() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.confirmation_number_outlined,
              size: 64,
              color: AppTheme.textSecondary.withOpacity(0.5),
            ),
            const SizedBox(height: 16),
            Text(
              'No tickets yet',
              style: AppTheme.heading3.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'Use the "Add New Ticket" button above to add tickets',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary.withOpacity(0.7),
              ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTicketsList(List<TicketData> tickets) {
    return ListView.builder(
      padding: const EdgeInsets.all(24),
      itemCount: tickets.length,
      itemBuilder: (context, index) {
        final ticket = tickets[index];
        return _buildTicketCard(ticket, index);
      },
    );
  }

  Widget _buildTicketCard(TicketData ticket, int index) {
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Ticket Header
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppTheme.primaryColor.withOpacity(0.1),
              borderRadius: const BorderRadius.only(
                topLeft: Radius.circular(12),
                topRight: Radius.circular(12),
              ),
            ),
            child: Row(
              children: [
                // Drag Handle
                Icon(
                  Icons.drag_handle,
                  color: AppTheme.textSecondary.withOpacity(0.5),
                  size: 20,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    ticket.ticketName,
                    style: AppTheme.heading3.copyWith(
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
                // Action Buttons
                IconButton(
                  icon: const Icon(Icons.edit, size: 20),
                  color: AppTheme.accentColor,
                  onPressed: () => _showAddTicketBottomSheet(
                    ticketToEdit: ticket,
                    editIndex: index,
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.delete, size: 20),
                  color: AppTheme.errorColor,
                  onPressed: () => _showDeleteDialog(index),
                ),
              ],
            ),
          ),

          // Ticket Details
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Ticket Details Text
                Text(
                  ticket.ticketDescription.isNotEmpty
                      ? ticket.ticketDescription
                      : 'No description provided',
                  style: AppTheme.bodyMedium.copyWith(
                    color: AppTheme.textSecondary,
                  ),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 12),
                
                // Ticket Info Row
                Row(
                  children: [
                    Expanded(
                      child: _buildInfoItem(
                        label: 'Quantity',
                        value: '${_formatQuantity(ticket.quantity, ticket.ticketStock)}/${ticket.ticketStock == 'unlimited' ? 'Unlimited' : ticket.quantity.toString()}',
                      ),
                    ),
                    Expanded(
                      child: _buildInfoItem(
                        label: 'Price',
                        value: ticket.isFree
                            ? 'Free'
                            : _formatCurrency(ticket.price),
                      ),
                    ),
                  ],
                ),
                
                // Group Ticket Info
                if (ticket.isGroupTicket && ticket.groupSize != null) ...[
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Icon(
                        Icons.group,
                        size: 16,
                        color: AppTheme.textSecondary,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        'Group Size: ${ticket.groupSize}',
                        style: AppTheme.bodySmall.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildInfoItem({required String label, required String value}) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: AppTheme.bodySmall.copyWith(
            color: AppTheme.textSecondary,
            fontSize: 12,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          value,
          style: AppTheme.bodyMedium.copyWith(
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    );
  }

  void _showDeleteDialog(int index) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
        ),
        title: Text(
          'Delete Ticket',
          style: AppTheme.heading3.copyWith(
            fontWeight: FontWeight.bold,
          ),
        ),
        content: Text(
          'Are you sure you want to delete this ticket?',
          style: AppTheme.bodyMedium,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: Text(
              'Cancel',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary,
                fontSize: 14,
              ),
            ),
          ),
          ElevatedButton(
            onPressed: () {
              ref.read(createEventProvider.notifier).removeTicket(index);
              Navigator.of(context).pop();
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.errorColor,
            ),
            child: Text(
              'Delete',
              style: AppTheme.bodyMedium.copyWith(
                fontSize: 14,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
