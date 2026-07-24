// video.js
//
// Onboard camera preview using MediaDevices/getUserMedia. This is
// deliberately isolated from telemetry entirely - a camera failing to
// start, or no camera being present, must never break the rest of the
// dashboard. Every failure path below ends in a clear status message
// instead of an uncaught exception.

let currentStream = null;

export function initVideo() {
  const videoEl = document.getElementById('videoPreview');
  const cameraSelect = document.getElementById('cameraSelect');
  const btnStart = document.getElementById('btnVideoStart');
  const btnStop = document.getElementById('btnVideoStop');
  const statusEl = document.getElementById('videoStatus');

  function setStatus(text, cls) {
    statusEl.textContent = text;
    statusEl.className = `status-pill ${cls}`;
  }

  if (!('mediaDevices' in navigator) || !navigator.mediaDevices.getUserMedia) {
    setStatus('CAMERA API UNSUPPORTED', 'status-fault');
    btnStart.disabled = true;
    return;
  }

  async function populateDeviceList() {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cameras = devices.filter((d) => d.kind === 'videoinput');
      cameraSelect.innerHTML = '';
      if (cameras.length === 0) {
        cameraSelect.innerHTML = '<option value="">No cameras detected</option>';
        return;
      }
      cameras.forEach((cam, i) => {
        const opt = document.createElement('option');
        opt.value = cam.deviceId;
        opt.textContent = cam.label || `Camera ${i + 1}`;
        cameraSelect.appendChild(opt);
      });
    } catch (err) {
      console.warn('[video] could not enumerate devices:', err);
    }
  }

  btnStart.addEventListener('click', async () => {
    try {
      const constraints = {
        video: cameraSelect.value ? { deviceId: { exact: cameraSelect.value } } : true,
        audio: false,
      };
      currentStream = await navigator.mediaDevices.getUserMedia(constraints);
      videoEl.srcObject = currentStream;
      setStatus('LIVE', 'status-nominal');
      btnStart.disabled = true;
      btnStop.disabled = false;

      // Labels are only populated after permission is granted at least
      // once, so refresh the device list now that we have access.
      await populateDeviceList();
    } catch (err) {
      console.warn('[video] getUserMedia failed:', err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setStatus('PERMISSION DENIED', 'status-fault');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setStatus('NO CAMERA FOUND', 'status-fault');
      } else {
        setStatus('CAMERA ERROR', 'status-fault');
      }
      // The rest of the dashboard must keep functioning normally -
      // intentionally no re-throw here.
    }
  });

  btnStop.addEventListener('click', () => {
    if (currentStream) {
      currentStream.getTracks().forEach((track) => track.stop());
      currentStream = null;
    }
    videoEl.srcObject = null;
    setStatus('CAMERA OFF', 'status-idle');
    btnStart.disabled = false;
    btnStop.disabled = true;
  });

  populateDeviceList();
}
