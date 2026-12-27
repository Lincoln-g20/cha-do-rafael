// PDF simples (A4), sem bibliotecas. grupos = [[situação, [[família, integrantes]]]]
function baixarPDF(grupos) {
  const linhas = [['Chá de Fraldas do Rafael', 16], ['Gerado em ' + new Date().toLocaleString('pt-BR'), 10]];
  for (const [titulo, fams] of grupos) {
    linhas.push(['', 10], [`${titulo}: ${fams.length} família(s)`, 13]);
    for (const [nome, quem] of fams) (`${nome}  -  ${quem}`.match(/.{1,90}(\s|$)|.{1,90}/g) || []).forEach((t, i) => linhas.push([(i ? '    ' : '') + t, 10]));
  }
  const limpa = t => t.replace(/[^\x20-\x7e\xa0-\xff]/g, ' ').replace(/[\\()]/g, '\\$&');
  const paginas = [];
  for (let i = 0; i < linhas.length; i += 48) paginas.push(linhas.slice(i, i + 48));
  const o = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Count ${paginas.length}/Kids[${paginas.map((_, i) => 4 + i * 2 + ' 0 R').join(' ')}]>>`,
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>'];
  paginas.forEach((p, i) => {
    const c = p.map(([t, s], n) => `BT /F ${s} Tf 40 ${800 - n * 16} Td (${limpa(t)}) Tj ET`).join('\n');
    o.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F 3 0 R>>>>/Contents ${5 + i * 2} 0 R>>`, `<</Length ${c.length}>>stream\n${c}\nendstream`);
  });
  let pdf = '%PDF-1.4\n';
  const pos = o.map((x, i) => { const at = pdf.length; pdf += `${i + 1} 0 obj\n${x}\nendobj\n`; return at; });
  const xref = pdf.length;
  pdf += `xref\n0 ${o.length + 1}\n0000000000 65535 f \n` + pos.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size ${o.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([Uint8Array.from(pdf, c => c.charCodeAt(0))], { type: 'application/pdf' }));
  a.download = 'convidados.pdf'; document.body.append(a); a.click(); a.remove();
}
