export const PAGE_SIZE=24;
export function paginate(list,requested=0,size=PAGE_SIZE){
 const pages=Math.max(1,Math.ceil(list.length/size)),page=Math.max(0,Math.min(pages-1,Number.isSafeInteger(requested)?requested:0));
 return {page,pages,first:list.length?page*size+1:0,last:Math.min((page+1)*size,list.length),items:list.slice(page*size,(page+1)*size)};
}

// A batch extends the visible prefix instead of replacing previous cards.
export function cumulativeBatch(list,requested=0,size=PAGE_SIZE){
 const p=paginate(list,requested,size);
 return {...p,first:list.length?1:0,items:list.slice(0,p.last),hasMore:p.last<list.length};
}
