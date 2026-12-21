// Seasonal box details are stored with the catalog package, independent of its stock.
export const christmasBox = {
 header:"Limited-edition holiday collection", subtitle:"Six festive flavors. One magical box.",
 summary:"Six cookies, one of each flavor.", button:"Order Your Christmas Box", footer:"Baked with love this holiday season.",
 contents:[
 ["The Mean One","Grinch Cookie"],["Cozy Cocoa","Hot Chocolate Cookie"],["Santa Baby","Red Velvet Cookie"],
 ["Reindeer Crunch","Salted Caramel Pretzel Cookie"],["Santa’s Favorite","Brown Butter Chocolate Chip Cookie"],["Elf Magic","Christmas Sprinkle Sugar Cookie"]
 ].map(([name,description])=>({name,description,photo:""})),
 pickupStart:"",pickupEnd:"",deliveryStart:"",deliveryEnd:""
};
export function boxDefaults(id){
 return id==="christmas-box6"?structuredClone(christmasBox):{header:"Seasonal Boxes",subtitle:"",summary:"",button:"Order Your Box",footer:"",contents:[],pickupStart:"",pickupEnd:"",deliveryStart:"",deliveryEnd:""};
}
const dateValid=v=>typeof v==="string"&&(v===""||(/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v));
export function validateBox(input){
 if(!input||typeof input!=="object")throw Error("Enter box details.");
 const box={};
 for(const [key,max] of Object.entries({header:100,subtitle:300,summary:300,button:80,footer:300})){
  if(typeof input[key]!=="string"||input[key].length>max)throw Error("Invalid box "+key+".");
  box[key]=input[key].trim();
 }
 if(!box.button)throw Error("Enter order button text.");
 for(const mode of ["pickup","delivery"]){
  const start=input[mode+"Start"],end=input[mode+"End"];
  if(!dateValid(start)||!dateValid(end)||(start&&end&&start>end))throw Error("Enter valid "+mode+" dates.");
  box[mode+"Start"]=start;box[mode+"End"]=end;
 }
 if(!Array.isArray(input.contents)||input.contents.length>48)throw Error("Add up to 48 box contents.");
 box.contents=input.contents.map(c=>{
  if(!c||typeof c.name!=="string"||!c.name.trim()||c.name.length>100||typeof c.description!=="string"||c.description.length>300||typeof c.photo!=="string"||(c.photo&&!/^menu-[a-f0-9-]+\.(jpg|png|webp)$/.test(c.photo)))throw Error("Enter valid cookie names, descriptions and photos.");
  return {name:c.name.trim(),description:c.description.trim(),photo:c.photo};
 });
 return box;
}
export function boxDateAllowed(box,date,mode){
 if(mode==="shipping")return false;
 return (!box?.[mode+"Start"]||date>=box[mode+"Start"])&&(!box?.[mode+"End"]||date<=box[mode+"End"]);
}
