#!/usr/bin/env python3
"""Our own icons: things the games need that Tabler doesn't have, drawn on the same 24 px grid with the same 2 px round line.

  pip install skia-pathops svgelements
  python3 libs/icons/own.py && node libs/icons/own.mjs      (own.json, and from that the set: outline/, filled/, all.js, meta.json)

Only lines are drawn here; the filled version is worked out from them. body: closed shapes, line: open strokes,
cut: details inside a body, which the filled version leaves out, extra: small closed shapes on top."""
import json, os, re
import pathops
from pathops import Path as PP, PathOp, LineCap, LineJoin, PathVerb
from svgelements import Path as SP, Move, Line, CubicBezier, Arc, Close

D = {
 'spear': dict(body=["M21 3c-4.200 .4 -7 2 -8 5l3 3c3 -1 4.600 -3.800 5 -8z"], line=["M14.500 9.500l-11.500 11.500", "M9.500 11.500l3 3"], tags="weapon lance javelin hunt survival", cat="Games"),
 'harpoon': dict(body=["M21 3l-7.300 1.800l2.500 1.800l1.200 1.200l1.800 2.500z"], line=["M16.500 7.500l-13.500 13.500", "M11 8.500v4.500h4.500", "M8.500 15.500c.5 3.500 4 1 5.800 2.500s.7 3 3.200 3"], tags="weapon spear whale fishing barb", cat="Games"),
 'cloth': dict(body=["M6.500 4h11.500a3 4 0 0 1 3 4v11.500c-1.400 1.300 -2.700 1.300 -4 0s-2.600 -1.300 -4 0c-1 1 -2 1.200 -3 .6v-12.100z", "M3 8a3.500 4 0 1 0 7 0a3.500 4 0 1 0 -7 0z"], cut=["M6.500 8v.01", "M13.700 8v.01", "M17.300 10v.01", "M13.700 12v.01", "M17.300 14v.01", "M13.700 16v.01"], tags="fabric textile linen rag blanket roll craft", cat="Games"),
 'fiber': dict(body=["M9.500 10.500c-.2 -3 -2 -4.200 -3 -7.500c1.300 0 2.500 .6 3.300 1.700c.4 -1 1.200 -1.700 2.200 -2.200c1 .5 1.800 1.200 2.200 2.200c.8 -1.100 2 -1.700 3.300 -1.700c-1 3.300 -2.800 4.500 -3 7.500z", "M9.500 14c-.3 2.700 -1.800 4 -2.700 7h10.400c-.9 -3 -2.400 -4.300 -2.700 -7z", "M8.500 10.500h7v3.500h-7z"], cut=["M12 6.500v3.500", "M12 14.500v6"], tags="reed grass straw rope bundle sheaf craft", cat="Nature"),
 'rocks': dict(body=["M3 17.500l1.500 -6.500l4.500 -4l5 2.500l1.500 8l-1.500 2.500h-9z", "M15 11.500l3 -.5l3 4.500l-1 4.500h-6"], cut=["M9 7l1 5.500l-2.500 7.500", "M10 12.500l5 3"], tags="stone boulder rubble mine", cat="Nature"),
 'scrap-metal': dict(body=["M3.500 9l7 -5l10 2.500l-1.500 7.500l-5.500 1.500l-2.500 5l-7 -3z"], cut=["M10.500 4l1.500 7l-1 9.500", "M7.500 11v.01", "M7.500 15v.01", "M16 9.500v.01"], tags="metal plate junk rust salvage", cat="Games"),
 'ingot': dict(body=["M3 15.500l2.300 -6l10.200 -4l5.500 2.500l-1 6l-10 5z"], cut=["M5.300 9.500l5.700 3l10 -4.500", "M11 12.500l-1 6.500"], tags="steel gold bar metal iron", cat="Games"),
 'scallop': dict(body=["M9.500 20l-6 -6.500c-1.200 -5 3 -9.500 8.500 -9.500s9.700 4.500 8.500 9.500l-6 6.500z"], cut=["M12 20v-11", "M10.500 20l-3 -9.500", "M13.500 20l3 -9.500"], tags="shell sea beach clam armor", cat="Nature"),
 'glow-gland': dict(body=["M12 8c3 3 5 5.200 5 8a5 5 0 0 1 -10 0c0 -2.800 2 -5 5 -8z"], cut=["M10.300 15.800a1.800 1.800 0 0 0 1.800 1.800"], line=["M12 8c0 -2.500 1 -4 3.500 -4.500", "M3 11.500l1.500 .7", "M21 11.500l-1.500 .7", "M3.300 18.500l1.500 -.5", "M20.700 18.500l-1.500 -.5"], tags="glow slime organ drop light monster", cat="Games"),
 'oil-can': dict(body=["M4 13h10v6a2 2 0 0 1 -2 2h-6a2 2 0 0 1 -2 -2z", "M6 13l1.500 -5h3l1.500 5"], line=["M14 16l6 -10", "M8 5h2", "M9 5v3"], drop=1, extra=["M20.800 10.500c.7 .9 1 1.500 1 2a1 1 0 0 1 -2 0c0 -.5 .3 -1.100 1 -2z"], tags="lamp fuel petrol grease", cat="Games"),
 'coconut': dict(body=["M3 9.500c0 6.500 4 10.500 9 10.500s9 -4 9 -10.500", "M3 9.500c0 -2.500 4 -4.500 9 -4.500s9 2 9 4.500s-4 4.500 -9 4.500s-9 -2 -9 -4.500z"], cut=["M9.500 9.500h5"], tags="fruit tropical palm drink", cat="Food"),
 'skewer': dict(body=["M10.200 9.700l4.100 4.100l-3.200 3.200a1.500 1.500 0 0 1 -2.100 0l-2 -2a1.500 1.500 0 0 1 0 -2.100z", "M16.500 3.900a1.500 1.500 0 0 0 -2.100 0l-2 2a1.500 1.500 0 0 0 0 2.100l3.600 3.600a1.500 1.500 0 0 0 2.100 0l2 -2a1.500 1.500 0 0 0 0 -2.100z"], line=["M7.500 16.500l-4.500 4.500", "M19 5l2 -2"], tags="meat kebab cooked grill food", cat="Food"),
 'tin-can': dict(body=["M5.500 6.500c0 -1.700 2.900 -3 6.500 -3s6.500 1.300 6.500 3v11c0 1.700 -2.900 3 -6.500 3s-6.500 -1.300 -6.500 -3z"], cut=["M5.500 6.500c0 1.700 2.900 3 6.500 3s6.500 -1.300 6.500 -3", "M5.500 14.500c0 1.700 2.900 3 6.500 3s6.500 -1.300 6.500 -3"], tags="food canned soup beans preserve", cat="Food"),
 'crowbar': dict(line=["M3.500 20.500l11.300 -11.300c1.600 -1.600 .9 -3.100 2 -4.600c1.200 -1.600 3.300 -1.300 4.200 .2", "M17.800 10l1.700 -1.200", "M3 17.500l3.500 3.500"], body=[], tags="tool pry lever break open", cat="Games"),
 'blowtorch': dict(body=["M5 12a2 2 0 0 1 2 -2h3a2 2 0 0 1 2 2v7a2 2 0 0 1 -2 2h-3a2 2 0 0 1 -2 -2z", "M15.500 6.500c1 -2.300 3.300 -2.300 6 0c-2.700 2.300 -5 2.300 -6 0z"], line=["M8.500 10v-3.500h3.500", "M5 6.500h3.500"], cut=["M5 15.500h7"], tags="weld cut torch gas tool", cat="Games"),
 'flare-stick': dict(body=["M13 8.500l2.500 2.500l-9.300 9.300a1.750 1.750 0 0 1 -2.500 -2.500z"], cut=["M9.500 12l2.500 2.500"], line=["M17.500 6.500l3 -3", "M14 4.500v-1.500", "M19.500 10h1.500", "M18 13l1 1", "M11 6l-1 -1"], tags="signal light spark distress firework", cat="Games"),
 'fire-bottle': dict(body=["M10 10h4v2.500l2.500 3v3.500a2 2 0 0 1 -2 2h-5a2 2 0 0 1 -2 -2v-3.500l2.500 -3z", "M12 10c-2.700 -1.200 -2.800 -3.600 -.7 -7c.5 1.500 1.700 1.700 2.200 2.900c.7 1.700 0 3.300 -1.500 4.100z"], cut=["M7.500 16.500h9"], tags="molotov fire throw burn", cat="Games"),
 'armor': dict(body=["M8 3c.3 2.500 1.800 4 4 4s3.700 -1.500 4 -4l4 2.500l-1 6c.8 3 .5 6 -1 8.500c-4 1.400 -8 1.400 -12 0c-1.500 -2.500 -1.800 -5.500 -1 -8.500l-1 -6z"], cut=["M5.500 12c4 1.700 9 1.700 13 0", "M5.500 16c4 1.700 9 1.700 13 0"], tags="vest breastplate protection knight", cat="Games"),
 'lantern': dict(body=["M8 10h8l1 8h-10z", "M6.500 18h11v3h-11z", "M8.500 7h7l.5 3h-8z"], cut=["M12 12.500c1 1.100 1.300 1.700 1.300 2.300a1.300 1.300 0 0 1 -2.600 0c0 -.6 .3 -1.200 1.300 -2.300z"], line=["M9 7a3 3.500 0 0 1 6 0"], tags="light lamp camp night", cat="Games"),
 'workbench': dict(body=["M2.500 10h19v3.500h-19z"], line=["M5 13.500v7.500", "M19 13.500v7.500", "M5 18h14", "M8 10v-5", "M5.500 5h5", "M14.500 10v-2.500h4v2.500"], tags="table craft tools build", cat="Games"),
 'anvil': dict(body=["M8 6h13v2c-3 .3 -5 1.600 -5.500 4h-3c0 2.500 1 4 3.500 5v2h-10v-2c2.500 -1 3.500 -2.500 3.500 -5c-3.500 0 -6 -2 -6.500 -5h5z"], tags="forge smith metal craft", cat="Games"),
 'crab-pot': dict(body=["M6.500 9h11l2.500 11h-16z"], cut=["M10 9l-1 11", "M14 9l1 11", "M5.300 14.500h13.400"], line=["M12 9v-2", "M12 7c-3 0 -2 -3.500 .5 -3.500s3.500 -.5 4.500 -1"], tags="trap fishing cage lobster", cat="Games"),
 'lamp-post': dict(body=["M13.500 9h7l-1.500 5h-4z"], line=["M6 21v-13a4 4 0 0 1 4 -4h4a3 3 0 0 1 3 3v2", "M3.500 21h5", "M14 17.500l-.7 1", "M17 18v1.200", "M20 17.500l.7 1"], tags="street light lantern glow", cat="Buildings"),
 'planks': dict(body=["M7 7h14l-4 7.500h-14z"], cut=["M5 10.700h14"], line=["M3 14.500v4.500", "M17 14.500v4.500", "M21 7v5"], tags="floor wood platform deck build", cat="Buildings"),
 'plank-wall': dict(body=["M4 4h16v16h-16z"], cut=["M4 9.300h16", "M4 14.700h16", "M7.500 6.700v.01", "M16.500 6.700v.01", "M7.500 12v.01", "M16.500 12v.01", "M7.500 17.300v.01", "M16.500 17.300v.01"], tags="wood wall build fort", cat="Buildings"),
 'plank-slit': dict(body=["M4 4h16v5h-16z", "M4 14h16v6h-16z"], cut=["M4 17h16"], line=["M6 9v5", "M18 9v5"], tags="wood wall window arrow slit fort", cat="Buildings"),
 'steel-wall': dict(body=["M4 4h16v16h-16z"], cut=["M12 4v16", "M7.500 7.500v.01", "M7.500 16.500v.01", "M16.500 7.500v.01", "M16.500 16.500v.01", "M8 12v.01", "M16 12v.01"], tags="metal wall build fort rivets", cat="Buildings"),
 'steel-plate': dict(body=["M12 2.500l8 3.500v7c0 4.500 -3 7 -8 8.500c-5 -1.500 -8 -4 -8 -8.500v-7z"], cut=["M8 9v.01", "M16 9v.01", "M12 6.500v.01", "M12 17.500v.01", "M9.500 14l5 -3.500"], tags="reinforce armour metal upgrade shield", cat="Games"),
 'spikes': dict(body=["M3 20l3 -13l3 13z", "M9 20l3 -16l3 16z", "M15 20l3 -13l3 13z"], line=["M2.500 20h19"], tags="trap defence stakes palisade", cat="Games"),
 'ballista': dict(body=["M10.500 7h3v9h-3z"], line=["M12 7v-4", "M10 4.700l2 -2l2 2", "M3.500 11.500c1.500 -4 5 -4.500 8.500 -4.500s7 .5 8.500 4.500", "M3.500 11.500l7 2", "M20.500 11.500l-7 2", "M12 16l-4 5", "M12 16l4 5"], tags="crossbow siege turret defence", cat="Games"),
 'fresnel-lens': dict(body=["M8.500 3h7c2.700 5.500 2.700 12.500 0 18h-7c-2.700 -5.500 -2.700 -12.500 0 -18z"], cut=["M7.200 7.500h9.600", "M6.700 12h10.600", "M7.200 16.500h9.600"], line=["M20.500 7.500l1 -.4", "M20.500 16.500l1 .4", "M3.500 7.500l-1 -.4", "M3.500 16.500l-1 .4"], tags="lighthouse glass light optics", cat="Games"),
 'hand-pump': dict(body=["M9 21v-11a3 3 0 0 1 6 0v11z"], line=["M6 21h12", "M15 11h3a2 2 0 0 1 2 2v2", "M12 7v-3l-8.500 3.500"], tags="water oil well", cat="Games"),
 'searchlight': dict(body=["M6 9.500l8.500 -5.500l4.500 8l-9 4.500c-2.500 .5 -5.500 -4.500 -4 -7z"], cut=["M12 5.600l4.500 8"], line=["M11.500 16l-1.500 5", "M6.500 21h8", "M19.500 4l1.500 -1", "M21.500 8.500h.01"], tags="spotlight lamp arc beam", cat="Games"),
 'satchel': dict(body=["M3 9h18v8a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3z"], cut=["M3 9c.5 4 3.500 5.500 9 5.500s8.500 -1.500 9 -5.500", "M12 13.500v3"], line=["M7 9v-1a4 4 0 0 1 4 -4h2a4 4 0 0 1 4 4v1"], tags="bag pouch carry inventory", cat="Games"),
 'coat': dict(body=["M9 3l-5 3v8h3v7h10v-7h3v-8l-5 -3c-.4 1.600 -1.500 2.400 -3 2.400s-2.600 -.8 -3 -2.400z"], cut=["M12 5.500v15.500", "M9.300 11v.01", "M9.300 15v.01"], tags="jacket clothes warm winter", cat="Games"),
}
def P(d):
    p=PP()
    for s in SP(d):
        if isinstance(s,Move): p.moveTo(s.end.x,s.end.y)
        elif isinstance(s,Close): p.close()
        elif isinstance(s,Line): p.lineTo(s.end.x,s.end.y)
        elif isinstance(s,CubicBezier): p.cubicTo(s.control1.x,s.control1.y,s.control2.x,s.control2.y,s.end.x,s.end.y)
        elif isinstance(s,Arc):
            for c in s.as_cubic_curves(): p.cubicTo(c.control1.x,c.control1.y,c.control2.x,c.control2.y,c.end.x,c.end.y)
    return p
K=64.   # work in big units: the path maths is exact to about 1/16
def big(p,k): return p.transform(k,0,0,k,0,0)
def stroke(d,w=2):
    p=big(P(d),K); p.stroke(w*K,LineCap.ROUND_CAP,LineJoin.ROUND_JOIN,4); p.convertConicsToQuads(); p.simplify(fix_winding=True); return p
def fill(d): p=big(P(d),K); p.simplify(fix_winding=True); return p
def U(a,b): return b if a is None else pathops.op(a,b,PathOp.UNION)
n=lambda v: (('%.2f'%v).rstrip('0').rstrip('.') if abs(v)>=.005 else '0')
def out(p):
    p=PP(p); p.convertConicsToQuads(); p=big(p,1/K); s=''
    for v,pts in p:
        c=' '.join(n(z) for a in pts for z in a)
        s+={PathVerb.MOVE:'M',PathVerb.LINE:'L',PathVerb.QUAD:'Q',PathVerb.CUBIC:'C',PathVerb.CLOSE:'Z'}[v]+c
    return s
own={}
for k,v in D.items():
    body=v.get('body',[]); line=v.get('line',[]); cut=v.get('cut',[]); ex=v.get('extra',[]); o=body+line+cut+ex; f=None
    for d in body+ex: f=U(f,fill(d)); f=U(f,stroke(d))
    for d in line: f=U(f,stroke(d))
    for d in cut: f=pathops.op(f,stroke(d,1.7 if not re.search(r'[vh]\.01',d) else 2),PathOp.DIFFERENCE)
    own[k]={'c':v['cat'],'t':v['tags'].split(),'o':o,'f':[out(f)]}
json.dump(own, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'own.json'), 'w'), indent=0); print(len(own), 'icons -> own.json')
