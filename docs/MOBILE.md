# Running the app on a phone

How to run the Expo app on a real phone against the services on your laptop, and a checklist for trying the sign-in
work by hand. Commands run from the repo root unless a step says otherwise.

> **Only on a network you trust.** This setup makes local Supabase (Docker publishes it on every address) and the API
> (`--host 0.0.0.0`) reachable by every device on the same network, not just your phone. The local stack has default
> credentials, no TLS and no rate limiting, and Supabase says it must never be exposed to outside traffic
> ([local development workflow](https://supabase.com/docs/guides/local-development/cli-workflows)). On an untrusted
> network, Supabase's advice is to bind the stack to `127.0.0.1` only
> ([local development overview](https://supabase.com/docs/guides/local-development)), which also shuts the phone out. So
> on a café, campus or other shared network, don't test on the phone: use a network you control, such as your home
> Wi-Fi.

## Last run on a device

The phone checklist below **passed on 2026-12-21**: every step of it, including the optional "refused" case in the
airplane-mode section.

- **Tested:** an iPhone, Expo Go for SDK 58, local Supabase, a home Wi-Fi network.
- **Not tested:** the crash on a missing `apps/mobile/.env` on a phone (section 3 says what to expect, from the web
  build only), a production build, and Android.

The run also changed this guide: the SQL, the Expo account, the network check and the airplane-mode steps were fixed
from what it showed.

## What you need

- The phone and the laptop on the same Wi-Fi network, and one that lets devices talk to each other. Guest networks often
  don't: see [the check in step 1](#check-that-the-phone-can-reach-metro).
- Expo Go on the phone. For installing it, follow Expo's
  [Set up your environment](https://docs.expo.dev/get-started/set-up-your-environment/) page and pick your device
  there. On 2026-12-21 its iPhone steps were: an active Apple Developer Program membership, `npx eas-cli@latest go` to
  build Expo Go, then installing it through TestFlight. The page doesn't say whether the App Store version of Expo Go
  opens SDK 58 projects, so this guide doesn't claim it does.
- **A free Expo account, signed in on both sides (iPhone only).** Expo Go on a physical iPhone opens a project from your
  development server only when Expo CLI on the laptop and Expo Go on the phone are signed in to the same Expo account
  ([Expo's explanation](https://docs.expo.dev/troubleshooting/expo-go-sign-in-required/)). Create one at
  [expo.dev/signup](https://expo.dev/signup) if you need to, then:
  - On the laptop: `npx expo login`. To check which account it uses: `npx expo whoami`.
  - On the phone: open Expo Go, tap the account icon in the top-right corner of the home tab, and sign in with the same
    account.

  Without it, Expo Go shows "You need to be signed in to Expo Go and Expo CLI to open your project", or a variant that
  names the account that is missing or doesn't match. Expo CLI prints nothing about it, so the terminal looks fine. Tap
  **Try Again** after signing in. If you sign in to a different account on the laptop, restart Metro. Android devices
  and simulators aren't affected.
- Docker running on the laptop, for local Supabase.

## 1. Start the services

```bash
npx supabase start
```

```bash
uv --directory services/api run fastapi dev app/main.py --host 0.0.0.0
```

```bash
npm --prefix apps/mobile start
```

Scan the QR code with the phone's camera (iOS) or with Expo Go (Android). Metro also prints the address it announces,
on a line like this:

```text
› Metro: exp://192.168.1.20:8081
```

### Check that the phone can reach Metro

Being on the same Wi-Fi name, even in the same address range, doesn't prove the network lets the two devices talk. On a
guest network, the phone got "Safari couldn't connect" to Metro while `curl` on the laptop worked. Before blaming the
app, open this in **Safari on the phone**, with the address from the `Metro:` line:

```text
http://192.168.1.20:8081/status
```

You should see `packager-status:running`. Safari may offer to download a file instead of showing the text. That also
means it worked. If it can't connect, the network is blocking the phone: switch to a network you control (see the
warning at the top). `npx expo start --tunnel` doesn't help here, because the tunnel only reaches Metro, not Supabase or
the API ([section 2](#2-the-env-files)).

### When the laptop's address changes

The laptop gets a different address when it joins another network. Metro announces the address it had when it started,
and the app uses that address to find Supabase and the API. So after any change of network, stop Metro and start it
again with `--clear`, then check that the `Metro:` line shows the new address:

```bash
npm --prefix apps/mobile start -- --clear
```

**Why `--host 0.0.0.0` for the API.** `fastapi dev` listens on `127.0.0.1` by default, which accepts connections from
the laptop only. `0.0.0.0` accepts them from the network too, so the phone can reach it. Local Supabase needs nothing
extra: Docker publishes it on every address (`0.0.0.0:54321`). The first time, macOS may ask whether Python or Node may
accept incoming connections. Allow it, or the phone gets no answer.

When you are done, stop everything: see the last step of [the checklist](#4-phone-checklist).

## 2. The `.env` files

### `apps/mobile/.env`

```bash
cp apps/mobile/.env.example apps/mobile/.env
```

Fill in `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` with the publishable key that `npx supabase status` prints. **Leave both
URLs as `http://127.0.0.1:…`.**

On a phone, `127.0.0.1` means the phone itself, not your laptop. You don't have to type your laptop's address, because
`src/lib/config.ts` swaps it in. In a development build it replaces a `127.0.0.1` or `localhost` host with the address
Metro reports for the laptop, such as `192.168.1.20`, and keeps the port and path. It does that only when Metro's
address is an IPv4 address, which is the default LAN mode.

The swap does not happen with `npx expo start --tunnel` (Metro's address is then a domain name, and the tunnel only
reaches Metro, not Supabase or the API), or in a production build. If you ever need the addresses by hand, find the
laptop's address with `ipconfig getifaddr en0` and write it in:

```text
EXPO_PUBLIC_SUPABASE_URL=http://192.168.1.20:54321
EXPO_PUBLIC_API_URL=http://192.168.1.20:8000
```

Expo copies these values into the bundle when it builds it, so after changing `.env` restart with
`npm --prefix apps/mobile start -- --clear`.

### `services/api/.env`

```bash
cp services/api/.env.example services/api/.env
```

**Keep `SUPABASE_URL=http://127.0.0.1:54321` here, even though the phone reaches Supabase at the LAN address.** The
API compares each token's issuer with this URL, and local Supabase always writes its own configured address as the
issuer. A user who signed up through `http://192.168.87.214:54321` still got a token with
`iss: http://127.0.0.1:54321/auth/v1` (checked on 2026-11-25). Changing this value to the LAN address would make every
token fail with `invalid_token`.

## 3. When `apps/mobile/.env` is missing

The app reads its configuration the first time it needs Supabase, which is right after the first screen renders. With
a variable missing, `getConfig()` throws a `ConfigError` that names it and never prints a value:

```text
ConfigError: EXPO_PUBLIC_SUPABASE_URL is not set. Copy apps/mobile/.env.example to apps/mobile/.env.
```

What you see:

- **In a web browser** (checked): a blank white page. The error appears only in the browser's developer console.
- **On a phone in development** (not yet checked on a device): React Native's red error screen with the same message,
  and the same error in the terminal running Metro.
- **In a production build:** the app would close on start. Builds for the stores come in Phase 4.

The same error appears, with its own message, if the key is a secret key (`sb_secret_…`). Secret keys must never ship
inside the app.

To see it on purpose:

```bash
mv apps/mobile/.env apps/mobile/.env.off
```

```bash
npm --prefix apps/mobile start -- --clear
```

Open the app, read the error, then put the file back and restart with `--clear` again:

```bash
mv apps/mobile/.env.off apps/mobile/.env
```

## 4. Phone checklist

Steps 1 to 8 quote the English screen text, so they assume the phone is set to English. Step 9 switches the language.

Use a fresh, made-up address for each sign-up, such as `victor+1@example.com`. Local Supabase sends no real email:
every message lands in Mailpit, at <http://127.0.0.1:54324> on the laptop. Locally, email confirmation is off, so a
sign-up signs you in straight away. Step 3 turns it on for a while.

1. **Signed out.** Open the app. You see the **Sign in** screen.
2. **Sign up.** Tap **New here? Create an account**. Try the password `abc` first: you see "That password is too weak.
   Use at least 6 characters." Then use a 6+ character password. You land on the home screen.
3. **The check-email screen.** In `supabase/config.toml`, under `[auth.email]`, set `enable_confirmations = true`, then
   restart Supabase:

   ```bash
   npx supabase stop && npx supabase start
   ```

   Sign out, sign up with a new address, and you see **Check your email**, naming the address. Try signing in with it
   now: you see "Confirm your email first. The link is in your inbox." Open Mailpit on the laptop, open the message
   and click the link. The page it ends on (`http://127.0.0.1:3000`) shows nothing, which is expected: the address is
   confirmed anyway. Sign in on the phone, and you land on the home screen. Then undo the change and restart Supabase:

   ```bash
   git checkout supabase/config.toml && npx supabase stop && npx supabase start
   ```

4. **Home shows the ID.** The home screen shows "Hello, treino-tracker", today's date and "Your account id: …" with a
   UUID. In Supabase Studio (<http://127.0.0.1:54323>), Authentication → Users shows the same ID for that email.
5. **Sign out.** Tap **Sign out**. You are back on **Sign in**. Close the app completely and open it again: still
   signed out.
6. **Sign in.** A wrong password shows "That email and password don't match. Check them and try again." The right one
   takes you home. Close the app completely and open it: you go straight to home, with no sign-in screen flashing past
   (the splash screen stays up until the stored session has loaded).
7. **No network.** Sign out. Turn on airplane mode, and **check that Wi-Fi is off too** (an iPhone keeps Wi-Fi on in
   airplane mode if you used it there before). Try to sign in. You see "We can't reach the server. Check your connection
   and try again." Turn the network back on.
8. **Airplane mode during a token refresh must not sign you out.** Follow [the section below](#airplane-mode-during-a-token-refresh).
9. **Language.** The app picks its language from the phone's language when it starts.
   - iPhone: Settings → General → Language & Region → iPhone Language → Português (Brasil).
   - Android: Settings → System → Languages → put Português (Brasil) first.

   Close Expo Go completely and open the project again. You see **Entrar**, **Novo por aqui? Crie sua conta**, and on
   home **Olá, treino-tracker**, "O ID da sua conta: …" and **Sair**. Switch back to English the same way and check
   that the English text returns.

10. **Clean up.** Stop the API and Metro with Ctrl+C in their terminals, then stop Supabase, which frees its containers
    and closes the ports the other devices on the network could reach:

    ```bash
    npx supabase stop
    ```

If anything differs, note the step, what you saw and the time. For auth problems, `docker logs supabase_auth_treino-tracker-v2`
shows what Supabase Auth did.

## Airplane mode during a token refresh

### What this tests, and what it can't

An access token lasts an hour. supabase-js refreshes it on a timer while the app is in the foreground (the app starts
and stops the timer with the app state). The timer checks every 30 seconds and refreshes once less than 90 seconds are
left.

This walk-through exercises **two paths**:

- **supabase-js's own refresh timer** failing because there is no network. The library keeps the stored session after
  a network failure, so the app must stay signed in.
- **Reading the access token** (`getAccessToken`) after the token has expired with no network, when the app comes
  back to the foreground and refetches the home data. The library tries to refresh first and can't.

A refetch with a token that is **still valid** doesn't touch the refresh at all: the request just can't reach our API,
which is a plain network error. Only the expired-token case (step 6) reaches the refresh.

**By hand, this only proves that the session is kept.** The home screen shows the same message for every error (a known
gap in the [roadmap](ROADMAP.md)), so the screen can't tell you that the failure was reported as `network_error`. That
part is covered by one automated test: `session.test.tsx`, "reports a failed refresh that could not reach Supabase as a
network error, not as signed out". No test yet checks that the API client passes that error on without signing out. It
does today, because it simply awaits `getAccessToken`, but nothing guards it: that test is a `TODO(victor)` in
`api-client.test.ts`.

It does **not** exercise the API client's own refresh, the one that runs when our API answers `token_expired` and the
refresh then can't reach Supabase (the `unavailable` result in [API_AUTH.md](API_AUTH.md#when-the-refresh-fails)). By
hand you can't make the API reachable while Supabase is not, because both run on the same laptop, and the app refreshes
ahead of expiry, so the API rarely sees an expired token at all. These are covered only by automated tests:

- that path: `api-client.test.ts`, the `token_expired` tests
- a 5xx from Supabase during a refresh, and the three refresh results: `session.test.tsx`, "tokens for the API client"
- the 15-second request timeout: `api-client.test.ts`, `timeout`

### When the home screen refetches

The home data is fetched when the screen opens, when the app becomes active again and the data is older than 60 seconds,
and when you tap **Try again**, which only appears after an error. There is no polling, and the app doesn't watch the
network state. So with the app left untouched, going offline shows nothing.

But anything that takes the app out of the active state and back counts as coming back (`src/lib/query/focus.ts`: only
`active` counts as focused). On an iPhone that includes opening and closing **Control Center**, which is how most people
switch airplane mode on. That is what happened on 2026-12-21: the "We couldn't load your account." message and
**Try again** appeared as soon as airplane mode was switched on through Control Center, with the ID still on screen and
no sign-in screen. Switching it off the same way refetched again, and the message cleared. That the cause is the
app-state change is my reading of the code, not something I measured. On Android the quick-settings panel may not change
the app state: if no message appears, send the app to the background and back instead.

### Steps

1. **Shorten the token lifetime.** In `supabase/config.toml`, under `[auth]`, change `jwt_expiry = 3600` to
   `jwt_expiry = 120`, then restart Supabase:

   ```bash
   npx supabase stop && npx supabase start
   ```

   A token now lasts 2 minutes, so the timer refreshes about 30 seconds after you sign in, and then every 30 seconds.
2. **Get a short token.** On the phone, sign out and sign in again (tokens issued before the change keep their hour).
   Home shows your ID.
3. **Watch refreshes happen.** In Supabase Studio, open the SQL editor and run this, with your email:

   ```sql
   select created_at, revoked
   from auth.refresh_tokens
   where user_id = (select id::text from auth.users where email = 'victor+1@example.com')
   order by created_at desc
   limit 5;
   ```

   The `::text` is needed: `auth.refresh_tokens.user_id` is text, `auth.users.id` is a UUID, and comparing them without
   it fails with "operator does not exist: character varying = uuid".

   Each refresh adds a row and revokes the previous one. Run it again after a minute: there are new rows, and exactly
   one has `revoked = false`.
4. **Stop the screen from locking.** Note your current setting first, so you can put it back.
   - iPhone: Settings → Display & Brightness → Auto-Lock → Never.
   - Android: Settings → Display → Screen timeout → the longest option (the menu names vary by maker).

   A locked screen takes the app out of the foreground, which stops the refresh timer, and the test would no longer
   exercise it.
5. **Go offline.** Open Control Center, turn on airplane mode, check that Wi-Fi is off too, and close Control Center.
   What you should see, and saw on 2026-12-21:
   - "We couldn't load your account." and **Try again** appear almost at once (see
     [why](#when-the-home-screen-refetches)). The refetch can't reach our API. The token is still valid, so no refresh
     is involved yet.
   - Your ID stays on screen under the message, and the sign-in screen never appears.
   - In Studio on the laptop, the query from step 3 gets no new rows while the phone is offline.
6. **Let the token expire while offline.** Keep the app in front, offline, for at least 3 minutes, longer than the
   token's lifetime. Then tap **Try again**. The refetch now needs a fresh token, which needs a refresh that can't reach
   Supabase. What you should see:
   - The message stays, and the ID stays on screen.
   - The sign-in screen never appears.

   **How long the message takes to settle**, from the code of the installed versions (supabase-js 2.119.0, TanStack
   Query 5.106.1), not measured on a device:
   - **The first try needs a refresh.** If no refresh has failed in the last 60 seconds, supabase-js keeps retrying it
     for close to 30 seconds (about 25 seconds if each offline request fails at once). If one failed less than 60
     seconds ago, supabase-js answers with that remembered failure straight away.
   - **The query then retries 3 times**, after 1, 2 and 4 seconds, and each retry gets the remembered failure at once.
   - **So expect roughly 7 to 35 seconds**, assuming the phone fails each offline request immediately, which is the
     usual airplane-mode behaviour. If the requests hang instead, each one waits for the phone's own network timeout,
     and nothing in supabase-js or in the app sets one for a refresh. If you are still waiting after 2 minutes, note it
     as a finding.
7. **Go back online.** Open Control Center, turn airplane mode off and Wi-Fi on. What was seen on 2026-12-21: the
   message cleared almost at once, without waiting and without tapping **Try again**, because switching back also
   brought the app to the foreground and the refetch succeeded. You were never asked to sign in, and the query from
   step 3 shows a new row once the refresh has gone through.

   What the code does, in case it doesn't clear: supabase-js remembers a failed refresh for 60 seconds (per refresh
   token) and answers with that failure instead of asking Supabase again. A refetch inside that window can therefore
   fail again, still without signing you out. If the message is still there, tap **Try again**, and if that fails, tap
   it again a little later.
8. **Fail condition.** If the sign-in screen appears at any point during steps 5 to 7, that is a bug. Note the time and
   save `docker logs supabase_auth_treino-tracker-v2`.
9. **Optional: the opposite case.** A refresh that Supabase *refuses* must sign you out. This needs the short token
   lifetime still on, so do it before step 11. With the phone online and the app on home, run this in Studio, with
   your ID (the one on the home screen):

   ```sql
   delete from auth.sessions where user_id = '<your id>';
   ```

   This one needs no cast: `auth.sessions.user_id` is a UUID. At the next refresh (within about a minute) Supabase
   refuses the refresh token, and the app goes to the sign-in screen by itself. That is what happened on 2026-12-21.
10. **Put auto-lock back** to the setting you noted in step 4.
11. **Restore the token lifetime**, and restart Supabase:

    ```bash
    git checkout supabase/config.toml && npx supabase stop && npx supabase start
    ```
