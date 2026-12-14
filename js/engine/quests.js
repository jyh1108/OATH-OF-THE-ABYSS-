import { saveProfile } from "../state.js";

export function getQuestProgress(profile, quest) {
  const stats = profile.questStats || {};
  const val = stats[quest.metric] || 0;
  const claimed = (profile.claimedQuests || []).includes(quest.id);
  const completed = val >= quest.target;
  return {
    current: Math.min(val, quest.target),
    target: quest.target,
    completed,
    claimed,
    claimable: completed && !claimed
  };
}

export function countClaimableQuests(profile, data) {
  return data.quests.filter((q) => getQuestProgress(profile, q).claimable).length;
}

export function claimQuestReward(profile, quest) {
  const p = getQuestProgress(profile, quest);
  if (!p.claimable) return false;
  profile.gold += quest.rewardGold;
  profile.claimedQuests.push(quest.id);
  saveProfile(profile);
  return true;
}

export function recordQuestEvent(profile, eventType, value = 1) {
  if (!profile.questStats) {
    profile.questStats = { kills: 0, eliteKills: 0, extractions: 0, deepestFloor: 1 };
  }
  if (eventType === "kill") {
    profile.questStats.kills += value;
  } else if (eventType === "eliteKill") {
    profile.questStats.eliteKills += value;
  } else if (eventType === "extract") {
    profile.questStats.extractions += value;
  } else if (eventType === "floor") {
    profile.questStats.deepestFloor = Math.max(profile.questStats.deepestFloor || 1, value);
  }
  saveProfile(profile);
}
