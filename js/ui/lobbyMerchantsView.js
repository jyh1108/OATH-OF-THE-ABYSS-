import { soundFx } from "../soundFx.js";
import { renderItemArtSvg } from "./itemArt.js";
import { saveProfile, getAllStashEntries, pushItemToFirstAvailableStash, getStashTabUnlockCost, unlockStashTab, MAX_STASH_TABS } from "../state.js";
import { getRarityInfo } from "../engine/rarity.js";
import { rollEquipmentInstance, getSlotIcon, getSlotLabel, getBaseFixedStats, formatStatEntries, canClassEquipItem, formatAllowedClasses } from "../engine/equipmentStats.js";
import { getQuestProgress, claimQuestReward } from "../engine/quests.js";

let blacksmithFilter = "class"; // "class" | "all"

export function renderLobbyMerchants({
  root,
  profile,
  data,
  animateEnter = false,
  activeNpcId,
  onSelectNpc,
  onBack,
  onProfileChange
}) {
  const npc = data.merchants.find((m) => m.id === activeNpcId) || data.merchants[0];
  const curClass = data.classMap[profile.classId] || data.classes[0];
  const ownedIds = new Set(
    getAllStashEntries(profile).map((e) => (typeof e === "string" ? e : e.id))
  );

  let rightContentHtml = "";

  if (npc.id === "npc_guild") {
    rightContentHtml = `
      <div class="quest-card-list">
        ${data.quests
          .map((q) => {
            const prog = getQuestProgress(profile, q);
            const pct = Math.round((prog.current / prog.target) * 100);
            return `
              <div class="quest-card ${prog.claimable ? "claimable" : ""}">
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                    <strong>${q.title}</strong>
                    <span class="badge" style="color:var(--accent-torch);">+${q.rewardGold}G</span>
                  </div>
                  <p class="muted" style="margin-top:4px;">${q.desc}</p>
                </div>
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:0.75rem;margin-bottom:4px;">
                    <span>진행도</span>
                    <span>${prog.current} / ${prog.target}</span>
                  </div>
                  <div class="progress-bar-wrap">
                    <div class="progress-bar-fill" style="width:${pct}%"></div>
                  </div>
                  <div style="margin-top:8px;">
                    ${
                      prog.claimed
                        ? `<button disabled style="width:100%;">✔ 보상 수령 완료</button>`
                        : prog.claimable
                        ? `<button class="btn-primary" style="width:100%;" data-claim-quest="${q.id}">🎁 보상 ${q.rewardGold}G 수령</button>`
                        : `<button disabled style="width:100%;">진행 중</button>`
                    }
                  </div>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  } else if (npc.id === "npc_blacksmith") {
    // 대장간에서는 초라한~영웅 등급 장비 거래 가능 (전설은 던전 드롭 또는 Lv.3 대장간 제작 전용!)
    const allBuyable = data.items.filter((i) => !i.freeBasic && i.rarity !== "legendary");
    const byRarity = allBuyable.filter((i) => i.rarity === blacksmithRarity);
    const armorSlots5 = new Set(["head", "chest", "legs", "hands", "feet"]);
    const accSlots3 = new Set(["cloak", "neck", "ring"]);
    const isClassWeapon = (i) =>
      (i.slot === "weapon" || i.slot === "offhand") &&
      canClassEquipItem(i, profile.classId);

    const filtered =
      blacksmithFilter === "class"
        ? byRarity.filter(isClassWeapon)
        : blacksmithFilter === "armor"
        ? byRarity.filter((i) => armorSlots5.has(i.slot))
        : blacksmithFilter === "acc"
        ? byRarity.filter((i) => accSlots3.has(i.slot))
        : byRarity;

    const shopGrades = [
      { id: "poor", label: "초라한" },
      { id: "common", label: "일반" },
      { id: "uncommon", label: "고급" },
      { id: "rare", label: "희귀" },
      { id: "epic", label: "영웅" }
    ];

    rightContentHtml = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
        <p class="muted">보유 골드: <strong style="color:var(--accent-torch);">${profile.gold}G</strong> · 등급을 선택해 원하는 장비를 구매하세요 (전설은 던전 드롭·제작 전용)</p>
        <div style="display:flex;gap:4px;flex-wrap:wrap;">
          ${shopGrades
            .map(
              (g) => `
            <button class="ho-tab-btn ${blacksmithRarity === g.id ? "selected" : ""}" data-bs-rarity="${g.id}">
              <span class="rarity-${g.id}">${g.label}</span>
            </button>
          `
            )
            .join("")}
        </div>
      </div>
      <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;">
        <button class="ho-tab-btn ${blacksmithFilter === "class" ? "selected" : ""}" data-bs-filter="class">
          ${curClass.icon} 직업 무구 (${byRarity.filter(isClassWeapon).length})
        </button>
        <button class="ho-tab-btn ${blacksmithFilter === "armor" ? "selected" : ""}" data-bs-filter="armor">
          🛡️ 방어구 (${byRarity.filter((i) => armorSlots5.has(i.slot)).length})
        </button>
        <button class="ho-tab-btn ${blacksmithFilter === "acc" ? "selected" : ""}" data-bs-filter="acc">
          💍 망토·장신구 (${byRarity.filter((i) => accSlots3.has(i.slot)).length})
        </button>
        <button class="ho-tab-btn ${blacksmithFilter === "all" ? "selected" : ""}" data-bs-filter="all">
          전체 (${byRarity.length})
        </button>
      </div>
      <div class="stash-grid">
        ${filtered
          .map((item) => {
            const canBuy = profile.gold >= item.value;
            const rarInfo = getRarityInfo(item.rarity);
            const fixedSummary = formatStatEntries(getBaseFixedStats(item)).slice(0, 2).join(" · ");
            const allowedLabel = formatAllowedClasses(item);
            const classCanWear = canClassEquipItem(item, profile.classId);
            return `
              <button class="stash-item-card rarity-box-${rarInfo.id} ${classCanWear ? "" : "is-class-locked"}" data-buy-item="${item.id}" ${canBuy ? "" : "disabled"}>
                <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
                  <span class="badge">${getSlotIcon(item.slot)} ${getSlotLabel(item.slot)}</span>
                  ${item.modularMaterial ? `<span class="badge">${{cloth:"천",leather:"가죽",chainmail:"사슬",plate:"판금"}[item.modularMaterial] || item.modularMaterial}</span>` : item.slot === "cloak" ? `<span class="badge">천</span>` : ""}
                  <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
                  <span class="badge">${rarInfo.gearScore}GS</span>
                </div>
                <div style="display:flex;align-items:center;gap:7px;">
                  <div class="shop-item-icon">${renderItemArtSvg({ kind: "equipment", ...item })}</div>
                  <div style="min-width:0;flex:1 1 auto;">
                    <strong class="rarity-${rarInfo.id}" style="display:block;">${item.name}</strong>
                    ${item.armorPen > 0 ? `<span style="font-size:0.64rem;color:#fca5a5;">방관 ${item.armorPen}%</span>` : ""}
                  </div>
                </div>
                ${
                  allowedLabel
                    ? `<span class="shop-class-req ${classCanWear ? "ok" : "locked"}">${classCanWear ? `👤 ${allowedLabel}` : `🚫 착용 불가 (${allowedLabel})`}</span>`
                    : ""
                }
                <span class="muted" style="font-size:0.7rem;">${fixedSummary || item.desc}</span>
                ${rarInfo.affixCount > 0 ? `<span style="font-size:0.68rem;color:#93c5fd;">✦ 랜덤 옵션 +${rarInfo.affixCount}개</span>` : `<span class="muted" style="font-size:0.66rem;">고정 스탯 전용</span>`}
                <span style="color:var(--accent-torch);font-size:0.78rem;font-weight:700;">
                  ${item.value}G 구매
                </span>
              </button>
            `;
          })
          .join("")}
      </div>
    `;
  } else {
    const buyableSupplies = (data.treasures || []).filter(
      (t) => t.type === "consumable" && t.rarity !== "legendary"
    );
    const unlockedTabs = Math.max(1, Math.min(MAX_STASH_TABS, Number(profile.stashUnlockedTabs) || 1));
    const stashUpgradeCardsHtml = [2, 3]
      .map((tabNum) => {
        const isUnlocked = tabNum <= unlockedTabs;
        const isNext = tabNum === unlockedTabs + 1;
        const cost = getStashTabUnlockCost(tabNum);
        const canBuy = isNext && profile.gold >= cost;
        return `
          <button
            type="button"
            class="stash-item-card stash-upgrade-card ${isUnlocked ? "is-unlocked" : canBuy ? "rarity-box-legendary" : "rarity-box-rare"}"
            data-unlock-stash-tab="${tabNum}"
            ${canBuy ? "" : "disabled"}
          >
            <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
              <span class="badge">📦 창고 확장</span>
              <span class="badge" style="color:#4ade80;">+150칸</span>
              ${isUnlocked ? `<span class="badge" style="color:#fde047;">✔ 해금 완료</span>` : !isNext ? `<span class="badge">🔒 창고 ${tabNum - 1} 필요</span>` : ""}
            </div>
            <strong style="color:${isUnlocked ? "#86efac" : "#fef08a"};">📦 은신처 창고 ${tabNum}번 탭 확장권</strong>
            <span class="muted" style="font-size:0.68rem;">10×15 (150칸) 추가 보관 탭 영구 개방 · 총 ${tabNum * 150}칸</span>
            <span style="color:${isUnlocked ? "#86efac" : "var(--accent-torch)"};font-size:0.78rem;font-weight:700;">
              ${isUnlocked ? "✔ 영구 개방됨" : isNext ? `🔓 ${cost.toLocaleString()}G 해금` : `🔒 창고 ${tabNum - 1} 먼저 해금`}
            </span>
          </button>
        `;
      })
      .join("");
    rightContentHtml = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
        <p class="muted">보유 골드: <strong style="color:var(--accent-torch);">${profile.gold.toLocaleString()}G</strong> · 은신처 창고 2·3번 탭 확장 및 등급별 물약·횃불 기름 구매</p>
      </div>
      <div class="stash-grid" style="margin-bottom:10px;">
        ${stashUpgradeCardsHtml}
      </div>
      <div class="stash-grid">
        ${buyableSupplies
          .map((item) => {
            const canBuy = profile.gold >= item.value;
            const rarInfo = getRarityInfo(item.rarity);
            const effectBadge = item.healAmount
              ? `❤️ 체력 +${item.healAmount}`
              : `🔥 횃불 +${item.torchAmount || 35}%`;
            return `
              <button class="stash-item-card rarity-box-${rarInfo.id}" data-buy-supply="${item.id}" ${canBuy ? "" : "disabled"}>
                <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
                  <span class="badge">${item.healAmount ? "🧪 물약" : "🔥 기름"}</span>
                  <span class="rarity-pill rarity-${rarInfo.id}">${rarInfo.label}</span>
                  <span class="badge">${effectBadge}</span>
                </div>
                <div style="display:flex;align-items:center;gap:7px;">
                  <div class="shop-item-icon">${renderItemArtSvg({ kind: "treasure", ...item })}</div>
                  <div style="min-width:0;flex:1 1 auto;">
                    <strong class="rarity-${rarInfo.id}" style="display:block;">${item.name}</strong>
                    <span class="muted" style="font-size:0.64rem;">1×1 · 최대 ${item.maxStack || 3}개 중첩</span>
                  </div>
                </div>
                <span class="muted" style="font-size:0.68rem;">${item.desc}</span>
                <span style="color:var(--accent-torch);font-size:0.78rem;font-weight:700;">
                  ${item.value}G 구매
                </span>
              </button>
            `;
          })
          .join("")}
      </div>
    `;
  }

  root.innerHTML = `
    <div class="lobby-sub-shell ${animateEnter ? "fx-enter" : ""}">
      <div class="sub-topbar">
        <div>
          <h2>⚖️ 은신처 상인 & 퀘스트</h2>
          <span class="muted">의뢰 보상을 수령하고 장비를 거래하세요.</span>
        </div>
        <button id="btn-back-hub" class="btn-primary">← 로비로 돌아가기</button>
      </div>

      <div class="merchant-layout">
        <aside class="panel">
          <h3>상인 목록</h3>
          <div class="npc-list">
            ${data.merchants
              .map(
                (m) => `
                <button class="npc-btn ${m.id === npc.id ? "selected" : ""}" data-npc-id="${m.id}">
                  <span style="font-size:1.5rem;">${m.icon}</span>
                  <div>
                    <div style="font-weight:700;font-size:0.86rem;">${m.name}</div>
                    <div class="muted" style="font-size:0.72rem;">${m.title}</div>
                  </div>
                </button>
              `
              )
              .join("")}
          </div>
        </aside>

        <section class="panel">
          <div class="npc-dialog-box">
            <strong>${npc.icon} ${npc.name}</strong>
            <span class="badge" style="margin-left:6px;">${npc.title}</span>
            <p class="muted" style="margin-top:5px;">"${npc.greeting}"</p>
          </div>
          ${rightContentHtml}
        </section>
      </div>
    </div>
  `;

  root.querySelector("#btn-back-hub").addEventListener("click", onBack);

  root.querySelectorAll("[data-npc-id]").forEach((btn) => {
    btn.addEventListener("click", () => onSelectNpc(btn.dataset.npcId));
  });

  root.querySelectorAll("[data-bs-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      soundFx.playClick();
      blacksmithFilter = btn.dataset.bsFilter;
      onProfileChange();
    });
  });

  root.querySelectorAll("[data-bs-rarity]").forEach((btn) => {
    btn.addEventListener("click", () => {
      soundFx.playClick();
      blacksmithRarity = btn.dataset.bsRarity;
      onProfileChange();
    });
  });

  root.querySelectorAll("[data-claim-quest]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const q = data.quests.find((item) => item.id === btn.dataset.claimQuest);
      if (q && claimQuestReward(profile, q)) {
        soundFx.playCoin();
        onProfileChange();
      }
    });
  });

  root.querySelectorAll("[data-buy-item]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = data.itemMap[btn.dataset.buyItem];
      if (!item || profile.gold < item.value) return;
      profile.gold -= item.value;
      pushItemToFirstAvailableStash(profile, rollEquipmentInstance(item), data);
      soundFx.playCoin();
      saveProfile(profile);
      onProfileChange();
    });
  });

  root.querySelectorAll("[data-buy-supply]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = data.treasureMap && data.treasureMap[btn.dataset.buySupply];
      if (!item || profile.gold < item.value) return;
      profile.gold -= item.value;
      pushItemToFirstAvailableStash(profile, {
        kind: "treasure",
        id: item.id,
        rarity: item.rarity || "common",
        qty: 1
      }, data);
      soundFx.playCoin();
      saveProfile(profile);
      onProfileChange();
    });
  });

  root.querySelectorAll("[data-unlock-stash-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tabNum = Number(btn.dataset.unlockStashTab);
      const res = unlockStashTab(profile, tabNum);
      if (res.ok) {
        soundFx.playConfirmOath();
        onProfileChange();
      }
    });
  });
}
