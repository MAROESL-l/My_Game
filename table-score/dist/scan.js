import {identityModes} from './identity-rules.js?v=1.12.0';
import {decodeQR} from './qr-reader.js?v=1.11.2';

// Never navigate to a scanned URL. Only take the room number from our own invitations.
export function invitationPath(text, base) {
  try {
    const url = new URL(text);
    if (url.username || url.password || url.href.split('#')[0] !== new URL('./', base).href) return '';
    const code = url.hash.split('/').at(-1);
    if (!/^[1-9]\d{5}$/.test(code)) return '';
    const mode = Object.values(identityModes).find(m => url.hash === '#' + m.path + '/' + code);
    return mode ? mode.path + '/' + code : '';
  } catch { return ''; }
}

export function openScanner(go) {
  if (document.querySelector('.scan-room[open]')) return;
  const panel = document.createElement('dialog');
  panel.className = 'scan-room';
  panel.setAttribute('aria-labelledby', 'scan-title');
  panel.innerHTML = `<header><h2 id="scan-title">扫一扫</h2>
      <button type="button" aria-label="关闭扫一扫">×</button></header>
    <div class="scan-frame"><img src="./art/killer.webp" alt=""><video muted playsinline hidden></video></div>
    <p role="status">请将房间二维码放入取景框</p>
    <div class="scan-actions">
      <button type="button" data-camera hidden>拍照扫码</button>
      <button type="button" data-album>选择二维码图片</button>
    </div>
    <input type="file" accept="image/*" capture="environment" hidden>
    <input type="file" accept="image/*" hidden>
    <a href="#/room/join">手动输入房间号</a>`;
  document.body.append(panel);
  const video = panel.querySelector('video');
  const message = panel.querySelector('[role=status]');
  const camera = panel.querySelector('[data-camera]');
  const album = panel.querySelector('[data-album]');
  const [photo, file] = panel.querySelectorAll('input');
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', {willReadFrequently:true});
  const controller = new AbortController();
  const {signal} = controller;
  let timer;
  let reading = false;

  function stop() {
    clearTimeout(timer);
    video.srcObject?.getTracks().forEach(track => track.stop());
    video.srcObject = null;
    video.hidden = true;
  }
  function close() {
    stop();
    controller.abort();
    panel.close();
    panel.remove();
  }
  function accept(text) {
    const path = invitationPath(text, location.href);
    if (!path) {
      message.textContent = '请扫描本站生成的房间二维码。';
      return;
    }
    close();
    go(path);
  }

  function read(source, width, height, live) {
    // Match the square camera preview. Keep the full photo for off-centre codes.
    const w = live ? Math.min(width, height) : width;
    const h = live ? w : height;
    const scale = Math.min(1, (live ? 640 : 1600) / Math.max(w,h));
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    context.drawImage(source, (width-w)/2, (height-h)/2, w, h, 0, 0, canvas.width, canvas.height);
    return decodeQR(context.getImageData(0, 0, canvas.width, canvas.height));
  }
  function scanFrame() {
    if (!panel.open || !video.srcObject) return;
    if (!reading && video.readyState >= 2 && video.videoWidth) {
      try {
        const text = read(video, video.videoWidth, video.videoHeight, true);
        if (text) accept(text);
      } catch {
        return fallback('无法读取相机画面。');
      }
    }
    if (panel.open) timer = setTimeout(scanFrame, 200);
  }
  function fallback(reason) {
    stop();
    camera.hidden = !matchMedia('(any-pointer: coarse)').matches;
    album.textContent = camera.hidden ? '选择二维码图片' : '从相册选择';
    message.textContent = reason + (camera.hidden ? '请选择房间二维码图片。' : '请拍下房间二维码或从相册选择。');
  }
  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) return fallback('当前地址不支持实时扫码。');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio:false, video:{facingMode:{ideal:'environment'}, width:{ideal:1280}, height:{ideal:960}}
      });
      if (!panel.open || document.hidden) {
        stream.getTracks().forEach(track => track.stop());
        if (panel.open) fallback('相机已暂停。');
        return;
      }
      video.srcObject = stream;
      video.muted = true;
      video.hidden = false;
      await video.play();
      scanFrame();
    } catch (error) {
      if (panel.open) fallback(error.name === 'NotAllowedError' ? '未获得相机权限。' : '无法打开相机。');
    }
  }
  async function readFile(event) {
    const image = event.target.files[0];
    event.target.value = '';
    if (!image || reading) return;
    reading = true;
    message.textContent = '正在识别二维码…';
    const url = URL.createObjectURL(image);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (!panel.open) return;
      const text = read(img, img.naturalWidth, img.naturalHeight, false);
      if (text) accept(text);
      else message.textContent = '未识别到二维码，请换一张清晰、完整的图片。';
    } catch {
      message.textContent = '图片无法读取，请重新选择。';
    } finally {
      URL.revokeObjectURL(url);
      reading = false;
    }
  }

  panel.querySelector('header button').onclick = close;
  panel.oncancel = close;
  camera.onclick = () => photo.click();
  album.onclick = () => file.click();
  photo.onchange = file.onchange = readFile;
  window.addEventListener('hashchange', close, {signal});
  window.addEventListener('pagehide', close, {signal});
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && video.srcObject) fallback('相机已暂停。');
  }, {signal});
  panel.showModal();
  start();
}
