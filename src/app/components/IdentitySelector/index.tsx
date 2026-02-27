import browser from "webextension-polyfill";
import React, { useEffect, useRef, useState } from "react";
import api from "~/common/lib/api";
import { IDENTITY_COLORS } from "~/common/settings";
import type { LnurlAuthIdentity } from "~/types";

interface FirefoxContainer {
  cookieStoreId: string;
  name: string;
  color: string;
  colorCode: string;
  icon: string;
}

export default function IdentitySelector() {
  const [identities, setIdentities] = useState<LnurlAuthIdentity[]>([
    { index: 0, name: "Default", color: "#FECA00" },
  ]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [containers, setContainers] = useState<FirefoxContainer[]>([]);
  const [containerMappings, setContainerMappings] = useState<
    Record<string, number>
  >({});
  const [showContainers, setShowContainers] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function init() {
      const settings = await api.getSettings();
      const identityList = settings.lnurlAuthIdentities?.length
        ? settings.lnurlAuthIdentities
        : [{ index: 0, name: "Default", color: "#FECA00" }];
      const mappings = settings.lnurlAuthContainerMappings ?? {};

      setIdentities(identityList);
      setContainerMappings(mappings);

      // Determine which identity is actually active for the current tab
      let effectiveIdx = settings.lnurlAuthActiveIdentity ?? 0;
      try {
        const [activeTab] = await browser.tabs.query({
          active: true,
          currentWindow: true,
        });
        if (
          activeTab?.cookieStoreId &&
          activeTab.cookieStoreId !== "firefox-default"
        ) {
          const mapped = mappings[activeTab.cookieStoreId];
          if (mapped !== undefined && identityList[mapped]) {
            effectiveIdx = mapped;
          }
        }
      } catch {
        // tabs.query may fail in some contexts
      }
      setActiveIdx(effectiveIdx);

      // Load Firefox containers if available
      if (browser.contextualIdentities) {
        browser.contextualIdentities
          .query({})
          .then((results) => {
            setContainers(results as FirefoxContainer[]);
          })
          .catch(() => {
            // Not available in this browser
          });
      }
    }
    init();
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
        setEditingIdx(null);
        setShowContainers(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const active = identities[activeIdx] || identities[0];

  async function selectIdentity(idx: number) {
    setActiveIdx(idx);
    setIsOpen(false);
    setEditingIdx(null);
    setShowContainers(false);
    await api.setSetting({ lnurlAuthActiveIdentity: idx });
  }

  async function addIdentity() {
    const nextIndex =
      identities.length > 0
        ? Math.max(...identities.map((i) => i.index)) + 1
        : 0;
    const colorIdx = identities.length % IDENTITY_COLORS.length;
    const newIdentity: LnurlAuthIdentity = {
      index: nextIndex,
      name: `Identity ${nextIndex}`,
      color: IDENTITY_COLORS[colorIdx],
    };
    const updated = [...identities, newIdentity];
    setIdentities(updated);
    const newActiveIdx = updated.length - 1;
    setActiveIdx(newActiveIdx);
    setIsOpen(false);
    setShowContainers(false);
    await api.setSetting({
      lnurlAuthIdentities: updated,
      lnurlAuthActiveIdentity: newActiveIdx,
    });
  }

  function startEditing(idx: number, e: React.MouseEvent) {
    e.stopPropagation();
    setEditingIdx(idx);
    setEditName(identities[idx].name);
  }

  async function saveEdit(idx: number) {
    const updated = [...identities];
    updated[idx] = { ...updated[idx], name: editName };
    setIdentities(updated);
    setEditingIdx(null);
    await api.setSetting({ lnurlAuthIdentities: updated });
  }

  function handleEditKeyDown(e: React.KeyboardEvent, idx: number) {
    if (e.key === "Enter") {
      saveEdit(idx);
    } else if (e.key === "Escape") {
      setEditingIdx(null);
    }
  }

  async function setContainerMapping(
    cookieStoreId: string,
    identityIdx: number | null
  ) {
    const updated = { ...containerMappings };
    if (identityIdx === null) {
      delete updated[cookieStoreId];
    } else {
      updated[cookieStoreId] = identityIdx;
    }
    setContainerMappings(updated);
    await api.setSetting({ lnurlAuthContainerMappings: updated });
  }

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Active identity pill */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-gray-200 dark:border-neutral-700 bg-white dark:bg-surface-01dp hover:bg-gray-50 dark:hover:bg-surface-02dp transition-colors text-sm font-medium text-gray-800 dark:text-neutral-200"
      >
        <span
          className="w-3 h-3 rounded-full shrink-0"
          style={{ backgroundColor: active.color }}
        />
        <span className="max-w-[120px] truncate">{active.name}</span>
        <svg
          className={`w-3 h-3 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute top-full mt-1 left-0 w-56 bg-white dark:bg-surface-02dp border border-gray-200 dark:border-neutral-700 rounded-lg shadow-lg z-50 py-1 overflow-hidden">
          {!showContainers ? (
            <>
              <div className="px-3 py-1.5 text-xs font-semibold text-gray-400 dark:text-neutral-500 uppercase tracking-wider">
                Login Identity
              </div>

              {identities.map((identity, idx) => (
                <div
                  key={identity.index}
                  className={`flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-gray-50 dark:hover:bg-surface-04dp transition-colors ${
                    idx === activeIdx ? "bg-gray-100 dark:bg-surface-04dp" : ""
                  }`}
                  onClick={() => selectIdentity(idx)}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{
                      backgroundColor: identity.color,
                      ...(idx === activeIdx
                        ? {
                            boxShadow: `0 0 0 2px white, 0 0 0 4px ${identity.color}`,
                          }
                        : {}),
                    }}
                  />

                  {editingIdx === idx ? (
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => handleEditKeyDown(e, idx)}
                      onBlur={() => saveEdit(idx)}
                      onClick={(e) => e.stopPropagation()}
                      className="flex-1 text-sm bg-transparent border-b border-gray-300 dark:border-neutral-600 outline-none text-gray-800 dark:text-neutral-200 px-0 py-0"
                      autoFocus
                    />
                  ) : (
                    <>
                      <span className="flex-1 text-sm text-gray-800 dark:text-neutral-200 truncate">
                        {identity.name}
                      </span>
                      <button
                        onClick={(e) => startEditing(idx, e)}
                        className="hover:opacity-100 opacity-50 text-gray-400 hover:text-gray-600 dark:text-neutral-500 dark:hover:text-neutral-300 p-0.5"
                        title="Rename"
                      >
                        <svg
                          className="w-3 h-3"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                          />
                        </svg>
                      </button>
                    </>
                  )}

                  {idx === activeIdx && (
                    <svg
                      className="w-4 h-4 text-green-500 shrink-0"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                  )}
                </div>
              ))}

              <div className="border-t border-gray-200 dark:border-neutral-700 mt-1">
                <button
                  onClick={addIdentity}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-primary hover:bg-gray-50 dark:hover:bg-surface-04dp transition-colors"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 4v16m8-8H4"
                    />
                  </svg>
                  Add new identity
                </button>

                {containers.length > 0 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowContainers(true);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-600 dark:text-neutral-400 hover:bg-gray-50 dark:hover:bg-surface-04dp transition-colors"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                      />
                    </svg>
                    Container settings
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              {/* Container mapping view */}
              <div className="flex items-center gap-1 px-3 py-1.5">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowContainers(false);
                  }}
                  className="text-gray-400 hover:text-gray-600 dark:text-neutral-500 dark:hover:text-neutral-300"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 19l-7-7 7-7"
                    />
                  </svg>
                </button>
                <span className="text-xs font-semibold text-gray-400 dark:text-neutral-500 uppercase tracking-wider">
                  Container → Identity
                </span>
              </div>

              <div className="px-3 pb-1 text-xs text-gray-400 dark:text-neutral-500">
                Auto-select identity by container
              </div>

              {containers.map((container) => {
                const mappedIdx = containerMappings[container.cookieStoreId];
                const mappedIdentity =
                  mappedIdx !== undefined ? identities[mappedIdx] : undefined;

                return (
                  <div
                    key={container.cookieStoreId}
                    className="px-3 py-2 border-t border-gray-100 dark:border-neutral-800"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: container.colorCode }}
                      />
                      <span className="text-sm font-medium text-gray-700 dark:text-neutral-300 truncate">
                        {container.name}
                      </span>
                    </div>
                    <select
                      value={mappedIdx !== undefined ? String(mappedIdx) : ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        setContainerMapping(
                          container.cookieStoreId,
                          val === "" ? null : Number(val)
                        );
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className="w-full text-xs rounded border border-gray-200 dark:border-neutral-600 bg-transparent text-gray-700 dark:text-neutral-300 py-0.5 px-1"
                    >
                      <option value="">— use global identity —</option>
                      {identities.map((identity, idx) => (
                        <option key={identity.index} value={String(idx)}>
                          {identity.name}
                        </option>
                      ))}
                    </select>
                    {mappedIdentity && (
                      <div className="flex items-center gap-1 mt-1">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: mappedIdentity.color }}
                        />
                        <span className="text-xs text-gray-400 dark:text-neutral-500">
                          → {mappedIdentity.name}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}
    </div>
  );
}
