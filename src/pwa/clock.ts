/** Uses wall time, so sleeping or backgrounding the phone does not stretch a rest interval. */
export function secondsRemaining(deadlineMs:number, nowMs:number):number {
  if (!Number.isFinite(deadlineMs) || !Number.isFinite(nowMs)) return 0;
  return Math.max(0,Math.ceil((deadlineMs-nowMs)/1000));
}