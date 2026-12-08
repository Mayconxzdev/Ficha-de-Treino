import type {DiaryDocument} from '../types/diary';
import {stableStringify} from './diary';
/** Local cache identity only, not a cryptographic authenticator. */
export function diaryFingerprint(doc:DiaryDocument):string {
  const json=stableStringify(doc);
  let hash=0xcbf29ce484222325n;
  for(let i=0;i<json.length;i++){
    hash ^= BigInt(json.charCodeAt(i));
    hash=(hash*0x100000001b3n)&0xffffffffffffffffn;
  }
  return hash.toString(16).padStart(16,'0');
}