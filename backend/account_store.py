"""Local account store. Passwords and remember tokens are never stored in plaintext."""
import hashlib
import hmac
import os
import re
import secrets
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
from threading import BoundedSemaphore, Lock
from collections import deque
from fastapi import HTTPException

REMEMBER_TTL = 7 * 24 * 3600
WORK = BoundedSemaphore(2)
_rate_lock = Lock()
_attempts = {}

@contextmanager
def database():
    path = Path(os.environ.get('BR_ACCOUNT_DB') or Path(__file__).with_name('briefready_accounts.sqlite3'))
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        # Create with restrictive permissions on POSIX; Windows uses directory ACLs.
        fd = os.open(path, os.O_CREAT | os.O_RDWR, 0o600)
        os.close(fd)
        conn = sqlite3.connect(path, timeout=5)
        try:
            conn.executescript('''CREATE TABLE IF NOT EXISTS accounts (
                email TEXT PRIMARY KEY, first_name TEXT NOT NULL, last_name TEXT NOT NULL,
                phone TEXT NOT NULL, salt BLOB NOT NULL, digest BLOB NOT NULL);
                CREATE TABLE IF NOT EXISTS remembered (
                token_hash TEXT PRIMARY KEY, scope TEXT NOT NULL, kind TEXT NOT NULL,
                name TEXT NOT NULL, email TEXT NOT NULL, expires REAL NOT NULL);''')
            with conn:
                yield conn
        finally:
            conn.close()
    except (OSError, sqlite3.Error):
        raise HTTPException(503, 'Account storage is temporarily unavailable.') from None


def normalize_email(value):
    email = value.strip().lower()
    if len(email)>254 or not re.fullmatch(r"[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+", email) or len(email.split('@')[0])>64 or any(len(x)>63 for x in email.split('@')[1].split('.')):
        raise HTTPException(422,'Enter a valid email address.')
    return email


def limit_attempt(email):
    now=time.monotonic()
    with _rate_lock:
        for k,q in list(_attempts.items()):
            while q and q[0] <= now-600: q.popleft()
            if not q: del _attempts[k]
        if email not in _attempts and len(_attempts)>=2000:
            raise HTTPException(429,'Too many account requests. Try again later.')
        q=_attempts.setdefault(email,deque())
        if len(q)>=5: raise HTTPException(429,'Too many attempts. Try again in ten minutes.')
        q.append(now)


def digest_password(password,salt):
    if not WORK.acquire(blocking=False):
        raise HTTPException(429,'Account service busy. Try again shortly.')
    try:
        return hashlib.scrypt(password.encode('utf-8'),salt=salt,n=2**15,r=8,p=3,maxmem=64*1024*1024,dklen=32)
    finally:
        WORK.release()


def register(first_name,last_name,phone,email,password,confirm_password):
    email=normalize_email(email)
    first_name=first_name.strip();last_name=last_name.strip();phone=phone.strip()
    if not first_name or not last_name or any(ord(c)<32 for c in first_name+last_name):
        raise HTTPException(422,'Enter your first and last names.')
    if phone and (not re.fullmatch(r'\+?[0-9 ()-]{7,25}',phone) or not 7<=sum(c.isdigit() for c in phone)<=15):
        raise HTTPException(422,'Enter a valid phone number or leave it blank.')
    if not 12<=len(password)<=128 or len(password.encode('utf-8'))>512:
        raise HTTPException(422,'Choose a password of 12–128 characters.')
    if password!=confirm_password: raise HTTPException(422,'Passwords do not match.')
    limit_attempt(email)
    salt=secrets.token_bytes(16);digest=digest_password(password,salt)
    with database() as db:
        try: db.execute('INSERT INTO accounts VALUES (?,?,?,?,?,?)',(email,first_name,last_name,phone,salt,digest))
        except sqlite3.IntegrityError: raise HTTPException(409,'An account already uses this email. Sign in instead.') from None
    return first_name+' '+last_name,email


def authenticate(email,password):
    email=normalize_email(email);limit_attempt(email)
    with database() as db:
        row=db.execute('SELECT first_name,last_name,salt,digest FROM accounts WHERE email=?',(email,)).fetchone()
    # Same costly operation for unknown addresses and wrong passwords.
    computed=digest_password(password,row[2] if row else b'\0'*16)
    if not hmac.compare_digest(computed,row[3] if row else b'\0'*32) or not row:
        raise HTTPException(401,'Incorrect email or password.')
    return row[0]+' '+row[1],email


def remember(token_hash,scope,kind,name,email):
    now=time.time()
    with database() as db:
        db.execute('DELETE FROM remembered WHERE expires<=?',(now,))
        if db.execute('SELECT COUNT(*) FROM remembered').fetchone()[0]>=500:
            raise HTTPException(503,'Remembered session capacity reached. Sign in without Stay signed in.')
        db.execute('INSERT INTO remembered VALUES (?,?,?,?,?,?)',(token_hash,scope,kind,name,email,now+REMEMBER_TTL))


def lookup(token_hash):
    with database() as db:
        row=db.execute('SELECT scope,kind,name,email,expires FROM remembered WHERE token_hash=? AND expires>?',(token_hash,time.time())).fetchone()
    return row


def revoke(token_hash):
    with database() as db:
        db.execute('DELETE FROM remembered WHERE token_hash=?',(token_hash,))
