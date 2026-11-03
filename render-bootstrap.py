"""Unpack an authenticated runtime bundle during the hosting build."""
import base64, io, os, zipfile
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
root=Path(__file__).resolve().parent
key=base64.b64decode(os.environ['BUNDLE_KEY'])
# Private deployments supply the encrypted bundle through hosting secrets.
encoded=''.join(os.environ.get('BUNDLE_PART_'+str(i),'') for i in range(1,9))
blob=base64.b64decode(encoded,validate=True) if encoded else (root/'app.enc').read_bytes()
archive=AESGCM(key).decrypt(blob[:12],blob[28:]+blob[12:28],b'volley-deploy-v1')
destination=root/'app'
destination.mkdir(exist_ok=True)
with zipfile.ZipFile(io.BytesIO(archive)) as package:
    for entry in package.infolist():
        if not (destination/entry.filename).resolve().is_relative_to(destination.resolve()):raise ValueError('Invalid archive path')
    package.extractall(destination)
print('Authenticated application bundle prepared.')
