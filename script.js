const res = $('#res'), msg = t => res.innerHTML = `<p>${t}</p>`;
const codigo = window.CODIGO || new URLSearchParams(location.search).get('c');
$('#abrir').onclick = async () => {
  document.body.classList.add('passo');
  if (!codigo) return msg('Para confirmar, abra o link que você recebeu no WhatsApp. Se não encontrar, peça um novo aos organizadores.');
  msg('Carregando…');
  const { data: f, error } = await db.rpc('familia_do_link', { c: codigo });
  if (error) return msg('Não foi possível carregar. Atualize a página e tente novamente.');
  if (!f) return msg('Este link não é válido. Peça um novo aos organizadores.');
  res.innerHTML = `<h2>${esc(f.nome)}</h2><p>Marque quem vai comparecer.</p>` +
    f.pessoas.map(p => `<label class="p"><input type="checkbox" value="${p.id}" ${p.vai ? 'checked' : ''}> ${esc(p.nome)}</label>`).join('') +
    '<button id="ok">Confirmar resposta</button><button id="nao" class="sec">Ninguém poderá ir</button>';
  const enviar = async ids => {
    $('#ok').disabled = $('#nao').disabled = true;
    const { data, error } = await db.rpc('confirmar_link', { c: codigo, ids });
    if (error) return msg(esc(error.code === 'P0001' ? error.message : 'Não foi possível salvar. Tente novamente.'));
    res.innerHTML = data.vai ? '<p class="registrada">✓ CONFIRMAÇÃO REGISTRADA</p><h2>Muito obrigado! 💙</h2><p>Obrigado por fazer parte desse momento tão especial na vida do Rafael!</p><p>Estamos esperando vocês com muito carinho!</p>'
      : '<p class="registrada">✓ RESPOSTA REGISTRADA</p><p>Obrigado por avisar. Sentiremos sua falta! 💙</p>';
  };
  $('#ok').onclick = () => {
    const ids = [...res.querySelectorAll(':checked')].map(c => +c.value);
    ids.length ? enviar(ids) : alert('Marque quem vai ou toque em "Ninguém poderá ir".');
  };
  $('#nao').onclick = () => enviar([]);
};
