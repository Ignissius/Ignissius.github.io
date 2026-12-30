const sections = ['impressum','datenschutz','datenquellen'];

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
}
if(typeof document!=='undefined' && typeof window!=='undefined') attachFooter();
