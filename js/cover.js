/* 로딩 화면: 처음 켤 때와, 처음 여는 맵을 만들 때 덮는다. 모양은 index.html 의 #load */
const box = document.getElementById('load'), text = document.getElementById('loadT');
/* 화면이 한 번 그려진 뒤에 이어 간다. 창이 가려져 있으면 그림이 멈추므로 시간으로도 넘어간다 */
export const painted = () => new Promise(done => { const t = setTimeout(done, 300); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); done(); }, 0)); });
export function showLoad(s) { text.textContent = s; box.classList.remove('off'); }
export function hideLoad() { box.classList.add('off'); }