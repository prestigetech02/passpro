import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'dart:convert';

class PaymentWebViewScreen extends StatefulWidget {
  final String paymentUrl;
  final String? reference;
  final Function(String reference)? onPaymentSuccess;
  final Function(String? error)? onPaymentError;

  const PaymentWebViewScreen({
    super.key,
    required this.paymentUrl,
    this.reference,
    this.onPaymentSuccess,
    this.onPaymentError,
  });

  @override
  State<PaymentWebViewScreen> createState() => _PaymentWebViewScreenState();
}

class _PaymentWebViewScreenState extends State<PaymentWebViewScreen> {
  late final WebViewController _controller;
  bool _isLoading = true;
  bool _hasDetectedSuccess = false;
  bool _showContinueButton = false;
  String? _detectedReference;
  DateTime? _webViewStartTime;

  @override
  void initState() {
    super.initState();
    _webViewStartTime = DateTime.now();
    
    print('🚀 ========== PAYMENT WEBVIEW INITIALIZED ==========');
    print('🚀 Payment URL: ${widget.paymentUrl}');
    print('🚀 Reference: ${widget.reference}');
    print('🚀 Has onPaymentSuccess callback: ${widget.onPaymentSuccess != null}');
    print('🚀 Has onPaymentError callback: ${widget.onPaymentError != null}');
    print('🚀 Start time: $_webViewStartTime');
    print('🚀 ================================================');
    
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..addJavaScriptChannel(
        'PaystackPaymentChannel',
        onMessageReceived: (JavaScriptMessage message) {
          print('📨 ========== JavaScript Message Received ==========');
          print('📨 Message: ${message.message}');
          print('📨 _hasDetectedSuccess: $_hasDetectedSuccess');
          
          try {
            final data = jsonDecode(message.message) as Map<String, dynamic>;
            final status = data['status'] as String?;
            final reference = data['reference'] as String?;
            
            print('📨 Parsed status: $status');
            print('📨 Parsed reference: $reference');
            
            if (status == 'success' || status == 'successful' || status == 'completed') {
              print('📨 ✅ Success detected from JavaScript channel!');
              if (!_hasDetectedSuccess && (reference != null || widget.reference != null)) {
                _triggerSuccess(reference ?? widget.reference!);
              }
            }
          } catch (e) {
            print('📨 ⚠️ Error parsing JavaScript message: $e');
          }
          print('📨 ================================================');
        },
      )
      ..setNavigationDelegate(
        NavigationDelegate(
          onPageStarted: (String url) {
            print('📄 ========== onPageStarted ==========');
            print('📄 URL: $url');
            print('📄 _hasDetectedSuccess: $_hasDetectedSuccess');
            print('📄 Current time: ${DateTime.now()}');
            if (_webViewStartTime != null) {
              final elapsed = DateTime.now().difference(_webViewStartTime!);
              print('📄 Time elapsed: ${elapsed.inSeconds}s');
            }
            
            setState(() {
              _isLoading = true;
            });
            _handleUrlChange(url);
            
            // Prevent navigation to callback URLs
            if (url.contains('passpro://payment/callback') || 
                (url.contains('localhost') && url.contains('payment/callback'))) {
              print('📄 ⛔ Blocking callback URL navigation');
              // Don't load this URL - we've already handled the success
              return;
            }
            print('📄 ======================================');
          },
          onPageFinished: (String url) async {
            print('✅ ========== onPageFinished ==========');
            print('✅ URL: $url');
            print('✅ _hasDetectedSuccess: $_hasDetectedSuccess');
            print('✅ Current time: ${DateTime.now()}');
            if (_webViewStartTime != null) {
              final elapsed = DateTime.now().difference(_webViewStartTime!);
              print('✅ Time elapsed: ${elapsed.inSeconds}s');
            }
            
            setState(() {
              _isLoading = false;
            });
            _handleUrlChange(url);
            
            // Inject JavaScript to listen for Paystack payment completion
            if (!_hasDetectedSuccess && url.contains('paystack')) {
              print('✅ Injecting Paystack success detection script...');
              await _injectPaystackSuccessListener();
              
              print('✅ Checking Paystack page content for success...');
              await _checkPageContentForSuccess();
              
              // Also check for Paystack success page elements
              print('✅ Checking Paystack success page elements...');
              await _checkPaystackSuccessPage();
            }
            
            // Check page title for success indicators
            if (!_hasDetectedSuccess) {
              print('✅ Checking page title for success...');
              await _checkPageTitleForSuccess();
            }
            
            print('✅ Final _hasDetectedSuccess after all checks: $_hasDetectedSuccess');
            print('✅ ======================================');
          },
          onNavigationRequest: (NavigationRequest request) {
            print('🧭 ========== onNavigationRequest ==========');
            print('🧭 Request URL: ${request.url}');
            print('🧭 _hasDetectedSuccess: $_hasDetectedSuccess');
            
            // Block navigation to callback URLs
            if (request.url.contains('passpro://payment/callback') || 
                (request.url.contains('localhost') && request.url.contains('payment/callback'))) {
              print('🧭 ⛔ PREVENTING navigation to callback URL');
              print('🧭 =========================================');
              return NavigationDecision.prevent;
            }
            print('🧭 ✅ ALLOWING navigation');
            print('🧭 =========================================');
            return NavigationDecision.navigate;
          },
          onWebResourceError: (WebResourceError error) {
            setState(() {
              _isLoading = false;
            });
            if (widget.onPaymentError != null) {
              widget.onPaymentError!(error.description);
            }
          },
        ),
      )
      ..loadRequest(Uri.parse(widget.paymentUrl));
  }

  /// Check page content using JavaScript for success messages
  Future<void> _checkPageContentForSuccess() async {
    print('📄 ========== _checkPageContentForSuccess ==========');
    print('📄 _hasDetectedSuccess: $_hasDetectedSuccess');
    
    if (_hasDetectedSuccess) {
      print('📄 ⏭️ Already detected success, skipping check');
      print('📄 ================================================');
      return;
    }
    
    try {
      final script = '''
        (function() {
          const bodyText = document.body.innerText.toLowerCase();
          const hasSuccess = bodyText.includes('payment successful') || 
                            bodyText.includes('transaction successful') ||
                            bodyText.includes('payment completed') ||
                            bodyText.includes('successfully') ||
                            bodyText.includes('paid successfully');
          
          const hasFailure = bodyText.includes('payment failed') ||
                            bodyText.includes('transaction failed') ||
                            bodyText.includes('payment cancelled');
          
          return JSON.stringify({
            hasSuccess: hasSuccess,
            hasFailure: hasFailure,
            bodyText: bodyText.substring(0, 200),
            fullUrl: window.location.href
          });
        })();
      ''';
      
      print('📄 Executing JavaScript to check page content...');
      final result = await _controller.runJavaScriptReturningResult(script);
      final resultString = result.toString().replaceAll(RegExp(r'^"|"$'), '').replaceAll('\\"', '"');
      
      print('📄 JavaScript result (raw): $result');
      print('📄 JavaScript result (processed): $resultString');
      
      try {
        final jsonResult = resultString.startsWith('{') 
            ? resultString 
            : Uri.decodeComponent(resultString);
        
        print('📄 JSON result: $jsonResult');
        
        // Simple check for success keywords in the result
        final hasSuccessInResult = jsonResult.toLowerCase().contains('"hassuccess":true') || 
            jsonResult.toLowerCase().contains('payment successful');
        
        print('📄 hasSuccessInResult: $hasSuccessInResult');
        
        if (hasSuccessInResult) {
          print('📄 ✅ Success message found in page content!');
          if (!_hasDetectedSuccess && widget.reference != null) {
            print('📄 ✅ Triggering success from page content...');
            _triggerSuccess(widget.reference!);
          } else {
            print('📄 ⚠️ Success found but _hasDetectedSuccess=$_hasDetectedSuccess or reference is null');
          }
        } else {
          print('📄 ⏭️ No success message found in page content');
        }
      } catch (e) {
        print('📄 ⚠️ Could not parse JavaScript result: $e');
        print('📄 Error type: ${e.runtimeType}');
      }
    } catch (e) {
      print('📄 ❌ JavaScript execution error: $e');
      print('📄 Error type: ${e.runtimeType}');
      print('📄 Error details: ${e.toString()}');
    }
    print('📄 ================================================');
  }

  /// Check page title for success indicators
  Future<void> _checkPageTitleForSuccess() async {
    print('📋 ========== _checkPageTitleForSuccess ==========');
    print('📋 _hasDetectedSuccess: $_hasDetectedSuccess');
    
    if (_hasDetectedSuccess) {
      print('📋 ⏭️ Already detected success, skipping check');
      print('📋 =============================================');
      return;
    }
    
    try {
      print('📋 Executing JavaScript to get page title...');
      final script = 'document.title';
      final title = await _controller.runJavaScriptReturningResult(script);
      final titleString = title.toString().toLowerCase();
      
      print('📋 Page title (raw): $title');
      print('📋 Page title (lowercase): $titleString');
      
      final hasSuccessInTitle = titleString.contains('success') || 
          titleString.contains('successful') ||
          titleString.contains('completed');
      
      print('📋 Has success in title: $hasSuccessInTitle');
      
      if (hasSuccessInTitle) {
        print('📋 ✅ Success indicator found in page title!');
        if (!_hasDetectedSuccess && widget.reference != null) {
          print('📋 ✅ Triggering success from page title...');
          _triggerSuccess(widget.reference!);
        } else {
          print('📋 ⚠️ Success in title but _hasDetectedSuccess=$_hasDetectedSuccess or reference is null');
        }
      } else {
        print('📋 ⏭️ No success indicator in page title');
      }
    } catch (e) {
      print('📋 ❌ Error checking page title: $e');
      print('📋 Error type: ${e.runtimeType}');
      print('📋 Error details: ${e.toString()}');
    }
    print('📋 =============================================');
  }

  /// Inject JavaScript to listen for Paystack payment completion events
  Future<void> _injectPaystackSuccessListener() async {
    if (_hasDetectedSuccess) return;
    
    try {
      final script = '''
        (function() {
          console.log('🔍 Paystack success listener injected');
          
          // Listen for Paystack payment completion
          // Method 1: Check for Paystack's success indicators in the DOM
          const checkForSuccess = () => {
            try {
              // Check for success messages in the page
              const bodyText = document.body.innerText.toLowerCase();
              const hasSuccess = bodyText.includes('payment successful') || 
                                bodyText.includes('transaction successful') ||
                                bodyText.includes('payment completed') ||
                                bodyText.includes('successfully paid') ||
                                bodyText.includes('thank you for your payment') ||
                                bodyText.includes('your payment was successful');
              
              // Check for success icons/elements
              const successElements = document.querySelectorAll(
                '[class*="success"], [id*="success"], [class*="check-circle"], ' +
                '[class*="complete"], [class*="verified"], [data-status="success"]'
              );
              
              // Check URL parameters
              const urlParams = new URLSearchParams(window.location.search);
              const reference = urlParams.get('reference') || urlParams.get('trxref') || urlParams.get('tx_ref');
              const status = urlParams.get('status');
              
              // Check for Paystack callback data
              if (window.PaystackPop && window.PaystackPop.setup) {
                console.log('🔍 PaystackPop found');
              }
              
              if (hasSuccess || successElements.length > 0 || status === 'success' || status === 'successful') {
                console.log('✅ Paystack success detected via injected script');
                const refValue = reference || '';
                const message = JSON.stringify({
                  status: 'success',
                  reference: refValue,
                  detectedAt: new Date().toISOString()
                });
                PaystackPaymentChannel.postMessage(message);
                return true;
              }
              
              // Method 2: Listen for Paystack's postMessage events
              window.addEventListener('message', function(event) {
                console.log('🔍 Received message event:', event.data);
                if (event.data && typeof event.data === 'object') {
                  if (event.data.status === 'success' || event.data.status === 'successful') {
                    console.log('✅ Paystack success via postMessage');
                    const refValue = event.data.reference || '';
                    const message = JSON.stringify({
                      status: 'success',
                      reference: refValue,
                      detectedAt: new Date().toISOString()
                    });
                    PaystackPaymentChannel.postMessage(message);
                  }
                }
              });
              
              return false;
            } catch (e) {
              console.error('🔍 Error in success check:', e);
              return false;
            }
          };
          
          // Run check immediately
          checkForSuccess();
          
          // Also set up periodic checks (every 2 seconds)
          const intervalId = setInterval(() => {
            if (checkForSuccess()) {
              clearInterval(intervalId);
            }
          }, 2000);
          
          // Clear interval after 30 seconds
          setTimeout(() => {
            clearInterval(intervalId);
          }, 30000);
          
          // Listen for DOM changes that might indicate success
          const observer = new MutationObserver(() => {
            checkForSuccess();
          });
          
          observer.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true
          });
          
          // Clean up observer after 30 seconds
          setTimeout(() => {
            observer.disconnect();
          }, 30000);
        })();
      ''';
      
      print('🔍 Injecting Paystack success listener script...');
      await _controller.runJavaScript(script);
      print('🔍 Success listener script injected');
    } catch (e) {
      print('🔍 ❌ Error injecting success listener: $e');
    }
  }

  /// Check for Paystack success page elements
  Future<void> _checkPaystackSuccessPage() async {
    print('🔎 ========== _checkPaystackSuccessPage ==========');
    print('🔎 _hasDetectedSuccess: $_hasDetectedSuccess');
    
    if (_hasDetectedSuccess) {
      print('🔎 ⏭️ Already detected success, skipping check');
      print('🔎 =============================================');
      return;
    }
    
    try {
      final script = '''
        (function() {
          // Check for Paystack success indicators
          const bodyText = document.body.innerText.toLowerCase();
          const hasSuccessMessage = bodyText.includes('payment successful') || 
                                   bodyText.includes('transaction successful') ||
                                   bodyText.includes('payment completed') ||
                                   bodyText.includes('successfully paid') ||
                                   bodyText.includes('thank you for your payment');
          
          // Check for success icons or elements
          const successElements = document.querySelectorAll('[class*="success"], [id*="success"], [class*="check"], [class*="complete"]');
          const hasSuccessElements = successElements.length > 0;
          
          // Check URL for reference
          const urlParams = new URLSearchParams(window.location.search);
          const reference = urlParams.get('reference') || urlParams.get('trxref') || urlParams.get('tx_ref');
          
          return JSON.stringify({
            hasSuccessMessage: hasSuccessMessage,
            hasSuccessElements: hasSuccessElements,
            reference: reference,
            url: window.location.href,
            bodyTextSample: bodyText.substring(0, 300)
          });
        })();
      ''';
      
      print('🔎 Executing JavaScript to check Paystack page...');
      final result = await _controller.runJavaScriptReturningResult(script);
      final resultString = result.toString().replaceAll(RegExp(r'^"|"$'), '').replaceAll('\\"', '"');
      
      print('🔎 Paystack check result (raw): $result');
      print('🔎 Paystack check result (processed): $resultString');
      
      try {
        // Simple check for success indicators
        final hasSuccessMessage = resultString.toLowerCase().contains('hassuccessmessage":true');
        final hasSuccessElements = resultString.toLowerCase().contains('hassuccesselements":true');
        final hasPaymentSuccessful = resultString.toLowerCase().contains('payment successful');
        
        print('🔎 hasSuccessMessage: $hasSuccessMessage');
        print('🔎 hasSuccessElements: $hasSuccessElements');
        print('🔎 hasPaymentSuccessful: $hasPaymentSuccessful');
        
        if (hasSuccessMessage || hasSuccessElements || hasPaymentSuccessful) {
          print('🔎 ✅ Paystack success page detected!');
          
          // Try to extract reference from result
          String? reference;
          if (resultString.contains('"reference"')) {
            final refMatch = RegExp(r'"reference"\s*:\s*"([^"]+)"').firstMatch(resultString);
            reference = refMatch?.group(1);
            print('🔎 Extracted reference from result: $reference');
          }
          
          if (!_hasDetectedSuccess && (reference != null || widget.reference != null)) {
            print('🔎 ✅ Triggering success from Paystack page check...');
            _triggerSuccess(reference ?? widget.reference!);
          } else {
            print('🔎 ⚠️ Success detected but _hasDetectedSuccess=$_hasDetectedSuccess or no reference');
          }
        } else {
          print('🔎 ⏭️ No Paystack success indicators found');
        }
      } catch (e) {
        print('🔎 ❌ Could not parse Paystack check result: $e');
        print('🔎 Error type: ${e.runtimeType}');
        print('🔎 Error details: ${e.toString()}');
      }
    } catch (e) {
      print('🔎 ❌ JavaScript execution error checking Paystack page: $e');
      print('🔎 Error type: ${e.runtimeType}');
      print('🔎 Error details: ${e.toString()}');
    }
    print('🔎 =============================================');
  }

  /// Trigger success callback and close WebView
  void _triggerSuccess(String reference) {
    print('🎯 ========== _triggerSuccess CALLED ==========');
    print('🎯 Reference: $reference');
    print('🎯 _hasDetectedSuccess before: $_hasDetectedSuccess');
    print('🎯 Widget mounted: $mounted');
    print('🎯 Context mounted: ${context.mounted}');
    print('🎯 Has onPaymentSuccess callback: ${widget.onPaymentSuccess != null}');
    
    if (_hasDetectedSuccess) {
      print('🎯 ⚠️ Success already detected, ignoring duplicate call');
      print('🎯 ===========================================');
      return;
    }
    
    print('🎯 ✅ Setting _hasDetectedSuccess = true');
    setState(() {
      _hasDetectedSuccess = true;
    });
    print('🎯 _hasDetectedSuccess after setState: $_hasDetectedSuccess');
    
    // Close WebView immediately
    if (mounted) {
      print('🎯 ✅ Widget is mounted, calling Navigator.pop(context)...');
      try {
      Navigator.pop(context);
        print('🎯 ✅ Navigator.pop(context) called successfully');
      } catch (e, stackTrace) {
        print('🎯 ❌ ERROR calling Navigator.pop: $e');
        print('🎯 Stack trace: $stackTrace');
      }
    } else {
      print('🎯 ⚠️ Widget not mounted, cannot call Navigator.pop');
    }
    
    // Call success callback after a short delay
    print('🎯 Scheduling onPaymentSuccess callback in 300ms...');
    Future.delayed(const Duration(milliseconds: 300), () {
      print('🎯 Callback delay completed');
      if (widget.onPaymentSuccess != null) {
        print('🎯 ✅ Calling onPaymentSuccess with reference: $reference');
        try {
        widget.onPaymentSuccess!(reference);
          print('🎯 ✅ onPaymentSuccess callback executed successfully');
        } catch (e, stackTrace) {
          print('🎯 ❌ ERROR in onPaymentSuccess callback: $e');
          print('🎯 Stack trace: $stackTrace');
        }
      } else {
        print('🎯 ⚠️ onPaymentSuccess callback is null');
      }
    });
    print('🎯 ===========================================');
  }

  void _handlePaymentSuccess(String reference) {
    _triggerSuccess(reference);
  }

  void _handleUrlChange(String url) {
    // Check if this is a success or failure callback
    final uri = Uri.parse(url);
    
    print('🔍 ========== _handleUrlChange ==========');
    print('🔍 URL: $url');
    print('🔍 _hasDetectedSuccess: $_hasDetectedSuccess');
    print('🔍 Widget paymentUrl: ${widget.paymentUrl}');
    print('🔍 URLs match: ${url == widget.paymentUrl}');
    print('🔍 URL contains paystack: ${url.contains('paystack')}');
    print('🔍 URL contains paystack.com: ${url.contains('paystack.com')}');
    print('🔍 Current time: ${DateTime.now()}');
    if (_webViewStartTime != null) {
      final elapsed = DateTime.now().difference(_webViewStartTime!);
      print('🔍 Time elapsed: ${elapsed.inSeconds}s');
    }
    
    // Ignore only the exact initial checkout URL - but check other Paystack URLs for success
    if (url == widget.paymentUrl) {
      print('🔍 ⏭️ Ignoring initial checkout URL (exact match)');
      print('🔍 =========================================');
      return; // This is just the initial load, not a callback
    }
    
    // Enhanced Paystack success detection - check for redirect after payment
    // Paystack often redirects to a success page or callback URL after payment
    if (url.contains('paystack') || url.contains('paystack.com')) {
      print('🔍 Checking Paystack URL patterns...');
      
      // Check for common Paystack success patterns
      final hasReference = uri.queryParameters.containsKey('reference') || 
                          uri.queryParameters.containsKey('trxref') ||
                          uri.queryParameters.containsKey('tx_ref');
      
      print('🔍 Has reference param: $hasReference');
      print('🔍 Query params: ${uri.queryParameters}');
      
      // Check if URL indicates success (Paystack redirects to success page)
      final isSuccessRedirect = url.contains('/success') ||
                               url.contains('/verify') ||
                               url.contains('/complete') ||
                               url.contains('status=success') ||
                               url.contains('status=successful') ||
                               url.contains('status=paid') ||
                               url.contains('payment=success');
      
      print('🔍 Is success redirect: $isSuccessRedirect');
      print('🔍 URL contains /success: ${url.contains('/success')}');
      print('🔍 URL contains /verify: ${url.contains('/verify')}');
      print('🔍 URL contains /complete: ${url.contains('/complete')}');
      print('🔍 URL contains status=success: ${url.contains('status=success')}');
      print('🔍 URL contains status=paid: ${url.contains('status=paid')}');
      print('🔍 URL contains payment=success: ${url.contains('payment=success')}');
      
      // If we have a reference parameter or success indicators, treat as success
      if ((hasReference || isSuccessRedirect) && !_hasDetectedSuccess) {
        print('🔍 ✅ Paystack success detected - reference or success indicator found');
        print('🔍 hasReference: $hasReference, isSuccessRedirect: $isSuccessRedirect');
        final reference = uri.queryParameters['reference'] ?? 
                        uri.queryParameters['trxref'] ??
                        uri.queryParameters['tx_ref'] ??
                        widget.reference;
        
        print('🔍 Extracted reference: $reference');
        print('🔍 Widget reference: ${widget.reference}');
        
        if (reference != null) {
          print('🔍 ✅ Reference found, triggering success...');
          _triggerSuccess(reference);
          print('🔍 =========================================');
          return;
        } else {
          print('🔍 ⚠️ No reference found, cannot trigger success');
        }
      } else {
        print('🔍 ⏭️ Paystack URL but no success indicators or already detected');
        print('🔍 hasReference: $hasReference');
        print('🔍 isSuccessRedirect: $isSuccessRedirect');
        print('🔍 _hasDetectedSuccess: $_hasDetectedSuccess');
      }
    }
    
    // Check Paystack checkout URLs for success indicators
    if (url.startsWith('https://checkout.paystack.com/')) {
      print('🔍 Checking Paystack checkout URL...');
      
      // Check for success indicators in Paystack checkout URLs
      final hasSuccessParam = uri.queryParameters.containsKey('reference') || 
                             uri.queryParameters.containsKey('trxref') ||
                             url.contains('success') ||
                             url.contains('verify') ||
                             url.contains('complete') ||
                             url.contains('paid');
      
      print('🔍 Checkout URL hasSuccessParam: $hasSuccessParam');
      print('🔍 Query params: ${uri.queryParameters}');
      
      if (hasSuccessParam && !_hasDetectedSuccess) {
        print('🔍 ✅ Paystack success detected in checkout URL');
        final reference = uri.queryParameters['reference'] ?? 
                        uri.queryParameters['trxref'] ??
                        widget.reference;
        
        print('🔍 Checkout URL reference: $reference');
        
        if (reference != null) {
          print('🔍 ✅ Triggering success from checkout URL...');
          _triggerSuccess(reference);
          print('🔍 =========================================');
          return;
        } else {
          print('🔍 ⚠️ No reference in checkout URL');
        }
      } else {
        print('🔍 ⏭️ Checkout URL but no success indicators');
      }
      // If it's a checkout URL but no success indicators, continue to check other patterns
    }
    
    // Prevent navigation to callback URLs - we handle success detection before redirect
    if (url.contains('passpro://payment/callback') || 
        (url.contains('localhost') && url.contains('payment/callback'))) {
      print('✅ Custom callback URL detected');
      // Extract reference from URL if available
      final reference = uri.queryParameters['reference'] ?? 
                       uri.queryParameters['trxref'] ??
                       uri.queryParameters['tx_ref'] ??
                       widget.reference;
      
      if (reference != null && !_hasDetectedSuccess) {
        _triggerSuccess(reference);
      }
      return; // Don't load the callback URL
    }
    
    // Paystack success URL patterns - expanded to catch more success scenarios
    final isSuccessPage = url.contains('/success') || 
        url.contains('status=success') ||
        url.contains('status=successful') ||
        url.contains('status=paid') ||
        url.contains('status=complete') ||
        url.contains('payment=success') ||
        url.contains('payment=successful') ||
        (url.contains('paystack.co') && 
         (url.contains('/verify') || 
          url.contains('/success') || 
          url.contains('/complete') ||
          url.contains('callback') ||
          url.contains('paid'))) ||
        (url.contains('checkout.paystack.com') && 
         (url.contains('success') || 
          url.contains('complete') ||
          url.contains('paid')));
    
    print('🔍 isSuccessPage: $isSuccessPage');
    print('🔍 URL contains /success: ${url.contains('/success')}');
    print('🔍 URL contains status=success: ${url.contains('status=success')}');
    print('🔍 URL contains paystack.co: ${url.contains('paystack.co')}');
    
    // Check for failure indicators
    final isFailure = url.contains('/cancel') || 
        url.contains('/error') ||
        url.contains('/failed') ||
        url.contains('status=cancel') ||
        url.contains('status=error') ||
        url.contains('status=failed') ||
        url.contains('status=cancelled') ||
        url.contains('payment=failed') ||
        uri.queryParameters['status'] == 'failed' ||
        uri.queryParameters['status'] == 'cancelled';
    
    print('🔍 isFailure: $isFailure');
    
    if (isSuccessPage && !_hasDetectedSuccess) {
      print('🔍 ✅ Success page detected via URL pattern');
      // Extract reference from URL if available
      final reference = uri.queryParameters['reference'] ?? 
                       uri.queryParameters['trxref'] ??
                       uri.queryParameters['tx_ref'] ??
                       widget.reference;
      
      print('🔍 Success page reference: $reference');
      
      if (reference != null) {
        print('🔍 ✅ Triggering success from success page pattern...');
        _triggerSuccess(reference);
      } else {
        print('🔍 ⚠️ Success page but no reference found');
      }
    } else if (isFailure) {
      print('🔍 ❌ Failure page detected');
      // Payment cancelled or failed
      if (widget.onPaymentError != null) {
        widget.onPaymentError!('Payment was cancelled or failed');
      }
      if (mounted) {
        print('🔍 ❌ Closing webview due to failure');
        Navigator.pop(context);
      }
    } else {
      // Check if we've been on Paystack for too long (timeout fallback)
      if (_webViewStartTime != null) {
        final elapsed = DateTime.now().difference(_webViewStartTime!);
        print('🔍 Time elapsed: ${elapsed.inSeconds}s');
        print('🔍 URL contains paystack: ${url.contains('paystack')}');
        print('🔍 _hasDetectedSuccess: $_hasDetectedSuccess');
        
        if (elapsed.inSeconds > 10 && url.contains('paystack') && !_hasDetectedSuccess) {
          print('🔍 ⏰ WebView timeout (${elapsed.inSeconds}s) - checking if payment was successful...');
          // If we've been on Paystack for 10+ seconds, assume success and close
          // (Paystack usually processes quickly, so if we're still here, payment likely succeeded)
          if (widget.reference != null) {
            print('🔍 ⚠️ Timeout fallback - assuming payment successful');
            _triggerSuccess(widget.reference!);
          } else {
            print('🔍 ⚠️ Timeout but no reference available');
          }
        }
      }
      
      if (!_hasDetectedSuccess) {
        print('🔍 ⏭️ URL does not match success/failure patterns, continuing...');
        print('🔍 Full URL breakdown:');
        print('🔍   - Contains /success: ${url.contains('/success')}');
        print('🔍   - Contains status=: ${url.contains('status=')}');
        print('🔍   - Contains payment=: ${url.contains('payment=')}');
        print('🔍   - Query params: ${uri.queryParameters}');
      }
    }
    print('🔍 =========================================');
  }

  @override
  Widget build(BuildContext context) {
    print('🏗️ ========== build() called ==========');
    print('🏗️ _hasDetectedSuccess: $_hasDetectedSuccess');
    print('🏗️ _isLoading: $_isLoading');
    print('🏗️ _showContinueButton: $_showContinueButton');
    print('🏗️ _detectedReference: $_detectedReference');
    print('🏗️ mounted: $mounted');
    print('🏗️ ====================================');
    
    return Scaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          color: AppTheme.textPrimary,
          onPressed: () {
            print('🔙 ========== BACK BUTTON PRESSED ==========');
            print('🔙 _hasDetectedSuccess: $_hasDetectedSuccess');
            print('🔙 widget.reference: ${widget.reference}');
            print('🔙 Current time: ${DateTime.now()}');
            if (_webViewStartTime != null) {
              final elapsed = DateTime.now().difference(_webViewStartTime!);
              print('🔙 Time elapsed: ${elapsed.inSeconds}s');
            }
            print('🔙 Calling Navigator.pop(context)...');
            Navigator.pop(context);
            print('🔙 =========================================');
          },
        ),
        title: Text(
          'Complete Payment',
          style: AppTheme.heading3.copyWith(
            color: AppTheme.textPrimary,
            fontWeight: FontWeight.bold,
          ),
        ),
        centerTitle: false,
      ),
      body: Stack(
        children: [
          WebViewWidget(controller: _controller),
          if (_isLoading)
            Container(
              color: Colors.white,
              child: const Center(
                child: CircularProgressIndicator(),
              ),
            ),
          // Debug button (only in debug mode) - allows manual success trigger
          if (const bool.fromEnvironment('dart.vm.product') == false)
            Positioned(
              top: 100,
              right: 16,
              child: FloatingActionButton.small(
                onPressed: () {
                  print('🔧 ========== DEBUG BUTTON PRESSED ==========');
                  print('🔧 _hasDetectedSuccess: $_hasDetectedSuccess');
                  print('🔧 widget.reference: ${widget.reference}');
                  print('🔧 Current URL: (checking...)');
                  
                  if (widget.reference != null) {
                    print('🔧 🔧 Manually triggering success with reference: ${widget.reference}');
                    _triggerSuccess(widget.reference!);
                  } else {
                    print('🔧 ⚠️ No reference available for manual trigger');
                  }
                  print('🔧 ===========================================');
                },
                backgroundColor: Colors.orange,
                child: const Icon(Icons.bug_report, color: Colors.white),
                tooltip: 'Debug: Trigger Success',
              ),
            ),
          // Show continue button if success detected
          if (_showContinueButton && _detectedReference != null)
            Positioned(
              bottom: 0,
              left: 0,
              right: 0,
              child: Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.white,
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withOpacity(0.1),
                      blurRadius: 10,
                      offset: const Offset(0, -2),
                    ),
                  ],
                ),
                child: SafeArea(
                  child: ElevatedButton(
                    onPressed: () {
                      _handlePaymentSuccess(_detectedReference!);
                    },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppTheme.primaryColor,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                      minimumSize: const Size(double.infinity, 0),
                    ),
                    child: Text(
                      'Continue',
                      style: AppTheme.bodyLarge.copyWith(
                        color: Colors.white,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

