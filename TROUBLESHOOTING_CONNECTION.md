# Troubleshooting "No Route to Host" Error

## Current Status:
- ✅ IP Address: `192.168.0.179` (matches app config)
- ✅ Backend listening on port 3000
- ❌ App cannot connect

## Possible Issues & Solutions:

### 1. **Windows Firewall Blocking Connection**
Add a firewall rule to allow port 3000:

```powershell
netsh advfirewall firewall add rule name="Node.js Backend Port 3000" dir=in action=allow protocol=TCP localport=3000
```

Or manually:
- Open Windows Defender Firewall
- Click "Advanced settings"
- Click "Inbound Rules" → "New Rule"
- Select "Port" → TCP → Specific local ports: 3000
- Allow the connection
- Apply to all profiles

### 2. **App Needs Full Restart (Not Hot Reload)**
The IP address change requires a **full app restart**, not just hot reload:
- Stop the app completely
- Rebuild and run: `flutter run`
- Or uninstall and reinstall the app

### 3. **Phone and Computer Not on Same Network**
- Make sure your phone and computer are on the **same WiFi network**
- Check phone WiFi settings
- Try pinging from phone: Install a network tool app and ping `192.168.0.179`

### 4. **Test Connection from Phone Browser**
- On your phone, open a browser
- Go to: `http://192.168.0.179:3000/health`
- If this works, the network is fine - issue is with the app
- If this doesn't work, it's a network/firewall issue

### 5. **Try Using ngrok for Testing**
As a temporary workaround, you can use ngrok for the API too:
- Get your ngrok URL: `https://memorably-indocile-marilou.ngrok-free.dev`
- Update `baseUrl` in `app_constants.dart` to use the ngrok URL
- Note: This is slower but works for testing

### 6. **Check Backend is Actually Running**
- Verify backend logs show it's running
- Check if you can access `http://localhost:3000/health` from your computer

## Quick Test:
Run this on your computer to test if the backend is accessible:
```powershell
curl http://192.168.0.179:3000/health
```

If this works, the backend is fine - the issue is network/firewall between phone and computer.

