/* site.js — core site behavior (deferred) */
(function(){
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));

  /* ---------- Dark mode toggle & persistence ---------- */
  (function initDark(){
    const btn = $('#darkToggle');
    if(!btn) return;
    function setMode(isDark){
      document.documentElement.classList.toggle('dark', !!isDark);
      try{ localStorage.setItem('mf-dark', !!isDark); }catch(e){}
      btn.textContent = isDark ? '☀️' : '🌙';
      btn.setAttribute('aria-pressed', !!isDark);
    }
    btn.addEventListener('click', ()=> setMode(!document.documentElement.classList.contains('dark')));
    const saved = localStorage.getItem('mf-dark');
    if(saved !== null) setMode(saved === 'true');
    else setMode(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  })();

  /* ---------- Mobile menu ---------- */
  (function mobileMenu(){
    const toggle = document.getElementById('navToggle');
    const menu = document.getElementById('mobileMenu');
    if(!toggle || !menu) return;
    function openMenu(){ menu.style.display = 'block'; toggle.classList.add('open'); }
    function closeMenu(){ menu.style.display = 'none'; toggle.classList.remove('open'); }
    toggle.addEventListener('click', ()=> toggle.classList.contains('open') ? closeMenu() : openMenu());
    menu.addEventListener('click', (e)=> { if(e.target.tagName.toLowerCase() === 'a') closeMenu(); });
    document.addEventListener('keydown', (e)=> { if(e.key === 'Escape') closeMenu(); });
  })();

  /* ---------- Reveal animations using IntersectionObserver ---------- */
  (function reveal(){
    const els = $$('.reveal');
    if(!els.length) return;
    if(!('IntersectionObserver' in window)){ els.forEach(el=>el.classList.add('visible')); return; }
    const io = new IntersectionObserver((entries, obs)=>{
      entries.forEach(entry=>{
        if(entry.isIntersecting){ entry.target.classList.add('visible'); obs.unobserve(entry.target); }
      });
    }, {threshold: 0.06});
    els.forEach(el=> io.observe(el));
  })();

  /* ---------- Lazy-load images (data-src) ---------- */
  function initLazyLoad(){
    const imgs = Array.from(document.querySelectorAll('img[data-src]'));
    if(!imgs.length) return;
    imgs.forEach(i => { if(!i.hasAttribute('loading')) i.setAttribute('loading','lazy'); });
    if('IntersectionObserver' in window){
      const io = new IntersectionObserver((entries, obs)=>{
        entries.forEach(e=>{
          if(e.isIntersecting){
            const el = e.target;
            if(el.dataset.src){ el.src = el.dataset.src; el.removeAttribute('data-src'); }
            obs.unobserve(el);
          }
        });
      }, {rootMargin:'200px'});
      imgs.forEach(i=>io.observe(i));
    }
  }
  document.addEventListener('DOMContentLoaded', initLazyLoad);

  /* ---------- Portfolio renderer + filter + modal ---------- */
  (function portfolio(){
    const CASES_JSON = 'assets/cases.json';
    const grid = document.getElementById('portfolioGrid');
    const tagContainer = document.getElementById('portfolioTags');
    const searchInput = document.getElementById('portfolioSearch');
    const clearBtn = document.getElementById('clearFilters');

    // Modal refs
    const caseModal = document.getElementById('caseModal');
    const modalInner = caseModal && caseModal.querySelector('.modal-inner');
    const modalClose = document.getElementById('modalClose');
    const modalTitle = document.getElementById('modalTitle');
    const modalSubtitle = document.getElementById('modalSubtitle');
    const modalTags = document.getElementById('modalTags');
    const modalMetrics = document.getElementById('modalMetrics');
    const modalProblem = document.getElementById('modalProblem');
    const modalApproach = document.getElementById('modalApproach');
    const modalDeliverables = document.getElementById('modalDeliverables');
    const modalResults = document.getElementById('modalResults');
    const modalGallery = document.getElementById('modalGallery');
    const modalFileList = document.getElementById('modalFileList');
    const modalDownload = document.getElementById('modalDownload');

    if(!grid) return;
    let cases = [], cards = [], activeTags = new Set();

    // lightweight inline fallback (keeps site working when cases.json is missing or fetch blocked)
    const fallback = [
      {
        id: "hex1",
        title: "Shell & Tube Heat Exchanger — 3D Model & Drawings",
        subtitle: "Production-ready CAD assembly, BOM & fabrication drawings",
        tags: ["CAD","Fabrication","Heat Exchanger","SolidWorks"],
        description: "Full assembly 3D model, interference checks and vendor-ready manufacturing drawings (PDF + native CAD).",
        problem: "Client had hand sketches and overall dimensions but required accurate nozzle placement, tube bundle layout and fabrication-ready drawings.",
        approach: "Used SolidWorks to create a parametric assembly, interference checks, weld gaps and detailed drawings.",
        deliverables: ["Native CAD","STEP","PDF drawings","BOM"],
        results: "Workshop reported a ~20% reduction in assembly time and eliminated multiple RFIs.",
        images: ["assets/hex_render_1.jpg","assets/hex_exploded.jpg"],
        files: [{name:"Fabrication Drawings (PDF)", href:"assets/hex_drawings_sample.pdf"}],
        year: 2025,
        client: "Client A"
      }
    ];

    async function loadCases(){
      try{
        const res = await fetch(CASES_JSON, {cache:'no-store'});
        if(!res.ok) throw new Error('no cases.json');
        const data = await res.json();
        if(Array.isArray(data) && data.length) cases = data;
        else cases = fallback;
      } catch(err){
        cases = fallback;
      }
      renderCards();
      buildTagButtons();
      attachHandlers();
    }

    function renderCards(){
      grid.innerHTML = ''; cards = [];
      cases.forEach(p=>{
        const art = document.createElement('article');
        art.className = 'proj-card reveal';
        art.dataset.id = p.id;
        art.dataset.tags = (p.tags || []).join(',');
        art.innerHTML = `
          <div style="border-radius:12px; overflow:hidden; background:linear-gradient(180deg, rgba(111,0,255,0.02), rgba(111,0,255,0.01)); min-height:140px; display:flex; align-items:center; justify-content:center;">
            <img data-src="${(p.images && p.images[0]) || p.thumb || 'assets/placeholder.jpg'}" src="${(p.images && p.images[0]) || p.thumb || 'assets/placeholder.jpg'}" alt="${p.title || ''}" style="width:100%; height:140px; object-fit:cover; display:block;">
          </div>
          <div style="padding:14px;">
            <h3 style="margin:0 0 8px; font-size:16px; color:var(--text)">${p.title || ''}</h3>
            <p style="margin:0 0 12px; color:var(--muted); font-size:14px;">${p.description || ''}</p>
            <div class="chips" style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
              ${(p.tags || []).map(t=>`<span class="chip">${t}</span>`).join('')}
            </div>
            <div style="display:flex; gap:10px; align-items:center;">
              <a href="#" class="btn-outline view-case" data-open="${p.id}" style="padding:8px 12px; border-radius:10px; border:1px solid rgba(47,58,68,0.08); background:transparent; text-decoration:none; color:var(--text); font-weight:700;">View case study</a>
              <a href="#contact" class="cta" style="margin-left:auto; padding:8px 12px; font-size:13px;">Request similar</a>
            </div>
          </div>
        `;
        grid.appendChild(art);
        cards.push(art);
      });
      // init lazy load on new images
      initLazyLoad();
      // re-run reveal observer on new elements
      $$('.reveal').forEach(el => el.classList.remove('visible'));
      setTimeout(()=> { $$('.reveal').forEach(el => el.classList.add('visible')); }, 120);
    }

    function buildTagButtons(){
      const allTags = [...new Set(cards.flatMap(c => (c.dataset.tags||'').split(',').map(t=>t.trim()).filter(Boolean)))].sort();
      tagContainer.innerHTML = '';
      allTags.forEach(tag=>{
        const b = document.createElement('button');
        b.type='button'; b.className='chip'; b.dataset.tag = tag; b.textContent = tag;
        b.style.padding = '6px 10px'; b.style.borderRadius='999px'; b.style.border='none'; b.style.cursor='pointer';
        b.addEventListener('click', ()=> toggleTag(tag));
        tagContainer.appendChild(b);
      });
    }

    function toggleTag(tag){
      if(activeTags.has(tag)) activeTags.delete(tag); else activeTags.add(tag);
      updateTagUI(); renderFilter();
    }

    function updateTagUI(){
      tagContainer.querySelectorAll('button').forEach(btn=>{
        const t = btn.dataset.tag;
        if(activeTags.has(t)){
          btn.style.boxShadow = '0 10px 30px rgba(111,0,255,0.12)';
          btn.style.background = 'rgba(111,0,255,0.06)';
          btn.style.color = 'var(--primary)';
        } else {
          btn.style.boxShadow = '';
          btn.style.background = 'transparent';
          btn.style.color = 'var(--text)';
        }
      });
    }

    function renderFilter(){
      const q = (searchInput.value || '').trim().toLowerCase();
      cards.forEach(card=>{
        const text = (card.innerText || '').toLowerCase();
        const tags = (card.dataset.tags || '').toLowerCase();
        const matchesText = !q || text.indexOf(q) !== -1;
        const matchesTags = activeTags.size === 0 || [...activeTags].every(t => tags.indexOf(t.toLowerCase()) !== -1);
        card.style.display = (matchesText && matchesTags) ? '' : 'none';
      });
    }

    function attachHandlers(){
      grid.addEventListener('click', (e)=>{
        const a = e.target.closest('.view-case');
        if(!a) return;
        e.preventDefault();
        const id = a.dataset.open;
        const p = cases.find(x => x.id === id);
        if(p) openModalWithData(p);
      });
      searchInput.addEventListener('input', renderFilter);
      clearBtn.addEventListener('click', ()=>{ activeTags = new Set(); searchInput.value=''; updateTagUI(); renderFilter(); });

      modalClose.addEventListener('click', closeModal);
      caseModal.addEventListener('click', (ev)=> { if(ev.target === caseModal) closeModal(); });
      document.addEventListener('keydown', (e)=> { if(e.key === 'Escape') closeModal(); });
    }

    function openModalWithData(p){
      modalTitle.textContent = p.title || '';
      modalSubtitle.textContent = p.subtitle || '';
      modalTags.innerHTML = (p.tags || []).map(t => `<span class="chip" style="background:rgba(111,0,255,0.04); color:var(--primary); padding:6px 10px; border-radius:999px; font-size:13px;">${t}</span>`).join('');
      modalMetrics.innerHTML = (p.year ? `<div><strong>${p.year}</strong></div>` : '') + (p.client ? `<div style="margin-top:6px;">${p.client}</div>` : '');
      modalProblem.textContent = p.problem || '';
      modalApproach.textContent = p.approach || '';
      modalResults.textContent = p.results || 'N/A';
      modalDeliverables.innerHTML = (p.deliverables || []).map(d => `<li>${d}</li>`).join('');
      modalFileList.innerHTML = '';
      if(p.files && p.files.length){
        modalFileList.innerHTML = p.files.map(f=>`<a href="${f.href}" target="_blank" style="color:var(--primary); text-decoration:underline;">${f.name}</a>`).join(' • ');
        modalDownload.href = p.files[0].href; modalDownload.style.display = 'inline-block';
      } else { modalFileList.textContent = 'None'; modalDownload.style.display = 'none'; }
      modalGallery.innerHTML = '';
      (p.images || []).forEach(src=>{
        const img = document.createElement('img'); img.src = src; img.alt = p.title || ''; img.style.width='100%'; img.style.borderRadius='8px'; img.style.display='block';
        modalGallery.appendChild(img);
      });

      caseModal.style.display = 'block';
      if(modalInner && window.innerWidth <= 880){
        modalInner.style.maxWidth = 'calc(100% - 24px)'; modalInner.style.width = 'calc(100% - 24px)'; modalInner.style.margin = '12px auto';
        modalInner.style.maxHeight = (window.innerHeight - 40) + 'px'; modalInner.style.overflowY = 'auto';
      } else {
        modalInner.style.maxWidth = ''; modalInner.style.maxHeight = ''; modalInner.style.overflowY = '';
      }
      modalClose.focus();
    }

    function closeModal(){ caseModal.style.display = 'none'; if(modalInner) modalInner.style.maxHeight = ''; }

    loadCases();
  })();

  /* ---------- Contact form behavior ---------- */
  (function contactForm(){
    const form = document.getElementById('contactForm');
    if(!form) return;
    const endpointInput = document.getElementById('formspreeEndpoint');
    const FORMSPREE_ENDPOINT = endpointInput ? endpointInput.value : '';
    const formStatus = document.getElementById('formStatus');
    const clearBtn = document.getElementById('clearBtn');

    function showStatus(msg, isError){
      if(formStatus){ formStatus.textContent = msg; formStatus.style.color = isError ? '#c0392b' : 'var(--muted)'; setTimeout(()=>formStatus.textContent = '', 8000); }
    }
    function validEmail(e){ return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }

    form.addEventListener('submit', async function(e){
      e.preventDefault();
      const name = document.getElementById('name').value.trim();
      const email = document.getElementById('email').value.trim();
      const company = document.getElementById('company').value.trim();
      const project_type = document.getElementById('project_type').value;
      const budget = document.getElementById('budget').value.trim();
      const timeline = document.getElementById('timeline').value.trim();
      const message = document.getElementById('message').value.trim();
      const attachment = document.getElementById('attachment').files[0];

      if(!name){ showStatus('Please enter your name.', true); document.getElementById('name').focus(); return; }
      if(!email || !validEmail(email)){ showStatus('Please enter a valid email.', true); document.getElementById('email').focus(); return; }

      const formData = new FormData();
      formData.append('name', name); formData.append('email', email); formData.append('company', company);
      formData.append('project_type', project_type); formData.append('budget', budget); formData.append('timeline', timeline); formData.append('message', message);
      if(attachment){ if(attachment.size > 10 * 1024 * 1024){ showStatus('Attachment exceeds 10MB.', true); return; } formData.append('attachment', attachment, attachment.name); }

      if(!FORMSPREE_ENDPOINT){
        const subject = encodeURIComponent('MechFolk enquiry: ' + (project_type || 'Project'));
        let body = `Name: ${name}\nEmail: ${email}\nCompany: ${company}\nProject type: ${project_type}\nBudget: ${budget}\nTimeline: ${timeline}\n\nMessage:\n${message}\n\nNOTE: attachment not included.`;
        window.location.href = 'mailto:mechfolk@gmail.com?subject='+subject+'&body='+encodeURIComponent(body);
        return;
      }
      try{
        showStatus('Sending...');
        const resp = await fetch(FORMSPREE_ENDPOINT, { method:'POST', body: formData });
        if(resp.ok){ form.reset(); showStatus('Thanks — request sent. We will respond within 48–72 hours.'); }
        else{ let txt = 'Submission failed.'; try{ const j = await resp.json(); if(j && j.error) txt = j.error; }catch(e){} showStatus(txt, true); }
      } catch(err){ console.error(err); showStatus('Network error — email mechfolk@gmail.com', true); }
    });

    clearBtn && clearBtn.addEventListener('click', ()=> form.reset());
  })();

  /* ---------- Utilities ---------- */
  (function init(){
    // set copyright year
    const y = document.getElementById('currentYear'); if(y) y.textContent = new Date().getFullYear();
    // small resize safety for modal already handled by portfolio logic and resize listener
    window.addEventListener('resize', ()=> {});
  })();

})();
