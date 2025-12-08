import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/promotion_plan_service.dart';

class PromotionPlanBottomSheet extends StatefulWidget {
  final String? selectedPlanId;
  final Function(Map<String, dynamic>) onPlanSelected;

  const PromotionPlanBottomSheet({
    super.key,
    this.selectedPlanId,
    required this.onPlanSelected,
  });

  static void show({
    required BuildContext context,
    String? selectedPlanId,
    required Function(Map<String, dynamic>) onPlanSelected,
  }) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => PromotionPlanBottomSheet(
        selectedPlanId: selectedPlanId,
        onPlanSelected: onPlanSelected,
      ),
    );
  }

  @override
  State<PromotionPlanBottomSheet> createState() => _PromotionPlanBottomSheetState();
}

class _PromotionPlanBottomSheetState extends State<PromotionPlanBottomSheet> {
  final PromotionPlanService _promotionPlanService = PromotionPlanService();
  List<Map<String, dynamic>> _plans = [];
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadPromotionPlans();
  }

  Future<void> _loadPromotionPlans() async {
    try {
      setState(() {
        _isLoading = true;
        _error = null;
      });
      final plans = await _promotionPlanService.getPromotionPlans(activeOnly: true);
      setState(() {
        _plans = plans;
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _error = e.toString();
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.only(
          topLeft: Radius.circular(24),
          topRight: Radius.circular(24),
        ),
      ),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Drag handle
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  margin: const EdgeInsets.only(bottom: 24),
                  decoration: BoxDecoration(
                    color: AppTheme.borderColor,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
              // Title
              Text(
                'Select Promotion Plan',
                style: AppTheme.heading2.copyWith(
                  color: AppTheme.textPrimary,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Choose how long you want to feature this event',
                style: AppTheme.bodyMedium.copyWith(
                  color: AppTheme.textSecondary,
                ),
              ),
              const SizedBox(height: 24),
              // Loading state
              if (_isLoading)
                const Center(
                  child: Padding(
                    padding: EdgeInsets.all(32),
                    child: CircularProgressIndicator(),
                  ),
                )
              // Error state
              else if (_error != null)
                Center(
                  child: Padding(
                    padding: const EdgeInsets.all(32),
                    child: Column(
                      children: [
                        Text(
                          'Failed to load promotion plans',
                          style: AppTheme.bodyMedium.copyWith(
                            color: AppTheme.errorColor,
                          ),
                        ),
                        const SizedBox(height: 16),
                        ElevatedButton(
                          onPressed: _loadPromotionPlans,
                          child: const Text('Retry'),
                        ),
                      ],
                    ),
                  ),
                )
              // Empty state
              else if (_plans.isEmpty)
                Center(
                  child: Padding(
                    padding: const EdgeInsets.all(32),
                    child: Text(
                      'No promotion plans available',
                      style: AppTheme.bodyMedium.copyWith(
                        color: AppTheme.textSecondary,
                      ),
                    ),
                  ),
                )
              // Plan options
              else
                ..._plans.map((plan) {
                  final planId = plan['id'] as String;
                  final planName = plan['name'] as String;
                  final planDescription = plan['description'] as String?;
                  final amountValue = plan['amount'];
                  final amount = amountValue is num
                      ? amountValue.toDouble()
                      : amountValue is String
                          ? double.tryParse(amountValue) ?? 0.0
                          : 0.0;
                  final isSelected = widget.selectedPlanId == planId;
                  
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: InkWell(
                      onTap: () {
                        widget.onPlanSelected(plan);
                        Navigator.pop(context);
                      },
                      borderRadius: BorderRadius.circular(12),
                      child: Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: isSelected
                              ? AppTheme.primaryColor.withOpacity(0.1)
                              : Colors.white,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: isSelected
                                ? AppTheme.primaryColor
                                : AppTheme.borderColor,
                            width: isSelected ? 1.5 : 1,
                          ),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  // Plan Name
                                  Text(
                                    planName,
                                    style: AppTheme.bodyMedium.copyWith(
                                      fontWeight: FontWeight.w600,
                                      color: isSelected
                                          ? AppTheme.primaryColor
                                          : AppTheme.textPrimary,
                                    ),
                                  ),
                                  const SizedBox(height: 8),
                                  // Amount
                                  Text(
                                    '₦${_formatPrice(amount)}',
                                    style: AppTheme.heading3.copyWith(
                                      fontWeight: FontWeight.bold,
                                      color: isSelected
                                          ? AppTheme.primaryColor
                                          : AppTheme.textPrimary,
                                    ),
                                  ),
                                  const SizedBox(height: 8),
                                  // Description
                                  if (planDescription != null && planDescription.isNotEmpty)
                                    Text(
                                      planDescription,
                                      style: AppTheme.bodySmall.copyWith(
                                        color: AppTheme.textSecondary,
                                      ),
                                    ),
                                ],
                              ),
                            ),
                            if (isSelected)
                              Padding(
                                padding: const EdgeInsets.only(left: 16),
                                child: Icon(
                                  Icons.check_circle,
                                  color: AppTheme.primaryColor,
                                  size: 24,
                                ),
                              ),
                          ],
                        ),
                      ),
                    ),
                  );
                }).toList(),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }

  String _formatPrice(double price) {
    return price.toStringAsFixed(0).replaceAllMapped(
      RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'),
      (Match m) => '${m[1]},',
    );
  }
}

