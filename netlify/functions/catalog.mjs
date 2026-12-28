import {boxDefaults} from "./box-settings.mjs";
const seed=[
 {id:"christmas-box6",name:"A Very Merry Cookie Box",size:"6 cookies",price:25,group:"holiday"},
  {id:"chocchip4",name:"Chocolate Chip Cookie",size:"4 cookies",price:6,group:"cookie"},
  {id:"chocchip6",name:"Chocolate Chip Cookie",size:"6 cookies",price:9,group:"cookie"},
  {id:"chocchip12",name:"Chocolate Chip Cookie",size:"12 cookies",price:16,group:"cookie"},
  {id:"sugar4",name:"Sugar Cookie",size:"4 cookies",price:6,group:"cookie"},
  {id:"sugar6",name:"Sugar Cookie",size:"6 cookies",price:9,group:"cookie"},
  {id:"sugar12",name:"Sugar Cookie",size:"12 cookies",price:16,group:"cookie"},
  {id:"churro4",name:"Churro Cookie",size:"4 cookies",price:6,group:"cookie"},
  {id:"churro6",name:"Churro Cookie",size:"6 cookies",price:9,group:"cookie"},
  {id:"churro12",name:"Churro Cookie",size:"12 cookies",price:16,group:"cookie"},
  {id:"coffeecake4",name:"Coffee Cake Cookie",size:"4 cookies",price:7,group:"cookie"},
  {id:"coffeecake6",name:"Coffee Cake Cookie",size:"6 cookies",price:10,group:"cookie"},
  {id:"coffeecake12",name:"Coffee Cake Cookie",size:"12 cookies",price:17,group:"cookie"},
  {id:"classic2",name:"Classic Cinnamon Roll",size:"2 rolls",price:9,group:"roll"},
  {id:"classic4",name:"Classic Cinnamon Roll",size:"4 rolls",price:18,group:"roll"},
  {id:"biscoff2",name:"Biscoff Cinnamon Roll",size:"2 rolls",price:12,group:"roll"},
  {id:"biscoff4",name:"Biscoff Cinnamon Roll",size:"4 rolls",price:19,group:"roll"},
  {id:"cupbiscoff4",name:"Biscoff Cupcake",size:"4 cupcakes",price:14,group:"cupcake"},
  {id:"cupbiscoff6",name:"Biscoff Cupcake",size:"6 cupcakes",price:20,group:"cupcake"},
  {id:"cupbanana4",name:"Banana Pudding Cupcake",size:"4 cupcakes",price:14,group:"cupcake"},
  {id:"cupbanana6",name:"Banana Pudding Cupcake",size:"6 cupcakes",price:20,group:"cupcake"}
 ];

export const defaults=Object.fromEntries(seed.map(p=>[p.id,{...p,productName:p.name,name:p.name+" — "+p.size,description:"",hidden:false,stock:p.group==="cupcake"?3:0}]));
// Retired packages remain available internally for historical order stock accounting.
const retiredIds=new Set(["classic2","biscoff2"]);
export async function loadCatalog(store){
 const saved=await store.get("catalog",{type:"json"});
 const catalog={...defaults,...(saved||{})};
 return Object.fromEntries(Object.entries(catalog).map(([id,p])=>[id,{...p,...(p.group==="holiday"?{box:{...boxDefaults(id),...p.box}}:{}),...(retiredIds.has(id)?{deleted:true}: {})}]));
}
// Flavor-wide visibility is separate from individual pack settings.
const visibilityKey="catalog-flavor-visibility";
export function catalogFlavorKey(p,id){
 return JSON.stringify([p.group||"cookie",p.productName||String(p.name||id).split(" — ")[0]]);
}
export async function setFlavorHidden(store,catalog,group,name,hidden){
 if(!["cookie","roll","cupcake","holiday"].includes(group)||typeof name!=="string"||!name.trim()||name.length>100||typeof hidden!=="boolean")throw Error("Invalid flavor visibility settings.");
 const key=JSON.stringify([group,name]);
 const count=Object.entries(catalog).filter(([id,p])=>!p.deleted&&catalogFlavorKey(p,id)===key).length;
 if(!count)throw Error("Treat not found. Refresh and try again.");
 const flags=await store.get(visibilityKey,{type:"json"})||{};
 if(hidden)flags[key]=true;else delete flags[key];
 await store.setJSON(visibilityKey,flags);
 return count;
}
export async function loadInventory(store){
 const catalog=await loadCatalog(store),saved=await store.get("inventory",{type:"json"}),flags=await store.get(visibilityKey,{type:"json"})||{};
 return Object.fromEntries(Object.entries(catalog).filter(([,p])=>!p.deleted).map(([id,p])=>{
  const packageHidden=!!p.hidden,flavorHidden=flags[catalogFlavorKey(p,id)]===true;
  return [id,{...p,packageHidden,flavorHidden,hidden:packageHidden||flavorHidden,stock:Number.isInteger(saved?.[id]?.stock)&&saved[id].stock>=0?saved[id].stock:p.stock}];
 }));
}


