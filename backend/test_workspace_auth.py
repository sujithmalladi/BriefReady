import importlib.util
import os
from pathlib import Path
from threading import Lock
from unittest.mock import patch
import pytest
from fastapi import FastAPI, Request, Depends
from fastapi.testclient import TestClient
from pydantic import BaseModel
import workspace_auth as auth

class Sample(BaseModel):
    request_text: str

@pytest.fixture
def client(monkeypatch,tmp_path):
    monkeypatch.setenv("BR_ACCOUNT_DB",str(tmp_path/"accounts.sqlite3"))
    monkeypatch.setattr(auth.account_store,"_attempts",{})
    monkeypatch.setenv('BR_AUTH_REQUIRED','1')
    monkeypatch.setattr(auth,'_tokens',{})
    monkeypatch.setattr(auth,'_attempts',auth.deque())
    app=FastAPI();app.include_router(auth.router)
    sessions={};lock=Lock()
    def guard(session_id:str,request:Request):
        with lock: auth.check_owned(request,sessions.get(session_id))
    @app.post('/analyse')
    def analyse(data:Sample,request:Request=None):
        owner=auth.owner_for_analysis(request,data.request_text)
        session_id=auth.secrets.token_urlsafe(12);sessions[session_id]={'auth_owner':owner}
        return {'session_id':session_id}
    @app.get('/session/{session_id}',dependencies=[Depends(guard)])
    def get(session_id:str): return {'session_id':session_id}
    return TestClient(app)

def token(client):
    r=client.post('/auth/demo');assert r.status_code==200;return {'Authorization':'Bearer '+r.json()['token']}

def test_anonymous_denied(client):
    assert client.post('/analyse',json={'request_text':'private request'}).status_code==401

def test_demo_sample_allowed(client):
    headers=token(client)
    assert client.post('/analyse',json={'request_text':next(iter(auth.SAMPLES))},headers=headers).status_code==200

def test_demo_custom_denied(client):
    assert client.post('/analyse',json={'request_text':'private request'},headers=token(client)).status_code==403

def test_isolated_demo_sessions(client):
    a,b=token(client),token(client)
    sid=client.post('/analyse',json={'request_text':next(iter(auth.SAMPLES))},headers=a).json()['session_id']
    assert client.get('/session/'+sid,headers=a).status_code==200
    assert client.get('/session/'+sid,headers=b).status_code==404
    assert client.get('/session/'+sid).status_code==401

def test_google_verified_personal(client,monkeypatch):
    monkeypatch.setattr(auth,'verify_google',lambda credential:{'sub':'verified-user','name':'Tester','email':'tester@example.com','email_verified':True})
    data=client.post('/auth/google',json={'credential':'x'*100}).json()
    assert data['kind']=='google'
    assert client.post('/analyse',json={'request_text':'private request'},headers={'Authorization':'Bearer '+data['token']}).status_code==200

def test_missing_google_config(client,monkeypatch):
    monkeypatch.delenv('BR_GOOGLE_CLIENT_ID',raising=False)
    assert client.post('/auth/google',json={'credential':'x'*100}).status_code==503

def test_invalid_google_credential(client,monkeypatch):
    from fastapi import HTTPException
    def reject(_): raise HTTPException(401,'bad credential')
    monkeypatch.setattr(auth,'verify_google',reject)
    assert client.post('/auth/google',json={'credential':'x'*100}).status_code==401

def test_me_and_logout(client):
    headers=token(client)
    assert client.get('/auth/me',headers=headers).json()['kind']=='demo'
    assert client.post('/auth/logout',headers=headers).status_code==200
    assert client.get('/auth/me',headers=headers).status_code==401

def test_expiry(client,monkeypatch):
    headers=token(client)
    original=auth.time.monotonic
    now=original()
    monkeypatch.setattr(auth.time,'monotonic',lambda:now+auth.TTL+1)
    assert client.get('/auth/me',headers=headers).status_code==401

def test_pdf_authentication(client):
    assert client.post('/auth/pdf',json={'brief':'Test brief'}).status_code==401

def test_pdf_generation(client):
    r=client.post('/auth/pdf',json={'brief':'Project brief\nBudget INR 50,000\n'+'Long requirements. '*100,'warning':'Review needed'},headers=token(client))
    assert r.status_code==200,r.text[:100]
    assert r.headers['content-type']=='application/pdf'
    assert r.content.startswith(b'%PDF-')

def test_pdf_oversize(client):
    assert client.post('/auth/pdf',json={'brief':'x'*60001},headers=token(client)).status_code==422

def test_rate_limit(client,monkeypatch):
    now=auth.time.monotonic();auth._attempts.extend([now]*60)
    assert client.post('/auth/demo').status_code==429

def test_explicit_test_opt_out(client,monkeypatch):
    monkeypatch.setenv('BR_AUTH_REQUIRED','0')
    assert client.post('/analyse',json={'request_text':'legacy regression test'}).status_code==200

# New account and remembered-session regression coverage.
PAYLOAD={'first_name':'Test','last_name':'User','phone':'+91 9876543210','email':'student@example.com','password':'a-long-unique-password','confirm_password':'a-long-unique-password'}

def registered(client, **changes):
    return client.post('/auth/register',json={**PAYLOAD,**changes})

def headers_for(response):
    assert response.status_code==200,response.text
    return {'Authorization':'Bearer '+response.json()['token']}

def test_password_register_and_login(client):
    a=registered(client);h=headers_for(a)
    assert a.json()['kind']=='password' and a.json()['name']=='Test User'
    assert client.post('/analyse',json={'request_text':'private request'},headers=h).status_code==200
    b=client.post('/auth/login',json={'email':'STUDENT@example.com','password':PAYLOAD['password']})
    assert b.status_code==200 and b.json()['scope']!=a.json()['scope']

def test_password_not_stored_plaintext(client):
    r=registered(client);assert r.status_code==200
    with auth.account_store.database() as db:
        salt,digest=db.execute('SELECT salt,digest FROM accounts').fetchone()
    assert len(salt)==16 and len(digest)==32
    assert PAYLOAD['password'].encode() not in Path(os.environ['BR_ACCOUNT_DB']).read_bytes()
    assert r.json()['token'].encode() not in Path(os.environ['BR_ACCOUNT_DB']).read_bytes()

def test_password_confirmation_and_strength(client):
    assert registered(client,confirm_password='different password').status_code==422
    assert registered(client,password='short',confirm_password='short').status_code==422

def test_duplicate_email_case_insensitive(client):
    assert registered(client).status_code==200
    assert registered(client,email='STUDENT@EXAMPLE.COM').status_code==409

def test_wrong_and_unknown_password(client):
    assert registered(client).status_code==200
    a=client.post('/auth/login',json={'email':PAYLOAD['email'],'password':'wrong'})
    b=client.post('/auth/login',json={'email':'unknown@example.com','password':'wrong'})
    assert a.status_code==b.status_code==401 and a.json()==b.json()

def test_legacy_remember_flag_does_not_persist(client):
    r=registered(client,stay_signed_in=True);h=headers_for(r)
    assert not r.json().get('remembered',False)
    with auth.account_store.database() as db:
        assert db.execute('SELECT COUNT(*) FROM remembered').fetchone()[0]==0
    assert client.get('/auth/me',headers=h).status_code==200
    auth._tokens.clear()
    assert client.get('/auth/me',headers=h).status_code==401


def test_old_remembered_token_is_rejected(client):
    value=auth.secrets.token_urlsafe(32)
    auth.account_store.remember(auth._key(value),'old-scope','password','Old User','old@example.com')
    assert client.get('/auth/me',headers={'Authorization':'Bearer '+value}).status_code==401

def test_nonremembered_does_not_survive_restart(client):
    h=headers_for(registered(client));auth._tokens.clear()
    assert client.get('/auth/me',headers=h).status_code==401

def test_google_and_password_distinct_sessions(client,monkeypatch):
    h=headers_for(registered(client));sid=client.post('/analyse',json={'request_text':'private request'},headers=h).json()['session_id']
    monkeypatch.setattr(auth,'verify_google',lambda _: {'sub':'google-user','email':PAYLOAD['email'],'email_verified':True,'name':'Google User'})
    gh=headers_for(client.post('/auth/google',json={'credential':'x'*100,'stay_signed_in':True}))
    assert client.get('/auth/me',headers=gh).json()['kind']=='google'
    assert client.get('/session/'+sid,headers=gh).status_code==404

def test_account_attempt_limit(client,monkeypatch):
    email=PAYLOAD['email'];now=auth.account_store.time.monotonic()
    auth.account_store._attempts[email]=auth.deque([now]*5)
    assert client.post('/auth/login',json={'email':email,'password':'wrong'}).status_code==429

def test_bad_phone_or_email(client):
    assert registered(client,phone='abc').status_code==422
    assert registered(client,email='invalid').status_code==422
