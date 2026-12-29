/* ============================================================
   《果凍萌寵 Jelly Pals》社群彈窗介面（排行 / 成就 / 好友送禮 / 名片）
   採用獨立 DOM 覆蓋層，支援流暢原生捲動、剪貼簿分享與 Web Share API。
   ============================================================ */
import { PALETTE } from './art.js';
import {
  BOOSTER_LABELS, getSocial, updateProfile, regenHearts, freeMascotRecharge,
  getFriendsList, getWeeklyLeaderboard, getOverallLeaderboard, sendGiftToFriend,
  claimInboxItem, claimAllInbox, encodeGiftPayload, getAchievementStates,
  claimAchievement, getBadges,
} from './social.js';

const AVA_EMOJIS = ['🐰', '🐱', '🐥', '🐸', '🐳', '🐻'];

let root = null;
let curTab = 'rank'; // rank | ach | friends | profile
let rankSub = 'weekly'; // weekly | overall | friends
let shareGiftType = 'heart';
let hooks = { getSave: () => ({}), persistSave: () => {}, onNotify: () => {}, onClose: () => {}, onTap: () => {}, onReward: () => {} };
let timer = null;

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function avaStyle(idx) {
  const c = PALETTE[Math.max(0, Math.min(5, idx | 0))];
  return `background:radial-gradient(circle at 30% 25%, ${c.light}, ${c.base} 58%, ${c.dark});`;
}

function formatMs(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60), r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function initSocialUI(opts = {}) {
  hooks = Object.assign({}, hooks, opts);
  root = document.getElementById('social-root');
  if (!root) return;
  root.addEventListener('click', (e) => {
    if (e.target === root) { closeSocialModal(); return; }
    const el = e.target.closest('[data-act]');
    if (!el) return;
    handleAction(el.dataset.act, el.dataset);
  });
}

export function isSocialOpen() {
  return !!(root && !root.hidden);
}

export function openSocialModal(tab = 'rank') {
  if (!root) return;
  curTab = tab;
  root.hidden = false;
  render();
  if (timer) clearInterval(timer);
  timer = setInterval(() => {
    if (isSocialOpen() && curTab === 'profile') render();
  }, 1000);
}

export function closeSocialModal() {
  if (!root) return;
  root.hidden = true;
  if (timer) { clearInterval(timer); timer = null; }
  hooks.onClose();
}

function handleAction(act, ds) {
  const save = hooks.getSave();
  hooks.onTap();
  switch (act) {
    case 'close':
      closeSocialModal();
      return;
    case 'tab':
      curTab = ds.tab;
      render();
      return;
    case 'rankSub':
      rankSub = ds.sub;
      render();
      return;
    case 'shareType':
      shareGiftType = ds.type;
      render();
      return;
    case 'shareLink': {
      const token = encodeGiftPayload({ giftType: shareGiftType, save });
      const url = `${window.location.origin}${window.location.pathname}?gift=${token}`;
      const meta = BOOSTER_LABELS[shareGiftType];
      const text = `我在《果凍萌寵》送你一份 ${meta.icon}${meta.name}！點連結直接領取並加為好友～`;
      if (navigator.share) {
        navigator.share({ title: '果凍萌寵好友禮物', text, url }).catch(() => {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(
          () => hooks.onNotify(`已複製禮物連結（${meta.icon}${meta.name}）！貼給朋友就能領取`),
          () => prompt('複製以下連結傳給朋友：', url),
        );
      } else {
        prompt('複製以下連結傳給朋友：', url);
      }
      return;
    }
    case 'sendGift': {
      const res = sendGiftToFriend(ds.id, ds.kind);
      if (res.ok) {
        hooks.onReward();
        const kindTxt = ds.kind === 'booster' ? '道具禮物' : '元氣愛心';
        hooks.onNotify(
          res.replied
            ? `已送給 ${res.friendName} ${kindTxt}（聯賽 +30），對方也回禮給你囉！`
            : `已送給 ${res.friendName} ${kindTxt}（聯賽 +30 分）！`,
        );
        render();
      }
      return;
    }
    case 'claimInbox': {
      const res = claimInboxItem(ds.id, save);
      if (res.ok) {
        hooks.persistSave();
        hooks.onReward();
        const m = BOOSTER_LABELS[res.item.type];
        hooks.onNotify(`領取了 ${res.item.from} 的 ${m.icon} ${m.name} +${res.item.amount || 1}！`);
        render();
      }
      return;
    }
    case 'claimAll': {
      const res = claimAllInbox(save);
      if (res.ok) {
        hooks.persistSave();
        hooks.onReward();
        hooks.onNotify(`一鍵領取了 ${res.count} 份好友禮物！`);
        render();
      }
      return;
    }
    case 'claimAch': {
      const res = claimAchievement(ds.id, save);
      if (res.ok) {
        hooks.persistSave();
        hooks.onReward();
        hooks.onNotify(`🏅 領取「${res.title}」獎勵：${res.reward.label}（聯賽 +80）！`);
        render();
      }
      return;
    }
    case 'pickAva': {
      updateProfile({ avatar: parseInt(ds.ava, 10) });
      render();
      return;
    }
    case 'saveName': {
      const inp = root.querySelector('#jp-name-input');
      if (inp) {
        updateProfile({ name: inp.value });
        hooks.onNotify('已更新萌寵暱稱！');
        render();
      }
      return;
    }
    case 'recharge': {
      freeMascotRecharge();
      hooks.onReward();
      hooks.onNotify('💖 吉祥物元氣充能完畢，愛心已補滿！');
      render();
      return;
    }
  }
}

function renderRank(save) {
  const rows = rankSub === 'weekly'
    ? getWeeklyLeaderboard(save)
    : getOverallLeaderboard(save, rankSub === 'friends');
  const me = rows.find((r) => r.isMe);
  const rankBadge = (r) => (r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : r);
  const meHtml = me ? `
    <div class="jp-me-pin">
      <div class="jp-card me">
        <div class="jp-rank">${rankBadge(me.rank)}</div>
        <div class="jp-ava" style="${avaStyle(me.avatar)}">${AVA_EMOJIS[me.avatar] || '🐰'}</div>
        <div class="jp-info">
          <div class="jp-name">我 · ${esc(me.name)}</div>
          <div class="jp-sub">${me.tier ? `${me.tier.icon}${me.tier.name} · ` : ''}第 ${me.unlocked} 關 · ★${me.stars}</div>
        </div>
        <div class="jp-score">${(rankSub === 'weekly' ? me.weeklyScore : me.stars).toLocaleString()}${rankSub === 'weekly' ? ' 分' : ' ★'}</div>
      </div>
    </div>` : '';
  const listHtml = rows.map((r) => `
    <div class="jp-card ${r.isMe ? 'me' : ''}">
      <div class="jp-rank">${rankBadge(r.rank)}</div>
      <div class="jp-ava" style="${avaStyle(r.avatar)}">${AVA_EMOJIS[r.avatar] || '🐰'}</div>
      <div class="jp-info">
        <div class="jp-name">${esc(r.name)} ${r.isReal && !r.isMe ? '<span style="color:#7fe2ff;font-size:10px;">好友</span>' : ''}</div>
        <div class="jp-sub">${r.tier ? `${r.tier.icon}${r.tier.name} · ` : ''}第 ${r.unlocked} 關 · ★${r.stars}</div>
      </div>
      <div class="jp-score">${(rankSub === 'weekly' ? r.weeklyScore : r.stars).toLocaleString()}${rankSub === 'weekly' ? ' 分' : ' ★'}</div>
    </div>`).join('');
  return `
    <div class="jp-seg">
      <button data-act="rankSub" data-sub="weekly" class="${rankSub === 'weekly' ? 'active' : ''}">🔥 本週聯賽</button>
      <button data-act="rankSub" data-sub="overall" class="${rankSub === 'overall' ? 'active' : ''}">👑 全服總榜</button>
      <button data-act="rankSub" data-sub="friends" class="${rankSub === 'friends' ? 'active' : ''}">🤝 真實好友</button>
    </div>
    ${meHtml}
    ${rows.length <= 1 && rankSub === 'friends' ? '<div class="jp-empty">尚未加入真實好友，快到「好友送禮」產生禮物連結邀請朋友！</div>' : listHtml}
  `;
}

function renderAchievements(save) {
  const list = getAchievementStates(save).sort((a, b) => {
    const score = (x) => (x.unlocked && !x.claimed ? 0 : x.claimed ? 2 : 1);
    return score(a) - score(b);
  });
  const doneCnt = list.filter((x) => x.unlocked).length;
  return `
    <div class="jp-sec-title"><span>已解鎖成就</span><span>${doneCnt} / ${list.length}</span></div>
    ${list.map((a) => {
      const pct = Math.min(100, Math.round((a.cur / Math.max(1, a.target)) * 100));
      const action = a.claimed
        ? '<span style="font-size:11px;color:#a5e8bc;font-weight:800;">✓ 已領取</span>'
        : a.unlocked
          ? `<button class="jp-btn gold" data-act="claimAch" data-id="${a.id}">領取 ${a.reward.label}</button>`
          : `<span style="font-size:11px;color:#ffe47a;font-weight:700;">${a.reward.label}</span>`;
      return `
        <div class="jp-card ${a.unlocked && !a.claimed ? 'ready' : ''}">
          <div style="font-size:24px;width:32px;text-align:center;flex-shrink:0;">${a.icon}</div>
          <div class="jp-info">
            <div class="jp-name">${esc(a.title)}</div>
            <div class="jp-sub">${esc(a.desc)}（${a.cur}/${a.target}）</div>
            <div class="jp-prog"><i style="width:${pct}%"></i></div>
          </div>
          ${action}
        </div>`;
    }).join('')}
  `;
}

function renderFriends() {
  const so = getSocial();
  const friends = getFriendsList();
  const shareOpts = ['heart', 'hammer', 'freeswap', 'shuffle', 'addmoves'];
  return `
    <div class="jp-share">
      <div style="font-size:13px;font-weight:800;color:#ffe98a;">🎁 產生真實禮物連結送朋友</div>
      <div class="jp-sub">朋友點開連結即可領取禮物，並自動互加為好友登上排行榜！</div>
      <div class="jp-share-row">
        ${shareOpts.map((t) => `
          <button class="jp-btn ${shareGiftType === t ? 'gold' : 'ghost'}" data-act="shareType" data-type="${t}">
            ${BOOSTER_LABELS[t].icon} ${BOOSTER_LABELS[t].name}
          </button>`).join('')}
      </div>
      <button class="jp-btn blue" style="width:100%;margin-top:8px;padding:9px;" data-act="shareLink">📤 產生並分享禮物連結</button>
    </div>

    <div class="jp-sec-title">
      <span>💌 禮物收件匣（${so.inbox.length}）</span>
      ${so.inbox.length ? '<button class="jp-btn gold" data-act="claimAll">一鍵全領</button>' : ''}
    </div>
    ${so.inbox.length ? so.inbox.map((m) => {
      const meta = BOOSTER_LABELS[m.type] || BOOSTER_LABELS.heart;
      return `
        <div class="jp-card ready">
          <div class="jp-ava" style="${avaStyle(m.avatar)}">${AVA_EMOJIS[m.avatar] || '🐰'}</div>
          <div class="jp-info">
            <div class="jp-name">${esc(m.from)} · ${meta.icon} ${meta.name} +${m.amount || 1}</div>
            <div class="jp-sub">${esc(m.msg || '送你一份甜點禮物！')}</div>
          </div>
          <button class="jp-btn gold" data-act="claimInbox" data-id="${esc(m.id)}">領取</button>
        </div>`;
    }).join('') : '<div class="jp-empty">目前沒有待領取的禮物，快跟夥伴互送愛心吧！</div>'}

    <div class="jp-sec-title"><span>🤝 萌寵好友（每日免費互贈）</span><span>聯賽 +30/次</span></div>
    ${friends.map((f) => `
      <div class="jp-card">
        <div class="jp-ava" style="${avaStyle(f.avatar)}">${AVA_EMOJIS[f.avatar] || '🐰'}</div>
        <div class="jp-info">
          <div class="jp-name">${esc(f.name)} ${f.isReal ? '<span style="color:#7fe2ff;font-size:10px;">真實好友</span>' : ''}</div>
          <div class="jp-sub">第 ${f.unlocked} 關 · ★${f.stars}</div>
        </div>
        <button class="jp-btn" data-act="sendGift" data-id="${esc(f.id)}" data-kind="heart" ${f.sentHeartToday ? 'disabled' : ''}>${f.sentHeartToday ? '已送❤️' : '❤️'}</button>
        <button class="jp-btn blue" data-act="sendGift" data-id="${esc(f.id)}" data-kind="booster" ${f.sentBoosterToday ? 'disabled' : ''}>${f.sentBoosterToday ? '已送🎁' : '🎁'}</button>
      </div>`).join('')}
  `;
}

function renderProfile(save) {
  const so = getSocial();
  const h = regenHearts();
  const st = so.stats;
  return `
    <div class="jp-card me" style="margin-bottom:12px;">
      <div class="jp-ava" style="width:48px;height:48px;font-size:24px;${avaStyle(so.profile.avatar)}">${AVA_EMOJIS[so.profile.avatar] || '🐰'}</div>
      <div class="jp-info">
        <div class="jp-name" style="font-size:16px;">${esc(so.profile.name)}</div>
        <div class="jp-sub">玩家編號：${esc(so.profile.id)} · 第 ${save.unlocked} 關</div>
      </div>
      <div class="jp-score" style="font-size:16px;">❤️ ${h.count}/${h.max}</div>
    </div>

    <div class="jp-share">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <div>
          <div style="font-size:13px;font-weight:800;color:#ffe98a;">❤️ 愛心體力：${h.count} / ${h.max}</div>
          <div class="jp-sub">${h.count >= h.max ? '元氣滿滿！隨時可以開局挑戰' : `下一顆愛心回復倒數：${formatMs(h.nextInMs)}`}</div>
        </div>
        ${h.count < h.max ? '<button class="jp-btn gold" data-act="recharge">免費元氣補滿</button>' : ''}
      </div>
    </div>

    <div class="jp-sec-title"><span>✏️ 修改暱稱</span></div>
    <div style="display:flex;gap:8px;">
      <input id="jp-name-input" class="jp-input" maxlength="12" value="${esc(so.profile.name)}" placeholder="輸入你的暱稱" />
      <button class="jp-btn gold" data-act="saveName" style="padding:0 16px;">儲存</button>
    </div>

    <div class="jp-sec-title"><span>🐾 選擇代表頭像</span></div>
    <div class="jp-ava-grid">
      ${AVA_EMOJIS.map((em, i) => `
        <button class="jp-ava-opt ${so.profile.avatar === i ? 'sel' : ''}" style="${avaStyle(i)}" data-act="pickAva" data-ava="${i}">${em}</button>`).join('')}
    </div>

    <div class="jp-sec-title"><span>📊 終生戰績統計</span></div>
    <div class="jp-stat-grid">
      <div class="jp-stat"><b>${st.totalWins}</b><span>通關次數</span></div>
      <div class="jp-stat"><b>${st.totalClears.toLocaleString()}</b><span>累積消除</span></div>
      <div class="jp-stat"><b>${st.totalSpecials}</b><span>觸發特殊糖</span></div>
      <div class="jp-stat"><b>${st.maxCascade}</b><span>最高單步連消</span></div>
      <div class="jp-stat"><b>${st.maxWinStreak}</b><span>最高連勝</span></div>
      <div class="jp-stat"><b>${st.giftsSent} / ${st.giftsClaimed}</b><span>送禮 / 領禮</span></div>
    </div>
  `;
}

function render() {
  if (!root || root.hidden) return;
  const save = hooks.getSave();
  const badges = getBadges(save);
  const body = curTab === 'rank'
    ? renderRank(save)
    : curTab === 'ach'
      ? renderAchievements(save)
      : curTab === 'friends'
        ? renderFriends()
        : renderProfile(save);
  root.innerHTML = `
    <div class="jp-modal" role="dialog" aria-modal="true">
      <div class="jp-head">
        <div class="jp-title">🏆 果凍聯盟 · 社交中心</div>
        <button class="jp-close" data-act="close" aria-label="關閉">×</button>
      </div>
      <div class="jp-tabs">
        <button class="jp-tab ${curTab === 'rank' ? 'active' : ''}" data-act="tab" data-tab="rank">🏆 排行</button>
        <button class="jp-tab ${curTab === 'ach' ? 'active' : ''}" data-act="tab" data-tab="ach">🏅 成就${badges.achievements ? `<span class="jp-badge">${badges.achievements}</span>` : ''}</button>
        <button class="jp-tab ${curTab === 'friends' ? 'active' : ''}" data-act="tab" data-tab="friends">💌 送禮${badges.inbox ? `<span class="jp-badge">${badges.inbox}</span>` : ''}</button>
        <button class="jp-tab ${curTab === 'profile' ? 'active' : ''}" data-act="tab" data-tab="profile">👤 名片</button>
      </div>
      <div class="jp-body">${body}</div>
    </div>
  `;
}
