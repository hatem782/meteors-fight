/**
 * Starts the phone's rear camera in the background <video>.
 * Resolves `false` (instead of throwing) when there is no camera or permission is denied;
 * the game then falls back to a starfield and touch/mouse look.
 */
export async function startCameraFeed(video: HTMLVideoElement): Promise<boolean> {
  if (!navigator.mediaDevices?.getUserMedia) return false;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
    });
    video.srcObject = stream;
    await video.play();
    return true;
  } catch (err) {
    console.warn('Camera unavailable, falling back to space mode', err);
    return false;
  }
}

export function stopCameraFeed(video: HTMLVideoElement) {
  const stream = video.srcObject as MediaStream | null;
  stream?.getTracks().forEach(t => t.stop());
  video.srcObject = null;
}

/** iOS needs an explicit permission prompt (from a user gesture) for motion sensors. */
export async function requestMotionPermission() {
  type PermissionApi = { requestPermission?: () => Promise<string> };
  for (const api of [window.DeviceOrientationEvent, window.DeviceMotionEvent] as unknown as PermissionApi[]) {
    try { await api?.requestPermission?.(); } catch { /* denied or not needed */ }
  }
}
