import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/features/onboarding/presentation/widgets/onboarding_page.dart';
import 'package:mobile_app/features/auth/presentation/screens/login_screen.dart';
import 'package:mobile_app/shared/widgets/widgets.dart';

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final PageController _pageController = PageController();
  int _currentPage = 0;
  bool _imagesPreloaded = false;

  final List<OnboardingData> _pages = [
    OnboardingData(
      title: 'Earn rewards just for attending that event',
      subtitle: 'Collect PassPoints with every ticket purchase and check-in',
      illustration: 'assets/images/onboarding_1.jpg',
    ),
    OnboardingData(
      title: 'Simple, Secure & Safe Ticket Booking.',
      subtitle: 'Find concerts, sports, and festivals in seconds with no hidden fees',
      illustration: 'assets/images/onboarding_2.jpg',
    ),
    OnboardingData(
      title: 'Meet new people, make new friends',
      subtitle: 'Connect with other attendees around you and make new friends',
      illustration: 'assets/images/onboarding_3.jpg',
    ),
  ];

  @override
  void initState() {
    super.initState();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Preload images in background without blocking UI
    if (!_imagesPreloaded) {
      _preloadImages();
      _imagesPreloaded = true; // Mark as started to prevent multiple calls
    }
  }

  Future<void> _preloadImages() async {
    // Preload all onboarding images in background
    final imageProviders = _pages.map((page) {
      return AssetImage(page.illustration);
    }).toList();

    // Preload all images in parallel (non-blocking)
    Future.wait(
      imageProviders.map((provider) {
        return precacheImage(provider, context);
      }),
    );
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  void _onPageChanged(int index) {
    setState(() {
      _currentPage = index;
    });
  }

  void _nextPage() {
    if (_currentPage < _pages.length - 1) {
      _pageController.nextPage(
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeInOut,
      );
    } else {
      _navigateToLogin();
    }
  }

  void _previousPage() {
    if (_currentPage > 0) {
      _pageController.previousPage(
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeInOut,
      );
    }
  }

  void _navigateToLogin() {
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(builder: (_) => const LoginScreen()),
    );
  }

  @override
  Widget build(BuildContext context) {
    // Make status bar transparent
    SystemChrome.setSystemUIOverlayStyle(
      const SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness: Brightness.light,
      ),
    );

    return Scaffold(
      backgroundColor: const Color.fromARGB(255, 243, 243, 243),
      body: Stack(
              children: [
                // Page View with background images (swipe disabled)
                PageView.builder(
                  controller: _pageController,
                  onPageChanged: _onPageChanged,
                  physics: const NeverScrollableScrollPhysics(), // Disable swipe/drag
                  itemCount: _pages.length,
                  itemBuilder: (context, index) {
                    return GestureDetector(
                      behavior: HitTestBehavior.opaque,
                      onTapDown: (details) {
                        // Get tap position relative to screen
                        final screenWidth = MediaQuery.of(context).size.width;
                        final screenHeight = MediaQuery.of(context).size.height;
                        final tapX = details.globalPosition.dx;
                        final tapY = details.globalPosition.dy;
                        
                        // Calculate bottom button area (approximately bottom 200px)
                        final bottomButtonArea = screenHeight - 200;
                        
                        // Only handle taps if not in button area
                        if (tapY < bottomButtonArea) {
                          // Tap on right side (60% of screen) = next page
                          if (tapX > screenWidth * 0.6) {
                            _nextPage();
                          }
                          // Tap on left side (40% of screen) = previous page
                          else if (tapX < screenWidth * 0.4 && _currentPage > 0) {
                            _previousPage();
                          }
                        }
                      },
                      child: OnboardingPage(data: _pages[index]),
                    );
                  },
                ),
                // Progress Indicator at Top
                SafeArea(
                  bottom: false,
                  child: Padding(
                    padding: const EdgeInsets.only(top: 16.0),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: List.generate(
                        _pages.length,
                        (index) => _buildProgressIndicator(index == _currentPage),
                      ),
                    ),
                  ),
                ),
                // Bottom section with buttons
                Positioned(
                  left: 0,
                  right: 0,
                  bottom: 0,
                  child: SafeArea(
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 24.0, vertical: 32.0),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          // Get Started Button
                          AppPrimaryButton(
                            text: _currentPage == _pages.length - 1
                                ? 'Get Started'
                                : 'Next',
                            onPressed: _nextPage,
                          ),
                          const SizedBox(height: 12),
                          // Login Button (white background with primary border)
                          SizedBox(
                            width: double.infinity,
                            child: OutlinedButton(
                              onPressed: _navigateToLogin,
                              style: OutlinedButton.styleFrom(
                                backgroundColor: Colors.white,
                                foregroundColor: Colors.white,
                                side: const BorderSide(color: AppTheme.primaryColor, width: 1.5),
                                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 17.5),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(16),
                                ),
                              ),
                              child: Text(
                                'Log in',
                                style: GoogleFonts.raleway(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w600,
                                  color: AppTheme.primaryColor,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
    );
  }

  Widget _buildProgressIndicator(bool isActive) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 3.0),
      width: isActive ? 32 : 8,
      height: 3,
      decoration: BoxDecoration(
        color: isActive ? Colors.white : Colors.white.withOpacity(0.4),
        borderRadius: BorderRadius.circular(2),
      ),
    );
  }
}

class OnboardingData {
  final String title;
  final String subtitle;
  final String illustration;

  OnboardingData({
    required this.title,
    required this.subtitle,
    required this.illustration,
  });
}
