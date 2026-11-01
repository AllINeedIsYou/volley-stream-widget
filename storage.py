"""Durable snapshot storage: PostgreSQL in hosting, atomic file for local use."""
import json, os
from pathlib import Path

class StateConflict(RuntimeError):
    def __init__(self,current):self.current=current

class SnapshotStore:
    def __init__(self, path, database_url=None):
        self.path=Path(path)
        self.database_url=database_url
        if database_url:
            import psycopg
            with psycopg.connect(database_url,connect_timeout=10) as conn:
                conn.execute('CREATE TABLE IF NOT EXISTS volley_snapshot (id integer PRIMARY KEY CHECK (id=1), data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())')

    def load_or_create(self, factory):
        if not self.database_url:
            if self.path.exists():return json.loads(self.path.read_text(encoding='utf-8'))
            value=factory();self.save(value);return value
        import psycopg
        from psycopg.types.json import Jsonb
        with psycopg.connect(self.database_url,connect_timeout=10) as conn:
            row=conn.execute('SELECT data FROM volley_snapshot WHERE id=1').fetchone()
            if row:return row[0]
            candidate=factory()
            conn.execute('INSERT INTO volley_snapshot (id,data) VALUES (1,%s) ON CONFLICT (id) DO NOTHING',(Jsonb(candidate),))
            return conn.execute('SELECT data FROM volley_snapshot WHERE id=1').fetchone()[0]

    def save(self, value, expected_revision=None):
        if self.database_url:
            import psycopg
            from psycopg.types.json import Jsonb
            with psycopg.connect(self.database_url,connect_timeout=10) as conn:
                # Compare versions too, so a deploy overlap cannot overwrite newer scores.
                row=conn.execute('SELECT data FROM volley_snapshot WHERE id=1 FOR UPDATE').fetchone()
                if row and expected_revision is not None and row[0].get('revision',0)!=expected_revision:raise StateConflict(row[0])
                if row and row[0].get('revision',0)>value.get('revision',0):raise StateConflict(row[0])
                conn.execute('INSERT INTO volley_snapshot (id,data) VALUES (1,%s) ON CONFLICT (id) DO UPDATE SET data=excluded.data,updated_at=now()',(Jsonb(value),))
            return
        temp=self.path.with_suffix('.tmp')
        fd=os.open(temp,os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600)
        with os.fdopen(fd,'w',encoding='utf-8') as file:
            json.dump(value,file,ensure_ascii=False)
            file.flush();os.fsync(file.fileno())
        os.replace(temp,self.path)
