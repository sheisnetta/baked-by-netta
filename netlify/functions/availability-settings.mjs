export async function availabilitySettings(store){return await store.get("availability-settings",{type:"json"})||{vacation:false,until:"",message:"We are taking a short break. Please check back soon!",ranges:[],times:[]};}
export function vacationActive(s){return s.vacation&&(!s.until||new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())<=s.until);}
export function blockedDate(s,date){return (s.ranges||[]).some(r=>date>=r.start&&date<=r.end);}
export function blockedSlots(s,date){return (s.times||[]).filter(t=>t.date===date).map(t=>t.time);}
