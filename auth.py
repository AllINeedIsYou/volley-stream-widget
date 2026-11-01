"""Shared-password authentication for the local SIDEOUT server."""
import hashlib, hmac, os, secrets, time
from http.cookies import SimpleCookie

DEFAULT_PASSWORD_HASH = "92d69754bee71bd3a760ffd758c647e3:44da8ceb97f9ce458ad61682ef1cffa16afbcbecc283507bd46aa42b0468d4e2"
PASSWORD_HASH = os.environ.get('SIDEOUT_PASSWORD_HASH', DEFAULT_PASSWORD_HASH)
COOKIE_NAME = 'sideout_session'
SESSION_SECONDS = 86400

def password_ok(password):
    if not isinstance(password, str) or len(password)>256: return False
    salt, expected = PASSWORD_HASH.split(':')
    actual = hashlib.pbkdf2_hmac('sha256',password.encode(),bytes.fromhex(salt),100000).hex()
    return hmac.compare_digest(actual, expected)

def sign(secret, value):
    return hmac.new(secret.encode(),value.encode(),hashlib.sha256).hexdigest()

def new_session(secret, now=None):
    expiry=int(time.time() if now is None else now)+SESSION_SECONDS
    payload=f'{expiry}.{secrets.token_hex(16)}'
    return payload+'.'+sign(secret,payload)

def session_ok(cookie_header, secret, now=None):
    try:
        cookies=SimpleCookie(cookie_header)
        token=cookies[COOKIE_NAME].value
        expiry,nonce,signature=token.split('.')
        clock=time.time() if now is None else now
        return clock<int(expiry)<=clock+SESSION_SECONDS+5 and hmac.compare_digest(signature,sign(secret,expiry+'.'+nonce))
    except (KeyError,ValueError,TypeError): return False

def cookie(token='', logout=False):
    return f'{COOKIE_NAME}={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={0 if logout else SESSION_SECONDS}'+('; Secure' if os.environ.get('COOKIE_SECURE','').lower()=='true' else '')
