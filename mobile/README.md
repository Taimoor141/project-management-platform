# ProjectFlow Mobile

The Expo client connects to the existing ProjectFlow server and uses its authenticated APIs for workspaces, projects, tasks, approvals, team accounts, notifications, presence, and channel messaging. iOS and Android share the same application code.

## Local preview

1. Install a supported Node.js version (22.13+ on Node 22, 24.3+ on Node 24, or 26+) and dependencies:

   ```sh
   cd mobile
   npm install
   ```

2. Copy `.env.example` to `.env.local` and set `EXPO_PUBLIC_API_URL` to the server's reachable address. For a physical phone, use your computer's LAN IP (for example `http://192.168.1.10:3000`), not `localhost`. The phone and computer must be on the same network, and the server must listen on the LAN interface.

3. Start Expo Go preview:

   ```sh
   npm run start:lan
   ```

   Scan the terminal QR code with Expo Go. Expo Go supports the app's non-voice features; the native voice module is not part of Expo Go.

## Voice and device builds

Voice calls use `react-native-webrtc` and the existing ProjectFlow channel signaling API. A custom native development or release build is required to use the microphone and WebRTC. The project uses Expo SDK 58, React Native 0.88, and the WebRTC 124 / config plugin 15 line; the plugin declares support for Expo SDK 56 and newer.

```sh
npm run start:dev-client
npx eas-cli build --profile development --platform all
```

For store/internal release builds, configure `EXPO_PUBLIC_API_URL` as an EAS environment variable with the deployed HTTPS server URL, then use the `preview` or `production` profile:

```sh
npx eas-cli init
npx eas-cli build --profile production --platform all
```

EAS builds require an Expo account and signing credentials. No account, store listing, or signing credentials are included in this repository. Local HTTP cleartext is enabled only outside `APP_ENV=production`; production Android builds require HTTPS.

## Checks

```sh
npm run lint
npm run typecheck
npm run check:expo
npm run export:all
```

Native apps store the bearer session using Expo SecureStore. The browser preview uses session storage for the session and local storage for the appearance preference. Signing out clears the stored token. Never commit `.env.local` or production API credentials.
