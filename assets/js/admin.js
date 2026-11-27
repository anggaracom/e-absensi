// Membungkus <main id="page"> dengan sidebar + topbar. Halaman cukup memakai <body class="adm" data-active="..." data-title="...">.
(function(){
  const M=[['dashboard','Dashboard','bi-speedometer2'],['data-guru','Data Guru','bi-people'],['jadwal','Jadwal','bi-calendar-week'],['rekap','Rekap','bi-bar-chart-line'],['rekap-bulanan','Absensi Bulanan','bi-table'],['pengaturan','Pengaturan','bi-gear']];
  const b=document.body,act=b.dataset.active,ttl=b.dataset.title||'Admin',pg=document.getElementById('page');
  const nama=(sessionStorage.nama||'Admin'),ini=nama.trim().slice(0,1).toUpperCase()||'A';
  const w=document.createElement('div');
  w.innerHTML=`<aside class="sb" id="sb" aria-label="Menu utama"><div class="sb-brand"><i class="bi bi-layers-fill"></i>Absensi</div>
  <div class="sb-user"><div class="sb-ava">${ini}</div><div><b>${nama.replace(/[<>&]/g,'')}</b><small>Administrator</small></div></div>
  <ul class="sb-nav">${M.map(m=>`<li><a href="${m[0]}.html" class="${m[0]===act?'on':''}"${m[0]===act?' aria-current="page"':''}><span>${m[1]}</span><i class="bi ${m[2]}"></i></a></li>`).join('')}</ul>
  <div class="sb-foot"><button type="button" onclick="logout()"><i class="bi bi-box-arrow-right"></i>Keluar</button></div></aside><div class="sb-ov" id="ov"></div>
  <div class="mn"><header class="tp"><button class="tp-burger" id="bg" aria-label="Buka menu"><i class="bi bi-list"></i></button><h6 class="tp-title">${ttl}</h6><span class="tp-sp"></span>
  <div class="tp-who"><div class="sb-ava">${ini}</div><span>${nama.replace(/[<>&]/g,'')}</span></div><button class="tp-out" onclick="logout()" aria-label="Keluar"><i class="bi bi-power"></i></button></header><div class="pg" id="pgw"></div></div>`;
  const nodes=[...w.childNodes];nodes.reverse().forEach(n=>b.insertBefore(n,b.firstChild));
  document.getElementById('pgw').appendChild(pg);
  const sb=document.getElementById('sb'),t=v=>sb.classList.toggle('open',v);
  document.getElementById('bg').onclick=()=>t(!sb.classList.contains('open'));
  document.getElementById('ov').onclick=()=>t(false);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')t(false)});
})();
