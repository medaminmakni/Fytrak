/*
 * Load `.env` before the config is evaluated.
 *
 * `eas.json`'s `env` block only reaches builds running on EAS servers. Local
 * commands that READ this config — `eas credentials`, `eas build` while it
 * resolves the project, `expo config` — get none of it, so the guard below
 * threw and every one of them failed with a message pointing at variables that
 * were already sitting in `.env`.
 *
 * `override: false` so a real environment variable always wins: an EAS build
 * supplies its own and must not be shadowed by a stale local file.
 */
require("dotenv").config({ override: false });

const appJson = require("./app.json");

module.exports = () => {
  const appID = process.env.EXPO_PUBLIC_FACEBOOK_APP_ID;
  const clientToken = process.env.EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN;

  if (!appID || !clientToken) {
    // Name WHERE to set them. The old message sent people to `.env`, which is
    // usually where they already were — the gap was that nothing loaded it.
    throw new Error(
      "Facebook native configuration is missing.\n" +
        "Set EXPO_PUBLIC_FACEBOOK_APP_ID and EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN in:\n" +
        "  • apps/mobile/.env            for local commands (eas credentials, expo config)\n" +
        "  • eas.json build.<profile>.env for builds running on EAS"
    );
  }

  return {
    ...appJson.expo,
    plugins: [
      ...appJson.expo.plugins,
      [
        "react-native-fbsdk-next",
        {
          appID,
          clientToken,
          displayName: "Fytrak",
          scheme: `fb${appID}`,
          isAutoInitEnabled: true,
          autoLogAppEventsEnabled: false,
          advertiserIDCollectionEnabled: false,
        },
      ],
    ],
  };
};
