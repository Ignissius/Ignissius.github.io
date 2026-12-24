export const PAGE_SIZE=24;
export function paginate(list,requested=0,size=PAGE_SIZE){
 const pages=Math.max(1,Math.ceil(list.length/size)),page=Math.max(0,Math.min(pages-1,Number.isSafeInteger(requested)?requested:0));
 return {page,pages,first:list.length?page*size+1:0,last:Math.min((page+1)*size,list.length),items:list.slice(page*size,(page+1)*size)};
}
