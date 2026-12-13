/* Bounded server-side reference PNG decoder and metadata-free encoder.
 * Deliberately accepts only non-interlaced 8-bit RGB/RGBA from the browser normalization path.
 * No remote calls, no codec dependency, no acceptance of SVG/APNG or embedded profiles.
 */
const MAX_INPUT=524288,MAX_SIDE=1200,MAX_OUTPUT=2*1024*1024;
const need=v=>{if(!v)throw Error('JERSEY_REFERENCE_DENIED')};
const sig=Uint8Array.of(137,80,78,71,13,10,26,10);
const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let b=0;b<8;b++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
const crc=bytes=>{let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0};
const join=parts=>{const b=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let i=0;for(const p of parts){b.set(p,i);i+=p.length}return b};
const chunk=(type,data)=>{const b=new Uint8Array(12+data.length),v=new DataView(b.buffer);v.setUint32(0,data.length);b.set(new TextEncoder().encode(type),4);b.set(data,8);v.setUint32(8+data.length,crc(b.subarray(4,8+data.length)));return b};
async function streamBytes(stream,max){const r=stream.getReader(),parts=[];let size=0;try{while(true){const {done,value}=await r.read();if(done)break;size+=value.byteLength;need(size<=max);parts.push(value)}}finally{await r.cancel().catch(()=>{});r.releaseLock()}return join(parts)}
function paeth(a,b,c){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c}
export async function sanitizeJerseyPng(bytes){
 try{
  need(bytes instanceof Uint8Array&&bytes.length>=45&&bytes.length<=MAX_INPUT&&sig.every((v,i)=>bytes[i]===v));
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let pos=8,header=null,width=0,height=0,bpp=0,end=false,started=false,idatEnded=false;const compressed=[];
  while(pos<bytes.length){
   need(pos+12<=bytes.length);const n=v.getUint32(pos);need(n<=bytes.length-pos-12);
   const t=String.fromCharCode(...bytes.subarray(pos+4,pos+8)),data=bytes.subarray(pos+8,pos+8+n);need(/^[A-Za-z]{4}$/.test(t)&&t[2]===t[2].toUpperCase()&&v.getUint32(pos+8+n)===crc(bytes.subarray(pos+4,pos+8+n)));
   if(!header){need(t==='IHDR'&&n===13);header=new Uint8Array(data);width=v.getUint32(pos+8);height=v.getUint32(pos+12);need(width>=1&&height>=1&&width<=MAX_SIDE&&height<=MAX_SIDE&&data[8]===8&&[2,6].includes(data[9])&&data[10]===0&&data[11]===0&&data[12]===0);bpp=data[9]===2?3:4}
   else if(t==='IDAT'){need(!idatEnded);started=true;compressed.push(data)}
   else if(t==='IEND'){need(started&&n===0&&pos+12===bytes.length);end=true;break}
   else {need(t!=='IHDR'&&t!=='PLTE'&&!['acTL','fcTL','fdAT','tRNS'].includes(t)&&t[0]===t[0].toLowerCase());if(started)idatEnded=true}
   pos+=n+12;
  }
  need(end&&compressed.length>0);
  const stride=width*bpp,rowSize=stride+1,expected=rowSize*height;
  const inflated=await streamBytes(new Blob(compressed).stream().pipeThrough(new DecompressionStream('deflate')),expected);need(inflated.length===expected);
  // Decode every scanline, validate filter bytes; re-encode with deterministic Sub filter.
  const out=new Uint8Array(expected),previous=new Uint8Array(stride),current=new Uint8Array(stride);
  for(let y=0;y<height;y++){
   const off=y*rowSize,filter=inflated[off];need(filter<=4);out[off]=1;
   for(let x=0;x<stride;x++){const a=x>=bpp?current[x-bpp]:0,b=previous[x],c=x>=bpp?previous[x-bpp]:0;const delta=filter===0?0:filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):paeth(a,b,c);current[x]=(inflated[off+1+x]+delta)&255;out[off+1+x]=(current[x]-a)&255}
   previous.set(current);
  }
  const clean=await streamBytes(new Blob([out]).stream().pipeThrough(new CompressionStream('deflate')),MAX_OUTPUT-57);
  const sanitized=join([sig,chunk('IHDR',header),chunk('IDAT',clean),chunk('IEND',new Uint8Array())]);need(sanitized.length<=MAX_OUTPUT);
  return {bytes:sanitized,width,height};
 }catch{throw Error('JERSEY_REFERENCE_DENIED')}
}
