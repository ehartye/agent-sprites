// @subject server/build/ui-software.mjs
import {test,expect} from 'vitest';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,existsSync,rmSync,symlinkSync} from 'node:fs';
import {resolve,join,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const names=['ui-runtime','ui-action-group','ui-theme','ui-components','ui-layout','ui-interaction','ui-phaser-runtime','ui-index'];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
// Fixtures live under this checkout's own ignored .tmp, anchored to the file, not the process cwd.
const tempRoot=resolve(fileURLToPath(new URL('../../.tmp/',import.meta.url)));
// Capability probe: actually try to create a dangling link. A default Windows account refuses file symlinks (EPERM)
// but can still create a junction, which lstat reports as a link just the same, so it is the fallback.
const linkType=(()=>{
  mkdirSync(tempRoot,{recursive:true});const probe=mkdtempSync(join(tempRoot,'symlink-probe-'));
  try{
    for(const type of ['file','junction']){
      try{symlinkSync(join(probe,'missing-target'),join(probe,'link-'+type),type);return type;}
      catch(error){if(!['EPERM','EACCES','ENOSYS','ENOTSUP'].includes(error.code))throw error;}
    }
    return null;
  }finally{rmSync(probe,{recursive:true,force:true});}
})();
const noLinks=linkType===null?'no kind of link (file symlink or junction) can be created in this environment (missing symlink privilege), so the dangling-link case is unverified here'
  :process.env.UI_SOFTWARE_NO_LINKS==='1'?'UI_SOFTWARE_NO_LINKS=1 forbids creating symlinks, so the dangling-link case is unverified here':null;

async function api(){const url=new URL('../../server/build/ui-software.mjs',import.meta.url);expect(existsSync(url),'standalone software publisher exists').toBe(true);return import(url.href);}

test('software publication canonicalizes stale CRLF working files before hashing or exporting',async()=>{
  const temp=tempRoot;mkdirSync(temp,{recursive:true});const dir=mkdtempSync(join(temp,'ui-canonical-'));
  try{
    const build=join(dir,'server/build');mkdirSync(build,{recursive:true});
    writeFileSync(join(dir,'package.json'),JSON.stringify({type:'module',version:'1.0.0'}));
    const producer=new URL('../../server/build/',import.meta.url);
    for(const file of [...names.flatMap(n=>[n+'.mjs',n+'.d.mts']),'ui-software.mjs'])writeFileSync(join(build,file),readFileSync(new URL(file,producer)));
    const file='ui-action-group.mjs',canonical=readFileSync(join(build,file),'utf8').replace(/\r\n/g,'\n');
    writeFileSync(join(build,file),canonical.replace(/\n/g,'\r\n'));
    const {publishUiSoftware}=await import(pathToFileURL(join(build,'ui-software.mjs')).href);
    const output=join(dir,'output'),{receipt}=publishUiSoftware({output}),bytes=readFileSync(join(output,file));
    expect(bytes.equals(Buffer.from(canonical)),'exported bytes match canonical LF source').toBe(true);
    expect(receipt.files[file]).toEqual({bytes:Buffer.byteLength(canonical),sha256:hash(Buffer.from(canonical))});
    expect(readFileSync(join(build,file),'utf8')).toContain('\r\n');
  }finally{rmSync(dir,{recursive:true,force:true});}
});

// Creating filesystem links needs a capability the host may not grant (or a scoped producer may forbid links).
// The probe above decides; skipped cases name the reason in the report.
test.for([...names.flatMap(n=>[n+'.mjs',n+'.d.mts']),'ui-software-manifest.json'])('first publication rejects dangling ownership link %s without writing its target',async(name,{skip})=>{
  if(noLinks)return skip(noLinks);
  const {publishUiSoftware}=await api();const temp=tempRoot;mkdirSync(temp,{recursive:true});const dir=mkdtempSync(join(temp,'ui-dangling-'));
  if(!dir.startsWith(temp+sep))throw Error('Fixture escaped its owned temporary root');
  try{
    const output=join(dir,'output'),outside=join(dir,'outside');mkdirSync(output);mkdirSync(outside);
    const target=join(outside,'must-not-be-created');symlinkSync(target,join(output,name),linkType);
    expect(()=>publishUiSoftware({output})).toThrow(/ownership|unowned|link|regular/i);
    expect(existsSync(target)).toBe(false);expect(existsSync(join(output,'ui-index.mjs'))).toBe(false);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test('software publication is a complete independently loadable ESM/declaration closure with exact receipts',async()=>{
  const {publishUiSoftware}=await api();mkdirSync(tempRoot,{recursive:true});const dir=mkdtempSync(join(tempRoot,'ui-software-'));
  try {
    const receipt=publishUiSoftware({output:dir}), manifest=JSON.parse(readFileSync(receipt.manifest,'utf8'));
    const packageVersion=JSON.parse(readFileSync(new URL('../../package.json',import.meta.url),'utf8')).version;
    expect(manifest).toMatchObject({format:'agent-sprites/ui-software@1',version:1,producer:{name:'agent-sprites',version:packageVersion,identity:{algorithm:'sha256-ui-software-v1'}}});
    expect(Object.keys(manifest.files).sort()).toEqual(names.flatMap(n=>[n+'.mjs',n+'.d.mts']).sort());
    for(const [file,integrity] of Object.entries(manifest.files)) {
      const bytes=readFileSync(join(dir,file));expect(integrity).toEqual({bytes:bytes.length,sha256:hash(bytes)});
      const source=bytes.toString();
      if(file.endsWith('.mjs'))expect(source).not.toMatch(/(?:from\s*|import\s*\()['"](?:node:|phaser|canvas|sharp|better-sqlite3)/);
      for(const [,dep] of source.matchAll(/(?:from\s*|import\s*\()['"]\.\/([^'"]+)['"]/g))expect(existsSync(join(dir,dep))||existsSync(join(dir,dep.replace(/\.mjs$/,'.d.mts')))).toBe(true);
    }
    const browser=await import(pathToFileURL(join(dir,'ui-index.mjs')).href);
    for(const fn of ['createPhaserUi','createUiInteraction','layoutUi','button','defineTheme','planActionGroup','placeBitmapText'])expect(typeof browser[fn]).toBe('function');
    const before=readFileSync(receipt.manifest);publishUiSoftware({output:dir});expect(readFileSync(receipt.manifest)).toEqual(before);
    writeFileSync(join(dir,'ui-index.mjs'),'user-owned drift');
    expect(()=>publishUiSoftware({output:dir})).toThrow(/integrity|modified|ownership/i);
    expect(readFileSync(join(dir,'ui-index.mjs'),'utf8')).toBe('user-owned drift');
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test('software sync preserves unrelated historical artwork and rejects unowned name collisions',async()=>{
  const {publishUiSoftware}=await api();mkdirSync(tempRoot,{recursive:true});const dir=mkdtempSync(join(tempRoot,'ui-history-'));
  try {
    writeFileSync(join(dir,'historical.png'),'old art');publishUiSoftware({output:dir});expect(readFileSync(join(dir,'historical.png'),'utf8')).toBe('old art');
    const collision=join(dir,'collision');mkdirSync(collision);writeFileSync(join(collision,'ui-runtime.mjs'),'user data');
    expect(()=>publishUiSoftware({output:collision})).toThrow(/ownership|unowned/i);
    expect(existsSync(join(collision,'ui-index.mjs'))).toBe(false);
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test('manifest identity hashes module files only and verifies older producer versions without manifest churn',async()=>{
  const {publishUiSoftware,verifyUiSoftware}=await api();
  const packageVersion=JSON.parse(readFileSync(new URL('../../package.json',import.meta.url),'utf8')).version;
  mkdirSync(tempRoot,{recursive:true});const dir=mkdtempSync(join(tempRoot,'ui-version-decoupled-'));
  try {
    const published=publishUiSoftware({output:dir});
    const manifestPath=published.manifest;
    const currentManifest=JSON.parse(readFileSync(manifestPath,'utf8'));
    const contentDigest=hash(JSON.stringify({files:currentManifest.files}));
    expect(currentManifest.producer.identity.sha256).toBe(contentDigest);
    expect(verifyUiSoftware({output:dir})).toEqual({ok:true,checked:17,missing:[],differing:[]});

    // Legacy manifest exported under an older plugin version with {version, files} digest.
    const legacyManifest={
      ...currentManifest,
      producer:{
        name:'agent-sprites',
        version:'0.100.0',
        identity:{
          algorithm:'sha256-ui-software-v1',
          sha256:hash(JSON.stringify({version:'0.100.0',files:currentManifest.files})),
        },
      },
    };
    const legacyBytes=Buffer.from(JSON.stringify(legacyManifest,null,2)+'\n');
    writeFileSync(manifestPath,legacyBytes);
    expect(verifyUiSoftware({output:dir})).toEqual({
      ok:true,
      checked:17,
      missing:[],
      differing:[],
      versionDrift:{manifest:'0.100.0',current:packageVersion},
    });
    const legacyRepublished=publishUiSoftware({output:dir});
    expect(readFileSync(manifestPath).equals(legacyBytes)).toBe(true);
    expect(legacyRepublished.receipt).toEqual(legacyManifest);

    // New content-only manifest exported under an older plugin version.
    const newerOldManifest={
      ...currentManifest,
      producer:{
        name:'agent-sprites',
        version:'0.105.0',
        identity:{
          algorithm:'sha256-ui-software-v1',
          sha256:contentDigest,
        },
      },
    };
    const newerOldBytes=Buffer.from(JSON.stringify(newerOldManifest,null,2)+'\n');
    writeFileSync(manifestPath,newerOldBytes);
    expect(verifyUiSoftware({output:dir})).toEqual({
      ok:true,
      checked:17,
      missing:[],
      differing:[],
      versionDrift:{manifest:'0.105.0',current:packageVersion},
    });
    const newerRepublished=publishUiSoftware({output:dir});
    expect(readFileSync(manifestPath).equals(newerOldBytes)).toBe(true);
    expect(newerRepublished.receipt).toEqual(newerOldManifest);

    // Re-sorted manifest.files keys and {sha256, bytes} entry key order still validate canonically.
    const reorderedFiles=Object.fromEntries(Object.keys(currentManifest.files).sort().map(name=>[name,{sha256:currentManifest.files[name].sha256,bytes:currentManifest.files[name].bytes}]));
    const reorderedManifest={...newerOldManifest,files:reorderedFiles};
    writeFileSync(manifestPath,JSON.stringify(reorderedManifest,null,2)+'\n');
    expect(verifyUiSoftware({output:dir})).toEqual({
      ok:true,
      checked:17,
      missing:[],
      differing:[],
      versionDrift:{manifest:'0.105.0',current:packageVersion},
    });
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test('verifyUiSoftware and publishUiSoftware still reject tampered manifests and edited module bytes',async()=>{
  const {publishUiSoftware,verifyUiSoftware}=await api();
  mkdirSync(tempRoot,{recursive:true});const dir=mkdtempSync(join(tempRoot,'ui-tamper-'));
  try {
    const published=publishUiSoftware({output:dir});
    const manifestPath=published.manifest;
    const validBytes=readFileSync(manifestPath);
    const validManifest=JSON.parse(validBytes.toString('utf8'));

    const tamperedManifests=[
      ['corrupt json',()=>'{not-json'],
      ['bad digest',()=>{const m=structuredClone(validManifest);m.producer.identity.sha256='0'.repeat(64);return JSON.stringify(m,null,2)+'\n';}],
      ['wrong format',()=>{const m=structuredClone(validManifest);m.format='other@1';return JSON.stringify(m,null,2)+'\n';}],
      ['empty producer version',()=>{const m=structuredClone(validManifest);m.producer.version='';return JSON.stringify(m,null,2)+'\n';}],
      ['wrong file digest',()=>{const m=structuredClone(validManifest);m.files['ui-index.mjs'].sha256='0'.repeat(64);m.producer.identity.sha256=hash(JSON.stringify({files:m.files}));return JSON.stringify(m,null,2)+'\n';}],
      ['legacy digest with altered version',()=>{const m=structuredClone(validManifest);m.producer.identity.sha256=hash(JSON.stringify({version:'0.99.0',files:m.files}));m.producer.version='0.100.0';return JSON.stringify(m,null,2)+'\n';}],
    ];
    for(const [label,make] of tamperedManifests){
      writeFileSync(manifestPath,make());
      const checked=verifyUiSoftware({output:dir});
      expect(checked.ok,label).toBe(false);
      expect(checked.differing,label).toContain('ui-software-manifest.json');
      expect(()=>publishUiSoftware({output:dir}),label).toThrow(/manifest|integrity|modified|ownership/i);
    }

    // Restore valid manifest, then alter one module byte.
    writeFileSync(manifestPath,validBytes);
    const modPath=join(dir,'ui-runtime.mjs');
    const originalMod=readFileSync(modPath);
    const changedMod=Buffer.from(originalMod);
    changedMod[0]^=1;
    writeFileSync(modPath,changedMod);
    const modCheck=verifyUiSoftware({output:dir});
    expect(modCheck.ok).toBe(false);
    expect(modCheck.differing).toContain('ui-runtime.mjs');
    expect(()=>publishUiSoftware({output:dir})).toThrow(/integrity|modified|ownership/i);
  } finally {rmSync(dir,{recursive:true,force:true});}
});
