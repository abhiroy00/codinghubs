# Coding Hub Learn Mobile

The Android and iOS app uses Expo, Expo Router, React Native, TypeScript and TanStack Query. It uses the same Django API and student account as the web portal.

From this directory, install the locked dependencies and start Metro.

```powershell
npm ci
npm start
```

The default API base is `https://codinghubs.in/api`. For development, copy `.env.example` to `.env.local` and set `EXPO_PUBLIC_API_BASE_URL` to the address the device can reach. A physical phone needs the computer's LAN address. The Android emulator can use `http://10.0.2.2:8000/api` for a local Django server. Production targets use HTTPS.

Run `npm run typecheck`, `npm run bundle:android` and `npm run bundle:ios` to verify the source and platform bundles. Use Expo Go or a development build on each platform to exercise secure token storage, video, and reminder permissions on the device.

See the [mobile pilot guide](../docs/coding-hub-learn-mobile.md) and [AGENTS.md](../AGENTS.md).

The Career profile screen uses `expo-image-picker` (photo library only; camera and microphone permissions are removed) and `expo-document-picker`. Expo Go includes both. Rebuild development and store builds after pulling these dependencies.
