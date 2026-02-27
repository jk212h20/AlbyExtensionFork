import i18n from "~/i18n/i18nConfig";
import type { SettingsStorage } from "~/types";

import { CURRENCIES } from "./constants";

// Color palette for LNURL-auth identities
export const IDENTITY_COLORS = [
  "#FECA00", // Yellow (default Alby)
  "#F7931A", // Bitcoin orange
  "#E74C3C", // Red
  "#9B59B6", // Purple
  "#00BCD4", // Cyan
  "#2ECC71", // Green
  "#E91E63", // Pink
  "#3498DB", // Blue
  "#FF5722", // Deep orange
  "#607D8B", // Blue grey
];

export const DEFAULT_SETTINGS: SettingsStorage = {
  browserNotifications: true,
  websiteEnhancements: true,
  userName: "",
  userEmail: "",
  locale: i18n.resolvedLanguage ?? "en",
  theme: "system",
  showFiat: true,
  currency: CURRENCIES.USD,
  exchange: "alby",
  nostrEnabled: false,
  lnurlAuthIdentities: [{ index: 0, name: "Default", color: "#FECA00" }],
  lnurlAuthActiveIdentity: 0,
  lnurlAuthContainerMappings: {},
};
