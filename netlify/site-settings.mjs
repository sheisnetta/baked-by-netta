const CHECKOUT_COPY_DEFAULTS=Object.freeze({"detailsTitle": "Your Details", "detailsIntro": "", "nameLabel": "Your name", "emailLabel": "Email address", "phoneLabel": "Phone number", "fulfillmentLabel": "How would you like to receive your order?", "pickupLabel": "Pickup", "deliveryLabel": "Local delivery", "shippingLabel": "Shipping", "promoPrompt": "Have a promo code?", "promoLabel": "Promo code", "promoApplyLabel": "Apply", "shippingSpeedLabel": "Shipping speed", "shippingStreetLabel": "Street address (include apartment)", "shippingCityLabel": "City", "shippingStateLabel": "State", "shippingZipLabel": "ZIP code", "shippingInstructions": "Select your preferred preparation date and time below. Shipping speed starts after dispatch; arrival is not guaranteed.", "deliveryAddressLabel": "Delivery address", "deliveryCityLabel": "City / town", "deliveryCityPlaceholder": "Choose your city", "deliveryHelp": "Delivery fees depend on your selected city; available times depend on your selected date.", "deliveryOutsideText": "Outside these areas?", "deliveryContactText": "Contact me to ask about delivery to your area.", "dateLabel": "Preferred pickup or delivery date (at least {days} days in advance)", "shippingDateLabel": "Preferred preparation date", "timeLabel": "Preferred time (subject to confirmation)", "notesLabel": "Order notes (optional)", "notesPlaceholder": "Flavors or other details…", "submitLabel": "Submit Order", "supportLabel": "Need help?", "beforeTitle": "Before you order", "confirmationHeading": "Confirmation:", "confirmationText": "I’ll contact you within 24 hours. Your order is not finalized until I confirm availability and your requested schedule.", "paymentHeading": "Payment:", "paymentText": "Full payment is required at checkout and processed securely through Stripe.", "cardText": "Major credit and debit cards, including Visa, Mastercard, American Express and Discover.", "beforeExtra": "", "policyPrefix": "Please review our", "allergyLinkLabel": "food allergy notice", "policyConnector": "and", "refundLinkLabel": "cancellation & refund policy", "policySuffix": "before ordering."});
const CHECKOUT_COPY_FIELDS=Object.freeze({"detailsTitle": [100, false], "detailsIntro": [1200, true], "nameLabel": [100, false], "emailLabel": [100, false], "phoneLabel": [100, false], "fulfillmentLabel": [200, false], "pickupLabel": [80, false], "deliveryLabel": [80, false], "shippingLabel": [80, false], "promoPrompt": [100, false], "promoLabel": [80, false], "promoApplyLabel": [50, false], "shippingSpeedLabel": [100, false], "shippingStreetLabel": [100, false], "shippingCityLabel": [100, false], "shippingStateLabel": [100, false], "shippingZipLabel": [100, false], "shippingInstructions": [800, true], "deliveryAddressLabel": [100, false], "deliveryCityLabel": [100, false], "deliveryCityPlaceholder": [100, false], "deliveryHelp": [800, true], "deliveryOutsideText": [200, true], "deliveryContactText": [200, false], "dateLabel": [200, false], "shippingDateLabel": [200, false], "timeLabel": [200, false], "notesLabel": [100, false], "notesPlaceholder": [200, true], "submitLabel": [80, false], "supportLabel": [100, true], "beforeTitle": [100, false], "confirmationHeading": [100, true], "confirmationText": [1500, true], "paymentHeading": [100, true], "paymentText": [1500, true], "cardText": [1000, true], "beforeExtra": [2000, true], "policyPrefix": [200, true], "allergyLinkLabel": [100, false], "policyConnector": [80, true], "refundLinkLabel": [100, false], "policySuffix": [200, true]});
export function validateCheckoutCopy(input,old={}){
 if(input!==undefined&&(!input||typeof input!=="object"||Array.isArray(input)))throw Error("Invalid checkout wording.");
 const copy={};
 for(const [key,[limit,optional]] of Object.entries(CHECKOUT_COPY_FIELDS)){
  const value=input&&Object.hasOwn(input,key)?input[key]:old[key]??CHECKOUT_COPY_DEFAULTS[key];
  if(typeof value!=="string"||value.length>limit||(!optional&&!value.trim()))throw Error("Invalid checkout wording for "+key+".");
  copy[key]=value.trim();
 }
 return copy;
}
const DEFAULTS={tagline:"Made to Crave",welcome:"Homemade favorites crafted to satisfy every craving.",contactEmail:"bakedbynettaa@gmail.com",announcement:"",announcementEnabled:false,privacy:"",refund:"",allergy:"",delivery:[{city:"Methuen",state:"MA",feeCents:400},{city:"Lawrence",state:"MA",feeCents:400}],pickupStart:"11:00",pickupEnd:"17:00",deliveryStart:"09:00",deliveryEnd:"14:00",deliveryWeekdayStart:"09:00",deliveryWeekdayEnd:"12:00",deliveryWeekendStart:"09:00",deliveryWeekendEnd:"17:00",pickupBreakStart:"15:00",pickupBreakEnd:"17:00",leadDays:2,holidayLeadDays:3,minSubtotalCents:0,maxOrdersPerDay:0,menu:{}};
export async function loadSiteSettings(store){const saved=await store.get("site-settings",{type:"json"});return {...DEFAULTS,...(saved||{}),menu:saved?.menu||{},checkoutCopy:validateCheckoutCopy(undefined,saved?.checkoutCopy||{})};}
export function todayEastern(){const p=Object.fromEntries(new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;}
export function dateValid(s){return !s||(/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s);}
export function productAvailable(settings,id){const m=settings.menu[id];const today=todayEastern();return !m||(m.enabled!==false&&(!m.start||m.start<=today)&&(!m.end||m.end>=today));}
export function normalizeCity(city){return String(city||"").trim().toLowerCase().replace(/\s+/g," ").replace(/\s*,\s*/g,",").replace(/,massachusetts$/,",ma").replace(/,new hampshire$/,",nh");}
export function deliveryArea(settings,city){const input=normalizeCity(city);return (settings.delivery||[]).find(r=>normalizeCity(r.city+", "+r.state)===input||(r.state==="MA"&&normalizeCity(r.city)===input))||null;}
export function deliveryRate(settings,city){return deliveryArea(settings,city)?.feeCents??null;}
// Date is the customer's Eastern calendar date, not a UTC instant.
export function weeklyDeliveryWindow(settings,date){
 if(typeof date!=="string"||!date||!dateValid(date))return null;
 const day=new Date(date+"T00:00:00Z").getUTCDay(),weekend=day===0||day===5||day===6;
 return weekend?{start:settings.deliveryWeekendStart||"09:00",end:settings.deliveryWeekendEnd||"17:00"}:{start:settings.deliveryWeekdayStart||"09:00",end:settings.deliveryWeekdayEnd||"12:00"};
}
export function deliveryWindow(settings,city,date){return deliveryArea(settings,city)?weeklyDeliveryWindow(settings,date):null;}
export function timeValid(s){return typeof s==="string"&&/^(?:[01]\d|2[0-3]):(?:00|30)$/.test(s);}
function str(v,max){return typeof v==="string"&&v.length<=max;}
function integer(v,min,max){return Number.isSafeInteger(v)&&v>=min&&v<=max;}
export function validateSiteSettings(input,old){
 const s={...old};
 for(const [key,max] of Object.entries({tagline:100,welcome:500,contactEmail:254,announcement:500,privacy:6000,refund:6000,allergy:6000})){if(!str(input[key],max))throw Error("Invalid "+key+".");s[key]=input[key].trim();}
 if(!s.tagline||!s.welcome||!/^\S+@[^\s@]+\.[^\s@]+$/.test(s.contactEmail))throw Error("Enter a tagline, welcome text and valid contact email.");
 if(typeof input.announcementEnabled!=="boolean")throw Error("Invalid announcement setting.");s.announcementEnabled=input.announcementEnabled;
 for(const key of ["pickupStart","pickupEnd"]){if(!timeValid(input[key]))throw Error("Use 30-minute time intervals.");s[key]=input[key];}
 for(const key of ["deliveryWeekdayStart","deliveryWeekdayEnd","deliveryWeekendStart","deliveryWeekendEnd"]){const value=input[key]??old[key]??DEFAULTS[key];if(!timeValid(value))throw Error("Use 30-minute delivery time intervals.");s[key]=value;}
 if(s.pickupStart>s.pickupEnd||s.deliveryWeekdayStart>s.deliveryWeekdayEnd||s.deliveryWeekendStart>s.deliveryWeekendEnd)throw Error("Start time must be before end time.");
 for(const key of ["pickupBreakStart","pickupBreakEnd"]){if(input[key]!==""&&!timeValid(input[key]))throw Error("Use 30-minute break intervals.");s[key]=input[key];}
 if(Boolean(s.pickupBreakStart)!==Boolean(s.pickupBreakEnd)||(s.pickupBreakStart&&s.pickupBreakStart>=s.pickupBreakEnd))throw Error("Enter both break times in order, or leave them blank.");
 for(const [key,min,max] of [["leadDays",0,90],["holidayLeadDays",0,90],["minSubtotalCents",0,100000],["maxOrdersPerDay",0,100]]){if(!integer(input[key],min,max))throw Error("Invalid "+key+".");s[key]=input[key];}
 if(!Array.isArray(input.delivery)||input.delivery.length>30||input.delivery.some(r=>!str(r.city,80)||!r.city.trim()||!["MA","NH"].includes(r.state)||!integer(r.feeCents,0,10000)))throw Error("Enter valid local delivery cities, states and fees.");
 if(new Set(input.delivery.map(r=>normalizeCity(r.city+","+r.state))).size!==input.delivery.length)throw Error("Duplicate delivery area.");
 s.delivery=input.delivery.map(r=>({city:r.city.trim(),state:r.state,feeCents:r.feeCents}));s.checkoutCopy=validateCheckoutCopy(input.checkoutCopy,old.checkoutCopy||{});return s;
}
export function validateMenuSettings(input,catalog){
 const ids=Array.isArray(input.ids)?[...new Set(input.ids)]:[];
 if(!ids.length||ids.length>500||ids.some(id=>typeof id!=="string"||!Object.hasOwn(catalog,id)))throw Error("Choose valid menu packages.");
 const enabled=input.enabled===true,start=String(input.start||""),end=String(input.end||""),position=input.position;
 if(!dateValid(start)||!dateValid(end)||(start&&end&&start>end)||!integer(position,0,999))throw Error("Enter a valid launch date, end date and display order.");
 if(!Array.isArray(input.photos)||input.photos.length>6||input.photos.some(p=>typeof p!=="string"||!/^menu-[a-f0-9-]+\.(?:jpg|png|webp)$/.test(p)))throw Error("Invalid menu images.");
 return {ids,entry:{enabled,start,end,position,photos:[...new Set(input.photos)]}};
}

