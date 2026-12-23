$("sound").onclick = () => $("settings").showModal();
fetch("acoustics/profiles.json")
  .then((res) => res.json())
  .then((data) => {
    profiles = data;
    for (const name of Object.keys(data))
      $("headphones").add(new Option(name, name));
  })
  .catch(() => $("headphones").add(new Option("Profiles unavailable", "")));
$("headphones").onchange = applyHeadphones;
$("head").onchange = update;
for (let [slider, out] of [
  ["ambience", "wetValue"],
  ["sub", "subValue"],
]) {
  $(slider).oninput = () => {
    $(out).textContent = $(slider).value + "%";
    update();
  };
}
const camera = document.createElement("video");
camera.muted = true;
camera.playsInline = true;
let tracker,
  tracking = false,
  neutral,
  frameId,
  stamp = 0,
  session = 0;
function stopCamera(message = "Off") {
  tracking = false;
  session++;
  neutral = null;
  cancelAnimationFrame(frameId);
  camera.srcObject?.getTracks().forEach((t) => t.stop());
  camera.srcObject = null;
  tracker?.close();
  tracker = null;
  $("tracking").textContent = message;
  $("trackHead").textContent = "Start camera";
  $("center").disabled = true;
  $("stopCamera").hidden = true;
}
function trackFrame(time) {
  if (!tracking) return;
  frameId = requestAnimationFrame(trackFrame);
  if (time - stamp < 48 || camera.readyState < 2) return;
  stamp = time;
  try {
    const result = tracker.detectForVideo(camera, time);
    const m = result.facialTransformationMatrixes[0]?.data;
    if (!m) {
      $("tracking").textContent = "Looking for a face…";
      return;
    }
    // Camera x increases to the viewer's left. Use the face normal in camera space.
    const a = -Math.atan2(m[8], m[10]),
      b = Math.asin(clamp(m[9], -1, 1));
    neutral ??= [a, b, yaw, pitch];
    const [a0, b0, y0, p0] = neutral;
    const delta = a - a0 + y0 - yaw;
    yaw += 0.42 * Math.atan2(Math.sin(delta), Math.cos(delta));
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    pitch += 0.42 * (clamp(b - b0 + p0, -1.25, 1.25) - pitch);
    $("tracking").textContent = "Tracking • " + Math.round(yaw / rad) + "°";
    update();
  } catch {
    stopCamera("Tracking stopped. Try restarting the camera.");
  }
}
$("center").onclick = () => {
  yaw = pitch = 0;
  neutral = null;
  update();
};
$("stopCamera").onclick = () => stopCamera();
$("trackHead").onclick = async () => {
  if (!$("stopCamera").hidden) {
    stopCamera();
    return;
  }
  const id = ++session;
  $("trackHead").textContent = "Cancel";
  $("stopCamera").hidden = false;
  $("tracking").textContent = "Loading face model…";
  try {
    const base =
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304";
    const { FaceLandmarker, FilesetResolver } = await import(
      base + "/vision_bundle.mjs"
    );
    if (id !== session) return;
    const files = await FilesetResolver.forVisionTasks(base + "/wasm");
    const model = await FaceLandmarker.createFromOptions(files, {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
      },
      runningMode: "VIDEO",
      outputFacialTransformationMatrixes: true,
      numFaces: 1,
    });
    if (id !== session) {
      model.close();
      return;
    }
    tracker = model;
    $("tracking").textContent = "Waiting for camera permission…";
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: 480, height: 360 },
      audio: false,
    });
    if (id !== session) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    stream.getVideoTracks()[0].onended = () => {
      if (session === id) stopCamera();
    };
    camera.srcObject = stream;
    await camera.play();
    if (id !== session) return;
    tracking = true;
    $("trackHead").textContent = "Stop camera";
    $("center").disabled = false;
    frameId = requestAnimationFrame(trackFrame);
  } catch (e) {
    if (id === session)
      stopCamera("Camera unavailable. Check permissions and network access.");
  }
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopCamera();
});
window.addEventListener("pagehide", () => stopCamera());

for (const slider of document.querySelectorAll(
  "input[type=range]:not(#seek)",
)) {
  const paint = () =>
    slider.style.setProperty(
      "--fill",
      (100 * (slider.valueAsNumber - Number(slider.min || 0))) /
        (Number(slider.max || 100) - Number(slider.min || 0)) +
        "%",
    );
  slider.addEventListener("input", paint);
  paint();
}
