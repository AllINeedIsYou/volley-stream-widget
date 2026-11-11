import io,zipfile,hashlib,http.cookiejar,json,pathlib,secrets,shutil,socket,subprocess,sys,tempfile,time,urllib.request,urllib.error,os
src=pathlib.Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
    dst=pathlib.Path(tmp)
    for f in ['server.py','auth.py','storage.py','initial-state.json','README.md','Запустить SIDEOUT.command','START.bat']:shutil.copy(src/f,dst/f)
    shutil.copytree(src/'web',dst/'web')
    legacy=json.loads((dst/'initial-state.json').read_text());legacy.pop('tournamentColor');legacy.pop('reverseSubstitutions');legacy.pop('decidingSwitched');legacy['substitutions']=[6,4]
    legacy['archives']=[{**legacy,'archives':[],'undo':[]}]
    seed={'readKey':secrets.token_urlsafe(24),'sessionSecret':secrets.token_hex(32),'revision':7,'state':legacy}
    (dst/'.sideout-data.json').write_text(json.dumps(seed))
    sock=socket.socket();sock.bind(('127.0.0.1',0));port=sock.getsockname()[1];sock.close()
    salt=secrets.token_hex(16);password='test-password-for-checks'
    env={**os.environ,'SIDEOUT_PASSWORD_HASH':salt+':'+hashlib.pbkdf2_hmac('sha256',password.encode(),bytes.fromhex(salt),100000).hex()}
    process=subprocess.Popen([sys.executable,str(dst/'server.py'),'--port',str(port),'--no-browser'],env=env,stdout=subprocess.DEVNULL)
    try:
        base=f'http://127.0.0.1:{port}';jar=http.cookiejar.CookieJar();opener=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
        for _ in range(50):
            try:urllib.request.urlopen(base);break
            except OSError:time.sleep(.05)
        def req(path,method='GET',body=None,client=opener,headers=None):
            r=urllib.request.Request(base+path,data=json.dumps(body).encode() if body is not None else None,method=method,headers={'Content-Type':'application/json',**(headers or {})})
            try:
                with client.open(r) as response:return response.status,response.read(),response.headers
            except urllib.error.HTTPError as e:return e.code,e.read(),e.headers
        assert b'login-form' in req('/')[1]
        assert req('/api/info')[0]==401 and req('/api/state')[0]==401 and req('/sideout-kit.zip')[0]==401
        assert req('/api/login','POST',{'password':'wrong'})[0]==401
        code,_,headers=req('/api/login','POST',{'password':password});assert code==200
        assert 'Max-Age=86400' in headers['Set-Cookie'] and 'HttpOnly' in headers['Set-Cookie']
        assert b'score-controls' in req('/')[1] and req('/api/session')[0]==200
        info=json.loads(req('/api/info')[1]);assert info['canEdit'] and info['readKey']
        data=json.loads(req('/api/state')[1]);assert data['revision']==8 and info['readKey']==seed['readKey']
        assert data['state']['tournamentColor']=='#d4f891'
        assert data['state']['substitutions']==[3,3] and data['state']['reverseSubstitutions']==[3,1]
        assert data['state']['archives'][0]['reverseSubstitutions']==[3,1]
        data['state']['tournamentColor']='#123456';data['state']['substitutions']=[3,2];data['state']['reverseSubstitutions']=[2,1];data['state']['points']=[1,0]
        data['mutationId']='test-response-lost-1'
        code,body,_=req('/api/state','PUT',data);assert code==200;committed=json.loads(body)
        code,body,_=req('/api/state','PUT',data);assert code==200 and json.loads(body)['revision']==committed['revision']
        data['mutationId']='another-mutation'
        code,body,_=req('/api/state','PUT',data);assert code==409 and json.loads(body)['state']['points']==[1,0]
        assert b'overlay-renderer.js' in req('/overlay/'+info['readKey'],client=urllib.request.build_opener())[1]
        assert req('/overlay/wrong-key',client=urllib.request.build_opener())[0]==404
        assert req('/sync.js',client=urllib.request.build_opener())[0]==200
        geometry={'width':1920,'height':96,'visualWidth':1920,'visualHeight':96,'dpr':3,'visualScale':1,'version':5}
        before_metrics=json.loads(req('/api/state')[1])
        assert req('/api/overlay-metrics','POST',geometry,client=urllib.request.build_opener())[0]==401
        assert req('/api/overlay-metrics','POST',geometry,client=urllib.request.build_opener(),headers={'X-Overlay-Key':info['readKey']})[0]==200
        assert json.loads(req('/api/state')[1])==before_metrics
        geometry['width']='bad'
        assert req('/api/overlay-metrics','POST',geometry,headers={'X-Overlay-Key':info['readKey']})[0]==400
        invalid=json.loads(json.dumps(committed));invalid['state']['tournamentColor']='red';assert req('/api/state','PUT',invalid)[0]==400
        invalid=json.loads(json.dumps(committed));invalid['state']['substitutions']=[4,0];assert req('/api/state','PUT',invalid)[0]==400
        invalid=json.loads(json.dumps(committed));invalid['state']['reverseSubstitutions']=[0,4];assert req('/api/state','PUT',invalid)[0]==400
        deciding=json.loads(json.dumps(committed));deciding['state'].update(sets=[2,2],points=[7,6],swapped=False,decidingSwitched=False);deciding['mutationId']='deciding-prepare'
        code,body,_=req('/api/state','PUT',deciding);assert code==200;deciding=json.loads(body)
        deciding['state']['points']=[8,6];deciding['mutationId']='deciding-eight'
        code,body,_=req('/api/state','PUT',deciding);assert code==200;at_eight=json.loads(body)
        assert at_eight['state']['swapped'] and at_eight['state']['decidingSwitched']
        code,body,_=req('/api/state','PUT',deciding);assert code==200 and json.loads(body)['revision']==at_eight['revision']
        deciding=json.loads(json.dumps(at_eight));deciding['state']['points']=[8,8];deciding['mutationId']='deciding-other-eight'
        code,body,_=req('/api/state','PUT',deciding);assert code==200 and json.loads(body)['state']['swapped']
        history=json.loads(req('/api/state')[1])
        stat={'points':[25,23],'substitutions':[2,1],'reverseSubstitutions':[1,1],'timeouts':[2,1],'rallyStart':[0,0],'rallies':[0,1]*23+[0,0]}
        stat['rallyEvents']=[{'kind':'substitutions','team':0,'after':8},{'kind':'reverseSubstitutions','team':1,'after':15},{'kind':'timeouts','team':0,'after':20}]
        current_events=[{'kind':'substitutions','team':0,'after':0}]
        history['state'].update(finishedSets=[[25,23]],setStats=[stat],rallyEvents=current_events)
        archive={k:v for k,v in history['state'].items() if k not in ('undo','archives')}
        history['state']['archives']=[archive,{**archive,'startedAt':'2026-11-07T10:00:00Z'}]
        history['mutationId']='history-statistics'
        code,body,_=req('/api/state','PUT',history);assert code==200;history=json.loads(body)
        for mutate in [lambda x:x['state']['setStats'][0].update(timeouts=[3,0]),lambda x:x['state']['setStats'][0].update(rallies=[0,2]),lambda x:x['state']['setStats'][0].update(points=[26,23])]:
            bad=json.loads(json.dumps(history));mutate(bad);bad['mutationId']='bad-statistics';assert req('/api/state','PUT',bad)[0]==400
        bad=json.loads(json.dumps(history));bad['state']['setStats'][0]['rallyEvents'][2]['after']=49
        bad['mutationId']='bad-event-position';assert req('/api/state','PUT',bad)[0]==400
        history['state']['undo'].append({'historyRestore':history['state']['archives']})
        history['state']['archives']=[];history['mutationId']='delete-history'
        code,body,_=req('/api/state','PUT',history);assert code==200;deleted=json.loads(body)
        assert deleted['state']['archives']==[] and deleted['state']['setStats']==[stat]
        code,body,_=req('/api/state','PUT',history);assert code==200 and json.loads(body)['revision']==deleted['revision']
        restored=json.loads(json.dumps(deleted));restored['state']['archives']=restored['state']['undo'].pop()['historyRestore'];restored['mutationId']='restore-history'
        code,body,_=req('/api/state','PUT',restored);assert code==200;restored=json.loads(body)
        assert len(restored['state']['archives'])==2 and restored['state']['points']==deleted['state']['points']
        restored['state']['archives'].pop(0);restored['mutationId']='delete-one-history'
        code,body,_=req('/api/state','PUT',restored);assert code==200 and len(json.loads(body)['state']['archives'])==1
        viewer=json.loads(req('/api/state?read='+info['readKey']+'&viewer=1',client=urllib.request.build_opener())[1])['state']
        assert all(k not in viewer for k in ('setStats','rallies','rallyStart','rallyEvents','archives','undo'))
        assert req('/history.js')[0]==200
        token=next(iter(jar)).value
        anonymous=urllib.request.build_opener()
        assert req('/api/session',client=anonymous,headers={'Cookie':'sideout_session='+token[:-1]+'x'})[0]==401
        sys.path.insert(0,str(dst));from auth import new_session
        secret=json.loads((dst/'.sideout-data.json').read_text())['sessionSecret']
        expired=new_session(secret,now=time.time()-86401)
        assert req('/api/session',client=anonymous,headers={'Cookie':'sideout_session='+expired})[0]==401
        assert b'overlay-renderer.js' in req('/?view=overlay&read='+info['readKey'],client=anonymous)[1]
        assert req('/api/state?read='+info['readKey'],client=anonymous)[0]==200
        assert req('/api/state','PUT',data,client=anonymous)[0]==401
        assert req('/.sideout-data.json')[0]==404
        code,font,_=req('/fonts/scoreboard-800.woff2',client=anonymous)
        assert code==200 and font[:4]==b'wOF2'
        code,kit,_=req('/sideout-kit.zip');assert code==200
        with zipfile.ZipFile(io.BytesIO(kit)) as archive:
            assert archive.read('SIDEOUT/web/fonts/scoreboard-800.woff2')==font
            assert archive.read('SIDEOUT/web/history.js')==(src/'web/history.js').read_bytes()
            assert archive.read('SIDEOUT/web/native-overlay.js')==(src/'web/native-overlay.js').read_bytes()
            assert b'SIL OPEN FONT LICENSE' in archive.read('SIDEOUT/web/fonts/OFL.txt')
        process.terminate();process.wait()
        process=subprocess.Popen([sys.executable,str(dst/'server.py'),'--port',str(port),'--no-browser'],env=env,stdout=subprocess.DEVNULL);time.sleep(.2)
        assert req('/api/session')[0]==200
        assert json.loads(req('/api/state')[1])['state']['substitutions']==[3,2]
        assert json.loads(req('/api/state')[1])['state']['reverseSubstitutions']==[2,1]
        assert json.loads(req('/api/state')[1])['state']['decidingSwitched']
        assert json.loads(req('/api/state')[1])['state']['tournamentColor']=='#123456'
        assert json.loads(req('/api/state')[1])['state']['setStats']==[stat]
        assert json.loads(req('/api/state')[1])['state']['rallyEvents']==current_events
        assert len(json.loads(req('/api/state')[1])['state']['archives'])==1
        assert req('/api/logout','POST',{})[0]==200 and req('/api/session')[0]==401
        print('Local auth checks passed: password, protected routes, 24h cookie, expiry, tampering, restart, logout, read-only overlay, state persistence.')
    finally:process.terminate();process.wait()
