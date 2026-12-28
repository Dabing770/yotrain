"""
Where the exercises of Stewart's Calculus: Early Transcendentals (7th edition) stand in the reader's own PDF.

    python scripts/calculus-places.py "path/to/the book.pdf"        (needs PyMuPDF and NumPy; under a minute)

The book is under copyright. So nothing of it is in this repository or on the site: this script writes only numbers,
the page and the corners of every exercise, of the instruction it stands under and of its answer at the back
(points from the upper left corner), to scripts/calculus-places.json. The site cuts the exercises out of the PDF
that the reader has chosen on their own device. Next: node scripts/build-calculus.mjs

An exercise begins at its bold number and ends at the next one, at the next "5-10" instruction or at the blue line
that closes such a group. Between two of them the cut goes through the empty strip, found in a picture of the page.
At the end the script checks that the numbers of every set run from 1 without a gap and that nothing printed
between the first and the last exercise is left out.
"""
import json, os, re, sys, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np
import pymupdf

K = 2  # pixels per point
FRONT = 26  # pages before the printed page 1
B = 'UniversLTStd-BoldCn'
PDF = sys.argv[1] if len(sys.argv) > 1 else os.environ.get('CALCULUS_PDF', '')

def contents(r):
    """spans, lines and pictures of the pages r"""
    d = pymupdf.open(PDF); out = {}
    for i in r:
        pg = d[i]; sp = []
        for b in pg.get_text('dict')['blocks']:
            for l in b.get('lines', []):
                for s in l['spans']:
                    if s['text'].strip(): sp.append(dict(k='t', b=tuple(s['bbox']), t=s['text'], f=s['font'], z=round(s['size'], 1), c=s['color'], o=tuple(s['origin'])))
        for g in pg.get_drawings(): sp.append(dict(k='d', b=tuple(g['rect']), c=g.get('color'), fl=g.get('fill')))
        for im in pg.get_image_info(): sp.append(dict(k='img', b=tuple(im['bbox'])))
        out[i + 1] = sp
    return out

# ------------------------------------------------------------------ the exercises
def lines(sp):
    """neighbouring spans on one baseline and in one font: a label may come in pieces"""
    out=[]
    for s in sorted([s for s in sp if s['k']=='t' and ('Bold' in s['f'])],key=lambda s:(round(s['o'][1]),s['b'][0])):
        l=out[-1] if out else None
        if l and l['z']==s['z'] and l['c']==s['c'] and abs(l['o'][1]-s['o'][1])<1 and -1<s['b'][0]-l['b'][2]<(9 if re.fullmatch(r'\d',l['t'].strip()) and re.fullmatch(r'\d\.',s['t'].strip()) else 4): l['t']+=s['t'];l['b']=(*l['b'][:2],s['b'][2],max(l['b'][3],s['b'][3]))
        else: out.append(dict(s))
    return out
def headings(C):
    H=[]
    for p in range(35,1261):
        for s in lines(C[p]):
            t=s['t'].strip(' ;');z=s['z']
            if not re.search('[A-Za-z]{2}',t): continue
            if z==12 and s['f']==B and s['c']!=0xfff0d0: H.append((p,s['b'][1],'project' if s['c']==0x66c18c else 'h',t))
            elif z==11 and s['f']==B and t in('Concept Check','True-False Quiz','Exercises'): H.append((p,s['b'][1],'sub',t))
            elif z in(18,30) and s['f']==B: H.append((p,s['b'][1],'banner',t))
            elif z==10 and t=='Problems' and s['f']==B and p in(106,196,295,382,446,560,807): H.append((p,s['b'][1],'probs',t))
    return sorted(H)

def make_sets(C):
    H=headings(C);sets=[];ch=0;sec=0;code='';title='';secpage=0;app=False
    for i,(p,y,k,t) in enumerate(H):
        end=next(((q,yy,kk) for q,yy,kk,tt in H[i+1:] if (q,yy)!=(p,y) and not (kk=='probs')),(1261,45,'h'))
        t=t.replace('\ufb01','fi').replace('\ufb02','fl').replace('Def ined','Defined')
        def add(kind,code,name,page): sets.append(dict(kind=kind,ch=ch,code=code,title=name,theory=page,p0=p,y0=y,p1=end[0],y1=end[1],ek=end[2]))
        if k=='banner':
            if t=='Problems Plus' or t.startswith('Principles'):
                pr=[h for h in H if h[2]=='probs' and p<=h[0]<=end[0]]
                sets.append(dict(kind='plus',ch=ch,code=f'{ch}+',title=t,theory=p-FRONT,p0=pr[0][0] if pr else p,y0=pr[0][1]-18 if pr else 45,p1=end[0],y1=end[1],ek=end[2]))
            elif C[p] and any(s['k']=='t' and s['z']==60 for s in C[p]) or t=='Appendixes':
                if t=='Appendixes':app=True;ch=18;sec=0
                elif not H[i-1][2]=='banner' or H[i-1][0]!=p: ch+=1;sec=0
        elif k=='h':
            if t=='Exercises': add('sec',code,title,secpage)
            elif t=='Review': title='Review'
            elif t in('Calculators',): pass
            else:
                if app: code='ABCDEFGH'[sec]
                sec+=1
                if not app: code=f'{ch}.{sec}'
                title=t+(' and Calculators' if t=='Graphing with Calculus' else '');secpage=p-FRONT
        elif k=='sub': add({'C':'check','T':'quiz','E':'review'}[t[0]],f'{ch}'+{'C':'C','T':'T','E':'R'}[t[0]],t,None)
    return sets
NUM=re.compile(r'^(\d+)\.$');RNG=re.compile(r'^(\d+)\s*[–-]\s*(\d+)$')
def page_info(sp,p,top0=560):
    """number labels, ranges, rules, icons, bottom of the text"""
    L=lines(sp);nums=[];rng=[]
    for s in L:
        t=s['t'].strip()
        if not 8<=s['z']<=9: continue
        m=re.match(r'^(\d+)(\.|$)',t) if s['z']==8.5 or '.' in t else None
        if m and ('BoldC' in s['f']) and s['c']!=0xaeef: nums.append((int(m[1]),s['b'][0],s['b'][1],s['b'][3],s['c']==0xec008c))
        m=RNG.match(t)
        if m and s['c']==0xaeef: rng.append((int(m[1]),int(m[2]),s['b'][0],s['b'][1],s['b'][3]))
    cyan=lambda d:d['c'] and d['c'][0]<.1 and d['c'][2]>.9
    rules=[(*d['b'],bool(cyan(d) and d['b'][2]-d['b'][0]<300)) for d in sp if d['k']=='d' and d['b'][3]-d['b'][1]<2 and d['b'][2]-d['b'][0]>(200 if cyan(d) else 470)]
    foot=[s for s in sp if s['k']=='t' and s['b'][1]>top0 and s['z']==8 and re.search('Homework Hints avail|calculator or computer req|algebra system req',s['t'])]
    bottom=684
    if foot:
        fy=min(s['b'][1] for s in foot)
        beige=any(d['k']=='d' and d.get('fl') and d['fl'][2]<.95 and d['fl'][0]>.95 and d['b'][3]-d['b'][1]>8 and abs(d['b'][1]-fy)<14 for d in sp)
        bottom=fy-(5 if beige else 13)
    return nums,rng,rules,bottom
def exercises_of(a):
    """all exercises of one set"""
    st,pages=a
    d=pymupdf.open(PDF);out={'items':{},'leads':[],'warn':[],'intro':[]}
    single=st['kind']=='plus'
    seq=[];figures=[]  # the columns in reading order; figures in the margin
    def trim(reg,x0,y0,x1,y1):
        a=reg['ink'][int(y0*K):int(round(y1*K)),int(x0*K):int(round(x1*K))]
        ys=np.flatnonzero(a.any(1));xs=np.flatnonzero(a.any(0))
        if len(ys)<3 or len(xs)<3: return None
        return [reg['p'],round(max(0,x0+xs[0]/K-2),1),round(y0+ys[0]/K-1.5,1),round(x0+xs[-1]/K+2.5,1),round(y0+ys[-1]/K+2,1)]
    want0=1
    lastp=st['p1'] if st['y1']>52 and not(single and st['ek']=='banner') else st['p1']-1
    for p in range(st['p0'],lastp+1):
        sp=pages[p];nums,rng,rules,bottom=page_info(sp,p,st['y0'] if p==st['p0'] else 45)
        if single: bottom=min(bottom,675)
        top=max(45,st['y0'])+(0 if single else 19) if p==st['p0'] else 45
        if st['kind'] in('check','quiz','review') and p==st['p0']: top=st['y0']+14
        if p==st['p1']: bottom=min(bottom,st['y1']-(14 if st['ek']=='project' else 9 if st['ek']=='h' else 4))
        even=p%2==0;off=0 if even else 36
        pix=d[p-1].get_pixmap(matrix=pymupdf.Matrix(K,K),colorspace=pymupdf.csGRAY);ink=np.frombuffer(pix.samples,np.uint8).reshape(pix.h,pix.stride)[:,:pix.w]<236
        ink=ink.copy()
        for r in rules:
            if r[2]-r[0]>200: ink[int((r[1]-1)*K):int((r[3]+1)*K)+1,int((r[0]-1)*K):int((r[2]+1)*K)+1]=False
        beside=[]
        if single:
            blank=lambda b:ink.__setitem__((slice(int((b[1]-1)*K),int((b[3]+1)*K)),slice(int((b[0]-1)*K),int((b[2]+1)*K))),False)
            left=min([n[1] for n in nums if n[1]>160+off and n[2]>=top],default=190+off)-19
            for q in sp:
                # the page number with its line, and the label "Problems"
                if q['b'][1]>650 and q['b'][3]-q['b'][1]<14 and (q['k']=='d' and q['b'][2]-q['b'][0]<80 or q['k']=='t' and q['z']==9.5): blank(q['b'])
                if q['k']=='d' and q['b'][2]<left+12 and q['b'][2]-q['b'][0]>120 and q['b'][3]-q['b'][1]<16 and q.get('fl'): blank(q['b'])
            # the figures in the margin, each above its caption
            y=45
            for q in sorted((q for q in lines(sp) if re.search(r'PROBLEMS? \d',q['t']) and q['b'][0]<left),key=lambda q:q['b'][1]):
                box=(20 if p%2==0 else 56,y,left-1,q['b'][3]+1)
                beside.append(([int(x) for x in re.findall(r'\d+',q['t'])],box));y=q['b'][3]+3
            # left of the numbers there is room for an icon, and beyond it stand the figures
            columns=[(left,590)]
        else:
            # the empty strip between the columns, left of the icons of the right one
            a,b=int((264+off)*K),int((300+off)*K);full=~ink[int(top*K):int(bottom*K),a:b].any(0)
            runs=[];i=0
            while i<len(full):
                if full[i]:
                    j=i
                    while j<len(full) and full[j]: j+=1
                    runs.append((j-i,i,j));i=j
                else: i+=1
            mid=287+off
            if runs and max(runs)[0]>=2: w,i,j=max(runs);mid=(a+(i+j)/2)/K
            columns=[(14+off,mid),(mid,560+off)]
        for ci,(cl,cr) in enumerate(columns):
            N=[n for n in nums if cl<=n[1]<cr and top-2<=n[2]<bottom]
            R=[r for r in rng if cl<=r[2]<cr and top-2<=r[3]<bottom]
            U=[r for r in rules if r[4] and r[0]<cr-60 and r[2]>cl+60 and top<r[1]<bottom]
            base=min([n[1] for n in N],default=cl)
            keep=[]
            rows0=[]
            for n in sorted(N,key=lambda n:n[2]):
                if rows0 and n[2]-rows0[-1][0][2]<7: rows0[-1].append(n)
                else: rows0.append([n])
            for r in rows0:
                for n in sorted(r,key=lambda n:n[1]):
                    if n[0]>=want0 and n[0]<want0+4: keep.append(n);want0=n[0]+1
                    else: out['warn'].append((p,n[0],'label inside an exercise'))
            N=keep
            stops=[]
            for n,x,y,y2,_ in N: stops.append(dict(k='n',n=n,x=x,y=y,y2=y2))
            for lo,hi,x,y,y2 in R: stops.append(dict(k='r',n=(lo,hi),x=cl,y=y,y2=y2))
            for r in U: stops.append(dict(k='u',n=0,x=cl,y=r[1],y2=r[3]+.5))
            stops.sort(key=lambda s:(s['y'],s['x']))
            for s in stops:
                s['p']=p;s['c']=ci
                s['xl']=cl if s['k']!='n' or s['x']<base+22 else s['x']-1.5
                right=[t['x'] for t in stops if t['k']=='n' and t is not s and abs(t['y']-s['y'])<7 and t['x']>s['x']+22] if s['k']=='n' else []
                s['xr']=min(right,default=cr+0)-(1.5 if right else 0)
            region=dict(p=p,c=ci,cl=cl,cr=cr,top=top,bottom=bottom,stops=stops,ink=ink,even=even)
            def cut(y_from,y_to,xl,xr):
                """the empty strip above a stop: the nearest one of 3 points, or else the widest"""
                a,b=int(max(y_from,top)*K),int(y_to*K)
                if b<=a: return y_to
                rows=ink[a:b,int(xl*K):int(xr*K)].any(1)
                runs=[];i=0
                while i<len(rows):
                    if not rows[i]:
                        j=i
                        while j<len(rows) and not rows[j]: j+=1
                        runs.append((i,j));i=j
                    else: i+=1
                if not runs: return None
                big=[r for r in runs if r[1]-r[0]>=3*K]
                r=big[-1] if big else max(runs,key=lambda r:r[1]-r[0])
                return (a+ r[1]-1)/K if r[1]-r[0]>2 else (a+(r[0]+r[1])/2)/K
            over=lambda a,b:min(a['xr'],b['xr'])-max(a['xl'],b['xl'])>6
            for s in stops:
                if s['k']=='u': s['t']=s['y'];continue
                prev=[t for t in stops if t['y']<s['y']-5 and over(s,t)]
                q=max(prev,key=lambda t:t['y'],default=None)
                yt=cut(q['y2']-1 if q else top,s['y']+1,s['xl'],s['xr'])
                if yt is None: out['warn'].append((p,s['n'],'no gap above'));yt=s['y']-1
                s['t']=yt
            for s in stops:
                nxt=[t for t in stops if t['y']>s['y']+5 and over(s,t)]
                s['e']=min((t['t'] for t in nxt),default=bottom)
            region['first']=min((s['t'] for s in stops),default=bottom)
            seq.append(region)
        for ns,box in beside:
            t=trim(seq[-1],*box);blank(box)
            for n in ns: figures.append((n,t))
    last=None;want=1
    for reg in seq:
        # what stands above the first label goes on with the one before
        if reg['first']>reg['top']+4:
            t=trim(reg,reg['cl'],reg['top'],reg['cr'],reg['first'])
            if t:
                if last is None and single: reg['stops'][0]['t']=reg['top']
                elif last is None: out['intro'].append(t)
                else: last.append(t)
        rows=[]
        for s in reg['stops']:
            if rows and s['k']=='n' and rows[-1][0]['k']=='n' and abs(rows[-1][0]['y']-s['y'])<7: rows[-1].append(s)
            else: rows.append([s])
        for row in rows:
            for s in sorted(row,key=lambda s:s['x']):
                if s['k']=='u': continue
                # a figure of its own as wide as the page
                wide=single and reg['ink'][int(s['t']*K):int(s['e']*K),int(reg['cl']*K)-1:int(reg['cl']*K)+2].any()
                t=trim(reg,20 if wide else s['xl'],s['t'],s['xr'],s['e'])
                if s['k']=='r':
                    out['leads'].append([s['n'][0],s['n'][1],[t] if t else []]);last=out['leads'][-1][2]
                    if not t: out['warn'].append((reg['p'],s['n'],'empty range'))
                else:
                    n=s['n']
                    if n in out['items']: out['warn'].append((reg['p'],n,'twice'));continue
                    if n!=want: out['warn'].append((reg['p'],n,f'not {want}'))
                    want=n+1
                    out['items'][n]=[t] if t else [];last=out['items'][n]
                    if not t: out['warn'].append((reg['p'],n,'empty'))
    for n,t in figures:
        if n in out['items'] and t: out['items'][n].append(t)
        else: out['warn'].append((n,'a figure for no problem'))
    # what no crop covers
    for reg in seq:
        a=reg['ink'].copy()
        for l in list(out['items'].values())+[x[2] for x in out['leads']]+[out['intro']]:
            for q,x0,y0,x1,y1 in l:
                if q==reg['p']: a[int(y0*K):int(y1*K)+1,int(x0*K):int(x1*K)+1]=False
        b=a[int(reg['top']*K):int(reg['bottom']*K),int(reg['cl']*K):int(reg['cr']*K)]
        if b.sum()>6:
            ys=np.flatnonzero(b.any(1));xs=np.flatnonzero(b.any(0));out['warn'].append((reg['p'],'c%d'%reg['c'],'not covered',int(b.sum()),[round(reg['cl']+xs[0]/K),round(reg['top']+ys[0]/K),round(reg['cl']+xs[-1]/K),round(reg['top']+ys[-1]/K)]))
        # ink across the line between the columns
        if not single and reg['c']==0:
            x=int(reg['cr']*K);w=reg['ink'][int(reg['top']*K):int(reg['bottom']*K),x-2:x+3].any(1).sum()
            if w>2: out['warn'].append((reg['p'],'across the columns',int(w)))
        for n,l in out['items'].items():
            for q,x0,y0,x1,y1 in l:
                if q==reg['p'] and reg['cl']<=x0<reg['cr'] and y1-y0<5: out['warn'].append((q,n,'flat',y1-y0))
    return st['code'],out

# ------------------------------------------------------------------ the answers at the back
def heads(C):
    H=[];ch=0;last=''
    for p in range(1261,1331):
        off=0 if p%2==0 else 36
        for s in sorted(lines(C[p]),key=lambda s:(s['b'][0]>280+off,s['b'][1])):
            t=re.sub(r'\s+',' ',s['t']).strip();c=int(s['b'][0]>280+off)
            m=re.match(r'^CHAPTER (\d+)$',t)
            if m and s['b'][1]>45: H.append((p,c,s['b'][1],'chapter',m[1],s['b'][3]));continue
            if s['z']>=8 and s['b'][1]>45 and re.match(r'^(EXERCISES|TRUE|PROBLEMS|PRINCIPLES|APPENDIX|CHAPTER|CONCEPT)',t): H.append((p,c,s['b'][1],'head',t,s['b'][3]))
    return H
REV=re.compile(r'^(True.False Quiz|Exercises)$')
# two numbers that are not whole in the text of the PDF
MISPRINT={(1267,'2.2',9):19,(1270,'2R',1):21}
def layout(C):
    """headings and numbers in reading order → rows per page and column, with the set they belong to"""
    code=None;ch='0';kind=None;want=0;flow=[];warn=[]
    H={}
    for h in heads(C): H.setdefault((h[0],h[1]),[]).append(h)
    for p in range(1261,1331):
        off=0 if p%2==0 else 36;L=lines(C[p])
        for c in(0,1):
            cl,cr=((14,287),(287,570))[c];cl+=off;cr+=off
            ev=[]
            for h in H.get((p,c),[]): ev.append((h[2],h[5],0,'h',h[3],h[4]))
            for s in L:
                if not cl<=s['b'][0]<cr or s['b'][1]<41 or s['b'][1]>680: continue
                t=re.sub(r'\s+',' ',s['t']).strip()
                if REV.match(t): ev.append((s['b'][1],s['b'][3],0,'h','sub',t))
                m=re.match(r'^(\d+)(?:\.(?!\d)|$)',t)
                if m and s['z']==8.5 and 'BoldC' in s['f']: ev.append((s['b'][1],s['b'][3],s['b'][0],'n',int(m[1]),''))
            ev.sort(key=lambda e:e[0])
            rows=[]
            for e in ev:
                if rows and e[3]=='n' and rows[-1][0][3]=='n' and e[0]-rows[-1][0][0]<6: rows[-1].append(e)
                else: rows.append([e])
            out=[]
            for r in rows:
                r=sorted(r,key=lambda e:e[2])
                if r[0][3]=='h':
                    k,t=r[0][4],r[0][5]
                    if k=='chapter': ch=t
                    elif k=='sub': code=ch+('T' if t[0]=='T' else 'R');want=0
                    else:
                        want=0
                        if t.startswith('EXERCISES'): code=t.split()[1]
                        elif 'REVIEW' in t: ch=t.split()[1];code=ch+'R'
                        elif t.startswith('PR'): code=ch+'+'
                        else: code=None
                    out.append(dict(y=r[0][0],y2=r[0][1],h=1,x=(66 if off else 30)+(268 if c else 0)));continue
                ns=[]
                for e in r:
                    e=(*e[:4],MISPRINT.get((p,code,e[4]) if want>e[4] else None,e[4]),e[5])
                    if e[4]>want and e[4]-want<=60: ns.append((e[4],e[2]));want=e[4]
                    else: warn.append((p,code,e[4],f'after {want}'))
                if ns: out.append(dict(y=min(e[0] for e in r),y2=max(e[1] for e in r),h=0,code=code,ns=ns))
            flow.append((p,c,cl,cr,out))
    return flow,warn
def answers_on(a):
    """the answers of one page"""
    p,cols,figs=a
    d=pymupdf.open(PDF);pix=d[p-1].get_pixmap(matrix=pymupdf.Matrix(K,K),colorspace=pymupdf.csGRAY)
    ink=(np.frombuffer(pix.samples,np.uint8).reshape(pix.h,pix.stride)[:,:pix.w]<236).copy();res=[];warn=[]
    def trim(x0,y0,x1,y1):
        a=ink[int(y0*K):int(round(y1*K)),int(x0*K):int(round(x1*K))]
        ys=np.flatnonzero(a.any(1));xs=np.flatnonzero(a.any(0))
        if len(ys)<3 or len(xs)<2: return None
        return [p,round(max(0,x0+xs[0]/K-2),1),round(y0+ys[0]/K-1.5,1),round(x0+xs[-1]/K+2.5,1),round(y0+ys[-1]/K+2,1)]
    for c,cl,cr,rows in cols:
        top=41;bottom=684
        left=min([x for r in rows if not r['h'] for _,x in r['ns']]+[r['x'] for r in rows if r['h']],default=cl)
        def cut(a,b):
            a0,b0=int(a*K),int(b*K)
            # a line that goes on starts at the left edge, where the number of this row stands
            s=np.flatnonzero(ink[a0:max(a0,b0-2),int((left-1)*K):int((left+11)*K)].any(1))
            if len(s): a0=max(a0,a0+int(s[-1])-1)
            if b0<=a0: return b
            r=ink[a0:b0,int(cl*K):int(cr*K)].any(1);runs=[];i=0
            while i<len(r):
                if not r[i]:
                    j=i
                    while j<len(r) and not r[j]: j+=1
                    runs.append((i,j));i=j
                else: i+=1
            if not runs: return b-1
            if b0-a0<25*K:
                x=max(runs,key=lambda x:x[1]-x[0]);return (a0+(x[1]-1 if x[1]-x[0]>2 else (x[0]+x[1])/2))/K
            big=[x for x in runs if x[1]-x[0]>=2*K];x=big[-1] if big else max(runs,key=lambda x:x[1]-x[0])
            return (a0+(x[1]-1 if x[1]-x[0]>2 else (x[0]+x[1])/2))/K
        for i,r in enumerate(rows): r['t']=cut(rows[i-1]['y2']-1 if i else top,r['y']+1)
        first=rows[0]['t'] if rows else bottom
        if rows and first>top+4 and not ink[int(top*K):int(first*K),int((left-1)*K):int((left+11)*K)].any(): rows[0]['t']=first=top
        cont=trim(cl,top,cr,first) if first>top+4 else None
        if cont: res.append((c,-1,None,[cont]))
        for i,r in enumerate(rows):
            if r['h']:
                e=rows[i+1]['t'] if i+1<len(rows) else bottom
                note=trim(cl,r['y2']+5,cr,e) if e-r['y2']>12 else None
                res.append((c,i,'h',[note] if note else []));continue
            e=rows[i+1]['t'] if i+1<len(rows) else bottom
            ns=r['ns'];lead=None
            if ns[0][1]>cl+40 and trim(cl,r['t'],ns[0][1]-1.5,min(e,r['y2']+4)): lead=trim(cl,r['t'],ns[0][1]-1.5,min(e,r['y2']+4))
            if len(ns)==1:
                x0=ns[0][1]-1.5 if lead else cl
                res.append((c,i,(r['code'],ns[0][0]),[t for t in [trim(x0,r['t'],cr,e)] if t]))
                if lead: res.append((c,i,'before',[lead]))
                continue
            if lead: res.append((c,i,'before',[lead]))
            # where the first line of the row ends
            a=ink[int(r['y2']*K):int(e*K),int(cl*K):int(cr*K)].any(1);k=0
            while k<len(a) and a[k:k+int(1.5*K)].any(): k+=1
            line=min(e,r['y2']+k/K+.5)
            below=trim(cl,line,cr,e)
            fig=[f for f in figs if f[3]>line+4 and f[1]<e and f[0]<cr and f[2]>cl]
            for j,(n,x) in enumerate(ns):
                x0=x-1.5;x1=ns[j+1][1]-1.5 if j+1<len(ns) else cr
                own=[f for f in fig if x0-12<=(f[0]+f[2])/2<x1]
                last=j==len(ns)-1
                if not below: t=[trim(x0,r['t'],x1,line)]
                elif own or (last and fig): t=[trim(x0,r['t'],x1,e)]
                elif last: t=[trim(x0,r['t'],x1,line),below]
                else: t=[trim(x0,r['t'],x1,line)]
                res.append((c,i,(r['code'],n),[q for q in t if q]))
    # ink nobody has
    a=ink.copy();a[:int(41*K)]=0;a[int(684*K):]=0
    for _,_,_,l in res:
        for q,x0,y0,x1,y1 in l: a[int(y0*K):int(y1*K)+1,int(x0*K):int(x1*K)+1]=0
    for c,cl,cr,rows in cols:
        for r in rows:
            if r['h']: a[int((r['y']-4)*K):int((r['y2']+6)*K),int(cl*K):int(cr*K)]=0
        b=a[:,int(cl*K):int(cr*K)]
        if b.sum()>8:
            ys=np.flatnonzero(b.any(1));xs=np.flatnonzero(b.any(0));warn.append((p,c,'not covered',int(b.sum()),[round(cl+xs[0]/K),round(ys[0]/K),round(cl+xs[-1]/K),round(ys[-1]/K)]))
        if c==0:
            w=ink[int(45*K):int(684*K),int(cr*K)-1:int(cr*K)+2].any(1).sum()
            if w>2: warn.append((p,'across the columns',int(w)))
    return p,res,warn

def main():
    t0=time.time();n=pymupdf.open(PDF).page_count
    if n!=1354: sys.exit(f'This PDF has {n} pages, not the 1354 of the 7th edition')
    workers=min(10,max(1,(os.cpu_count() or 2)-2));C={}
    with ProcessPoolExecutor(workers) as pool:
        for o in pool.map(contents,[range(k,n,workers*4) for k in range(workers*4)]): C.update(o)
        S=make_sets(C)
        found=list(pool.map(exercises_of,[(s,{p:C[p] for p in range(s['p0'],s['p1']+1)}) for s in S]))
        flow,warn=layout(C);jobs={}
        for p,c,cl,cr,rows in flow: jobs.setdefault(p,[]).append((c,cl,cr,rows))
        def figures(p): return [d['b'] for d in C[p] if d['k']!='t' and 9<d['b'][3]-d['b'][1]<400]
        pages=list(pool.map(answers_on,[(p,jobs[p],figures(p)) for p in sorted(jobs)]))
    by={}
    for s,(code,o) in zip(S,found):
        s.update(o,answers={});by[code]=s
        if sorted(s['items'])!=list(range(1,len(s['items'])+1)): warn.append((code,'numbers',sorted(s['items'])))
        warn+=[(code,*w) for w in s['warn'] if w[2:]!=('label inside an exercise',) and w[0]!=917]
    # the graphs and contour maps of 59-64 fill the page under both columns
    lead=next(x for x in by['14.1']['leads'] if x[0]==59);lead[2].append([917,64,184,556,676])
    last=note=None;notes={}
    for p,res,w in pages:
        warn+=[x for x in w if x[0]!=1261]
        for c,i,k,l in res:
            if k=='h': last=None;note=l or None
            elif k is None or k=='before':
                if last: by[last[0]]['answers'][last[1]]+=l
                elif p!=1261: warn.append((p,c,'before the first answer',l))
            else:
                code,number=k
                if number not in by[code]['items'] or number%2==0: warn.append((p,code,number,'an answer to no exercise'))
                # the abbreviations explained at the head of a set
                if note: notes[code]=note[0];note=None
                by[code]['answers'][number]=l;last=k
    # Review 2: the separated '2' of '21.' lies to the left of the detected label.
    by['2R']['answers'][19][0][3] = 416
    by['2R']['answers'][21][0][1] = 430
    for code,q in notes.items():
        for l in by[code]['answers'].values(): l.append(q)
    cut=lambda l:[[q[0],int(q[1]),int(q[2]),int(-(-q[3]//1)),int(-(-q[4]//1))] for q in l]
    out=[dict(code=s['code'],kind=s['kind'],title=s['title'],chapter=s['ch'],page=s['theory'],
        items=[cut(s['items'][k]) for k in sorted(s['items'])],leads=[[a,b,cut(l)] for a,b,l in s['leads']],
        intro=cut(s['intro']) if s['kind']=='quiz' else [],answers={k:cut(l) for k,l in sorted(s['answers'].items())}) for s in S]
    path=os.path.join(os.path.dirname(os.path.abspath(__file__)),'calculus-places.json')
    with open(path,'w',encoding='utf8',newline='\n') as f:
        f.write('[\n'+',\n'.join(json.dumps(s,ensure_ascii=False,separators=(',',':')) for s in out)+'\n]\n')
    print(f"{len(out)} sets, {sum(len(s['items']) for s in out)} exercises, {sum(len(s['answers']) for s in out)} answers, {time.time()-t0:.0f} s")
    for w in warn: print('  -',*w)
    sys.exit(bool(warn))
if __name__=='__main__': main()
