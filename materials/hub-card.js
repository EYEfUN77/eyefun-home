// 전체 과목 화면(/writer/)이 접속코드로 열린 뒤 안경재료학 카드를 더하고 합계에 포함한다.
// /writer/index.html의 openWith가 이 파일을 불러온다. 입구를 다시 만들 때 그 줄을 남겨 둘 것.
(() => {
  const API = '', NS = 12, CHAPTERS = 14, COLOR = '#ffd23f';
  const okUrl = u => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u || '');
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hex = a => [...new Uint8Array(a)].map(x => x.toString(16).padStart(2, '0')).join('');
  let state = null; // null: 읽는 중, {off}: 연결 전, {err}: 읽지 못함, 그 밖: 집계

  async function read() {
    const api = okUrl(API) ? API : okUrl(get('omw_api')) ? get('omw_api') : '';
    if (!api) return { off: true };
    try {
      // 접속코드를 바꿔도 그대로인 내용 열쇠로 만들어, 시트를 다시 연결하지 않아도 됨
      // 처음 방식(접속코드로 만든 값)으로 연결된 시트도 읽을 수 있게 차례로 확인
      const token = async a => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('omw:' + hex(a))));
      const tries = [await token(window.__omwK), window.__omwBt && await token(window.__omwBt.slice(32)), get('omw_v')];
      let j;
      for (const v of new Set(tries.filter(Boolean))) {
        j = await (await fetch(api, { method: 'POST', body: JSON.stringify({ a: 'read', v }) })).json();
        if (j.ok || j.why !== 'code') break;
      }
      if (!j.ok) return j.why === 'pair' ? { off: true } : { err: true };
      const decided = j.data['검토 결정!A2:K1000'] || [];
      const rows = (j.data['A2:I40'] || []).filter(r => /^\d+$/.test(String(r[0]).trim())).map(r => {
        const stage = Math.min(NS, parseInt(r[2], 10) || 0), st = String(r[3] || ''), full = stage >= NS && /완료|확정|보관/.test(st), wait = /확인 대기|검토 대기/.test(st);
        const sent = decided.some(d => String(d[1]) === String(r[0]) && String(d[2]).trim() === String(r[5] || '').trim() && /승인|수정|보류/.test(d[3]));
        return { t: r[0] + '장 ' + r[1], done: full ? NS : Math.max(0, /단계 완료/.test(st) ? stage : stage - 1), rev: /^https:\/\//.test(r[6] || '') && !sent, run: !full && !wait && stage > 0 && /중/.test(st) };
      });
      return { n: rows.length, p: rows.reduce((a, r) => a + r.done, 0) / (rows.length * NS || 1), done: rows.filter(r => r.done >= 10).length, rev: rows.filter(r => r.rev).length, run: rows.filter(r => r.run).map(r => r.t) };
    } catch { return { err: true }; }
  }

  function card() {
    const s = state || {}, ok = s.n !== undefined, p = ok ? s.p : 0, L = 2 * Math.PI * 26;
    const note = ok ? (s.run.length ? '작업 중: ' + s.run.join(', ') : '지금 작업 중인 장 없음') : s.off ? '진행 상황과 승인은 Writer 화면에서 봅니다.' : s.err ? '시트를 읽지 못했습니다.' : '불러오는 중';
    return `<a class="card${ok && s.rev ? ' blink' : ''}" id="omwCard" href="${s.off ? 'https://claude.ai/artifact/1TZsVoWcfdvmRY1arEAv6h" target="_blank" rel="noopener' : '/materials/'}"><div class="top"><svg class="ring" viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="none" stroke="rgba(140,165,255,.15)" stroke-width="7"/><circle cx="32" cy="32" r="26" fill="none" stroke="${COLOR}" stroke-width="7" ${p ? 'stroke-linecap="round"' : ''} stroke-dasharray="${L * p} ${L}" transform="rotate(-90 32 32)"/><text x="32" y="37" text-anchor="middle" fill="#e9eefc" font-size="15" font-weight="800">${ok ? Math.round(p * 100) + '%' : '—'}</text></svg><div style="min-width:0"><h3>안경재료학</h3><div class="en">OPHTHALMIC MATERIALS Writer</div></div></div>
<div class="st"><div><b>${ok ? s.n : CHAPTERS}</b><span>전체 장</span></div><div><b>${ok ? s.done : '—'}</b><span>초안 완성</span></div><div class="${ok && s.rev ? 'hot' : ''}"><b>${ok ? s.rev : '—'}</b><span>검토 대기</span></div></div>
<div class="now" title="${esc(note)}">${esc(note)}</div><span class="go">${s.off ? 'Writer 화면 열기' : '관측소 열기'} →</span></a>`;
  }

  function put() {
    const grid = document.getElementById('grid'), sum = document.getElementById('sum');
    if (!grid || !sum || !grid.children.length || !sum.children.length) return;
    watch.disconnect();
    const old = document.getElementById('omwCard'), add = grid.querySelector('.card.add');
    if (old) old.remove();
    if (add) add.insertAdjacentHTML('beforebegin', card()); else grid.insertAdjacentHTML('beforeend', card());
    const s = state || {}, plus = [1, s.n ?? CHAPTERS, s.done || 0, s.rev || 0, (s.run || []).length];
    [...sum.children].slice(0, 5).forEach((d, i) => {
      const b = d.querySelector('b');
      if (b.dataset.base === undefined) b.dataset.base = b.textContent;
      const v = Number(b.dataset.base) + plus[i];
      if (Number.isFinite(v)) b.textContent = v;
      if (i === 3) d.className = v ? 'hot' : '';
    });
    watch.observe(sum, { childList: true }); watch.observe(grid, { childList: true });
  }
  const watch = new MutationObserver(put);
  const refresh = async () => { state = await read(); put(); };
  const boot = () => { const g = document.getElementById('grid'), s = document.getElementById('sum'); if (!g || !s) return; watch.observe(g, { childList: true }); watch.observe(s, { childList: true }); put(); refresh(); setInterval(() => document.hidden || refresh(), 120000); };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', boot); else boot();
})();
