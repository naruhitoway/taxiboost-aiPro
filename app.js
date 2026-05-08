const state = {
  sales: 26600, target: 40000, rides: 12, place: 'すすきの',
  uber: 0, didi: 0, people: '普通', cars: '普通',
  logs: [], chatHistory: [], currentFile: null, currentFileBase64: '', currentFileType: '', ocrData: null
};

const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n || 0).toLocaleString();

window.addEventListener('DOMContentLoaded', () => {
  loadState();
  bindEvents();
  syncInputs();
  updateHeaderDate();
  updateKpi();
  ruleAdvice();
  renderHistory();
  setInterval(updateHeaderDate, 60000);
});

function bindEvents() {
  ['inputSales','inputTarget','inputRides','inputPlace','inputUber','inputDidi','inputPeople','inputCars'].forEach(id => {
    $(id).addEventListener('input', () => { readInputs(); updateKpi(); ruleAdvice(); persistState(); });
    $(id).addEventListener('change', () => { readInputs(); updateKpi(); ruleAdvice(); persistState(); });
  });
  document.querySelectorAll('.nav-item').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  $('ruleBtn').addEventListener('click', ruleAdvice);
  $('aiBtn').addEventListener('click', getAiAdvice);
  $('saveBtn').addEventListener('click', saveLog);
  $('gpsBtn').addEventListener('click', getGps);
  $('fileInput').addEventListener('change', handleFileSelect);
  $('parseBtn').addEventListener('click', parseFile);
  $('applyOcrBtn').addEventListener('click', applyOcrData);
  $('chatSendBtn').addEventListener('click', sendChat);
  $('chatInput').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); }});
  $('chatInput').addEventListener('input', e => { e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 110) + 'px'; });
  document.querySelectorAll('.quick').forEach(b => b.addEventListener('click', () => { $('chatInput').value = b.textContent; sendChat(); }));
}

function updateHeaderDate() {
  const now = new Date();
  const days = ['日','月','火','水','木','金','土'];
  $('headerDate').textContent = `${now.getMonth()+1}/${now.getDate()}(${days[now.getDay()]})\n${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
}

function readInputs() {
  state.sales = parseInt($('inputSales').value) || 0;
  state.target = parseInt($('inputTarget').value) || 40000;
  state.rides = parseInt($('inputRides').value) || 0;
  state.place = $('inputPlace').value.trim() || '不明';
  state.uber = parseInt($('inputUber').value) || 0;
  state.didi = parseInt($('inputDidi').value) || 0;
  state.people = $('inputPeople').value;
  state.cars = $('inputCars').value;
}

function syncInputs() {
  $('inputSales').value = state.sales;
  $('inputTarget').value = state.target;
  $('inputRides').value = state.rides;
  $('inputPlace').value = state.place;
  $('inputUber').value = state.uber;
  $('inputDidi').value = state.didi;
  $('inputPeople').value = state.people;
  $('inputCars').value = state.cars;
}

function updateKpi() {
  readInputs();
  const rate = state.target ? state.sales / state.target : 0;
  const pct = Math.min(rate * 100, 100).toFixed(1);
  $('displaySales').textContent = fmt(state.sales);
  $('progressBar').style.width = pct + '%';
  $('rateBadge').textContent = pct + '%';
  $('rateBadge').className = rate >= .8 ? 'kpi-badge good' : rate >= .5 ? 'kpi-badge warn' : 'kpi-badge';
  $('progressBar').className = rate >= .8 ? 'progress-bar good' : 'progress-bar';
  $('metricRides').textContent = state.rides;
  $('metricAvg').textContent = state.rides ? '¥' + fmt(Math.round(state.sales / state.rides)) : '¥-';
  $('metricTarget').textContent = '¥' + fmt(state.target);
  renderAnalysis();
}

function ruleAdvice() {
  readInputs();
  const h = new Date().getHours();
  const rate = state.target ? state.sales / state.target : 0;
  let main = '', sub = '';

  if (h >= 18 && h < 20) {
    main = '南営業所→すすきの外周へ寄せる';
    sub = '南4〜南6の外周で流し。駅前に吸われすぎ注意。';
  } else if (h >= 20 && h < 23) {
    main = state.people === '多い' && state.cars !== '多い' ? 'すすきの中心で回転優先' : '南3西4〜南5西3を広めに流す';
    sub = '短距離でも捨てずに回転。アプリ鳴りが弱いなら豊水すすきの側へ逃がす。';
  } else if (h >= 23 || h < 2) {
    main = 'ホテル前・すすきの南向きで中距離狙い';
    sub = '南5西3〜南7西4、狸小路出口、ホテル導線を重視。';
  } else if (h >= 2 && h < 5) {
    main = rate < .75 ? '一発狙いで繁華街残留' : '安全に中心部で拾い切る';
    sub = 'ロング狙い。ただし空車が多すぎる列は切る。';
  } else {
    main = '駅・病院・出勤需要へ切替';
    sub = '朝帯は札駅/中島公園/中心部ホテルの移動需要。';
  }

  if (state.uber + state.didi >= 3) sub += ' アプリ台数が多いので、待ちすぎず流し比率を上げる。';
  if (state.cars === '多い' && state.people !== '多い') sub += ' タクシー過多。3分で動く。';

  $('adviceText').textContent = main;
  $('adviceSub').textContent = sub;
}

function renderAnalysis() {
  const issues = [], actions = [];
  const rate = state.target ? state.sales / state.target : 0;
  const avg = state.rides ? state.sales / state.rides : 0;

  if (rate < .35) { issues.push('目標ペースよりかなり遅い'); actions.push('郊外待機を切って中心部へ戻す'); }
  else if (rate < .65) { issues.push('目標ペース未満'); actions.push('回転より中距離導線を強める'); }
  if (state.rides < 8) { issues.push('乗車回数が少ない'); actions.push('長い付け待ちは避けて流す'); }
  if (avg > 0 && avg < 1600) { issues.push('平均単価が低い'); actions.push('ホテル・繁華街出口・幹線道路へ寄せる'); }
  if (state.cars === '多い' && state.people !== '多い') { issues.push('空車過多'); actions.push('3〜5分で見切って移動'); }
  if (state.target - state.sales > 0) actions.push(`残り¥${fmt(state.target - state.sales)}で目標達成`);

  $('issuesList').innerHTML = issues.length ? issues.map(x => item(x)).join('') : '<div class="analysis-empty">問題なし ✓</div>';
  $('actionsList').innerHTML = actions.length ? actions.map(x => item(x, true)).join('') : '<div class="analysis-empty">現状維持でOK</div>';
}
function item(text, action=false) { return `<div class="analysis-item"><div class="analysis-dot ${action?'action':''}"></div><div>${escapeHtml(text)}</div></div>`; }

async function getAiAdvice() {
  readInputs(); updateKpi();
  $('aiBtn').disabled = true;
  $('adviceText').textContent = 'AIが分析中...';
  $('adviceSub').textContent = '';
  try {
    const prompt = buildSituationPrompt('今すぐ向かう場所を、札幌すすきの夜勤タクシー向けに具体的に指示して。');
    const reply = await callCoach({ mode:'advice', prompt, state });
    $('adviceText').textContent = reply.title || 'AI判断';
    $('adviceSub').textContent = reply.text || String(reply);
  } catch (e) {
    ruleAdvice();
    showToast('AI接続エラー。ルール判断を表示');
  } finally {
    $('aiBtn').disabled = false;
  }
}

function buildSituationPrompt(userText) {
  const h = new Date().getHours();
  const rate = state.target ? (state.sales/state.target*100).toFixed(1) : 0;
  return `現在時刻:${h}時
現在地:${state.place}
売上:¥${fmt(state.sales)}
目標:¥${fmt(state.target)}
達成率:${rate}%
乗車回数:${state.rides}
Uber台数:${state.uber}
DiDi台数:${state.didi}
人の量:${state.people}
タクシー台数:${state.cars}
相談:${userText}`;
}

async function callCoach(payload) {
  const resp = await fetch('/api/coach', {
    method:'POST',
    headers:{ 'Content-Type':'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await resp.json();
  if (!resp.ok) throw new Error(data.error || 'API error');
  return data;
}

function getGps() {
  if (!navigator.geolocation) return showToast('GPS非対応です');
  navigator.geolocation.getCurrentPosition(pos => {
    state.lat = pos.coords.latitude;
    state.lng = pos.coords.longitude;
    $('inputPlace').value = `GPS:${state.lat.toFixed(4)},${state.lng.toFixed(4)}`;
    readInputs(); persistState(); showToast('現在地を取得しました');
  }, () => showToast('現在地を取得できませんでした'), { enableHighAccuracy:true, timeout:8000 });
}

function handleFileSelect(e) {
  const file = e.target.files[0];
  if (!file) return;
  state.currentFile = file;
  const ext = file.name.split('.').pop().toLowerCase();
  state.currentFileType = file.type.startsWith('image/') ? 'image' : 'text';
  $('fileName').textContent = `${file.name} (${(file.size/1024).toFixed(1)}KB)`;
  const reader = new FileReader();
  reader.onload = ev => {
    const result = ev.target.result;
    if (state.currentFileType === 'image') {
      state.currentFileBase64 = result.split(',')[1];
      $('filePreviewContent').innerHTML = `<img src="${result}">`;
    } else {
      const text = String(result);
      state.currentFileBase64 = btoa(unescape(encodeURIComponent(text)));
      $('filePreviewContent').innerHTML = `<div class="file-text-content">${escapeHtml(text.slice(0,700))}</div>`;
    }
    $('filePreview').classList.add('visible');
    $('ocrResult').classList.remove('visible');
  };
  state.currentFileType === 'image' ? reader.readAsDataURL(file) : reader.readAsText(file, 'UTF-8');
}

async function parseFile() {
  if (!state.currentFile || !state.currentFileBase64) return showToast('ファイルを選択して');
  $('parseBtn').disabled = true; $('parseBtn').textContent = '解析中...';
  try {
    let payload;
    if (state.currentFileType === 'image') {
      payload = { mode:'ocr', fileType:'image', mediaType:state.currentFile.type || 'image/jpeg', base64:state.currentFileBase64 };
    } else {
      const text = decodeURIComponent(escape(atob(state.currentFileBase64)));
      payload = { mode:'ocrText', text };
    }
    const data = await callCoach(payload);
    state.ocrData = data;
    renderOcr(data);
  } catch(e) {
    showToast('解析エラー: ' + e.message);
  } finally {
    $('parseBtn').disabled = false; $('parseBtn').textContent = '日報を解析';
  }
}

function renderOcr(d) {
  $('ocrParsed').innerHTML = [
    d.sales ? `<div class="ocr-parsed-item"><div class="ocr-parsed-val">¥${fmt(d.sales)}</div><div class="ocr-parsed-key">売上</div></div>`:'',
    d.rides ? `<div class="ocr-parsed-item"><div class="ocr-parsed-val">${d.rides}</div><div class="ocr-parsed-key">乗車</div></div>`:'',
    d.distance ? `<div class="ocr-parsed-item"><div class="ocr-parsed-val">${d.distance}km</div><div class="ocr-parsed-key">距離</div></div>`:''
  ].filter(Boolean).join('') || '<div class="analysis-empty">数値なし</div>';
  $('ocrRaw').textContent = d.raw_text || d.notes || '';
  $('ocrResult').classList.add('visible');
}

function applyOcrData() {
  const d = state.ocrData; if (!d) return;
  if (d.sales) $('inputSales').value = d.sales;
  if (d.rides) $('inputRides').value = d.rides;
  if (d.target) $('inputTarget').value = d.target;
  readInputs(); updateKpi(); ruleAdvice(); persistState(); switchTab('home'); showToast('日報データを適用したで');
}

async function sendChat() {
  const text = $('chatInput').value.trim(); if (!text) return;
  $('chatInput').value = ''; appendChat('user', text);
  const thinking = appendChat('ai', '考え中...');
  $('chatSendBtn').disabled = true;
  try {
    const prompt = buildSituationPrompt(text);
    state.chatHistory.push({ role:'user', content:text });
    const reply = await callCoach({ mode:'chat', prompt, history:state.chatHistory.slice(-8), state });
    thinking.textContent = reply.text || String(reply);
    state.chatHistory.push({ role:'assistant', content:thinking.textContent });
    persistState();
  } catch(e) {
    thinking.textContent = 'AI接続エラー。Vercelの環境変数 ANTHROPIC_API_KEY を確認してな。';
  } finally {
    $('chatSendBtn').disabled = false;
  }
}

function appendChat(role, text) {
  const div = document.createElement('div');
  div.className = `chat-msg ${role}`;
  div.textContent = text;
  $('chatMessages').appendChild(div);
  $('chatMessages').scrollTop = $('chatMessages').scrollHeight;
  return div;
}

function saveLog() {
  readInputs();
  const now = new Date();
  const log = { date:now.toISOString(), label:`${now.getMonth()+1}/${now.getDate()}`, ...state };
  delete log.logs; delete log.chatHistory; delete log.currentFile; delete log.currentFileBase64;
  state.logs.unshift(log); state.logs = state.logs.slice(0,60);
  persistState(); renderHistory(); showToast('保存しました');
}

function renderHistory() {
  if (!state.logs.length) {
    $('historyList').innerHTML = '<div class="analysis-empty" style="padding:30px 0;text-align:center">まだ記録なし</div>';
    $('patternList').innerHTML = '<div class="analysis-empty">保存が増えると勝ち筋を表示</div>';
    return;
  }
  $('historyList').innerHTML = state.logs.map((l,i) => {
    const rate = l.target ? l.sales/l.target : 0;
    return `<div class="analysis-card" style="margin:0;padding:14px">
      <div style="display:flex;justify-content:space-between"><b>${escapeHtml(l.label)} / ${escapeHtml(l.place||'')}</b><b style="color:${rate>=.8?'var(--green)':rate>=.5?'var(--orange)':'var(--red)'}">${(rate*100).toFixed(1)}%</b></div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center;margin-top:10px">
        <div>¥${fmt(l.sales)}<br><small>売上</small></div><div>${l.rides}<br><small>乗車</small></div><div>${escapeHtml(l.people||'普通')}<br><small>人</small></div>
      </div>
      <button class="btn btn-ghost" onclick="deleteLog(${i})" style="margin-top:10px;padding:8px">削除</button>
    </div>`;
  }).join('');
  renderPatterns();
}

function renderPatterns() {
  const good = state.logs.filter(l => l.target && l.sales/l.target >= .8);
  if (!good.length) return $('patternList').innerHTML = '<div class="analysis-empty">達成率80%以上の保存が増えると抽出</div>';
  const places = {};
  good.forEach(l => { places[l.place] = (places[l.place]||0)+1; });
  const best = Object.entries(places).sort((a,b)=>b[1]-a[1])[0];
  $('patternList').innerHTML = item(`好調日の多い場所: ${best[0]} (${best[1]}回)`, true) + item('好調日は保存して、HTB/DiDi/Uberの鳴り場を育てる', true);
}
function deleteLog(i) { state.logs.splice(i,1); persistState(); renderHistory(); }

function switchTab(tab) {
  document.querySelectorAll('.tab-page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  $('tab-' + tab).classList.add('active');
  document.querySelector(`.nav-item[data-tab="${tab}"]`).classList.add('active');
}

function loadState() {
  try { Object.assign(state, JSON.parse(localStorage.getItem('taxiboost_state') || '{}')); } catch(e) {}
}
function persistState() {
  const copy = {...state};
  copy.currentFile = null; copy.currentFileBase64 = ''; copy.ocrData = null;
  localStorage.setItem('taxiboost_state', JSON.stringify(copy));
}
function showToast(msg) {
  $('toast').textContent = msg; $('toast').classList.add('show');
  setTimeout(() => $('toast').classList.remove('show'), 2600);
}
function escapeHtml(s='') {
  return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}
