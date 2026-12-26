const account = require('./account');
const profileKey = 'tongzhuo.profile.v1';
const defaultAvatar = '/art/mark.png';

function avatarFile(id,slot) {
  return wx.env.USER_DATA_PATH + '/tongzhuo-avatar-' + id + '-' + slot + '.jpg';
}

function read() {
  const user = account.user();
  if (!user) return {loggedIn:false,name:'本机游客',avatar:defaultAvatar};
  let saved;
  try { saved = wx.getStorageSync(account.key(profileKey)); } catch (_) {}
  let avatar = defaultAvatar;
  if (saved && (saved.slot === 0 || saved.slot === 1)) {
    const path = avatarFile(user.id,saved.slot);
    try {
      wx.getFileSystemManager().accessSync(path);
      avatar = path;
    } catch (_) { /* 本地文件被清理后仍可重新选择头像。 */ }
  }
  const date = new Date(user.createdAt);
  const code = user.id.slice(0,8).toUpperCase();
  const nickname = saved && typeof saved.nickname === 'string' ? saved.nickname : '';
  return {
    loggedIn:true, code, nickname, name:nickname || '同桌玩家', avatar,
    joined:date.getFullYear() + '年' + (date.getMonth()+1) + '月' + date.getDate() + '日'
  };
}

// 头像选择器返回临时文件。交替使用两个本机文件，写入成功后再移除旧头像。
function save(nickname,temporaryPath) {
  const user = account.user();
  if (!user) throw Error('请先微信登录');
  nickname = String(nickname || '').trim();
  if (Array.from(nickname).length > 20) throw Error('昵称最多 20 个字');
  const key = account.key(profileKey);
  let old;
  try { old = wx.getStorageSync(key) || {}; }
  catch (_) { throw Error('暂时无法读取个人信息'); }
  const previous = old.slot === 0 || old.slot === 1 ? old.slot : null;
  let slot = previous;
  let files;
  if (temporaryPath) {
    slot = previous === 0 ? 1 : 0;
    try {
      files = wx.getFileSystemManager();
      files.copyFileSync(temporaryPath,avatarFile(user.id,slot));
    } catch (_) { throw Error('头像保存失败，请重新选择'); }
  }
  try { wx.setStorageSync(key,{nickname,slot}); }
  catch (_) {
    if (files) try { files.unlinkSync(avatarFile(user.id,slot)); } catch (_) {}
    throw Error('无法保存资料，请检查存储空间');
  }
  if (files && previous !== null) {
    try { files.unlinkSync(avatarFile(user.id,previous)); } catch (_) {}
  }
}

module.exports = {read,save};
