const BUSINESS_TIME_ZONE="Asia/Colombo";
export function businessDate(value:Date=new Date()):string{
 const parts=new Intl.DateTimeFormat("en-CA",{
  timeZone:BUSINESS_TIME_ZONE,year:"numeric",month:"2-digit",day:"2-digit"
 }).formatToParts(value);
 const part=(type:Intl.DateTimeFormatPartTypes)=>parts.find(entry=>entry.type===type)?.value||"";
 return part("year")+"-"+part("month")+"-"+part("day");
}
