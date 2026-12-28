import {deliveryWindow,weeklyDeliveryWindow} from "../site-settings.mjs";
export async function availabilitySettings(store){return await store.get("availability-settings",{type:"json"})||{vacation:false,until:"",message:"We are taking a short break. Please check back soon!",ranges:[],times:[]};}
export function vacationActive(s){return s.vacation&&(!s.until||new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())<=s.until);}
export function blockedDate(s,date){return (s.ranges||[]).some(r=>date>=r.start&&date<=r.end);}
export function blockedSlots(s,date){return (s.times||[]).filter(t=>t.date===date).map(t=>t.time);}

// Customer-facing time choices; pickup and shipping preparation keep their existing schedule.
export function orderSlots(fulfillment="pickup",includeManualPickupTimes=false,settings={},city="",date=""){
 const delivery=fulfillment==="delivery",minutes=t=>{const [h,m]=t.split(":").map(Number);return h*60+m;};
 const window=delivery?(deliveryWindow(settings,city,date)||(includeManualPickupTimes?weeklyDeliveryWindow(settings,date):null)):null;
 if(delivery&&!window)return [];
 const start=minutes(delivery?window.start:(settings.pickupStart||"11:00")),end=minutes(delivery?window.end:(settings.pickupEnd||"17:00"));
 const bStart=settings.pickupBreakStart===undefined?"15:00":settings.pickupBreakStart,bEnd=settings.pickupBreakEnd===undefined?"17:00":settings.pickupBreakEnd;
 const slots=[];
 for(let m=start;m<=end;m+=30){
  if(!delivery&&!includeManualPickupTimes&&bStart&&bEnd&&m>=minutes(bStart)&&m<minutes(bEnd))continue;
  slots.push(String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0"));
 }
 return slots;
}

