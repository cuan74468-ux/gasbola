'use strict';
const {deflateSync}=require('node:zlib');
const sig=Buffer.from([137,80,78,71,13,10,26,10]);
function chunk(t,body){const b=Buffer.alloc(12+body.length);b.writeUInt32BE(body.length,0);b.write(t,4,'ascii');body.copy(b,8);let c=0xffffffff;for(const x of b.subarray(4,8+body.length)){c^=x;for(let i=0;i<8;i++)c=c&1?(c>>>1)^0xedb88320:c>>>1}b.writeUInt32BE((c^0xffffffff)>>>0,8+body.length);return b}
function makePng(pixel=33,{filter=0,meta=false,width=1,height=1,raw=null}={}){const h=Buffer.alloc(13);h.writeUInt32BE(width,0);h.writeUInt32BE(height,4);h[8]=8;h[9]=6;return Buffer.concat([sig,chunk('IHDR',h),...(meta?[chunk('tEXt',Buffer.from('secret\0hidden'))]:[]),chunk('IDAT',deflateSync(raw||Buffer.from([filter,pixel,100,150,255]))),chunk('IEND',Buffer.alloc(0))])}
module.exports={makePng,chunk};
