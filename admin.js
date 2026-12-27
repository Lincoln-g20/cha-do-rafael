let F = [], atual, removidos = [];
const dlg = $('#dlg');
const vao = f => f.pessoas.filter(p => p.vai).length;
const sit = f => !f.respondido_em ? 'Pendente' : vao(f) ? 'Confirmado' : 'Não vai';
const quando = f => f.respondido_em ? new Date(f.respondido_em).toLocaleString('pt-BR') : '';
const norm = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const ok = r => { if (r.error) { alert(r.error.message); throw r.error; } return r.data; };
const nomes = f => f.pessoas.map(p => p.nome + (p.vai === true ? ' ✓' : p.vai === false ? ' ✗' : '')).join(', ');
const filtradas = () => F.filter(f => norm(f.nome + nomes(f)).includes(norm($('#q').value)) &&
  (!$('#sit').value || sit(f) === $('#sit').value || ($('#sit').value === 'sem-convite' && !f.convite_enviado_em)));
const envio = f => new Date(f.convite_enviado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
async function carregar() {
  F = ok(await db.from('familias').select('*,pessoas(*)').order('id'));
  const n = s => F.filter(f => sit(f) === s).length;
  const resp = F.length - n('Pendente');
  $('#cards').innerHTML = Object.entries({ 'Famílias': F.length, 'Convidados': F.reduce((a, f) => a + f.pessoas.length, 0), 'Convites enviados': F.filter(f => f.convite_enviado_em).length, 'Confirmaram': n('Confirmado'), 'Não vão': n('Não vai'), 'Pendentes': n('Pendente'),
    'Pessoas confirmadas': F.reduce((a, f) => a + vao(f), 0), 'Respostas': Math.round(100 * resp / (F.length || 1)) + '%' })
    .map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
  $('#graf').innerHTML = ['Confirmado', 'Não vai', 'Pendente'].map(s => `<p>${s}: ${n(s)}<span class="bar" style="display:block;width:${100 * n(s) / (F.length || 1)}%"></span></p>`).join('');
  desenhar();
}
function desenhar() {
  $('#tb').innerHTML = filtradas().map(f => `<tr><td>${esc(f.nome)}<td>${esc(nomes(f))}<td>${f.convite_enviado_em ? `<b class="env">✓ Enviado</b><br>${envio(f)}` : 'Não enviado'}<br><button class="mini np" onclick="marcar(${f.id}, ${!f.convite_enviado_em})">${f.convite_enviado_em ? 'Desmarcar' : 'Já enviei'}</button><td>${sit(f)}<td>${vao(f)}<td>${quando(f)}<td class="np"><button class="${f.convite_enviado_em ? 'sec' : ''}" onclick="convidar(${f.id})">${f.convite_enviado_em ? 'Reenviar convite' : 'Enviar convite'}</button>${vao(f) ? `<button class="feita" title="Enviar agradecimento pelo WhatsApp" onclick="enviar(${f.id})">✓ Confirmação registrada</button>` : ''}${f.respondido_em ? '' : `<button onclick="cobrar(${f.id})">Cobrar</button>`}<button onclick="editar(${f.id})">Editar</button><button class="sec" onclick="excluir(${f.id})">Excluir</button>`).join('');
}
function linha(p = { nome: '', vai: null }) {
  const d = document.createElement('div'); d.className = 'linha'; d.dataset.id = p.id || '';
  d.innerHTML = `<input value="${esc(p.nome)}" placeholder="Nome"><select><option value="">Pendente</option><option value="true">Vai</option><option value="false">Não vai</option></select><button class="sec" aria-label="Remover">✕</button>`;
  d.querySelector('select').value = String(p.vai ?? '');
  d.querySelector('button').onclick = () => { if (p.id) removidos.push(p.id); d.remove(); };
  $('#membros').append(d);
}
function editar(id) {
  atual = F.find(f => f.id === id); removidos = [];
  $('#nome').value = atual?.nome || ''; $('#membros').innerHTML = '';
  (atual?.pessoas || [undefined]).forEach(linha); dlg.showModal();
}
async function excluir(id) {
  if (!confirm('Excluir esta família e a resposta dela?')) return;
  ok(await db.from('familias').delete().eq('id', id)); carregar();
}
$('#salvar').onclick = async () => {
  const nome = $('#nome').value.trim();
  const P = [...document.querySelectorAll('.linha')].map(d => ({ id: +d.dataset.id, nome: d.querySelector('input').value.trim(), vai: JSON.parse(d.querySelector('select').value || 'null') })).filter(p => p.nome);
  if (!nome || !P.length) return alert('Informe a família e ao menos um integrante.');
  const id = atual?.id || ok(await db.from('familias').insert({ nome }).select().single()).id;
  ok(await db.from('familias').update({ nome, respondido_em: P.some(p => p.vai !== null) ? new Date().toISOString() : null }).eq('id', id));
  if (removidos.length) ok(await db.from('pessoas').delete().in('id', removidos));
  for (const { id: pid, ...p } of P) ok(pid ? await db.from('pessoas').update(p).eq('id', pid) : await db.from('pessoas').insert({ ...p, familia_id: id }));
  dlg.close(); carregar();
};
$('#add').onclick = () => linha();
$('#novo').onclick = () => editar();
$('#q').oninput = $('#sit').onchange = desenhar;
$('#csv').onclick = () => {
  const cel = v => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const linhas = [['Família', 'Integrantes', 'Situação', 'Vão', 'Atualizado'], ...filtradas().map(f => [f.nome, nomes(f), sit(f), vao(f), quando(f)])];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + linhas.map(l => l.map(cel).join(';')).join('\n')], { type: 'text/csv' }));
  a.download = 'convidados.csv'; a.click();
};
async function entrar() {
  const { data } = await db.auth.getSession();
  if (!data.session) return;
  if (!ok(await db.rpc('is_admin'))) { alert('Este usuário não é administrador.'); return db.auth.signOut(); }
  $('#login').hidden = true; $('#painel').hidden = false; await carregar();
  setInterval(() => dlg.open || carregar(), 15000);
}
$('#login').onsubmit = async e => {
  e.preventDefault();
  const { error } = await db.auth.signInWithPassword({ email: login($('#email').value), password: $('#senha').value });
  error ? alert('Login ou senha incorretos.') : entrar();
};
$('#sair').onclick = async () => { await db.auth.signOut(); location.reload(); };
entrar();
function login(v) { v = v.trim().toLowerCase(); return v.includes('@') ? v : v + '@chadorafael.app'; }
document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { $('#sit').value = b.dataset.s; desenhar(); });
$('#pdf').onclick = () => baixarPDF(['Confirmado', 'Não vai', 'Pendente'].map(s => [
  { Confirmado: 'Confirmados', 'Não vai': 'Cancelados', Pendente: 'Não respondidos' }[s],
  filtradas().filter(f => sit(f) === s).map(f => [f.nome, f.pessoas.map(p => p.nome + (p.vai === false ? ' (não vai)' : '')).join(', ')])
]).filter(g => g[1].length));
// Imagens carregadas antes, para o compartilhamento abrir direto no toque
const imagens = {};
['presente-M', 'presente-G', 'convite', 'agradecimento'].forEach(async n => { imagens[n] = new File([await (await fetch(n + '.jpg')).blob()], n + '.jpg', { type: 'image/jpeg' }); });
const imagemDe = f => f.tamanho ? 'presente-' + f.tamanho : 'convite';
async function compartilhar(nome, texto) {
  const arq = imagens[nome];
  if (arq && navigator.canShare?.({ files: [arq] })) {
    navigator.clipboard?.writeText(texto).catch(() => {});
    try { await navigator.share({ files: [arq], text: texto }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  window.open('https://wa.me/?text=' + encodeURIComponent(texto + '\n\n🖼️ Ver imagem:\n' + new URL(nome + '.jpg', location.href).href), '_blank');
  return true;
}
const linkDe = f => new URL('./?c=' + f.codigo, location.href).href;
// Observações entre parênteses, como "(avó de Lincoln)", só aparecem no painel
const semObs = n => n.replace(/\s*\([^)]*\)/g, '').trim();
const juntar = nomes => { const l = nomes.map(semObs); return l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l.at(-1) : l[0]; };
// Mensagens do WhatsApp: *negrito* e _itálico_; cada bloco fica separado por uma linha em branco
const TITULO = '💙 *CHÁ DE FRALDAS DO RAFAEL* 💙';
const EVENTO = '📅 *Sábado, 13/02/2027*\n🕒 *15h*\n📍 *Ares Atlântico*\nAv. Almirante Alexandrino de Alencar, 517';
const montar = (...blocos) => blocos.filter(Boolean).join('\n\n');
async function marcar(id, enviado) {
  const quando = enviado ? new Date().toISOString() : null;
  ok(await db.from('familias').update({ convite_enviado_em: quando }).eq('id', id));
  const f = F.find(x => x.id === id); if (f) f.convite_enviado_em = quando;
  carregar();
}
function convidar(id) {
  const f = F.find(x => x.id === id);
  if (!f.convite_enviado_em) return mandarConvite(id);
  $('#rtxt').textContent = `O convite de ${f.nome} já foi enviado em ${envio(f)}. Quer enviar de novo?`;
  $('#rsim').onclick = () => { $('#reenvio').close(); mandarConvite(id); };
  $('#reenvio').showModal();
}
async function mandarConvite(id) {
  const f = F.find(x => x.id === id), v = f.pessoas.length > 1;
  const foi = await compartilhar(imagemDe(f), montar(TITULO,
    `Oi, *${juntar(f.pessoas.map(p => p.nome))}*!`,
    `${v ? 'Venham' : 'Venha'} comemorar com a gente a chegada do Rafael! 🥰`,
    EVENTO,
    f.tamanho && `🎁 *Sugestão de presente*\nFralda tamanho ${f.tamanho} + mimo`,
    `✅ *${v ? 'Confirmem' : 'Confirme'} a presença até 13/01/2027*\n${linkDe(f)}`,
    `_Esperamos ${v ? 'vocês' : 'você'} com muito carinho!_`));
  if (foi) await marcar(id, true);
}
function enviar(id) {
  const f = F.find(x => x.id === id), vem = f.pessoas.filter(p => p.vai).map(p => p.nome), v = vem.length > 1;
  compartilhar('agradecimento', montar(TITULO,
    `Oi, *${juntar(vem)}*!`,
    '✅ *Agradecemos a confirmação!*\nObrigado por fazer parte desse momento tão especial na vida do Rafael! 🥰',
    EVENTO,
    `✏️ *Precisa alterar a resposta?*\n${linkDe(f)}`,
    `_Estamos esperando ${v ? 'vocês' : 'você'} com muito carinho!_`));
}
function cobrar(id) {
  const f = F.find(x => x.id === id), v = f.pessoas.length > 1;
  window.open('https://wa.me/?text=' + encodeURIComponent(montar(TITULO,
    `Oi, *${juntar(f.pessoas.map(p => p.nome))}*!`,
    `Passando para lembrar: ainda não recebemos a confirmação ${v ? 'de vocês' : 'da sua presença'}. 🥰`,
    EVENTO,
    `⏰ *${v ? 'Confirmem' : 'Confirme'} até 13/01/2027*\n${linkDe(f)}`,
    `_Esperamos ${v ? 'vocês' : 'você'} com muito carinho!_`)), '_blank');
}
// Recuperação de senha: o e-mail é digitado na hora e não fica no código
$('#esqueci').onclick = () => $('#rec').showModal();
$('#frec').onsubmit = async e => {
  e.preventDefault();
  const botao = $('#frec button');
  if (botao.disabled) return; // evita pedir dois e-mails: só um dos links funcionaria
  botao.disabled = true; botao.textContent = 'Enviando...';
  let error;
  try {
    ({ error } = await db.auth.resetPasswordForEmail($('#erec').value.trim().toLowerCase(), { redirectTo: new URL('admin.html', location.href).href }));
  } catch (e) { error = e; }
  botao.disabled = false; botao.textContent = 'Enviar link';
  if (error?.status === 429) return alert('Limite de envios atingido. Use o último e-mail recebido ou tente de novo em 1 hora.');
  if (error) return alert('Não foi possível enviar agora. Aguarde alguns minutos e tente de novo.');
  $('#rec').close(); alert('Se o e-mail for o do organizador, o link chegará em alguns minutos. Confira também o spam.');
};
// hashInicial é guardado no admin.html antes de o Supabase limpar o endereço
const retorno = new URLSearchParams(hashInicial.slice(1));
const abrirNova = () => $('#nova').open || $('#nova').showModal();
db.auth.onAuthStateChange(evento => { if (evento === 'PASSWORD_RECOVERY') abrirNova(); });
if (retorno.get('type') === 'recovery') db.auth.getSession().then(({ data }) => {
  data.session ? abrirNova() : alert('Não foi possível abrir este link. Peça um novo em "Esqueci a senha".');
});
if (retorno.get('error') || retorno.get('error_code')) {
  history.replaceState(null, '', location.pathname);
  setTimeout(() => alert('Este link venceu ou já foi usado. Se você recebeu mais de um e-mail, abra o mais recente. Se não funcionar, peça outro em "Esqueci a senha".'), 100);
}
$('#fnova').onsubmit = async e => {
  e.preventDefault();
  if ($('#s1').value !== $('#s2').value) return alert('As senhas não são iguais.');
  const { error } = await db.auth.updateUser({ password: $('#s1').value });
  if (error) return alert('Não foi possível salvar. Use uma senha diferente da anterior.');
  $('#nova').close(); alert('Senha alterada.');
};
