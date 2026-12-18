"""Temporary authenticated workspaces and native PDF preparation; no Gmail access."""
from collections import deque
from dataclasses import dataclass
from pathlib import Path
from threading import Lock
import hashlib
import io
import os
import secrets
import time

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field
import account_store

router = APIRouter(prefix='/auth', tags=['workspace access'])
SAMPLES = frozenset([
    'Build a modern restaurant website. Customers should be able to view the menu and book tables. I need it quickly and within a reasonable budget.',
    'Build an e-commerce website with product search, shopping cart and order placement. My budget is INR 50,000. Complete it within 30 days. Do not include online payments.',
    'Develop a fitness tracking mobile application with workout logging and daily step tracking. It should be affordable and user-friendly.',
    'Develop a wind power forecasting system using historical weather data. Predict generation for the next 24 hours and detect manipulated sensor readings.',
    'Build a portfolio website with a project gallery, contact form and downloadable resume. It should have a modern design.',
    'Build a college event management website where students can browse upcoming events, register for competitions and download participation certificates. Administrators should be able to create events and view registered participants. The website should look modern, be affordable and be completed quickly.',
])
TTL = 8 * 3600
MAX_AUTH_SESSIONS = 500
_lock = Lock()
_font_lock = Lock()
_tokens = {}
_attempts = deque()

@dataclass(frozen=True)
class Identity:
    scope: str
    kind: str
    name: str
    email: str
    expires: float


def required():
    # Explicit opt-out for the pre-authentication regression suite only.
    return os.getenv('BR_AUTH_REQUIRED', '1').strip() != '0'


def _key(token):
    return hashlib.sha256(token.encode('ascii')).hexdigest()


def _prune(now):
    for key, identity in list(_tokens.items()):
        if identity.expires <= now:
            del _tokens[key]


def _rate():
    now = time.monotonic()
    with _lock:
        while _attempts and _attempts[0] <= now - 60:
            _attempts.popleft()
        if len(_attempts) >= 60:
            raise HTTPException(429, 'Too many sign-in requests. Try again shortly.')
        _attempts.append(now)


def _public(identity):
    return {'scope': identity.scope, 'kind': identity.kind, 'name': identity.name, 'email': identity.email}


def _issue(kind, name, email=''):
    token = secrets.token_urlsafe(32)
    identity = Identity(secrets.token_urlsafe(24), kind, name, email, time.monotonic()+TTL)
    with _lock:
        _prune(time.monotonic())
        if len(_tokens) >= MAX_AUTH_SESSIONS:
            raise HTTPException(503, 'Workspace capacity reached. Try again later.')
        _tokens[_key(token)] = identity
    return {'token': token, **_public(identity)}


def _bearer(request):
    value = request.headers.get('authorization', '')
    prefix, _, token = value.partition(' ')
    if prefix.lower() != 'bearer' or not (40 <= len(token) <= 100) or not token.isascii() or not all(c.isalnum() or c in '-_' for c in token):
        raise HTTPException(401, 'Sign in or start a demo workspace first.')
    return token


def identity_for(request):
    key = _key(_bearer(request))
    with _lock:
        _prune(time.monotonic())
        identity = _tokens.get(key)
    if identity is None:
        raise HTTPException(401, 'Workspace sign-in expired. Sign in again.')
    return identity


def owner_for_analysis(request, text):
    # Direct internal Python calls are not exposed HTTP routes; preserve existing unit tests.
    if request is None or not required():
        return None
    identity = identity_for(request)
    if identity.kind == 'demo' and text not in SAMPLES:
        raise HTTPException(403, 'Demo access is for built-in sample requests only. Sign in to analyse your own request.')
    return identity.scope


def check_owned(request, session):
    if not required():
        return
    identity = identity_for(request)
    if session is None or session.get('auth_owner') != identity.scope:
        raise HTTPException(404, {'code': 'SESSION_UNAVAILABLE', 'message': 'Analysis session expired or was not found.'})


def verify_google(credential):
    client_id = os.getenv('BR_GOOGLE_CLIENT_ID', '').strip()
    if not client_id:
        raise HTTPException(503, 'Google sign-in is not configured. Demo access remains available.')
    try:
        from google.auth.transport.requests import Request as GoogleRequest
        from google.oauth2 import id_token
        from google.auth.exceptions import TransportError
    except ImportError:
        raise HTTPException(503, 'Google sign-in dependencies are unavailable.') from None
    class TimedRequest(GoogleRequest):
        def __call__(self, *args, **kwargs):
            kwargs['timeout'] = 10
            return super().__call__(*args, **kwargs)
    try:
        claims = id_token.verify_oauth2_token(credential, TimedRequest(), client_id)
    except TransportError:
        raise HTTPException(503, 'Google identity service unavailable. Try again later.') from None
    except Exception:
        raise HTTPException(401, 'Google identity could not be verified.') from None
    if not claims.get('sub') or claims.get('email_verified') is not True or not isinstance(claims.get('email'), str):
        raise HTTPException(401, 'A verified Google identity is required.')
    return claims

class GoogleLogin(BaseModel):
    credential: str = Field(min_length=20, max_length=12000)
    stay_signed_in: bool = False

@router.post('/google')
def google_login(data: GoogleLogin, response: Response):
    _rate()
    claims = verify_google(data.credential)
    response.headers['Cache-Control'] = 'no-store'
    # Google identity establishes a temporary session. Legacy remember requests are ignored.
    return _issue('google', str(claims.get('name') or claims['email'])[:120], claims['email'][:254])

class PasswordLogin(BaseModel):
    email: str = Field(min_length=3,max_length=254)
    password: str = Field(min_length=1,max_length=128)
    stay_signed_in: bool = False

class Register(PasswordLogin):
    first_name: str = Field(min_length=1,max_length=60)
    last_name: str = Field(min_length=1,max_length=60)
    phone: str = Field(default='',max_length=32)
    confirm_password: str = Field(min_length=1,max_length=128)

@router.post('/register')
def register_account(data: Register,response: Response):
    _rate()
    name,email = account_store.register(data.first_name,data.last_name,data.phone,data.email,data.password,data.confirm_password)
    response.headers['Cache-Control']='no-store'
    return _issue('password',name,email)

@router.post('/login')
def password_login(data: PasswordLogin,response: Response):
    _rate()
    name,email=account_store.authenticate(data.email,data.password)
    response.headers['Cache-Control']='no-store'
    return _issue('password',name,email)

@router.post('/demo')
def demo_login(response: Response):
    _rate()
    response.headers['Cache-Control'] = 'no-store'
    return _issue('demo', 'Demo workspace')

@router.get('/me')
def me(request: Request, response: Response):
    response.headers['Cache-Control'] = 'no-store'
    return _public(identity_for(request))

@router.post('/logout')
def logout(request: Request, response: Response):
    key = _key(_bearer(request))
    with _lock:
        removed = _tokens.pop(key, None)
    if removed is None:
        account_store.revoke(key)
    response.headers['Cache-Control'] = 'no-store'
    return {'status': 'signed_out'}

class PDFInput(BaseModel):
    brief: str = Field(min_length=1, max_length=60000)
    warning: str = Field(default='', max_length=1200)


def brief_pdf(text):
    import reportlab
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.pdfgen import canvas
    from reportlab.lib.utils import simpleSplit
    text = text.replace('\r\n', '\n').replace('\r', '\n').expandtabs(4)
    chars = {ord(c) for c in text if c != '\n'}
    candidates = [os.getenv('BR_SHARE_PDF_FONT'), str(Path(os.getenv('WINDIR', 'C:/Windows'))/'Fonts'/'arial.ttf'), '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', str(Path(reportlab.__file__).parent/'fonts'/'Vera.ttf')]
    font_name = None
    with _font_lock:
        for p in candidates:
            if not p or not Path(p).is_file():
                continue
            name = 'BRShare'+hashlib.sha256(p.encode()).hexdigest()[:12]
            try:
                if name not in pdfmetrics.getRegisteredFontNames():
                    pdfmetrics.registerFont(TTFont(name,p))
                if chars.issubset(pdfmetrics.getFont(name).face.charToGlyph):
                    font_name = name
                    break
            except Exception:
                continue
    if font_name is None:
        raise HTTPException(422, 'The PDF font cannot represent all brief characters. Use Save as PDF in the browser instead.')
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4, invariant=1)
    c.setTitle('BriefReady - Project brief')
    w,h = A4
    page=0
    def header():
        nonlocal page
        page+=1
        c.setFillColorRGB(.26,.22,.72)
        c.setFont(font_name,17)
        c.drawString(42,h-44,'BriefReady | Project brief')
        c.setStrokeColorRGB(.26,.22,.72)
        c.line(42,h-55,w-42,h-55)
        c.setFillColorRGB(.35,.35,.4)
        c.setFont(font_name,9)
        c.drawString(42,28,'Editable brief snapshot - review before approval')
        c.drawRightString(w-42,28,str(page))
        c.setFillColorRGB(.12,.15,.2)
        c.setFont(font_name,10)
        return h-76
    y=header()
    def draw(line):
        nonlocal y
        if y<50:
            c.showPage(); y=header()
        c.drawString(42,y,line); y-=15
    for line in text.split('\n'):
        for part in simpleSplit(line,font_name,10,w-84) or ['']:
            while pdfmetrics.stringWidth(part,font_name,10)>w-84:
                lo,hi=1,len(part)
                while lo<hi:
                    mid=(lo+hi+1)//2
                    if pdfmetrics.stringWidth(part[:mid],font_name,10)<=w-84: lo=mid
                    else: hi=mid-1
                draw(part[:lo]);part=part[lo:]
            draw(part)
    c.save()
    return buf.getvalue()

@router.post('/pdf')
def prepare_pdf(data: PDFInput, request: Request):
    identity_for(request)
    try:
        pdf = brief_pdf((data.warning.strip()+'\n\n' if data.warning.strip() else '')+data.brief)
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(503, 'PDF preparation unavailable. Use the existing Save as PDF option.') from None
    return Response(pdf, media_type='application/pdf', headers={'Cache-Control':'no-store','Content-Disposition':'attachment; filename="BriefReady-Project-Brief.pdf"','X-Content-Type-Options':'nosniff'})
