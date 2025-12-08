import 'package:socket_io_client/socket_io_client.dart' as IO;
import '../constants/app_constants.dart';

class SocketService {
  IO.Socket? _socket;
  bool _isConnected = false;

  IO.Socket? get socket => _socket;
  bool get isConnected => _isConnected;

  void connect(String? token) {
    if (_socket != null && _isConnected) {
      print('Socket already connected');
      return;
    }

    _socket = IO.io(
      AppConstants.socketUrl,
      IO.OptionBuilder()
          .setTransports(['websocket'])
          .setAuth({'token': token})
          .enableAutoConnect()
          .build(),
    );

    _socket!.onConnect((_) {
      print('Socket connected');
      _isConnected = true;
    });

    _socket!.onDisconnect((_) {
      print('Socket disconnected');
      _isConnected = false;
    });

    _socket!.onError((error) {
      print('Socket error: $error');
      _isConnected = false;
    });

    _socket!.onConnectError((error) {
      print('Socket connection error: $error');
      _isConnected = false;
    });
  }

  void disconnect() {
    _socket?.disconnect();
    _socket = null;
    _isConnected = false;
  }

  void subscribe(String event, Function(dynamic) callback) {
    _socket?.on(event, callback);
  }

  void unsubscribe(String event) {
    _socket?.off(event);
  }

  void emit(String event, dynamic data) {
    if (_socket != null && _isConnected) {
      _socket!.emit(event, data);
    } else {
      print('Cannot emit: Socket not connected');
    }
  }

  // Chat room specific methods
  void joinChatRoom(String chatRoomId) {
    emit('chat:join', {'chatRoomId': chatRoomId});
  }

  void leaveChatRoom(String chatRoomId) {
    emit('chat:leave', {'chatRoomId': chatRoomId});
  }

  void sendMessage(String chatRoomId, String content, {String? type}) {
    emit('chat:message', {
      'chatRoomId': chatRoomId,
      'content': content,
      'type': type ?? 'text',
    });
  }

  void sendTypingIndicator(String chatRoomId, bool isTyping) {
    emit('chat:typing', {
      'chatRoomId': chatRoomId,
      'isTyping': isTyping,
    });
  }
}

