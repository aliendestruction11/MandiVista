#!/usr/bin/env python3
"""MandiVista card renderer. Usage: render_card.py spec.json out_dir"""
import json, sys, pathlib, os
from PIL import Image, ImageDraw, ImageFont
GREEN,GOLD,NAVY,SURF,UP,DOWN,MUTED="#0F6B3A","#D4A017","#0B1F3A","#F8FAFC","#22A06B","#EF4444","#64748B"
FONTS=["/usr/share/fonts/truetype/plus-jakarta-sans/PlusJakartaSans-Bold.ttf","/usr/share/fonts/opentype/inter/Inter-Bold.otf","/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]
REG=["/usr/share/fonts/opentype/inter/Inter-Regular.otf","/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]
def font(sz,bold=True):
    for p in (FONTS if bold else REG):
        if os.path.exists(p): return ImageFont.truetype(p,sz)
    return ImageFont.load_default()
def wrap(dr,t,f,w):
    out,line=[],""
    for word in t.split():
        c=(line+" "+word).strip()
        if dr.textlength(c,font=f)<=w: line=c
        else: out.append(line); line=word
    return out+[line] if line else out
def text(dr,xy,t,f,fill,w,gap=14):
    x,y=xy
    for l in wrap(dr,t,f,w):
        dr.text((x,y),l,font=f,fill=fill); y+=f.size+gap
    return y
def render(s,W,H,sources):
    im=Image.new("RGB",(W,H),SURF); dr=ImageDraw.Draw(im); P=80; w=W-2*P
    dr.rectangle([0,0,W,16],fill=GREEN); dr.rectangle([0,16,W,22],fill=GOLD)
    t=s["type"]
    if t=="cover":
        dr.rectangle([0,22,W,H],fill=NAVY)
        dr.text((P,200),s.get("kicker","").upper(),font=font(34),fill=GOLD)
        y=text(dr,(P,280),s["title"],font(78),"#FFFFFF",w,18)
        text(dr,(P,y+30),s.get("subtitle",""),font(38,False),"#CBD5E1",w)
    elif t=="stat":
        dr.text((P,200),s["label"].upper(),font=font(34),fill=MUTED)
        dr.text((P,300),s["value"],font=font(130),fill=NAVY)
        col=UP if s.get("direction")=="up" else DOWN if s.get("direction")=="down" else MUTED
        if s.get("delta"): dr.text((P,470),s["delta"],font=font(64),fill=col)
        text(dr,(P,620),s.get("note",""),font(40,False),NAVY,w)
    elif t=="bars":
        dr.text((P,150),s["title"],font=font(54),fill=NAVY); dr.text((P,230),s.get("unit",""),font=font(32,False),fill=MUTED)
        items=s["items"]; mx=max(v for _,v in items) or 1; y=330; bh=min(110,(H-y-300)//max(len(items),1)-20)
        for k,v in items:
            dr.text((P,y),str(k),font=font(34,False),fill=NAVY)
            bw=int((w)*0.78*v/mx); dr.rectangle([P,y+48,P+bw,y+48+bh-48+30],fill=GREEN)
            dr.text((P+bw+14,y+52),f"{v:g}",font=font(38),fill=NAVY); y+=bh+60
    elif t=="bullets":
        dr.text((P,150),s["title"],font=font(58),fill=NAVY); y=290
        for it in s["items"]:
            dr.ellipse([P,y+14,P+18,y+32],fill=GOLD); y=text(dr,(P+44,y),it,font(40,False),NAVY,w-44)+16
    elif t=="source":
        dr.text((P,150),"Sources",font=font(58),fill=NAVY); y=290
        for it in s["items"]: y=text(dr,(P,y),it,font(32,False),NAVY,w)+14
    dr.text((P,H-120),"MandiVista · Market information, not investment advice",font=font(26,False),fill=MUTED if t!="cover" else "#94A3B8")
    if s.get("source") and t!="source": dr.text((P,H-170),"Source: "+s["source"],font=font(26,False),fill=MUTED if t!="cover" else "#94A3B8")
    return im
spec=json.load(open(sys.argv[1])); out=pathlib.Path(sys.argv[2]); out.mkdir(parents=True,exist_ok=True)
W,H=(1080,1920) if spec.get("format")=="story" else (1080,1350)
for i,s in enumerate(spec["slides"],1):
    p=out/f"{spec.get('name','card')}_{i:02d}.png"; render(s,W,H,None).save(p); print(p)
