/* CampusConnect — script.js
   - simple routing helpers
   - mock authentication
   - like toggle logic
   - event filtering and RSVP toggles
*/

// Lightweight router helper for anchor-like usage
function goTo(path){
  window.location.href = path;
}

document.addEventListener('DOMContentLoaded', async ()=>{
  // AUTH PAGE: toggle login/register
  const toggleBtns = document.querySelectorAll('.toggle-btn');
  const authForm = document.getElementById('authForm');
  const submitAuth = document.getElementById('submitAuth');

  if(toggleBtns.length){
    toggleBtns.forEach(btn=>{
      btn.onclick = ()=>{
        toggleBtns.forEach(b=>b.classList.remove('active'));
        btn.classList.add('active');
        const target = btn.dataset.target || 'login';
        // show/hide subtle fields
        const extraRow = document.querySelector('.extra-row');
        if(target === 'login'){
          submitAuth.textContent = 'Login';
          if(extraRow) extraRow.classList.add('login-only');
        } else {
          submitAuth.textContent = 'Register';
          if(extraRow) extraRow.classList.remove('login-only');
        }
      }
    })
  }

  // AUTH: prefer Firebase auth if available, otherwise fallback to mock login
  if(submitAuth){
    authForm.addEventListener('submit', async (e)=>{
      e.preventDefault();
      submitAuth.disabled = true;
      submitAuth.textContent = 'Connecting...';

      // determine whether user pressed Login or Register by checking active toggle
      const activeToggle = document.querySelector('.toggle-btn.active')?.dataset.target || 'login';
      const email = authForm.querySelector('[name="email"]').value.trim();
      const password = authForm.querySelector('[name="password"]').value.trim();

      // If Firebase is configured, use it for real auth flows
      if(window.firebaseAvailable && window.__FIREBASE && window.__FIREBASE.auth){
        const { auth, authMod } = window.__FIREBASE;
        try{
          if(activeToggle === 'login'){
            await authMod.signInWithEmailAndPassword(auth, email, password);
          } else {
            await authMod.createUserWithEmailAndPassword(auth, email, password);
          }
          // the fb-auth-change handler in firebase-init will set currentUser; redirect to feed
          window.location.href = 'index.html';
          return;
        }catch(err){
          console.error('Firebase auth error', err);
          alert(err.message || 'Authentication failed');
          submitAuth.disabled = false;
          submitAuth.textContent = activeToggle === 'login' ? 'Login' : 'Register';
          return;
        }
      }

      // Otherwise fallback to the previous mock behaviour
      setTimeout(()=>{
        localStorage.setItem('campus_user','guest');
        window.location.href = 'index.html';
      }, 900);
    })
  }

  // HELPER: add post behaviors (likes, comments) to a post element
  function addPostListeners(postEl){
    if(!postEl) return;
    const likeBtn = postEl.querySelector('.like-btn');
    const commentBtn = postEl.querySelector('.comment-btn');

    // like behaviour
    if(likeBtn){
      likeBtn.addEventListener('click', async ()=>{
        const btn = likeBtn;
        const countSpan = btn.querySelector('.count');
        let count = parseInt(countSpan?.textContent || '0', 10);
        const postElLocal = btn.closest('.post');
        const postId = postElLocal?.dataset.id || postElLocal?.dataset.postId || `post-${Math.random().toString(36).slice(2,8)}`;

        if(window.firebaseAvailable && window.__FIREBASE && window.__FIREBASE.db && window.__FIREBASE.currentUser){
          try{
            const { db, firestoreMod } = window.__FIREBASE;
            const uid = window.__FIREBASE.currentUser.uid;
            const docRef = firestoreMod.doc(db, 'posts', postId);
            const docSnap = await firestoreMod.getDoc(docRef);

            if(btn.classList.contains('liked')){
              btn.classList.remove('liked');
              btn.setAttribute('aria-pressed','false');
              await firestoreMod.updateDoc(docRef, { likes: firestoreMod.increment(-1), likedBy: firestoreMod.arrayRemove(uid) }).catch(()=>{});
            } else {
              btn.classList.add('liked');
              btn.setAttribute('aria-pressed','true');
              if(!docSnap.exists()) await firestoreMod.setDoc(docRef, { likes: 1, likedBy: [uid] });
              else await firestoreMod.updateDoc(docRef, { likes: firestoreMod.increment(1), likedBy: firestoreMod.arrayUnion(uid) });
            }

            const after = await firestoreMod.getDoc(docRef);
            const serverCount = after.exists() ? (after.data().likes || 0) : count;
            if(countSpan) countSpan.textContent = serverCount;
            return;
          }catch(err){ console.error('Error syncing like to Firestore', err); }
        }

        // fallback local behaviour
        if(btn.classList.contains('liked')){
          btn.classList.remove('liked');
          btn.setAttribute('aria-pressed','false');
          count = Math.max(0,count-1);
        } else {
          btn.classList.add('liked');
          btn.setAttribute('aria-pressed','true');
          count++;
        }
        if(countSpan) countSpan.textContent = count;
      });
    }

    // comment behavior
    if(commentBtn){
      commentBtn.addEventListener('click', ()=>{
        const comments = postEl.querySelector('.comments');
        if(!comments) return;
        if(comments.style.display === 'none' || !comments.style.display) comments.style.display = '';
        // if there is not comment input, create one
        let inputRow = comments.querySelector('.comment-input-row');
        if(!inputRow){
          inputRow = document.createElement('div');
          inputRow.className = 'comment-input-row';
          inputRow.style.display = 'flex';
          inputRow.style.gap = '8px';
          inputRow.style.marginTop = '8px';
          inputRow.innerHTML = `
            <input class='input' placeholder='Write a comment...' style='flex:1;padding:8px;border-radius:8px;border:1px solid rgba(255,255,255,0.04)' />
            <button class='neon-btn small comment-submit'>Send</button>`;
          comments.appendChild(inputRow);

          const submit = inputRow.querySelector('.comment-submit');
          const textInput = inputRow.querySelector('input');
          submit.addEventListener('click', ()=>{
            const text = textInput.value.trim();
            if(!text) return;
            const commentEl = document.createElement('div');
            commentEl.style.marginTop = '8px';
            commentEl.innerHTML = `<div style='display:flex;gap:8px;align-items:center'><div style='width:34px;height:34px;border-radius:8px;background:linear-gradient(90deg,var(--neon-purple),var(--neon-cyan))'></div><div><div style='font-weight:600'>You</div><div class='small muted'>just now</div></div></div><div style='margin-left:42px;margin-top:6px'>${escapeHtml(text)}</div>`;
            comments.insertBefore(commentEl, inputRow);
            // update visible comment count on button
            const cbCount = postEl.querySelector('.comment-btn .count');
            if(cbCount){
              let n = parseInt(cbCount.textContent || '0',10) || 0; n++; cbCount.textContent = n;
            }
            textInput.value = '';
          });
        } else {
          const inputField = inputRow.querySelector('input');
          if(inputField) inputField.focus();
        }
      });
    }
  }

  // helper: escape user text to avoid HTML injection
  function escapeHtml(str){
    return String(str).replace(/[&<>"']/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"})[s]);
  }

  // Initialize listeners for any existing posts
  document.querySelectorAll('.post').forEach(addPostListeners);

  // LIKE functionality is now attached per-post by addPostListeners

  // RSVP click handlers
  const rsvpBtns = document.querySelectorAll('.rsvp');
  rsvpBtns.forEach((b, idx)=>{
    // ensure every card has an event id so Firestore can store it reliably
    const card = b.closest('.event-card');
    if(card && !card.dataset.eventId) card.dataset.eventId = card.dataset.eventId || `event-${idx}`;

    b.addEventListener('click', async ()=>{
      b.classList.toggle('active');
      const going = b.classList.contains('active');
      b.textContent = going ? 'Going ✓' : 'RSVP';

      // persist to Firestore if possible
      if(window.firebaseAvailable && window.__FIREBASE && window.__FIREBASE.db && window.__FIREBASE.currentUser){
        try{
          const { db, firestoreMod } = window.__FIREBASE;
          const eventId = card.dataset.eventId;
          const uid = window.__FIREBASE.currentUser.uid;
          const docRef = firestoreMod.doc(db, 'events', eventId);
          const docSnap = await firestoreMod.getDoc(docRef);
          if(going){
            if(!docSnap.exists()){
              await firestoreMod.setDoc(docRef, { rsvpCount: 1, rsvpedBy: [uid] });
            } else {
              await firestoreMod.updateDoc(docRef, { rsvpCount: firestoreMod.increment(1), rsvpedBy: firestoreMod.arrayUnion(uid) });
            }
          } else {
            await firestoreMod.updateDoc(docRef, { rsvpCount: firestoreMod.increment(-1), rsvpedBy: firestoreMod.arrayRemove(uid) });
          }
        }catch(err){ console.error('FireStore RSVP update error', err); }
      }
    })
  })

  // Details toggle handlers for event cards
  const detailButtons = document.querySelectorAll('.details-btn');
  detailButtons.forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const card = btn.closest('.event-card');
      if(!card) return;
      let panel = card.querySelector('.details-panel');
      if(!panel){
        panel = document.createElement('div');
        panel.className = 'details-panel';
        panel.innerHTML = `<strong>Details</strong><div style='margin-top:8px' class='muted'>Detailed schedule, speakers, and venue map will be published soon. Check back or contact the organizer for more info.</div>`;
        card.appendChild(panel);
        btn.textContent = 'Close';
      } else {
        panel.remove();
        btn.textContent = 'Details';
      }
    })
  })

  /* COMPOSER: photo upload, preview and post creation */
  const composerPhotoBtn = document.getElementById('composerPhotoBtn');
  const composerImageInput = document.getElementById('composerImageInput');
  const composerPreview = document.getElementById('composerPreview');
  const composerPostBtn = document.getElementById('composerPostBtn');
  const composerText = document.getElementById('composerText');
  let composerImageData = null;

  if(composerPhotoBtn && composerImageInput){
    composerPhotoBtn.addEventListener('click', ()=>composerImageInput.click());
    composerImageInput.addEventListener('change', async (e)=>{
      const file = e.target.files && e.target.files[0];
      if(!file) return;
      const reader = new FileReader();
      reader.onload = ()=>{
        composerImageData = reader.result;
        composerPreview.src = composerImageData;
        document.querySelector('.preview-row').style.display = '';
      };
      reader.readAsDataURL(file);
    });
  }

  function createPostElement({id, authorName, authorAvatar, text, imageSrc}){
    const el = document.createElement('article');
    el.className = 'glass-card post tile-3d';
    el.dataset.id = id;
    el.innerHTML = `
      <div class='post-head'>
        <div class='avatar' style='width:46px;height:46px;border-radius:10px;overflow:hidden'><img src='${authorAvatar}' alt='avatar' style='width:100%;height:100%;object-fit:cover' /></div>
        <div class='meta'><div class='name'>${escapeHtml(authorName)}</div><div class='small muted'>just now</div></div>
      </div>
      <div class='post-body'>
        <p>${escapeHtml(text)}</p>
        <img class='post-media' src='${imageSrc || ''}' alt='post image' style='${imageSrc ? "display:block;width:100%;border-radius:10px;margin-top:12px;" : "display:none;"}' />
        <div class='comments' style='margin-top:10px;display:none'></div>
      </div>
      <div class='post-actions'>
        <button class='icon-btn like-btn' aria-pressed='false'>♡ <span class='count'>0</span></button>
        <button class='icon-btn comment-btn'>💬 <span class='count'>0</span></button>
      </div>
    `;
    return el;
  }

  if(composerPostBtn){
    composerPostBtn.addEventListener('click', async ()=>{
      const text = composerText.value.trim();
      const image = composerImageData;
      if(!text && !image) return; // nothing to post

      // generate id
      const id = `post-${Date.now().toString(36)}`;

      // use stored profile pic or placeholder
      const authorAvatar = localStorage.getItem('profilePic') || document.getElementById('topProfilePic')?.src || '';
      const authorName = (window.__FIREBASE && window.__FIREBASE.currentUser && window.__FIREBASE.currentUser.email) ? window.__FIREBASE.currentUser.email.split('@')[0] : 'You';

      const postEl = createPostElement({id, authorName, authorAvatar, text, imageSrc: image});

      // If Firebase available, try writing a document
      if(window.firebaseAvailable && window.__FIREBASE && window.__FIREBASE.db){
        try{
          const { db, firestoreMod } = window.__FIREBASE;
          const docRef = firestoreMod.doc(db, 'posts', id);
          await firestoreMod.setDoc(docRef, { author: authorName, authorAvatar, text, image: image ? true : false, likes: 0, createdAt: Date.now() });
        }catch(err){ console.warn('Could not write new post to Firestore', err); }
      }

      // add to top of feed
      const postsContainer = document.getElementById('posts');
      if(postsContainer) postsContainer.prepend(postEl);

      // attach event listeners for new post
      addPostListeners(postEl);

      // clear composer
      composerText.value = '';
      composerImageData = null;
      composerPreview.src = '';
      document.querySelector('.preview-row').style.display = 'none';
      if(composerImageInput) composerImageInput.value = '';
    });
  }

  // EVENT FILTER logic
  const eventsGrid = document.getElementById('eventsGrid');
  const deptFilter = document.getElementById('deptFilter');

  function filterEvents(value){
    if(!eventsGrid) return;
    const cards = eventsGrid.querySelectorAll('.event-card');
    cards.forEach(card=>{
      const dept = card.dataset.dept || '';
      if(value === 'all' || value === dept) card.style.display = '';
      else card.style.display = 'none';
    })
  }

  if(deptFilter){
    deptFilter.addEventListener('change', (e)=>{
      filterEvents(e.target.value);
    })
  }

  // small convenience: search routing from topbar
  const mainSearch = document.getElementById('mainSearch');
  // SEARCH: live suggestions + results overlay
  if(mainSearch){
    // create persistent results panel
    let resultsPanel = document.getElementById('searchResults');
    if(!resultsPanel){
      resultsPanel = document.createElement('div');
      resultsPanel.id = 'searchResults';
      resultsPanel.className = 'search-results glass-card';
      resultsPanel.innerHTML = '<h4>Search results</h4><div id="searchResultsInner"></div>';
      document.body.appendChild(resultsPanel);
    }

    function hideResults(){ resultsPanel.style.display = 'none'; }
    function showResults(){ resultsPanel.style.display = ''; }

    function performSearch(q){
      q = (q||'').trim().toLowerCase();
      const inner = document.getElementById('searchResultsInner');
      inner.innerHTML = '';
      if(!q){ inner.innerHTML = '<div class="search-noresults">Type to search posts and events...</div>'; showResults(); return; }

      const results = [];

      // posts (if present on page)
      document.querySelectorAll('.post').forEach(p=>{
        const text = (p.querySelector('.post-body p')?.textContent||'').toLowerCase();
        const author = (p.querySelector('.meta .name')?.textContent||'').toLowerCase();
        if(text.includes(q) || author.includes(q)){
          results.push({type:'post', el:p, title: p.querySelector('.meta .name')?.textContent || 'Post', snippet: p.querySelector('.post-body p')?.textContent?.slice(0,140) || '', id: p.dataset.id || p.dataset.postId});
        }
      });

      // events (if present on page)
      document.querySelectorAll('.event-card').forEach(card=>{
        const txt = (card.textContent||'').toLowerCase();
        const title = (card.querySelector('h4')?.textContent||'').toLowerCase();
        if(txt.includes(q) || title.includes(q)){
          results.push({type:'event', el:card, title: card.querySelector('h4')?.textContent || 'Event', snippet: card.querySelector('p')?.textContent?.slice(0,140)||'', id: card.dataset.eventId || card.id || ''});
        }
      });

      if(results.length === 0){ inner.innerHTML = '<div class="search-noresults">No matches — try different words or search Events/Profiles</div>'; showResults(); return; }

      results.forEach(r=>{
        const item = document.createElement('div');
        item.className = 'search-item';
        const thumb = document.createElement('div'); thumb.className='thumb';
        if(r.type==='post') thumb.style.background = 'linear-gradient(90deg,#9d00ff,#00f3ff)';
        else thumb.style.background = 'linear-gradient(90deg,#00f3ff,#9d00ff)';
        const meta = document.createElement('div'); meta.className='meta';
        meta.innerHTML = `<div style="font-weight:700">${escapeHtml(r.title)}</div><div class='muted small'>${escapeHtml(r.snippet)}</div>`;
        item.appendChild(thumb); item.appendChild(meta);
        item.addEventListener('click', ()=>{
          // when clicking a result we either scroll+highlight or show details in the overlay
          hideResults();
          if(r.type === 'post'){
            // scroll to post if on feed; otherwise go to feed and stash query
            if(location.pathname.endsWith('index.html') || location.pathname.endsWith('/') ){
              r.el.scrollIntoView({behavior:'smooth', block:'center'});
              // highlight
              r.el.classList.add('result-highlight');
              setTimeout(()=>r.el.classList.remove('result-highlight'), 2200);
            } else {
              localStorage.setItem('campus_search_query', q);
              goTo('index.html');
            }
          } else if(r.type === 'event'){
            // If event card element exists on this page we show its full details directly inside the overlay
            if(r.el){
              // render full details into the panel
              const inner = document.getElementById('searchResultsInner');
              inner.innerHTML = '';

              const detail = document.createElement('div');
              detail.className = 'search-detail';

              // build left preview (use card thumbnail if available)
              const left = document.createElement('div'); left.className = 'left';
              const cardImg = r.el.querySelector('.event-thumb');
              if(cardImg){
                const thumb = document.createElement('div'); thumb.className = 'thumb';
                // if it's an <svg> copy outer HTML into img via data URL fallback
                if(cardImg.tagName.toLowerCase() === 'svg'){
                  const svgStr = new XMLSerializer().serializeToString(cardImg);
                  const dataUrl = 'data:image/svg+xml;utf8,' + encodeURIComponent(svgStr);
                  thumb.style.backgroundImage = `url('${dataUrl}')`;
                  thumb.style.backgroundSize = 'cover';
                } else if(cardImg.src){
                  thumb.style.backgroundImage = `url('${cardImg.src}')`;
                  thumb.style.backgroundSize = 'cover';
                }
                left.appendChild(thumb);
              }

              // right side meta
              const right = document.createElement('div'); right.className = 'right';
              const title = r.el.querySelector('h4')?.textContent || r.title || 'Event';
              const date = r.el.querySelector('.date-pill')?.textContent || '';
              const meta = r.el.querySelector('.event-meta')?.textContent || '';
              const desc = r.el.querySelector('.event-desc')?.textContent || r.snippet || '';
              const tagsEl = r.el.querySelectorAll('.tags .chip');

              right.innerHTML = `<h3>${escapeHtml(title)}</h3><div class="meta">${escapeHtml(date)} • ${escapeHtml(meta)}</div><div class='desc'>${escapeHtml(desc)}</div>`;

              const tagsWrap = document.createElement('div'); tagsWrap.className = 'tags';
              tagsEl.forEach(t=>{ const s = document.createElement('span'); s.className='chip'; s.textContent = t.textContent; tagsWrap.appendChild(s); });

              const actions = document.createElement('div'); actions.className = 'actions';
              const rsvpBtn = document.createElement('button'); rsvpBtn.className = 'neon-btn rsvp'; rsvpBtn.textContent = r.el.querySelector('.rsvp')?.classList.contains('active') ? 'Going ✓' : 'RSVP';
              rsvpBtn.addEventListener('click', ()=>{
                rsvpBtn.classList.toggle('active');
                rsvpBtn.textContent = rsvpBtn.classList.contains('active') ? 'Going ✓' : 'RSVP';
                // also toggle the original card's RSVP state if present
                const original = r.el.querySelector('.rsvp');
                if(original){ original.classList.toggle('active'); original.textContent = original.classList.contains('active') ? 'Going ✓' : 'RSVP'; }
              });

              const closeLink = document.createElement('span'); closeLink.className = 'close-link'; closeLink.textContent = 'Close';
              closeLink.addEventListener('click', ()=>{
                const inner2 = document.getElementById('searchResultsInner'); inner2.innerHTML = '';
              });

              actions.appendChild(rsvpBtn); actions.appendChild(closeLink);
              right.appendChild(tagsWrap); right.appendChild(actions);

              detail.appendChild(left); detail.appendChild(right);
              inner.appendChild(detail);

              showResults();
            } else {
              // if not on this page, send user to the events page, queued query will show results
              localStorage.setItem('campus_search_query', q);
              goTo('events.html');
            }
          }
        });

        inner.appendChild(item);
      });

      showResults();
    }

    // live suggestions
    mainSearch.addEventListener('input', (e)=>{
      performSearch(e.target.value);
    });

    // Enter -> run search and keep panel open
    mainSearch.addEventListener('keydown', (e)=>{
      if(e.key === 'Enter'){
        e.preventDefault();
        performSearch(mainSearch.value);
      } else if(e.key === 'Escape'){
        hideResults();
      }
    });

    // click-away closes panel
    document.addEventListener('click', (ev)=>{
      if(!resultsPanel.contains(ev.target) && ev.target !== mainSearch) hideResults();
    });

    // on page load, check for a queued query
    const queued = localStorage.getItem('campus_search_query');
    if(queued){
      mainSearch.value = queued;
      performSearch(queued);
      localStorage.removeItem('campus_search_query');
    }
  }

  // small page routing for demo convenience by views
  const anchors = document.querySelectorAll('[data-href]');
  anchors.forEach(a=>a.addEventListener('click', ()=>goTo(a.dataset.href)));

  /* PROFILE PICTURE handling (local + firebase)
     - loads profile picture from localStorage (profilePic)
     - exposes UI for updating profile picture on profile page
  */
  const topProfileImg = document.getElementById('topProfilePic');
  const profileAvatar = document.getElementById('profileAvatar');
  const profilePicInput = document.getElementById('profilePicInput');

  function updateTopProfile(src){
    if(topProfileImg && src) topProfileImg.src = src;
    if(profileAvatar && src) profileAvatar.src = src;
  }

  // load persisted image
  const saved = localStorage.getItem('profilePic');
  if(saved){ updateTopProfile(saved); }

  // if firebase auth provides photoURL, use that as fallback
  if(window.firebaseAvailable && window.__FIREBASE && window.__FIREBASE.currentUser){
    const user = window.__FIREBASE.currentUser;
    if(user.photoURL && !saved) updateTopProfile(user.photoURL);
  }

  // profile avatar click -> open input
  if(profileAvatar && profilePicInput){
    profileAvatar.addEventListener('click', ()=>profilePicInput.click());
    profilePicInput.addEventListener('change', ()=>{
      const file = profilePicInput.files && profilePicInput.files[0];
      if(!file) return;
      const reader = new FileReader();
      reader.onload = async ()=>{
        const dataUrl = reader.result;
        localStorage.setItem('profilePic', dataUrl);
        updateTopProfile(dataUrl);

        // try updating Firebase profile photoURL if available
        if(window.firebaseAvailable && window.__FIREBASE && window.__FIREBASE.auth){
          try{
            const { auth, authMod } = window.__FIREBASE;
            if(auth.currentUser){
              await authMod.updateProfile(auth.currentUser, { photoURL: dataUrl });
            }
          }catch(err){ console.warn('Unable to update Firebase user profile photo', err); }
        }
      };
      reader.readAsDataURL(file);
    });
  }

    /* ---------------------------------------------------------------------
       Notifications & Messages panels (small in-page UI)
       - creates top-right dropdown panels when clicking the bell/chat icons
       - stores state in localStorage so read/unread persists across reloads
    --------------------------------------------------------------------- */
    (function setupTopbarInbox(){
      // sample data (used as fallback)
      const sampleNotifs = [
        { id: 'n1', title: 'Hackathon registration', text: 'You have a new team invite for Hack the Night.', time: '2h ago', unread: true },
        { id: 'n2', title: 'Assignment extended', text: 'Embedded systems deadline extended 48 hours.', time: '1 day ago', unread: false },
        { id: 'n3', title: 'Mentor assigned', text: 'A mentor has accepted your request for review.', time: '3d ago', unread: true }
      ];

      const sampleConvos = [
        { id: 'm1', name: 'Aisha', preview: 'Bring snacks for study sesh?', unread: 1, messages:[{from:'Aisha',text:'Hey, study tonight?', time:'2h ago'}]},
        { id: 'm2', name: 'Professor Morales', preview: 'Extended deadline info', unread: 0, messages:[{from:'Prof',text:'Please check the updated requirements.',time:'1d ago'}]}
      ];

      // storage helpers
      function load(key, fallback){ try{ const v = JSON.parse(localStorage.getItem(key)); return v || fallback; }catch(e){ return fallback; } }
      function save(key, value){ localStorage.setItem(key, JSON.stringify(value)); }

      let notifications = load('campus_notifications', sampleNotifs);
      let conversations = load('campus_conversations', sampleConvos);

      // build panels if not present
      function createPanels(){
        if(!document.getElementById('notificationsPanel')){
          const panel = document.createElement('div');
          panel.id = 'notificationsPanel'; panel.className = 'top-panel';
          panel.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><h4>Notifications</h4><div class="panel-controls"><button class="neon-btn small" id="markAllReadBtn">Mark all read</button><button class="neon-btn small ghost" id="clearNotifsBtn">Clear</button></div></div>
            <div id="notifList" class="panel-list"></div>
          `;
          document.body.appendChild(panel);
        }

        if(!document.getElementById('messagesPanel')){
          const m = document.createElement('div');
          m.id = 'messagesPanel'; m.className = 'top-panel messages-panel';
          m.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><h4>Messages</h4><small class='muted'>Quick inbox</small></div>
            <div id="convoList" class="panel-list"></div>
            <div id="conversationView" style="display:none;margin-top:8px"></div>
          `;
          document.body.appendChild(m);
        }

        // wire control buttons after DOM added
        const markBtn = document.getElementById('markAllReadBtn');
        const clearBtn = document.getElementById('clearNotifsBtn');
        if(markBtn) markBtn.addEventListener('click', ()=>{ notifications = notifications.map(n=>({...n,unread:false})); save('campus_notifications', notifications); renderNotifications(); updateBadges(); });
        if(clearBtn) clearBtn.addEventListener('click', ()=>{ notifications = []; save('campus_notifications', notifications); renderNotifications(); updateBadges(); });
      }

      function renderNotifications(){
        const list = document.getElementById('notifList');
        if(!list) return;
        list.innerHTML = '';
        if(notifications.length === 0){ list.innerHTML = '<div class="search-noresults">No notifications</div>'; return; }
        notifications.forEach(n=>{
          const row = document.createElement('div');
          row.className = 'panel-item' + (n.unread ? ' unread': '');
          row.dataset.notifId = n.id;
          row.innerHTML = `
            <div class='left'>🔔</div>
            <div class='content'><div><strong>${escapeHtml(n.title)}</strong></div><div class='meta'>${escapeHtml(n.text)} — <span class='muted small'>${n.time}</span></div></div>
          `;
          row.addEventListener('click', ()=>{ n.unread=false; save('campus_notifications', notifications); renderNotifications(); updateBadges(); });
          list.appendChild(row);
        });
      }

      function renderConversations(){
        const list = document.getElementById('convoList');
        if(!list) return;
        list.innerHTML = '';
        if(conversations.length === 0){ list.innerHTML = '<div class="search-noresults">No messages</div>'; return; }
        conversations.forEach(c=>{
          const row = document.createElement('div');
          row.className = 'panel-item' + (c.unread ? ' unread': '');
          row.dataset.convoId = c.id;
          row.innerHTML = `
            <div class='left'>${escapeHtml(c.name[0]||'U')}</div>
            <div class='content'><div><strong>${escapeHtml(c.name)}</strong> <span style='float:right' class='muted small'>${c.unread?'<strong>'+c.unread+'</strong>':''}</span></div><div class='meta'>${escapeHtml(c.preview)}</div></div>
          `;
          row.addEventListener('click', ()=>openConversation(c.id));
          list.appendChild(row);
        });
      }

      function openConversation(id){
        const view = document.getElementById('conversationView');
        const conv = conversations.find(x=>x.id===id);
        if(!conv || !view) return;
        view.style.display = '';
        const msgs = conv.messages.map(m=>`<div class='message-row'><div class='bubble'><strong>${escapeHtml(m.from)}</strong>: ${escapeHtml(m.text)} <div class='meta small muted' style='margin-top:6px'>${escapeHtml(m.time)}</div></div></div>`).join('');
        view.innerHTML = `<div class='conversation'>${msgs}</div><div class='composer'><input id='quickMsgInput' placeholder='Write a quick reply...' /><button class='neon-btn small' id='quickMsgSend'>Send</button></div>`;

        // mark read and refresh
        conv.unread = 0; conv.preview = 'You opened this conversation'; save('campus_conversations', conversations); renderConversations(); updateBadges();

        // attach send handler
        const sendBtn = document.getElementById('quickMsgSend');
        const inp = document.getElementById('quickMsgInput');
        if(sendBtn && inp){ sendBtn.addEventListener('click', ()=>{ const text = inp.value.trim(); if(!text) return; conv.messages.push({from:'You', text, time:'now'}); conv.preview = text; save('campus_conversations', conversations); inp.value = ''; renderConversations(); openConversation(id); }); }
      }

      function updateBadges(){
        const nb = document.getElementById('notificationsBadge');
        const mb = document.getElementById('messagesBadge');
        const unreadNot = notifications.filter(n=>n.unread).length;
        const unreadMsg = conversations.reduce((s,c)=>s + (c.unread||0), 0);
        if(nb){ if(unreadNot>0){ nb.textContent = unreadNot; nb.style.display='inline-block'; } else { nb.style.display='none'; }}
        if(mb){ if(unreadMsg>0){ mb.textContent = unreadMsg; mb.style.display='inline-block'; } else { mb.style.display='none'; }}
      }

      // toggle helpers
      function togglePanel(btnId, panelId){
        const btn = document.getElementById(btnId); const panel = document.getElementById(panelId);
        if(!btn || !panel) return;
        const shown = panel.style.display && panel.style.display !== 'none';
        panel.style.display = shown ? 'none' : '';
        // move panel near right offset to align beneath topbar button
        if(!shown){
          // keep messages panel slightly right offset so panels don't overlap if both open
          const rect = btn.getBoundingClientRect();
          panel.style.top = (rect.bottom + 8) + 'px';
          panel.style.right = Math.max(14, window.innerWidth - rect.right - 8) + 'px';
        }
      }

      // create and render initially
      createPanels(); renderNotifications(); renderConversations(); updateBadges();

      // wire header buttons
      const notifBtn = document.getElementById('notificationsBtn');
      const msgBtn = document.getElementById('messagesBtn');
      if(notifBtn) notifBtn.addEventListener('click', (ev)=>{ ev.stopPropagation(); togglePanel('notificationsBtn','notificationsPanel'); // mark if opening
        const p = document.getElementById('notificationsPanel'); if(p && p.style.display !== 'none'){ /* keep state */ }
      });
      if(msgBtn) msgBtn.addEventListener('click', (ev)=>{ ev.stopPropagation(); togglePanel('messagesBtn','messagesPanel'); });

      // click-away closes panels
      document.addEventListener('click', (ev)=>{
        const np = document.getElementById('notificationsPanel');
        const mp = document.getElementById('messagesPanel');
        if(np && !np.contains(ev.target) && ev.target !== document.getElementById('notificationsBtn')) np.style.display='none';
        if(mp && !mp.contains(ev.target) && ev.target !== document.getElementById('messagesBtn')) mp.style.display='none';
      });

      // expose API (for debugging, tests)
      window.CampusConnect = window.CampusConnect || {};
      window.CampusConnect.notifications = notifications;
      window.CampusConnect.conversations = conversations;

    })();
});