import csv,glob,datetime as dt,sys,os
src,out=sys.argv[1],sys.argv[2]
pts={}
for f in glob.glob(os.path.join(src,'*.csv')):
    rows=list(csv.reader(open(f,encoding='utf-8-sig')))
    for r in rows[1:]:
        for k,v in zip(rows[0][4:],r[4:]):
            if v=='': continue
            pts[dt.datetime.strptime(k[:24],'%a %b %d %Y %H:%M:%S')]=int(float(v))
with open(out,'w',newline='') as fh:
    w=csv.writer(fh); w.writerow(['timestamp','tiendas_visibles'])
    for t in sorted(pts): w.writerow([t.strftime('%Y-%m-%d %H:%M:%S'),pts[t]])
print(len(pts))
