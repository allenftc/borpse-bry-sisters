import re,base64,sys,os,json,struct,glob
out=sys.argv[2]; os.makedirs(out,exist_ok=True)
for f in glob.glob(sys.argv[1]):
    t=open(f).read(); m=max(re.findall(r'["\'`]([A-Za-z0-9+/=]{1000,})',t),key=len,default=None)
    if not m: m=max(re.findall(r'base64,([A-Za-z0-9+/=]{100,})',t),key=len,default=None)
    if not m: print('no',f); continue
    b=base64.b64decode(m+'='*(-len(m)%4)); n=os.path.basename(f)[:-3]
    open(f'{out}/{n}','wb').write(b) 
    if b[:4]==b'glTF':
        l=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+l]); bo=20+l+8
        print(n,[i.get('mimeType') for i in j.get('images',[])],json.dumps(j.get('materials'))[:400], j.get('extensionsUsed'))
        for k,i in enumerate(j.get('images',[])):
            bv=j['bufferViews'][i['bufferView']]; o=bo+bv.get('byteOffset',0)
            open(f'{out}/{n}_{k}.'+i['mimeType'].split('/')[1],'wb').write(b[o:o+bv['byteLength']])
