// Editor de texto rico (no espírito do TinyMCE do Moodle), feito com contenteditable.
// Imagens vão para o bucket público lms-publico/<curso>/editor/. A exibição sempre passa por htmlSeguro().
import { sb } from './supabase.js';
import { esc, avisar, htmlSeguro, temHtml, incorporarVideo } from './ui.js';

const svg = (d) => `<svg class="ic" viewBox="0 0 24 24" style="width:18px;height:18px">${d}</svg>`;
const BOTOES = [
  ['bold', '<b>N</b>', 'Negrito'], ['italic', '<i>I</i>', 'Itálico'], ['underline', '<u>S</u>', 'Sublinhado'],
  ['|'],
  ['insertUnorderedList', svg('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>'), 'Lista'],
  ['insertOrderedList', svg('<path d="M10 6h10M10 12h10M10 18h10M4 4v4M3 18h3l-3 3h3"/>'), 'Lista numerada'],
  ['justifyLeft', svg('<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>'), 'Alinhar à esquerda'],
  ['justifyCenter', svg('<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>'), 'Centralizar'],
  ['|'],
  ['link', svg('<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>'), 'Link'],
  ['imagem', svg('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>'), 'Imagem'],
  ['video', svg('<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>'), 'Vídeo'],
  ['destaque', svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h10M7 14h6"/>'), 'Caixa de destaque'],
  ['insertHorizontalRule', svg('<path d="M3 12h18"/>'), 'Linha divisória'],
  ['|'],
  ['removeFormat', svg('<path d="M6 4h12M12 4l-4 16M4 20l16-16"/>'), 'Limpar formatação'],
  ['undo', svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'), 'Desfazer'],
  ['fonte', '&lt;/&gt;', 'Editar HTML']
];

// Cria o editor dentro de `alvo`. Retorna { valor() } com o HTML atual.
export function criarEditor(alvo, conteudo, { cursoId, altura = 220 } = {}) {
  const inicial = temHtml(conteudo) ? conteudo : htmlSeguro(conteudo);
  alvo.innerHTML = `<div class="editor"><div class="barra-editor" role="toolbar" aria-label="Formatação">
      <select data-bloco aria-label="Estilo do parágrafo"><option value="p">Parágrafo</option><option value="h2">Título</option><option value="h3">Subtítulo</option><option value="blockquote">Citação</option></select>
      ${BOTOES.map(([c, ic, r]) => c === '|' ? '<span class="sep"></span>' : `<button type="button" data-cmd="${c}" title="${r}" aria-label="${r}">${ic}</button>`).join('')}
      <label class="cor-texto" title="Cor do texto"><span>A</span><input type="color" value="#d9480f" aria-label="Cor do texto"></label>
    </div>
    <div class="entrada-editor" hidden><input type="text"><button type="button" class="botao" data-ok>Inserir</button><button type="button" class="botao secundario" data-cancelar>Cancelar</button></div>
    <div class="area conteudo-rico" contenteditable="true" style="min-height:${altura}px">${htmlSeguro(inicial)}</div>
    <textarea class="fonte" hidden style="min-height:${altura}px"></textarea>
    <input type="file" accept="image/*" hidden></div>`;
  const ed = alvo.querySelector('.editor');
  const area = ed.querySelector('.area'), fonte = ed.querySelector('.fonte'), arquivo = ed.querySelector('input[type=file]');
  const entrada = ed.querySelector('.entrada-editor'), campoEntrada = entrada.querySelector('input');
  let selecao = null, modoFonte = false;

  const guardar = () => { const s = getSelection(); if (s.rangeCount && area.contains(s.anchorNode)) selecao = s.getRangeAt(0).cloneRange(); };
  const restaurar = () => { area.focus(); if (selecao) { const s = getSelection(); s.removeAllRanges(); s.addRange(selecao); } };
  const cmd = (c, v = null) => { restaurar(); document.execCommand(c, false, v); guardar(); };
  area.addEventListener('keyup', guardar); area.addEventListener('mouseup', guardar); area.addEventListener('blur', guardar);

  // Pequena caixa de texto dentro do editor (no lugar do prompt do navegador)
  const pedir = (rotulo, exemplo = '') => new Promise((ok) => {
    guardar();
    entrada.hidden = false; campoEntrada.value = exemplo; campoEntrada.placeholder = rotulo; campoEntrada.setAttribute('aria-label', rotulo); campoEntrada.focus();
    const fim = (v) => { entrada.hidden = true; entrada.onclick = null; campoEntrada.onkeydown = null; ok(v); };
    entrada.onclick = (e) => { if (e.target.closest('[data-ok]')) fim(campoEntrada.value.trim()); if (e.target.closest('[data-cancelar]')) fim(''); };
    campoEntrada.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); fim(campoEntrada.value.trim()); } if (e.key === 'Escape') { e.stopPropagation(); fim(''); } };
  });

  ed.querySelector('.barra-editor').addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  ed.querySelector('[data-bloco]').onchange = (e) => { cmd('formatBlock', e.target.value); e.target.value = 'p'; };
  ed.querySelector('.cor-texto input').oninput = (e) => cmd('foreColor', e.target.value);

  ed.querySelector('.barra-editor').onclick = async (e) => {
    const b = e.target.closest('[data-cmd]');
    if (!b) return;
    const c = b.dataset.cmd;
    if (c === 'fonte') {
      modoFonte = !modoFonte;
      if (modoFonte) { fonte.value = area.innerHTML; } else { area.innerHTML = htmlSeguro(fonte.value); }
      area.hidden = modoFonte; fonte.hidden = !modoFonte; b.classList.toggle('ativo', modoFonte);
      return;
    }
    if (modoFonte) return;
    if (c === 'link') {
      const u = await pedir('Endereço do link (https://...)', 'https://');
      if (u && /^https?:\/\//.test(u)) cmd('createLink', u);
      return;
    }
    if (c === 'video') {
      const u = await pedir('URL do vídeo (YouTube, Vimeo ou Google Drive)');
      if (!u) return;
      const src = incorporarVideo(u);
      if (!src) { avisar('Não reconheci essa URL como vídeo.'); return; }
      cmd('insertHTML', `<div class="video-embed"><iframe src="${esc(src)}" allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div><p></p>`);
      return;
    }
    if (c === 'imagem') { guardar(); arquivo.click(); return; }
    if (c === 'destaque') { cmd('insertHTML', '<div class="caixa-destaque"><p>Escreva aqui o texto em destaque.</p></div><p></p>'); return; }
    cmd(c);
  };

  arquivo.onchange = async () => {
    const f = arquivo.files[0]; arquivo.value = '';
    if (!f) return;
    if (!cursoId) { avisar('Salve o curso antes de enviar imagens.'); return; }
    if (f.size > 10 * 1024 * 1024) { avisar('A imagem passa de 10 MB.'); return; }
    avisar('Enviando imagem…');
    const url = await enviarImagem(cursoId, f, 'editor');
    if (url) cmd('insertHTML', `<img src="${esc(url)}" alt="">`);
  };

  return {
    valor() {
      const h = (modoFonte ? fonte.value : area.innerHTML).trim();
      return /^(<p>(<br>)?<\/p>|<br>)?$/.test(h) ? '' : h;
    }
  };
}

// Envia uma imagem pública do curso e devolve a URL
export async function enviarImagem(cursoId, arquivo, pasta = 'imagens') {
  const nome = arquivo.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '-').toLowerCase();
  const caminho = `${cursoId}/${pasta}/${Date.now()}-${nome}`;
  const { error } = await sb.storage.from('lms-publico').upload(caminho, arquivo, { contentType: arquivo.type, cacheControl: '31536000' });
  if (error) { avisar('Falha no envio da imagem: ' + error.message); return null; }
  return sb.storage.from('lms-publico').getPublicUrl(caminho).data.publicUrl;
}
