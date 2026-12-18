const DEFAULTS={tagline:"Made to Crave",welcome:"Homemade favorites crafted to satisfy every craving.",contactEmail:"bakedbynettaa@gmail.com",announcement:"",announcementEnabled:false,privacy:"",refund:"",allergy:"",delivery:[{city:"Methuen",state:"MA",feeCents:400},{city:"Lawrence",state:"MA",feeCents:400}],pickupStart:"11:00",pickupEnd:"17:00",deliveryStart:"09:00",deliveryEnd:"14:00",pickupBreakStart:"15:00",pickupBreakEnd:"17:00",leadDays:2,holidayLeadDays:3,minSubtotalCents:0,maxOrdersPerDay:0,menu:{}};
export async function loadSiteSettings(store){const saved=await store.get("site-settings",{type:"json"});return {...DEFAULTS,...(saved||{}),menu:saved?.menu||{}};}
export function todayEastern(){const p=Object.fromEntries(new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;}
export function dateValid(s){return !s||(/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s);}
export function productAvailable(settings,id){const m=settings.menu[id];const today=todayEastern();return !m||(m.enabled!==false&&(!m.start||m.start<=today)&&(!m.end||m.end>=today));}
export function normalizeCity(city){return String(city||"").trim().toLowerCase().replace(/\s+/g," ").replace(/\s*,\s*/g,",").replace(/,massachusetts$/,",ma").replace(/,new hampshire$/,",nh");}
export function deliveryRate(settings,city){const input=normalizeCity(city);const match=settings.delivery.find(r=>normalizeCity(r.city+", "+r.state)===input||(r.state==="MA"&&normalizeCity(r.city)===input));return match?match.feeCents:null;}
export function timeValid(s){return typeof s==="string"&&/^(?:[01]\d|2[0-3]):(?:00|30)$/.test(s);}
function str(v,max){return typeof v==="string"&&v.length<=max;}
function integer(v,min,max){return Number.isSafeInteger(v)&&v>=min&&v<=max;}
export function validateSiteSettings(input,old){
 const s={...old};
 for(const [key,max] of Object.entries({tagline:100,welcome:500,contactEmail:254,announcement:500,privacy:6000,refund:6000,allergy:6000})){if(!str(input[key],max))throw Error("Invalid "+key+".");s[key]=input[key].trim();}
 if(!s.tagline||!s.welcome||!/^\S+@[^\s@]+\.[^\s@]+$/.test(s.contactEmail))throw Error("Enter a tagline, welcome text and valid contact email.");
 if(typeof input.announcementEnabled!=="boolean")throw Error("Invalid announcement setting.");s.announcementEnabled=input.announcementEnabled;
 for(const key of ["pickupStart","pickupEnd","deliveryStart","deliveryEnd"]){if(!timeValid(input[key]))throw Error("Use 30-minute time intervals.");s[key]=input[key];}
 if(s.pickupStart>s.pickupEnd||s.deliveryStart>s.deliveryEnd)throw Error("Start time must be before end time.");
 for(const key of ["pickupBreakStart","pickupBreakEnd"]){if(input[key]!==""&&!timeValid(input[key]))throw Error("Use 30-minute break intervals.");s[key]=input[key];}
 if(Boolean(s.pickupBreakStart)!==Boolean(s.pickupBreakEnd)||(s.pickupBreakStart&&s.pickupBreakStart>=s.pickupBreakEnd))throw Error("Enter both break times in order, or leave them blank.");
 for(const [key,min,max] of [["leadDays",0,90],["holidayLeadDays",0,90],["minSubtotalCents",0,100000],["maxOrdersPerDay",0,100]]){if(!integer(input[key],min,max))throw Error("Invalid "+key+".");s[key]=input[key];}
 if(!Array.isArray(input.delivery)||input.delivery.length>30||input.delivery.some(r=>!str(r.city,80)||!r.city.trim()||!["MA","NH"].includes(r.state)||!integer(r.feeCents,0,10000)))throw Error("Enter valid local delivery cities, states and fees.");
 if(new Set(input.delivery.map(r=>normalizeCity(r.city+","+r.state))).size!==input.delivery.length)throw Error("Duplicate delivery area.");
 s.delivery=input.delivery.map(r=>({city:r.city.trim(),state:r.state,feeCents:r.feeCents}));return s;
}
export function validateMenuSettings(input,catalog){
 const ids=Array.isArray(input.ids)?[...new Set(input.ids)]:[];
 if(!ids.length||ids.length>500||ids.some(id=>typeof id!=="string"||!Object.hasOwn(catalog,id)))throw Error("Choose valid menu packages.");
 const enabled=input.enabled===true,start=String(input.start||""),end=String(input.end||""),position=input.position;
 if(!dateValid(start)||!dateValid(end)||(start&&end&&start>end)||!integer(position,0,999))throw Error("Enter a valid launch date, end date and display order.");
 if(!Array.isArray(input.photos)||input.photos.length>6||input.photos.some(p=>typeof p!=="string"||!/^menu-[a-f0-9-]+\.(?:jpg|png|webp)$/.test(p)))throw Error("Invalid menu images.");
 return {ids,entry:{enabled,start,end,position,photos:[...new Set(input.photos)]}};
}
