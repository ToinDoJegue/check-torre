javascript:(function(){
var old=document.getElementById('__chkMapa');
if(old){old.remove();return;}
var sel=String(window.getSelection()||'').trim();
var el=document.querySelector('.address-section .address');
var d=document.createElement('div');
d.id='__chkMapa';
d.style.cssText='position:fixed;top:10px;right:10px;width:400px;max-height:92vh;overflow:auto;background:#fff;color:#111;border:2px solid #333;border-radius:8px;padding:12px;z-index:2147483647;font:13px Arial,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.35)';
d.innerHTML='<div style="font-weight:bold;margin-bottom:6px">Torre mais próxima + inoperantes <button id="__mx" style="float:right">X</button></div>'
+'<label>KML exportado do mapa de torres (cole o texto)</label>'
+'<textarea id="__mKml" style="width:100%;height:70px;box-sizing:border-box"></textarea>'
+'<label>Torres inoperantes (copie da planilha com cabeçalho)</label>'
+'<textarea id="__mTor" style="width:100%;height:90px;box-sizing:border-box"></textarea>'
+'<label>Endereço do cliente (ou "lat, lon")</label>'
+'<textarea id="__mEnd" style="width:100%;height:44px;box-sizing:border-box"></textarea>'
+'<label>Raio (km): <input id="__mRad" type="number" value="3" min="0.1" step="0.5" style="width:70px"></label> '
+'<button id="__mGo">Verificar</button>'
+'<div id="__mOut" style="margin-top:8px;white-space:pre-wrap"></div>';
document.body.appendChild(d);
document.getElementById('__mEnd').value=el?el.textContent.trim():sel;
document.getElementById('__mx').onclick=function(){d.remove();};
document.getElementById('__mGo').onclick=async function(){
var out=document.getElementById('__mOut');
out.textContent='Processando...';
try{
var R=6371;
var rad=function(x){return x*Math.PI/180;};
var num=function(s){return parseFloat(String(s).trim().replace(',','.'));};
var dist=function(a,b){var dLa=rad(b[0]-a[0]),dLo=rad(b[1]-a[1]);var h=Math.sin(dLa/2)*Math.sin(dLa/2)+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(dLo/2)*Math.sin(dLo/2);return 2*R*Math.asin(Math.sqrt(h));};
var raio=parseFloat(document.getElementById('__mRad').value)||3;
var kml=document.getElementById('__mKml').value;
var tor=document.getElementById('__mTor').value;
var endTxt=document.getElementById('__mEnd').value.trim();
if(!kml.trim()||!tor.trim()||!endTxt)throw new Error('Preencha o KML, a planilha e o endereço.');

/* torres do mapa (KML) */
var xml=new DOMParser().parseFromString(kml,'text/xml');
var pms=xml.getElementsByTagName('Placemark');
var mapTowers=[];
for(var i=0;i<pms.length;i++){
 var nm=pms[i].getElementsByTagName('name')[0];
 var cd=pms[i].getElementsByTagName('coordinates')[0];
 if(!nm||!cd)continue;
 var first=cd.textContent.trim().split(/\s+/)[0].split(',');
 var lon=parseFloat(first[0]),lat=parseFloat(first[1]);
 if(isFinite(lat)&&isFinite(lon))mapTowers.push({id:nm.textContent.trim(),p:[lat,lon]});
}
if(!mapTowers.length)throw new Error('Nenhuma torre encontrada no KML.');

/* torres inoperantes (planilha) */
var lines=tor.split(/\r?\n/).filter(function(l){return l.trim();});
var sep=lines[0].indexOf('\t')>=0?'\t':';';
var head=lines[0].split(sep).map(function(h){return h.trim().toLowerCase();});
var iId=head.findIndex(function(h){return /torre|site|id|nome|cod/.test(h);});
if(iId<0)throw new Error('Não achei a coluna de identificação da torre na planilha.');
var inop={};
lines.slice(1).forEach(function(l){
 var c=l.split(sep);
 var k=(c[iId]||'').trim().toLowerCase();
 if(k)inop[k]=c.map(function(x){return x.trim();}).join(' | ');
});

/* ponto do cliente */
var p;
var m2=endTxt.match(/(-?\d{1,2}[.,]\d+)\s*[,;]\s*(-?\d{1,3}[.,]\d+)/);
if(m2){p=[num(m2[1]),num(m2[2])];}
else{
 out.textContent='Buscando coordenadas do endereço...';
 var r=await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q='+encodeURIComponent(endTxt));
 var j=await r.json();
 if(!j.length)throw new Error('Endereço não localizado. Informe as coordenadas (lat, lon).');
 p=[parseFloat(j[0].lat),parseFloat(j[0].lon)];
}

/* cálculo */
var list=mapTowers.map(function(t){t.km=dist(p,t.p);t.inop=inop[t.id.toLowerCase()]||null;return t;}).sort(function(a,b){return a.km-b.km;});
var near=list[0];
var nearTxt='Torre mais próxima: '+near.id+' ('+near.km.toFixed(2)+' km) - '+(near.inop?'INOPERANTE na planilha':'não consta como inoperante');
var inRange=list.filter(function(t){return t.inop&&t.km<=raio;});
var resp=inRange.length
 ? 'SIM - cliente dentro de '+raio+' km de torre inoperante: '+inRange.map(function(t){return t.id+' ('+t.km.toFixed(2)+' km)';}).join(', ')+'.'
 : 'NÃO - nenhuma torre inoperante em '+raio+' km do cliente.';
out.textContent=resp+'\n'+nearTxt+'\nCoordenadas do cliente: '+p[0].toFixed(5)+', '+p[1].toFixed(5);
var b=document.createElement('button');
b.textContent='Copiar resposta';
b.onclick=function(){navigator.clipboard.writeText(resp);b.textContent='Copiado!';};
out.appendChild(document.createElement('br'));
out.appendChild(b);
}catch(e){out.textContent='Erro: '+e.message;}
};
})();
