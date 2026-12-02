from PIL import Image, ImageOps
from pathlib import Path
import numpy as np
import sys
p=Path(sys.argv[1] if len(sys.argv)>1 else '.brand-source');o=Path('assets');o.mkdir(exist_ok=True)
def load(s): return ImageOps.exif_transpose(Image.open(p/s)).convert('RGB')
def save_budget(im,path,fmt,budget):
    for q in range(88,39,-4):
        kw=dict(quality=q,optimize=True)
        if fmt=='WEBP':kw['method']=6
        im.save(path,format=fmt,**kw)
        if path.stat().st_size<budget:return
    raise RuntimeError('asset budget exceeded: '+str(path))
logo=load('GASBOLA-Logo-Utama-3D.jpg');logo.thumbnail((768,768));save_budget(logo,o/'gasbola-logo-utama.webp','WEBP',150000)
icon=load('GASBOLA-App-Icon-Maskable-3D.jpg');crest=icon.crop((270,185,754,710));crest.thumbnail((330,330),Image.Resampling.LANCZOS)
im=Image.new('RGB',(512,512),'#07140E');im.paste(crest,((512-crest.width)//2,(512-crest.height)//2))
for n in (192,512):im.resize((n,n),Image.Resampling.LANCZOS).save(o/f'gasbola-icon-{n}.png',optimize=True)
im.save(o/'gasbola-icon-maskable-512.png',optimize=True)
h=load('GASBOLA-Logo-Horizontal-Header-3D.jpg');h.thumbnail((484,120),Image.Resampling.LANCZOS)
arr=np.asarray(h).astype(float);m=arr.max(2);a=np.clip((m-34)/46,0,1)
Image.fromarray(np.dstack([arr,np.rint(a*255)]).astype('uint8'),'RGBA').save(o/'gasbola-logo-header.png',optimize=True)
og=ImageOps.fit(load('GASBOLA-OG-Share-Banner-16x9.jpg'),(1200,630),method=Image.Resampling.LANCZOS);save_budget(og,o/'gasbola-og-banner.jpg','JPEG',300000)
hero=load('GASBOLA-Hero-Banner-Editorial-16x9.jpg');hero.thumbnail((1440,1440),Image.Resampling.LANCZOS);save_budget(hero,o/'gasbola-hero-banner.webp','WEBP',200000)
for f in sorted(o.glob('gasbola-*')):
    img=Image.open(f);print(f.name,img.size,img.mode,f.stat().st_size)
