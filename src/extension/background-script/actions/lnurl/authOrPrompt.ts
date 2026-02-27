import browser from "webextension-polyfill";
import PubSub from "pubsub-js";
import utils from "~/common/lib/utils";
import { getHostFromSender } from "~/common/utils/helpers";
import db from "~/extension/background-script/db";
import state from "~/extension/background-script/state";
import type {
  LNURLDetails,
  LnurlAuthResponse,
  MessageWebLnLnurl,
  Sender,
} from "~/types";

import { authFunction } from "./auth";

/**
 * Look up which LNURL-auth identity to use for a given tab.
 * Priority: container mapping > global active identity
 */
async function getAccountIndexForTab(
  tabId: number | undefined
): Promise<number> {
  const settings = state.getState().settings;
  const identities = settings.lnurlAuthIdentities || [
    { index: 0, name: "Default", color: "#FECA00" },
  ];
  const containerMappings = settings.lnurlAuthContainerMappings || {};

  // Try to resolve via Firefox container (contextualIdentities)
  if (tabId !== undefined) {
    try {
      const tab = await browser.tabs.get(tabId);
      const cookieStoreId = tab.cookieStoreId;
      if (
        cookieStoreId &&
        cookieStoreId !== "firefox-default" &&
        cookieStoreId in containerMappings
      ) {
        const identityIdx = containerMappings[cookieStoreId];
        const identity = identities[identityIdx];
        if (identity) {
          return identity.index;
        }
      }
    } catch {
      // tabs.get can fail if the tab no longer exists — fall through
    }
  }

  // Fall back to globally selected identity
  const activeIdx = settings.lnurlAuthActiveIdentity ?? 0;
  const activeIdentity = identities[activeIdx] || identities[0];
  return activeIdentity.index;
}

async function authOrPrompt(
  message: MessageWebLnLnurl,
  sender: Sender,
  lnurlDetails: LNURLDetails
) {
  const host = getHostFromSender(sender);
  if (!host) return;

  if (!("host" in message.origin)) return;

  PubSub.publish(`lnurl.auth.start`, { message, lnurlDetails });

  // get the publisher to check if lnurlAuth for auto-login is enabled
  const allowance = await db.allowances
    .where("host")
    .equalsIgnoreCase(host)
    .first();

  // we have the check the unlock status manually. The account can still be locked
  // If it is locked we must show a prompt to unlock
  const isUnlocked = await state.getState().isUnlocked();
  const account = await state.getState().getAccount();

  async function authPrompt() {
    try {
      const promptMessage = {
        ...message,
        action: "lnurlAuth",
        args: {
          ...message.args,
          lnurlDetails,
        },
      };

      const response = await utils.openPrompt<LnurlAuthResponse>(promptMessage);
      return response;
    } catch (e) {
      // user rejected
      return { error: e instanceof Error ? e.message : e };
    }
  }

  // check if there is a publisher and lnurlAuth is enabled,
  // otherwise we we prompt the user

  if (
    isUnlocked &&
    allowance &&
    allowance.enabled &&
    allowance.lnurlAuth &&
    (!account?.useMnemonicForLnurlAuth || account?.mnemonic)
  ) {
    const accountIndex = await getAccountIndexForTab(sender.tab?.id);
    return await authFunction({
      lnurlDetails,
      origin: message.origin,
      accountIndex,
    });
  }

  return await authPrompt();
}

export default authOrPrompt;
