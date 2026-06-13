const $ = (q, root=document) => root.querySelector(q);
const $$ = (q, root=document) => [...root.querySelectorAll(q)];

const STORE_KEY = 'gieokhae.rebuild.v1';
const DEFAULT_STATE = {
  memories: [],
  settings: { theme:'clean', font:'system', quote:true, polaroid:false },
  profile: { name:'나', photo:'' },
  albumCode: 'GIEOK-' + Math.random().toString(36).slice(2,7).toUpperCase(),
  selectedDate: todayISO(),
  viewDate: todayISO().slice(0,7) + '-01'
};
let state = loadState();
let selectedPhotos = [];
let editingDate = todayISO();
let saving = false;

const quotes = [
  ['행복은 당신의 경험이 아닌 당신의 기억이다.', '오스카 레반트'],
  ['신은 우리에게 추억을 주셨기에, 우리는 한겨울에도 장미를 품을 수 있다.', 'J.M. 배리'],
  ['과거의 향기는 라일락 꽃밭보다 향기가 진하다.', '프란츠 투생'],
  ['오늘의 특별한 순간들은 내일의 추억들이다.', '알라딘'],
  ['끝났다고 슬퍼하지 마라. 그냥 그런 일이 일어났다는 것에 미소 지어라.', '닥터 수스'],
  ['추억은 우리가 절대 추방당할 수 없는 유일한 지상낙원이다.', '장 파울'],
  ['그래, 인생은 단 한 번의 추억여행이야.', '김정한'],
  ['사진은 영원히 지나간 순간을, 다시 올 수 없는 순간을 남겨준다.', '칼 라거펠트'],
  ['언젠가 추억이 될 수 있도록, 경험과 같은 무형의 것에 써라.', '예레미야 서'],
  ['청춘은 일시적인 소유일 뿐, 나머지 인생은 그것을 추억하는 시간이라네.', '앙드레 지드'],
  ['소중한 것들은 그리 오래 머물지 않는다. 간직할 것이라고는 기억밖에 없으니까.', '황선미, 마당을 나온 암탉'],
  ['단지 사진기로 사진만 찍지 말고, 당신의 마음으로 추억을 찍어라.', '미상']
];

function todayISO(){
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0,10);
}
function loadState(){
  try { return { ...DEFAULT_STATE, ...JSON.parse(localStorage.getItem(STORE_KEY) || '{}') }; }
  catch { return structuredClone(DEFAULT_STATE); }
}
function saveState(){ localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
function formatDate(iso){ return iso.replaceAll('-', '.'); }
function formatKoreanDate(iso){
  const d = new Date(iso + 'T00:00:00');
  const days = ['일','월','화','수','목','금','토'];
  return `${d.getFullYear()}년 ${d.getMonth()+1}월 ${d.getDate()}일 ${days[d.getDay()]}요일`;
}

function getMemory(date){ return state.memories.find(m => m.date === date && m.albumCode === state.albumCode); }
function upsertMemory(memory){
  const idx = state.memories.findIndex(m => m.date === memory.date && m.albumCode === state.albumCode);
  if(idx >= 0) state.memories[idx] = { ...state.memories[idx], ...memory, updatedAt: Date.now() };
  else state.memories.push({ ...memory, id: crypto.randomUUID(), createdAt: Date.now(), updatedAt: Date.now() });
  state.memories.sort((a,b)=> b.date.localeCompare(a.date));
  saveState();
}
function showToast(text){ const t=$('#toast'); t.textContent=text; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),1600); }

function applySettings(){
  document.body.classList.toggle('theme-polaroid', state.settings.theme === 'polaroid');
  document.body.classList.toggle('theme-dark', state.settings.theme === 'dark');
  document.body.classList.toggle('polaroid-on', !!state.settings.polaroid || state.settings.theme === 'polaroid');
  ['font-pretendard','font-suit','font-noto'].forEach(c=>document.body.classList.remove(c));
  if(state.settings.font === 'pretendard') document.body.classList.add('font-pretendard');
  if(state.settings.font === 'suit') document.body.classList.add('font-suit');
  if(state.settings.font === 'noto') document.body.classList.add('font-noto');
  $$('#themeOptions button').forEach(b => b.classList.toggle('active', b.dataset.theme === state.settings.theme));
  $$('#fontOptions button').forEach(b => b.classList.toggle('active', b.dataset.font === state.settings.font));
  $('#quoteToggle').checked = !!state.settings.quote;
  $('#polaroidToggle').checked = !!state.settings.polaroid;
  $('#quoteCard').classList.toggle('hidden', !state.settings.quote);
}

function renderQuote(){
  const slot = Math.floor(Date.now() / (1000*60*60*4));
  const [text, author] = quotes[slot % quotes.length];
  $('#quoteCard').innerHTML = `<div>${escapeHTML(text)}</div><span class="author">- ${escapeHTML(author)}</span>`;
}
function escapeHTML(str=''){ return String(str).replace(/[&<>'"]/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[s])); }

function renderAll(){
  applySettings(); renderQuote(); renderHome(); renderCalendar(); renderSettings();
}
function renderHome(){
  $('#heroDate').textContent = formatKoreanDate(todayISO());
  $('#todayTitle').textContent = formatDate(todayISO());
  const today = getMemory(todayISO());
  $('#todayPreview').outerHTML = today ? memoryCard(today, false, 'todayPreview') : `<div id="todayPreview" class="empty-state">아직 오늘 남긴 기억이 없어요.</div>`;
  const memories = state.memories.filter(m => m.albumCode === state.albumCode);
  $('#memoryCount').textContent = memories.length;
  $('#recentList').innerHTML = memories.slice(0,5).map(m => memoryCard(m, true)).join('') || `<div class="empty-state">아직 쌓인 기억이 없어요.</div>`;
  $$('.edit-memory').forEach(btn => btn.onclick = () => openComposer(btn.dataset.date));
}
function memoryCard(m, showButton=true, id=''){
  const sub = [m.place, m.menu ? `메뉴 ${m.menu}` : ''].filter(Boolean).join(' · ');
  const authorName = escapeHTML(m.author || state.profile?.name || '나');
  return `<div ${id ? `id="${id}"` : ''} class="memory-item">
    <img class="thumb" src="${m.photos[0]}" alt="대표 사진">
    <div>
      <h3>${formatDate(m.date)}</h3>
      <p>${authorName}${sub ? ' · ' + escapeHTML(sub) : ''}</p>
      ${m.note ? `<p>${escapeHTML(m.note)}</p>` : ''}
      ${m.photos.length > 1 ? `<div class="photo-stack">${m.photos.slice(1).map(p=>`<img class="mini-photo" src="${p}" alt="추가 사진">`).join('')}</div>` : ''}
    </div>
    ${showButton ? `<button class="secondary edit-memory" data-date="${m.date}">수정</button>` : ''}
  </div>`;
}
function renderCalendar(){
  const view = new Date(state.viewDate + 'T00:00:00');
  const year = view.getFullYear(), month = view.getMonth();
  $('#monthTitle').textContent = `${year}.${String(month+1).padStart(2,'0')}`;
  $('#weekRow').innerHTML = ['일','월','화','수','목','금','토'].map(d=>`<div>${d}</div>`).join('');
  const first = new Date(year, month, 1);
  const last = new Date(year, month+1, 0);
  const blanks = first.getDay();
  let html = '';
  for(let i=0;i<blanks;i++) html += `<button class="day-cell blank" disabled></button>`;
  for(let d=1; d<=last.getDate(); d++){
    const iso = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const m = getMemory(iso);
    html += `<button class="day-cell ${iso===state.selectedDate?'selected':''}" data-date="${iso}">
      ${m ? `<img class="calendar-photo" src="${m.photos[0]}" alt="${d}일 사진"><span class="calendar-dim"></span>` : ''}
      <span class="day-num">${d}</span>
      ${m ? `<span class="dot"></span>` : ''}
    </button>`;
  }
  $('#calendarGrid').innerHTML = html;
  $$('.day-cell[data-date]').forEach(c => c.onclick = () => { state.selectedDate = c.dataset.date; saveState(); renderCalendar(); });
  $('#selectedDateTitle').textContent = formatDate(state.selectedDate);
  const selected = getMemory(state.selectedDate);
  $('#selectedDetail').outerHTML = selected ? detailHTML(selected) : `<div id="selectedDetail" class="empty-state">이 날의 기록이 아직 없어요.</div>`;
}
function detailHTML(m){
  return `<div id="selectedDetail">
    <div class="detail-photos">${m.photos.map(p=>`<img src="${p}" alt="기록 사진">`).join('')}</div>
    <div class="detail-meta">
      ${m.note ? `<div class="detail-note">${escapeHTML(m.note)}</div>` : ''}
      ${m.menu ? `<div>그날 메뉴 · ${escapeHTML(m.menu)}</div>` : ''}
      ${m.place ? `<div>장소 · ${escapeHTML(m.place)}</div>` : ''}
      <button class="secondary edit-memory" data-date="${m.date}">수정하기</button>
    </div>
  </div>`;
}
function renderSettings(){
  $('#albumCode').value = state.albumCode;
  const profile = state.profile || DEFAULT_STATE.profile;
  $('#profileNameInput').value = profile.name || '나';
  const avatar = $('#profileAvatarPreview');
  const initial = $('#profileInitial');
  if(profile.photo){
    avatar.src = profile.photo;
    avatar.hidden = false;
    initial.hidden = true;
  }else{
    avatar.removeAttribute('src');
    avatar.hidden = true;
    initial.hidden = false;
    initial.textContent = (profile.name || '나').trim().slice(0,1) || '나';
  }
}

async function saveProfilePhoto(file){
  if(!file) return;
  state.profile = state.profile || { name:'나', photo:'' };
  state.profile.photo = await fileToDataURL(file);
  saveState();
  renderSettings();
  showToast('프로필 사진이 저장됐어요.');
}

function saveProfile(){
  const name = ($('#profileNameInput').value.trim() || '나').slice(0,16);
  state.profile = state.profile || { name:'나', photo:'' };
  state.profile.name = name;
  state.memories.forEach(memory => {
    if(!memory.author || memory.author === '나') memory.author = name;
  });
  saveState();
  renderAll();
  showToast('프로필이 저장됐어요.');
}

function removeProfilePhoto(){
  state.profile = state.profile || { name:'나', photo:'' };
  state.profile.photo = '';
  saveState();
  renderSettings();
  showToast('프로필 사진을 제거했어요.');
}

function openScreen(id){
  $$('.nav-tab').forEach(t => t.classList.toggle('active', t.dataset.screen === id));
  $$('.screen').forEach(s => s.classList.toggle('active', s.id === id));
  renderAll();
}

function openComposer(date=todayISO()){
  editingDate = date;
  const m = getMemory(date);
  $('#memoryDate').value = date;
  $('#noteInput').value = m?.note || '';
  $('#menuInput').value = m?.menu || '';
  $('#placeInput').value = m?.place || '';
  selectedPhotos = m?.photos ? [...m.photos] : [];
  $('#saveMemoryBtn').disabled = false;
  $('#saveMemoryBtn').textContent = '저장하기';
  renderPhotoPreview();
  renderMoodGrid(m?.mood || '');
  $('#composerBackdrop').classList.add('show');
  $('#composerBackdrop').setAttribute('aria-hidden','false');
}
function closeComposer(){
  $('#composerBackdrop').classList.remove('show');
  $('#composerBackdrop').setAttribute('aria-hidden','true');
  saving = false;
}
function renderPhotoPreview(){
  $('#photoPreview').innerHTML = selectedPhotos.map((src,i)=>`<div class="photo-wrap"><img src="${src}" alt="선택 사진 ${i+1}"><button class="remove-photo" data-i="${i}" aria-label="사진 삭제">×</button></div>`).join('');
  $$('.remove-photo').forEach(b => b.onclick = () => { selectedPhotos.splice(Number(b.dataset.i),1); renderPhotoPreview(); });
}
function renderMoodGrid(active=''){
  const positions = ['0% 0%','50% 0%','100% 0%','0% 50%','50% 50%','100% 50%','0% 100%','50% 100%','100% 100%'];
  $('#moodGrid').innerHTML = positions.map((pos,i)=>`<button class="mood-btn ${active==i?'active':''}" data-mood="${i}" style="background-position:${pos}" aria-label="기분 ${i+1}"></button>`).join('');
  $$('.mood-btn').forEach(btn => btn.onclick = () => { $$('.mood-btn').forEach(b=>b.classList.remove('active')); btn.classList.add('active'); });
}
function fileToDataURL(file){
  return new Promise((resolve,reject)=>{
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
async function handleFiles(files){
  const list = [...files].slice(0, 3 - selectedPhotos.length);
  const urls = await Promise.all(list.map(fileToDataURL));
  selectedPhotos = [...selectedPhotos, ...urls].slice(0,3);
  renderPhotoPreview();
  $('#photoInput').value = '';
}
async function saveMemory(){
  if(saving) return;
  if(selectedPhotos.length < 1){ showToast('사진을 1장 이상 선택해 주세요.'); return; }
  saving = true;
  const btn = $('#saveMemoryBtn'); btn.disabled = true; btn.textContent = '저장 중...';
  const date = $('#memoryDate').value || todayISO();
  const activeMood = $('.mood-btn.active')?.dataset.mood || '';
  upsertMemory({
    albumCode: state.albumCode,
    date,
    photos: [...selectedPhotos],
    note: $('#noteInput').value.trim(),
    menu: $('#menuInput').value.trim(),
    place: $('#placeInput').value.trim(),
    mood: activeMood,
    author: state.profile?.name || '나'
  });
  state.selectedDate = date;
  state.viewDate = date.slice(0,7) + '-01';
  saveState();
  renderAll();
  closeComposer();
  showToast('저장됐어요.');
}

function exportData(){
  const payload = {
    app: '기억해',
    version: 'apple-a-2.0',
    exportedAt: new Date().toISOString(),
    state
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `gieokhae-backup-${todayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast('백업 파일을 만들었어요.');
}

function normalizeImportedState(raw){
  const imported = raw?.state || raw;
  if(!imported || !Array.isArray(imported.memories)) throw new Error('invalid');
  return {
    ...DEFAULT_STATE,
    ...imported,
    settings: { ...DEFAULT_STATE.settings, ...(imported.settings || {}) },
    profile: { ...DEFAULT_STATE.profile, ...(imported.profile || {}) },
    memories: imported.memories.filter(m => m && m.date && Array.isArray(m.photos)).map(m => ({
      ...m,
      albumCode: m.albumCode || imported.albumCode || state.albumCode,
      photos: m.photos.slice(0,3)
    })),
    selectedDate: imported.selectedDate || todayISO(),
    viewDate: imported.viewDate || todayISO().slice(0,7) + '-01',
    albumCode: imported.albumCode || state.albumCode
  };
}

function importData(file){
  if(!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try{
      const parsed = JSON.parse(reader.result);
      state = normalizeImportedState(parsed);
      saveState();
      renderAll();
      showToast('백업 파일을 불러왔어요.');
    }catch{
      showToast('불러올 수 없는 파일이에요.');
    }
    $('#importFile').value = '';
  };
  reader.readAsText(file);
}

function bindEvents(){
  $$('.nav-tab').forEach(t => t.onclick = () => openScreen(t.dataset.screen));
  $('#openComposerHome').onclick = () => openComposer(todayISO());
  $('#openComposerToday').onclick = () => openComposer(todayISO());
  $('#openComposerSelected').onclick = () => openComposer(state.selectedDate);
  $('#closeComposer').onclick = closeComposer;
  $('#composerBackdrop').onclick = e => { if(e.target.id === 'composerBackdrop') closeComposer(); };
  $('#photoAddBtn').onclick = () => $('#photoInput').click();
  $('#photoInput').onchange = e => handleFiles(e.target.files);
  $('#saveMemoryBtn').onclick = saveMemory;
  $('#profileAvatarBtn').onclick = () => $('#profilePhotoInput').click();
  $('#profilePhotoInput').onchange = e => saveProfilePhoto(e.target.files[0]).finally(() => { $('#profilePhotoInput').value = ''; });
  $('#saveProfileBtn').onclick = saveProfile;
  $('#removeProfilePhotoBtn').onclick = removeProfilePhoto;
  $('#memoryDate').onchange = e => { editingDate = e.target.value; const m = getMemory(editingDate); if(m){ selectedPhotos = [...m.photos]; $('#noteInput').value=m.note||''; $('#menuInput').value=m.menu||''; $('#placeInput').value=m.place||''; renderPhotoPreview(); renderMoodGrid(m.mood||''); }};
  $('#prevMonth').onclick = () => { const d = new Date(state.viewDate + 'T00:00:00'); d.setMonth(d.getMonth()-1); state.viewDate = d.toISOString().slice(0,10); saveState(); renderCalendar(); };
  $('#nextMonth').onclick = () => { const d = new Date(state.viewDate + 'T00:00:00'); d.setMonth(d.getMonth()+1); state.viewDate = d.toISOString().slice(0,10); saveState(); renderCalendar(); };
  $('#themeOptions').onclick = e => { const b=e.target.closest('button[data-theme]'); if(!b) return; state.settings.theme=b.dataset.theme; saveState(); renderAll(); };
  $('#fontOptions').onclick = e => { const b=e.target.closest('button[data-font]'); if(!b) return; state.settings.font=b.dataset.font; saveState(); renderAll(); };
  $('#quoteToggle').onchange = e => { state.settings.quote=e.target.checked; saveState(); renderAll(); };
  $('#polaroidToggle').onchange = e => { state.settings.polaroid=e.target.checked; saveState(); renderAll(); };
  $('#exportBtn').onclick = exportData;
  $('#importBtn').onclick = () => $('#importFile').click();
  $('#importFile').onchange = e => importData(e.target.files[0]);
  $('#newCodeBtn').onclick = () => { $('#albumCode').value = 'GIEOK-' + Math.random().toString(36).slice(2,7).toUpperCase(); };
  $('#saveCodeBtn').onclick = () => { state.albumCode = ($('#albumCode').value.trim() || state.albumCode).toUpperCase(); saveState(); renderAll(); showToast('공유 코드가 저장됐어요.'); };
  $('#clearBtn').onclick = () => { if(confirm('이 기기에 저장된 기록을 모두 삭제할까요?')){ state.memories=[]; saveState(); renderAll(); showToast('삭제했어요.'); }};
}

bindEvents();
renderAll();

setInterval(renderQuote, 60 * 1000);
