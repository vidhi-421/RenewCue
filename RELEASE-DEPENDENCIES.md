# Remaining release dependencies

The private HTTPS Site deployment succeeded on 13 December 2026. CueVoice billing follow-ups retain entered amounts, currencies, cycles and dates within the open conversation. Live provider speech and WhatsApp delivery remain unverified.

Required external actions
- Gnani dashboard must show current promotional balance and paid-overage status before enabling provider calls.
- Meta requires a valid replacement token stored securely, an approved reminder template with language/variables and confirmed billing implications before one test reminder.
- Supabase SMTP requires an authorized sender and SMTP credentials from a free provider account. Existing recovery requests returned HTTP 200, which does not prove delivery. The tested account was already confirmed.
- Google OAuth must allow the deployed Site origin and its /gmail-callback.html URL for hosted Gmail consent.

Android blocker
Java, adb and Gradle were not found on PATH. Android SDK and Android Studio were not found in standard installation locations. Capacitor dependencies and an Android project are absent. Install Android Studio with its bundled JDK, Android SDK platform/build tools and command-line tools, then select mutually compatible Capacitor versions. This is one toolchain prerequisite, not an APK artifact.

The intended native package should bundle dist assets, use a reviewed package identifier, support authenticated external-browser callbacks, declare microphone permission and use runtime permission handling. Native OAuth and recording implementation remains incomplete until the Android project is generated. No APK, checksum or download link exists.
