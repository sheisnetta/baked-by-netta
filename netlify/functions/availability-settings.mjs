export async function availabilitySettings(store){return await store.get("availability-settings",{type:"json"})||{vacation:false,until:"",message:"We are taking a short break. Please check back soon!",ranges:[],times:[]};}
export function vacationActive(s){return s.vacation&&(!s.until||new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())<=s.until);}
export function blockedDate(s,date){return (s.ranges||[]).some(r=>date>=r.start&&date<=r.end);}
export function blockedSlots(s,date){return (s.times||[]).filter(t=>t.date===date).map(t=>t.time);}

// Customer-facing time choices; pickup and shipping preparation keep their existing schedule.
export function orderSlots(fulfillment="pickup",includeManualPickupTimes=false){
 const delivery=fulfillment==="delivery",start=delivery?540:660,end=delivery?840:1020;
 const slots=[];
 for(let m=start;m<=end;m+=30){
  if(!delivery&&!includeManualPickupTimes&&m>=900&&m<1020)continue;
  slots.push(String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0"));
 }
 return slots;
}
