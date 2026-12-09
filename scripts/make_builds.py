import json,re,sys
from collections import Counter
from PIL import Image
SRC=sys.argv[1]
d=json.load(open(SRC))
yw=json.load(open('yw.json'))['data']['items']; yr=json.load(open('yr.json'))['data']['items']
roster={x['name']:x for x in json.load(open('assets/roster4.json'))}
k=lambda s:re.sub(r'[^a-z0-9]','',s.lower())
wn={k(v['name']):v for v in yw.values()}; rn={k(v['name']):v for v in yr.values()}
rk={k(n):n for n in roster}
def rname(key):
    return 'Traveler (Aether)' if key.startswith('Traveler') else rk.get(k(key))
SLOTS=['flower','plume','sands','goblet','circlet']; SUF={'flower':4,'plume':2,'sands':5,'goblet':1,'circlet':3}
ew=sorted({w['key'] for w in d['weapons'] if w['location']}); widx={w:i for i,w in enumerate(ew)}
sets=sorted({a['setKey'] for a in d['artifacts'] if a['location']})
ridx={}; rfiles=[]
for s in sets:
    base=rn[k(s)]['icon'].rsplit('_',1)[0]
    for sl in SLOTS: ridx[(s,sl)]=len(rfiles); rfiles.append('bicons/%s_%d.png'%(base,SUF[sl]))
STAT={'hp':'HP','hp_':'HP%','atk':'ATK','atk_':'ATK%','def':'DEF','def_':'DEF%','eleMas':'EM','enerRech_':'ER','critRate_':'CRIT Rate','critDMG_':'CRIT DMG','heal_':'Healing','physical_dmg_':'Physical DMG','pyro_dmg_':'Pyro DMG','hydro_dmg_':'Hydro DMG','electro_dmg_':'Electro DMG','cryo_dmg_':'Cryo DMG','dendro_dmg_':'Dendro DMG','anemo_dmg_':'Anemo DMG','geo_dmg_':'Geo DMG'}
wl={w['location']:w for w in d['weapons'] if w['location']}
al={}
for a in d['artifacts']:
    if a['location']: al.setdefault(a['location'],[]).append(a)
out=[]
for key,c in ((c['key'],c) for c in d['characters']):
    n=rname(key)
    if not n: continue
    lk='Traveler' if key.startswith('Traveler') else key
    w=wl.get(lk); arts=sorted(al.get(lk,[]),key=lambda a:SLOTS.index(a['slotKey']))
    cr=sum(s['value'] for a in arts for s in a['substats'] if s['key']=='critRate_'); cd=sum(s['value'] for a in arts for s in a['substats'] if s['key']=='critDMG_')
    sc=Counter(a['setKey'] for a in arts)
    out.append(dict(name=n,level=c['level'],ascension=c['ascension'],constellation=c['constellation'],auto=c['talent']['auto'],skill=c['talent']['skill'],burst=c['talent']['burst'],
      weapon=wn[k(w['key'])]['name'] if w else None,weaponIcon=widx[w['key']] if w else None,weaponLevel=w['level'] if w else None,weaponRefine=w['refinement'] if w else None,weaponRarity=wn[k(w['key'])]['rank'] if w else None,
      sets=[dict(name=rn[k(s)]['name'],n=v,icon=ridx[(s,'flower')]) for s,v in sc.most_common()],
      arts=[dict(slot=a['slotKey'],set=rn[k(a['setKey'])]['name'],icon=ridx[(a['setKey'],a['slotKey'])],main=STAT[a['mainStatKey']],level=a['level'],rarity=a['rarity'],subs=[[STAT[s['key']],s['value']] for s in a['substats']]) for a in arts],
      pieces=len(arts),critRate=round(cr,1),critDmg=round(cd,1),cv=round(2*cr+cd,1),rolls=sum(a['totalRolls'] for a in arts)))
json.dump(out,open('assets/builds.json','w'),indent=0)
print(len(out),[r['name'] for r in out if r['weapon'] is None],sum(1 for r in out if r['pieces']==5))
