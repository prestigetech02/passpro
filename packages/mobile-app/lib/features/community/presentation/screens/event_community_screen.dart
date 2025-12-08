import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/socket_service.dart';
import 'package:mobile_app/core/services/message_service.dart';
import 'package:mobile_app/core/services/community_service.dart';
import 'package:mobile_app/core/providers/auth_provider.dart';
import 'package:mobile_app/core/utils/avatar_utils.dart' show buildAvatar;
import 'package:intl/intl.dart';
import 'dart:async';

class EventCommunityScreen extends ConsumerStatefulWidget {
  final String eventId;
  final String eventTitle;
  final int? initialMemberCount;

  const EventCommunityScreen({
    super.key,
    required this.eventId,
    required this.eventTitle,
    this.initialMemberCount,
  });

  @override
  ConsumerState<EventCommunityScreen> createState() => _EventCommunityScreenState();
}

class _EventCommunityScreenState extends ConsumerState<EventCommunityScreen> {
  final TextEditingController _messageController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  final FocusNode _focusNode = FocusNode();
  
  int _memberCount = 0;
  bool _isLoading = true;
  bool _isSending = false;
  String? _chatRoomId;
  String? _currentUserId;
  String? _currentUserName;
  String? _currentUserAvatar;
  
  final List<ChatMessage> _messages = [];
  final SocketService _socketService = SocketService();
  final MessageService _messageService = MessageService();
  final CommunityService _communityService = CommunityService();
  
  Timer? _typingTimer;
  final Map<String, TypingUser> _typingUsers = <String, TypingUser>{};

  @override
  void initState() {
    super.initState();
    _memberCount = widget.initialMemberCount ?? 0;
    _initializeChat();
    
    _focusNode.addListener(() {
      if (_focusNode.hasFocus) {
        Future.delayed(const Duration(milliseconds: 300), () {
          _scrollToBottom();
        });
      }
    });
    
    _messageController.addListener(_onMessageTextChanged);
  }
  
  @override
  void dispose() {
    _messageController.dispose();
    _scrollController.dispose();
    _focusNode.dispose();
    _typingTimer?.cancel();
    _socketService.unsubscribe('chat:message');
    _socketService.unsubscribe('chat:typing');
    if (_chatRoomId != null) {
      _socketService.leaveChatRoom(_chatRoomId!);
    }
    super.dispose();
  }
  
  Future<void> _initializeChat() async {
    try {
      final authState = ref.read(authProvider);
      _currentUserId = authState.user?['id'] as String?;
      _currentUserName = authState.user?['name'] as String? ?? 'Unknown';
      _currentUserAvatar = authState.user?['avatar'] as String? ?? '';
      
      if (_currentUserId == null) {
        setState(() {
          _isLoading = false;
        });
        return;
      }
      
      _chatRoomId = await _messageService.getChatRoomId(widget.eventId);
      await _loadInitialMessages();
      
      final token = authState.accessToken;
      if (token != null) {
        _socketService.connect(token);
        await Future.delayed(const Duration(milliseconds: 500));
        
        if (_chatRoomId != null) {
          _socketService.joinChatRoom(_chatRoomId!);
        }
        
        _setupSocketListeners();
      }
      
      setState(() {
        _isLoading = false;
      });
    } catch (e) {
      print('Error initializing chat: $e');
      setState(() {
        _isLoading = false;
      });
    }
  }
  
  void _setupSocketListeners() {
    _socketService.subscribe('chat:message', (data) {
      if (data is Map<String, dynamic> && mounted) {
        final messageId = data['id'] as String? ?? '';
        final userId = data['userId'] as String? ?? '';
        final isMine = userId == _currentUserId;
        
        print('📨 Received chat:message - ID: $messageId, User: $userId, IsMine: $isMine');
        
        final existingIndex = _messages.indexWhere((m) => 
          m.id == messageId || (isMine && m.id.startsWith('temp_') && m.content == data['content'])
        );
        
        if (existingIndex != -1) {
          print('✅ Updating existing message at index $existingIndex');
          setState(() {
            _messages[existingIndex] = ChatMessage(
              id: messageId,
              userId: userId,
              userName: data['userName'] as String? ?? 'Unknown',
              userAvatar: data['userAvatar'] as String? ?? '',
              content: data['content'] as String? ?? '',
              timestamp: DateTime.tryParse(data['timestamp'] as String? ?? '') ?? DateTime.now(),
              isMine: isMine,
              status: MessageStatus.sent,
            );
          });
          
          // Transition to delivered after a short delay (simulating delivery confirmation)
          if (isMine) {
            Future.delayed(const Duration(milliseconds: 500), () {
              if (mounted) {
                final updatedIndex = _messages.indexWhere((m) => m.id == messageId);
                if (updatedIndex != -1) {
                  print('✅✅ Updating message to delivered status');
                  setState(() {
                    _messages[updatedIndex] = ChatMessage(
                      id: _messages[updatedIndex].id,
                      userId: _messages[updatedIndex].userId,
                      userName: _messages[updatedIndex].userName,
                      userAvatar: _messages[updatedIndex].userAvatar,
                      content: _messages[updatedIndex].content,
                      timestamp: _messages[updatedIndex].timestamp,
                      isMine: _messages[updatedIndex].isMine,
                      status: MessageStatus.delivered,
                    );
                  });
                }
              }
            });
          }
        } else {
          print('➕ Adding new message');
          final message = ChatMessage(
            id: messageId,
            userId: userId,
            userName: data['userName'] as String? ?? 'Unknown',
            userAvatar: data['userAvatar'] as String? ?? '',
            content: data['content'] as String? ?? '',
            timestamp: DateTime.tryParse(data['timestamp'] as String? ?? '') ?? DateTime.now(),
            isMine: isMine,
            status: MessageStatus.sent,
          );
          
          setState(() {
            _messages.add(message);
          });
          
          // Transition to delivered after a short delay (simulating delivery confirmation)
          if (isMine) {
            Future.delayed(const Duration(milliseconds: 500), () {
              if (mounted) {
                final updatedIndex = _messages.indexWhere((m) => m.id == messageId);
                if (updatedIndex != -1) {
                  print('✅✅ Updating new message to delivered status');
                  setState(() {
                    _messages[updatedIndex] = ChatMessage(
                      id: _messages[updatedIndex].id,
                      userId: _messages[updatedIndex].userId,
                      userName: _messages[updatedIndex].userName,
                      userAvatar: _messages[updatedIndex].userAvatar,
                      content: _messages[updatedIndex].content,
                      timestamp: _messages[updatedIndex].timestamp,
                      isMine: _messages[updatedIndex].isMine,
                      status: MessageStatus.delivered,
                    );
                  });
                }
              }
            });
          }
        }
        
        _scrollToBottom();
      }
    });
    
    // Listen for socket errors
    _socketService.subscribe('chat:error', (data) {
      if (data is Map<String, dynamic> && mounted) {
        final errorMessage = data['message'] as String? ?? 'An error occurred';
        print('❌ Socket error: $errorMessage');
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(errorMessage),
            backgroundColor: AppTheme.errorColor,
          ),
        );
      }
    });
    
    _socketService.subscribe('chat:typing', (data) {
      if (data is Map<String, dynamic> && mounted) {
        final userId = data['userId'] as String? ?? '';
        final userName = data['userName'] as String? ?? 'Someone';
        final isTyping = data['isTyping'] as bool? ?? false;
        
        if (userId == _currentUserId) return;
        
        setState(() {
          if (isTyping) {
            _typingUsers[userId] = TypingUser(
              userId: userId,
              userName: userName,
              timestamp: DateTime.now(),
            );
          } else {
            _typingUsers.remove(userId);
          }
        });
      }
    });
  }
  
  Future<void> _loadInitialMessages() async {
    if (_chatRoomId == null) return;
    
    try {
      final messagesData = await _messageService.getMessages(_chatRoomId!, limit: 50);
      final authState = ref.read(authProvider);
      final currentUserId = authState.user?['id'] as String?;
      
      setState(() {
        _messages.clear();
        _messages.addAll(messagesData.map((data) {
          final userId = data['user_id'] as String? ?? '';
          return ChatMessage(
            id: data['id'] as String? ?? '',
            userId: userId,
            userName: data['user_name'] as String? ?? 'Unknown',
            userAvatar: data['user_avatar'] as String? ?? '',
            content: data['content'] as String? ?? '',
            timestamp: DateTime.tryParse(data['created_at'] as String? ?? '') ?? DateTime.now(),
            isMine: userId == currentUserId,
            status: MessageStatus.sent,
          );
        }));
      });
      
      Future.delayed(const Duration(milliseconds: 100), () {
        _scrollToBottom();
      });
    } catch (e) {
      print('Error loading messages: $e');
    }
  }
  
  void _onMessageTextChanged() {
    if (_chatRoomId == null) return;
    
    final hasText = _messageController.text.trim().isNotEmpty;
    
    if (hasText) {
      _socketService.sendTypingIndicator(_chatRoomId!, true);
      _typingTimer?.cancel();
      _typingTimer = Timer(const Duration(seconds: 2), () {
        _socketService.sendTypingIndicator(_chatRoomId!, false);
      });
    } else {
      _typingTimer?.cancel();
      _socketService.sendTypingIndicator(_chatRoomId!, false);
    }
    
    setState(() {});
  }
  
  Future<void> _sendMessage() async {
    final messageText = _messageController.text.trim();
    if (messageText.isEmpty || _chatRoomId == null || _isSending) return;

    _socketService.sendTypingIndicator(_chatRoomId!, false);
    _typingTimer?.cancel();

    final optimisticMessage = ChatMessage(
      id: 'temp_${DateTime.now().millisecondsSinceEpoch}',
      userId: _currentUserId ?? '',
      userName: _currentUserName ?? 'Unknown',
      userAvatar: _currentUserAvatar ?? '',
      content: messageText,
      timestamp: DateTime.now(),
      isMine: true,
      status: MessageStatus.sending,
    );

    setState(() {
      _isSending = true;
      _messages.add(optimisticMessage);
    });

    _messageController.clear();
    
    Future.delayed(const Duration(milliseconds: 100), () {
      _scrollToBottom();
    });

    if (_socketService.isConnected) {
      try {
        print('📤 Sending message via socket - Room: $_chatRoomId, Content: $messageText');
        _socketService.sendMessage(_chatRoomId!, messageText);
        setState(() {
          _isSending = false;
        });
        // The socket listener will handle updating the message status
        // It will transition from sending -> sent -> delivered
        // Add a timeout fallback to HTTP if socket doesn't respond
        Future.delayed(const Duration(seconds: 3), () {
          if (mounted) {
            final tempMessageIndex = _messages.indexWhere((m) => 
              m.id == optimisticMessage.id && m.status == MessageStatus.sending
            );
            if (tempMessageIndex != -1) {
              print('⏱️ Socket timeout, falling back to HTTP');
              // Fallback to HTTP if socket doesn't respond
              _sendMessageViaHttp(optimisticMessage, messageText);
            }
          }
        });
        return;
      } catch (e) {
        print('❌ Error sending via socket: $e');
        // Fallback to HTTP on socket error
        _sendMessageViaHttp(optimisticMessage, messageText);
        return;
      }
    } else {
      print('⚠️ Socket not connected, using HTTP fallback');
    }

    _sendMessageViaHttp(optimisticMessage, messageText);
  }
  
  Future<void> _sendMessageViaHttp(ChatMessage optimisticMessage, String messageText) async {
    try {
      print('📡 Sending message via HTTP - Room: $_chatRoomId');
      final response = await _messageService.sendMessage(_chatRoomId!, messageText);
      final messageId = response['id'] as String? ?? optimisticMessage.id;
      
      print('✅ Message sent via HTTP - ID: $messageId');
      
      setState(() {
        _isSending = false;
        final index = _messages.indexWhere((m) => m.id == optimisticMessage.id);
        if (index != -1) {
          _messages[index] = ChatMessage(
            id: messageId,
            userId: optimisticMessage.userId,
            userName: optimisticMessage.userName,
            userAvatar: optimisticMessage.userAvatar,
            content: optimisticMessage.content,
            timestamp: DateTime.tryParse(response['created_at'] as String? ?? '') ?? optimisticMessage.timestamp,
            isMine: true,
            status: MessageStatus.sent,
          );
        }
      });
      
      // Transition to delivered after a short delay (simulating delivery confirmation)
      Future.delayed(const Duration(milliseconds: 500), () {
        if (mounted) {
          final updatedIndex = _messages.indexWhere((m) => m.id == messageId);
          if (updatedIndex != -1 && _messages[updatedIndex].status == MessageStatus.sent) {
            print('✅✅ Updating HTTP message to delivered status');
            setState(() {
              _messages[updatedIndex] = ChatMessage(
                id: _messages[updatedIndex].id,
                userId: _messages[updatedIndex].userId,
                userName: _messages[updatedIndex].userName,
                userAvatar: _messages[updatedIndex].userAvatar,
                content: _messages[updatedIndex].content,
                timestamp: _messages[updatedIndex].timestamp,
                isMine: _messages[updatedIndex].isMine,
                status: MessageStatus.delivered,
              );
            });
          }
        }
      });
    } catch (e) {
      print('❌ HTTP send error: $e');
      setState(() {
        _isSending = false;
        final index = _messages.indexWhere((m) => m.id == optimisticMessage.id);
        if (index != -1) {
          _messages[index] = ChatMessage(
            id: optimisticMessage.id,
            userId: optimisticMessage.userId,
            userName: optimisticMessage.userName,
            userAvatar: optimisticMessage.userAvatar,
            content: optimisticMessage.content,
            timestamp: optimisticMessage.timestamp,
            isMine: true,
            status: MessageStatus.failed,
          );
        }
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to send message: ${e.toString().replaceAll('Exception: ', '')}'),
            backgroundColor: AppTheme.errorColor,
            action: SnackBarAction(
              label: 'Retry',
              textColor: Colors.white,
              onPressed: () {
                _messageController.text = messageText;
                _sendMessage();
              },
            ),
          ),
        );
      }
    }
  }
  
  void _scrollToBottom() {
    if (_scrollController.hasClients) {
      _scrollController.animateTo(
        _scrollController.position.maxScrollExtent,
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeOut,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5F5F5),
      resizeToAvoidBottomInset: true,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: AppTheme.textPrimary),
          onPressed: () => Navigator.of(context).pop(),
        ),
        titleSpacing: 0,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Event Community',
              style: AppTheme.heading3.copyWith(
                color: AppTheme.textPrimary,
                fontWeight: FontWeight.bold,
                fontSize: 16,
              ),
            ),
            Text(
              _memberCount > 0
                  ? '$_memberCount ${_memberCount == 1 ? 'member' : 'members'}'
                  : 'Community',
              style: AppTheme.bodySmall.copyWith(
                color: AppTheme.textSecondary,
                fontSize: 12,
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            icon: Icon(
              Icons.group_rounded,
              color: AppTheme.primaryColor,
            ),
            onPressed: () {
              _showMemberInfo();
            },
          ),
        ],
      ),
      body: Column(
        children: [
          // Event Info Banner
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
            decoration: BoxDecoration(
              color: const Color(0xFFFFF8F5),
              border: Border(
                bottom: BorderSide(
                  color: AppTheme.borderColor.withOpacity(0.3),
                  width: 1,
                ),
              ),
            ),
            child: Row(
              children: [
                Icon(
                  Icons.event_rounded,
                  size: 18,
                  color: AppTheme.primaryColor,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    widget.eventTitle,
                    style: AppTheme.bodyMedium.copyWith(
                      color: AppTheme.textPrimary,
                      fontWeight: FontWeight.w600,
                      fontSize: 14,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
            ),
          ),
          
          // Messages List
          Expanded(
            child: _isLoading
                ? const Center(child: CircularProgressIndicator())
                : _messages.isEmpty && _typingUsers.isEmpty
                    ? _buildEmptyState()
                    : _buildMessagesList(),
          ),
          
          // Typing Indicator
          if (_typingUsers.isNotEmpty) _buildTypingIndicator(),
          
          // Message Input
          _buildMessageInput(),
        ],
      ),
    );
  }

  Widget _buildMessagesList() {
    return ListView.builder(
      controller: _scrollController,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      itemCount: _messages.length,
      itemBuilder: (context, index) {
        final message = _messages[index];
        final previousMessage = index > 0 ? _messages[index - 1] : null;
        final nextMessage = index < _messages.length - 1 ? _messages[index + 1] : null;
        
        final showAvatar = previousMessage == null ||
            previousMessage.userId != message.userId ||
            message.timestamp.difference(previousMessage.timestamp).inMinutes > 5;
        
        return _buildMessageBubble(
          message: message,
          showAvatar: showAvatar,
          isLastInGroup: nextMessage == null || 
              nextMessage.userId != message.userId ||
              nextMessage.timestamp.difference(message.timestamp).inMinutes > 5,
        );
      },
    );
  }

  Widget _buildMessageBubble({
    required ChatMessage message,
    required bool showAvatar,
    required bool isLastInGroup,
  }) {
    if (message.isMine) {
      return _buildSentMessage(message, isLastInGroup);
    } else {
      return _buildReceivedMessage(message, showAvatar, isLastInGroup);
    }
  }

  Widget _buildSentMessage(ChatMessage message, bool isLastInGroup) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.end,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Flexible(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color: AppTheme.primaryColor,
                borderRadius: BorderRadius.only(
                  topLeft: const Radius.circular(18),
                  topRight: const Radius.circular(18),
                  bottomLeft: const Radius.circular(18),
                  bottomRight: isLastInGroup ? const Radius.circular(18) : const Radius.circular(4),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(
                    message.content,
                    style: AppTheme.bodyMedium.copyWith(
                      color: Colors.white,
                      fontSize: 15,
                      height: 1.4,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        _formatTime(message.timestamp),
                        style: AppTheme.bodySmall.copyWith(
                          color: Colors.white.withOpacity(0.7),
                          fontSize: 11,
                        ),
                      ),
                      const SizedBox(width: 4),
                      if (message.status == MessageStatus.sending)
                        Icon(
                          Icons.access_time,
                          size: 12,
                          color: Colors.white.withOpacity(0.7),
                        )
                      else if (message.status == MessageStatus.sent)
                        Icon(
                          Icons.done,
                          size: 12,
                          color: Colors.white.withOpacity(0.7),
                        )
                      else if (message.status == MessageStatus.delivered)
                        Icon(
                          Icons.done_all,
                          size: 12,
                          color: Colors.white.withOpacity(0.7),
                        )
                      else if (message.status == MessageStatus.failed)
                        Icon(
                          Icons.error_outline,
                          size: 12,
                          color: Colors.white.withOpacity(0.7),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(width: 8),
        ],
      ),
    );
  }

  Widget _buildReceivedMessage(ChatMessage message, bool showAvatar, bool isLastInGroup) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          if (showAvatar)
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: buildAvatar(
                imageUrl: message.userAvatar,
                name: message.userName,
                size: 32,
              ),
            )
          else
            const SizedBox(width: 32),
          const SizedBox(width: 8),
          Flexible(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (showAvatar)
                  Padding(
                    padding: const EdgeInsets.only(left: 4, bottom: 4),
                    child: Text(
                      message.userName,
                      style: AppTheme.bodySmall.copyWith(
                        color: AppTheme.textSecondary,
                        fontWeight: FontWeight.w600,
                        fontSize: 12,
                      ),
                    ),
                  ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.only(
                      topLeft: const Radius.circular(18),
                      topRight: const Radius.circular(18),
                      bottomLeft: isLastInGroup ? const Radius.circular(18) : const Radius.circular(4),
                      bottomRight: const Radius.circular(18),
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        message.content,
                        style: AppTheme.bodyMedium.copyWith(
                          color: AppTheme.textPrimary,
                          fontSize: 15,
                          height: 1.4,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        _formatTime(message.timestamp),
                        style: AppTheme.bodySmall.copyWith(
                          color: AppTheme.textSecondary.withOpacity(0.6),
                          fontSize: 11,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTypingIndicator() {
    final typingList = _typingUsers.values.toList();
    if (typingList.isEmpty) return const SizedBox.shrink();
    
    final names = typingList.map((u) => u.userName).join(', ');
    final text = typingList.length == 1 
        ? '$names is typing...'
        : '${typingList.length} people are typing...';
    
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Row(
        children: [
          SizedBox(
            width: 16,
            height: 16,
            child: CircularProgressIndicator(
              strokeWidth: 2,
              valueColor: AlwaysStoppedAnimation<Color>(AppTheme.primaryColor),
            ),
          ),
          const SizedBox(width: 8),
          Text(
            text,
            style: AppTheme.bodySmall.copyWith(
              color: AppTheme.textSecondary,
              fontStyle: FontStyle.italic,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildEmptyState() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.chat_bubble_outline,
            size: 64,
            color: AppTheme.textSecondary.withOpacity(0.5),
          ),
          const SizedBox(height: 16),
          Text(
            'No messages yet',
            style: AppTheme.bodyLarge.copyWith(
              color: AppTheme.textSecondary,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Start the conversation!',
            style: AppTheme.bodySmall.copyWith(
              color: AppTheme.textSecondary.withOpacity(0.7),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMessageInput() {
    final hasText = _messageController.text.trim().isNotEmpty;
    final bottomInset = MediaQuery.of(context).viewInsets.bottom;
    
    return Container(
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
        top: false,
        bottom: bottomInset == 0, // Only use SafeArea bottom padding when keyboard is hidden
        child: Padding(
          padding: EdgeInsets.only(
            left: 16,
            right: 16,
            top: 8,
            bottom: bottomInset > 0 ? bottomInset : 8,
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Flexible(
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(24),
                  child: TextField(
                    controller: _messageController,
                    focusNode: _focusNode,
                    maxLines: 5,
                    minLines: 1,
                    textInputAction: TextInputAction.send,
                    keyboardType: TextInputType.multiline,
                    enabled: !_isSending,
                    style: AppTheme.bodyMedium.copyWith(
                      fontSize: 15,
                      height: 1.4,
                    ),
                    decoration: InputDecoration(
                      hintText: 'Type your reply...',
                      hintStyle: AppTheme.bodyMedium.copyWith(
                        color: AppTheme.textSecondary.withOpacity(0.5),
                        fontSize: 15,
                      ),
                      border: InputBorder.none,
                      enabledBorder: InputBorder.none,
                      focusedBorder: InputBorder.none,
                      disabledBorder: InputBorder.none,
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 12,
                      ),
                      filled: true,
                      fillColor: const Color(0xFFF5F5F5),
                    ),
                    cursorColor: AppTheme.primaryColor,
                    onChanged: (value) {
                      setState(() {});
                    },
                    onSubmitted: (_) {
                      if (hasText && !_isSending) {
                        _sendMessage();
                      }
                    },
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: IconButton(
                  constraints: const BoxConstraints(
                    minWidth: 48,
                    minHeight: 48,
                  ),
                  padding: EdgeInsets.zero,
                  onPressed: _isSending || !hasText ? null : _sendMessage,
                  icon: _isSending
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : Icon(
                          Icons.send,
                          color: hasText ? AppTheme.primaryColor : AppTheme.textSecondary.withOpacity(0.3),
                        ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  String _formatTime(DateTime timestamp) {
    return DateFormat('h:mm a').format(timestamp);
  }

  void _showMemberInfo() {
    if (_chatRoomId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Chat room not available')),
      );
      return;
    }

    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (context) => _MembersBottomSheet(
        chatRoomId: _chatRoomId!,
        memberCount: _memberCount,
        communityService: _communityService,
      ),
    );
  }
}

class ChatMessage {
  final String id;
  final String userId;
  final String userName;
  final String userAvatar;
  final String content;
  final DateTime timestamp;
  final bool isMine;
  final MessageStatus status;

  ChatMessage({
    required this.id,
    required this.userId,
    required this.userName,
    required this.userAvatar,
    required this.content,
    required this.timestamp,
    required this.isMine,
    required this.status,
  });
}

enum MessageStatus {
  sending,
  sent,
  delivered,
  failed,
}

class TypingUser {
  final String userId;
  final String userName;
  final DateTime timestamp;

  TypingUser({
    required this.userId,
    required this.userName,
    required this.timestamp,
  });
}

class _MembersBottomSheet extends StatefulWidget {
  final String chatRoomId;
  final int memberCount;
  final CommunityService communityService;

  const _MembersBottomSheet({
    required this.chatRoomId,
    required this.memberCount,
    required this.communityService,
  });

  @override
  State<_MembersBottomSheet> createState() => _MembersBottomSheetState();
}

class _MembersBottomSheetState extends State<_MembersBottomSheet> {
  List<Map<String, dynamic>> _members = [];
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadMembers();
  }

  Future<void> _loadMembers() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final response = await widget.communityService.getChatRoomMembers(widget.chatRoomId);
      final membersData = response['members'] as List<dynamic>;
      
      setState(() {
        _members = membersData.map((item) => item as Map<String, dynamic>).toList();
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
      height: MediaQuery.of(context).size.height * 0.8,
      decoration: BoxDecoration(
        color: const Color(0xFFFDFDFE),
        borderRadius: const BorderRadius.only(
          topLeft: Radius.circular(24),
          topRight: Radius.circular(24),
        ),
      ),
      child: Column(
        children: [
          // Handle bar
          Container(
            margin: const EdgeInsets.only(top: 12),
            width: 40,
            height: 4,
            decoration: BoxDecoration(
              color: AppTheme.borderColor,
              borderRadius: BorderRadius.circular(2),
            ),
          ),
          // Header
          Padding(
            padding: const EdgeInsets.all(24),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Members',
                  style: AppTheme.heading2.copyWith(
                    fontWeight: FontWeight.bold,
                  ),
                ),
                Text(
                  '${widget.memberCount} ${widget.memberCount == 1 ? 'member' : 'members'}',
                  style: AppTheme.bodyMedium.copyWith(
                    color: AppTheme.textSecondary,
                  ),
                ),
              ],
            ),
          ),
          // Members List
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
                              size: 48,
                              color: AppTheme.errorColor,
                            ),
                            const SizedBox(height: 16),
                            Text(
                              'Failed to load members',
                              style: AppTheme.bodyMedium.copyWith(
                                color: AppTheme.textSecondary,
                              ),
                            ),
                            const SizedBox(height: 8),
                            TextButton(
                              onPressed: _loadMembers,
                              child: const Text('Retry'),
                            ),
                          ],
                        ),
                      )
                    : _members.isEmpty
                        ? Center(
                            child: Text(
                              'No members found',
                              style: AppTheme.bodyMedium.copyWith(
                                color: AppTheme.textSecondary,
                              ),
                            ),
                          )
                        : RefreshIndicator(
                            onRefresh: _loadMembers,
                            child: ListView.builder(
                              padding: const EdgeInsets.symmetric(horizontal: 16),
                              itemCount: _members.length,
                              itemBuilder: (context, index) {
                                final member = _members[index];
                                return _buildMemberCard(member);
                              },
                            ),
                          ),
          ),
        ],
      ),
    );
  }

  Widget _buildMemberCard(Map<String, dynamic> member) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: AppTheme.borderColor.withOpacity(0.5),
          width: 1,
        ),
      ),
      child: Row(
        children: [
          // Avatar
          buildAvatar(
            imageUrl: member['avatar'] as String? ?? '',
            name: member['name'] as String? ?? 'User',
            size: 50,
          ),
          const SizedBox(width: 16),
          // Member Info
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  member['name'] as String? ?? 'Unknown',
                  style: AppTheme.bodyLarge.copyWith(
                    fontWeight: FontWeight.w600,
                    color: AppTheme.textPrimary,
                  ),
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    Icon(
                      Icons.location_on,
                      size: 16,
                      color: AppTheme.textSecondary,
                    ),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text(
                        member['location'] as String? ?? 'Location not available',
                        style: AppTheme.bodySmall.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
