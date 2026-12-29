export interface MapLocation {availability:string;latitude:number|null;longitude:number|null;gpsStatus:number|null;fixType:number|null}
export function boardMapUrl(value:MapLocation):string|null {
 const {latitude:lat,longitude:lon}=value
 if(value.availability!=='available'||typeof lat!=='number'||typeof lon!=='number'||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||![1,2,4,5].includes(value.gpsStatus??-1)||![1,3].includes(value.fixType??-1))return null
 const url=new URL('https://www.openstreetmap.org/export/embed.html')
 url.searchParams.set('bbox',[Math.max(-180,lon-.01),Math.max(-90,lat-.01),Math.min(180,lon+.01),Math.min(90,lat+.01)].join(','));url.searchParams.set('layer','mapnik');url.searchParams.set('marker',`${lat},${lon}`);return url.toString()
}
