#!/usr/bin/env python3
"""SIDEOUT LAN server. Python 3.10+, standard library only."""
import argparse, hmac, io, json, os, secrets, socket, subprocess, sys, threading, webbrowser, zipfile, signal, re
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from storage import SnapshotStore, StateConflict
from auth import password_ok, session_ok, new_session, cookie
from urllib.parse import urlparse, parse_qs

ROOT = Path(__file__).resolve().parent
WEB = ROOT / 'web'
LOGIN_ATTEMPTS = {}
OVERLAY_METRICS_LAST = None
DATA = ROOT / '.sideout-data.json'
LOCK = threading.RLock()
parser = argparse.ArgumentParser(description='SIDEOUT studio')
parser.add_argument('--port', type=int, default=int(os.environ.get('PORT','8765')))
parser.add_argument('--no-browser', action='store_true')
args = parser.parse_args()

if os.environ.get('RENDER_EXTERNAL_URL') and not os.environ.get('DATABASE_URL'):raise SystemExit('Configure DATABASE_URL before starting the hosted service')
STORE=SnapshotStore(DATA,os.environ.get('DATABASE_URL'))
def save(data, expected_revision=None):
    STORE.save(data, expected_revision)
def initial_database():
    return {'readKey':secrets.token_urlsafe(24),'sessionSecret':secrets.token_hex(32),'revision':1,'state':json.loads((ROOT/'initial-state.json').read_text(encoding='utf-8'))}
DB=STORE.load_or_create(initial_database)
if 'sessionSecret' not in DB:
    DB['sessionSecret']=secrets.token_hex(32)
    save(DB)

# Upgrade older saved games without clearing the score or changing access keys.
def upgrade_match(match):
    changed = False
    if 'historyRestore' in match:
        for entry in match['historyRestore']:changed=upgrade_match(entry) or changed
        return changed
    for field,default in [('setStats',[None for _ in match.get('finishedSets',[])]),('rallies',[]),('rallyStart',list(match.get('points',[0,0])))]:
        if field not in match:
            match[field]=default
            changed=True
    if match.get('rallies')==[] and match.get('rallyStart')!=match.get('points'):
        match['rallyStart']=list(match['points'])
        changed=True
    if isinstance(match.get('setStats'),list) and len(match['setStats'])!=len(match.get('finishedSets',[])):
        match['setStats']=(match['setStats']+[None]*5)[:len(match.get('finishedSets',[]))]
        changed=True
    if 'tournamentColor' not in match:
        match['tournamentColor']='#d4f891'
        changed=True
    if 'serve' in match:
        del match['serve']
        changed = True
    if 'substitutions' not in match:
        match['substitutions'] = [0, 0]
        changed = True
    if 'reverseSubstitutions' not in match:
        old=match['substitutions']
        match['substitutions']=[min(3,n) for n in old]
        match['reverseSubstitutions']=[max(0,n-3) for n in old]
        changed=True
    if 'decidingSwitched' not in match:
        # Preserve the orientation of an existing deciding set already beyond the changeover.
        match['decidingSwitched']=match['sets']==[2,2] and max(match['points'])>=8
        changed=True
    if match.get('format') != 'classic5':
        match['format'] = 'classic5'
        match['ended'] = any(n >= 3 for n in match['sets'])
        changed = True
    for entry in match.get('undo', [])+match.get('archives', []):
        changed = upgrade_match(entry) or changed
    return changed

while True:
    prior_revision=DB['revision']
    if not upgrade_match(DB['state']):break
    DB['revision']=prior_revision+1
    try:
        save(DB,prior_revision)
        break
    except StateConflict as conflict:
        # A running instance may have saved a point while this version was starting.
        DB=conflict.current

def lan_ip():
    if sys.platform == 'darwin':
        for interface in ('en0', 'en1', 'en2'):
            try:
                value = subprocess.check_output(['/usr/sbin/ipconfig', 'getifaddr', interface], stderr=subprocess.DEVNULL, text=True).strip()
                if value and not value.startswith(('127.', '169.254.', '198.18.')): return value
            except (OSError, subprocess.CalledProcessError): pass
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(('192.0.2.1', 80))
        return s.getsockname()[0]
    except OSError:
        return '127.0.0.1'
    finally:
        s.close()

LAN = (os.environ.get('SIDEOUT_BASE_URL') or os.environ.get('RENDER_EXTERNAL_URL') or f'http://{lan_ip()}:{args.port}').rstrip('/')

def valid_state(s, nested=False):
    if not isinstance(s, dict): return False
    if not isinstance(s.get('tournament'), str) or not 1 <= len(s['tournament']) <= 80: return False
    if not isinstance(s.get('tournamentColor'),str) or not re.fullmatch(r'#[0-9a-fA-F]{6}',s['tournamentColor']): return False
    if s.get('format') != 'classic5': return False
    if s.get('layout') not in ('compact', 'wide') or s.get('position') not in ('tl','tr','bl','br'): return False
    if s.get('scale') not in (0.8, 1, 1.25, 1.5): return False
    for name, limit in [('points',999),('sets',3),('timeouts',2),('substitutions',3),('reverseSubstitutions',3)]:
        v=s.get(name)
        if not isinstance(v,list) or len(v)!=2 or any(type(n) is not int or n<0 or n>limit for n in v): return False
    teams=s.get('teams')
    if not isinstance(teams,list) or len(teams)!=2: return False
    for t in teams:
        if not isinstance(t,dict) or not isinstance(t.get('name'),str) or not 1<=len(t['name'])<=36: return False
        if not re.fullmatch(r'#[0-9a-fA-F]{6}',t.get('color','')): return False
    for name in ('ended','visible','showTitle','swapped','decidingSwitched'):
        if type(s.get(name)) is not bool: return False
    def pair(value,limit):
        return isinstance(value,list) and len(value)==2 and all(type(n) is int and 0<=n<=limit for n in value)
    def rallies_ok(entry):
        rallies=entry.get('rallies');base=entry.get('rallyStart')
        if not (isinstance(rallies,list) and len(rallies)<=1998 and all(type(t) is int and t in (0,1) for t in rallies)
                and pair(base,999) and all(base[t]+rallies.count(t)==entry['points'][t] for t in (0,1))):
            return False
        events=entry.get('rallyEvents',[])
        if not isinstance(events,list) or len(events)>16:
            return False
        remaining={kind:list(entry[kind]) for kind in ('substitutions','reverseSubstitutions','timeouts')}
        previous=0
        for event in events:
            if not isinstance(event,dict) or set(event)!={'kind','team','after'}:
                return False
            kind,team,after=event['kind'],event['team'],event['after']
            if not isinstance(kind,str) or kind not in remaining or type(team) is not int or team not in (0,1):
                return False
            if type(after) is not int or not previous<=after<=len(rallies) or remaining[kind][team]<=0:
                return False
            remaining[kind][team]-=1
            previous=after
        return True
    finished=s.get('finishedSets');stats=s.get('setStats')
    if not isinstance(finished,list) or len(finished)>5 or not all(pair(p,999) for p in finished):return False
    if not isinstance(stats,list) or len(stats)!=len(finished) or not rallies_ok(s):return False
    for i,entry in enumerate(stats):
        if entry is None:continue
        if not isinstance(entry,dict) or entry.get('points')!=finished[i]:return False
        if not all(pair(entry.get(k),limit) for k,limit in [('points',999),('timeouts',2),('substitutions',3),('reverseSubstitutions',3)]):return False
        if not rallies_ok(entry):return False
    for name in ('undo','archives'):
        entries=s.get(name,[]) if nested else s.get(name)
        if not isinstance(entries,list) or len(entries)>100 or nested and entries:return False
        for entry in entries:
            if name=='undo' and isinstance(entry,dict) and set(entry)=={'historyRestore'}:
                restored=entry['historyRestore']
                if not isinstance(restored,list) or len(restored)>100 or not all(valid_state(x,True) for x in restored):return False
            elif not valid_state(entry,True):return False
    return True

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw): super().__init__(*a,directory=str(WEB),**kw)
    def log_message(self, *a): pass  # URLs can contain viewing keys.
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('X-Content-Type-Options','nosniff')
        super().end_headers()
    def reply(self,status,data,extra_headers=None):
        raw=json.dumps(data,ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type','application/json; charset=utf-8')
        for key,value in (extra_headers or {}).items(): self.send_header(key,value)
        self.send_header('Content-Length',str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)
    def can_edit(self):
        return session_ok(self.headers.get('Cookie',''),DB['sessionSecret'])
    def do_GET(self):
        u=urlparse(self.path)
        if u.path=='/healthz': return self.reply(200,{'ok':True})
        if u.path=='/sideout-kit.zip' and not self.can_edit(): return self.reply(401,{'error':'Unauthorized'})
        if u.path=='/api/session':
            return self.reply(200 if self.can_edit() else 401,{'authenticated':self.can_edit()})
        if u.path=='/api/info':
            edit=self.can_edit()
            key=parse_qs(u.query).get('read',[''])[0]
            if not edit and not hmac.compare_digest(key,DB['readKey']): return self.reply(401,{'error':'Unauthorized'})
            return self.reply(200,{'canEdit':edit,'lan':LAN if edit else None,'readKey':DB['readKey'] if edit else None})
        if u.path=='/api/state':
            key=parse_qs(u.query).get('read',[''])[0]
            if not self.can_edit() and not hmac.compare_digest(key,DB['readKey']): return self.reply(401,{'error':'Unauthorized'})
            with LOCK:
                if parse_qs(u.query).get('revision',[''])[0]==str(DB['revision']):
                    self.send_response(304);self.end_headers();return
                state=DB['state']
                if not self.can_edit() or parse_qs(u.query).get('viewer',[''])[0]=='1':state={k:v for k,v in state.items() if k not in ('undo','archives','setStats','rallies','rallyStart','rallyEvents')}
                return self.reply(200,{'revision':DB['revision'],'state':state})
        if u.path=='/sideout-kit.zip':
            buf=io.BytesIO()
            with zipfile.ZipFile(buf,'w',zipfile.ZIP_DEFLATED) as z:
                for name in ['server.py','auth.py','storage.py','initial-state.json','README.md','Запустить SIDEOUT.command','START.bat','web/index.html','web/login.html','web/phone.html','web/style.css','web/engine.js','web/sync.js','web/history.js','web/app.js','web/overlay.html','web/overlay.css','web/overlay-renderer.js','web/native-overlay.js','web/overlay-view.js','web/fonts/scoreboard-800.woff2','web/fonts/OFL.txt']:
                    z.write(ROOT/name,'SIDEOUT/'+name)
            raw=buf.getvalue()
            self.send_response(200)
            self.send_header('Content-Type','application/zip')
            self.send_header('Content-Length',str(len(raw)))
            self.end_headers()
            return self.wfile.write(raw)
        overlay=re.fullmatch(r'/overlay/([A-Za-z0-9_-]+)/?',u.path)
        if overlay:
            if not hmac.compare_digest(overlay[1],DB['readKey']):return self.reply(404,{'error':'Invalid viewing link'})
            self.path='/overlay.html'
        if u.path.startswith('/api/'):
            return self.reply(404,{'error':'Not found'})
        if u.path in ('/phone','/phone/'): self.path='/phone.html'
        if u.path in ('/','/index.html'):
            q=parse_qs(u.query)
            reader=q.get('view',[''])[0] in ('overlay','board') and hmac.compare_digest(q.get('read',[''])[0],DB['readKey'])
            self.path='/overlay.html' if reader and q.get('view',[''])[0]=='overlay' else '/index.html' if self.can_edit() or reader else '/login.html'
        if u.path=='/sideout-kit.zip' and not self.can_edit(): return self.reply(401,{'error':'Unauthorized'})
        return super().do_GET()
    def do_POST(self):
        path=urlparse(self.path).path
        origin=self.headers.get('Origin')
        if origin and urlparse(origin).netloc not in (self.headers.get('Host'),urlparse(LAN).netloc): return self.reply(403,{'error':'Invalid origin'})
        if path=='/api/overlay-metrics':
            # Geometry only, for diagnosing mobile capture. Never log access keys, IPs or user agents.
            if not hmac.compare_digest(self.headers.get('X-Overlay-Key',''),DB['readKey']):return self.reply(401,{'error':'Unauthorized'})
            try:
                length=int(self.headers.get('Content-Length','0'))
                if not 0<length<=512:return self.reply(400,{'error':'Invalid metrics'})
                raw=json.loads(self.rfile.read(length));metrics={}
                for field,maximum in [('width',16384),('height',16384),('visualWidth',16384),('visualHeight',16384),('dpr',8),('visualScale',10),('version',100)]:
                    value=raw.get(field)
                    if type(value) not in (int,float) or not 0<value<=maximum:return self.reply(400,{'error':'Invalid metrics'})
                    metrics[field]=round(value,3)
            except (ValueError,TypeError,AttributeError):return self.reply(400,{'error':'Invalid metrics'})
            global OVERLAY_METRICS_LAST
            if metrics!=OVERLAY_METRICS_LAST:
                OVERLAY_METRICS_LAST=metrics
                print('Overlay geometry: '+json.dumps(metrics),flush=True)
            return self.reply(200,{'ok':True})
        if path=='/api/logout': return self.reply(200,{'ok':True},{'Set-Cookie':cookie(logout=True)})
        if path!='/api/login': return self.reply(404,{'error':'Not found'})
        import time
        now=time.time()
        key=self.client_address[0]
        with LOCK:
            entry=LOGIN_ATTEMPTS.get(key,{'count':0,'until':now+60})
            if entry['until']<=now: entry={'count':0,'until':now+60}
            if entry['count']>=10:return self.reply(429,{'error':'Too many attempts'})
            entry['count']+=1
            LOGIN_ATTEMPTS[key]=entry
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=2048:return self.reply(400,{'error':'Invalid request'})
            password=json.loads(self.rfile.read(size)).get('password')
        except (ValueError,TypeError,AttributeError):return self.reply(400,{'error':'Invalid JSON'})
        if not password_ok(password):return self.reply(401,{'error':'Incorrect password'})
        with LOCK:LOGIN_ATTEMPTS.pop(key,None)
        return self.reply(200,{'ok':True},{'Set-Cookie':cookie(new_session(DB['sessionSecret']))})
    def do_PUT(self):
        if urlparse(self.path).path!='/api/state':return self.reply(404,{'error':'Not found'})
        if not self.can_edit():return self.reply(401,{'error':'Unauthorized'})
        try:
            length=int(self.headers.get('Content-Length','0'))
            if not 0<length<=2_000_000:return self.reply(413,{'error':'Request too large'})
            data=json.loads(self.rfile.read(length))
            if isinstance(data.get('state'),dict):upgrade_match(data['state'])
            if not valid_state(data.get('state')):return self.reply(400,{'error':'Invalid state'})
            mutation=data.get('mutationId')
            if mutation is not None and (not isinstance(mutation,str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,100}',mutation)):return self.reply(400,{'error':'Invalid mutation id'})
        except (ValueError,TypeError,AttributeError):return self.reply(400,{'error':'Invalid JSON'})
        with LOCK:
            if mutation and mutation in DB.get('appliedMutations',[]):return self.reply(200,{'revision':DB['revision'],'state':DB['state']})
            if data.get('revision')!=DB['revision']:return self.reply(409,{'error':'Revision conflict','revision':DB['revision'],'state':DB['state']})
            # Older open controllers also receive the one-time deciding-set changeover.
            proposed=data['state'];previous=DB['state']
            if (proposed['sets']==[2,2] and not proposed['ended'] and not previous['decidingSwitched']
                    and max(previous['points'])<8<=max(proposed['points']) and not proposed['decidingSwitched']):
                proposed['swapped']=not proposed['swapped']
                proposed['decidingSwitched']=True
            candidate={**DB,'revision':DB['revision']+1,'state':data['state'],'appliedMutations':(DB.get('appliedMutations',[])+([mutation] if mutation else []))[-128:]}
            try:save(candidate,DB['revision'])
            except StateConflict as conflict:
                DB.update(conflict.current)
                if mutation and mutation in DB.get('appliedMutations',[]):return self.reply(200,{'revision':DB['revision'],'state':DB['state']})
                return self.reply(409,{'error':'Revision conflict','revision':DB['revision'],'state':DB['state']})
            except Exception:return self.reply(503,{'error':'Cannot save state'})
            DB.update(candidate)
            return self.reply(200,{'revision':DB['revision'],'state':DB['state']})

if __name__=='__main__':
    try: httpd=ThreadingHTTPServer(('0.0.0.0',args.port),Handler)
    except OSError as e:
        print(f'Не удалось запустить сервер на порту {args.port}: {e}. Возможно, SIDEOUT уже запущен.')
        raise SystemExit(1)
    local=f'http://127.0.0.1:{args.port}/'
    print('\nSIDEOUT — студия запущена\n')
    print('Пульт: '+(LAN+'/' if os.environ.get('RENDER_EXTERNAL_URL') else local))
    print('Пульт на телефоне: '+LAN+'/')
    if not os.environ.get('RENDER_EXTERNAL_URL'):
        print('Табло Streamlabs: '+LAN+'/?view=overlay&read='+DB['readKey'])
        print('Табло для зала: '+LAN+'/?view=board&read='+DB['readKey'])
    print('\nОнлайн-синхронизация активна.\n' if os.environ.get('RENDER_EXTERNAL_URL') else '\nВсе устройства должны быть в одной сети. Не закрывайте это окно во время эфира.\nОстановка: Ctrl+C. Счёт сохраняется автоматически.\n',flush=True)
    signal.signal(signal.SIGTERM,lambda *_:threading.Thread(target=httpd.shutdown,daemon=True).start())
    if not args.no_browser and not os.environ.get('RENDER'):threading.Timer(.6,lambda:webbrowser.open(local)).start()
    try:httpd.serve_forever()
    except KeyboardInterrupt:pass
    finally:httpd.server_close()
