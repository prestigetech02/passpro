import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/providers/categories_provider.dart';
import 'package:mobile_app/shared/widgets/category_card.dart';
import 'package:mobile_app/features/categories/presentation/screens/category_events_screen.dart';

class AllCategoriesScreen extends ConsumerStatefulWidget {
  const AllCategoriesScreen({super.key});

  @override
  ConsumerState<AllCategoriesScreen> createState() => _AllCategoriesScreenState();
}

class _AllCategoriesScreenState extends ConsumerState<AllCategoriesScreen> {
  @override
  void initState() {
    super.initState();
    // Load categories if not already loaded
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final categoriesState = ref.read(categoriesProvider);
      if (categoriesState.categories.isEmpty && !categoriesState.isLoading) {
        ref.read(categoriesProvider.notifier).loadCategories();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final categoriesState = ref.watch(categoriesProvider);

    // Map backend categories to UI format
    final List<Map<String, dynamic>> categories = categoriesState.categories.isNotEmpty
        ? categoriesState.categories.map<Map<String, dynamic>>((cat) {
            return <String, dynamic>{
              'id': cat['id'] as String,
              'label': cat['name'] as String? ?? '',
              'imageUrl': cat['image_url'] as String?,
            };
          }).toList()
        : [];

    return Scaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          color: AppTheme.textPrimary,
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          'All Categories',
          style: AppTheme.heading3.copyWith(
            color: AppTheme.textPrimary,
            fontWeight: FontWeight.bold,
          ),
        ),
        centerTitle: false,
      ),
      body: categoriesState.isLoading
          ? const Center(
              child: CircularProgressIndicator(),
            )
          : categoriesState.error != null
              ? Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        Icons.error_outline,
                        size: 64,
                        color: AppTheme.errorColor.withOpacity(0.5),
                      ),
                      const SizedBox(height: 16),
                      Text(
                        'Failed to load categories',
                        style: AppTheme.bodyLarge.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        categoriesState.error!,
                        style: AppTheme.bodyMedium.copyWith(
                          color: AppTheme.textSecondary.withOpacity(0.7),
                        ),
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 16),
                      ElevatedButton(
                        onPressed: () {
                          ref.read(categoriesProvider.notifier).loadCategories();
                        },
                        child: const Text('Retry'),
                      ),
                    ],
                  ),
                )
              : categories.isEmpty
                  ? Center(
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(
                            Icons.category_outlined,
                            size: 64,
                            color: AppTheme.textSecondary.withOpacity(0.5),
                          ),
                          const SizedBox(height: 16),
                          Text(
                            'No categories available',
                            style: AppTheme.bodyLarge.copyWith(
                              color: AppTheme.textSecondary,
                            ),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            'Categories will appear here when available',
                            style: AppTheme.bodyMedium.copyWith(
                              color: AppTheme.textSecondary.withOpacity(0.7),
                            ),
                            textAlign: TextAlign.center,
                          ),
                        ],
                      ),
                    )
                  : RefreshIndicator(
                      onRefresh: () async {
                        await ref.read(categoriesProvider.notifier).refresh();
                      },
                      child: GridView.builder(
                        padding: const EdgeInsets.all(16),
                        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                          crossAxisCount: 2,
                          crossAxisSpacing: 16,
                          mainAxisSpacing: 16,
                          childAspectRatio: 1.0, // width/height ratio (110/110 - square)
                        ),
                        itemCount: categories.length,
                        itemBuilder: (context, index) {
                          final category = categories[index];
                          return CategoryCard(
                            id: category['id'] as String,
                            name: category['label'] as String,
                            imageUrl: category['imageUrl'] as String?,
                            onTap: () {
                              // Navigate to category events screen
                              final categoryId = category['id'] as String?;
                              if (categoryId != null && !categoryId.startsWith('fallback-')) {
                                Navigator.push(
                                  context,
                                  MaterialPageRoute(
                                    builder: (context) => CategoryEventsScreen(
                                      categoryId: categoryId,
                                      categoryName: category['label'] as String,
                                      categoryImageUrl: category['imageUrl'] as String?,
                                      categoryIcon: Icons.event, // Fallback icon
                                      categoryColor: AppTheme.primaryColor, // Fallback color
                                    ),
                                  ),
                                );
                              }
                            },
                          );
                        },
                      ),
                    ),
    );
  }
}

