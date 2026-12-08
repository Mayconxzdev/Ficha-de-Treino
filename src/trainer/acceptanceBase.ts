import type {DiaryDocument} from '../types/diary';
import {hasUserData,mergeDiaries} from '../utils/diary';
import {diaryFingerprint} from '../utils/diaryFingerprint';

/** Never discard unfinished/offline student work when accepting a new routine.
 * A known synchronized local copy can safely yield to the newer cloud version.
 * Unknown/divergent copies require a preserving merge, never blind replacement.
 */
export function trainerAcceptanceBase(local:DiaryDocument|null,remote:DiaryDocument|null,syncedFingerprint:string|null):DiaryDocument|null{
 if(!local||!hasUserData(local))return remote;
 if(!remote)return local;
 const localHash=diaryFingerprint(local),remoteHash=diaryFingerprint(remote);
 if(localHash===remoteHash||localHash===syncedFingerprint)return remote;
 if(remoteHash===syncedFingerprint)return local;
 return mergeDiaries(local,remote);
}
