/* Extensão da Central de Indicadores: consulta confirmada, comparação e relatório. */
(function(){
'use strict';
const root=document.querySelector('.nfd-central');if(!root)return;
const byId=id=>document.getElementById(id),safe=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const author='Gabriel Joaquim de Freitas Neto',institution='LESCE / CCH / UENF',project='Norte Fluminense em Dados';
const publicURL='https://gabrielfneto.github.io/norte-fluminense-em-dados/indicadores.html';
const modes={compare:'Comparação entre anos',single:'Consulta de um ano',municipal:'Comparação entre municípios',trajectories:'Trajetórias de dois municípios'};
let executed=null,restoreInProgress=false;
const normalUnit=m=>m.unidade;
const fmt=(v,key)=>v===null||!Number.isFinite(Number(v))?'Não disponível':new Intl.NumberFormat('pt-BR',{minimumFractionDigits:key.startsWith('pop_')?0:2,maximumFractionDigits:key.startsWith('pop_')?0:2}).format(Number(v));
const signed=(v,key)=>(v>0?'+':'')+fmt(v,key);
const fullLabel=()=>territoryLabel();
const sourceFor=(dataset,year)=>dataset==='compat'?`IBGE/SIDRA — tabela ${year===2010?'4709':'9514'}`:dataset==='estimates'?'Ministério da Saúde/RIPSA — DEM.1.01':`IBGE/SIDRA — tabela ${{2000:'1552',2010:'3107',2022:'9514'}[year]||'não identificada'}`;
function unitDifference(meta,delta){return meta.unidade==='%'?`${signed(delta,meta.indicador)} pontos percentuais`:`${signed(delta,meta.indicador)} ${meta.unidade}`;}
function cleanRow(r,meta,base,role='consulta'){
 return {...r,valor:Number(r.valor),unidade:normalUnit(meta),tabela_sidra:base==='compat'?(Number(r.ano)===2010?'4709':'9514'):base==='estimates'?'não se aplica':({2000:'1552',2010:'3107',2022:'9514'}[r.ano]||''),id_boletim:base==='estimates'?'':String(r.codigo_municipio)==='3301009'?'B01-S01-BT001':'B01-S01-BT002',fonte:sourceFor(base,Number(r.ano)),papel:role};
}
function referenceRows(meta,years){return regionalData.obs.filter(r=>r.indicador===meta.indicador&&years.includes(Number(r.ano))).sort((a,b)=>a.ano-b.ano).map(r=>cleanRow(r,meta,'census','referencia_regional'));}
const refField=document.createElement('fieldset');refField.id='regional-reference-control';refField.className='nfd-reference-control';refField.hidden=true;refField.innerHTML='<legend>Referência regional</legend><label><input id="show-region" type="checkbox"> Mostrar o Norte Fluminense em uma tabela de referência separada</label><p class="subtle">A região reúne os nove municípios. Percentuais e razões usam os totais regionais, sem média simples dos resultados municipais.</p>';
byId('period-step').append(refField);
const actions=document.createElement('div');actions.className='nfd-report-actions';actions.innerHTML='<button type="button" id="print-query">Imprimir consulta / Salvar em PDF</button><button type="button" id="download-figure">Baixar gráfico (PNG)</button><button type="button" id="copy-query-link">Copiar link da consulta</button><p id="export-status" role="status" aria-live="polite"></p>';
byId('summary').append(actions);
const regionArea=document.createElement('section');regionArea.id='regional-reference-result';regionArea.className='panel';regionArea.hidden=true;byId('content').append(regionArea);
const credit=document.createElement('section');credit.id='query-attribution';credit.className='panel';byId('content').append(credit);
byId('year').setAttribute('aria-label','Filtrar os anos da tabela');
const printArea=document.createElement('article');printArea.id='nfd-print-report';printArea.setAttribute('aria-label','Relatório da consulta');document.body.append(printArea);
function syncModes(){
 const mode=byId('mode'),can=byId('dataset').value==='census'&&byId('scale').value==='municipal'&&municipalities().length>1;
 if(can&&!mode.querySelector('option[value="trajectories"]')){const o=document.createElement('option');o.value='trajectories';o.textContent=modes.trajectories;mode.append(o);}
 if(!can)mode.querySelector('option[value="trajectories"]')?.remove();
 refField.hidden=!can; if(!can)byId('show-region').checked=false;
}
const oldModeChange=modeChange;
modeChange=function(){
 if(byId('mode').value!=='trajectories'){oldModeChange();return;}
 byId('comparison-years').hidden=false;byId('single-year').hidden=true;byId('municipal-options').hidden=false;
 byId('guidance').textContent='Selecione dois municípios e pelo menos dois anos para comparar as trajetórias.';
};
const oldSelectedYears=selectedYears;
selectedYears=function(){return byId('mode').value==='trajectories'?availableYears().filter(y=>byId('y'+y)?.checked):oldSelectedYears();};
byId('mode').addEventListener('change',()=>{modeChange();const legend=byId('municipal-options').querySelector('legend');if(legend)legend.textContent=byId('mode').value==='trajectories'?'Municípios das trajetórias — selecione exatamente dois':'Municípios para comparar — selecione pelo menos dois';});
for(const id of ['dataset','scale','reset','reset-result'])byId(id).addEventListener(id.startsWith('reset')?'click':'change',syncModes);
syncModes();
function infoFields(meta,rows){
 return [['Identificador',meta.indicador],['Território',byId('mode').value==='municipal'||byId('mode').value==='trajectories'?[...new Set(rows.map(r=>r.municipio))].join('; '):fullLabel()],['Período consultado',selectedYears().join(', ')],['Cobertura disponível',availableYears().join(', ')],['Unidade',meta.unidade],['População de referência',meta.universo],['Fonte', [...new Set(rows.map(r=>sourceFor(byId('dataset').value,Number(r.ano))))].join('; ')],['Periodicidade',byId('dataset').value==='estimates'?'Anual':'Censitária'],['Fórmula',meta.formula],['Referência territorial',byId('dataset').value==='compat'?'População total na referência territorial de 2022; sem redistribuição por sexo e idade.':byId('dataset').value==='estimates'?'Conforme metodologia da fonte das estimativas.':'Contagens originais nos territórios considerados em cada censo.']];
}
function yearsOptions(){return selectedYears().map(Number).sort((a,b)=>a-b);}
function queryRows(meta){
 const ys=yearsOptions();if(byId('mode').value!=='trajectories')return series(meta).map(r=>cleanRow(r,meta,byId('dataset').value));
 const codes=municipalCodes();return activeData().obs.filter(r=>r.indicador===meta.indicador&&codes.includes(String(r.codigo_municipio))&&ys.includes(Number(r.ano))).sort((a,b)=>a.municipio.localeCompare(b.municipio,'pt-BR')||a.ano-b.ano).map(r=>cleanRow(r,meta,'census'));
}
function longTable(rows,meta,caption){return `<table class="nfd-result-table"><caption>${safe(caption)}</caption><thead><tr><th scope="col">Território</th><th scope="col">Ano</th><th scope="col">Valor</th><th scope="col">Unidade</th></tr></thead><tbody>${rows.map(r=>`<tr><th scope="row">${safe(r.municipio)}</th><td>${Number(r.ano)}</td><td>${fmt(r.valor,meta.indicador)}</td><td>${safe(meta.unidade)}</td></tr>`).join('')}</tbody></table>`;}
function trajectoryChart(meta,rows,years){
 const codes=municipalCodes(),w=1020,h=420,left=100,right=250,top=50,bottom=55,max=Math.max(1,...rows.map(r=>r.valor))*1.15;
 const x=year=>left+(year-years[0])/(years.at(-1)-years[0])*(w-left-right),y=val=>h-bottom-val/max*(h-top-bottom),colors=['#142D4E','#087E8B'];
 let svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" class="chart nfd-trajectory-chart" role="img" aria-label="${safe(meta.nome)}: trajetórias de dois municípios"><title>${safe(meta.nome)} — trajetórias municipais</title><desc>${safe(rows.map(r=>`${r.municipio}, ${r.ano}: ${fmt(r.valor,meta.indicador)} ${meta.unidade}`).join('; '))}</desc>`;
 for(let t=0;t<=4;t++){const val=max*t/4;svg+=`<line x1="${left}" x2="${w-right}" y1="${y(val)}" y2="${y(val)}" stroke="#dce3eb"/><text x="${left-12}" y="${y(val)+5}" text-anchor="end" fill="#526984" font-size="16">${fmt(val,meta.indicador)}</text>`;}
 years.forEach(year=>svg+=`<text x="${x(year)}" y="${h-15}" text-anchor="middle" font-size="17" fill="#526984">${year}</text>`);
 codes.forEach((code,i)=>{const group=rows.filter(r=>String(r.codigo_municipio)===code).sort((a,b)=>a.ano-b.ano);const color=colors[i];let segment=[];const flush=()=>{if(segment.length>1)svg+=`<polyline points="${segment.join(' ')}" fill="none" stroke="${color}" stroke-width="3" ${i?'stroke-dasharray="8 5"':''}/>`;segment=[]};
 years.forEach(year=>{const r=group.find(r=>Number(r.ano)===year);if(r)segment.push(`${x(year)},${y(r.valor)}`);else flush();});flush();
 group.forEach(r=>{svg+=`<g tabindex="0" role="img" aria-label="${safe(r.municipio)}, ${r.ano}: ${fmt(r.valor,meta.indicador)} ${safe(meta.unidade)}"><title>${safe(r.municipio)} · ${r.ano}: ${fmt(r.valor,meta.indicador)}</title><circle cx="${x(r.ano)}" cy="${y(r.valor)}" r="6" fill="${color}" stroke="white" stroke-width="2"/></g>`;});
 svg+=`<line x1="${w-right+20}" x2="${w-right+55}" y1="${55+i*60}" y2="${55+i*60}" stroke="${color}" stroke-width="3" ${i?'stroke-dasharray="8 5"':''}/><text x="${w-right+65}" y="${60+i*60}" fill="${color}" font-size="15">${safe(group[0]?.municipio||code)}</text>`;
 });return '<div class="nfd-chart-box"><p><strong>Trajetórias municipais</strong></p>'+svg+'</svg><p class="nfd-chart-help">As linhas conectam os censos selecionados; não representam medições anuais. A tabela apresenta todos os valores. O eixo vertical começa em zero.</p></div>';
}
function renderTrajectories(meta,rows){
 byId('name').textContent=meta.nome;byId('definition').textContent=meta.definicao;byId('unit').textContent='Unidade: '+meta.unidade;byId('interpretation').textContent=meta.interpretacao;byId('limits').textContent=meta.limites;
 byId('chart').innerHTML=trajectoryChart(meta,rows,yearsOptions());byId('table').innerHTML=longTable(rows,meta,meta.nome+' — municípios e anos selecionados');
 byId('comparison').hidden=false;
 const codes=municipalCodes();byId('comparison').innerHTML='<h3>O que mudou em cada município?</h3>'+codes.map(code=>{const rr=rows.filter(r=>String(r.codigo_municipio)===code).sort((a,b)=>a.ano-b.ano),a=rr[0],b=rr.at(-1),delta=b.valor-a.valor;return `<p><strong>${safe(a.municipio)}:</strong> de ${fmt(a.valor,meta.indicador)} em ${a.ano} para ${fmt(b.valor,meta.indicador)} em ${b.ano}. Diferença: ${safe(unitDifference(meta,delta))}. ${a.valor===0?'Variação relativa não calculável: o valor inicial é zero.':'Variação relativa: '+signed(delta/a.valor*100,'percentual')+'%.'}</p>`;}).join('')+'<p class="subtle">A diferença usa o último valor menos o primeiro, separadamente para cada município. Variações relativas não são participações populacionais e não explicam suas causas.</p>';
 byId('reading').textContent='A comparação acompanha o mesmo indicador em dois municípios, nos censos selecionados. Os valores devem ser lidos na unidade indicada.';
 byId('context').textContent='Trajetórias municipais · População e Demografia';byId('query').textContent=activeData().label+' · '+meta.nome+' · '+yearsOptions().join(', ');byId('wizard').hidden=true;byId('summary').hidden=false;byId('content').hidden=false;
}
function cloneSvg(prefix='report'){
 const original=byId('chart').querySelector('svg');if(!original)return '';
 const svg=original.cloneNode(true);svg.setAttribute('xmlns','http://www.w3.org/2000/svg');svg.querySelectorAll('.nfd-chart-tooltip').forEach(n=>n.remove());svg.querySelectorAll('[tabindex]').forEach(n=>n.removeAttribute('tabindex'));
 const ids=new Map([...svg.querySelectorAll('[id]')].map(n=>[n.id,prefix+'-'+n.id]));
 [svg,...svg.querySelectorAll('*')].forEach(n=>{if(n.id&&ids.has(n.id))n.id=ids.get(n.id);for(const attr of [...n.attributes]){let value=attr.value;ids.forEach((next,old)=>{value=value.split(`url(#${old})`).join(`url(#${next})`);if(attr.name==='aria-labelledby')value=value.split(' ').map(x=>x===old?next:x).join(' ');});n.setAttribute(attr.name,value);}});
 return new XMLSerializer().serializeToString(svg);
}
function snapshot(){
 const meta=selection(),base=byId('dataset').value,rows=queryRows(meta),years=yearsOptions(),reference=byId('show-region').checked&&base==='census'&&byId('scale').value==='municipal'?referenceRows(meta,years):[];
 const fields=infoFields(meta,rows);byId('details').innerHTML=fields.map(([k,v])=>`<dt>${safe(k)}</dt><dd>${safe(v)}</dd>`).join('');
 if(byId('mode').value==='municipal')byId('query').textContent=activeData().label+' · '+meta.nome+' · Comparação entre municípios em '+years[0];
 regionArea.hidden=!reference.length;regionArea.innerHTML=reference.length?'<h2>Referência regional</h2><p>O conjunto dos nove municípios é apresentado separadamente. Percentuais e razões são calculados sobre os totais regionais.</p>'+longTable(reference,meta,meta.nome+' — Norte Fluminense'):'';
 const url=new URL(publicURL);const selectedCodes=byId('mode').value==='municipal'||byId('mode').value==='trajectories'?municipalCodes():[];
 const params={nfd_base:base,nfd_escala:byId('scale').value,nfd_territorio:byId('territory').value,nfd_indicador:meta.indicador,nfd_modo:byId('mode').value,nfd_anos:years.join(','),nfd_municipios:selectedCodes.join(','),nfd_regiao:reference.length?'1':'0'};Object.entries(params).forEach(([k,v])=>{if(v!=='')url.searchParams.set(k,v)});
 const now=new Date(),date=new Intl.DateTimeFormat('pt-BR',{dateStyle:'long',timeZone:'America/Sao_Paulo'}).format(now),sources=[...new Set([...rows,...reference].map(r=>r.fonte))].join('; ');
 executed=JSON.parse(JSON.stringify({meta,base,label:activeData().label,mode:byId('mode').value,scale:byId('scale').value,territory:fullLabel(),years,rows,reference,fields,sources,url:url.href,date,iso:now.toISOString(),svg:cloneSvg('nfd-relatorio'),reading:byId('reading').textContent,comparison:byId('comparison').hidden?'':byId('comparison').innerHTML}));
 executed.citation=`FREITAS NETO, Gabriel Joaquim de. ${meta.nome}: ${modes[executed.mode].toLowerCase()}, ${years.join(', ')}. Norte Fluminense em Dados, relatório de consulta. ${institution}. Disponível em: ${executed.url}. Consulta realizada em: ${date}.`;
 credit.innerHTML='<h2>Fonte e elaboração</h2><p><strong>Fonte dos dados:</strong> '+safe(sources)+'.</p><p><strong>Elaboração e responsabilidade técnica:</strong> '+safe(author)+' — '+safe(project)+' · '+safe(institution)+'.</p><details><summary>Como citar esta consulta</summary><p>'+safe(executed.citation)+'</p></details>';
 if(!restoreInProgress&&/^https?:$/.test(location.protocol))try{history.replaceState(null,'',url.pathname+url.search)}catch{}
 byId('export-status').textContent='O relatório e os downloads correspondem à consulta confirmada acima.';
}
function invalid(message,event){byId('guidance').textContent=message;event.preventDefault();event.stopImmediatePropagation();return false;}
byId('consult').addEventListener('click',event=>{
 if(!byId('scale').value||!byId('territory').value||!byId('theme').value||!selection()){invalid('Complete a seleção de território, tema e indicador.',event);return;}
 const mode=byId('mode').value,ys=yearsOptions(),codes=municipalCodes();
 if((mode==='compare'||mode==='trajectories')&&ys.length<2){invalid('Selecione pelo menos dois anos para comparar.',event);return;}
 if(mode==='municipal'&&codes.length<2){invalid('Selecione pelo menos dois municípios.',event);return;}
 if(mode==='trajectories'&&codes.length!==2){invalid('Selecione exatamente dois municípios para as trajetórias.',event);return;}
 const rows=queryRows(selection());if(!rows.length||rows.some(r=>!Number.isFinite(r.valor))){invalid('Não há valores válidos para essa seleção. Revise os filtros.',event);return;}
 if(mode==='trajectories'){
  if(codes.some(c=>ys.some(y=>!rows.some(r=>String(r.codigo_municipio)===c&&Number(r.ano)===y)))){invalid('A comparação exige valores disponíveis para os dois municípios em todos os anos selecionados.',event);return;}
  event.preventDefault();event.stopImmediatePropagation();renderTrajectories(selection(),rows);snapshot();byId('summary').scrollIntoView({behavior:'smooth',block:'start'});
 }
},true);
byId('consult').addEventListener('click',()=>{if(!byId('summary').hidden&&selection())snapshot();});
byId('chart').addEventListener('click',event=>{if(event.target.closest('#chart-scale')&&executed&&!byId('summary').hidden)executed.svg=cloneSvg('nfd-relatorio');});
function downloadFile(content,type,name){const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function csv(snapshot){
 const fields=['escala_territorial','codigo_territorio','territorio','ano','indicador','nome_indicador','conjunto_dados','valor','unidade','base_territorial','tabela_sidra','natureza_dado','fonte','data_referencia','edicao_fonte','id_boletim','papel','elaboracao','instituicao','url_consulta','data_consulta'];
 const quote=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const all=[...snapshot.rows,...snapshot.reference].map(r=>({...r,escala_territorial:String(r.codigo_municipio)==='NFD_NORTE_FLUMINENSE_9'?'regional':'municipal',codigo_territorio:r.codigo_municipio,territorio:r.municipio,indicador:snapshot.meta.indicador,nome_indicador:snapshot.meta.nome,conjunto_dados:snapshot.label,elaboracao:author+' — '+project,instituicao:institution,url_consulta:snapshot.url,data_consulta:snapshot.iso}));
 return [fields,...all.map(r=>fields.map(k=>r[k]))].map(row=>row.map(quote).join(',')).join('\r\n');
}
byId('download').addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();if(!executed)return;downloadFile('\ufeff'+csv(executed),'text/csv;charset=utf-8',executed.meta.indicador+'_'+executed.years.join('-')+'_nfd.csv');},true);
function report(s){
 return `<header class="nfd-report-header"><img src="assets/identidade_visual/logo_horizontal_escuro_nfd.svg" alt="Norte Fluminense em Dados"><div><strong>Relatório da consulta</strong><br>${safe(institution)}<br>Consulta realizada em ${safe(s.date)}</div></header><h1>${safe(s.meta.nome)}</h1><p>${safe(modes[s.mode])} · ${safe(s.label)}</p><p><strong>Territórios:</strong> ${safe([...new Set(s.rows.map(r=>r.municipio))].join('; '))}. <strong>Anos:</strong> ${safe(s.years.join(', '))}. <strong>Unidade:</strong> ${safe(s.meta.unidade)}.</p><p>${safe(s.meta.definicao)}</p><figure class="nfd-report-figure">${s.svg}<figcaption>Fonte: ${safe(s.sources)}. Elaboração: ${safe(author)} — ${safe(project)}.</figcaption></figure>${longTable(s.rows,s.meta,'Valores da consulta')}${s.comparison?'<section><h2>Comparação dos resultados</h2>'+s.comparison+'</section>':''}${s.reference.length?'<section><h2>Referência regional</h2><p>Contagens somadas; proporções e razões calculadas sobre os totais regionais.</p>'+longTable(s.reference,s.meta,'Norte Fluminense — nove municípios')+'</section>':''}<section><h2>Definição e cuidados de leitura</h2><p><strong>Fórmula:</strong> ${safe(s.meta.formula)}.</p><p>${safe(s.meta.interpretacao)}</p><p>${safe(s.meta.limites)}</p></section><section class="nfd-report-citation"><h2>Fonte e responsabilidade técnica</h2><p><strong>Fonte dos dados:</strong> ${safe(s.sources)}.</p><p><strong>Elaboração e responsabilidade técnica:</strong> ${safe(author)} — ${safe(project)} · ${safe(institution)}.</p><h2>Como citar esta consulta</h2><p>${safe(s.citation)}</p></section><footer class="nfd-report-footer">${safe(project)} · ${safe(author)} · ${safe(institution)}<br>${safe(s.url)}</footer>`;
}
byId('print-query').addEventListener('click',()=>{if(!executed)return;printArea.innerHTML=report(executed);document.body.classList.add('nfd-report-printing');window.print();});
window.addEventListener('beforeprint',()=>{if(executed){printArea.innerHTML=report(executed);document.body.classList.add('nfd-report-printing');}});
window.addEventListener('afterprint',()=>document.body.classList.remove('nfd-report-printing'));
function exportSvg(s){
 const doc=new DOMParser().parseFromString(s.svg,'image/svg+xml'),graph=doc.documentElement,box=(graph.getAttribute('viewBox')||'0 0 960 330').split(/\s+/).map(Number),w=box[2],h=box[3];
 const wrap=t=>{const words=t.split(' '),out=[];let line='';words.forEach(x=>{if((line+' '+x).length>105){out.push(line);line=x}else line+=(line?' ':'')+x});if(line)out.push(line);return out};
 const header=[...wrap(s.meta.nome),...wrap('Territórios: '+[...new Set(s.rows.map(r=>r.municipio))].join('; ')),...wrap(modes[s.mode]+' · '+s.years.join(', ')+' · Unidade: '+s.meta.unidade)],offset=70+header.length*24;
 const footer=[...wrap('Fonte: '+s.sources+'.'),...wrap('Elaboração: '+author+' — '+project+'.'),...wrap(institution+' · Consulta: '+s.date+'.'),...wrap(publicURL)],fh=footer.length*20+35;
 const content=[...graph.childNodes].map(n=>new XMLSerializer().serializeToString(n)).join('');
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w+50} ${h+offset+fh}" role="img" aria-label="${safe(s.meta.nome)}"><rect width="100%" height="100%" fill="white"/><g font-family="Arial,sans-serif"><text x="25" y="30" font-size="22" font-weight="bold" fill="#142D4E">Norte Fluminense em Dados</text>${header.map((t,i)=>`<text x="25" y="${60+i*24}" font-size="16" fill="#142D4E">${safe(t)}</text>`).join('')}<g transform="translate(25,${offset})">${content}</g>${footer.map((t,i)=>`<text x="25" y="${h+offset+25+i*20}" font-size="13" fill="#263445">${safe(t)}</text>`).join('')}</g></svg>`;
}
byId('download-figure').addEventListener('click',async()=>{
 if(!executed)return;
 const snapshot=executed,button=byId('download-figure');button.disabled=true;byId('export-status').textContent='Preparando imagem PNG…';
 let sourceURL=null;
 try{
  const svg=exportSvg(snapshot),doc=new DOMParser().parseFromString(svg,'image/svg+xml'),box=doc.documentElement.getAttribute('viewBox').split(/\s+/).map(Number),scale=2;
  sourceURL=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
  const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('Não foi possível preparar o gráfico.'));img.src=sourceURL;});
  const canvas=document.createElement('canvas');canvas.width=Math.ceil(box[2]*scale);canvas.height=Math.ceil(box[3]*scale);
  const context=canvas.getContext('2d');if(!context)throw new Error('A exportação PNG não está disponível neste navegador.');
  context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(img,0,0,canvas.width,canvas.height);
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Não foi possível gerar o PNG.')),'image/png'));
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=snapshot.meta.indicador+'_'+snapshot.years.join('-')+'_nfd.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  byId('export-status').textContent='Gráfico PNG gerado com fontes e créditos.';
 }catch(error){byId('export-status').textContent=error.message||'Não foi possível gerar o PNG. Tente novamente.';}
 finally{if(sourceURL)URL.revokeObjectURL(sourceURL);button.disabled=false;}
});
byId('copy-query-link').addEventListener('click',async()=>{if(!executed)return;try{await navigator.clipboard.writeText(executed.url);byId('export-status').textContent='Link da consulta copiado.';}catch{byId('export-status').textContent='Link desta consulta: '+executed.url;}});
function restore(){
 const q=new URLSearchParams(location.search);if(!q.has('nfd_base'))return;
 restoreInProgress=true;
 try{
  const set=(id,v)=>{const e=byId(id);if(![...e.options].some(o=>o.value===v))throw Error('opção indisponível');e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));};
  set('dataset',q.get('nfd_base'));set('scale',q.get('nfd_escala'));set('territory',q.get('nfd_territorio'));set('theme','B01');set('indicator',q.get('nfd_indicador'));set('mode',q.get('nfd_modo'));
  const ys=(q.get('nfd_anos')||'').split(',').map(Number);availableYears().forEach(y=>{if(byId('y'+y))byId('y'+y).checked=ys.includes(y)});if(byId('mode').value==='single'||byId('mode').value==='municipal')set('period',String(ys[0]));
  const codes=(q.get('nfd_municipios')||'').split(',');municipalities().forEach(([code])=>{if(byId('mc'+code))byId('mc'+code).checked=codes.includes(code)});byId('show-region').checked=q.get('nfd_regiao')==='1'&&!refField.hidden;byId('consult').click();
 }catch{byId('guidance').textContent='Não foi possível restaurar todos os filtros do link. Monte uma nova consulta com as opções disponíveis.';}finally{restoreInProgress=false;}
}
restore();
})();
