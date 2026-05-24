// side consult banner (injected on all pages)
(function(){
  if(document.querySelector('.side-consult')) return;
  const wrap = document.createElement('div');
  wrap.className = 'side-consult';
  wrap.innerHTML = `
    <div class="head">在线<br>咨询</div>
    <div class="items">
      <a href="tel:13067298689"><span>电话回呼</span><span class="tip">招生热线：13067298689</span></a>
      <a class="wx" href="javascript:;"><span>微信顾问</span><span class="qr"><img src="images/dining/wx.png" alt="微信二维码"><p>扫码加微信咨询</p></span></a>
      <a href="contact.html#consult"><span>学校地址</span><span class="tip" data-bind="address_line1">福建省福州市闽侯县新保路 99 号华瑞大厦</span></a>
    </div>
    <div class="top-btn" title="返回顶部"></div>
  `;
  document.body.appendChild(wrap);
  wrap.querySelector('.top-btn').addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));
})();

// image lightbox (env-grid + score-grid)
(function(){
  const sels = '.env-grid a, .score-grid .s, .al-card';
  let items = Array.from(document.querySelectorAll(sels)).filter(el=>el.querySelector('img'));
  // dedupe alumni clones by src so lightbox doesn't show duplicates
  const seen = new Set();
  items = items.filter(el=>{
    if(!el.classList.contains('al-card')) return true;
    const s = el.querySelector('img').getAttribute('src');
    if(seen.has(s)) return false; seen.add(s); return true;
  });
  if(!items.length) return;
  // build lightbox
  const lb = document.createElement('div');
  lb.className = 'lightbox';
  lb.innerHTML = `
    <button class="lb-close" aria-label="关闭">×</button>
    <button class="lb-prev" aria-label="上一张">‹</button>
    <button class="lb-next" aria-label="下一张">›</button>
    <div class="lb-stage"><img alt=""></div>
    <div class="lb-cap"></div>
    <div class="lb-counter"></div>
  `;
  document.body.appendChild(lb);
  const lbImg = lb.querySelector('img');
  const lbCap = lb.querySelector('.lb-cap');
  const lbCount = lb.querySelector('.lb-counter');
  let cur = 0;
  function show(i){
    cur = (i + items.length) % items.length;
    const el = items[cur];
    const img = el.querySelector('img');
    const cap = el.querySelector('span, .al-cap');
    lbImg.src = img.src;
    lbImg.alt = img.alt || '';
    lbCap.textContent = cap ? cap.textContent : (img.alt || '');
    lbCount.textContent = (cur + 1) + ' / ' + items.length;
  }
  function open(i){ show(i); lb.classList.add('open'); document.body.style.overflow='hidden'; }
  function close(){ lb.classList.remove('open'); document.body.style.overflow=''; }
  items.forEach((el,i)=>{
    el.style.cursor = 'zoom-in';
    el.addEventListener('click', e=>{ e.preventDefault(); open(i); });
  });
  // attach click on cloned alumni cards too, route by image src
  const srcIndex = new Map();
  items.forEach((el,i)=>{ srcIndex.set(el.querySelector('img').getAttribute('src'), i); });
  document.querySelectorAll('.al-card').forEach(el=>{
    if(items.includes(el)) return;
    el.style.cursor = 'zoom-in';
    el.addEventListener('click', e=>{
      e.preventDefault();
      const idx = srcIndex.get(el.querySelector('img').getAttribute('src'));
      if(idx != null) open(idx);
    });
  });
  lb.querySelector('.lb-close').addEventListener('click', close);
  lb.querySelector('.lb-prev').addEventListener('click', e=>{ e.stopPropagation(); show(cur-1); });
  lb.querySelector('.lb-next').addEventListener('click', e=>{ e.stopPropagation(); show(cur+1); });
  lb.addEventListener('click', e=>{ if(e.target === lb) close(); });
  document.addEventListener('keydown', e=>{
    if(!lb.classList.contains('open')) return;
    if(e.key === 'Escape') close();
    else if(e.key === 'ArrowLeft') show(cur-1);
    else if(e.key === 'ArrowRight') show(cur+1);
  });
})();

// score "more" toggle
(function(){
  const btn = document.getElementById('scoreMoreBtn');
  const grid = document.getElementById('scoreMore');
  if(!btn || !grid) return;
  btn.addEventListener('click', ()=>{
    const open = grid.classList.toggle('open');
    btn.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open);
  });
})();

// scroll-driven cinematic zoom
(function(){
  const stage = document.querySelector('.zoom-stage');
  if(!stage) return;
  const frame = stage.querySelector('.zoom-frame');
  const hint  = stage.querySelector('.zoom-hint');
  let ticking = false;
  function update(){
    const r = stage.getBoundingClientRect();
    const total = r.height - window.innerHeight;
    const traveled = Math.min(Math.max(-r.top, 0), total);
    let p = total > 0 ? traveled / total : 0;
    // ease-out cubic for a more cinematic feel
    p = 1 - Math.pow(1 - p, 3);
    frame.style.setProperty('--p', p.toFixed(4));
    if(hint) hint.style.opacity = (1 - Math.min(p * 1.6, 1)).toFixed(3);
    ticking = false;
  }
  window.addEventListener('scroll', ()=>{
    if(!ticking){ requestAnimationFrame(update); ticking = true; }
  }, {passive:true});
  window.addEventListener('resize', update);
  update();
})();

// hero slider
(function(){
  const slides = document.querySelectorAll('.hero .slide');
  const dots = document.querySelectorAll('.hero .dots span');
  if(!slides.length) return;
  let i = 0;
  function go(n){
    slides.forEach(s=>s.classList.remove('active'));
    dots.forEach(d=>d.classList.remove('active'));
    slides[n].classList.add('active');
    if(dots[n]) dots[n].classList.add('active');
    i = n;
  }
  dots.forEach((d,idx)=>d.addEventListener('click',()=>go(idx)));
  setInterval(()=>go((i+1)%slides.length),5500);
})();

// reveal on scroll
(function(){
  const els = document.querySelectorAll('[data-reveal]');
  if(!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries)=>{
    entries.forEach(e=>{
      if(e.isIntersecting){
        e.target.style.opacity = 1;
        e.target.style.transform = 'translateY(0)';
        io.unobserve(e.target);
      }
    });
  },{threshold:.15});
  els.forEach(el=>{
    el.style.opacity = 0;
    el.style.transform = 'translateY(30px)';
    el.style.transition = 'opacity .9s ease, transform .9s ease';
    io.observe(el);
  });
})();
