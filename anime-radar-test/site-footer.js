// Public site code, NOT an API key or password.
export const GOATCOUNTER_SITE = 'iggys-anime-radar';
// Release candidate: activation is restricted to the exact public URL.
// The public site is unchanged until the owner approves a deployment.
export const GOATCOUNTER_ENABLED = true;
export const PUBLIC_PATH = '/anime-radar-test/';
export const PUBLIC_HOST = 'ignissius.github.io';
const sections = ['impressum','datenschutz','datenquellen'];

export function counterEndpoints(site, location, navigator = {}) {
  if (typeof site !== 'string' || !/^[a-z0-9][a-z0-9-]{0,62}$/.test(site)) return null;
  if (location?.protocol !== 'https:' || location.hostname !== PUBLIC_HOST ||
      ![PUBLIC_PATH, PUBLIC_PATH.slice(0,-1), PUBLIC_PATH+'index.html'].includes(location.pathname)) return null;
  const optedOut = navigator.globalPrivacyControl === true || ['1','yes'].includes(navigator.doNotTrack);
  const base = 'https://'+site+'.goatcounter.com';
  return { count: optedOut ? null : base+'/count?p='+encodeURIComponent(PUBLIC_PATH),
    total: base+'/counter/'+encodeURIComponent(PUBLIC_PATH)+'.json' };
}

export async function collectVisit(endpoints, request = globalThis.fetch) {
  // Browser-side GET to the documented pixel endpoint. No third-party JS,
  // cookies, identifier, search string, referrer, or personal list content.
  if (endpoints.count) {
    try { await request(endpoints.count, {mode:'no-cors',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'}); }
    catch { /* The public total can still be available when counting is blocked. */ }
  }
  return readVisitorTotal(endpoints, request);
}

export async function readVisitorTotal(endpoints, request = globalThis.fetch) {
  const response = await request(endpoints.total, {credentials:'omit',referrerPolicy:'no-referrer'});
  if (!response.ok) throw Error('counter unavailable');
  const data = await response.json();
  if (typeof data.count !== 'string' || !/^\d[\d,.\s]*$/.test(data.count) || data.count.length > 30) throw Error('invalid count');
  return data.count;
}

export function attachFooter(doc = document, win = window) {
  const links = [...doc.querySelectorAll('.footer-links a[data-info]')];
  const dialog = doc.getElementById('site-info-dialog');
  const title = doc.getElementById('site-info-title');
  const body = doc.getElementById('site-info-content');
  let documentPromise;
  let generation = 0;
  let opener = null;
  const open = async (id, link, allowFallback = true) => {
    if (!sections.includes(id)) return;
    const current = ++generation;
    if (!dialog.open) opener = link;
    title.textContent = link.textContent;
    body.textContent = 'Wird geladen …';
    if (!dialog.open) dialog.showModal();
    try {
      documentPromise ||= win.fetch(new URL('./info.html',win.location.href),{credentials:'same-origin'}).then(async response => {
        if (!response.ok) throw Error('info unavailable');
        return new win.DOMParser().parseFromString(await response.text(),'text/html');
      }).catch(error=>{documentPromise=null;throw error;});
      const source = (await documentPromise).getElementById(id);
      if (!source || !source.querySelector('h2')) throw Error('info section unavailable');
      if (current !== generation || !dialog.open) return;
      const section = doc.importNode(source,true);
      title.textContent = section.querySelector('h2').textContent;
      section.querySelector('h2').remove();
      section.removeAttribute('id');
      section.classList.remove('info-content');
      // Cross-links to another info section use the same dialog.
      for (const anchor of section.querySelectorAll('a[href^="#"]')) {
        const next=anchor.getAttribute('href').slice(1);
        if (!sections.includes(next)) continue;
        anchor.addEventListener('click',event=>{
          event.preventDefault();
          open(next,links.find(item=>item.dataset.info===next)||link,false);
        });
      }
      body.replaceChildren(section);
      dialog.scrollTop = 0;
    } catch (error) {
      if (current !== generation || !dialog.open) return;
      if (allowFallback) win.location.assign(link.href);
      else body.textContent = 'Dieser Bereich konnte nicht geladen werden. Bitte versuche es erneut.';
    }
  };
  if (dialog && title && body && typeof dialog.showModal === 'function') {
    for(const link of links) link.addEventListener('click',event=>{
      if(event.button!==0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      open(link.dataset.info,link);
    });
    dialog.addEventListener('close',()=>{generation++;opener?.focus({preventScroll:true});});
    dialog.addEventListener('click',event=>{if(event.target===dialog){const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();}});
  }
  const count = doc.getElementById('visitor-count');
  const endpoints = GOATCOUNTER_ENABLED ? counterEndpoints(GOATCOUNTER_SITE,win.location,win.navigator) : null;
  return displayVisitorCount(count,endpoints,win.fetch.bind(win));
}

export async function displayVisitorCount(count,endpoints,request=globalThis.fetch) {
  if (!count || !endpoints) return;
  count.hidden = false;
  const showTotal = async (load) => {
    count.textContent = 'Besucherzähler wird geladen …';
    try {
      const total = await load(endpoints,request);
      count.textContent=total+' Besuche seit Aktivierung des Zählers';
    } catch {
      count.textContent='Besuchszahl derzeit nicht verfügbar';
    }
  };
  if (!endpoints.count) {
    // No automatic third-party request when DNT/GPC is active. Only an explicit
    // click reads the public aggregate; it never sends the counting request.
    const button = count.ownerDocument.createElement('button');
    button.type = 'button';
    button.className = 'text-btn';
    button.textContent = 'Besucherzahl anzeigen (ohne Zählung)';
    button.title = 'Öffentliche Gesamtzahl von GoatCounter abrufen, ohne deinen Besuch zu erfassen';
    button.addEventListener('click', () => showTotal(readVisitorTotal), {once:true});
    count.replaceChildren(button);
    return;
  }
  // Count one full app load; no tracking on routing, filtering, or modal opening.
  await showTotal(collectVisit);
}
if(typeof document!=='undefined' && typeof window!=='undefined') attachFooter();
