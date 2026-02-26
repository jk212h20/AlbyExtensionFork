import browser, { Runtime } from "webextension-polyfill";
import { isManifestV3 } from "~/common/utils/mv3";
import state from "../../state";
import { MessageSetIcon } from "~/types";

// Store all tabs with their respective icon
const tabIcons = new Map<number, string>();

// duplicate also in batteries/helper
enum ExtensionIcon {
  Default = "alby_icon_yellow",
  Tipping = "alby_icon_blue",
  Active = "alby_icon_green",
}

// Map identity colors to existing icon color sets
function getIconNameForColor(color: string): string {
  const c = color.toUpperCase();
  // Blue-ish colors
  if (c === "#3498DB" || c === "#00BCD4") return "alby_icon_blue";
  // Green-ish colors
  if (c === "#2ECC71") return "alby_icon_green";
  // Default to yellow for all others (yellow, orange, red, purple, pink, etc.)
  return "alby_icon_yellow";
}

// Get the icon name based on current active identity
function getIdentityIcon(): string {
  try {
    const settings = state.getState().settings;
    const identities = settings.lnurlAuthIdentities;
    const activeIdx = settings.lnurlAuthActiveIdentity ?? 0;
    if (identities?.length && identities[activeIdx]) {
      return getIconNameForColor(identities[activeIdx].color);
    }
  } catch {
    // fallback
  }
  return ExtensionIcon.Default;
}

const setIconMessageHandler = async (
  message: MessageSetIcon,
  sender: Runtime.MessageSender
): Promise<{ data: boolean }> => {
  // Under some circumstances a Tab may not be assigned an ID
  if (!sender.tab?.id) {
    return Promise.resolve({
      data: false,
    });
  }

  await setIcon(message.args.icon, sender.tab.id);

  return Promise.resolve({
    data: true,
  });
};

const setIcon = async (icon: string, tabId: number): Promise<void> => {
  const currentIcon = tabIcons.get(tabId);

  // The active icon has priority over tipping
  if (
    currentIcon &&
    currentIcon === ExtensionIcon.Active &&
    icon === ExtensionIcon.Tipping
  ) {
    return Promise.resolve();
  }

  // If the icon is the default, check if we should use the identity color
  let resolvedIcon = icon;
  if (icon === ExtensionIcon.Default) {
    resolvedIcon = getIdentityIcon();
  }

  tabIcons.set(tabId, resolvedIcon);

  // For Chrome (Manifest V3): Use browser theme (prefers-color-scheme)
  // For Firefox (Manifest V2): theme_icons in manifest.json handles OS-based icons automatically
  let theme = "";
  if (isManifestV3) {
    try {
      const results = await browser.scripting.executeScript({
        target: { tabId },
        func: () => {
          return window.matchMedia &&
            window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light";
        },
      });
      theme = results[0]?.result === "dark" ? "_dark" : "";
    } catch (error) {
      console.warn("Failed to detect browser theme, using default:", error);
      theme = "";
    }
  }

  const iconsParams = {
    path: {
      // it's looking relative from the "js" folder
      16: `../assets/icons/${resolvedIcon}${theme}_16x16.png`,
      32: `../assets/icons/${resolvedIcon}${theme}_32x32.png`,
      48: `../assets/icons/${resolvedIcon}${theme}_48x48.png`,
      128: `../assets/icons/${resolvedIcon}${theme}_128x128.png`,
    },
    tabId,
  };

  return isManifestV3
    ? browser.action.setIcon(iconsParams)
    : browser.browserAction.setIcon(iconsParams);
};

export { ExtensionIcon, getIdentityIcon, setIcon, setIconMessageHandler };
