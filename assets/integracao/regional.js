// Escala regional adicionada sem modificar as bases municipais e estimadas.
const regionalData=JSON.parse(document.getElementById('data-regional').textContent);
const activeDataMunicipal=activeData;
activeData=function(){return $('dataset').value==='census'&&$('scale').value==='regional'?regionalData:activeDataMunicipal()};
const territoryField=document.querySelector('label[for="territory"]');
function refreshScales(){
 $('scale').innerHTML='<option value="">Selecione a escala</option><option value="municipal">Municipal</option>'+($('dataset').value==='census'?'<option value="regional">Regional</option>':'');
 $('scale').value='';
}
refreshTerritories=function(){
 const regional=$('scale').value==='regional'&&$('dataset').value==='census';
 if(territoryField)territoryField.textContent=regional?'Região':'Município';
 const prompt=regional?'Selecione a região':'Selecione o município';
 $('territory').innerHTML=`<option value="">${prompt}</option>`+municipalities().map(([code,name])=>`<option value="${esc(code)}">${esc(name)}${regional?'':' (RJ)'}</option>`).join('');
 $('territory').value='';
 $('municipal-list').innerHTML=regional?'':municipalities().map(([code,name],i)=>`<label><input id="mc${code}" type="checkbox" ${i<2?'checked':''}> ${esc(name)}</label>`).join('');
 $('mode').innerHTML='<option value="compare">Comparação entre anos</option><option value="single">Consulta de um ano</option>'+(!regional&&municipalities().length>1?'<option value="municipal">Comparação entre municípios</option>':'');
 $('mode').value='compare';$('municipal-options').hidden=true;
};
territoryLabel=function(){const name=municipalities().find(([code])=>code===$('territory').value)?.[1]||'';return name+($('scale').value==='regional'?'':' (RJ)')};
const csvMunicipal=csvText;
csvText=function(){
 if($('scale').value!=='regional')return csvMunicipal();
 const m=selection(),keys=['escala_territorial','codigo_territorio','territorio','ano','indicador','valor','unidade','base_territorial','id_boletim','natureza_dado','fonte'];
 const rows=series(m).filter(r=>$('year').value==='all'||String(r.ano)===$('year').value);
 const quote=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
 return [keys,...rows.map(r=>keys.map(k=>k==='escala_territorial'?'regional':k==='codigo_territorio'?r.codigo_municipio:k==='territorio'?r.municipio:r[k]))].map(row=>row.map(quote).join(',')).join('\r\n');
};
$('scale').addEventListener('change',()=>{refreshTerritories();$('guidance').textContent=$('scale').value==='regional'?'Selecione a região.':$('scale').value?'Selecione o município.':'Comece selecionando a escala territorial.';});
$('dataset').addEventListener('change',()=>{refreshScales();refreshTerritories();});
$('territory').addEventListener('change',()=>{if($('territory').value)$('guidance').textContent='Selecione a área temática disponível para este território.';});
$('theme').addEventListener('change',()=>{if($('theme').value)$('guidance').textContent='Selecione um indicador para o território escolhido.';});
const resetMunicipal=reset;
reset=function(){resetMunicipal();refreshTerritories();};
// Listeners anteriores guardam a função de reset original; completar a limpeza.
$('reset').addEventListener('click',refreshTerritories);
$('reset-result').addEventListener('click',refreshTerritories);
refreshScales();refreshTerritories();
const renderBeforeRegional=render;
render=function(){renderBeforeRegional();if($('scale').value==='regional'){
 $('details').innerHTML=$('details').innerHTML.replace(/<dt>Situação<\/dt><dd>.*?<\/dd>/g,'')+'<dt>Escala territorial</dt><dd>Regional — Norte Fluminense, recorte de nove municípios</dd><dt>Agregação</dt><dd>Contagens somadas; percentuais e razões calculados sobre os totais regionais.</dd>';
}};

