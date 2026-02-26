import browser from "webextension-polyfill";
import { isManifestV3 } from "~/common/utils/mv3";
import type {
  LnurlAuthIdentity,
  MessageSettingsSet,
  SettingsStorage,
} from "~/types";

import state from "../../state";

function updateIdentityBadge(newSettings: SettingsStorage) {
  try {
    const identities: LnurlAuthIdentity[] | undefined =
      newSettings.lnurlAuthIdentities;
    const activeIdx: number = newSettings.lnurlAuthActiveIdentity ?? 0;
    if (identities?.length) {
      const active = identities[activeIdx] || identities[0];
      // Show a small colored dot badge — use "●" as badge text for non-default identity
      if (active.index === 0) {
        // Default identity: no badge
        const badgeApi = isManifestV3 ? browser.action : browser.browserAction;
        badgeApi.setBadgeText({ text: "" });
      } else {
        const badgeApi = isManifestV3 ? browser.action : browser.browserAction;
        // Show the identity number as badge
        badgeApi.setBadgeText({ text: `${active.index}` });
        badgeApi.setBadgeBackgroundColor({ color: active.color });
      }
    }
  } catch (e) {
    console.warn("Failed to update identity badge:", e);
  }
}

const set = async (message: MessageSettingsSet) => {
  const { settings } = state.getState();
  const { setting } = message.args;
  if (typeof setting === "object") {
    const newSettings = {
      ...settings,
      ...setting,
    };
    state.setState({
      settings: newSettings,
    });

    // make sure we immediately persist the new settings
    await state.getState().saveToStorage();

    // Update toolbar badge if identity changed
    if (
      "lnurlAuthActiveIdentity" in setting ||
      "lnurlAuthIdentities" in setting
    ) {
      updateIdentityBadge(newSettings);
    }

    return Promise.resolve({ data: newSettings });
  } else {
    return Promise.reject(new Error("Incorrect setting"));
  }
};

export default set;
