import type { Board } from './inventory'
export interface BoardDetail { board:Board; operationalAccess:'available'|'administrator_required'; operational:null|{
registration:{registered:boolean;name:string|null;registeredAt:string|null;organization:{id:string;name:string}|null;legacyRegistrationCount:number};
telemetry:{availability:'available'|'not_reported';observedAt:string|null;freshness:'recent'|'stale'|'not_reported';staleAfterSeconds:number;timestampScope:'merged_snapshot';statusCode:number|null;alarmCode:number|null;alarmCounter:number|null;batteryMillivolts:number|null};
location:{availability:'available'|'no_fix'|'not_reported'|'invalid';latitude:number|null;longitude:number|null;altitudeMeters:number|null;gpsStatus:number|null;fixType:number|null;satellites:number|null;pdop:number|null;hdop:number|null;vdop:number|null;timestampScope:'merged_snapshot'};
history:{availability:'not_stored'};
} }
