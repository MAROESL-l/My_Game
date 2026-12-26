// 只把应用内编号交给页面。微信登录凭证和服务端会话不进入 setData 或分享链接。
const {apiBase} = require('./config');
const base = apiBase.replace(/\/+$/, '');
const storage = 'tongzhuo.wechat.session.v1';
let session = null;
let checking = null;
let changing = false;
let onChange;

function appId() {
  try { return wx.getAccountInfoSync().miniProgram.appId; }
  catch (_) { return ''; }
}

function valid(record) {
  return record && record.user && /^[a-f0-9]{32}$/.test(record.user.id) &&
    Number.isSafeInteger(record.user.createdAt) && record.user.createdAt > 0 &&
    Number.isSafeInteger(record.expiresAt) && record.expiresAt > Date.now() &&
    /^[a-f0-9]{64}$/.test(record.token);
}

function init(callback) {
  onChange = callback;
  session = null;
  let saved;
  try { saved = wx.getStorageSync(storage); }
  catch (_) {
    wx.showToast({title:'读取登录状态失败，暂用本机游客',icon:'none'});
    return;
  }
  if (saved && saved.base === base && saved.appId && saved.appId === appId()) {
    if (valid(saved)) session = saved;
    else clearStorage();
  }
}

function user() {
  if (!session) return null;
  const {id,createdAt} = session.user;
  return {id,createdAt};
}

// 保留原来的游客键，已有记录无需重写。不同账号的对局、房间和头像互相隔离。
function key(name) {
  return session ? 'wx.' + session.user.id + '.' + name : name;
}

function request(path, token, data) {
  return new Promise((resolve,reject) => {
    if (!/^https:\/\//.test(base) && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(base)) {
      return reject(Error('微信登录需要 HTTPS 服务地址'));
    }
    const header = {'Content-Type':'application/json'};
    if (token) header.Authorization = 'Bearer ' + token;
    wx.request({
      url:base + '/api/wechat/' + path, method:path === 'me' ? 'GET' : 'POST',
      header, data, timeout:12000,
      success(res) {
        if (res.statusCode === 200 && res.data) return resolve(res.data);
        const reason = res.data && res.data.error;
        const message = typeof reason === 'string' ? reason : '账号服务暂不可用，请稍后再试';
        reject(Object.assign(Error(message), {status:res.statusCode}));
      },
      fail() { reject(Error('无法连接账号服务，请检查网络后重试')); }
    });
  });
}

function loginCode() {
  return new Promise((resolve,reject) => {
    const failed = () => reject(Error('获取微信登录凭证失败，请重试'));
    if (!wx.login) return failed();
    wx.login({timeout:10000,success:res => res.code ? resolve(res.code) : failed(),fail:failed});
  });
}

function clearStorage() {
  try { wx.removeStorageSync(storage); }
  catch (_) {
    try { wx.setStorageSync(storage,''); }
    catch (_) { return false; }
  }
  return true;
}

function transition(next, reason) {
  session = next;
  if (onChange) onChange(reason);
}

async function login() {
  if (session || changing) return;
  changing = true;
  try {
    const id = appId();
    if (!id) throw Error('请使用已配置 AppID 的小程序登录');
    const code = await loginCode();
    const result = await request('login',null,{code,appId:id});
    if (!valid(result)) throw Error('登录信息异常，请重新登录');
    const next = {base,appId:id,token:result.token,expiresAt:result.expiresAt,
      user:{id:result.user.id,createdAt:result.user.createdAt}};
    try { wx.setStorageSync(storage,next); }
    catch (_) {
      request('logout',next.token).catch(()=>{});
      throw Error('无法保存登录状态，请检查微信存储空间');
    }
    transition(next,'login');
  } finally { changing = false; }
}

async function logout() {
  if (!session || changing) return;
  changing = true;
  try {
    const prior = session;
    if (!clearStorage()) throw Error('无法清除本机登录状态，请稍后重试');
    // 先清理本机，即使断网也可以退出。旧会话在服务端有独立有效期。
    transition(null,'logout');
    return request('logout',prior.token).catch(error => {
      if (!session && error.status !== 401) wx.showToast({title:'已在本机退出，未能通知服务器',icon:'none'});
    });
  } finally { changing = false; }
}

function refresh() {
  if (!session || changing) return;
  const current = session;
  if (checking === current) return;
  checking = current;
  return verify(current).finally(() => { if (checking === current) checking = null; });
}

async function verify(current) {
  if (valid(current)) {
    try {
      const info = await request('me',current.token);
      if (info.user && info.user.id === current.user.id && info.expiresAt === current.expiresAt) return;
    } catch (error) {
      // 暂时断网仍可使用未过期的本机记录。
      if (error.status !== 401) return;
    }
  }
  if (session !== current || changing) return;
  clearStorage();
  transition(null,'expired');
}

module.exports = {init,login,logout,refresh,user,key};
