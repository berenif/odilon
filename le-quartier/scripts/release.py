"""Distribute the authored project and its generated editions.

    python scripts/release.py
    python scripts/release.py --verify
    python scripts/release.py --inventory

The positive lists exclude authoring caches, source photographs used for
research, Blender backups, unpublished studies and machine-local tools.
"""
import argparse,hashlib,json,os,zipfile,stat
from pathlib import Path,PurePosixPath
from tempfile import TemporaryDirectory

ROOT=Path(__file__).resolve().parents[1]
SITE=ROOT.parent/'docs/le-quartier'
SHARED=SITE.parent/'shared'
OUT=ROOT/'release'
INPUTS=('README.md','package.json','requirements.txt','env.sh','.gitignore')
TREES=('docs','engine','lighting','model','scripts','tests','studies')
FIXED=('assets/scene.json','assets/calendar.json','assets/actors.json','assets/elements.json',
    'assets/actors.gz','assets/elements.gz','assets/coverage.wasm')
EDITABLE=('build/Le-Quartier.blend','build/Le-Quartier-lighting.exr',
    'build/Massing-flush.blend','build/Massing-recessed.blend','build/Pluie.blend')
REPORTS=('review/index.html','review/07-release/README.md','review/06-browser/reopen.json',
    'review/07-release/physics/week.json','review/07-release/physics/spring.json',
    'review/07-release/physics/autumn.json','review/07-release/01-framing/corner.png')
EXCLUDE={'.DS_Store','.git','__pycache__','.pytest_cache'}
WEB=('dist/files.json','dist/Le-Quartier.html')
class Contents:
    def __init__(self):
        self.items={}
        self.digests={}
    def add(self,path,name=None):
        p=ROOT/path
        assert p.is_file() and not p.is_symlink() and any(
            p.resolve().is_relative_to(base) for base in (ROOT,SITE,SHARED)),(name,path)
        # Preserve the sibling authoring and browser trees in source archives.
        logical=(PurePosixPath(name) if name else PurePosixPath(p.relative_to(ROOT.parent))).as_posix()
        assert logical and not logical.startswith('/') and '..' not in logical.split('/') and '\\' not in logical
        assert self.items.setdefault(logical,p)==p,logical
    def tree(self,top,prefix=None):
        base=ROOT/top
        assert base.is_dir()
        for p in sorted(base.rglob('*')):
            if not p.is_file() or EXCLUDE.intersection(p.parts) or p.name.endswith(('~','.pyc','.log','.blend1','.exr')):continue
            self.add(p,None if prefix is None else PurePosixPath(prefix)/p.relative_to(base))
    def include(self,*entries):
        for p in entries:self.add(p)
    def merge(self,other):
        for name,path in other.items.items():self.add(path,name)
    def size(self):return sum(p.stat().st_size for p in self.items.values())
    def log(self,label):
        print(f'{label}   {len(self.items)} files   {self.size()/1e6:.2f} MB',flush=True)
    def write(self,target,subdir,cache):
        """Stable ordering, dates and permissions. One pass over large binary input."""
        index={}
        with zipfile.ZipFile(target,'w',allowZip64=True) as z:
            for name,p in sorted(self.items.items()):
                entry=zipfile.ZipInfo(subdir+name,(2026,6,17,10,42,0))
                entry.external_attr=(stat.S_IFREG|(0o755 if name.endswith('.sh') else 0o644))<<16
                # Store files that already have a compressed internal format.
                if p.suffix.lower() not in ('.webp','.jpg','.png','.gz','.mp4','.blend','.exr','.npz'):
                    entry.compress_type=zipfile.ZIP_DEFLATED
                h=hashlib.sha256()
                with z.open(entry,'w') as fout,p.open('rb') as fin:
                    while chunk:=fin.read(1<<20):
                        h.update(chunk);fout.write(chunk)
                index[entry.filename]=h.hexdigest()
                assert cache.setdefault(p,h.hexdigest())==h.hexdigest(),f'Changed while packing {p}'
            checks=zipfile.ZipInfo(subdir+'SHA256SUMS.txt',(2026,6,17,10,42,0))
            checks.external_attr=(stat.S_IFREG|0o644)<<16
            z.writestr(checks,''.join(h+'  '+n[len(subdir):]+'\n' for n,h in index.items()))
        verify_zip(target,subdir)
def digest(f):
    with (ROOT/f).open('rb') as stream:return hashlib.file_digest(stream,'sha256').hexdigest()
def verify_zip(p,base):
    with zipfile.ZipFile(p) as z:
        check=base+'SHA256SUMS.txt'
        manifest=z.read(check).decode().splitlines()
        assert len(z.infolist())==len(manifest)+1
        table={}
        for line in manifest:
            h,n=line.split('  ',1)
            assert not n.startswith('/') and '..' not in n.split('/') and '\\' not in n
            table[base+n]=h
        assert set(table)==set(z.namelist())-{check}
        for name,h in table.items():
            with z.open(name) as stream:
                assert hashlib.file_digest(stream,'sha256').hexdigest()==h,name
        print('Read back',p.name,len(table),p.stat().st_size,flush=True)
def source_files():
    group=Contents();group.include(*INPUTS)
    for k in TREES:group.tree(k)
    group.add(SITE/'index.html')
    group.tree(SITE/'app')
    group.tree(SHARED)
    group.include(*(SITE/k for k in FIXED))
    return group
def groups(inventory=False):
    source=source_files()
    review=Contents();review.tree('review')
    if inventory:
        source.log('Source before baking')
        review.log('Review')
        return
    review.include(*REPORTS)
    for k in ('01-framing','02-craft','03-access','04-life','05-conditions'):
        assert (ROOT/'review/07-release'/k/'captures.json').exists(),k
    info=json.loads((ROOT/'dist/files.json').read_text())
    assert info['release'] and len(info['assets'])>=150
    assert (ROOT/'dist/Le-Quartier.html').stat().st_size==info['standaloneBytes']
    for k,m in info['assets'].items():
        local=SITE/'assets'/k
        deployed=ROOT/'dist/site/assets'/k
        if not local.exists():local=deployed
        assert m['bytes']==deployed.stat().st_size and digest(deployed)==m['sha256']==digest(local),k
        source.add(local,'docs/le-quartier/assets/'+k)
    assert sum(m['bytes'] for m in info['assets'].values())==info['bytes']
    site=Contents();site.tree('dist/site','')
    assert set(p[7:] for p in site.items if p.startswith('assets/'))==set(info['assets'])
    for k in ('Liberation-OFL.txt','credits.md'):
        site.add('docs/'+k,'credits/'+k)
    full=Contents();full.merge(source);full.merge(review);full.include(*EDITABLE,*WEB);full.tree('dist/site')
    assert 'index.html' in site.items
    for p,label in ((source,'Authoring and baked assets'),(site,'Website'),(review,'Evidence'),(full,'Everything')):p.log(label)
    return {'Le-Quartier-source.zip':(source,'Le-Quartier/'),
            'Le-Quartier-site.zip':(site,''),'Le-Quartier.zip':(full,'Le-Quartier/')}
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--inventory',action='store_true')
    parser.add_argument('--verify',action='store_true')
    args=parser.parse_args()
    outputs=groups(args.inventory)
    if args.inventory:return
    OUT.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=OUT) as place:
        tmp=Path(place)
        cache={}
        for name,(group,prefix) in outputs.items():
            dest=OUT/name
            if args.verify:verify_zip(dest,prefix)
            else:
                group.write(tmp/name,prefix,cache)
                os.replace(tmp/name,dest)
        targets=[*(OUT/p for p in outputs),*(ROOT/p for p in EDITABLE),ROOT/'dist/Le-Quartier.html',
                 ROOT/'dist/files.json',SITE/'assets/scene.json',SITE/'assets/calendar.json']
        report=''.join((cache.get(p) or digest(p))+'  '+p.relative_to(ROOT.parent).as_posix()+'\n' for p in targets)
        checksum=OUT/'SHA256SUMS.txt'
        if args.verify:assert checksum.read_text()==report
        else:
            (tmp/checksum.name).write_text(report)
            os.replace(tmp/checksum.name,checksum)
if __name__=='__main__':main()
