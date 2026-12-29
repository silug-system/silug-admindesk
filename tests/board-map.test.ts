import assert from 'node:assert/strict'
import test from 'node:test'
import { boardMapUrl } from '../app/lib/board-map.ts'
test('map uses only finite bounded coordinates with an available valid GPS fix, including legitimate zero',()=>{
 const valid={availability:'available',latitude:0,longitude:0,gpsStatus:1,fixType:3}
 assert.match(boardMapUrl(valid)!,/openstreetmap/)
 for(const patch of [{latitude:NaN},{longitude:Infinity},{latitude:91},{longitude:-181},{gpsStatus:0},{fixType:0},{availability:'no_fix'},{latitude:null}])assert.equal(boardMapUrl({...valid,...patch}),null)
 const url=new URL(boardMapUrl({...valid,latitude:90,longitude:180})!);assert.equal(url.searchParams.get('marker'),'90,180');assert.equal(url.searchParams.has('moduleId'),false)
})
