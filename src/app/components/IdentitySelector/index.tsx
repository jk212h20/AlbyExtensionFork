import React, { useEffect, useRef, useState } from "react";
import api from "~/common/lib/api";
import { IDENTITY_COLORS } from "~/common/settings";
import type { LnurlAuthIdentity } from "~/types";

export default function IdentitySelector() {
  const [identities, setIdentities] = useState<LnurlAuthIdentity[]>([
    { index: 0, name: "Default", color: "#FECA00" },
  ]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.getSettings().then((settings) => {
      if (settings.lnurlAuthIdentities?.length) {
        setIdentities(settings.lnurlAuthIdentities);
      }
      setActiveIdx(settings.lnurlAuthActiveIdentity ?? 0);
    });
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
        <div className="absolute top-full mt-1 left-0 w-52 bg-white dark:bg-surface-02dp border border-gray-200 dark:border-neutral-700 rounded-lg shadow-lg z-50 py-1 overflow-hidden">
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
                className={`w-3 h-3 rounded-full shrink-0 ${
                  idx === activeIdx ? "ring-2 ring-offset-1" : ""
                }`}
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
                    className="opacity-0 group-hover:opacity-100 hover:opacity-100 text-gray-400 hover:text-gray-600 dark:text-neutral-500 dark:hover:text-neutral-300 p-0.5"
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
          </div>
        </div>
      )}
    </div>
  );
}
