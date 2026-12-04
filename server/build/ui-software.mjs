/** Node-only software publication. This module deliberately imports no art builder. */
import {readFileSync,writeFileSync,mkdirSync,lstatSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const names=['ui-runtime','ui-action-group','ui-theme','ui-components','ui-layout','ui-interaction','ui-phaser-runtime','ui-index'];
export const UI_SOFTWARE_FILES=Object.freeze(names.flatMap(name=>[`${name}.mjs`,`${name}.d.mts`]));
const manifestName='ui-software-manifest.json';
const manifestFormat='agent-sprites/ui-software@1';
const manifestAlgorithm='sha256-ui-software-v1';
const sortedSoftwareFiles=JSON.stringify([...UI_SOFTWARE_FILES].sort());
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const integrity=bytes=>({bytes:bytes.length,sha256:hash(bytes)});
const isPlainObject=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const source=dirname(fileURLToPath(import.meta.url));
function regular(path){if(lstatSync(path).isSymbolicLink()||!lstatSync(path).isFile())throw new TypeError(`Software ownership requires a regular file: ${path}`);}
// lstat observes directory entries, including symlinks with absent referents.
function entryExists(path){try{lstatSync(path);return true;}catch(error){if(error.code==='ENOENT')return false;throw error;}}
function noLinks(path){let cursor=resolve(path);while(true){if(entryExists(cursor)&&lstatSync(cursor).isSymbolicLink())throw new TypeError(`Software ownership rejects links: ${cursor}`);const parent=dirname(cursor);if(parent===cursor)break;cursor=parent;}}

function hasValidManifestEnvelope(manifest) {
  if(!isPlainObject(manifest)||Object.keys(manifest).length!==4||manifest.format!==manifestFormat||manifest.version!==1)return false;
  if(!isPlainObject(manifest.producer)||Object.keys(manifest.producer).length!==3||manifest.producer.name!=='agent-sprites')return false;
  if(typeof manifest.producer.version!=='string'||!manifest.producer.version.length)return false;
  if(!isPlainObject(manifest.producer.identity)||Object.keys(manifest.producer.identity).length!==2||manifest.producer.identity.algorithm!==manifestAlgorithm)return false;
  if(typeof manifest.producer.identity.sha256!=='string'||!/^[a-f0-9]{64}$/.test(manifest.producer.identity.sha256))return false;
  if(!isPlainObject(manifest.files)||JSON.stringify(Object.keys(manifest.files).sort())!==sortedSoftwareFiles)return false;
  return UI_SOFTWARE_FILES.every(name=>{
    const entry=manifest.files[name];
    return isPlainObject(entry)&&Object.keys(entry).length===2
      &&Number.isSafeInteger(entry.bytes)&&entry.bytes>=0
      &&typeof entry.sha256==='string'&&/^[a-f0-9]{64}$/.test(entry.sha256);
  });
}

function hasValidManifestDigest(manifest) {
  if(!hasValidManifestEnvelope(manifest))return false;
  const canonicalFiles=Object.fromEntries(UI_SOFTWARE_FILES.map(name=>[name,{bytes:manifest.files[name].bytes,sha256:manifest.files[name].sha256}]));
  const expected=manifest.producer.identity.sha256;
  return expected===hash(JSON.stringify({files:canonicalFiles}))
    ||expected===hash(JSON.stringify({version:manifest.producer.version,files:canonicalFiles}));
}

function filesMatch(actual, expected) {
  return UI_SOFTWARE_FILES.every(name=>actual[name].bytes===expected[name].bytes&&actual[name].sha256===expected[name].sha256);
}

/** Rebuild the canonical LF payload, per-file integrity and receipt in memory. Writes nothing. */
function buildUiSoftware() {
  // Existing working files can retain CRLF after an attributes-only upgrade.
  // Export canonical LF source bytes before hashing, without rewriting inputs.
  const payload=Object.fromEntries(UI_SOFTWARE_FILES.map(name=>{const path=join(source,name);regular(path);return [name,Buffer.from(readFileSync(path,'utf8').replace(/\r\n/g,'\n'))];}));
  const files=Object.fromEntries(Object.entries(payload).map(([name,bytes])=>[name,integrity(bytes)]));
  const version=JSON.parse(readFileSync(new URL('../../package.json',import.meta.url))).version;
  const receipt={format:manifestFormat,version:1,producer:{name:'agent-sprites',version,identity:{algorithm:manifestAlgorithm,sha256:hash(JSON.stringify({files}))}},files};
  return {payload,files,receipt};
}

/** Verify every previous owned byte before writing any new byte. Manifest publishes last. */
export function publishUiSoftware({output}) {
  if(typeof output!=='string'||!output.trim())throw new TypeError('Software output path is required');
  const directory=resolve(output);noLinks(directory);
  const {payload,files,receipt}=buildUiSoftware();
  const manifest=join(directory,manifestName);
  let previous=null;
  if(entryExists(manifest)){
    regular(manifest);
    try { previous=JSON.parse(readFileSync(manifest,'utf8')); }
    catch { throw new TypeError('Invalid software ownership manifest'); }
    if(!hasValidManifestEnvelope(previous))throw new TypeError('Invalid software ownership manifest');
    if(!hasValidManifestDigest(previous))throw new TypeError('Software manifest integrity mismatch');
    for(const name of UI_SOFTWARE_FILES){const path=join(directory,name);if(!entryExists(path))throw new TypeError(`Owned software file missing: ${name}`);regular(path);const actual=integrity(readFileSync(path)),expected=previous.files[name];if(actual.bytes!==expected.bytes||actual.sha256!==expected.sha256)throw new TypeError(`Modified software integrity: ${name}`);}
  } else for(const name of UI_SOFTWARE_FILES)if(entryExists(join(directory,name)))throw new TypeError(`Unowned software name collision: ${name}`);
  mkdirSync(directory,{recursive:true});
  for(const [name,bytes]of Object.entries(payload)){const path=join(directory,name);if(!entryExists(path)||!readFileSync(path).equals(bytes))writeFileSync(path,bytes);}
  let publishedReceipt=receipt;
  if(previous&&filesMatch(previous.files,files)){
    publishedReceipt=previous;
  } else {
    const manifestBytes=Buffer.from(JSON.stringify(receipt,null,2)+'\n');
    if(!entryExists(manifest)||!readFileSync(manifest).equals(manifestBytes))writeFileSync(manifest,manifestBytes);
  }
  const artifacts=Object.fromEntries(UI_SOFTWARE_FILES.map(name=>[name,join(directory,name)]));
  return {manifest,artifacts,receipt:publishedReceipt};
}

/** Command-line export: a clean write that refuses any directory already holding a name this bundle owns. Re-run with verifyUiSoftware to check an exported copy. */
export function exportUiSoftware({output}) {
  if(typeof output!=='string'||!output.trim())throw new TypeError('Software output path is required');
  const directory=resolve(output);noLinks(directory);
  const taken=[...UI_SOFTWARE_FILES,manifestName].filter(name=>entryExists(join(directory,name)));
  if(taken.length)throw new TypeError(`Software output already holds ${taken.join(', ')}; export into an empty directory or run with --verify`);
  return publishUiSoftware({output});
}

/** Read-only: rebuild in memory and compare content digests with the files in a directory. Never writes. */
export function verifyUiSoftware({output}) {
  if(typeof output!=='string'||!output.trim())throw new TypeError('Software output path is required');
  const directory=resolve(output);noLinks(directory);
  const {files,receipt}=buildUiSoftware();
  const missing=[],differing=[];
  for(const [name,expected] of Object.entries(files)){
    const path=join(directory,name);
    if(!entryExists(path)){missing.push(name);continue;}
    if(lstatSync(path).isSymbolicLink()||!lstatSync(path).isFile()){differing.push(name);continue;}
    if(hash(readFileSync(path))!==expected.sha256)differing.push(name);
  }
  let versionDrift;
  const manifestPath=join(directory,manifestName);
  if(!entryExists(manifestPath)){
    missing.push(manifestName);
  } else if(lstatSync(manifestPath).isSymbolicLink()||!lstatSync(manifestPath).isFile()){
    differing.push(manifestName);
  } else {
    let parsed;
    try { parsed=JSON.parse(readFileSync(manifestPath,'utf8')); }
    catch { differing.push(manifestName); }
    if(parsed!==undefined){
      if(!hasValidManifestDigest(parsed)||!filesMatch(parsed.files,files)){
        differing.push(manifestName);
      } else if(parsed.producer.version!==receipt.producer.version){
        versionDrift={manifest:parsed.producer.version,current:receipt.producer.version};
      }
    }
  }
  return {ok:!missing.length&&!differing.length,checked:UI_SOFTWARE_FILES.length+1,missing,differing,...(versionDrift?{versionDrift}:{})};
}
