# How to Check the IP Address Used by the Mobile App

## 🔍 Method 1: Check App Logs (Easiest)

When you run the app, it automatically prints the API URL in the console/logs.

### Flutter Console Output
When the app starts, you'll see output like:

```
═══════════════════════════════════════════════════════════
🤖 DEBUG MODE (Android Emulator)
🌐 Base URL: http://10.0.2.2:8000
🔗 API Base URL: http://10.0.2.2:8000/api/v1
💡 Note: 10.0.2.2 maps to your computer's localhost
═══════════════════════════════════════════════════════════
```

Or for iOS Simulator:
```
═══════════════════════════════════════════════════════════
🍎 DEBUG MODE (iOS Simulator)
🌐 Base URL: http://localhost:8000
🔗 API Base URL: http://localhost:8000/api/v1
═══════════════════════════════════════════════════════════
```

### Where to See Logs:
- **VS Code:** Check the Debug Console or Terminal
- **Android Studio:** Check the Logcat window
- **Command Line:** The terminal where you ran `flutter run`

## 🔍 Method 2: Check API Request Logs

Every API request also logs the full URL:

```
🌐 API Request: POST http://10.0.2.2:8000/api/v1/auth/login
```

Look for these logs in your console when making API calls.

## 📱 Method 3: Find Your Computer's IP Address (For Physical Device)

If you're testing on a **physical device**, you need your computer's IP address on the local network.

### Windows:
```powershell
ipconfig
```

Look for **IPv4 Address** under your active network adapter (usually Wi-Fi or Ethernet):
```
Wireless LAN adapter Wi-Fi:
   IPv4 Address. . . . . . . . . . . . : 192.168.1.100
```

### Mac/Linux:
```bash
ifconfig
# or
ip addr
```

Look for `inet` address (usually starts with `192.168.` or `10.`):
```
en0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	inet 192.168.1.100 netmask 0xffffff00 broadcast 192.168.1.255
```

### Quick PowerShell Command (Windows):
```powershell
(Get-NetIPAddress -AddressFamily IPv4 | Where-Object {$_.InterfaceAlias -like "*Wi-Fi*" -or $_.InterfaceAlias -like "*Ethernet*"}).IPAddress
```

## 🧪 Method 4: Test Connection Directly

You can test if the app can reach your backend:

### From Android Emulator:
```bash
# The emulator uses 10.0.2.2 to access your computer
curl http://10.0.2.2:8000/api/health
```

### From iOS Simulator:
```bash
# Simulator can use localhost directly
curl http://localhost:8000/api/health
```

### From Physical Device:
```bash
# Use your computer's IP address
curl http://YOUR_IP:8000/api/health
```

## 📋 Summary of URLs by Platform

| Platform | Base URL | API Base URL |
|----------|----------|--------------|
| **Android Emulator** | `http://10.0.2.2:8000` | `http://10.0.2.2:8000/api/v1` |
| **iOS Simulator** | `http://localhost:8000` | `http://localhost:8000/api/v1` |
| **Physical Device** | `http://YOUR_IP:8000` | `http://YOUR_IP:8000/api/v1` |

## 🔧 Running on Physical Device

1. **Find your IP:**
   ```powershell
   ipconfig
   # Look for IPv4 Address (e.g., 192.168.1.100)
   ```

2. **Run Flutter with IP:**
   ```bash
   flutter run --dart-define=USE_PHYSICAL_DEVICE=true --dart-define=PHYSICAL_DEVICE_IP=192.168.1.100 --dart-define=LOCAL_BACKEND_PORT=8000
   ```

3. **Check logs** - You should see:
   ```
   📱 DEBUG MODE (Physical Device)
   🌐 Base URL: http://192.168.1.100:8000
   🔗 API Base URL: http://192.168.1.100:8000/api/v1
   ```

## ⚠️ Troubleshooting

### Can't connect from physical device?
1. **Check firewall:** Make sure Windows Firewall allows connections on port 8000
2. **Check network:** Device and computer must be on the same Wi-Fi network
3. **Check Laravel:** Make sure Laravel is running: `php artisan serve --host=0.0.0.0`
   - The `--host=0.0.0.0` flag allows connections from other devices on the network

### Laravel not accessible from network?
Run Laravel with:
```bash
php artisan serve --host=0.0.0.0 --port=8000
```

This allows connections from other devices on your local network.

## 🎯 Quick Check Commands

### Check what URL the app is using:
Look for this in your Flutter console when app starts:
```
🔧 apiClientProvider: baseUrl=..., apiBaseUrl=...
🔧 ApiClient initialized with baseUrl: ...
```

### Test if backend is reachable:
```bash
# From your computer
curl http://localhost:8000/api/health

# Should return: {"status":"ok","timestamp":"..."}
```
