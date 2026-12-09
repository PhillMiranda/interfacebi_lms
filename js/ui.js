// Utilitários de interface: escape, ícones, avisos, janela, formatação e HTML seguro.
import DOMPurify from 'https://cdn.jsdelivr.net/npm/dompurify@3.2.4/+esm';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICONES = {
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  fechar: '<path d="M6 6l12 12M18 6L6 18"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  lua: '<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>',
  auto: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  arquivo: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/>',
  url: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>',
  pagina: '<path d="M5 3h14v18H5zM9 8h6M9 12h6M9 16h3"/>',
  pasta: '<path d="M3 6h6l2 2h10v11H3z"/>',
  livro: '<path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M4 17a3 3 0 0 1 3-3h11"/>',
  tarefa: '<path d="M9 4h6v3H9z"/><path d="M15 5h3v16H6V5h3M9 13l2 2 4-4"/>',
  questionario: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.5V14M12 17.5v.01"/>',
  forum: '<path d="M17 8h3v10l-3-2H9v-3"/><path d="M4 4h11v9H8l-4 3z"/>',
  escolha: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  h5p: '<path d="M12 3l9 5v8l-9 5-9-5V8z"/><path d="M12 8v8M8 10l4-2 4 2"/>',
  rotulo: '<path d="M4 7h16M4 12h10M4 17h13"/>',
  videoconferencia: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3"/><circle cx="9" cy="12" r="2"/>',
  glossario: '<path d="M4 4h12a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M8 8h6M8 12h4"/>',
  wiki: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  licao: '<path d="M4 6h6v6H4zM14 12h6v6h-6zM10 9h4v6"/>',
  pesquisa: '<path d="M9 4h6v3H9z"/><path d="M15 5h3v16H6V5h3M9 12h6M9 16h4"/>',
  basedados: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  scorm: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 15l3-6 3 4 2-2"/>',
  lti: '<path d="M14 4h6v6M20 4l-9 9M10 6H5v13h13v-5"/>',
  laboratorio: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/>'
};
export const icone = (nome, tamanho) =>
  `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"${tamanho ? ` style="width:${tamanho}px;height:${tamanho}px"` : ''}>${ICONES[nome] || ''}</svg>`;

// Nomes e cores de finalidade iguais aos do Moodle
export const TIPOS = {
  arquivo: ['Arquivo', 'conteudo'], url: ['URL', 'conteudo'], video: ['Vídeo', 'conteudo'], pagina: ['Página', 'conteudo'],
  pasta: ['Pasta', 'conteudo'], livro: ['Livro', 'conteudo'], rotulo: ['Área de texto e mídia', 'conteudo'],
  tarefa: ['Tarefa', 'avaliacao'], questionario: ['Questionário', 'avaliacao'], forum: ['Fórum', 'colaboracao'],
  escolha: ['Escolha', 'comunicacao'], h5p: ['Interativo', 'interativa'], videoconferencia: ['Videoconferência', 'comunicacao'],
  glossario: ['Glossário', 'colaboracao'], wiki: ['Wiki', 'colaboracao'], licao: ['Lição', 'interativa'], pesquisa: ['Pesquisa', 'comunicacao'],
  basedados: ['Base de dados', 'colaboracao'], scorm: ['Pacote SCORM', 'interativa'], lti: ['Ferramenta externa', 'interativa'], laboratorio: ['Laboratório de avaliação', 'avaliacao']
};
export const iconeAtividade = (tipo, tamanho = 40) =>
  `<span class="icone-ativ" style="background:var(--ativ-${TIPOS[tipo]?.[1] || 'conteudo'});width:${tamanho}px;height:${tamanho}px">${icone(tipo, Math.round(tamanho * 0.55))}</span>`;

let temporizador;
export function avisar(mensagem) {
  const el = document.getElementById('toast');
  el.textContent = mensagem;
  el.classList.add('visivel');
  clearTimeout(temporizador);
  temporizador = setTimeout(() => el.classList.remove('visivel'), 2600);
}

export function abrirJanela(titulo, html, classe = '') {
  const alvo = document.getElementById('janela');
  alvo.innerHTML = `<div class="fundo-janela" data-fechar="1"><div class="janela ${classe}" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
    <header><h2 style="margin:0">${esc(titulo)}</h2><button class="botao-icone" data-fechar="1" aria-label="Fechar">${icone('fechar')}</button></header>${html}</div></div>`;
  alvo.querySelector('.janela button')?.focus();
}
export function fecharJanela() { document.getElementById('janela').innerHTML = ''; }

export const moeda = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const data = (d) => d ? new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '';
export const dataHora = (d) => d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
export const estrelas = (n) => `<span class="estrelas" aria-label="${Number(n).toFixed(1)} de 5">${'★'.repeat(Math.round(n))}${'☆'.repeat(5 - Math.round(n))}</span>`;
export const iniciais = (nome) => String(nome || '?').split(' ').filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase();

// Detecta o provedor do vídeo pela URL e devolve a URL de incorporação
export function incorporarVideo(url) {
  if (!url) return null;
  let m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/);
  if (m) return `https://www.youtube-nocookie.com/embed/${m[1]}`;
  m = url.match(/vimeo\.com\/(\d+)/);
  if (m) return `https://player.vimeo.com/video/${m[1]}`;
  m = url.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  if (m) return `https://drive.google.com/file/d/${m[1]}/preview`;
  if (ehArquivoVideo(url)) return url;
  return null;
}

// Vídeo em arquivo (MP4/WebM) hospedado no próprio LMS (/cursos/...) ou em endereço https
export const ehArquivoVideo = (url) => /^(\/[\w\-./]+|https:\/\/[^\s?#]+)\.(mp4|webm)(\?.*)?$/i.test(url || '');

// Player do vídeo: <video> para arquivo, <iframe> para YouTube, Vimeo e Drive
export function playerVideo(url, titulo, { autoplay = false, classe = 'video' } = {}) {
  const src = incorporarVideo(url);
  if (!src) return '';
  if (ehArquivoVideo(url)) {
    const poster = url.replace(/\/videos\/([\w-]+)\.(mp4|webm)$/i, '/img/poster-$1.webp');
    return `<video class="${classe} arquivo" src="${esc(src)}" ${poster !== url ? `poster="${esc(poster)}"` : ''} controls playsinline preload="metadata" ${autoplay ? 'autoplay' : ''} title="${esc(titulo)}"></video>`;
  }
  return `<iframe class="${classe}" src="${esc(src)}${autoplay ? '?autoplay=1' : ''}" title="${esc(titulo)}" allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
}

// ---------------------------------------------------------------- HTML seguro
// Conteúdo do editor é HTML; texto antigo sem tags vira parágrafos. Tudo passa pelo DOMPurify.
const HOSTS_IFRAME = /^https:\/\/(www\.youtube-nocookie\.com|www\.youtube\.com|player\.vimeo\.com|drive\.google\.com)\//;
let ganchos = false;
function prepararPurificador() {
  if (ganchos) return;
  ganchos = true;
  DOMPurify.addHook('uponSanitizeElement', (no, dados) => {
    if (dados.tagName === 'iframe' && !HOSTS_IFRAME.test(no.getAttribute('src') || '')) no.remove();
  });
  DOMPurify.addHook('afterSanitizeAttributes', (no) => {
    if (no.tagName === 'A' && no.getAttribute('href')) { no.setAttribute('target', '_blank'); no.setAttribute('rel', 'noopener noreferrer'); }
    if (no.tagName === 'IMG') no.setAttribute('loading', 'lazy');
  });
}
export const temHtml = (t) => /<\/?[a-z][\s\S]*>/i.test(String(t || ''));
export function htmlSeguro(texto) {
  if (!texto) return '';
  if (!temHtml(texto)) return String(texto).split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
  prepararPurificador();
  return DOMPurify.sanitize(texto, { ADD_TAGS: ['iframe'], ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'target', 'playsinline'], FORBID_ATTR: ['onerror', 'onload'] });
}

// H5P por link de incorporação (h5p.com, h5p.org ou Lumi Cloud)
export function incorporarH5P(url) {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol === 'https:' && /(^|\.)(h5p\.com|h5p\.org|lumi\.education|lumi\.cloud)$/.test(u.hostname)) return u.href;
  } catch (e) {}
  // Interativo publicado junto com o LMS (pasta /cursos): mesma origem, abre sem restrição
  if (/^\/cursos\/[\w\-./]+\.html$/.test(url)) return url;
  return null;
}
